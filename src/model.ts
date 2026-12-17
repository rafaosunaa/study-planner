import { z } from "zod";
export const id = () => crypto.randomUUID();
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
export const add = (date: string, n: number) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export const weekday = (date: string) => (new Date(date).getUTCDay() + 6) % 7;
const key = z
  .string()
  .regex(/^[a-zA-Z0-9-]+$/)
  .refine((k) => !Object.hasOwn(Object.prototype, k));
const date = z.iso.date();
const num = z.number().int().min(0).max(10000000);
const positive = num.min(1);
const title = z.string().trim().min(1);
const area = z.object({
  id: key,
  name: title,
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  status: z.enum(["Activa", "Pausada", "Archivada", "Papelera"]),
  hidden: z.boolean(),
  icon: z.string(),
  priority: num,
});
export const goal = z.object({
  id: key,
  area: key,
  name: title,
  group: z.string(),
  unit: title,
  total: positive,
  rate: z.number().min(0.01).max(6000),
  priority: num,
  start: date.or(z.literal("")),
  due: date.or(z.literal("")),
  provisional: z.boolean(),
  fixed: date.or(z.literal("")),
  hour: num.max(1439),
  dep: key.or(z.literal("")),
  notes: z.string(),
  url: z
    .string()
    .refine(
      (s) =>
        !s ||
        (/^https?:\/\//i.test(s) &&
          URL.canParse(s) &&
          !new URL(s).username &&
          !new URL(s).password),
    ),
  file: z.string().optional(),
  filename: z.string().optional(),
  external: z.string().optional(),
  cancel: z.boolean(),
});
const slot = z.object({
  id: key,
  g: key,
  date,
  q: positive,
  m: positive,
  h: num.max(1439),
  lock: z.boolean(),
});
const progress = z.object({ id: key, g: key, date, q: num, m: num });
const windowSchema = z
  .tuple([num.max(1439), num.max(1440)])
  .refine(([a, b]) => a <= b);
const schema = z.object({
  schema: z.literal(1),
  rev: num,
  areas: z.array(area),
  goals: z.array(goal),
  slots: z.array(slot),
  log: z.array(progress),
  week: z.array(windowSchema).length(7),
  exceptions: z.record(date, windowSchema),
  reserve: num.max(1440),
  history: z.array(z.array(slot)),
  batch: z.array(key),
  dark: z.boolean(),
});
export type State = z.infer<typeof schema>;
export type Goal = z.infer<typeof goal>;
export type Area = z.infer<typeof area>;
export type Slot = z.infer<typeof slot>;
export const blankArea = (name: string, color = "#1762ea"): Area => ({
  id: id(),
  name,
  color,
  status: "Activa",
  hidden: false,
  icon: "",
  priority: 2,
});
export const initial = (): State => ({
  schema: 1,
  rev: 0,
  areas: [blankArea("Universidad"), blankArea("Oposiciones", "#8553d6")],
  goals: [],
  slots: [],
  log: [],
  week: Array.from({ length: 7 }, () => [0, 0]),
  exceptions: {},
  reserve: 0,
  history: [],
  batch: [],
  dark: false,
});
export const blank = (area: string): Goal => ({
  id: id(),
  area,
  name: "",
  group: "",
  unit: "páginas",
  total: 1,
  rate: 12,
  priority: 2,
  start: "",
  due: "",
  provisional: false,
  fixed: "",
  hour: 540,
  dep: "",
  notes: "",
  url: "",
  cancel: false,
});
export const sum = <T>(a: T[], fn: (v: T) => number) =>
  a.reduce((s, v) => s + fn(v), 0);
export const done = (s: State, g: string) =>
  sum(
    s.log.filter((l) => l.g === g),
    (l) => l.q,
  );
export const minutes = (g: Goal, q: number) => Math.ceil((q * 60) / g.rate);
export function validate(data: unknown) {
  const s = schema.parse(data);
  for (const rows of [s.areas, s.goals, s.log, s.slots, ...s.history])
    if (new Set(rows.map((r) => r.id)).size !== rows.length)
      throw Error("Identificador repetido");
  for (const g of s.goals) {
    if (
      !s.areas.some((a) => a.id === g.area) ||
      done(s, g.id) > g.total ||
      (g.due && g.start > g.due) ||
      (g.fixed &&
        (g.fixed < g.start ||
          (g.due && g.fixed > g.due) ||
          g.hour + minutes(g, g.total) > 1440))
    )
      throw Error("Revisa área, fechas, duración y progreso de " + g.name);
    const visited = new Set([g.id]);
    let dep = g.dep;
    while (dep) {
      const p = s.goals.find((x) => x.id === dep);
      if (!p || visited.has(dep))
        throw Error("Dependencia circular o inexistente");
      visited.add(dep);
      dep = p.dep;
    }
  }
  for (const row of [...s.log, ...s.slots, ...s.history.flat()])
    if (!s.goals.some((g) => g.id === row.g))
      throw Error("Objetivo inexistente");
  return s;
}
export const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export const parseTime = (s: string) =>
  Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
