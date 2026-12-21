import test from "node:test";
import assert from "node:assert/strict";
import {makeBackup, makePost, mergePosts, migrateLegacy, parseBackup, sortPosts} from "../public/posts.mjs";

const draft = {text:"draft text", state:"draft"};
const planned = {text:"planned text", state:"planned", date:"2028-02-29", time:"08:30"};

test("validates text, states, and real calendar dates", () => {
  assert.deepEqual(makePost({...draft, text:"  hello\nworld  "}, "a"), {id:"a", text:"hello\nworld", state:"draft", date:"", time:""});
  assert.equal(makePost(planned, "b").date, "2028-02-29");
  assert.throws(() => makePost({...planned, date:"2027-02-29"}, "b"), /valid date/);
  assert.throws(() => makePost({...planned, time:"24:00"}, "b"), /valid time/);
  assert.throws(() => makePost({...planned, time:""}, "b"), /date and time/);
  assert.throws(() => makePost({...draft, text:" "}, "b"), /characters/);
  assert.throws(() => makePost({...draft, state:"constructor"}, "b"), /status/);
});

test("round-trips backups and merges without changing existing items", () => {
  const a = makePost(draft, "a");
  const b = makePost(planned, "b");
  assert.deepEqual(parseBackup(makeBackup([a,b])), [a,b]);
  assert.deepEqual(mergePosts([a], [b, {...a, text:"different"}]), [a,b]);
  assert.throws(() => parseBackup(makeBackup([a,a])), /duplicate/);
  assert.throws(() => parseBackup('{"version":2,"posts":[]}'), /version 1/);
  assert.throws(() => parseBackup('{"version":1,"posts":[null]}'), /characters/);
});

test("legacy schedules move over without enabling posting", () => {
  const {posts, skipped} = migrateLegacy(JSON.stringify([
    {...planned, status:"scheduled", tweetId:"123"},
    {...planned, status:"scheduled", time:""},
    {...draft, status:"posted"},
    null,
  ]));
  assert.equal(skipped, 1);
  assert.deepEqual(posts.map(p => p.state), ["planned","draft","posted"]);
  assert.ok(posts.every(p => !("tweetId" in p)));
  assert.equal(new Set(posts.map(p => p.id)).size, 3);
});

test("sorts dated posts first without mutating the inputs", () => {
  const a = makePost(draft, "a");
  const b = makePost(planned, "b");
  const c = makePost({...planned, time:"07:00"}, "c");
  const input = [a,b,c];
  assert.deepEqual(sortPosts(input).map(p => p.id), ["c","b","a"]);
  assert.deepEqual(input.map(p => p.id), ["a","b","c"]);
});
