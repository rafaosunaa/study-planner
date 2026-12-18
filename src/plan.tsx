import { useState } from "react";
import { today, clock, done, id, sum, type Slot, type State } from "./model.ts";
import { simulate, normalize, ranges } from "./planner.ts";
import { Field, Form, type Commit } from "./forms.tsx";
import { applyPlan, backlog, duration, remember } from "./study.ts";
type Props = { s: State; commit: Commit };
export function Diff({
  s,
  result,
}: {
  s: State;
  result: ReturnType<typeof simulate>;
}) {
  const rows = result.proposed;
  const removed = s.slots.filter(
    (x) =>
      x.date >= today() &&
      !result.slots.some((y) => y.id === x.id && y.q === x.q && y.m === x.m),
  );
  const deficit = sum(result.missing, (r) => r.m);
  return (
    <section>
      <b>
        {rows.length} sesiones · {removed.length} cambios ·{" "}
        {deficit ? duration(deficit) + " sin asignar" : "Sin déficit"}
      </b>
      {result.warnings.map((w, i) => (
        <p key={i} className="warning">
          {w}
        </p>
      ))}
      {result.missing.map(({ g, m, q }) => (
        <p key={g.id} className="warning">
          {g.subject} · {g.name} · {q} {g.unit} sin asignar ({duration(m)})
        </p>
      ))}
      <div className="changes">
        {[...new Set([...rows, ...removed].map((x) => x.date))]
          .sort()
          .map((d) => (
            <details key={d}>
              <summary>
                {d} ·{" "}
                {duration(
                  sum(
                    result.slots.filter((x) => x.date === d),
                    (x) => x.m,
                  ),
                )}
              </summary>
              {[...removed, ...rows]
                .filter((x) => x.date === d)
                .map((x) => (
                  <p
                    key={(removed.includes(x) ? "old" : "new") + x.id}
                    className={
                      removed.includes(x)
                        ? "removed"
                        : s.slots.some((y) => y.id === x.id && y.q === x.q)
                          ? ""
                          : "changed"
                    }
                  >
                    {removed.includes(x) ? "Antes · " : ""}
                    {clock(x.h)} · {s.goals.find((g) => g.id === x.g)?.name} ·{" "}
                    {x.q} uds. · {duration(x.m)}
                  </p>
                ))}
            </details>
          ))}
      </div>
    </section>
  );
}
export function Proposal({
  s,
  commit,
  area,
  quick = false,
  missed = false,
  advance = false,
}: Props & {
  area: string;
  quick?: boolean;
  missed?: boolean;
  advance?: boolean;
}) {
  const [budget, limit] = useState<number>(),
    [checked, tick] = useState<string[]>([]),
    [policy, setPolicy] = useState(""),
    [scope, select] = useState(area),
    [n, setDays] = useState(7),
    [early, rush] = useState(advance);
  const past = backlog(s);
  let next = { ...s };
  if (missed) {
    for (const x of past.filter((x) => checked.includes(x.id))) {
      const g = s.goals.find((g) => g.id === x.g)!;
      next = record(
        next,
        x,
        Math.min(x.q, g.total - done(next, g.id)),
        x.m,
        x.date,
      );
    }
    next.closed = [...s.closed, ...past.map((x) => x.id)];
  }
  if (budget !== undefined) {
    let left =
      budget +
      sum(
        s.log.filter((l) => l.date === today()),
        (l) => l.m,
      ) +
      s.reserve;
    const windows = ranges(s, today()).map(([a, b]): [number, number] => {
      const m = Math.min(b - a, left);
      left -= m;
      return [a, a + m];
    });
    next = {
      ...next,
      exceptions: { ...s.exceptions, [today()]: windows[0] ?? [0, 0] },
      special: { ...s.special, [today()]: windows.slice(1) },
    };
  }
  if (policy === "review")
    next = {
      ...next,
      goals: next.goals.map((g) =>
        g.phase === "Repaso" &&
        s.log.some(
          (l) =>
            l.rating === "Bien" &&
            s.goals.find((t) => t.id === l.g)?.bundle === g.bundle,
        )
          ? { ...g, total: Math.max(done(s, g.id), Math.ceil(g.total / 2)) }
          : g,
      ),
    };
  const p = simulate(next, today(), n, scope, early, policy === "priority");
  const deficit = sum(p.missing, (x) => x.m);
  return (
    <>
      {missed && (
        <>
          <h3>¿Hiciste estas sesiones?</h3>
          {past.map((x) => (
            <label key={x.id}>
              <input
                type="checkbox"
                checked={checked.includes(x.id)}
                onChange={(e) =>
                  tick(
                    e.target.checked
                      ? [...checked, x.id]
                      : checked.filter((k) => k !== x.id),
                  )
                }
              />
              {x.date} · {s.goals.find((g) => g.id === x.g)?.name} · {x.q} uds.
            </label>
          ))}
          <p>
            {past.length - checked.length} sesiones por redistribuir desde hoy.
          </p>
        </>
      )}
      {quick && (
        <div className="actions">
          {[0, 15, 30, 60].map((m) => (
            <button
              key={m}
              className={budget === m ? "active" : ""}
              onClick={() => {
                limit(m);
                rush(true);
              }}
            >
              {m ? m + " min" : "Nada"}
            </button>
          ))}
        </div>
      )}
      {!quick && !missed && (
        <div className="fields">
          <label>
            Alcance
            <select value={scope} onChange={(e) => select(e.target.value)}>
              <option value="">Todas las áreas</option>
              {[...s.areas, ...s.goals].map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Horizonte mínimo (días)
            <input
              type="number"
              name="n"
              min="1"
              max="366"
              defaultValue={7}
              onChange={(e) => {
                if (e.target.validity.valid && +e.target.value)
                  setDays(+e.target.value);
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={early}
              onChange={(e) => rush(e.target.checked)}
            />{" "}
            Adelantar al primer hueco
          </label>
        </div>
      )}
      <p>
        Se calcula hasta el último plazo, respetando bloqueos y priorizando la
        menor holgura.
      </p>
      {(!!deficit || policy) && (
        <>
          <p>
            Para cubrir el déficit añade {duration(deficit)} en Mi horario antes
            de los plazos, o compara estos ajustes.
          </p>
          <select
            aria-label="Alternativas"
            value={policy}
            onChange={(e) => setPolicy(e.target.value)}
          >
            <option value="">Mantener el reparto</option>
            <option value="review">
              Reducir a la mitad repasos valorados bien
            </option>
            <option value="priority">Primero lo marcado como importante</option>
          </select>
        </>
      )}
      <Diff s={next} result={p} />
      <button
        className="primary"
        disabled={quick && budget === undefined}
        onClick={() =>
          commit(
            applyPlan(next, p),
            deficit
              ? "Plan aplicado con " + duration(deficit) + " sin asignar"
              : "Plan actualizado · sin déficit",
          )
        }
      >
        Aplicar plan
      </button>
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
  measured,
}: {
  measured?: number;
  s: State;
  x: Slot;
  commit: Commit;
}) {
  const g = s.goals.find((t) => t.id === x.g)!;
  const prior = s.log.find((l) => l.id === x.id);
  const offset = (g.firstPage ?? 1) - 1;
  const [card, addCard] = useState(!!prior?.card);
  return (
    <>
      <p>
        {g.name} · {done(s, g.id)} de {g.total} {g.unit}
      </p>
      <Form
        label="Registrar progreso"
        submit={(v) => {
          const q = v.page ? +v.page - offset - done(s, g.id) : +v.q;
          if (
            q < 0 ||
            q + done(s, g.id) - (s.log.find((l) => l.id === x.id)?.q ?? 0) >
              g.total
          )
            throw Error("Revisa la página alcanzada o las unidades realizadas");
          const next = record(s, x, q, +v.m, v.date);
          const event = next.log[next.log.length - 1];
          event.rating = v.rating;
          event.note = v.note?.trim();
          if (card) {
            if (!v.question?.trim() || !v.answer?.trim())
              throw Error("Escribe la pregunta y la respuesta");
            event.card = {
              question: v.question.trim(),
              answer: v.answer.trim(),
              next: prior?.card?.next ?? today(),
              history: prior?.card?.history ?? [],
            };
          }
          const reviewed = remember(next, g, v.rating, v.date);
          return commit(
            v.rating
              ? applyPlan(reviewed, simulate(reviewed, today(), 7))
              : reviewed,
            q > x.q || (q === x.q && +v.m > 0 && +v.m < x.m)
              ? "Has ganado tiempo"
              : "Progreso registrado",
          );
        }}
      >
        <Field
          label="Unidades realizadas"
          name="q"
          type="number"
          value={
            g.unit === "minutos" && measured !== undefined
              ? Math.min(measured, x.q)
              : x.q
          }
        />
        <Field
          name="m"
          type="number"
          label="Minutos reales"
          value={measured ?? x.m}
        />
        {g.unit === "páginas" && !s.log.some((l) => l.id === x.id) && (
          <label>
            Última página alcanzada (opcional)
            <input
              name="page"
              type="number"
              min={offset + done(s, g.id)}
              max={offset + g.total}
            />
          </label>
        )}
        <label className="wide">
          Cierra los apuntes y explica lo aprendido durante 5 minutos. ¿Cómo ha
          ido?
          <select name="rating" defaultValue={prior?.rating}>
            <option value="">Sin valoración</option>
            <option>Bien</option>
            <option>Regular</option>
            <option>Mal</option>
          </select>
          <small>
            Al valorar se actualiza el plan con los repasos de 1, 3 y 7 días. Si
            sale mal se añade otro.
          </small>
        </label>
        <label className="wide">
          Para la próxima sesión
          <textarea
            name="note"
            defaultValue={prior?.note}
            rows={2}
            placeholder="¿Dónde te quedaste? ¿Qué necesitas practicar?"
          />
        </label>
        <label className="wide">
          <input
            type="checkbox"
            checked={card}
            onChange={(e) => addCard(e.target.checked)}
          />{" "}
          Crear ficha de repaso
        </label>
        {card && (
          <div className="wide recall-fields">
            <Field
              name="question"
              label="Pregunta"
              value={prior?.card?.question}
              required
            />
            <label>
              Respuesta
              <textarea
                required
                name="answer"
                defaultValue={prior?.card?.answer}
              />
            </label>
          </div>
        )}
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
