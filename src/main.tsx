import { Journal, RecallButton, Queue } from "./review.tsx";
import { CourseForm, Courses, CoursePanel, FileLink } from "./courses.tsx";
import type { Course } from "./model.ts";
import { Wizard, Academy, Availability } from "./editor.tsx";
import {
  color,
  distance,
  rangeLabel,
  rangeStart,
  backlog,
  risk,
} from "./study.ts";
import { Focus, timerValue } from "./focus.tsx";
import { warn } from "./messages.ts";
import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  Sun,
  Moon,
  House,
  CalendarDays,
  BookOpen,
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
import { read, save, previous } from "./storage.ts";
import { capacity, active, learned } from "./planner.ts";
import {
  AreaForm,
  GoalForm,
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
const nav = ["Hoy", "Calendario", "Mis objetivos", "", "Configuración"];
const icons = [House, CalendarDays, BookOpen, Settings, Settings];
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
  const [prior, revert] = useState<State>(),
    [system, theme] = useState(
      matchMedia("(prefers-color-scheme: dark)").matches,
    ),
    [update, offer] = useState<ServiceWorker>();
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.onchange = () => theme(media.matches);
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .then((reg) => {
          const available = (worker: ServiceWorker) => {
            if (recovering) worker.postMessage("update");
            else offer(worker);
          };
          if (reg.waiting) available(reg.waiting);
          reg.onupdatefound = () => {
            const worker = reg.installing;
            if (worker)
              worker.onstatechange = () => {
                if (
                  worker.state === "installed" &&
                  navigator.serviceWorker.controller
                )
                  available(worker);
              };
          };
          window.addEventListener(
            "focus",
            () => void reg.update().catch(() => {}),
          );
        })
        .catch(() => {
          /* Online use is possible without offline storage. */
        });
  }, []);
  const busy = useRef(false);
  const open = (title: string, content: ReactNode) => show({ title, content });
  const commit: Commit = async (next, message = "Cambios guardados") => {
    if (busy.current) return false;
    busy.current = true;
    try {
      const updated = await save(next, s.rev);
      const logged = new Set(updated.log.map((l) => l.id));
      for (const x of s.slots)
        if (logged.has(x.id)) {
          try {
            localStorage.removeItem("focus-" + x.id);
          } catch {
            /* El registro ya está guardado en IndexedDB. */
          }
        }
      revert(s);
      set(updated);
      show(undefined);
      notify(message);
      if (!updated.areas.some((a) => a.id === area && a.status !== "Papelera"))
        filter("");
    } catch (err) {
      warn(
        err instanceof DOMException
          ? "No se pudo guardar. Comprueba el espacio disponible."
          : String(err),
      );
      return false;
    } finally {
      busy.current = false;
    }
  };
  const [courseId, chooseCourse] = useState("");
  const course = s.courses.find(
    (c) =>
      c.id === courseId &&
      c.area === area &&
      s.areas.some(
        (a) =>
          a.id === c.area &&
          a.status !== "Papelera" &&
          a.status !== "Archivada",
      ),
  );
  const exams = s.exams
    .filter((e) =>
      s.courses.some(
        (c) =>
          c.id === e.course &&
          (!area || c.area === area) &&
          s.areas.some(
            (a) =>
              a.id === c.area &&
              a.status !== "Papelera" &&
              a.status !== "Archivada",
          ),
      ),
    )
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time),
    );
  const props = { s, commit };
  const aBy = (key: string) => s.areas.find((a) => a.id === key)!;
  const gBy = (key: string) => s.goals.find((g) => g.id === key)!;
  const visible = s.areas.filter((a) => a.status !== "Papelera");
  const selected = area || visible[0]?.id || "";
  const navigate = (i: number, key = "") => {
    notify("");
    toggle(false);
    go(i);
    filter(key);
    chooseCourse("");
    query("");
    if (i === 0) {
      pick(today());
      window.scrollTo(0, 0);
    }
    if (window.innerWidth <= 800) toggle(false);
  };
  function enter(c: Course) {
    navigate(2, c.area);
    chooseCourse(c.id);
    window.scrollTo(0, 0);
  }
  function courseForm(c?: Course) {
    open(
      c ? "Editar asignatura" : "Nueva asignatura",
      <CourseForm {...props} area={area} c={c} enter={enter} />,
    );
  }
  function examList(day?: string) {
    return exams
      .filter((e) => (day ? e.date === day : e.date >= today()))
      .slice(0, day ? undefined : 3)
      .map((e) => {
        const c = s.courses.find((c) => c.id === e.course)!;
        return (
          <button key={e.id} className="exam-entry" onClick={() => enter(c)}>
            <CalendarDays />
            <span>
              {c.name} · {e.name}
              <small>
                {new Date(e.date + "T12:00Z").toLocaleDateString("es-ES")}{" "}
                {e.time} {e.place}
              </small>
            </span>
          </button>
        );
      });
  }
  const editArea = (a?: State["areas"][number]) =>
    open(a ? "Editar área" : "Nueva área", <AreaForm {...props} a={a} />);
  const edit = (g?: Goal) =>
    selected
      ? open(
          g && s.goals.includes(g) ? "Editar tarea" : "Nueva tarea",
          <GoalForm
            {...props}
            g={g ?? { ...blank(selected), courseId: course?.id }}
          />,
        )
      : editArea();
  const availability = () => open("Mi horario", <Availability {...props} />);
  const plan = () =>
    open("Actualizar plan", <Proposal {...props} area={area} />);
  const progress = (x: Slot) =>
    open("Registrar sesión", <Progress {...props} x={x} />);
  const goals = s.goals.filter(
    (g) =>
      (!area || g.area === area) &&
      (!course || g.courseId === course.id) &&
      aBy(g.area).status !== "Papelera" &&
      [g.subject, g.name, g.group, g.notes, g.unit]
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
  const deadlines = goals
    .filter((g) => g.due && active(s, g) && done(s, g.id) < g.total)
    .sort((a, b) => a.due.localeCompare(b.due));
  const link = (g: Goal, x?: Slot) => (
    <>
      {s.materials
        .filter((m) => m.id === g.materialId)
        .map((m) => (
          <FileLink
            key={m.id}
            m={m}
            start={x && g.unit === "páginas" ? rangeStart(s, x) : 1}
          />
        ))}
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
                  "Completado sin registrar minutos. Puedes corregirlo en Hecho.",
                )
          }
        >
          {complete && <Check />}
        </button>
        <div className="grow">
          <button className="text" onClick={() => progress(x)}>
            {g.subject && g.subject !== g.name ? g.subject + " · " : ""}
            {g.name}
          </button>
          <div className="meta">
            <span>{complete ? x.q + " " + g.unit : rangeLabel(s, x)}</span>
            <span>
              <Clock3 /> {complete ? "" : clock(x.h) + " · "}
              {duration(x.m)}
            </span>
            {x.lock && "Fija"}
            {link(g, complete ? undefined : x)}
          </div>
          <small>
            {[
              g.group,
              g.due && "Hasta " + g.due + (g.provisional ? " (prov.)" : ""),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </div>
        <span className="tag" style={{ borderColor: color(g) }}>
          {a.name}
        </span>
        <button aria-label="Editar sesión" onClick={() => edit(g)}>
          <Pencil /> Editar
        </button>
      </article>
    );
  }
  function library(g: Goal) {
    const q = done(s, g.id);
    return (
      <article key={g.id} className="part">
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
            {g.notes} {g.due}{" "}
            {g.auto && " · " + learned(s, g).toFixed(1) + " " + g.unit + "/h"}{" "}
            {g.academy &&
              (q === g.total
                ? g.due > today()
                  ? "Por delante"
                  : "Al día"
                : g.due < today()
                  ? "Por detrás"
                  : "Al día")}
          </small>{" "}
          {link(g)}
        </div>
        <button onClick={() => edit(g)}>
          <Pencil /> Editar
        </button>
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
          <CalendarCheck /> Registrar
        </button>
        <button
          aria-label="Duplicar"
          onClick={() =>
            edit({
              ...g,
              bundle: undefined,
              subject: "",
              id: id(),
              name: g.name + " (copia)",
            })
          }
        >
          <Copy /> Duplicar
        </button>
      </article>
    );
  }
  const dark =
    s.theme === "Sistema" ? system : s.theme ? s.theme === "Oscuro" : s.dark;
  const preference = s.theme ?? (s.dark ? "Oscuro" : "Claro");
  const switchLabel = dark ? "Activar modo claro" : "Activar modo oscuro";
  useLayoutEffect(() => {
    document.documentElement.dataset.mode = dark ? "dark" : "light";
    try {
      localStorage.setItem("study-planner:theme", preference);
    } catch {
      // IndexedDB remains the source of truth if the startup hint is unavailable.
    }
  }, [dark, preference]);
  async function changeTheme(value: State["theme"]) {
    if (busy.current) return;
    busy.current = true;
    try {
      set(await save({ ...s, theme: value }, s.rev));
      revert((old) => old && { ...old, theme: value });
    } catch (error) {
      warn(String(error));
    } finally {
      busy.current = false;
    }
  }
  const create = (g?: Goal) =>
    selected
      ? open(
          g ? "Editar objetivo" : "Nuevo objetivo",
          <Wizard {...props} area={selected} courseId={course?.id} edit={g} />,
        )
      : editArea();
  const importer = () =>
    open(
      "Importar contenido",
      <ImportForm {...props} courseId={course?.id} area={selected} />,
    );
  const academy = () =>
    open("Calendario de academia", <Academy {...props} area={selected} />);
  const plus = () =>
    open(
      "Nuevo",
      <>
        <button onClick={() => courseForm()}>Nueva asignatura</button>
        <button onClick={() => create()}>Nuevo objetivo</button>
        <button onClick={() => edit()}>Nueva tarea</button>
        <button onClick={importer}>Importar</button>
        <button onClick={academy}>Calendario de academia</button>
        <button onClick={() => editArea()}>Nueva área</button>
      </>,
    );
  const focus = (x: Slot) =>
    open(
      "Concentración",
      <Focus
        s={s}
        x={x}
        finish={(m) =>
          open("Registrar sesión", <Progress {...props} x={x} measured={m} />)
        }
      />,
    );
  const groups = Array.from(new Set(goals.map((g) => g.bundle || g.id)))
    .map((k) => goals.filter((g) => (g.bundle || g.id) === k))
    .sort((a, b) => (a[0].due || "9999").localeCompare(b[0].due || "9999"));
  const complete = (list: Goal[]) =>
    list.every((g) => g.cancel || done(s, g.id) >= g.total);
  function badge(g: Goal) {
    const label = risk(s, [g]);
    return (
      <span
        className={
          "signal " +
          (label === "Vas bien"
            ? "green"
            : label === "Vas justo"
              ? "amber"
              : label === "No llegas"
                ? "red"
                : "")
        }
      >
        {label}
      </span>
    );
  }
  function card(list: Goal[]) {
    const g = list[0],
      total = sum(
        list.filter((x) => !x.cancel),
        (x) => minutes(x, x.total),
      ),
      credit = sum(
        list.filter((x) => !x.cancel),
        (x) => minutes(x, done(s, x.id)),
      );
    return (
      <section key={g.id}>
        <div className="row">
          <div>
            <small>
              {g.kind} ·{" "}
              {g.due ? g.due + " · " + distance(g.due) + " días" : "Sin fecha"}
            </small>
            <h2>
              <i style={{ background: color(g) }} />
              {g.subject || g.name}
            </h2>
          </div>
          {complete(list) ? "Terminado" : badge(g)}
        </div>
        <b>
          {duration(credit)} de {duration(total)}
        </b>
        <progress value={credit} max={total || 1} />
        {g.bundle && g.phase === "Estudio" && (
          <button onClick={() => create(g)}>Editar objetivo y fecha</button>
        )}
        {list.map(library)}
      </section>
    );
  }
  const pending = backlog(s);
  const spent = sum(actual, (x) => x.m || minutes(gBy(x.g), x.q)),
    planned = sum(daily, (x) => x.m);
  const tomorrow = slots.filter((x) => x.date === add(today(), 1));
  const weekCount = week.filter((d) =>
    log.some((x) => x.date === d && (x.q || x.m)),
  ).length;
  const conflict = daily.some((x, i) =>
    daily.slice(0, i).some((y) => y.h + y.m > x.h),
  );
  const unscheduled = goals.some(
    (g) =>
      active(s, g) &&
      done(s, g.id) +
        sum(
          slots.filter((x) => x.g === g.id && x.date >= today()),
          (x) => x.q,
        ) <
        g.total,
  );
  const first = daily[0];
  const navButton = (name: string, i: number) => {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={view === i ? "active" : ""}
        onClick={() => navigate(i)}
      >
        <Icon />
        {name}
      </button>
    );
  };
  const more = (quick = false, missed = false, advance = false) =>
    open(
      quick
        ? "Hoy tengo menos tiempo"
        : missed
          ? "Sesiones sin cerrar"
          : "Adelantar",
      <Proposal
        {...props}
        area=""
        quick={quick}
        missed={missed}
        advance={advance}
      />,
    );
  const weak = s.log
    .slice()
    .reverse()
    .find((l) => l.rating === "Mal" || l.rating === "Regular");
  const navigation = nav.slice(0, 3).map(navButton);
  return (
    <div className={"app " + (dark ? "dark" : "")}>
      <aside>
        <h2>
          <button
            className="brand"
            aria-label="Study Planner, ir a Hoy"
            onClick={() => navigate(0)}
          >
            <Layers />
            Study Planner
          </button>
        </h2>
        {navigation}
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
              className={a.id === area ? "active" : ""}
              onClick={() => navigate(2, a.id)}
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
      <nav>{navigation}</nav>
      <main>
        <header>
          <h1>{course ? "Asignatura" : nav[view]}</h1>
          <button
            className="theme-switch"
            title={switchLabel}
            aria-label={switchLabel}
            onClick={() => changeTheme(dark ? "Claro" : "Oscuro")}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            aria-label="Buscar"
            onClick={() => {
              query("");
              toggle(!menu);
              if (!menu) go(2);
            }}
          >
            <Search />
          </button>
          <button
            className="gear"
            aria-label="Ajustes"
            onClick={() => navigate(4)}
          >
            <Settings />
          </button>
          <button className="primary" onClick={plus}>
            <Plus />
            Nuevo
          </button>
        </header>
        {menu && view === 2 && (
          <input
            placeholder="Buscar objetivos y recursos"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
        )}
        {update && (
          <div className="notice row">
            Versión nueva disponible
            <button
              onClick={() => {
                navigator.serviceWorker.addEventListener(
                  "controllerchange",
                  () => location.reload(),
                  { once: true },
                );
                update.postMessage("update");
              }}
            >
              Actualizar ahora
            </button>
          </div>
        )}
        {note ? (
          <div role="status" className="notice row">
            {note}
            {prior && (
              <button onClick={() => commit(prior, "Cambio deshecho")}>
                Deshacer
              </button>
            )}
            <button aria-label="Ocultar mensaje" onClick={() => notify("")}>
              <X />
            </button>
          </div>
        ) : (
          view === 0 &&
          (pending.length ? (
            <div className="notice row">
              ¿Hiciste las {pending.length} sesiones sin cerrar?
              <button onClick={() => more(false, true)}>Revisar</button>
            </div>
          ) : conflict || spent + planned > capacity(s, date) || unscheduled ? (
            <div className="notice row">
              {conflict
                ? "Hay sesiones solapadas"
                : unscheduled
                  ? "Queda trabajo por distribuir"
                  : "La carga supera tu horario"}
              <button onClick={plan}>Resolver</button>
            </div>
          ) : null)
        )}
        {note === "Has ganado tiempo" && (
          <div className="actions">
            <button
              onClick={() =>
                edit({
                  ...blank(selected),
                  name: "Reforzar " + (weak ? gBy(weak.g).name : "tema"),
                  unit: "minutos",
                  rate: 60,
                  total: 10,
                })
              }
            >
              Reforzar
            </button>
            <button onClick={() => more(false, false, true)}>Adelantar</button>
            <button onClick={() => notify("Descanso elegido")}>
              Descansar
            </button>
          </div>
        )}
        {view === 0 && examList().length > 0 && (
          <div className="upcoming">{examList()}</div>
        )}
        {view === 0 && (
          <>
            <div className="row summary">
              <div>
                <strong>{fmt(date)}</strong>
                <small>
                  {duration(spent)} de {duration(spent + planned)}{" "}
                  {actual.some((x) => !x.m) ? "(estimación)" : ""} · Meta
                  semanal {weekCount} de {s.target} días
                </small>
              </div>
              {deadlines[0] && (
                <div>
                  <small>
                    {deadlines[0].subject || deadlines[0].name} ·{" "}
                    {distance(deadlines[0].due)} días
                  </small>
                  {badge(deadlines[0])}
                </div>
              )}
            </div>
            <div className="grid">
              <div>
                {first ? (
                  <section className="now">
                    <small>AHORA TOCA</small>
                    <h2>
                      <i style={{ background: color(gBy(first.g)) }} />
                      {[gBy(first.g).subject, gBy(first.g).name]
                        .filter(Boolean)
                        .join(" · ")}
                    </h2>
                    <div>
                      {rangeLabel(s, first)} · {duration(first.m)} ·{" "}
                      {clock(first.h)} {link(gBy(first.g), first)}
                    </div>
                    <button
                      className="primary start"
                      onClick={() => focus(first)}
                    >
                      {timerValue("focus-" + first.id) ? "Retomar" : "Empezar"}
                    </button>
                    <div className="actions">
                      <button onClick={() => progress(first)}>Registrar</button>
                      <button
                        onClick={() =>
                          commit(
                            record(s, first, first.q, 0, today()),
                            "Completado. Puedes indicar el tiempo en Hecho.",
                          )
                        }
                      >
                        Completar
                      </button>
                    </div>
                  </section>
                ) : (
                  <section>
                    <h2>
                      {actual.length
                        ? "Todo hecho por hoy"
                        : goals.length
                          ? "Sin sesiones para hoy"
                          : "Crea tu primer objetivo"}
                    </h2>
                    <p>
                      {actual.length
                        ? "Mañana · " +
                          (tomorrow.map((x) => gBy(x.g).name).join(", ") ||
                            "Sin sesiones previstas")
                        : "Define tu horario y revisa cómo encaja el trabajo."}
                    </p>
                    <button
                      className="primary"
                      onClick={() => (goals.length ? plan() : create())}
                    >
                      {goals.length ? "Actualizar plan" : "Nuevo objetivo"}
                    </button>
                  </section>
                )}
                <button className="less" onClick={() => more(true)}>
                  Hoy tengo menos tiempo
                </button>
                {!!actual.length && (
                  <details className="finished">
                    <summary>Hecho ({actual.length})</summary>
                    {actual.map((x) => item({ ...x, h: 0, lock: false }, true))}
                  </details>
                )}
              </div>
              <div>
                <section>
                  <h2>Tu jornada</h2>
                  <RecallButton
                    s={s}
                    open={() => open("Fichas de repaso", <Queue {...props} />)}
                  />
                  {daily.map((x, i) => (
                    <div key={x.id}>
                      {i > 0 && x.h > daily[i - 1].h + daily[i - 1].m && (
                        <small>
                          Descanso ·{" "}
                          {duration(x.h - daily[i - 1].h - daily[i - 1].m)}
                        </small>
                      )}
                      {item(x)}
                      {i > 0 && !daily.slice(0, i).some((y) => y.g === x.g) && (
                        <button onClick={() => focus(x)}>
                          {timerValue("focus-" + x.id)
                            ? "Retomar"
                            : "Estudiar ahora"}
                        </button>
                      )}
                    </div>
                  ))}
                  <Journal s={s} />
                  <p>
                    {duration(capacity(s, date))} disponibles ·{" "}
                    {duration(planned)} pendientes
                  </p>
                  <button
                    onClick={() =>
                      open(
                        "Cierre del día",
                        <>
                          <p>Hecho · {duration(spent)}</p>
                          <p>Pendiente · {duration(planned)}</p>
                          <h3>Mañana</h3>
                          {tomorrow.length
                            ? tomorrow.map((x) => item(x))
                            : "Sin sesiones"}
                        </>,
                      )
                    }
                  >
                    Cerrar el día
                  </button>
                </section>
                <div className="actions">
                  <button onClick={availability}>
                    <Clock3 />
                    Mi horario
                  </button>
                  <button onClick={plan}>
                    <RefreshCw />
                    Actualizar plan
                  </button>
                </div>
                {!!s.history.length && (
                  <button
                    onClick={() => commit(undo(s), "Plan anterior recuperado")}
                  >
                    Deshacer último plan
                  </button>
                )}
              </div>
            </div>
          </>
        )}
        {view > 0 && view < 3 && !course && (
          <div className="actions filters">
            <select
              aria-label="Área"
              value={area}
              onChange={(e) => {
                filter(e.target.value);
                chooseCourse("");
                query("");
              }}
            >
              <option value="">Todas las áreas</option>
              {visible.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            {area && (
              <button onClick={() => editArea(aBy(area))}>Editar área</button>
            )}
            <button onClick={plan}>Actualizar plan</button>
          </div>
        )}
        {view === 1 && (
          <>
            <div className="actions">
              <button
                aria-label="Anterior"
                onClick={() =>
                  pick(
                    range === 31
                      ? add(date.slice(0, 8) + "01", -1)
                      : add(date, -range),
                  )
                }
              >
                <ChevronLeft />
              </button>
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && pick(e.target.value)}
              />
              <button
                aria-label="Siguiente"
                onClick={() =>
                  pick(
                    range === 31
                      ? add(date.slice(0, 8) + "01", 31).slice(0, 8) + "01"
                      : add(date, range),
                  )
                }
              >
                <ChevronRight />
              </button>
              <select
                aria-label="Vista"
                value={range}
                onChange={(e) => span(+e.target.value)}
              >
                <option value={1}>Día</option>
                <option value={7}>Semana</option>
                <option value={31}>Mes</option>
              </select>
            </div>
            {range > 1 && (
              <div className="month">
                {days.map((d) => (
                  <small key={d}>{d}</small>
                ))}
                {dates.map((d, i) => {
                  const list = slots.filter((x) => x.date === d);
                  return (
                    <button
                      key={d}
                      style={{
                        gridColumnStart: i ? undefined : weekday(d) + 1,
                      }}
                      className={d === date ? "active" : ""}
                      onClick={() => pick(d)}
                    >
                      {+d.slice(8)}
                      {exams.some((e) => e.date === d) && (
                        <small className="exam-flag">Examen</small>
                      )}
                      <small>
                        {duration(
                          sum(list, (x) => x.m) +
                            sum(
                              log.filter((x) => x.date === d),
                              (x) => x.m,
                            ),
                        )}
                      </small>
                      <div>
                        {[...new Set(list.map((x) => color(gBy(x.g))))].map(
                          (c) => (
                            <i key={c} style={{ background: c }} />
                          ),
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            <section>
              <h2>{fmt(date)}</h2>
              {examList(date)}
              {daily.map((x) => item(x))}
              {actual.map((x) => item({ ...x, h: 0, lock: false }, true))}
              <button onClick={() => edit({ ...blank(selected), fixed: date })}>
                Añadir sesión
              </button>
            </section>
          </>
        )}
        {view === 2 && (
          <>
            {course ? (
              <>
                <CoursePanel
                  key={course.id}
                  {...props}
                  c={course}
                  search={search}
                  rename={() => courseForm(course)}
                  open={open}
                  back={() => navigate(2, course.area)}
                />
                <RecallButton
                  s={s}
                  course={course.id}
                  open={() =>
                    open(
                      "Fichas de repaso",
                      <Queue {...props} course={course.id} />,
                    )
                  }
                />
                <Journal s={s} course={course.id} />
              </>
            ) : (
              <Courses
                s={s}
                area={area}
                search={search}
                enter={enter}
                create={() => courseForm()}
              />
            )}
            {!course && (
              <div className="actions filters">
                <button onClick={importer}>
                  <Upload />
                  Importar
                </button>
                <button onClick={academy}>Calendario de academia</button>
              </div>
            )}
            {groups.length > 0 && (
              <div className="row goals-title">
                <h2>Objetivos de estudio</h2>
                {course && (
                  <button onClick={plan}>Actualizar plan del área</button>
                )}
              </div>
            )}
            {groups.filter((l) => !complete(l)).map(card)}
            {groups.some(complete) && (
              <details>
                <summary>Terminados ({groups.filter(complete).length})</summary>
                {groups.filter(complete).map(card)}
              </details>
            )}
            {!!s.batch.length && (
              <button onClick={() => eraseBatch(s, commit)}>
                Deshacer importación
              </button>
            )}
          </>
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
                <button onClick={availability}>Mi horario</button>
                <label>
                  Tema
                  <select
                    aria-label="Tema"
                    value={preference}
                    onChange={(e) =>
                      changeTheme(e.target.value as State["theme"])
                    }
                  >
                    <option>Sistema</option>
                    <option>Claro</option>
                    <option>Oscuro</option>
                  </select>
                </label>
                <label>
                  Meta semanal
                  <select
                    value={s.target}
                    onChange={(e) => commit({ ...s, target: +e.target.value })}
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                      <option key={n} value={n}>
                        {n} días
                      </option>
                    ))}
                  </select>
                </label>
                <button onClick={importer}>Importar</button>
                <button onClick={academy}>Calendario de academia</button>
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
                onClick={async () => {
                  const before = await previous();
                  if (before)
                    download("copia-anterior.json", JSON.stringify(before));
                  else notify("No hay datos anteriores a esta versión.");
                }}
              >
                Descargar copia previa a la actualización
              </button>
              <p>
                Importa el archivo ICS en tu calendario y activa allí los
                avisos. Vuelve a exportar tras cada cambio. Los datos se guardan
                en este dispositivo.
              </p>
              <button
                onClick={() =>
                  download(
                    "agenda.ics",
                    [
                      "BEGIN:VCALENDAR",
                      "VERSION:2.0",
                      "PRODID:-//Study Planner//ES",
                      ...exams.flatMap((e) => [
                        "BEGIN:VEVENT",
                        "UID:" + e.id + "@study-planner",
                        "DTSTAMP:" +
                          new Date().toISOString().replace(/[-:]|\.\d+/g, ""),
                        (e.time ? "DTSTART:" : "DTSTART;VALUE=DATE:") +
                          e.date.replaceAll("-", "") +
                          (e.time ? "T" + e.time.replace(":", "") + "00" : ""),
                        "SUMMARY:" +
                          [
                            s.courses.find((c) => c.id === e.course)?.name,
                            e.name,
                          ]
                            .join(" · ")
                            .replace(/[\r\n,;]/g, " "),
                        "LOCATION:" + e.place.replace(/[\r\n,;]/g, " "),
                        "END:VEVENT",
                      ]),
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
        <Modal
          key={modal.title}
          title={modal.title}
          close={() => show(undefined)}
        >
          {modal.content}
        </Modal>
      )}
    </div>
  );
}
const recovering = new URLSearchParams(location.search).has("recuperar");
if (recovering)
  history.replaceState(null, "", location.pathname + location.hash);
const startup = document.getElementById("startup");
if (startup) startup.dataset.step = "storage";
function failure(storage: boolean) {
  return (
    <div className="welcome" role="alert">
      <img
        src={import.meta.env.BASE_URL + "logo.svg"}
        width="62"
        height="62"
        alt=""
      />
      <strong>No se pudo abrir la agenda</strong>
      <p>
        {storage
          ? "Comprueba que el navegador permita guardar datos de este sitio y que haya espacio disponible. Cierra las demás pestañas de Study Planner."
          : "Vuelve a abrir la versión actual. La agenda guardada en este navegador se conserva."}
      </p>
      <a href={"./?recuperar=" + Date.now()}>Volver a abrir sin borrar datos</a>
    </div>
  );
}
const root = createRoot(document.getElementById("root")!, {
  onUncaughtError: () => root.render(failure(false)),
});
read()
  .then((data) => root.render(<App data={data} />))
  .catch(() => root.render(failure(true)));
