import { useState } from "react";
import { today, clock, done, id, type Slot, type State } from "./model.ts";
import { simulate, normalize } from "./planner.ts";
import { Field, Form, type Commit } from "./forms.tsx";
export function Proposal({
  s,
  commit,
  area,
}: {
  s: State;
  commit: Commit;
  area: string;
}) {
  const [result, set] = useState<ReturnType<typeof simulate>>();
  const [scope, select] = useState(area);
  return (
    <>
      <Form
        label="Calcular propuesta"
        submit={(v) => set(simulate(s, today(), +v.n, scope, !!v.early))}
      >
        <label>
          Alcance
          <select
            value={scope}
            onChange={(e) => {
              select(e.target.value);
              set(undefined);
            }}
          >
            <option value="">Todas las áreas</option>
            {s.areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
            {s.goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Días desde hoy
          <input
            type="number"
            min="1"
            max="366"
            required
            defaultValue="7"
            name="n"
            onChange={() => set(undefined)}
          />
        </label>
        <label>
          <input name="early" type="checkbox" onChange={() => set(undefined)} />{" "}
          Adelantar al primer hueco
        </label>
      </Form>
      {result && (
        <section>
          <h3>{result.proposed.length} sesiones nuevas</h3>
          <p>
            Se conservan los bloqueos y el trabajo fuera del alcance. Los plazos
            y la holgura determinan el orden.
          </p>
          {result.warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
          {result.missing.map(({ g, q, m }) => (
            <p className="warning" key={g.id}>
              {g.name} · Sin asignar {q} {g.unit} ({m} min) ·{" "}
              {g.due || "Sin plazo"}
            </p>
          ))}
          {!!result.missing.length && (
            <p>
              Amplía la disponibilidad, reduce la cantidad o revisa los plazos
              flexibles.
            </p>
          )}
          <button
            className="primary"
            onClick={() =>
              commit(
                {
                  ...s,
                  slots: result.slots,
                  history: [s.slots, ...s.history].slice(0, 10),
                },
                "Plan aplicado",
              )
            }
          >
            Aplicar plan
          </button>
          {[
            [
              "Antes",
              s.slots.filter(
                (x) =>
                  !result.slots.some(
                    (y) => y.id === x.id && !result.proposed.includes(y),
                  ),
              ),
            ],
            ["Propuesta", result.proposed],
          ].map(([label, rows]) => (
            <div key={String(label)}>
              <h4>{String(label)}</h4>
              {(rows as Slot[]).map((x) => (
                <p key={x.id}>
                  {x.date} · {clock(x.h)} ·{" "}
                  {s.goals.find((g) => g.id === x.g)?.name} · {x.q} uds. · {x.m}{" "}
                  min
                </p>
              ))}
            </div>
          ))}
        </section>
      )}
    </>
  );
}
export function record(s: State, x: Slot, q: number, m: number, date: string) {
  const log = s.log.filter((l) => l.id !== x.id);
  const slots = s.slots.filter((y) => y.id !== x.id);
  if (q < x.q && s.slots.some((y) => y.id === x.id))
    slots.push({
      ...x,
      id: id(),
      q: x.q - q,
      h: Math.min(1439, x.h + m),
      m: Math.ceil((x.m * (x.q - q)) / x.q),
    });
  const next = { ...s, slots, log: [...log, { id: x.id, g: x.g, q, m, date }] };
  return { ...next, slots: normalize(next, today()) };
}
export function Progress({
  s,
  x,
  commit,
}: {
  s: State;
  x: Slot;
  commit: Commit;
}) {
  const g = s.goals.find((t) => t.id === x.g)!;
  return (
    <>
      <p>
        {g.name} · {done(s, g.id)} de {g.total} {g.unit}
      </p>
      <Form
        label="Registrar progreso"
        submit={(v) =>
          commit(
            record(s, x, +v.q, +v.m, v.date),
            "Progreso registrado. Reorganiza si cambia tu ritmo.",
          )
        }
      >
        <Field label="Unidades realizadas" name="q" type="number" value={x.q} />
        <Field name="m" type="number" label="Minutos reales" value={x.m} />
        <Field
          name="date"
          type="date"
          label="Fecha real"
          required
          value={s.log.find((l) => l.id === x.id)?.date || today()}
        />
      </Form>
      {!g.fixed && s.slots.includes(x) && (
        <Form
          label="Actualizar sesión"
          submit={(v) => {
            const hour = Number(v.h.slice(0, 2)) * 60 + Number(v.h.slice(3));
            if (
              hour + +v.m > 1440 ||
              v.date < g.start ||
              (g.due && v.date > g.due) ||
              +v.q > x.q
            )
              throw Error("Revisa el plazo, las horas y la cantidad.");
            return commit({
              ...s,
              slots: s.slots.map((y) =>
                y === x
                  ? {
                      ...x,
                      date: v.date,
                      h: hour,
                      m: +v.m,
                      q: +v.q,
                      lock: !!v.lock,
                    }
                  : y,
              ),
              history: [],
            });
          }}
        >
          <Field
            name="date"
            type="date"
            label="Mover al día"
            required
            value={x.date}
          />
          <Field name="h" type="time" label="Inicio" value={clock(x.h)} />
          <Field
            name="m"
            type="number"
            min={1}
            label="Minutos previstos"
            value={x.m}
          />
          <Field
            name="q"
            type="number"
            min={1}
            label="Cantidad (hasta la actual)"
            value={x.q}
          />
          <label>
            <input type="checkbox" name="lock" defaultChecked={x.lock} />{" "}
            Bloquear
          </label>
        </Form>
      )}
    </>
  );
}
export function undo(s: State) {
  const next = {
    ...s,
    history: s.history.slice(1),
    slots: [
      ...s.slots.filter((x) => x.date < today()),
      ...s.history[0].filter(
        (x) => x.date >= today() && !s.log.some((l) => l.id === x.id),
      ),
    ],
  };
  return { ...next, slots: normalize(next, today()) };
}
