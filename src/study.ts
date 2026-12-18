import {
  add,
  blank,
  done,
  id,
  minutes,
  sum,
  today,
  validate,
  type State,
  type Goal,
  type Slot,
} from "./model.ts";
import { active, capacity, simulate } from "./planner.ts";
export const duration = (m: number) =>
  m < 60
    ? m + " min"
    : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "");
export const distance = (date: string, from = today()) =>
  Math.round((Date.parse(date) - Date.parse(from)) / 86400000);
export const color = (g: Goal) =>
  "hsl(" +
  [212, 262, 320, 191, 235, 290, 201, 275, 309][
    Array.from(g.courseId || g.subject || g.group || g.name).reduce(
      (a, c) => (a * 31 + c.charCodeAt(0)) >>> 0,
      0,
    ) % 9
  ] +
  " 66% 52%)";
export function workload(
  parts: Goal[],
  unknown: number,
  review: number,
  mock: number,
  old: Goal[] = [],
) {
  const base = parts[0],
    study = sum(parts, (g) => minutes(g, g.total));
  const rows = [...parts];
  function extra(phase: Goal["phase"], total: number, start: string) {
    const prev = old.find((g) => g.phase === phase);
    if (total > 0 || prev)
      rows.push({
        ...base,
        id: prev?.id ?? id(),
        name: phase,
        phase,
        unit: "minutos",
        rate: 60,
        auto: false,
        factor: 1,
        total: Math.max(total, 1),
        start,
        cancel: !total,
      });
  }
  const estimate = Math.ceil((study * unknown) / parts.length);
  extra("Estimación", estimate, base.start);
  if (base.kind === "Examen") {
    extra("Repaso", Math.ceil(((study + estimate) * review) / 100), base.start);
    extra(
      "Simulacro",
      Math.round(mock * 60),
      base.due ? add(base.due, -base.margin) : base.start,
    );
  }
  return rows;
}
export function risk(s: State, goals: Goal[], from = today()) {
  const due = goals[0]?.due;
  if (!due) return "Sin fecha";
  const n = Math.min(3660, distance(due, from) + 1);
  let free = 0;
  for (let i = 0; i < n; i++) free += capacity(s, add(from, i));
  const burden = sum(
    s.goals.filter((g) => active(s, g) && g.due && g.due <= due && !g.fixed),
    (g) => minutes(g, g.total - done(s, g.id)),
  );
  free -=
    sum(
      s.slots.filter(
        (x) =>
          x.date >= from &&
          x.date <= due &&
          !!s.goals.find((g) => g.id === x.g && g.fixed && active(s, g)),
      ),
      (x) => x.m,
    ) +
    sum(
      s.log.filter((x) => x.date === from),
      (x) => x.m,
    );
  return burden > free
    ? "No llegas"
    : burden > free * 0.8
      ? "Vas justo"
      : "Vas bien";
}
export function academyRows(
  text: string,
  area: string,
  year: number,
  s: State,
) {
  let month = 0;
  const seen = new Set<string>();
  return text
    .trim()
    .split(/\r?\n/)
    .map((line, i) => {
      const [name, quantity, when, ...rest] = line
        .split(";")
        .map((c) => c.trim());
      const match = when?.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
      const units = quantity?.match(/^(\d+)\s+(.+)$/);
      if (
        !name ||
        !match ||
        rest.length ||
        (quantity && !units) ||
        seen.has(name)
      )
        throw Error("Revisa la fila " + (i + 1) + " y usa títulos distintos.");
      seen.add(name);
      if (match[3]) year = +match[3];
      else if (month === 12 && +match[2] === 1) year++;
      month = +match[2];
      const due =
        year +
        "-" +
        match[2].padStart(2, "0") +
        "-" +
        match[1].padStart(2, "0");
      const old = s.goals.find(
        (g) =>
          g.academy &&
          g.area === area &&
          g.name.toLowerCase() === name.toLowerCase(),
      );
      const total = units ? +units[1] : 180,
        unit = units ? units[2] : "minutos";
      if (old && (old.total !== total || old.unit !== unit))
        throw Error(
          name +
            " ha cambiado de cantidad. Revisa la parte manualmente para conservar el progreso.",
        );
      return {
        old,
        g: {
          ...(old ?? blank(area)),
          area,
          name,
          total,
          unit,
          rate: old?.rate ?? (units ? 12 : 60),
          due,
          academy: true,
        },
      };
    });
}
export function applyPlan(s: State, p: ReturnType<typeof simulate>) {
  return validate({
    ...s,
    slots: p.slots,
    history: [s.slots, ...s.history].slice(0, 10),
  });
}
export function backlog(s: State) {
  return s.slots.filter(
    (x) =>
      x.date < today() &&
      !s.closed.includes(x.id) &&
      !s.log.some((l) => l.id === x.id) &&
      s.goals.some(
        (g) => g.id === x.g && active(s, g) && done(s, g.id) < g.total,
      ),
  );
}
export function remember(s: State, g: Goal, rating: string, date: string) {
  if (!rating) return s;
  const source = g.related || g.id;
  const intervals =
    rating === "Mal" ? [1, 2, 3, 7] : g.phase === "Recuerdo" ? [] : [1, 3, 7];
  const goals = [...s.goals];
  for (const d of intervals) {
    const start = add(date, d);
    if (
      (g.due && start > g.due) ||
      goals.some((x) => x.related === source && x.start === start)
    )
      continue;
    goals.push({
      ...blank(g.area),
      related: source,
      courseId: g.courseId,
      materialId: g.materialId,
      bundle: g.bundle || source,
      subject: g.subject || g.name,
      name:
        "Recordar · " + (s.goals.find((t) => t.id === source)?.name || g.name),
      phase: "Recuerdo",
      unit: "minutos",
      total: 5,
      rate: 60,
      start,
      due: start,
      priority: rating === "Mal" ? 4 : 2,
    });
  }
  return { ...s, goals };
}
export const remaining = (s: State, g: Goal) =>
  Math.max(0, g.total - done(s, g.id));
export function rangeStart(s: State, x: Slot) {
  const g = s.goals.find((g) => g.id === x.g)!;
  const start =
    done(s, g.id) +
    sum(
      s.slots.filter(
        (y) =>
          y.g === x.g &&
          y.date >= today() &&
          (y.date < x.date || (y.date === x.date && y.h < x.h)),
      ),
      (y) => y.q,
    ) +
    (g.unit === "páginas" ? (g.firstPage ?? 1) : 1);
  return start;
}
export function rangeLabel(s: State, x: Slot) {
  const g = s.goals.find((g) => g.id === x.g)!;
  const start = rangeStart(s, x);
  return g.unit === "minutos"
    ? duration(x.q)
    : g.unit + " " + start + "–" + (start + x.q - 1);
}
