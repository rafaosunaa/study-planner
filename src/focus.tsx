import { FileLink } from "./courses.tsx";
import { useEffect, useState } from "react";
import type { State, Slot } from "./model.ts";
import { rangeStart, rangeLabel } from "./study.ts";
export function timerValue(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storeTimer(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* The running timer remains in memory. */
  }
}
type Timer = {
  key: string;
  minutes: number;
  start: number;
  elapsed: number;
  round: number;
  rest: boolean;
  studied: number;
};
export function Focus({
  s,
  x,
  finish,
}: {
  s: State;
  x: Slot;
  finish: (minutes: number) => void;
}) {
  const key = "focus-" + x.id;
  const [timer, set] = useState<Timer>(
    () =>
      JSON.parse(timerValue(key) ?? "null") ?? {
        key,
        start: 0,
        minutes: 0,
        round: 0,
        rest: false,
        elapsed: 0,
        studied: 0,
      },
  );
  const [now, refresh] = useState(Date.now);
  useEffect(() => {
    const handle = setInterval(() => refresh(Date.now()), 500);
    return () => clearInterval(handle);
  }, []);
  useEffect(() => {
    if (!timer.minutes) return;
    storeTimer(key, JSON.stringify(timer));
    return () => {
      if (timer.start && timerValue(key) === JSON.stringify(timer)) {
        storeTimer(
          key,
          JSON.stringify({
            ...timer,
            start: 0,
            elapsed: timer.elapsed + Math.max(0, Date.now() - timer.start),
          }),
        );
      }
    };
  }, [timer, key]);
  const limit =
    (timer.rest
      ? timer.round % 4 === 0
        ? 20
        : timer.minutes / 5
      : timer.minutes) * 60000;
  const elapsed = Math.min(
    limit,
    timer.elapsed + (timer.start ? Math.max(0, now - timer.start) : 0),
  );
  const left = Math.ceil((limit - elapsed) / 1000),
    total = timer.studied + (timer.rest ? 0 : elapsed);
  const goal = s.goals.find((g) => g.id === x.g)!;
  const material = s.materials.find((m) => m.id === goal.materialId);
  const prior = s.log
    .filter((l) => l.g === goal.id && l.note)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  function start(minutes: number) {
    const time = Date.now();
    refresh(time);
    set({
      ...timer,
      minutes,
      rest: false,
      elapsed: 0,
      start: time,
      studied: total,
    });
  }
  return (
    <div className="focus">
      <h2>
        {goal.subject} · {goal.name}
      </h2>
      <p>{rangeLabel(s, x)}</p>
      {material && (
        <FileLink
          m={material}
          start={goal.unit === "páginas" ? rangeStart(s, x) : 1}
        />
      )}
      {prior && <p>Tu última nota · {prior.note}</p>}
      <small>Al cerrar se pausa el cronómetro.</small>
      {!timer.minutes || (!left && timer.minutes === 10) ? (
        <>
          <p>
            {timer.minutes
              ? "¿Quieres seguir? El tiempo ya cuenta."
              : "Elige un bloque de estudio."}
          </p>
          <div className="actions">
            {[10, 25, 50].map((m) => (
              <button key={m} className="primary" onClick={() => start(m)}>
                {m === 10 ? "Arranque de 10 min" : m + " + " + m / 5}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <b>{timer.rest ? "Descanso" : "Ronda " + (timer.round + 1)}</b>
          <h1>
            {String(Math.floor(left / 60)).padStart(2, "0")}:
            {String(left % 60).padStart(2, "0")}
          </h1>
          {left ? (
            <button
              className="primary"
              onClick={() =>
                set({ ...timer, elapsed, start: timer.start ? 0 : Date.now() })
              }
            >
              {timer.start ? "Pausar" : "Continuar"}
            </button>
          ) : (
            <button
              className="primary"
              onClick={() =>
                timer.rest
                  ? start(timer.minutes)
                  : set({
                      ...timer,
                      rest: true,
                      round: timer.round + 1,
                      studied: total,
                      elapsed: 0,
                      start: Date.now(),
                    })
              }
            >
              {timer.rest
                ? "Otra ronda"
                : (timer.round + 1) % 4 === 0
                  ? "Descanso largo · 20 min"
                  : "Descansar"}
            </button>
          )}
        </>
      )}
      {timer.minutes > 0 && (
        <button
          onClick={() => {
            storeTimer(key, JSON.stringify({ ...timer, start: 0, elapsed }));
            finish(total ? Math.max(1, Math.round(total / 60000)) : 0);
          }}
        >
          Terminar
        </button>
      )}
    </div>
  );
}
