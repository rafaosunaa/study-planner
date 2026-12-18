import { openDB } from "idb";
import { initial, validate, type State } from "./model.ts";
const db = openDB("study-planner", 1, {
  upgrade: (d) => d.createObjectStore("state"),
});
export async function read() {
  const database = await db;
  const raw = await database.get("state", "current");
  if (raw && !raw.extra && !(await database.get("state", "before-v2")))
    await database.put("state", raw, "before-v2");
  return validate(raw ?? initial());
}
export async function save(s: State, rev: number) {
  const next = validate({ ...s, rev: rev + 1 });
  const tx = (await db).transaction("state", "readwrite");
  if (((await tx.store.get("current"))?.rev ?? 0) !== rev)
    throw Error(
      "Otra pestaña ha cambiado los datos. Recarga antes de continuar.",
    );
  await tx.store.put(next, "current");
  await tx.done;
  return next;
}

export async function previous() {
  return (await db).get("state", "before-v2");
}
