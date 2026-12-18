import { ask, warn } from "./messages.ts";
import { useState, type ReactNode } from "react";
import {
  blank,
  clock,
  blankArea,
  done,
  id,
  minutes,
  parseTime,
  today,
  validate,
  type Area,
  type Goal,
  type State,
} from "./model.ts";
import { csv, download, encode, fingerprint, inspect } from "./imports.ts";
import { normalize } from "./planner.ts";
export type Commit = (s: State, message?: string) => Promise<void>;
type Props = { s: State; commit: Commit };
export const days = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export function Form({
  children,
  submit,
  label = "Guardar",
}: {
  children: ReactNode;
  submit: (v: Record<string, string>) => unknown;
  label?: string;
}) {
  const [error, setError] = useState("");
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        const bad = Array.from(
          e.currentTarget.querySelectorAll<HTMLInputElement>(
            "input,textarea,select",
          ),
        ).find((input) => !input.validity.valid);
        if (bad) {
          bad.focus();
          bad.setAttribute("aria-invalid", "true");
          const tip = document.createElement("small");
          tip.className = "error";
          tip.textContent = "Revisa este campo. " + bad.validationMessage;
          bad.after(tip);
          bad.oninput = () => {
            tip.remove();
            bad.removeAttribute("aria-invalid");
          };
          return;
        }
        try {
          await submit(
            Object.fromEntries(new FormData(e.currentTarget)) as Record<
              string,
              string
            >,
          );
        } catch (err) {
          setError(err instanceof Error ? err.message : "Datos inválidos");
        }
      }}
    >
      <div className="fields">{children}</div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="primary">{label}</button>
    </form>
  );
}
export function Field({
  name,
  label,
  value = "",
  type = "text",
  min = 0,
  required = false,
}: {
  name: string;
  label: string;
  value?: string | number;
  type?: string;
  min?: number;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        defaultValue={value}
        type={type}
        required={required || type === "number" || type === "time"}
        min={type === "number" ? min : undefined}
        step={name === "rate" ? "0.01" : undefined}
      />
    </label>
  );
}
export function AreaForm({
  s,
  a = blankArea(""),
  commit,
}: { a?: Area } & Props) {
  return (
    <Form
      submit={async (v) => {
        const areas = s.areas.filter((x) => x.id !== a.id);
        areas.splice(+v.order - 1, 0, {
          ...a,
          name: v.name,
          color: v.color,
          icon: v.icon,
          priority: +v.priority,
          status: v.status as Area["status"],
          hidden: !!v.hidden,
        });
        const affected = s.goals.filter(
          (g) =>
            g.area === a.id &&
            !g.cancel &&
            (g.fixed || g.due) &&
            done(s, g.id) < g.total,
        );
        if (
          affected.length &&
          v.status !== a.status &&
          ["Pausada", "Archivada"].includes(v.status)
        ) {
          if (!v.move)
            throw Error(
              "Hay " +
                affected.length +
                " partes con fecha pendientes. Termínalas antes de cambiar el estado o elige un área de destino.",
            );
          if (
            !(await ask(
              "Se moverán " +
                affected.length +
                " partes pendientes antes de cambiar el estado. ¿Continuar?",
            ))
          )
            return;
          return commit({
            ...s,
            areas,
            goals: s.goals.map((g) =>
              affected.includes(g) ? { ...g, area: v.move } : g,
            ),
          });
        }
        return commit({ ...s, areas });
      }}
    >
      <Field label="Nombre" name="name" required value={a.name} />
      <Field name="icon" label="Icono o emoji" value={a.icon} />
      <Field name="color" label="Color" type="color" value={a.color} />
      <Field
        name="order"
        type="number"
        min={1}
        label="Posición"
        value={
          s.areas.findIndex((x) => x.id === a.id) + 1 || s.areas.length + 1
        }
      />
      <label>
        Prioridad
        <select name="priority" defaultValue={a.priority}>
          <option value={1}>Baja</option>
          <option value={2}>Normal</option>
          <option value={3}>Importante</option>
          <option value={4}>Urgente</option>
        </select>
      </label>
      <label>
        Estado
        <select
          name="status"
          defaultValue={a.status === "Papelera" ? "Activa" : a.status}
        >
          {["Activa", "Pausada", "Archivada"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        <input name="hidden" type="checkbox" defaultChecked={a.hidden} />{" "}
        Ocultar en el menú
      </label>
      {s.areas.includes(a) && (
        <label className="wide">
          Si pausas o archivas, mover pendientes con fecha a
          <select name="move">
            <option value="">Terminar primero</option>
            {s.areas
              .filter((x) => x.id !== a.id && x.status === "Activa")
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
        </label>
      )}
      {s.areas.includes(a) && a.status !== "Papelera" && (
        <button
          type="button"
          onClick={async () => {
            if (
              await ask(
                "¿Mover a la papelera el área y sus " +
                  s.goals.filter((g) => g.area === a.id).length +
                  " objetivos? Puedes recuperarlos en Configuración.",
              )
            )
              commit({
                ...s,
                areas: s.areas.map((x) =>
                  x === a ? { ...a, status: "Papelera" } : x,
                ),
              });
          }}
        >
          Mover a papelera
        </button>
      )}
    </Form>
  );
}
export function Destination({ s, area }: { s: State; area: string }) {
  return (
    <label>
      Área
      <select name="area" required defaultValue={area}>
        {s.areas
          .filter((a) => a.status !== "Papelera")
          .map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
      </select>
    </label>
  );
}
export function GoalForm({ s, g, commit }: { g: Goal } & Props) {
  const previous = s.goals.find((x) => x.id === g.id);
  return (
    <Form
      submit={(v) => {
        const updated = {
          ...g,
          ...v,
          total: +v.total,
          rate: +v.rate,
          hour: parseTime(v.hour),
          priority: +v.priority,
          provisional: !!v.provisional,
          cancel: !!v.cancel,
        };
        if (done(s, g.id) && g.unit !== v.unit)
          throw Error("Con progreso registrado conserva la unidad original.");
        const next = {
          ...s,
          goals: previous
            ? s.goals.map((x) => (x.id === g.id ? updated : x))
            : [...s.goals, updated],
        };
        if (previous?.fixed || v.fixed) {
          next.slots = s.slots.filter((x) => x.g !== g.id);
          if (v.fixed)
            next.slots.push({
              id: id(),
              g: g.id,
              date: v.fixed,
              q: updated.total,
              h: updated.hour,
              m: minutes(updated, updated.total),
              lock: true,
            });
          next.history = [];
        }
        next.slots = normalize(next, today());
        return commit(
          next,
          "Objetivo guardado. Actualiza el plan para distribuir el trabajo flexible.",
        );
      }}
    >
      <Field name="name" label="Título" required value={g.name} />
      <Destination s={s} area={g.area} />
      <Field
        name="group"
        label="Proyecto / asignatura / tema"
        value={g.group}
      />
      <Field name="unit" label="Unidad" required value={g.unit} />
      <Field
        name="total"
        type="number"
        min={1}
        label="Cantidad total"
        value={g.total}
      />
      <Field
        name="rate"
        type="number"
        min={0.01}
        label="Unidades por hora"
        value={g.rate}
      />
      <Field name="start" type="date" label="Desde" value={g.start} />
      <Field name="due" type="date" label="Fecha límite" value={g.due} />
      <label>
        <input
          type="checkbox"
          name="provisional"
          defaultChecked={g.provisional}
        />{" "}
        Plazo provisional
      </label>
      <label>
        Prioridad
        <select name="priority" defaultValue={g.priority}>
          <option value={1}>Baja</option>
          <option value={2}>Normal</option>
          <option value={3}>Importante</option>
          <option value={4}>Urgente</option>
        </select>
      </label>
      <Field
        name="fixed"
        label="Día fijo (opcional)"
        type="date"
        value={g.fixed}
      />
      <Field
        name="hour"
        label="Hora si es fijo"
        type="time"
        value={clock(g.hour)}
      />
      <label>
        Requiere terminar
        <select name="dep" defaultValue={g.dep}>
          <option value="">Nada</option>
          {s.goals
            .filter((x) => x.id !== g.id)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
        </select>
      </label>
      <Field name="url" type="url" label="Enlace al recurso" value={g.url} />
      <Field name="notes" label="Notas" value={g.notes} />
      <label>
        <input name="cancel" type="checkbox" defaultChecked={g.cancel} />{" "}
        Cancelado
      </label>
      {g.file && (
        <button
          type="button"
          onClick={async () => {
            if (await ask("¿Quitar el archivo sin borrar el progreso?"))
              commit({
                ...s,
                goals: s.goals.map((x) =>
                  x.id === g.id
                    ? { ...x, file: undefined, filename: undefined }
                    : x,
                ),
              });
          }}
        >
          Quitar adjunto
        </button>
      )}
      {previous && (
        <button
          type="button"
          onClick={async () => {
            if (
              await ask(
                "¿Eliminar el objetivo, sus sesiones, revisiones y progreso?",
              )
            )
              commit({
                ...s,
                goals: s.goals.filter((x) => x.id !== g.id),
                slots: s.slots.filter((x) => x.g !== g.id),
                log: s.log.filter((x) => x.g !== g.id),
                history: [],
              });
          }}
        >
          Eliminar objetivo
        </button>
      )}
    </Form>
  );
}
export async function eraseBatch(s: State, commit: Commit) {
  if (s.log.some((l) => s.batch.includes(l.g)))
    return warn(
      "El lote tiene progreso. Revisa los objetivos individualmente.",
    );
  if (
    await ask("¿Quitar los objetivos de la última importación y sus sesiones?")
  )
    commit({
      ...s,
      batch: [],
      history: [],
      goals: s.goals.filter((g) => !s.batch.includes(g.id)),
      slots: s.slots.filter((x) => !s.batch.includes(x.g)),
    });
}
export function ImportForm({ s, area, commit }: { area: string } & Props) {
  const [text, set] = useState(""),
    [file, attach] = useState<File>(),
    [busy, wait] = useState(false);
  return (
    <Form
      label="Revisar altas"
      submit={async (v) => {
        const rows = csv(text, v.area);
        const seen = new Set(
          s.goals.flatMap((g) => [fingerprint(g), g.external || ""]),
        );
        const fresh = rows.filter((g) => {
          const f = fingerprint(g);
          if (seen.has(f) || (g.external && seen.has(g.external))) return false;
          seen.add(f);
          if (g.external) seen.add(g.external);
          return true;
        });
        const summary =
          fresh.length +
          " altas · " +
          (rows.length - fresh.length) +
          " duplicados omitidos";
        if (!fresh.length) return warn(summary);
        if (!(await ask(summary + ". ¿Guardar?"))) return;
        if (file) {
          fresh[0].file = await encode(file);
          fresh[0].filename = file.name;
        }
        await commit(
          {
            ...s,
            batch: fresh.map((g) => g.id),
            goals: s.goals.concat(fresh),
            slots: [
              ...s.slots,
              ...fresh
                .filter((g) => g.fixed)
                .map((g) => ({
                  id: id(),
                  date: g.fixed,
                  g: g.id,
                  h: g.hour,
                  m: minutes(g, g.total),
                  q: g.total,
                  lock: true,
                })),
            ],
          },
          "Importación guardada. Actualiza el plan para ver la carga.",
        );
      }}
    >
      <Destination s={s} area={area} />
      <label>
        Archivo local
        <input
          type="file"
          accept=".csv,.txt,.json,.ics,.pdf,.docx"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            attach(undefined);
            set("");
            if (!f) return;
            wait(true);
            try {
              set(await inspect(f));
              attach(f);
            } catch (err) {
              warn(String(err) + " Puedes pegar una lista manualmente.");
            } finally {
              wait(false);
            }
          }}
        />
      </label>
      <label className="wide">
        {busy ? "Leyendo…" : "Vista previa editable"}
        <textarea
          rows={9}
          disabled={busy}
          required
          value={text}
          onChange={(e) => set(e.target.value)}
          placeholder="Tema 1,120,páginas,12"
        />
      </label>
      <p className="wide">
        Un título por línea o CSV sin cabecera. Orden de columnas: título,
        cantidad, unidad, unidades/hora, plazo, día fijo, hora, ID externo.
        Fechas AAAA-MM-DD. Comprueba los valores sugeridos. El archivo queda en
        el primer objetivo nuevo.
      </p>
    </Form>
  );
}
export function Backup({ s, commit }: Props) {
  return (
    <>
      <button onClick={() => download("study-planner.json", JSON.stringify(s))}>
        Exportar copia JSON
      </button>
      <label>
        Restaurar copia
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const next = validate(JSON.parse(await f.text()));
              if (
                await ask(
                  next.areas.length +
                    " áreas, " +
                    next.goals.length +
                    " objetivos y " +
                    next.log.length +
                    " registros. ¿Reemplazar los datos locales?",
                )
              )
                await commit(next);
            } catch {
              warn("Copia no válida. Se conservan tus datos.");
            }
          }}
        />
      </label>
    </>
  );
}
export function demo(s: State) {
  const a = blankArea("Demo · Ciencias", "#078165");
  return {
    ...s,
    areas: [...s.areas, a],
    goals: [
      ...s.goals,
      ...[
        "Repasar el ciclo celular",
        "Resolver ejercicios de genética",
        "Test de biología",
      ].map((name, i) => ({
        ...blank(a.id),
        name,
        unit: ["páginas", "ejercicios", "preguntas"][i],
        total: [18, 6, 30][i],
        rate: [18, 6, 30][i],
        fixed: today(),
        hour: 600 + 90 * i,
      })),
    ],
  };
}
