import assert from "node:assert/strict";
import test from "node:test";
import { runChapterQueue, repairMissingChapters } from "../lib/chapter-queue.ts";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test("starts two requests and fills an available slot without waiting for the other request", async () => {
  const gates = Array.from({ length: 4 }, deferred);
  const started = [];
  const finished = [];
  let active = 0;
  let peak = 0;
  const queue = runChapterQueue([0, 1, 2, 3], async (id) => {
    started.push(id);
    peak = Math.max(peak, ++active);
    const result = await gates[id].promise;
    active -= 1;
    return result;
  }, (count) => finished.push(count));

  assert.deepEqual(started, [0, 1]);
  gates[1].resolve(true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(started, [0, 1, 2]);
  assert.equal(active, 2);
  gates[2].resolve(true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(started, [0, 1, 2, 3]);
  gates[3].resolve(true);
  gates[0].resolve(true);
  assert.equal(await queue, true);
  assert.equal(peak, 2);
  assert.deepEqual(finished, [1, 2, 3, 4]);
});

test("failure stops queued chapters but waits for the other request to finish", async () => {
  const gates = [deferred(), deferred()];
  const started = [];
  let queueFinished = false;
  const queue = runChapterQueue([0, 1, 2, 3], (id) => {
    started.push(id);
    return gates[id].promise;
  }, () => {}).then((result) => { queueFinished = true; return result; });
  gates[0].resolve(false);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(started, [0, 1]);
  assert.equal(queueFinished, false);
  gates[1].resolve(true);
  assert.equal(await queue, false);
  assert.deepEqual(started, [0, 1]);
});

test("unexpected rejection also drains in-flight work without starting new requests", async () => {
  const first = deferred();
  const second = deferred();
  const started = [];
  const settled = [];
  const queue = runChapterQueue([0, 1, 2], (id) => {
    started.push(id);
    return id === 0 ? first.promise : second.promise;
  }, (count) => settled.push(count));
  first.reject(new Error("Request failed"));
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(settled, [1]);
  second.resolve(true);
  assert.equal(await queue, false);
  assert.deepEqual(started, [0, 1]);
  assert.deepEqual(settled, [1, 2]);
});

test("empty and single-chapter queues do not start extra work", async () => {
  let calls = 0;
  const write = async () => { calls += 1; return true; };
  assert.equal(await runChapterQueue([], write, () => {}), true);
  assert.equal(calls, 0);
  assert.equal(await runChapterQueue([1], write, () => {}), true);
  assert.equal(calls, 1);
});

test("repair finishes every queued chapter and retries only actual missing content", async () => {
  const chapters = [1, 2, 3, 4];
  const done = new Set([1]);
  const calls = []; let active = 0, peak = 0;
  const result = await repairMissingChapters(async () => chapters.filter(n => !done.has(n)), async n => {
    calls.push(n); peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve)); active--;
    if (n !== 2 || calls.filter(x => x === 2).length > 1) done.add(n);
    return done.has(n);
  }, { wait: async () => {} });
  assert.equal(result.complete, true); assert.deepEqual(result.missing, []);
  assert.equal(peak, 2); assert.equal(calls.includes(1), false);
  assert.equal(calls.filter(n => n === 3).length, 1);
  assert.equal(calls.filter(n => n === 4).length, 1);
  assert.equal(calls.filter(n => n === 2).length, 2);
});

test("repair verifies content rather than trusting an HTTP success flag", async () => {
  let saved = false, calls = 0, checks = 0;
  const result = await repairMissingChapters(async () => { checks++; return saved ? [] : [7]; }, async () => {
    calls++; if (calls === 3) saved = true; return true;
  }, { wait: async () => {} });
  assert.equal(result.complete, true); assert.equal(calls, 3); assert.ok(checks >= 4);
});

test("persistent failures and rejections stop after five passes with exact missing chapters", async () => {
  let calls = 0;
  const result = await repairMissingChapters(async () => [2, 5], async () => { calls++; throw new Error("Provider unavailable"); }, { wait: async () => {} });
  assert.equal(result.complete, false); assert.equal(calls, 10); assert.deepEqual(result.missing, [2, 5]);
});

test("stop drains active requests without starting more chapters", async () => {
  const controller = new AbortController(); const gate = deferred(); const calls = [];
  const result = repairMissingChapters(async () => [1, 2, 3], async n => {
    calls.push(n); controller.abort(); await gate.promise; return false;
  }, { signal: controller.signal, wait: async () => {} });
  await new Promise(resolve => setImmediate(resolve)); gate.resolve();
  assert.equal((await result).cancelled, true); assert.deepEqual(calls, [1]);
});

test("storage verification failures surface instead of reporting success or generating again", async () => {
  let writes = 0;
  await assert.rejects(repairMissingChapters(async () => { throw new Error("Storage offline"); }, async () => { writes++; return true; }), /Storage offline/);
  assert.equal(writes, 0);
});
