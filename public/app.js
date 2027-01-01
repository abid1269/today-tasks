const server = false;
("use strict");
const $ = (s) => document.querySelector(s),
  root = $("#app"),
  msg = $("#notice");
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const money = (n) => "¥" + Number(n).toLocaleString("en-US");
const day = (n = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const id = () => crypto.randomUUID();
const btn = (title, action, key = "", cls = "") =>
  `<button type="button" data-do="${action}" data-key="${esc(key)}" class="${cls}">${esc(title)}</button>`;
const field = (label, name, value = "", type = "text", attrs = "required") =>
  `<label>${label}<input type="${type}" name="${name}" value="${esc(value)}" ${attrs} maxlength="140"></label>`;
const sel = (label, name, items, v) =>
  `<label>${label}<select name="${name}">${items.map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
const area = (label, name, v = "") =>
  `<label>${label}<textarea name="${name}" maxlength="1500">${esc(v)}</textarea></label>`;
const form = (key, html, title) =>
  `<form data-form="${key}">${html}<button class="primary">${title}</button></form>`;
const empty = (t) => `<p class="space">${esc(t)}</p>`;
function note(t = "") {
  msg.textContent = t;
}
function download(file, data, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
const local = location.pathname.replace(/index.html$/, "");
let state = {},
  rev = 0,
  busy = false;
async function request(data) {
  const r = await fetch(
    "api",
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : { cache: "no-store" },
  );
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "This list changed elsewhere. Reload to see the latest version."
        : "Could not save or load. Check the connection and try again.",
    );
  return r.json();
}
async function save(next, message = "") {
  if (server) {
    const result = await request({ state: next, rev });
    rev = result.rev;
  } else localStorage.setItem(local, JSON.stringify(next));
  state = next;
  render();
  note(message);
}
async function run(fn) {
  if (busy) return;
  busy = true;
  note();
  try {
    await fn();
  } catch (e) {
    note(e.message);
  } finally {
    busy = false;
  }
}
root.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (b) run(() => action(b.dataset.do, b.dataset.key));
});
root.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const d = Object.fromEntries(new FormData(f));
  for (const k in d) d[k] = d[k].trim();
  if ([...f.querySelectorAll("[required]")].some((i) => !i.value.trim()))
    return note("Please complete the required fields.");
  run(() => submit(f.dataset.form, d));
});
async function boot() {
  try {
    if (server) {
      const obj = await request();
      state = obj.state || {};
      rev = obj.rev;
    } else state = JSON.parse(localStorage.getItem(local) || "{}");
    await render();
  } catch (e) {
    note(e.message);
    root.innerHTML = '<button onclick="location.reload()">Retry</button>';
  }
}
let filter = "All",
  edit = "",
  term = "";
function render() {
  const rows = state.rows || [],
    count = rows.filter((x) => x.done).length;
  const visible = rows
    .filter(
      (r) =>
        (filter === "All" ||
          (filter === "Done"
            ? r.done
            : !r.done && (filter === "Open" || (r.date && r.date <= day())))) &&
        r.name.toLowerCase().includes(term.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(a.done) - Number(b.done) ||
        (a.date || "9999").localeCompare(b.date || "9999"),
    );
  const task = rows.find((x) => x.id === edit) || {};
  root.innerHTML = `<div class="row"><b>${count} of ${rows.length} done</b><span class="tag">${navigator.onLine ? "On device" : "Offline"}</span></div><progress max="${rows.length || 1}" value="${count}"></progress>
 <div class="tools">${["All", "Open", "Due", "Done"].map((x) => btn(x, "filter", x, x === filter ? "chosen" : "")).join("")}${btn("Clear completed", "clear")}</div>
 <div class="split"><div>${form("search", field("Search tasks", "q", term, "search", ""), "Search")}
 ${
   visible
     .map(
       (
         r,
       ) => `<article><div class="row"><span class="tag">${esc(r.priority)}</span><span class="${!r.done && r.date && r.date < day() ? "overdue" : ""}">${esc(r.date || "No due date")}</span></div><h3 class="space">${r.done ? "<s>" + esc(r.name) + "</s>" : esc(r.name)}</h3><p>${esc(r.notes)}</p>
 ${btn(r.done ? "Reopen" : "Complete", "toggle", r.id, "primary")} ${btn("Edit", "edit", r.id)} ${btn("Delete", "delete", r.id)}</article>`,
     )
     .join("") || empty("No tasks in this view.")
 }</div>
 <aside class="panel"><h2>${edit ? "Edit" : "New"} task</h2>${form("task", field("Task", "name", task.name) + field("Due date", "date", task.date, "date", "") + sel("Priority", "priority", ["Normal", "High", "Low"], task.priority) + area("Notes", "notes", task.notes) + (edit ? btn("Cancel", "cancel") : ""), "Save task")}</aside></div>`;
}
function submit(a, d) {
  if (a === "search") {
    term = d.q;
    return render();
  }
  const rows = state.rows || [],
    old = rows.find((x) => x.id === edit);
  const next = [
    { ...d, id: edit || id(), done: old?.done || false },
    ...rows.filter((x) => x !== old),
  ];
  edit = term = "";
  filter = "All";
  return save({ rows: next });
}
function action(a, k) {
  let rows = state.rows || [];
  if (a === "filter") filter = k;
  if (a === "toggle")
    return save({
      rows: rows.map((x) => (x.id === k ? { ...x, done: !x.done } : x)),
    });
  edit = a === "edit" ? k : "";
  if (a === "delete" && confirm("Delete task?"))
    return save({ rows: rows.filter((x) => x.id !== k) });
  if (a === "clear" && confirm("Clear completed tasks?"))
    return save({ rows: rows.filter((x) => !x.done) });
  render();
  if (edit) $("[name=name]").focus();
}
for (const e of ["online", "offline"])
  addEventListener(e, () => {
    const tag = $(".row .tag");
    if (tag) tag.textContent = navigator.onLine ? "On device" : "Offline";
  });
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() =>
      note("Offline installation unavailable. Please use HTTPS or localhost."),
    );

boot();
