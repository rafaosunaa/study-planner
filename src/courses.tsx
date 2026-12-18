import { ExamProgress } from "./review.tsx";
import { Reader, countPages } from "./reader.tsx";
import { useState, type ReactNode } from "react";
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  FileText,
  FolderOpen,
  Link2,
  Plus,
  Upload,
} from "lucide-react";
import {
  blank,
  id,
  today,
  type Course,
  type Material,
  type Exam,
  type State,
} from "./model.ts";
import { Form, Field, Destination, type Commit } from "./forms.tsx";
import { encode } from "./imports.ts";
import { ask } from "./messages.ts";
import { simulate } from "./planner.ts";
import { applyPlan } from "./study.ts";
import { Diff } from "./plan.tsx";

type Props = { s: State; commit: Commit };
type Open = (title: string, content: ReactNode) => void;
type Inside = Props & { c: Course };
const categories = [
  "Temario",
  "Apuntes",
  "Ejercicios",
  "Exámenes anteriores",
  "Otro",
] as const;
const format = (e: Exam) =>
  new Date(e.date + "T12:00Z").toLocaleDateString("es-ES", {
    dateStyle: "long",
    timeZone: "Europe/Madrid",
  }) +
  (e.time ? " · " + e.time : "") +
  (e.place ? " · " + e.place : "");
