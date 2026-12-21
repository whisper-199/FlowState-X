export const storageKey = "flowstate-planner-v1";
export const legacyKey = "pf_posts";
export const labels = {draft:"Draft", planned:"Planned", posted:"Posted manually"};
const validTime = time => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
const validDate = date => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith("0000")) return false;
  const value = new Date(date + "T00:00:00Z");
  return Number.isFinite(value.valueOf()) && value.toISOString().slice(0, 10) === date;
};

export function makePost(input, id) {
  const text = typeof input?.text === "string" ? input.text.trim() : "";
  const {state, date = "", time = ""} = input ?? {};
  if (!text || text.length > 5000) throw new Error("Write between 1 and 5,000 characters.");
  if (typeof id !== "string" || !id || id.length > 120) throw new Error("Invalid post ID.");
  if (typeof state !== "string" || !Object.hasOwn(labels, state)) throw new Error("Choose a valid status.");
  if (typeof date !== "string" || (date && !validDate(date))) throw new Error("Choose a valid date.");
  if (typeof time !== "string" || (time && !validTime(time))) throw new Error("Choose a valid time.");
  if (state === "planned" && (!date || !time)) throw new Error("Choose a date and time for a planned post.");
  return {id, text, state, date, time};
}

export function parseBackup(raw) {
  const data = JSON.parse(raw);
  if (!data || data.version !== 1 || !Array.isArray(data.posts) || data.posts.length > 5000) {
    throw new Error("Choose a FlowState X backup file (version 1, at most 5,000 posts).");
  }
  const posts = data.posts.map(post => makePost(post, post?.id));
  if (new Set(posts.map(p => p.id)).size !== posts.length) throw new Error("That backup contains duplicate IDs.");
  return posts;
}

export function makeBackup(posts) {
  return JSON.stringify({version:1, posts}, null, 2);
}

export function migrateLegacy(raw) {
  const old = JSON.parse(raw);
  if (!Array.isArray(old)) throw new Error("Old drafts could not be read.");
  const posts = [];
  let skipped = 0;
  old.forEach((p, i) => {
    const date = typeof p?.date === "string" && validDate(p.date) ? p.date : "";
    const time = typeof p?.time === "string" && validTime(p.time) ? p.time : "";
    const state = p?.status === "posted" ? "posted" : p?.status === "scheduled" && date && time ? "planned" : "draft";
    try { posts.push(makePost({text:p?.text, date, time, state}, "legacy-" + i)); }
    catch { skipped++; }
  });
  return {posts, skipped};
}

export function mergePosts(current, incoming) {
  const ids = new Set(current.map(p => p.id));
  return [...current, ...incoming.filter(p => !ids.has(p.id))];
}

export function sortPosts(posts) {
  return [...posts].sort((a,b) => (a.date ? a.date + a.time : "9999").localeCompare(b.date ? b.date + b.time : "9999"));
}
