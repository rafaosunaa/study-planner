import { useEffect, useRef, useState } from "react";
import type { Material } from "./model.ts";
import type { PDFDocumentProxy } from "pdfjs-dist";
async function load(data: Uint8Array) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  return pdf.getDocument({ data });
}
export async function countPages(file: File) {
  try {
    const task = await load(new Uint8Array(await file.arrayBuffer()));
    try {
      return (await task.promise).numPages;
    } finally {
      await task.destroy();
    }
  } catch {
    return undefined;
  }
}
export function Reader({ m, start = 1 }: { m: Material; start?: number }) {
  const [visible, show] = useState(false);
  if (!m.data || !m.filename?.toLowerCase().endsWith(".pdf")) return null;
  return (
    <>
      <button className="read" type="button" onClick={() => show(true)}>
        Leer PDF
      </button>
      {visible && <Pages m={m} start={start} close={() => show(false)} />}
    </>
  );
}
function Pages({
  m,
  start,
  close,
}: {
  m: Material;
  start: number;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [doc, set] = useState<PDFDocumentProxy>(),
    [page, go] = useState(start),
    [error, fail] = useState(false),
    [zoom, scale] = useState(1);
  useEffect(() => {
    dialog.current?.showModal();
    let closed = false;
    const task = load(Uint8Array.from(atob(m.data!), (c) => c.charCodeAt(0)));
    task
      .then((t) => t.promise)
      .then((pdf) => {
        if (!closed) {
          set(pdf);
          go(Math.min(start, pdf.numPages));
        }
      })
      .catch(() => fail(true));
    return () => {
      closed = true;
      void task.then((t) => t.destroy()).catch(() => {});
    };
  }, [m, start]);
  useEffect(() => {
    if (!doc) return;
    let cancelled = false,
      cancel = () => {};
    doc
      .getPage(page)
      .then((p) => {
        if (cancelled || !canvas.current) return;
        const el = canvas.current;
        const view = p.getViewport({
          scale: Math.min(2.5, 1600 / p.getViewport({ scale: 1 }).width),
        });
        el.width = view.width;
        el.height = view.height;
        const job = p.render({ canvas: el, viewport: view });
        cancel = () => job.cancel();
        return job.promise;
      })
      .catch(() => {
        if (!cancelled) fail(true);
      });
    return () => {
      cancelled = true;
      cancel();
    };
  }, [doc, page]);
  return (
    <dialog
      className="reader"
      ref={dialog}
      onCancel={(e) => {
        e.stopPropagation();
        close();
      }}
      aria-label="Lector PDF"
    >
      <div className="row">
        <b>{m.name}</b>
        <button type="button" onClick={close}>
          Cerrar lector
        </button>
      </div>
      {error ? (
        <p role="alert">
          No se pudo leer el PDF. Descarga el original para abrirlo en tu
          dispositivo.
        </p>
      ) : !doc ? (
        <p>Abriendo documento…</p>
      ) : (
        <>
          <div className="actions">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => go(page - 1)}
            >
              Anterior
            </button>
            <input
              aria-label="Página actual"
              type="number"
              key={page}
              defaultValue={page}
              min={1}
              max={doc.numPages}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
              onBlur={(e) => {
                const n = +e.target.value;
                if (Number.isInteger(n) && n >= 1 && n <= doc.numPages) go(n);
                else e.target.value = String(page);
              }}
            />{" "}
            de {doc.numPages}
            <button
              type="button"
              disabled={page === doc.numPages}
              onClick={() => go(page + 1)}
            >
              Siguiente
            </button>
            <button type="button" onClick={() => scale(zoom === 1 ? 1.6 : 1)}>
              {zoom === 1 ? "Ampliar" : "Ajustar"}
            </button>
          </div>
          <div className="paper" key={page}>
            <canvas ref={canvas} style={{ width: zoom * 100 + "%" }} />
          </div>
        </>
      )}
    </dialog>
  );
}
