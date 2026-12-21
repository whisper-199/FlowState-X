import {labels, legacyKey, makeBackup, makePost, mergePosts, migrateLegacy, parseBackup, sortPosts, storageKey} from "./posts.mjs";

const $ = id => document.getElementById(id);
const form = $("editor");
const text = $("post-text");
const state = $("state");
const date = $("date");
const time = $("time");
let editing = null;
let posts = [];
let storageNotice = "";
let canWrite = true;
let lastWriteSaved = false;

function feedback(message) {
  $("feedback").textContent = [message, storageNotice].filter(Boolean).join(" ");
}

try {
  const saved = localStorage.getItem(storageKey);
  if (saved !== null) {
    try { posts = parseBackup(saved); }
    catch {
      canWrite = false;
      storageNotice = "Saved browser data could not be read. It has not been overwritten; new changes are temporary.";
    }
  } else {
    const old = localStorage.getItem(legacyKey);
    if (old !== null) {
      try {
        const migrated = migrateLegacy(old);
        posts = migrated.posts;
        if (migrated.skipped) storageNotice = "Some old entries could not be read. The original data has not been deleted.";
      } catch {
        storageNotice = "Old drafts could not be read. The original data has not been deleted.";
      }
    }
  }
} catch {
  canWrite = false;
  storageNotice = "Browser storage is unavailable. Download a backup before closing this page.";
}

function persist(next) {
  if (next.length > 5000) {
    feedback("This planner holds up to 5,000 posts. Delete some entries before adding more.");
    return false;
  }
  posts = next;
  lastWriteSaved = false;
  if (canWrite) {
    try { localStorage.setItem(storageKey, makeBackup(posts)); lastWriteSaved = true; }
    catch { storageNotice = "Could not save to browser storage. Download a backup before closing this page."; }
  }
  render();
  return true;
}

function count() {
  const n = Array.from(text.value).length;
  $("count").textContent = n + " characters" + (n > 280 ? " · Over the typical 280-character target. X may count some characters and links differently." : "");
}
function reset() {
  editing = null;
  form.reset();
  $("editor-heading").textContent = "New post";
  $("save").textContent = "Save post";
  $("cancel").hidden = true;
  count();
}
function edit(post) {
  editing = post.id;
  text.value = post.text;
  state.value = post.state;
  date.value = post.date;
  time.value = post.time;
  $("editor-heading").textContent = "Edit post";
  $("save").textContent = "Save changes";
  $("cancel").hidden = false;
  count();
  text.focus();
}
function button(label, handler) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.addEventListener("click", handler);
  return b;
}

function render() {
  const queue = $("queue");
  const filter = $("filter").value;
  const visible = sortPosts(posts.filter(p => filter === "all" || filter === p.state));
  queue.replaceChildren();
  $("queue-summary").textContent = posts.length + (posts.length === 1 ? " post in this browser" : " posts in this browser");
  $("empty").hidden = visible.length > 0;
  $("empty").textContent = filter === "all" ? "No posts yet. Save a draft to get started." : "No posts with this status.";
  $("export").disabled = posts.length === 0;
  for (const post of visible) {
    const item = document.createElement("li");
    const meta = document.createElement("p");
    meta.className = "help";
    meta.textContent = [labels[post.state], post.date, post.time].filter(Boolean).join(" · ");
    const body = document.createElement("p");
    body.className = "post-text";
    body.textContent = post.text;
    const actions = document.createElement("div");
    actions.className = "actions";
    actions.append(button("Copy", async () => {
      try {
        await navigator.clipboard.writeText(post.text);
        feedback("Copied. Paste into X when you’re ready.");
      } catch {
        edit(post);
        text.select();
        feedback("Clipboard unavailable. The text is selected so you can copy it.");
      }
    }), button("Edit", () => edit(post)));
    if (post.state !== "posted") actions.append(button("Mark posted", () => {
      if (persist(posts.map(p => p.id === post.id ? {...p, state:"posted"} : p))) {
        if (editing === post.id) reset();
        feedback("Marked as posted here. Nothing was sent to X.");
      }
    }));
    actions.append(button("Delete", () => {
      if (!window.confirm("Delete this post from the planner?")) return;
      if (persist(posts.filter(p => p.id !== post.id))) {
        if (editing === post.id) reset();
        feedback("Post deleted.");
      }
    }));
    item.append(meta, body, actions);
    queue.append(item);
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  try {
    const post = makePost({text:text.value, state:state.value, date:date.value, time:time.value}, editing ?? globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
    if (persist(editing ? posts.map(p => p.id === editing ? post : p) : [...posts, post])) {
      $("filter").value = "all";
      reset();
      render();
      feedback(lastWriteSaved ? "Post saved in this browser." : "Post added for this session.");
    }
  } catch (error) { feedback(error.message); }
});

$("cancel").addEventListener("click", reset);
$("filter").addEventListener("change", render);
text.addEventListener("input", count);
$("export").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([makeBackup(posts)], {type:"application/json"}));
  const a = document.createElement("a");
  a.href = url;
  a.download = "flowstate-x-backup.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  feedback("Backup download started. It contains your post text and planned dates.");
});
$("import").addEventListener("click", () => $("backup").click());
$("backup").addEventListener("change", async () => {
  const file = $("backup").files[0];
  if (!file) return;
  try {
    if (file.size > 35_000_000) throw new Error("Backup file is too large.");
    let incoming;
    try { incoming = parseBackup(await file.text()); }
    catch { throw new Error("That file is not a valid FlowState X backup."); }
    const next = mergePosts(posts, incoming);
    const added = next.length - posts.length;
    if (added === 0) feedback("No new posts to import.");
    else if (persist(next)) feedback("Imported " + added + (added === 1 ? " post." : " posts."));
  } catch (error) { feedback(error.message); }
  finally { $("backup").value = ""; }
});

render();
feedback("");
