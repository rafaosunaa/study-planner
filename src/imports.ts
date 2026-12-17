import Papa from "papaparse";
import { unzipSync, strFromU8 } from "fflate";
import { blank, goal, type Goal } from "./model.ts";
export function download(name: string, data: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data]));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
export function csv(text: string, area: string) {
  const parsed = Papa.parse<string[]>(text.trim(), {
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  if (parsed.errors.length) throw Error("CSV no válido");
  return parsed.data.map((row) => {
    if (row.length > 8) throw Error("Demasiadas columnas");
    const [
      name,
      total = "1",
      unit = "temas",
      rate = "1",
      due = "",
      fixed = "",
      time = "09:00",
      external,
    ] = row;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error("Hora inválida");
    return goal.parse({
      ...blank(area),
      name,
      total: Number(total),
      unit,
      rate: Number(rate),
      due,
      fixed,
      hour: Number(time.slice(0, 2)) * 60 + Number(time.slice(3)),
      external,
    });
  });
}
export const fingerprint = (g: Goal) =>
  JSON.stringify([
    g.area,
    g.name.toLowerCase(),
    g.fixed,
    g.hour,
    g.unit,
    g.total,
  ]);
export async function inspect(file: File) {
  if (file.size > 20 * 1024 * 1024)
    throw Error("El máximo por archivo es 20 MB.");
  const ext = file.name.split(".").pop()?.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const text = () => new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (ext === "csv" || ext === "txt") return text();
  if (ext === "json") {
    const data = JSON.parse(text());
    if (data.schema !== 1 || !Array.isArray(data.rows))
      throw Error("Se esperaba schema 1 y rows");
    return Papa.unparse(data.rows);
  }
  if (ext === "ics") {
    const events = text()
      .replace(/\r?\n[ \t]/g, "")
      .split("BEGIN:VEVENT")
      .slice(1);
    if (!events.length) throw Error("Calendario vacío");
    return Papa.unparse(
      events.map((event) => {
        const field = (key: string) =>
          event
            .split(/\r?\n/)
            .find((l) => l.startsWith(key + ":") || l.startsWith(key + ";"))
            ?.split(":")
            .slice(1)
            .join(":") ?? "";
        const start = field("DTSTART"),
          end = field("DTEND");
        if (
          !/^\d{8}T\d{6}$/.test(start) ||
          end.slice(0, 8) !== start.slice(0, 8) ||
          event.includes("RRULE") ||
          /TZID=(?!Europe\/Madrid)/.test(event)
        )
          throw Error(
            "Solo eventos locales simples con inicio y fin el mismo día. Añade manualmente las fechas ambiguas.",
          );
        const minute = (v: string) => +v.slice(9, 11) * 60 + +v.slice(11, 13);
        return [
          field("SUMMARY"),
          minute(end) - minute(start),
          "minutos",
          60,
          "",
          start.slice(0, 4) + "-" + start.slice(4, 6) + "-" + start.slice(6, 8),
          start.slice(9, 11) + ":" + start.slice(11, 13),
          field("UID"),
        ];
      }),
    );
  }
  if (ext === "pdf") {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const task = pdf.getDocument({ data: bytes });
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const content = await page.getTextContent();
    if (!content.items.length)
      throw Error(
        "Primera página sin texto. Revisa el documento y añade las páginas manualmente.",
      );
    const row = Papa.unparse([[file.name, doc.numPages, "páginas", 12]]);
    await task.destroy();
    return row;
  }
  if (ext === "docx") {
    const xml = unzipSync(bytes, {
      filter: (f) =>
        f.name === "word/document.xml" && f.originalSize < 10000000,
    })["word/document.xml"];
    if (!xml) throw Error("Documento no válido o demasiado grande");
    const doc = new DOMParser().parseFromString(
      strFromU8(xml),
      "application/xml",
    );
    return Papa.unparse(
      Array.from(doc.getElementsByTagName("w:p"))
        .map((p) => [p.textContent?.trim()])
        .filter((r) => r[0]),
    );
  }
  throw Error("Formato desconocido");
}
export const encode = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
