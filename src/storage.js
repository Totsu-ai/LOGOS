import { VERSION, FINGERPRINT } from "./totality.js";
import { LOGOS, DISPLAY, PRESETS, copy } from "./model.js";
const KEY = "logos.records.v1";
const fail = () => {
  throw Error("記録の形式、数値、または全のバージョンを確認してください。");
};
function values(obj, spec) {
  if (!obj || typeof obj !== "object") fail();
  const result = {};
  for (const [key, [, , lo, hi]] of Object.entries(spec)) {
    const n = obj[key];
    if (!Number.isFinite(n) || n < lo || n > hi) fail();
    result[key] = n;
  }
  return result;
}
export function validate(data) {
  if (
    !data ||
    data.version !== VERSION ||
    data.fingerprint !== FINGERPRINT ||
    typeof data.name !== "string" ||
    !data.name.trim() ||
    data.name.length > 80 ||
    typeof data.date !== "string" ||
    !Number.isFinite(Date.parse(data.date))
  )
    fail();
  if (!Array.isArray(data.worlds) || ![1, 2, 4].includes(data.worlds.length))
    fail();
  const worlds = data.worlds.map((w) => {
    if (!w || !Number.isFinite(w.time) || typeof w.playing !== "boolean")
      fail();
    return {
      preset: PRESETS.some((p) => p.name === w.preset) ? w.preset : "Custom",
      logos: values(w.logos, LOGOS),
      display: values(w.display, DISPLAY),
      time: w.time,
      playing: w.playing,
    };
  });
  let rendering;
  if (data.rendering !== undefined) {
    const q = data.rendering;
    if (
      !q ||
      ![30, 60].includes(q.fps) ||
      ![0.5, 0.75, 1, 1.5].includes(q.scale) ||
      typeof q.low !== "boolean" ||
      typeof q.auto !== "boolean" ||
      !Number.isFinite(q.factor) ||
      q.factor < 0.48 ||
      q.factor > 1
    )
      fail();
    rendering = {
      fps: q.fps,
      scale: q.scale,
      low: q.low,
      auto: q.auto,
      factor: q.factor,
    };
  }
  return {
    ...(rendering && { rendering }),
    version: VERSION,
    fingerprint: FINGERPRINT,
    name: data.name.trim(),
    date: data.date,
    worlds,
  };
}
export function capture(name, worlds, rendering) {
  return validate({
    version: VERSION,
    fingerprint: FINGERPRINT,
    name,
    date: new Date().toISOString(),
    worlds: copy(worlds),
    rendering,
  });
}
export function records() {
  let entries;
  try {
    entries = JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(entries)) return [];
  return entries.flatMap((entry) => {
    try {
      return [validate(entry)];
    } catch {
      return [];
    }
  });
}
export function store(record) {
  localStorage.setItem(KEY, JSON.stringify([record, ...records()]));
}
export function exportRecord(record) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download =
    "LOGOS-" + record.name.replace(/[^a-zA-Z0-9ぁ-龯_-]/g, "_") + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
