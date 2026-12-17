import { useState, useEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  Menu,
  House,
  CalendarDays,
  BookOpen,
  ChartColumn,
  Settings,
  Plus,
  ChevronLeft,
  ChevronRight,
  Search,
  Upload,
  RefreshCw,
  X,
  Copy,
  Pencil,
  Check,
  Clock3,
  ArrowUpRight,
  CalendarCheck,
} from "lucide-react";
import {
  today,
  add,
  weekday,
  blank,
  clock,
  done,
  sum,
  id,
  minutes,
  type State,
  type Goal,
  type Slot,
} from "./model.ts";
import { read, save } from "./storage.ts";
import { hours, active } from "./planner.ts";
import {
  AreaForm,
  GoalForm,
  Availability,
  ImportForm,
  Backup,
  eraseBatch,
  demo,
  type Commit,
  days,
} from "./forms.tsx";
import { Progress, Proposal, record, undo } from "./plan.tsx";
import { download } from "./imports.ts";
import "./style.css";

function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
const fmt = (d: string) =>
  new Date(d + "T12:00Z").toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Madrid",
  });
const duration = (m: number) =>
  m < 60
    ? m + " min"
    : Math.floor(m / 60) + " h " + (m % 60 ? (m % 60) + " min" : "");
const nav = [
  "Hoy",
  "Calendario",
  "Biblioteca",
  "Estadísticas",
  "Configuración",
];
const icons = [House, CalendarDays, BookOpen, ChartColumn, Settings];
function App({ data }: { data: State }) {
  const [s, set] = useState(data),
    [view, go] = useState(0),
    [area, filter] = useState(""),
    [date, pick] = useState(today()),
    [search, query] = useState(""),
    [range, span] = useState(7),
    [menu, toggle] = useState(false),
    [modal, show] = useState<{ title: string; content: ReactNode }>(),
    [note, notify] = useState("");
  const busy = useRef(false);
  const open = (title: string, content: ReactNode) => show({ title, content });
  const commit: Commit = async (next, message = "Cambios guardados") => {
    if (busy.current) return;
    busy.current = true;
    try {
      const updated = await save(next, s.rev);
      set(updated);
      show(undefined);
      notify(message);
      if (!updated.areas.some((a) => a.id === area && a.status !== "Papelera"))
        filter("");
    } catch (err) {
      alert(
        err instanceof DOMException
          ? "No se pudo guardar. Comprueba el espacio disponible."
          : String(err),
      );
    } finally {
      busy.current = false;
    }
  };
  const props = { s, commit };
  const aBy = (key: string) => s.areas.find((a) => a.id === key)!;
  const gBy = (key: string) => s.goals.find((g) => g.id === key)!;
  const visible = s.areas.filter((a) => a.status !== "Papelera");
  const selected = area || visible[0]?.id || "";
  const navigate = (i: number, key = "") => {
    go(i);
    filter(key);
    query("");
    if (i === 0) pick(today());
    if (window.innerWidth <= 800) toggle(false);
  };
  const editArea = (a?: State["areas"][number]) =>
    open(a ? "Editar área" : "Nueva área", <AreaForm {...props} a={a} />);
  const edit = (g?: Goal) =>
    selected
      ? open(
          g ? "Editar objetivo" : "Añadir objetivo",
          <GoalForm {...props} g={g ?? { ...blank(selected), start: date }} />,
        )
      : editArea();
  const availability = () =>
    open("Disponibilidad", <Availability {...props} />);
  const plan = () => open("Reorganizar", <Proposal {...props} area={area} />);
  const progress = (x: Slot) =>
    open("Registrar sesión", <Progress {...props} x={x} />);
  const goals = s.goals.filter(
    (g) =>
      (!area || g.area === area) &&
      aBy(g.area).status !== "Papelera" &&
      [g.name, g.group, g.notes, g.unit]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const slots = s.slots
    .filter((x) => goals.includes(gBy(x.g)) && active(s, gBy(x.g)))
    .sort((a, b) => a.h - b.h);
  const log = s.log.filter((x) => goals.includes(gBy(x.g)));
  const start = add(date, -weekday(date)),
    week = days.map((_, i) => add(start, i));
  const dates =
    view === 0 || range === 1
      ? [date]
      : range === 7
        ? week
        : Array.from({ length: 31 }, (_, i) =>
            add(date.slice(0, 8) + "01", i),
          ).filter((d) => d.slice(0, 7) === date.slice(0, 7));
  const daily = slots.filter((x) => x.date === date);
  const actual = log.filter((x) => x.date === date);
  const [a, b] = hours(s, date);
  const cap = Math.max(0, b - a - s.reserve);
  const overlap = daily.some((x, i) =>
    daily.slice(0, i).some((y) => y.h + y.m > x.h),
  );
  const planned = sum(daily, (x) => x.m),
    spent = sum(actual, (x) => x.m);
  const credit = sum(actual, (x) => minutes(gBy(x.g), x.q));
  const pct = credit ? Math.round((100 * credit) / (credit + planned)) : 0;
  const overdue = slots.filter(
    (x) =>
      x.date < today() &&
      !s.log.some((l) => l.id === x.id) &&
      done(s, x.g) +
        sum(
          slots.filter((y) => y.g === x.g && y.date >= today()),
          (y) => y.q,
        ) <
        gBy(x.g).total,
  );
  const deadlines = goals
    .filter((g) => g.due && active(s, g) && done(s, g.id) < g.total)
    .sort((a, b) => a.due.localeCompare(b.due));
  const link = (g: Goal) => (
    <>
      {g.url && (
        <a target="_blank" rel="noreferrer" href={g.url}>
          Recurso <ArrowUpRight />
        </a>
      )}
      {g.file && (
        <a
          href={"data:application/octet-stream;base64," + g.file}
          download={g.filename}
        >
          Archivo
        </a>
      )}
    </>
  );
  function item(x: Slot, complete = false) {
    const g = gBy(x.g),
      a = aBy(g.area);
    return (
      <article key={x.id}>
        <button
          className={"tick " + (complete ? "checked" : "")}
          aria-label={(complete ? "Corregir " : "Completar ") + g.name}
          onClick={() =>
            complete
              ? progress(x)
              : commit(
                  record(s, x, x.q, 0, today()),
                  "Completado. Puedes registrar el tiempo pulsando la sesión realizada.",
                )
          }
        >
          {complete && <Check />}
        </button>
        <div className="grow">
          <button className="text" onClick={() => progress(x)}>
            {g.name}
          </button>
          <div className="meta">
            <span>
              {x.q} {g.unit}
            </span>
            <span>
              <Clock3 /> {complete ? "" : clock(x.h) + " · "}
              {duration(x.m)}
            </span>
            {x.lock && "Fija"}
            {link(g)}
          </div>
          <small>
            {[
              g.group,
              g.due && "Hasta " + g.due + (g.provisional ? " (prov.)" : ""),
              "Prioridad " + g.priority,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </div>
        <span className="tag" style={{ borderColor: a.color }}>
          {a.name}
        </span>
        <button aria-label="Editar objetivo" onClick={() => edit(g)}>
          <Pencil />
        </button>
      </article>
    );
  }
  function library(g: Goal) {
    const q = done(s, g.id);
    return (
      <article key={g.id}>
        <div className="grow">
          <button className="text" onClick={() => edit(g)}>
            {g.name}
          </button>
          <p>
            {aBy(g.area).name} · {g.group} {q} / {g.total} {g.unit} ·{" "}
            {duration(minutes(g, g.total - q))} pendientes{" "}
            {g.cancel ? "· Cancelado" : ""}
          </p>
          <progress max={g.total} value={q} />
          <small>
            {g.notes} {g.due}
          </small>{" "}
          {link(g)}
        </div>
        <button
          aria-label="Registrar trabajo"
          onClick={() =>
            progress({
              g: g.id,
              id: id(),
              date: today(),
              q: g.total - q,
              m: 0,
              h: 0,
              lock: false,
            })
          }
        >
          <CalendarCheck />
        </button>
        <button
          aria-label="Duplicar"
          onClick={() => edit({ ...g, id: id(), name: g.name + " (copia)" })}
        >
          <Copy />
        </button>
      </article>
    );
  }
  const navButton = (name: string, i: number) => {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={view === i && !area ? "active" : ""}
        onClick={() => navigate(i)}
      >
        <Icon />
        {name}
      </button>
    );
  };
  const unplanned = goals.filter(
    (g) =>
      active(s, g) &&
      done(s, g.id) +
        sum(
          slots.filter((x) => x.g === g.id && x.date >= today()),
          (x) => x.q,
        ) <
        g.total,
  );
  return (
    <div className={"app " + (s.dark ? "dark " : "") + (menu ? "toggle" : "")}>
      <aside>
        <h2>
          <Layers /> Study Planner
        </h2>
        {nav.slice(0, 4).map(navButton)}
        <hr />
        <div className="row">
          <b>Áreas</b>
          <button aria-label="Nueva área" onClick={() => editArea()}>
            <Plus />
          </button>
        </div>
        {visible
          .filter((a) => !a.hidden && a.status !== "Archivada")
          .map((a) => (
            <button
              key={a.id}
              className={area === a.id ? "active" : ""}
              onClick={() => navigate(0, a.id)}
            >
              <i style={{ background: a.color }} />
              {a.icon} {a.name}
            </button>
          ))}
        <footer>
          {navButton(nav[4], 4)}
          <small>Solo en este navegador</small>
        </footer>
      </aside>
      <main>
        <header>
          <button aria-label="Menú" onClick={() => toggle(!menu)}>
            <Menu />
          </button>
          <label className="search">
            <Search />
            <input
              placeholder="Buscar objetivos y recursos"
              value={search}
              onChange={(e) => {
                query(e.target.value);
                if (e.target.value) go(2);
              }}
            />
          </label>
          <button
            onClick={() =>
              selected
                ? open(
                    "Importar contenido",
                    <ImportForm {...props} area={selected} />,
                  )
                : editArea()
            }
          >
            <Upload />
            Importar
          </button>
          <button className="primary" onClick={() => edit()}>
            <Plus />
            Añadir objetivo
          </button>
        </header>
        {note && (
          <div role="status" className="notice row">
            {note}
            <button aria-label="Ocultar mensaje" onClick={() => notify("")}>
              <X />
            </button>
          </div>
        )}
        <div className="row title">
          <div>
            <h1>{area && view === 0 ? aBy(area)?.name : nav[view]}</h1>
            <p>{fmt(date)}</p>
          </div>
          {view !== 4 && (
            <div className="actions">
              <button onClick={availability}>
                <Clock3 />
                Disponibilidad
              </button>
              <button onClick={plan}>
                <RefreshCw />
                Reorganizar
              </button>
            </div>
          )}
        </div>
        {view > 0 && view < 4 && (
          <div className="actions">
            <select
              aria-label="Filtrar por área"
              value={area}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">Todas las áreas</option>
              {visible.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {view === 1 && (
              <>
                <input
                  aria-label="Fecha"
                  type="date"
                  value={date}
                  onChange={(e) => e.target.value && pick(e.target.value)}
                />
                <select
                  aria-label="Vista"
                  value={range}
                  onChange={(e) => span(+e.target.value)}
                >
                  <option value="1">Día</option>
                  <option value="7">Semana</option>
                  <option value="31">Mes</option>
                </select>
              </>
            )}
          </div>
        )}
        {area && view === 0 && (
          <div className="actions">
            {nav.slice(1, 4).map((n, i) => (
              <button key={n} onClick={() => navigate(i + 1, area)}>
                {n}
              </button>
            ))}
            <button onClick={() => editArea(aBy(area))}>Editar área</button>
          </div>
        )}
        {view < 2 && (
          <>
            <div className="week">
              <button
                aria-label="Semana anterior"
                onClick={() => pick(add(date, -7))}
              >
                <ChevronLeft />
              </button>
              {week.map((d, i) => (
                <button
                  key={d}
                  className={d === date ? "primary" : ""}
                  onClick={() => pick(d)}
                >
                  {days[i]}
                  <strong>{+d.slice(8)}</strong>
                </button>
              ))}
              <button
                aria-label="Semana siguiente"
                onClick={() => pick(add(date, 7))}
              >
                <ChevronRight />
              </button>
            </div>
            {!!overdue.length && (
              <p className="warning">
                {overdue.length} sesiones anteriores sin cerrar. Reorganiza para
                recuperar el trabajo pendiente.
              </p>
            )}
            <div className="grid">
              <div>
                {dates.map((d) => {
                  const pending = slots.filter(
                    (x) => x.date === d && d >= today(),
                  );
                  const completed = log.filter((x) => x.date === d);
                  return (
                    <section key={d}>
                      <div className="row">
                        <h2>
                          {view === 0 && d === today()
                            ? "Objetivos de hoy"
                            : fmt(d)}
                        </h2>
                        <small>
                          {completed.length} de{" "}
                          {pending.length + completed.length}
                        </small>
                      </div>
                      {pending.map((x) => item(x))}
                      {completed.map((x) =>
                        item({ ...x, h: 0, lock: false }, true),
                      )}
                      {!pending.length && !completed.length && (
                        <div className="empty">
                          <CalendarCheck />
                          <h3>Sin sesiones para este día</h3>
                          <p>
                            {s.goals.length
                              ? "Revisa tu horario y calcula una propuesta."
                              : "Añade tu primer objetivo y define cuándo puedes estudiar."}
                          </p>
                          <button
                            className="active"
                            onClick={() => {
                              pick(d);
                              selected
                                ? edit({ ...blank(selected), start: d })
                                : editArea();
                            }}
                          >
                            <Plus /> Añadir objetivo
                          </button>
                        </div>
                      )}
                    </section>
                  );
                })}
                {!!unplanned.length && (
                  <section>
                    <h2>Por planificar</h2>
                    {unplanned.map(library)}
                  </section>
                )}
              </div>
              <div>
                <section>
                  <h2>Resumen diario</h2>
                  <div className="row">
                    <h1>{pct} %</h1>
                    <small>Avance por carga estimada</small>
                  </div>
                  <progress max={100} value={pct} />
                  <div className="stats">
                    {["Disponible", "Pendiente", "Registrado"].map((t, i) => (
                      <div key={t}>
                        <small>{t}</small>
                        <strong>{duration([cap, planned, spent][i])}</strong>
                      </div>
                    ))}
                  </div>
                  {overlap && (
                    <p className="warning">
                      Hay sesiones que coinciden en el horario.
                    </p>
                  )}
                  {planned + spent > cap && (
                    <p className="warning">
                      Carga superior a la disponibilidad. Revisa las sesiones.
                    </p>
                  )}
                </section>
                <section>
                  <h2>Próximos plazos</h2>
                  {!deadlines.length && <p>No hay fechas límite pendientes.</p>}
                  {deadlines.slice(0, 6).map((g) => (
                    <article key={g.id}>
                      <b>
                        {g.due.slice(8)}/{g.due.slice(5, 7)}
                      </b>
                      <div
                        style={{
                          borderLeft: "3px solid " + aBy(g.area).color,
                          paddingLeft: 12,
                        }}
                      >
                        <button className="text" onClick={() => edit(g)}>
                          {g.name}
                        </button>
                        <small>
                          {aBy(g.area).name}{" "}
                          {g.provisional ? "· Provisional" : ""}{" "}
                          {g.due < today() ? "· Vencido" : ""}
                        </small>
                      </div>
                    </article>
                  ))}
                </section>
                {!!s.history.length && (
                  <button
                    onClick={() =>
                      commit(undo(s), "Revisión deshecha. Progreso conservado.")
                    }
                  >
                    Deshacer último plan
                  </button>
                )}
              </div>
            </div>
          </>
        )}
        {view === 2 && (
          <section>
            <h2>Contenidos · {goals.length}</h2>
            {goals.map(library)}
            {!goals.length && <p>Sin contenidos para esta selección.</p>}
            {!!s.batch.length && (
              <button onClick={() => eraseBatch(s, commit)}>
                Deshacer importación
              </button>
            )}
          </section>
        )}
        {view === 3 && (
          <section>
            <h2>Progreso por contenido</h2>
            <p>
              {duration(sum(log, (x) => x.m))} registrados ·{" "}
              {duration(
                sum(
                  slots.filter((x) => x.date >= today()),
                  (x) => x.m,
                ),
              )}{" "}
              previstos
            </p>
            {goals.map(library)}
          </section>
        )}
        {view === 4 && (
          <>
            <section>
              <h2>Gestionar áreas</h2>
              {s.areas.map((a) => (
                <article key={a.id}>
                  <i style={{ background: a.color }} />
                  <b className="grow">{a.name}</b>
                  {a.status}
                  <button onClick={() => editArea(a)}>Editar</button>
                </article>
              ))}
              <button onClick={() => editArea()}>+ Nueva área</button>
            </section>
            <section>
              <h2>Preferencias</h2>
              <div className="actions">
                <button onClick={availability}>Disponibilidad</button>
                <button onClick={() => commit({ ...s, dark: !s.dark })}>
                  Modo {s.dark ? "claro" : "oscuro"}
                </button>
                {!s.areas.some((a) => a.name === "Demo · Ciencias") && (
                  <button
                    onClick={() => {
                      const next = demo(s);
                      for (const g of next.goals.slice(s.goals.length))
                        next.slots = [
                          ...next.slots,
                          {
                            id: id(),
                            date: g.fixed,
                            q: g.total,
                            m: 60,
                            h: g.hour,
                            lock: true,
                            g: g.id,
                          },
                        ];
                      commit(next);
                    }}
                  >
                    Añadir demo ficticia
                  </button>
                )}
              </div>
            </section>
            <section>
              <h2>Datos locales</h2>
              <p>
                Guarda una copia antes de borrar los datos del navegador o
                cambiar de dispositivo.
              </p>
              <Backup {...props} />
              <button
                onClick={() =>
                  download(
                    "agenda.ics",
                    [
                      "BEGIN:VCALENDAR",
                      "VERSION:2.0",
                      "PRODID:-//Study Planner//ES",
                      ...slots.flatMap((x) => [
                        "BEGIN:VEVENT",
                        "UID:" + x.id + "@study-planner",
                        "DTSTAMP:" +
                          new Date().toISOString().replace(/[-:]|\.\d+/g, ""),
                        "DTSTART:" +
                          x.date.replaceAll("-", "") +
                          "T" +
                          clock(x.h).replace(":", "") +
                          "00",
                        "DURATION:PT" + x.m + "M",
                        "SUMMARY:" + gBy(x.g).name.replace(/[\r\n,;]/g, " "),
                        "END:VEVENT",
                      ]),
                      "END:VCALENDAR",
                      "",
                    ].join("\r\n"),
                  )
                }
              >
                Exportar agenda ICS
              </button>
            </section>
          </>
        )}
      </main>
      {modal && (
        <Modal title={modal.title} close={() => show(undefined)}>
          {modal.content}
        </Modal>
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
read()
  .then((data) => root.render(<App data={data} />))
  .catch(() =>
    root.render(
      <p>
        No se pudo abrir la agenda. Comprueba los permisos de almacenamiento y
        recarga.
      </p>,
    ),
  );
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js");
