import { CourseDestination } from "./forms.tsx";
import { useState } from "react";
import {
  blank,
  clock,
  done,
  id,
  minutes,
  parseTime,
  sum,
  today,
  validate,
  type State,
  type Goal,
} from "./model.ts";
import { simulate } from "./planner.ts";
import { academyRows, applyPlan, duration, workload } from "./study.ts";
import { days, Destination, Field, Form, type Commit } from "./forms.tsx";
import { Diff } from "./plan.tsx";
type Props = { s: State; commit: Commit };
type Range = [number, number];
export function Availability({ s, commit }: Props) {
  const [week, set] = useState<Range[][]>(
    s.week.map((w, i) => [w, ...s.extra[i]]),
  );
  const [date, pick] = useState(""),
    [special, change] = useState<Range[]>([[0, 0]]);
  function row(label: string, list: Range[], update: (v: Range[]) => void) {
    return (
      <div className="wide intervals" key={label}>
        <b>{label}</b>
        <div>
          {list.map((pair, i) => (
            <div className="row" key={i}>
              {pair.map((n, j) => (
                <input
                  type="time"
                  required
                  aria-label={
                    label + " " + (j ? "fin" : "inicio") + " " + (i + 1)
                  }
                  key={j}
                  value={clock(n)}
                  onChange={(e) => {
                    if (e.target.value) {
                      const next = structuredClone(list);
                      next[i][j] = parseTime(e.target.value);
                      update(next);
                    }
                  }}
                />
              ))}
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => update(list.filter((_, k) => k !== i))}
                >
                  Quitar
                </button>
              )}
              {pair[0] > pair[1] && (
                <small className="error">Fin anterior al inicio</small>
              )}
            </div>
          ))}
        </div>
        <button type="button" onClick={() => update([...list, [0, 0]])}>
          + Tramo
        </button>
      </div>
    );
  }
  return (
    <Form
      submit={(v) => {
        const exceptions = { ...s.exceptions },
          extra = { ...s.special };
        if (date) {
          if (v.clear) {
            delete exceptions[date];
            delete extra[date];
          } else {
            exceptions[date] = special[0];
            extra[date] = special.slice(1);
          }
        }
        if ([...week.flat(), ...special].some(([a, b]) => b < a))
          throw Error("Corrige las franjas indicadas");
        return commit(
          {
            ...s,
            week: week.map((w) => w[0]),
            extra: week.map((w) => w.slice(1)),
            reserve: +v.reserve,
            exceptions,
            special: extra,
          },
          "Horario guardado. Actualiza el plan para redistribuir las sesiones.",
        );
      }}
    >
      <p className="wide">
        Hora de Madrid. Horas iguales indican descanso. Los tramos solapados
        solo cuentan una vez.
      </p>
      {days.map((d, i) =>
        row(d, week[i], (w) => set(week.map((old, j) => (j === i ? w : old)))),
      )}
      <Field
        name="reserve"
        type="number"
        label="Reserva diaria (min)"
        value={s.reserve}
      />
      <label>
        Excepción por fecha
        <input
          type="date"
          value={date}
          onChange={(e) => {
            const d = e.target.value;
            pick(d);
            change([s.exceptions[d] ?? [0, 0], ...(s.special[d] ?? [])]);
          }}
        />
      </label>
      {date && (
        <>
          {row("Solo ese día", special, change)}
          <label>
            <input type="checkbox" name="clear" /> Quitar excepción
          </label>
        </>
      )}
      <small className="wide">
        {Object.entries(s.exceptions)
          .map(
            ([d, w]) =>
              d +
              " · " +
              [w, ...(s.special[d] ?? [])]
                .map((r) => r.map(clock).join("–"))
                .join(", "),
          )
          .join(" / ")}
      </small>
    </Form>
  );
}
export function Academy({ s, commit, area }: Props & { area: string }) {
  const [next, preview] = useState<State>();
  return (
    <>
      <Form
        label="Revisar calendario"
        submit={(v) => {
          const rows = academyRows(v.text, v.area, +v.year, s);
          preview(
            validate({
              ...s,
              goals: [
                ...s.goals.map((g) => rows.find((r) => r.old === g)?.g ?? g),
                ...rows.filter((r) => !r.old).map((r) => r.g),
              ],
            }),
          );
        }}
      >
        <Destination s={s} area={area} />
        <Field
          name="year"
          type="number"
          label="Año inicial"
          value={+today().slice(0, 4)}
        />
        <label className="wide">
          Tema o prueba · Cantidad · Fecha
          <textarea
            name="text"
            required
            rows={6}
            placeholder={"Tema 1; 40 páginas; 21/12\nSimulacro; ; 08/01"}
            onChange={() => preview(undefined)}
          />
        </label>
        <small className="wide">
          Sin cantidad se proponen 180 minutos. El paso de diciembre a enero
          avanza el año.
        </small>
      </Form>
      {next && <Changes s={s} next={next} commit={commit} />}
    </>
  );
}
function Changes({
  s,
  next,
  commit,
}: {
  s: State;
  next: State;
  commit: Commit;
}) {
  const p = simulate(next, today(), 7);
  const changed = next.goals.filter(
    (g) => s.goals.find((x) => x.id === g.id)?.due !== g.due,
  );
  return (
    <>
      <h3>Revisión del plan</h3>
      {changed.map((g) => (
        <p key={g.id}>
          {g.subject} · {g.name} ·{" "}
          {s.goals.find((x) => x.id === g.id)?.due || "Nuevo"} →{" "}
          {g.due || "Sin fecha"}
        </p>
      ))}
      {!changed.length && (
        <p>Sin cambios de fecha. Se conservan las unidades realizadas.</p>
      )}
      <Diff s={next} result={p} />
      <button
        className="primary"
        onClick={() => commit(applyPlan(next, p), "Objetivos y plan guardados")}
      >
        Guardar y aplicar plan
      </button>
      <button
        onClick={() =>
          commit(next, "Datos guardados. Actualiza el plan cuando quieras.")
        }
      >
        Guardar sin redistribuir
      </button>
    </>
  );
}
export function Wizard({
  s,
  commit,
  area,
  edit,
  courseId,
}: { area: string; edit?: Goal; courseId?: string } & Props) {
  const [step, jump] = useState(1),
    [bundle] = useState(edit?.bundle ?? edit?.id ?? id());
  const old = s.goals.filter(
    (g) => (g.bundle || g.id) === bundle && g.phase !== "Recuerdo",
  );
  const [base, set] = useState<Goal>(
    edit ?? { ...blank(area), courseId, kind: "Examen", margin: 3, rate: 0 },
  );
  const [parts, change] = useState(() =>
    old.length
      ? old.filter((g) => g.phase === "Estudio")
      : [{ ...blank(area), rate: 0, total: 0, unit: "" }],
  );
  const [unknown, guess] = useState(edit?.unknown ?? 0),
    [review, percent] = useState(edit?.rehearsal ?? 0),
    [mock, hours] = useState(edit?.mock ?? 0);
  const [next, preview] = useState<State>(),
    [error, fail] = useState("");
  const activity = base.kind === "Actividad";
  function patch(i: number, values: Partial<Goal>) {
    change(parts.map((p, j) => (j === i ? { ...p, ...values } : p)));
  }
  function build() {
    const rows = parts.map((p) => ({
      ...p,
      unknown,
      rehearsal: review,
      mock,
      subject: base.subject || base.name,
      bundle,
      area: base.area,
      courseId: base.courseId,
      due: base.due,
      start: base.start,
      priority: base.priority,
      dep: base.dep,
      notes: base.notes,
      url: base.url,
      kind: base.kind,
      margin: base.margin,
      name: p.name.trim() || base.subject || base.name,
    }));
    const generated = workload(rows, unknown, review, mock, old);
    for (const g of generated)
      if (g.cancel) g.total = Math.max(g.total, done(s, g.id));
      else if (g.total < done(s, g.id))
        throw Error("La cantidad es inferior al progreso de " + g.name);
    preview(
      validate({
        ...s,
        goals: [...s.goals.filter((g) => !old.includes(g)), ...generated],
      }),
    );
    jump(3);
  }
  return (
    <>
      <p>
        Paso {step} de 3 · {["Tipo y fecha", "Contenido", "Revisión"][step - 1]}
      </p>
      {step === 1 && (
        <Form
          label="Continuar"
          submit={(v) => {
            if (v.due && v.start > v.due)
              throw Error("La fecha límite debe ser posterior al inicio");
            set({
              ...base,
              area: v.area,
              courseId: v.courseId || undefined,
              subject: v.subject,
              due: v.due,
              start: v.start,
              priority: +v.priority,
              dep: v.dep,
              url: v.url,
              notes: v.notes,
              margin: +v.margin,
            });
            jump(2);
          }}
        >
          <label>
            Tipo
            <select
              name="kind"
              disabled={!!edit}
              value={base.kind}
              onChange={(e) => {
                const kind = e.target.value as Goal["kind"];
                set({
                  ...base,
                  kind,
                  margin: kind === "Examen" ? 3 : kind === "Actividad" ? 1 : 0,
                });
                change([
                  {
                    ...blank(area),
                    unit: kind === "Actividad" ? "minutos" : "",
                    total: 0,
                    rate: kind === "Actividad" ? 60 : 0,
                  },
                ]);
              }}
            >
              {["Examen", "Actividad", "Otro"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <CourseDestination s={s} area={base.area} courseId={base.courseId} />
          <Field
            name="subject"
            label="Nombre"
            required
            value={base.subject || base.name}
          />
          <Field
            name="due"
            label="Fecha límite"
            type="date"
            required={base.kind !== "Otro"}
            value={base.due}
          />
          <div key={base.kind}>
            <Field
              name="margin"
              label="Margen en días"
              type="number"
              value={base.margin}
            />
          </div>
          <details className="wide">
            <summary>Más opciones</summary>
            <label>
              Prioridad
              <select name="priority" defaultValue={base.priority}>
                <option value="1">Baja</option>
                <option value="2">Normal</option>
                <option value="3">Importante</option>
                <option value="4">Urgente</option>
              </select>
            </label>
            <Field name="start" label="Desde" type="date" value={base.start} />
            <label>
              Requiere terminar
              <select name="dep" defaultValue={base.dep}>
                <option value="">Nada</option>
                {s.goals
                  .filter((g) => !old.includes(g))
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
              </select>
            </label>
            <Field name="url" type="url" value={base.url} label="Enlace" />
            <Field name="notes" value={base.notes} label="Notas" />
          </details>
        </Form>
      )}
      {step === 2 && (
        <>
          <h3>{base.subject}</h3>
          <datalist id="units">
            {["páginas", "ejercicios", "preguntas", "minutos"].map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
          {parts.map((p, i) => (
            <section key={p.id} className="fields">
              <label>
                Parte {i + 1}
                <input
                  value={p.name}
                  placeholder={base.subject}
                  onChange={(e) => patch(i, { name: e.target.value })}
                />
              </label>
              <label>
                {activity ? "Horas previstas" : "Cantidad"}
                <input
                  name="total"
                  type="number"
                  min=".01"
                  step="any"
                  value={p.total ? (activity ? p.total / 60 : p.total) : ""}
                  onChange={(e) =>
                    patch(i, {
                      total: activity
                        ? Math.round(+e.target.value * 60)
                        : +e.target.value,
                    })
                  }
                />
                {p.total < 0 && (
                  <small className="error">Indica una cantidad positiva</small>
                )}
              </label>
              {!activity && (
                <>
                  <label>
                    Unidad
                    <input
                      name="unit"
                      placeholder="Páginas, ejercicios…"
                      list="units"
                      value={p.unit}
                      disabled={!!done(s, p.id)}
                      onChange={(e) => patch(i, { unit: e.target.value })}
                    />
                  </label>
                  <label>
                    Unidades por hora
                    <input
                      type="number"
                      min=".01"
                      name="rate"
                      value={p.rate || ""}
                      onChange={(e) => patch(i, { rate: +e.target.value })}
                    />
                  </label>
                  <label>
                    Dificultad
                    <select
                      value={p.factor}
                      onChange={(e) => patch(i, { factor: +e.target.value })}
                    >
                      <option value="1">Fácil</option>
                      <option value="1.3">Media</option>
                      <option value="1.7">Difícil</option>
                    </select>
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={p.auto}
                      onChange={(e) => patch(i, { auto: e.target.checked })}
                    />{" "}
                    Medir ritmo desde la primera sesión
                  </label>
                </>
              )}
              {parts.length > 1 &&
                !old.includes(p) &&
                !old.some((g) => g.id === p.id) && (
                  <button onClick={() => change(parts.filter((x) => x !== p))}>
                    Quitar parte
                  </button>
                )}
            </section>
          ))}
          <button
            onClick={() => {
              change([
                ...parts,
                {
                  ...blank(area),
                  unit: parts[0].unit,
                  rate: parts[0].rate,
                  total: 0,
                },
              ]);
              guess(Math.max(0, unknown - 1));
            }}
          >
            + Añadir parte
          </button>
          <details>
            <summary>Estimaciones y repasos</summary>
            <div className="fields">
              <label>
                Partes por conocer
                <input
                  type="number"
                  min="0"
                  value={unknown}
                  onChange={(e) => guess(+e.target.value)}
                />
              </label>
              {base.kind === "Examen" && (
                <>
                  <label>
                    Repaso adicional (%)
                    <input
                      type="number"
                      min="0"
                      value={review}
                      onChange={(e) => percent(+e.target.value)}
                    />
                  </label>
                  <label>
                    Simulacros (horas)
                    <input
                      type="number"
                      min="0"
                      value={mock}
                      step=".5"
                      onChange={(e) => hours(+e.target.value)}
                    />
                  </label>
                </>
              )}
            </div>
          </details>
          {error && <p className="error">{error}</p>}
          <button
            className="primary"
            onClick={() => {
              try {
                if (
                  !Number.isInteger(unknown) ||
                  !Number.isInteger(review) ||
                  unknown < 0 ||
                  review < 0 ||
                  mock < 0 ||
                  parts.some((p) => !p.total || !p.rate || !p.unit.trim())
                )
                  throw Error("Revisa cantidades, ritmo y horas.");
                build();
              } catch (e) {
                fail(String(e));
              }
            }}
          >
            Revisar plan
          </button>
        </>
      )}
      {step === 3 && next && (
        <>
          <h3>
            {duration(
              sum(
                next.goals.filter((g) => g.bundle === bundle && !g.cancel),
                (g) => minutes(g, g.total),
              ),
            )}
          </h3>
          <Changes s={s} next={next} commit={commit} />
        </>
      )}
      {step > 1 && <button onClick={() => jump(step - 1)}>Volver</button>}
    </>
  );
}
