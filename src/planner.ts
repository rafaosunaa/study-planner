import {
  add,
  done,
  minutes,
  validate,
  weekday,
  type State,
  type Slot,
  type Goal,
} from "./model.ts";
export const hours = (s: State, d: string) =>
  s.exceptions[d] ?? s.week[weekday(d)];
export function active(s: State, g: Goal) {
  const a = s.areas.find((x) => x.id === g.area)!;
  return (
    !g.cancel &&
    (a.status === "Activa" || (a.status === "Pausada" && !!g.fixed))
  );
}
export function normalize(s: State, from: string) {
  const left = new Map(s.goals.map((g) => [g.id, g.total - done(s, g.id)]));
  return [...s.slots]
    .sort(
      (a, b) =>
        Number(b.lock) - Number(a.lock) ||
        a.date.localeCompare(b.date) ||
        a.h - b.h,
    )
    .flatMap((x) => {
      if (x.date < from) return [x];
      const q = Math.min(left.get(x.g)!, x.q);
      left.set(x.g, left.get(x.g)! - q);
      return q ? [{ ...x, q, m: Math.ceil((x.m * q) / x.q) }] : [];
    });
}
export function simulate(
  input: State,
  from: string,
  n: number,
  scope = "",
  early = false,
) {
  const s = validate(input);
  if (!Number.isInteger(n) || n < 1 || n > 366 || add(from, 0) !== from)
    throw Error("Horizonte inválido");
  const dates = Array.from({ length: n }, (_, i) => add(from, i));
  const goals = new Map(s.goals.map((g) => [g.id, g]));
  const area = (g: Goal) => s.areas.find((a) => a.id === g.area)!;
  const selected = (g: Goal) => !scope || g.area === scope || g.id === scope;
  const kept = normalize(s, from).filter(
    (x) =>
      x.lock ||
      !active(s, goals.get(x.g)!) ||
      !dates.includes(x.date) ||
      !selected(goals.get(x.g)!),
  );
  const left = new Map(s.goals.map((g) => [g.id, g.total - done(s, g.id)]));
  const finish = new Map<string, string>();
  for (const x of kept)
    if (x.date >= from) {
      left.set(x.g, left.get(x.g)! - x.q);
      if ((finish.get(x.g) ?? "") < x.date) finish.set(x.g, x.date);
    }
  const warnings: string[] = [];
  const days = dates.map((date) => {
    const [start, end] = hours(s, date);
    const used = s.log
      .filter((l) => l.date === date)
      .reduce((n, l) => n + l.m, 0);
    let cursor = Math.min(end, start + used);
    const gaps: number[][] = [];
    let last = 0;
    for (const x of kept
      .filter((x) => x.date === date && active(s, goals.get(x.g)!))
      .sort((a, b) => a.h - b.h)) {
      if (x.h < last)
        warnings.push(date + " · Solapamiento de sesiones conservadas");
      last = Math.max(last, x.h + x.m);
      if (x.h > cursor && cursor < end) gaps.push([cursor, Math.min(x.h, end)]);
      cursor = Math.max(cursor, last);
    }
    if (cursor < end) gaps.push([cursor, end]);
    return {
      date,
      gaps,
      free: Math.max(0, gaps.reduce((n, [a, b]) => n + b - a, 0) - s.reserve),
    };
  });
  const work = s.goals.filter((g) => selected(g) && active(s, g) && !g.fixed);
  const can = (g: Goal, d: string) => d >= g.start && (!g.due || d <= g.due);
  const remaining = (g: Goal) => left.get(g.id)!;
  const proposed: Slot[] = [];
  for (const [i, day] of days.entries()) {
    const { date } = day;
    const eligible = work.filter(
      (g) =>
        remaining(g) &&
        can(g, date) &&
        (!g.dep || (!left.get(g.dep) && (finish.get(g.dep) ?? "") < date)),
    );
    const future = days.slice(i);
    const slack = (g: Goal) =>
      future.reduce((t, d) => t + (can(g, d.date) ? d.free : 0), 0) -
      minutes(g, remaining(g));
    eligible.sort(
      (a, b) =>
        Number(!!b.due) - Number(!!a.due) ||
        slack(a) - slack(b) ||
        b.priority - a.priority ||
        area(b).priority - area(a).priority ||
        a.id.localeCompare(b.id),
    );
    for (const g of eligible) {
      let target = early
        ? remaining(g)
        : Math.ceil(
            remaining(g) /
              Math.max(
                1,
                future.filter((d) => can(g, d.date) && d.free >= minutes(g, 1))
                  .length,
              ),
          );
      for (const gap of day.gaps) {
        const q = Math.min(
          target,
          Math.floor((Math.min(day.free, gap[1] - gap[0]) * g.rate) / 60),
        );
        if (q < 1) continue;
        const m = minutes(g, q);
        proposed.push({
          id:
            "s-" +
            g.id +
            "-" +
            date +
            "-" +
            gap[0] +
            "-" +
            (g.total - remaining(g)),
          date,
          g: g.id,
          q,
          m,
          h: gap[0],
          lock: false,
        });
        gap[0] += m;
        day.free -= m;
        target -= q;
        left.set(g.id, remaining(g) - q);
        if (date > (finish.get(g.id) ?? "")) finish.set(g.id, date);
      }
    }
  }
  const missing = work
    .filter((g) => remaining(g) > 0)
    .map((g) => ({ g, q: remaining(g), m: minutes(g, remaining(g)) }));
  return { slots: [...kept, ...proposed], proposed, missing, warnings };
}
