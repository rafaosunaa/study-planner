import { openDB } from "idb";
import { initial, validate, type State } from "./model.ts";
const db = openDB("study-planner", 1, {
  upgrade: (d) => d.createObjectStore("state"),
});
export async function read() {
  return validate((await (await db).get("state", "current")) ?? initial());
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
