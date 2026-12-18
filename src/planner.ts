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
export function ranges(s: State, d: string) {
  const windows = [
    hours(s, d),
    ...(s.exceptions[d] ? (s.special[d] ?? []) : s.extra[weekday(d)]),
  ]
    .filter(([a, b]) => b > a)
    .sort(([a], [b]) => a - b);
  const result: [number, number][] = [];
  for (const [a, b] of windows) {
    const prev = result.at(-1);
    if (prev && a <= prev[1]) prev[1] = Math.max(prev[1], b);
    else result.push([a, b]);
  }
  return result;
}
export const capacity = (s: State, d: string) =>
  Math.max(0, ranges(s, d).reduce((t, [a, b]) => t + b - a, 0) - s.reserve);
export function deadline(g: Goal) {
  if (!g.due || g.phase === "Recuerdo") return g.due;
  const margin = ["Repaso", "Simulacro"].includes(g.phase) ? 0 : g.margin;
  return add(g.due, -margin - (g.kind === "Examen" ? 1 : 0));
}
export function learned(s: State, g: Goal) {
  const recent = s.log
    .filter((l) => {
      const part = s.goals.find((p) => p.id === l.g);
      return (
        l.q &&
        l.m &&
        part &&
        part.unit === g.unit &&
        (part.id === g.id ||
          (g.subject && part.subject === g.subject && part.area === g.area))
      );
    })
    .slice(-5)
    .map(
      (l) =>
        (60 * l.q * (s.goals.find((p) => p.id === l.g)?.factor ?? 1)) / l.m,
    )
    .sort((a, b) => a - b);
  return recent.length
    ? Math.max(
        0.01,
        Math.min(
          6000,
          (recent[Math.floor(recent.length / 2)] +
            recent[Math.floor((recent.length - 1) / 2)]) /
            2,
        ),
      )
    : g.rate;
}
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
  priorityFirst = false,
) {
  const s = validate(input);
  if (!Number.isInteger(n) || n < 1 || n > 366 || add(from, 0) !== from)
    throw Error("Horizonte inválido");
  for (const g of s.goals) {
    if (g.auto) g.rate = learned(s, g);
    if (g.due && active(s, g) && !g.fixed && done(s, g.id) < g.total)
      n = Math.max(n, 1 + (Date.parse(g.due) - Date.parse(from)) / 86400000);
  }
  if (n > 3660) throw Error("La fecha límite supera los diez años");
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
    const occupied = kept
      .filter((x) => x.date === date && active(s, goals.get(x.g)!))
      .sort((a, b) => a.h - b.h);
    let last = 0;
    for (const x of occupied) {
      if (x.h < last)
        warnings.push(date + " · Solapamiento de sesiones conservadas");
      last = Math.max(last, x.h + x.m);
    }
    let used = s.log
      .filter((l) => l.date === date)
      .reduce((n, l) => n + l.m, 0);
    const gaps: number[][] = [];
    function gap(start: number, end: number) {
      const skip = Math.min(end - start, used);
      used -= skip;
      if (start + skip < end) gaps.push([start + skip, end]);
    }
    for (const [start, end] of ranges(s, date)) {
      let cursor = start;
      for (const x of occupied) {
        if (x.h > cursor && cursor < end) gap(cursor, Math.min(x.h, end));
        cursor = Math.max(cursor, x.h + x.m);
      }
      if (cursor < end) gap(cursor, end);
    }
    return {
      date,
      gaps,
      free: Math.max(0, gaps.reduce((n, [a, b]) => n + b - a, 0) - s.reserve),
    };
  });
  const work = s.goals.filter((g) => selected(g) && active(s, g) && !g.fixed);
  const limits = new Map(work.map((g) => [g.id, deadline(g)]));
  const can = (g: Goal, d: string) =>
    d >= g.start && (!g.due || d <= limits.get(g.id)!);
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
      work
        .filter(
          (p) =>
            p.id === g.id ||
            (g.bundle &&
              p.bundle === g.bundle &&
              limits.get(p.id) === limits.get(g.id)),
        )
        .reduce((t, p) => t + minutes(p, remaining(p)), 0);
    eligible.sort(
      (a, b) =>
        (priorityFirst ? b.priority - a.priority : 0) ||
        Number(!!b.due) - Number(!!a.due) ||
        slack(a) - slack(b) ||
        b.priority - a.priority ||
        area(b).priority - area(a).priority ||
        a.id.localeCompare(b.id),
    );
    for (const g of eligible) {
      let target =
        early || g.phase === "Recuerdo"
          ? remaining(g)
          : Math.ceil(
              remaining(g) /
                Math.max(
                  1,
                  future.filter(
                    (d) => can(g, d.date) && d.free >= minutes(g, 1),
                  ).length,
                ),
            );
      // Reserve enough work today if later windows cannot carry the balance.
      const later = future
        .slice(1)
        .reduce(
          (t, d) =>
            t +
            (can(g, d.date)
              ? Math.floor((d.free * g.rate) / (60 * g.factor))
              : 0),
          0,
        );
      target = Math.max(target, remaining(g) - later);
      for (const gap of day.gaps) {
        const q = Math.min(
          target,
          Math.floor(
            (Math.min(day.free, gap[1] - gap[0]) * g.rate) / (60 * g.factor),
          ),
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
