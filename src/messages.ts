export function warn(message: string) {
  const host =
    document.querySelector("dialog[open]") ?? document.querySelector("main")!;
  host.querySelector(".feedback")?.remove();
  const el = document.createElement("p");
  el.className = "feedback warning";
  el.setAttribute("role", "alert");
  el.textContent = message;
  host.prepend(el);
  el.scrollIntoView({ block: "nearest" });
}
export function ask(text: string) {
  return new Promise<boolean>((resolve) => {
    const dialog = document.createElement("dialog");
    const p = document.createElement("p");
    p.textContent = text;
    dialog.append(p);
    for (const name of ["Cancelar", "Confirmar"]) {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => dialog.close(name);
      dialog.append(b);
    }
    dialog.onclose = () => {
      resolve(dialog.returnValue === "Confirmar");
      dialog.remove();
    };
    document.querySelector(".app")!.append(dialog);
    dialog.showModal();
  });
}
