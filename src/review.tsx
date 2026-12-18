import { useState } from "react";
import {
  add,
  today,
  type State,
  done,
  minutes,
  sum,
  type Exam,
} from "./model.ts";
import type { Commit } from "./forms.tsx";
import { duration, distance } from "./study.ts";
import { active, learned } from "./planner.ts";
import { Layers, ChevronRight } from "lucide-react";

type Event = State["log"][number];
type Card = NonNullable<Event["card"]>;
type Grade = Card["history"][number]["grade"];
export function reviewCards(s: State, course?: string) {
  return s.log
    .filter((l) => {
      const g = s.goals.find((g) => g.id === l.g)!;
      return l.card && (!course || course === g.courseId) && active(s, g);
    })
    .sort((a, b) => a.card!.next.localeCompare(b.card!.next));
}
export function Queue({
  s,
  commit,
  course,
}: {
  s: State;
  commit: Commit;
  course?: string;
}) {
  const all = reviewCards(s, course);
  const [practice, setPractice] = useState(false),
    [shown, reveal] = useState(false);
  const [seen, mark] = useState<string[]>([]),
    [history, setHistory] = useState<{ id: string; grade: Grade }[]>([]);
  const due = all.filter((l) => l.card!.next <= today());
  const queue = (practice ? all : due).filter((l) => !seen.includes(l.id));
  const current = queue[0],
    g = current && s.goals.find((g) => g.id === current.g);
  const persist = async () => {
    const log = s.log.map((l) => {
      const grade = history.find((r) => r.id === l.id)?.grade;
      if (!grade || !l.card) return l;
      const old = l.card.history;
      let streak = 0;
      for (const r of old.slice().reverse()) {
        if (r.grade !== "Bien") break;
        streak++;
      }
      const days =
        grade === "Otra vez"
          ? 1
          : grade === "Difícil"
            ? 2
            : [3, 7, 15, 30][Math.min(3, streak)];
      return {
        ...l,
        card: {
          ...l.card,
          next: add(today(), days),
          history: [...old, { date: today(), grade }],
        },
      };
    });
    await commit(
      { ...s, log },
      history.length === 1
        ? "Ficha repasada. Próxima fecha actualizada."
        : history.length + " fichas repasadas. Próximas fechas actualizadas.",
    );
  };
  function grade(grade: Grade) {
    mark([...seen, current.id]);
    setHistory([...history, { id: current.id, grade }]);
    reveal(false);
  }
  return (
    <div className="recall">
      {current && g ? (
        <>
          <small>
            {g.group || g.subject} · {g.name} · Quedan {queue.length}
          </small>
          <h2>{current.card!.question}</h2>
          {shown ? (
            <>
              <p>{current.card!.answer}</p>
              <div className="actions">
                {(["Otra vez", "Difícil", "Bien"] as Grade[]).map((v) => (
                  <button
                    className={v === "Bien" ? "primary" : ""}
                    key={v}
                    onClick={() => grade(v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <button className="primary" onClick={() => reveal(true)}>
              Ver respuesta
            </button>
          )}
        </>
      ) : (
        <>
          <h3>{seen.length ? "Ronda terminada" : "Todo al día"}</h3>
          {!seen.length && (
            <button onClick={() => setPractice(true)}>Practicar todas</button>
          )}
        </>
      )}
      {history.length > 0 && (
        <button className="active" onClick={persist}>
          Guardar ronda ({history.length})
        </button>
      )}
      <details>
        <summary>Mis fichas ({all.length})</summary>
        {all.map((l) => (
          <div className="card-list" key={l.id}>
            {l.card!.question}
            <small>
              {l.card!.history.length} repasos · Próxima fecha {l.card!.next}
            </small>
          </div>
        ))}
      </details>
    </div>
  );
}
export function RecallButton({
  s,
  open,
  course,
}: {
  s: State;
  open: () => void;
  course?: string;
}) {
  const list = reviewCards(s, course);
  if (!list.length) return null;
  const due = list.filter((l) => l.card!.next <= today()).length;
  return (
    <button className="recall-link" onClick={open}>
      <Layers />
      <span>
        Fichas de repaso
        <small>
          {due
            ? due === 1
              ? "1 pendiente para hoy"
              : due + " pendientes para hoy"
            : "Al día · Próxima " + list[0].card!.next}
        </small>
      </span>
      <ChevronRight />
    </button>
  );
}
export function ExamProgress({ s, e }: { s: State; e: Exam }) {
  const work = s.goals.filter((g) => g.examId === e.id && !g.cancel);
  if (!work.length) return null;
  const cost = sum(work, (g) => minutes(g, g.total));
  const credited = sum(work, (g) => minutes(g, done(s, g.id)));
  const slots = s.slots
    .filter(
      (x) =>
        x.date >= today() && x.date < e.date && work.some((g) => g.id === x.g),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.h - b.h);
  const missing = sum(work, (g) =>
    minutes(
      { ...g, rate: g.auto ? learned(s, g) : g.rate },
      Math.max(
        0,
        g.total -
          done(s, g.id) -
          sum(
            slots.filter((x) => x.g === g.id),
            (x) => x.q,
          ),
      ),
    ),
  );
  return (
    <div className="exam-status">
      <div className="row">
        <b>
          {distance(e.date) < 0
            ? "Examen pasado"
            : distance(e.date) === 0
              ? "Hoy"
              : distance(e.date) + " días para el examen"}
        </b>
        <small>{Math.round((100 * credited) / cost)} % del trabajo</small>
      </div>
      <progress aria-label="Trabajo realizado" max={cost} value={credited} />
      {work.map((g) => (
        <small key={g.id}>
          {g.name} · {done(s, g.id)} de {g.total} {g.unit}
        </small>
      ))}
      {missing > 0 ? (
        <p className="warning">
          {duration(missing)} sin asignar antes del examen
        </p>
      ) : (
        <small>
          {slots.length
            ? "Última sesión prevista · " + slots.at(-1)?.date
            : "Preparación completada"}
        </small>
      )}
    </div>
  );
}
export function Journal({ s, course }: { s: State; course?: string }) {
  const rows = s.log
    .filter((l) =>
      s.goals.some((g) => l.g === g.id && (!course || g.courseId === course)),
    )
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!rows.length) return null;
  const week = Array.from({ length: 7 }, (_, i) => add(today(), i - 6));
  const totals = week.map((d) =>
    sum(
      rows.filter((l) => l.date === d),
      (l) => l.m,
    ),
  );
  return (
    <details className="journal">
      <summary>
        Historial de estudio · {duration(sum(totals, (m) => m))} en 7 días
      </summary>
      <div className="week-bars">
        {week.map((date, i) => (
          <div key={date}>
            <small>{totals[i]} min</small>
            <div
              style={{
                height: Math.max(2, (totals[i] * 65) / Math.max(1, ...totals)),
              }}
            />
            <small>
              {date.slice(8)}/{date.slice(5, 7)}
            </small>
          </div>
        ))}
      </div>
      <p>Solo se suma el tiempo registrado.</p>
      <div className="history">
        {rows.map((l) => (
          <div key={l.id} className="card-list">
            <b>{s.goals.find((g) => g.id === l.g)?.name}</b>
            <small>
              {l.date} · {l.m ? duration(l.m) : "Sin tiempo registrado"} · {l.q}{" "}
              {s.goals.find((g) => g.id === l.g)?.unit} {l.rating}
            </small>
            {l.note && <p>{l.note}</p>}
          </div>
        ))}
      </div>
    </details>
  );
}
