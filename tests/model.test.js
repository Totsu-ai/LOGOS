import test from "node:test";
import assert from "node:assert/strict";
import { LOGOS, PRESETS, Explorer, world, copy } from "../src/model.js";
import { capture, validate } from "../src/storage.js";
import { FIELD, FINGERPRINT, latticeByte } from "../src/totality.js";
test("All readings use the same frozen definition and finite parameters", () => {
  const initial = FIELD,
    fp = FINGERPRINT;
  for (const [i, p] of PRESETS.entries()) {
    assert.ok(Object.isFrozen(p.logos));
    const w = world(i);
    w.logos.angle = 0;
    w.time = 100;
    assert.notEqual(p.logos.angle, w.logos.angle);
    assert.equal(validate(capture("観測", [w])).worlds[0].time, 100);
  }
  assert.equal(FIELD, initial);
  assert.equal(FINGERPRINT, fp);
  assert.equal(latticeByte(12345), latticeByte(12345));
});
test("Worlds and their observations survive serialization independently", () => {
  const a = world(4),
    b = world(2);
  a.time = -214.5;
  a.logos.rate = -1.35;
  a.display.hue = 72;
  const saved = capture("二つの時刻", [a, b]);
  assert.deepEqual(validate(JSON.parse(JSON.stringify(saved))), saved);
  a.display.hue = 15;
  assert.equal(saved.worlds[0].display.hue, 72);
  for (const mutate of [
    (x) => (x.version = "?"),
    (x) => (x.worlds = []),
    (x) => (x.worlds[0].time = Infinity),
    (x) => (x.worlds[0].logos.scale = 99),
    (x) => (x.worlds[1].display = null),
  ]) {
    const bad = copy(saved);
    mutate(bad);
    assert.throws(() => validate(bad));
  }
});
test("Explorer follows a continuous observer clock, including while world time is frozen", () => {
  const w = world(),
    start = copy(w),
    ex = new Explorer();
  w.playing = false;
  ex.start(w);
  for (let i = 0; i < 8000; i++) ex.tick(w, 0.17);
  assert.equal(w.time, 0);
  assert.notEqual(w.logos.angle, start.logos.angle);
  for (const [k, v] of Object.entries(w.logos)) {
    assert.ok(v >= LOGOS[k][2] && v <= LOGOS[k][3]);
    if (!ex.keys.has(k)) assert.equal(v, start.logos[k]);
  }
  const end = copy(w);
  ex.active = false;
  ex.tick(w, 4);
  assert.deepEqual(end, w);
});

import { ExplorationHistory } from "../src/history.js";

test("History samples real observations and evicts old readings in order", () => {
  const h = new ExplorationHistory(3, 1000),
    w = world(4);
  let captured = 0;
  const entry = () => ({
    selected: 0,
    aspect: 1.6,
    record: capture(String(++captured), [w]),
  });
  for (const now of [0, 400, 800, 1000, 2500, 5000]) {
    w.time = now;
    h.sample(now, entry);
  }
  assert.equal(captured, 4);
  assert.deepEqual(
    h.timeline().map((e) => e.observedAt),
    [1000, 2500, 5000],
  );
  const reviewing = h.timeline();
  h.begin();
  w.logos.bias = -1;
  h.sample(5100, entry);
  assert.deepEqual(
    h.timeline().map((e) => e.observedAt),
    [2500, 5000, 5100],
  );
  assert.equal(reviewing[0].record.worlds[0].logos.bias, PRESETS[4].logos.bias);
  assert.equal(reviewing[0].record.worlds[0].time, 1000);
  assert.equal(h.entries.length, 3);
});

test("Boundary exploration starts at the observed world and respects selected parameters", () => {
  for (const [profile, key] of [
    ["mesh", "bias"],
    ["quiet", "threshold"],
  ]) {
    const ex = new Explorer(),
      w = world(0),
      original = copy(w);
    ex.keys = new Set([key]);
    ex.profile = profile;
    ex.start(w);
    ex.tick(w, 0);
    assert.deepEqual(w, original);
    for (let i = 0; i < 10000; i++) ex.tick(w, 0.1);
    assert.notEqual(w.logos[key], original.logos[key]);
    for (const k of Object.keys(LOGOS))
      if (k !== key) assert.equal(w.logos[k], original.logos[k]);
    assert.equal(w.time, original.time);
  }
  assert.equal(FINGERPRINT, "3F7A6C4E");
});
