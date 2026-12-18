import test from "node:test";
import assert from "node:assert/strict";
import { initial, blank, add, sum, validate, done } from "../src/model.ts";
import { simulate } from "../src/planner.ts";
const date = "2027-03-28";
function setup(total = 240, cap = 300) {
  const s = initial();
  s.week.fill([540, 540 + cap]);
  s.goals.push({ ...blank(s.areas[0].id), name: "A", total, rate: 60 });
  return s;
}
test("240, 230 y 90", () => {
  const s = setup();
  const g = s.goals[0];
  assert.ok(simulate(s, date, 16).slots.every((x) => x.q === 15));
  s.log.push({ id: "a", g: g.id, q: 10, date, m: 10 });
  const plan = simulate(s, date, 15);
  assert.equal(
    sum(plan.slots, (x) => x.q),
    230,
  );
  assert.deepEqual(plan, simulate(s, date, 15));
  g.total = 120;
  s.log[0].q = 30;
  assert.equal(
    sum(simulate(s, date, 5).slots, (x) => x.q),
    90,
  );
  g.total = 20;
  s.log[0].q = 12;
  assert.equal(simulate(s, date, 1).slots[0].q, 8);
  assert.equal(done(s, g.id), 12);
  s.log.push(s.log[0]);
  assert.throws(() => validate(s));
});
test("déficit y dos áreas", () => {
  const s = setup(1200);
  assert.equal(simulate(s, date, 1).missing[0].m, 900);
  s.goals[0].total = 180;
  s.week.fill([540, 780]);
  s.goals.push({ ...s.goals[0], id: "b", area: s.areas[1].id });
  const p = simulate(s, date, 1);
  assert.equal(
    sum(p.slots, (x) => x.m),
    240,
  );
  assert.equal(p.missing[0].m, 120);
  s.slots = p.slots;
  assert.deepEqual(
    simulate(s, date, 1, s.areas[0].id).slots.find((x) => x.g === "b"),
    p.slots.find((x) => x.g === "b"),
  );
});
test("fechas, sin horas, ciclos, plazos", () => {
  assert.equal(add(date, 1), "2027-03-29");
  assert.equal(add("2027-10-31", 1), "2027-11-01");
  const s = setup(20, 0);
  assert.equal(simulate(s, date, 1).slots.length, 0);
  s.exceptions[date] = [480, 600];
  s.goals[0].due = "2027-03-27";
  assert.equal(simulate(s, date, 1).missing.length, 1);
  s.goals[0].dep = s.goals[0].id;
  assert.throws(() => simulate(s, date, 2));
});
test("bloqueos superpuestos", () => {
  const s = setup(600);
  s.slots = [540, 570].map((h) => ({
    id: "k" + h,
    h,
    m: 60,
    q: 60,
    lock: true,
    date,
    g: s.goals[0].id,
  }));
  const p = simulate(s, date, 1);
  assert.equal(p.warnings.length, 1);
  assert.equal(p.proposed[0].m, 210);
});

import { workload, academyRows, remember } from "../src/study.ts";
import { minutes } from "../src/model.ts";
import { capacity } from "../src/planner.ts";
test("el horizonte visual no concentra el mes en 7 días", () => {
  const s = setup(300);
  s.goals[0].due = add(date, 29);
  const p = simulate(s, date, 7);
  assert.equal(p.slots.length, 30);
  assert.equal(p.slots[0].q, 10);
});
test("franjas múltiples, descanso y sustitución completa", () => {
  const s = setup(300, 120);
  s.extra = s.extra.map(() => [
    [780, 840],
    [810, 900],
  ]);
  assert.equal(capacity(s, date), 240);
  const p = simulate(s, date, 1);
  assert.deepEqual(
    p.slots.map((x) => x.h),
    [540, 780],
  );
  s.exceptions[date] = [0, 0];
  assert.equal(capacity(s, date), 0);
  s.special[date] = [[900, 930]];
  assert.equal(capacity(s, date), 30);
});
test("examen con dificultad, margen y estimación", () => {
  const s = setup();
  const parts = [40, 50, 30].map((total, i) => ({
    ...blank(s.areas[0].id),
    name: "Tema " + i,
    kind: "Examen",
    factor: [1, 1.3, 1.7][i],
    margin: 3,
    due: add(date, 20),
    total,
    rate: 10,
  }));
  s.goals = workload(parts, 0, 50, 3);
  assert.equal(
    sum(s.goals, (g) => minutes(g, g.total)),
    1584,
  );
  assert.equal(workload(parts, 2, 50, 3)[3].total, 624);
  const p = simulate(s, date, 7);
  assert.equal(p.missing.length, 0);
  assert.ok(
    p.slots
      .filter((x) => parts.some((g) => g.id === x.g))
      .every((x) => x.date <= add(date, 17)),
  );
});
test("academia, cambio de fecha, repaso y compatibilidad", () => {
  const s = setup(),
    area = s.areas[0].id;
  const rows = academyRows(
    "Tema 1; 40 páginas; 21/12\nSimulacro; ; 08/01",
    area,
    2027,
    s,
  );
  assert.equal(rows[1].g.due, "2028-01-08");
  s.goals = rows.map((r) => r.g);
  const moved = academyRows("Tema 1; 40 páginas; 22/12", area, 2027, s);
  assert.equal(moved[0].g.id, s.goals[0].id);
  assert.equal(remember(s, s.goals[0], "Mal", date).goals.length, 6);
  delete s.extra;
  delete s.goals[0].factor;
  assert.equal(validate(s).extra.length, 7);
});

import { rangeLabel } from "../src/study.ts";
import { today } from "../src/model.ts";
test("rango del PDF tras avance parcial y otra sesión prevista", () => {
  const s = setup(20);
  const g = s.goals[0];
  g.firstPage = 6;
  g.unit = "páginas";
  s.log.push({ id: "avance", g: g.id, date: today(), q: 3, m: 30 });
  const x = { id: "bloque", g: g.id, date: today(), h: 540, q: 4, m: 40 };
  s.slots.push(x);
  assert.equal(rangeLabel(s, x), "páginas 9–12");
  assert.equal(rangeLabel(s, { ...x, h: 600 }), "páginas 13–16");
});
