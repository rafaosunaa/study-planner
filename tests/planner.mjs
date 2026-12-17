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