export function CourseForm({
  s,
  commit,
  area,
  c,
  enter,
}: Props & { area: string; c?: Course; enter: (c: Course) => void }) {
  return (
    <Form
      label={c ? "Guardar cambios" : "Crear asignatura"}
      submit={async (v) => {
        const name = v.name.trim();
        if (
          !name ||
          s.courses.some(
            (x) =>
              x.area === (c?.area || v.area) &&
              x.id !== c?.id &&
              x.name.toLowerCase() === name.toLowerCase(),
          )
        )
          throw Error("Escribe un nombre nuevo para esta área.");
        const course = { id: c?.id ?? id(), area: c?.area || v.area, name };
        if (
          (await commit(
            {
              ...s,
              courses: c
                ? s.courses.map((x) => (x === c ? course : x))
                : [...s.courses, course],
            },
            c ? "Asignatura actualizada" : "Asignatura creada",
          )) !== false
        )
          enter(course);
      }}
    >
      {!c && <Destination s={s} area={area} />}
      <Field
        label="Nombre de la asignatura"
        name="name"
        required
        value={c?.name}
      />
      {c && (
        <button
          type="button"
          onClick={async () => {
            if (
              s.goals.some((g) => g.courseId === c.id) ||
              s.materials.some((m) => m.course === c.id) ||
              s.exams.some((e) => e.course === c.id)
            )
              return ask(
                "Para borrar la asignatura, retira primero sus materiales, objetivos y exámenes.",
              );
            if (await ask("¿Eliminar esta asignatura vacía?"))
              commit({ ...s, courses: s.courses.filter((x) => x !== c) });
          }}
        >
          Eliminar asignatura vacía
        </button>
      )}
    </Form>
  );
}
export function FileLink({ m, start }: { m: Material; start?: number }) {
  if (m.url)
    return (
      <a href={m.url} rel="noreferrer" target="_blank">
        <Link2 />
        {m.name}
      </a>
    );
  if (m.data)
    return (
      <>
        <a
          href={"data:application/octet-stream;base64," + m.data}
          download={m.filename}
        >
          <FileText />
          {m.name}
        </a>
        <Reader m={m} start={start} />
      </>
    );
  return (
    <details>
      <summary>{m.name}</summary>
      <p style={{ whiteSpace: "pre-wrap" }}>{m.text}</p>
    </details>
  );
}
function CheckList({
  items,
  chosen,
  onChange,
}: {
  items: Material[];
  chosen: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <div className="wide picklist">
      {items.map((m) => (
        <label key={m.id}>
          <input
            type="checkbox"
            checked={chosen.includes(m.id)}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...chosen, m.id]
                  : chosen.filter((k) => k !== m.id),
              )
            }
          />
          {m.name} <small>{m.category}</small>
        </label>
      ))}
    </div>
  );
}
function MaterialForm({
  s,
  c,
  commit,
  exam,
  edit,
}: Inside & { exam?: Exam; edit?: Material }) {
  const [kind, set] = useState(
    edit?.url ? "Enlace" : edit?.text ? "Texto" : "Archivos",
  );
  const [files, choose] = useState<File[]>([]),
    [busy, wait] = useState(false);
  const exams = s.exams.filter((e) => e.course === c.id);
  return (
    <Form
      label={
        busy ? "Guardando…" : edit ? "Guardar cambios" : "Guardar material"
      }
      submit={async (v) => {
        if (busy) return;
        const category = v.category as Material["category"];
        const common = { course: c.id, category };
        let rows: Material[] = [];
        wait(true);
        try {
          if (edit || kind !== "Archivos") {
            if (!v.name?.trim()) throw Error("Indica un título.");
            if (
              kind === "Enlace" &&
              (!/^https?:\/\//i.test(v.url) ||
                !URL.canParse(v.url) ||
                new URL(v.url).username ||
                new URL(v.url).password)
            )
              throw Error("Usa un enlace http o https sin credenciales.");
            if (kind === "Texto" && !v.text.trim())
              throw Error("Añade el contenido del temario.");
            rows = [
              {
                ...edit,
                ...common,
                id: edit?.id ?? id(),
                name: v.name.trim(),
                url: v.url,
                text: v.text,
              },
            ];
          } else {
            if (!files.length) throw Error("Elige al menos un archivo.");
            for (const file of files) {
              if (!file.size || file.size > 20 * 1024 * 1024)
                throw Error(file.name + " está vacío o supera los 20 MB.");
              const data = await encode(file);
              const existing = [...s.materials, ...rows].find(
                (m) => m.course === c.id && m.data === data,
              );
              if (!existing)
                rows.push({
                  ...common,
                  id: id(),
                  name: file.name,
                  filename: file.name,
                  pages: /\.pdf$/i.test(file.name)
                    ? await countPages(file)
                    : undefined,
                  data,
                });
              else if (!rows.includes(existing)) rows.push(existing);
            }
          }
          const fresh = rows.filter(
            (m) => !s.materials.some((x) => x.id === m.id),
          );
          const updated = s.exams.map((e) => {
            if (e.course !== c.id) return e;
            const keys = edit
              ? e.materials.filter((k) => k !== edit.id)
              : e.materials;
            return {
              ...e,
              materials: v["exam" + e.id]
                ? [...new Set([...keys, ...rows.map((m) => m.id)])]
                : keys,
            };
          });
          await commit(
            {
              ...s,
              materials: edit
                ? s.materials.map((m) => (m === edit ? rows[0] : m))
                : [...s.materials, ...fresh],
              exams: updated,
            },
            edit
              ? "Material actualizado"
              : fresh.length +
                  " recursos nuevos · " +
                  (rows.length - fresh.length) +
                  " ya existentes",
          );
        } finally {
          wait(false);
        }
      }}
    >
      {!edit && (
        <div className="actions wide">
          {["Archivos", "Enlace", "Texto"].map((k) => (
            <button
              type="button"
              aria-pressed={kind === k}
              key={k}
              className={kind === k ? "active" : ""}
              onClick={() => {
                choose([]);
                set(k);
              }}
            >
              {k}
            </button>
          ))}
        </div>
      )}
      {kind === "Archivos" && !edit ? (
        <label className="drop wide">
          <Upload /> Selecciona uno o varios archivos
          <input
            type="file"
            multiple
            onChange={(e) => choose(Array.from(e.target.files ?? []))}
          />
          <small>
            Hasta 20 MB por archivo. Solo se guardan en este navegador.
          </small>
          {files.map((f, i) => (
            <small key={i}>{f.name}</small>
          ))}
        </label>
      ) : (
        <Field
          label="Título del recurso"
          required
          name="name"
          value={edit?.name}
        />
      )}
      <label>
        Tipo de material
        <select name="category" defaultValue={edit?.category}>
          {categories.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      {kind === "Enlace" && (
        <Field
          name="url"
          type="url"
          label="Enlace al recurso"
          required
          value={edit?.url}
        />
      )}
      {kind === "Texto" && (
        <label className="wide">
          Contenido
          <textarea
            name="text"
            rows={6}
            required
            placeholder="Pega aquí el índice o tus apuntes"
            defaultValue={edit?.text}
          />
        </label>
      )}
      {!!exams.length && (
        <div className="wide picklist">
          <b>Para qué exámenes sirve (opcional)</b>
          {exams.map((e) => (
            <label key={e.id}>
              <input
                type="checkbox"
                name={"exam" + e.id}
                defaultChecked={
                  edit ? e.materials.includes(edit.id) : exam === e
                }
              />
              {e.name} · {e.date}
            </label>
          ))}
        </div>
      )}
      {edit && (
        <button
          type="button"
          onClick={async () => {
            if (
              await ask(
                "¿Eliminar este recurso de la asignatura y sus exámenes? Se conservarán el plan y el progreso.",
              )
            )
              commit({
                ...s,
                materials: s.materials.filter((x) => x !== edit),
                exams: s.exams.map((e) => ({
                  ...e,
                  materials: e.materials.filter((k) => k !== edit.id),
                })),
                goals: s.goals.map((g) =>
                  g.materialId === edit.id
                    ? { ...g, materialId: undefined }
                    : g,
                ),
              });
          }}
        >
          Eliminar recurso
        </button>
      )}
    </Form>
  );
}
function ExamForm({ s, commit, c, exam }: Inside & { exam?: Exam }) {
  const [chosen, select] = useState(exam?.materials ?? []);
  const files = s.materials.filter((m) => m.course === c.id);
  const linked = exam && s.goals.some((g) => g.examId === exam.id);
  return (
    <Form
      label={exam ? "Guardar cambios" : "Guardar examen"}
      submit={async (v) => {
        if (!v.name.trim()) throw Error("Indica el nombre del examen.");
        const row = {
          id: exam?.id ?? id(),
          course: c.id,
          name: v.name.trim(),
          date: v.date,
          time: v.time || "",
          place: v.place,
          materials: chosen,
        };
        if (
          linked &&
          exam.date !== v.date &&
          !(await ask(
            "También cambiará el plazo de los temas vinculados. Revisa el reparto en Actualizar plan. ¿Continuar?",
          ))
        )
          return;
        await commit(
          {
            ...s,
            exams: exam
              ? s.exams.map((e) => (e === exam ? row : e))
              : [...s.exams, row],
            goals: s.goals.map((g) =>
              g.examId === row.id
                ? {
                    ...g,
                    due: row.date,
                    subject: row.name,
                    materialId: chosen.includes(g.materialId || "")
                      ? g.materialId
                      : undefined,
                  }
                : g,
            ),
          },
          linked
            ? "Examen guardado. Revisa el reparto en Actualizar plan."
            : "Examen guardado en el calendario",
        );
      }}
    >
      <Field
        name="name"
        label="Nombre del examen"
        required
        value={exam?.name}
      />
      <Field
        name="date"
        label="Fecha del examen"
        type="date"
        required
        value={exam?.date}
      />
      <label>
        Hora (opcional)
        <input type="time" name="time" defaultValue={exam?.time} />
      </label>
      <Field name="place" label="Aula o lugar (opcional)" value={exam?.place} />
      {files.length ? (
        <>
          <b className="wide">Material para este examen</b>
          <CheckList items={files} chosen={chosen} onChange={select} />
        </>
      ) : (
        <small className="wide">Puedes añadir el material más adelante.</small>
      )}
      {exam && (
        <button
          type="button"
          onClick={async () => {
            if (
              await ask(
                "¿Quitar el examen del calendario? Tus archivos y objetivos se conservarán con sus fechas.",
              )
            )
              commit({
                ...s,
                exams: s.exams.filter((x) => x !== exam),
                goals: s.goals.map((g) =>
                  g.examId === exam.id ? { ...g, examId: undefined } : g,
                ),
              });
          }}
        >
          Eliminar examen
        </button>
      )}
    </Form>
  );
}
function Measure({ item }: { item?: Material }) {
  const key = item?.id ?? "minutes";
  const [unit, setUnit] = useState(item?.pages ? "páginas" : "minutos");
  return (
    <div className="wide measure">
      <b>{item?.name || "Carga de estudio"}</b>
      <label>
        Medir en
        <select
          name={"unit" + key}
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
        >
          <option>minutos</option>
          <option>páginas</option>
          <option>ejercicios</option>
          <option>preguntas</option>
        </select>
      </label>
      <div key={unit} className="fields">
        {unit === "páginas" ? (
          <>
            <Field
              name={"from" + key}
              type="number"
              label="Primera página"
              value={1}
              min={1}
            />
            <Field
              name={key}
              type="number"
              label="Última página"
              min={1}
              value={item?.pages}
            />
            {item?.pages && (
              <small className="wide">
                {item.pages} páginas detectadas. Puedes excluir portada e
                índice.
              </small>
            )}
          </>
        ) : (
          <Field
            name={key}
            label={unit === "minutos" ? "Minutos previstos" : "Cantidad"}
            type="number"
            min={1}
          />
        )}
        {unit !== "minutos" && (
          <>
            <Field
              name={"rate" + key}
              label={unit + " por hora"}
              type="number"
              min={1}
            />
            <label>
              <input name={"auto" + key} type="checkbox" /> Ajustar al ritmo de
              mis sesiones
            </label>
          </>
        )}
      </div>
    </div>
  );
}
function Prepare({ c, s, commit, exam }: Inside & { exam: Exam }) {
  const items = s.materials.filter(
    (m) =>
      exam.materials.includes(m.id) &&
      !s.goals.some(
        (g) => g.examId === exam.id && g.materialId === m.id && !g.cancel,
      ),
  );
  const [chosen, select] = useState<string[]>([]),
    [proposal, set] = useState<State>();
  return (
    <>
      {proposal &&
        (() => {
          const p = simulate(proposal, today(), 7);
          return (
            <>
              <Diff s={proposal} result={p} />
              <button
                className="primary"
                onClick={() =>
                  commit(applyPlan(proposal, p), "Plan actualizado")
                }
              >
                Aplicar plan
              </button>
              <button onClick={() => set(undefined)}>Volver</button>
            </>
          );
        })()}
      <div hidden={!!proposal}>
        <Form
          label="Revisar plan"
          submit={(v) => {
            const selected = items.filter((m) => chosen.includes(m.id));
            if (!selected.length && !v.topic?.trim())
              throw Error(
                "Selecciona el material que quieres estudiar o añade un tema.",
              );
            const goals = (selected.length ? selected : [undefined]).map(
              (m) => {
                const key = m?.id ?? "minutes";
                const unit = v["unit" + key];
                const firstPage =
                  unit === "páginas" ? +v["from" + key] : undefined;
                const total = +v[key] - (firstPage ?? 1) + 1;
                if (total < 1 || (firstPage && m?.pages && +v[key] > m.pages))
                  throw Error("El rango de páginas no es válido.");
                return {
                  ...blank(c.area),
                  courseId: c.id,
                  examId: exam.id,
                  materialId: m?.id,
                  subject: exam.name,
                  group: c.name,
                  kind: "Examen" as const,
                  due: exam.date,
                  name: m?.name ?? v.topic.trim(),
                  total,
                  firstPage,
                  unit,
                  auto: !!v["auto" + key],
                  rate: unit === "minutos" ? 60 : +v["rate" + key],
                };
              },
            );
            set({ ...s, goals: s.goals.concat(goals) });
          }}
        >
          <p className="wide">
            {c.name} · {exam.name} · {format(exam)}. El estudio se reparte hasta
            el día anterior.
          </p>
          {items.length > 0 && (
            <CheckList items={items} chosen={chosen} onChange={select} />
          )}
          {chosen.length ? (
            items
              .filter((m) => chosen.includes(m.id))
              .map((m) => <Measure key={m.id} item={m} />)
          ) : (
            <>
              <Field name="topic" label="Tema para estudiar" required />
              <Measure />
            </>
          )}
        </Form>
      </div>
    </>
  );
}
export function CoursePanel({
  s,
  commit,
  c,
  open,
  back,
  search,
  rename,
}: Inside & {
  open: Open;
  back: () => void;
  search: string;
  rename: () => void;
}) {
  const props = { s, commit, c };
  const [filter, set] = useState("");
  const files = s.materials.filter((m) => m.course === c.id);
  const exams = s.exams
    .filter((e) => e.course === c.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const material = (exam?: Exam, edit?: Material) =>
    open(
      edit ? "Editar material" : "Añadir material",
      <MaterialForm {...props} exam={exam} edit={edit} />,
    );
  const schedule = (exam?: Exam) =>
    open(
      exam ? "Editar examen" : "Añadir examen",
      <ExamForm {...props} exam={exam} />,
    );
  const match = (name: string) =>
    name.toLowerCase().includes(search.trim().toLowerCase());
  return (
    <div className="course">
      <div className="row">
        <button onClick={back}>
          {s.areas.find((a) => a.id === c.area)?.name} / Asignaturas
        </button>
        <button onClick={rename}>Editar asignatura</button>
      </div>
      <div className="row courseTitle">
        <h2>
          <BookOpen />
          {c.name}
        </h2>
        <div className="actions">
          <button onClick={() => schedule()}>
            <CalendarDays />
            Añadir examen
          </button>
          <button className="primary" onClick={() => material()}>
            <Upload />
            Añadir material
          </button>
        </div>
      </div>
      <div className="course-grid">
        <section>
          <div className="row">
            <h2>Material de estudio</h2>
            <select
              aria-label="Filtrar material"
              value={filter}
              onChange={(e) => set(e.target.value)}
            >
              <option value="">Todos los tipos</option>
              {categories.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          {!files.length && (
            <p>
              Sube el temario, guarda enlaces o pega tus apuntes. Puedes
              organizarlo todo antes de fijar la fecha de examen.
            </p>
          )}
          {categories
            .filter((k) => !filter || filter === k)
            .map((k) => {
              const list = files.filter(
                (m) => m.category === k && match(m.name),
              );
              return list.length ? (
                <div key={k}>
                  <h3>{k}</h3>
                  {list.map((m) => (
                    <article key={m.id}>
                      <div className="grow">
                        <FileLink m={m} />
                        <small>
                          {exams
                            .filter((e) => e.materials.includes(m.id))
                            .map((e) => e.name)
                            .join(" · ")}
                        </small>
                      </div>
                      <button onClick={() => material(undefined, m)}>
                        Editar material
                      </button>
                    </article>
                  ))}
                </div>
              ) : null;
            })}
          {files.length > 0 &&
            !files.some(
              (m) => (!filter || m.category === filter) && match(m.name),
            ) && <p>No hay material que coincida.</p>}
        </section>
        <section>
          <h2>Exámenes</h2>
          {!exams.length && (
            <p>
              Cuando sepas la fecha, añade el examen y selecciona qué material
              entra.
            </p>
          )}
          {exams
            .filter(
              (e) =>
                match(e.name) ||
                files.some((m) => e.materials.includes(m.id) && match(m.name)),
            )
            .map((e) => (
              <div key={e.id} className="exam">
                <div className="row">
                  <div>
                    <h3>{e.name}</h3>
                    <small>{format(e)}</small>
                  </div>
                  <button onClick={() => schedule(e)}>Editar examen</button>
                </div>
                <ExamProgress s={s} e={e} />
                {files
                  .filter((m) => e.materials.includes(m.id))
                  .map((m) => (
                    <div key={m.id}>
                      <FileLink m={m} />
                    </div>
                  ))}
                <div className="actions">
                  <button onClick={() => material(e)}>Añadir recurso</button>
                  {e.date > today() && (
                    <button
                      className="active"
                      onClick={() =>
                        open("Preparar examen", <Prepare {...props} exam={e} />)
                      }
                    >
                      Preparar examen
                    </button>
                  )}
                </div>
              </div>
            ))}
        </section>
      </div>
    </div>
  );
}
export function Courses({
  s,
  area,
  enter,
  create,
  search,
}: {
  s: State;
  area: string;
  enter: (c: Course) => void;
  create: () => void;
  search: string;
}) {
  const list = s.courses.filter(
    (c) =>
      (!area || c.area === area) &&
      s.areas.some((a) => a.id === c.area && a.status !== "Papelera") &&
      [
        c.name,
        ...s.materials.filter((m) => m.course === c.id).map((m) => m.name),
        ...s.exams.filter((e) => e.course === c.id).map((e) => e.name),
      ].some((t) => t.toLowerCase().includes(search.toLowerCase())),
  );
  return (
    <section className="courses">
      <div className="row">
        <h2>Asignaturas</h2>
        <button className="active" onClick={create}>
          <Plus />
          Nueva asignatura
        </button>
      </div>
      {!list.length && (
        <p>
          {search
            ? "No hay coincidencias."
            : "Crea una asignatura para reunir el temario, los apuntes y las fechas de examen."}
        </p>
      )}
      <div className="folders">
        {list.map((c) => (
          <button key={c.id} onClick={() => enter(c)}>
            <FolderOpen />
            <div className="grow">
              <strong>{c.name}</strong>
              <small>
                {s.areas.find((a) => a.id === c.area)?.name} ·{" "}
                {s.materials.filter((m) => m.course === c.id).length} recursos ·{" "}
                {s.exams.filter((e) => e.course === c.id).length} exámenes
              </small>
            </div>
            <ChevronRight />
          </button>
        ))}
      </div>
    </section>
  );
}
