export const LOGOS = Object.freeze({
  angle: ["投影角", "Projection angle", 0, 180, 1, "°"],
  offset: ["断面位置", "Slice offset", -2, 2, 0.01, ""],
  threshold: ["顕現閾値", "Threshold", 0, 1, 0.01, ""],
  step: ["読取間隔", "Sampling step", 0.1, 1.5, 0.01, ""],
  scale: ["読取尺度", "Sampling scale", 0.5, 2.5, 0.01, "×"],
  frequency: ["周波数尺度", "Frequency scale", 0.5, 2.5, 0.01, "×"],
  bias: ["重みの偏り", "Weighting bias", -1, 1, 0.01, ""],
  phase: ["位相ずれ", "Phase offset", -3.14, 3.14, 0.01, ""],
  temporal: ["時間解釈", "Temporal interpretation", -1, 1, 0.01, ""],
  rate: ["世界内時間速度", "World time rate", -3, 3, 0.05, "×"],
});
export const DISPLAY = Object.freeze({
  hue: ["色相", "Hue", -180, 180, 1, "°"],
  saturation: ["彩度", "Saturation", 0, 2, 0.01, ""],
  brightness: ["明るさ", "Brightness", 0.3, 2, 0.01, ""],
  contrast: ["コントラスト", "Contrast", 0.5, 2, 0.01, ""],
  glow: ["発光の強さ", "Glow", 0, 2, 0.01, ""],
  contour: ["輪郭の強さ", "Contour", 0, 2, 0.01, ""],
  zoom: ["観測倍率", "Zoom", 0.5, 2, 0.01, "×"],
});
export const OBSERVER = Object.freeze({
  hue: 0,
  saturation: 1,
  brightness: 1,
  contrast: 1,
  glow: 1,
  contour: 1,
  zoom: 1,
});
const rows = [
  ["Galaxy", "星雲", 24, -0.22, 0.46, 0.64, 0.95, 1, 0.12, 0, 0.32, 1],
  [
    "Crystal",
    "結晶",
    34,
    0.14,
    0.56,
    0.32,
    0.78,
    0.94,
    -0.89,
    0.55,
    -0.55,
    0.65,
  ],
  ["Organic", "有機", 96, 0.38, 0.47, 0.84, 0.94, 1.04, 0.81, -0.8, 0.64, 0.8],
  ["Circuit", "回路", 26, 0.85, 0.63, 0.19, 1.58, 1.32, -0.66, 1.14, 0.4, 0.7],
  [
    "Script",
    "記号",
    113,
    0.49,
    0.63,
    0.49,
    1.28,
    1.62,
    0.57,
    2.38,
    -0.84,
    0.82,
  ],
  ["Void", "虚空", 125, 0.78, 0.94, 1.23, 0.96, 0.87, 0.35, 2.64, -0.6, 0.3],
];
export const PRESETS = Object.freeze(
  rows.map(([name, jp, ...v]) =>
    Object.freeze({
      name,
      jp,
      logos: Object.freeze(
        Object.fromEntries(Object.keys(LOGOS).map((k, i) => [k, v[i]])),
      ),
    }),
  ),
);
export function world(i = 0) {
  const p = PRESETS[i];
  return {
    preset: p.name,
    logos: { ...p.logos },
    display: { ...OBSERVER },
    time: 0,
    playing: true,
  };
}
export const copy = (value) => JSON.parse(JSON.stringify(value));
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export class Explorer {
  constructor() {
    this.active = false;
    this.speed = 0.35;
    this.amount = 0.36;
    this.profile = "gentle";
    this.keys = new Set(["angle", "offset", "phase", "bias"]);
    this.clock = 0;
  }
  start(w) {
    this.base = { ...w.logos };
    this.clock = 0;
    this.active = true;
  }
  tick(w, dt) {
    if (!this.active) return;
    this.clock += dt * this.speed * 0.09;
    const size =
      this.amount *
      { gentle: 0.32, wide: 0.85, quiet: 0.18, mesh: 0.24 }[this.profile];
    Object.keys(LOGOS).forEach((k, i) => {
      if (!this.keys.has(k)) return;
      const [, , min, max] = LOGOS[k],
        t = this.clock;
      const drift =
        0.56 * Math.sin(t * (0.61 + i * 0.073)) +
        0.28 * (Math.sin(t * (0.97 + i * 0.041) + i) - Math.sin(i)) +
        0.16 * Math.sin(t * 1.414 + i * 0.07 * t);
      let v = this.base[k] + (max - min) * size * drift;
      const approach = -Math.expm1(-t * this.amount * 3);
      if (this.profile === "quiet" && k === "threshold") {
        const edge = 0.892 + 0.145 * this.amount * Math.cos(t * 0.84);
        v += (edge - v) * approach;
      }
      // Read across the transition from isolated loops to connected lattice.
      // Two incommensurate oscillations also visit readings off the studied line.
      if (this.profile === "mesh" && k === "bias") {
        const edge =
          -0.766 +
          this.amount *
            (0.28 * Math.cos(t * 0.76) + 0.045 * Math.sin(t * 1.19));
        v += (edge - v) * approach;
      }
      w.logos[k] = clamp(v, min, max);
    });
  }
}
