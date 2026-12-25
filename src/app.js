import { ExplorationHistory } from "./history.js";
import { verify } from "./verify.js";
import { icon, mark } from "./icons.js";
import { Renderer } from "./renderer.js";
import {
  LOGOS,
  DISPLAY,
  PRESETS,
  world,
  Explorer,
  copy,
  clamp,
} from "./model.js";
import { FINGERPRINT, VERSION } from "./totality.js";
import { records, store, validate, capture, exportRecord } from "./storage.js";
const $ = (q) => document.querySelector(q),
  $$ = (q) => [...document.querySelectorAll(q)];
const worlds = [world(0), world(1), world(2), world(3)];
let selected = 0,
  count = 1,
  mode = "single",
  comparisonCount = 2,
  renderer,
  dirty = true;
let transitions = new Map(),
  cells = [],
  clockLast = null,
  drawLast = 0,
  uiLast = 0,
  toastTimer,
  idleTimer,
  introTimer,
  activeDialog = "";
let autoFactor = 1,
  slowFrames = 0,
  fastFrames = 0,
  frameAverage = 0;
const explorer = new Explorer(),
  quality = { fps: 30, scale: 1, auto: true, low: false };
const history = new ExplorationHistory();
let historyView = [],
  historyIndex = 0,
  historySave = null;
const active = () => worlds[selected];
const target = () => worlds.slice(0, count);
const buf = document.createElement("canvas");
const axis =
  '<svg class="axis" viewBox="0 0 46 45" aria-hidden="true"><path d="M20 26V8m0 18 17 6m-17-6L7 34"/><circle cx="20" cy="26" r="1.8" fill="#adceb9"/><text x="18" y="6">Y</text><text x="39" y="35">X</text><text x="1" y="38">Z</text></svg>';
const poemLines = [
  "初めにロゴスありき。",
  "それは単なる言葉ではなく、世界が顕れる理である。",
  "全は変わらない。",
  "何も加えられず、何も失われない。",
  "異なる理は、同じ全から異なる世界を顕す。",
  "ここであなたが変えるのは、世界そのものではない。",
  "世界を読むための理である。",
  "The Totality remains unchanged.",
  "The Logos reveals a world.",
];
function icons(root = document) {
  root.querySelectorAll("i[data-i]").forEach((i) => {
    i.innerHTML = icon(i.dataset.i);
  });
}
function msg(s) {
  $("#toast").textContent = s;
  $("#toast").classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("visible"), 3700);
}
function rememberIntro() {
  try {
    localStorage.setItem("logos.intro", "1");
  } catch {}
}
function endIntro() {
  clearInterval(introTimer);
  rememberIntro();
  $("#poem-line").textContent = "全より顕れる世界";
  $(".skip").hidden = true;
}
function initIntro() {
  let seen = false;
  try {
    seen = !!localStorage.getItem("logos.intro");
  } catch {}
  if (seen) {
    endIntro();
    return;
  }
  rememberIntro();
  let i = 0;
  introTimer = setInterval(() => {
    if (document.hidden || $("#modal").open) return;
    if (++i >= poemLines.length) endIntro();
    else $("#poem-line").textContent = poemLines[i];
  }, 6500);
}
function setFill(el) {
  el.style.setProperty(
    "--val",
    100 *
      clamp(
        (Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min)),
        0,
        1,
      ) +
      "%",
  );
}
function fmt(v, step, unit) {
  return (step === 1 ? Math.round(v) : Number(v).toFixed(2)) + unit;
}
function stamp(t) {
  const ms = Math.floor(Math.abs(t) * 100);
  return (
    (t < 0 ? "−" : "") +
    String(Math.floor(ms / 6000)).padStart(2, "0") +
    ":" +
    String(Math.floor(ms / 100) % 60).padStart(2, "0") +
    "." +
    String(ms % 100).padStart(2, "0")
  );
}
function sliders(where, spec, keys, domain) {
  const parent = typeof where === "string" ? $(where) : where;
  parent.innerHTML = keys
    .map((k) => {
      const [jp, en, min, max, step] = spec[k];
      return (
        '<label class="slider"><span class="slider-top"><span><span class="slider-name">' +
        jp +
        '</span><span class="slider-en">' +
        en +
        '</span></span><output data-output="' +
        domain +
        "-" +
        k +
        '"></output></span><input type="range" aria-label="' +
        jp +
        '" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" data-domain="' +
        domain +
        '" data-key="' +
        k +
        '"></label>'
      );
    })
    .join("");
}
function syncSliders() {
  for (const el of $$("[data-domain]")) {
    const { domain, key } = el.dataset,
      spec = domain === "logos" ? LOGOS : DISPLAY,
      val = active()[domain][key];
    el.value = val;
    setFill(el);
    el.closest("label").querySelector("output").textContent = fmt(
      val,
      spec[key][4],
      spec[key][5],
    );
  }
}
function custom() {
  active().preset = "Custom";
  transitions.delete(selected);
  dirty = true;
}
function sync() {
  syncSliders();
  const w = active();
  $("#rate").textContent = w.logos.rate.toFixed(2) + "×";
  $("#play").innerHTML = icon(w.playing ? "pause" : "play");
  $("#play").ariaLabel = w.playing
    ? "世界内時間を一時停止"
    : "世界内時間を再開";
  $("#play").title = $("#play").ariaLabel + " (Space)";
  $("#logos-state").textContent = explorer.active ? "EXPLORING" : "FIXED";
  $("#world-state").textContent = w.playing ? "OBSERVING" : "FROZEN";
  $$(".preset").forEach((el, i) => {
    el.classList.toggle("active", PRESETS[i].name === w.preset);
    el.setAttribute("aria-pressed", String(PRESETS[i].name === w.preset));
  });
  $$("nav button").forEach((el) => {
    el.classList.toggle("active", el.dataset.mode === mode);
    el.setAttribute("aria-pressed", String(el.dataset.mode === mode));
  });
  cells.forEach(({ el }, i) => {
    const p = PRESETS.find((p) => p.name === worlds[i].preset);
    el.querySelector(".world-title b").textContent = p?.name || "Custom";
    el.querySelector(".world-title span").textContent = p?.jp || "自由観測";
    el.querySelector(".observing span:last-child").textContent = worlds[i]
      .playing
      ? "観測中"
      : "時間停止";
    el.classList.toggle("selected", i === selected);
  });
  $("#fps-label").textContent = (quality.low ? 30 : quality.fps) + " FPS";
  timeUI();
  dirty = true;
}
let scrubbing = false;
$("#scrub").addEventListener("pointerdown", () => {
  scrubbing = true;
});
window.addEventListener("pointerup", () => {
  scrubbing = false;
});
window.addEventListener("pointercancel", () => {
  scrubbing = false;
});
function timeUI() {
  const t = active().time;
  $("#time").textContent = stamp(t);
  const el = $("#scrub");
  if (!scrubbing) {
    const start = Math.floor(t / 120) * 120;
    el.min = start;
    el.max = start + 120;
    el.value = t;
    setFill(el);
  }
}
function buildCells() {
  const c = $("#worlds");
  c.innerHTML = "";
  c.className = count === 1 ? "" : count === 2 ? "two" : "four";
  cells = [];
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "world";
    el.dataset.world = i;
    if (count > 1) {
      el.tabIndex = 0;
      el.setAttribute("role", "button");
      el.setAttribute("aria-label", "世界 " + (i + 1) + " を選択");
    }
    el.innerHTML =
      '<canvas aria-label="世界 ' +
      (i + 1) +
      ' の投影"></canvas><div class="world-meta"><div class="micro">' +
      icon("aperture", 12) +
      " WORLD " +
      String(i + 1).padStart(2, "0") +
      '</div><div class="world-title"><b></b><span></span></div></div><div class="observing"><span class="dot"></span><span></span></div><div class="ruler"></div><div class="crosspoint"></div><div class="world-corner">' +
      icon("layers", 13) +
      " PROJECTION <b>4D → 2D</b></div>" +
      axis;
    c.appendChild(el);
    const cv = el.querySelector("canvas");
    cells.push({ el, cv, ctx: cv.getContext("2d", { alpha: false }) });
  }
  const tools = $(".compare-tools");
  tools.innerHTML =
    count === 1
      ? ""
      : '<button data-action="two" class="' +
        (count === 2 ? "on" : "") +
        '">2画面</button><button data-action="four" class="' +
        (count === 4 ? "on" : "") +
        '">4画面</button><button data-dialog="copy">' +
        icon("layers", 12) +
        "同期</button>";
  document.body.classList.toggle("compare-on", count > 1);
  sync();
}
function chooseMode(m) {
  if (mode === m && m === "auto") {
    openDialog("explore");
    return;
  }
  mode = m;
  count = m === "compare" ? comparisonCount : 1;
  selected = 0;
  explorer.active = false;
  if (m === "auto") {
    transitions.delete(0);
    history.begin();
    explorer.start(active());
  }
  buildCells();
}
function switchExplore() {
  if (explorer.active) {
    explorer.active = false;
    if (mode === "auto") mode = "single";
  } else {
    transitions.delete(selected);
    history.begin();
    explorer.start(active());
    if (count === 1) mode = "auto";
  }
  sync();
  if (activeDialog === "explore") renderDialog();
}
function applyPreset(i) {
  const p = PRESETS[i],
    w = active();
  explorer.active = false;
  if (mode === "auto") mode = "single";
  transitions.set(selected, { from: { ...w.logos }, to: p.logos, elapsed: 0 });
  w.preset = p.name;
  sync();
}
function initPresets() {
  $("#presets").innerHTML = PRESETS.map(
    (p, i) =>
      '<button class="preset" data-preset="' +
      i +
      '" aria-label="' +
      p.name +
      " " +
      p.jp +
      '"><canvas width="220" height="140"></canvas><span class="preset-check">' +
      icon("check", 11) +
      '</span><span class="preset-caption"><b>' +
      p.name +
      "</b><span>" +
      p.jp +
      "</span></span></button>",
  ).join("");
  drawPreviews();
}
function drawPreviews() {
  if (!renderer || renderer.lost) return;
  $$(".preset canvas").forEach((cv, i) => {
    const w = world(i);
    if (renderer.draw(w, cv.width, cv.height))
      cv.getContext("2d").drawImage(buf, 0, 0);
  });
}
function paint() {
  if (!renderer || renderer.lost) return;
  const rect = cells[0].cv.getBoundingClientRect();
  for (const [i, { cv, ctx }] of cells.entries()) {
    const ratio =
      Math.min(devicePixelRatio, 1.5) *
      quality.scale *
      (quality.auto ? autoFactor : 1) *
      (quality.low ? 0.55 : 1) *
      (count === 4 ? 0.84 : 1);
    const width = Math.max(2, Math.round(rect.width * ratio)),
      height = Math.max(2, Math.round(rect.height * ratio));
    if (cv.width !== width) cv.width = width;
    if (cv.height !== height) cv.height = height;
    if (renderer.draw(worlds[i], width, height)) ctx.drawImage(buf, 0, 0);
  }
}
function animate(now) {
  requestAnimationFrame(animate);
  if (document.hidden) {
    clockLast = null;
    return;
  }
  const dt = clockLast === null ? 0 : (now - clockLast) / 1000;
  clockLast = now;
  let changed = dirty,
    controls = false;
  for (let i = 0; i < count; i++) {
    const w = worlds[i],
      tr = transitions.get(i);
    if (tr) {
      tr.elapsed += dt;
      const u = Math.min(1, tr.elapsed / 0.85),
        s = u * u * (3 - 2 * u);
      for (const k of Object.keys(LOGOS))
        w.logos[k] =
          u === 1 ? tr.to[k] : tr.from[k] + (tr.to[k] - tr.from[k]) * s;
      if (u === 1) {
        transitions.delete(i);
        if (i === selected) sync();
      }
      controls = true;
      changed = true;
    }
    if (w.playing && w.logos.rate !== 0) {
      w.time += dt * w.logos.rate;
      changed = true;
    }
  }
  if (explorer.active) {
    explorer.tick(active(), dt);
    active().preset = "Custom";
    controls = true;
    changed = true;
  }
  dirty = dirty || changed;
  const budget = 1000 / (quality.low ? 30 : quality.fps);
  if (dirty && now - drawLast >= budget - 1) {
    if (quality.auto && drawLast && dt > 0 && dt < 1) {
      frameAverage = frameAverage ? frameAverage * 0.95 + dt * 0.05 : dt;
      if (frameAverage > budget * 0.0015) {
        slowFrames++;
        fastFrames = 0;
      } else if (frameAverage < budget * 0.00085) {
        fastFrames++;
        slowFrames = 0;
      } else {
        slowFrames = 0;
        fastFrames = 0;
      }
      if (slowFrames > 14) {
        autoFactor = Math.max(0.48, autoFactor - 0.1);
        slowFrames = 0;
      }
      if (fastFrames > 170) {
        autoFactor = Math.min(1, autoFactor + 0.035);
        fastFrames = 0;
      }
    }
    paint();
    if (explorer.active && renderer && !renderer.lost) {
      history.sample(now, () => ({
        selected,
        aspect: cells[0].cv.width / cells[0].cv.height,
        record: snapshot("探索の瞬間"),
      }));
    }
    dirty = false;
    drawLast = now;
  }
  if (now - uiLast > 125) {
    uiLast = now;
    if (controls) sync();
    else timeUI();
  }
}
function frameReset() {
  clockLast = null;
  dirty = true;
}
document.addEventListener("visibilitychange", frameReset);
window.addEventListener("resize", frameReset);
function resetClock() {
  clockLast = performance.now();
}
function play() {
  active().playing = !active().playing;
  resetClock();
  sync();
}
function copyTo(all) {
  const to = Number($("#copy-target").value),
    src = active();
  if (transitions.has(selected))
    transitions.set(to, copy(transitions.get(selected)));
  else transitions.delete(to);
  if (all) explorer.active = false;
  if (all) {
    worlds[to] = copy(src);
  } else {
    worlds[to].logos = copy(src.logos);
    worlds[to].preset = src.preset;
  }
  resetClock();
  sync();
  closeDialog();
  msg(
    all
      ? "ロゴス、内部時刻、表示条件を一致させました。"
      : "ロゴスをコピーしました。",
  );
}
function snapshot(name) {
  return capture(name, target(), { ...quality, factor: autoFactor });
}
function restore(r, selectedWorld = 0) {
  if (r.rendering) {
    const { factor, ...settings } = r.rendering;
    Object.assign(quality, settings);
    autoFactor = factor;
    fastFrames = slowFrames = frameAverage = 0;
  }
  for (let i = 0; i < r.worlds.length; i++) {
    worlds[i] = copy(r.worlds[i]);
    worlds[i].playing = false;
  }
  count = r.worlds.length;
  mode = count > 1 ? "compare" : "single";
  if (count > 1) comparisonCount = count;
  selected = selectedWorld;
  transitions.clear();
  explorer.active = false;
  resetClock();
  buildCells();
  closeDialog();
  msg("記録されたロゴスによって、世界を再び顕現させます。");
}
function recordToSave(name) {
  return historySave
    ? { ...historySave, name, date: new Date().toISOString() }
    : snapshot(name);
}
function saveNow() {
  const input = $("#save-name");
  if (!input.reportValidity()) return;
  let name = input.value.trim();
  if (!name) {
    input.focus();
    return;
  }
  try {
    store(recordToSave(name));
    closeDialog();
    msg("ロゴスを記録しました。全は変化していません。");
  } catch (e) {
    msg("記録を保存できませんでした。 " + e.message);
  }
}
function closeDialog() {
  $("#modal").close();
  activeDialog = "";
}
function openDialog(k, savedMoment = null) {
  historySave = savedMoment;
  if (k === "history") {
    historyView = history.timeline();
    historyIndex = historyView.length - 1;
  }
  activeDialog = k;
  renderDialog();
  if (!$("#modal").open) $("#modal").showModal();
}
function row(label, control) {
  return (
    '<label class="modal-row"><span>' + label + "</span>" + control + "</label>"
  );
}
function btn(action, label, accent = false) {
  return (
    '<button class="btn ' +
    (accent ? "accent" : "") +
    '" data-action="' +
    action +
    '">' +
    label +
    "</button>"
  );
}
function option(v, t, selected) {
  return (
    '<option value="' +
    v +
    '" ' +
    (selected ? "selected" : "") +
    ">" +
    t +
    "</option>"
  );
}
function renderDialog() {
  const k = activeDialog,
    body = $("#modal-body");
  const titles = {
    time: ["世界内時間", "World Time"],
    explore: ["自動探索設定", "Auto Exploration"],
    history: ["探索履歴", "Exploration History"],
    display: ["観測・表示設定", "Display Settings"],
    records: ["保存済みロゴス", "Saved Logos"],
    save: ["ロゴスを記録", "Record Logos"],
    intro: ["全より顕れる世界", "The Totality and the Emergence of Worlds"],
    quality: ["描画品質", "Rendering Quality"],
    shortcuts: ["キーボード操作", "Keyboard Shortcuts"],
    copy: ["世界の同期", "Comparison"],
  };
  $("#modal-en").textContent = titles[k][1];
  $("#modal-title").textContent = titles[k][0];
  body.innerHTML = "";
  if (k === "display") {
    sliders(body, DISPLAY, Object.keys(DISPLAY), "display");
    syncSliders();
    return;
  }
  if (k === "history") {
    if (!historyView.length) {
      body.innerHTML =
        '<p class="hint">自動探索を始めると、ここから過去の瞬間を選んで再訪できます。</p><div class="modal-buttons">' +
        btn("history-start", "探索を開始", true) +
        "</div>";
      return;
    }
    body.innerHTML =
      '<div class="history-preview"></div><div class="history-meta"><strong id="moment-world"></strong><span id="moment-time"></span></div><label class="moment-slider"><span id="moment-age">観測した瞬間</span><output id="moment-position"></output><input type="range" id="moment" min="0" step="1" aria-label="履歴の時点"></label><div class="history-step"><button class="btn" data-action="earlier">ひとつ前</button><button class="btn" data-action="later">ひとつ後</button></div><div class="modal-buttons">' +
      btn("recall", "この瞬間に戻る", true) +
      btn("name-moment", "名前を付けて保存") +
      '</div><p class="hint">探索中に約1秒間隔で記録した直近300件を、このタブで辿れます。</p>';
    showMoment(historyIndex);
    return;
  }
  if (k === "time") {
    body.innerHTML =
      row(
        "世界内時刻（秒）",
        '<input id="jump" type="number" step="any" value="' +
          active().time.toFixed(3) +
          '">',
      ) +
      '<div id="time-rate"></div><div class="modal-buttons">' +
      btn("jump", "指定時刻へ移動", true) +
      btn("reverse", "時間を反転") +
      btn("zero", "初期時刻へ") +
      "</div>";
    sliders("#time-rate", LOGOS, ["rate"], "logos");
    syncSliders();
  } else if (k === "explore") {
    body.innerHTML =
      row(
        "探索の範囲",
        '<select id="profile">' +
          [
            ["gentle", "緩やかな探索"],
            ["wide", "広範囲の探索"],
            ["quiet", "静かな世界"],
            ["mesh", "閉じた輪から網目へ"],
          ]
            .map(([v, t]) => option(v, t, explorer.profile === v))
            .join("") +
          "</select>",
      ) +
      ["speed", "amount"]
        .map(
          (v, i) =>
            '<label class="slider"><span class="slider-top"><span>' +
            ["探索速度", "変化の大きさ"][i] +
            "</span><output>" +
            explorer[v].toFixed(2) +
            '</output></span><input type="range" min=".01" max="1" step=".01" data-explore="' +
            v +
            '" value="' +
            explorer[v] +
            '"></label>',
        )
        .join("") +
      '<p class="modal-label" style="margin:18px 0 10px">探索するパラメーター</p><div class="checks">' +
      Object.entries(LOGOS)
        .map(
          ([key, [jp]]) =>
            '<label><input type="checkbox" data-exkey="' +
            key +
            '" ' +
            (explorer.keys.has(key) ? "checked" : "") +
            ">" +
            jp +
            "</label>",
        )
        .join("") +
      '</div><div class="modal-buttons">' +
      btn("explore", explorer.active ? "探索を一時停止" : "探索を開始", true) +
      "</div>";
    $$("[data-explore]").forEach(setFill);
  } else if (k === "save") {
    body.innerHTML =
      '<label>保存名<input id="save-name" class="text-input" maxlength="80" required></label><p class="hint">' +
      (historySave?.worlds.length ?? count) +
      ' 世界のロゴス、内部時刻、表示条件を記録します。</p><div class="modal-buttons">' +
      btn("save", "記録する", true) +
      btn("export", "JSONを書き出す") +
      "</div>";
    $("#save-name").value =
      (historySave ? "探索の瞬間" : active().preset) +
      " " +
      new Date().toLocaleDateString("ja-JP");
  } else if (k === "records") {
    const list = records();
    if (!list.length) {
      body.innerHTML = '<p class="empty">記録はまだありません。</p>';
    }
    list.forEach((r, i) => {
      let e = document.createElement("div");
      e.className = "record";
      e.innerHTML =
        '<span><b></b><small></small></span><button class="btn" data-load="' +
        i +
        '">再訪</button><button class="bare" data-download="' +
        i +
        '" title="JSONを書き出す" aria-label="JSONを書き出す">' +
        icon("import") +
        "</button>";
      e.querySelector("b").textContent = r.name;
      e.querySelector("small").textContent =
        new Date(r.date).toLocaleString("ja-JP") +
        " · " +
        r.worlds.length +
        " 世界";
      body.append(e);
    });
    body.insertAdjacentHTML(
      "beforeend",
      '<div class="modal-buttons">' +
        btn("import", "JSONを読み込む") +
        btn("export", "現在の設定を書き出す") +
        '</div><input id="json-file" type="file" accept="application/json,.json" hidden>',
    );
  } else if (k === "copy") {
    body.innerHTML =
      '<p class="hint">選択中の WORLD 0' +
      (selected + 1) +
      " の条件をコピーします。</p>" +
      row(
        "コピー先",
        '<select id="copy-target">' +
          target()
            .map((_, i) =>
              i !== selected ? option(i, "WORLD 0" + (i + 1), false) : "",
            )
            .join("") +
          "</select>",
      ) +
      '<div class="modal-buttons">' +
      btn("copy-logos", "ロゴスをコピー") +
      btn("copy-all", "すべて一致させる", true) +
      "</div>";
  } else if (k === "quality") {
    body.innerHTML =
      row(
        "フレームレート",
        '<select id="framerate">' +
          [30, 60]
            .map((v) => option(v, v + " FPS", quality.fps === v))
            .join("") +
          "</select>",
      ) +
      row(
        "描画解像度",
        '<select id="resolution">' +
          [0.5, 0.75, 1, 1.5]
            .map((v) => option(v, v * 100 + "%", quality.scale === v))
            .join("") +
          "</select>",
      ) +
      row(
        "自動品質調整",
        '<input type="checkbox" id="adaptive" ' +
          (quality.auto ? "checked" : "") +
          ">",
      ) +
      row(
        "低負荷モード",
        '<input type="checkbox" id="low" ' +
          (quality.low ? "checked" : "") +
          ">",
      ) +
      '<p class="hint">全の定義 ' +
      VERSION +
      "<br>Fingerprint · " +
      FINGERPRINT +
      '</p><div class="modal-buttons">' +
      btn("verify", "再現性を検証") +
      '</div><p id="verify-result" class="hint" role="status"></p>';
  } else if (k === "shortcuts") {
    body.innerHTML = [
      ["Space", "世界内時間の停止・再開"],
      ["A", "自動探索の開始・停止"],
      ["F", "全画面表示"],
      ["H", "操作パネルの表示・非表示"],
      ["Esc", "没入鑑賞を終了"],
    ]
      .map(
        ([k, v]) =>
          '<div class="shortcuts-row">' + v + "<kbd>" + k + "</kbd></div>",
      )
      .join("");
  } else if (k === "intro") {
    body.innerHTML =
      '<div class="intro-prose">' +
      [
        "初めにロゴスありき。",
        "それは単なる言葉ではなく、<br>世界が顕れる理である。",
        "全は変わらない。",
        "何も加えられず、<br>何も失われない。",
        "異なる理は、<br>同じ全から異なる世界を顕す。",
        "ここであなたが変えるのは、<br>世界そのものではない。",
        "世界を読むための理である。",
      ]
        .map((s) => "<p>" + s + "</p>")
        .join("") +
      '</div><div class="intro-en">The Totality remains unchanged.<br>The Logos reveals a world.</div><div class="modal-buttons">' +
      btn("close", "観測に戻る", true) +
      "</div>";
  }
}
function showMoment(index) {
  historyIndex = clamp(index, 0, historyView.length - 1);
  const { record, selected, aspect, observedAt } = historyView[historyIndex];
  const preview = $(".history-preview");
  preview.className = "history-preview count-" + record.worlds.length;
  preview.replaceChildren();
  for (const [i, w] of record.worlds.entries()) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.min(400, Math.round(240 * aspect)));
    canvas.height = Math.max(1, Math.round(canvas.width / aspect));
    canvas.setAttribute("aria-label", "世界 " + (i + 1) + " の履歴プレビュー");
    if (renderer?.draw(w, canvas.width, canvas.height))
      canvas.getContext("2d").drawImage(buf, 0, 0);
    preview.append(canvas);
  }
  const w = record.worlds[selected];
  $("#moment-world").textContent =
    "WORLD 0" + (selected + 1) + " · " + w.preset;
  $("#moment-time").textContent = "内部時刻 " + stamp(w.time);
  const ago = Math.round((historyView.at(-1).observedAt - observedAt) / 1000);
  $("#moment-age").textContent = ago
    ? "最新の記録から " + ago + " 秒前"
    : "最新の記録";
  $("#moment-position").textContent =
    historyIndex + 1 + " / " + historyView.length;
  const slider = $("#moment");
  slider.max = historyView.length - 1;
  slider.value = historyIndex;
  slider.disabled = historyView.length === 1;
  if (!slider.disabled) setFill(slider);
  $('[data-action="earlier"]').disabled = historyIndex === 0;
  $('[data-action="later"]').disabled = historyIndex === historyView.length - 1;
}
function togglePanel(side) {
  document.body.classList.toggle("hide-" + side);
  dirty = true;
}
function panels() {
  const hide = !(
    document.body.classList.contains("hide-left") &&
    document.body.classList.contains("hide-right")
  );
  for (const s of ["left", "right"])
    document.body.classList.toggle("hide-" + s, hide);
  dirty = true;
}
function wake() {
  if (!document.body.classList.contains("immersed")) return;
  document.body.classList.remove("idle");
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add("idle"), 2600);
}
async function immersive() {
  document.body.classList.add("immersed");
  wake();
  dirty = true;
  try {
    await document.documentElement.requestFullscreen();
  } catch {}
}
async function leave() {
  document.body.classList.remove("immersed", "idle");
  clearTimeout(idleTimer);
  dirty = true;
  if (document.fullscreenElement)
    await document.exitFullscreen().catch(() => {});
}
async function fullscreen() {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
  } else {
    await document.documentElement.requestFullscreen().catch(() => immersive());
  }
}
document.addEventListener("fullscreenchange", () => {
  if (
    !document.fullscreenElement &&
    document.body.classList.contains("immersed")
  )
    leave();
  dirty = true;
});
document.addEventListener("pointermove", wake);
document.addEventListener("pointerdown", wake);
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.domain) {
    const { domain, key } = t.dataset;
    active()[domain][key] = Number(t.value);
    if (domain === "logos") {
      custom();
      if (explorer.active) explorer.start(active());
    }
    sync();
  } else if (t.id === "moment") {
    showMoment(Number(t.value));
  } else if (t.id === "scrub") {
    active().time = Number(t.value);
    setFill(t);
    resetClock();
    dirty = true;
    timeUI();
  } else if (t.dataset.explore) {
    explorer[t.dataset.explore] = Number(t.value);
    t.closest("label").querySelector("output").textContent = Number(
      t.value,
    ).toFixed(2);
    setFill(t);
  }
});
document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.dataset.exkey) {
    if (t.checked) explorer.keys.add(t.dataset.exkey);
    else explorer.keys.delete(t.dataset.exkey);
    if (explorer.active) explorer.start(active());
  } else if (t.id === "profile") {
    explorer.profile = t.value;
    if (t.value === "quiet") explorer.keys.add("threshold");
    if (t.value === "mesh") explorer.keys.add("bias");
    if (explorer.active) explorer.start(active());
    renderDialog();
  } else if (t.id === "framerate") quality.fps = Number(t.value);
  else if (t.id === "resolution") quality.scale = Number(t.value);
  else if (t.id === "adaptive") {
    quality.auto = t.checked;
    autoFactor = 1;
  } else if (t.id === "low") quality.low = t.checked;
  else if (t.id === "json-file" && t.files.length) {
    try {
      if (t.files[0].size > 1024 * 1024)
        throw Error("ファイルが大きすぎます。");
      restore(validate(JSON.parse(await t.files[0].text())));
    } catch {
      const p = document.createElement("p");
      p.className = "hint";
      p.role = "alert";
      p.textContent =
        "読み込めませんでした。JSON形式と全の定義バージョンを確認してください。";
      $("#modal-body").append(p);
      t.value = "";
    }
  }
  sync();
});
const actions = {
  "history-start"() {
    closeDialog();
    if (!explorer.active) switchExplore();
  },
  earlier() {
    showMoment(historyIndex - 1);
  },
  later() {
    showMoment(historyIndex + 1);
  },
  recall() {
    const entry = historyView[historyIndex];
    restore(entry.record, entry.selected);
  },
  "name-moment"() {
    openDialog("save", historyView[historyIndex].record);
  },
  verify() {
    try {
      const r = verify(renderer);
      $("#verify-result").textContent =
        (r.identical && r.different ? "一致を確認" : "不一致") +
        " · " +
        r.pixels +
        " 画素 · " +
        r.fingerprint;
      dirty = true;
    } catch (e) {
      $("#verify-result").textContent = e.message;
    }
  },
  play,
  zero() {
    active().time = 0;
    resetClock();
    sync();
    if (activeDialog === "time") $("#jump").value = 0;
  },
  slower() {
    setRate(-0.25);
  },
  faster() {
    setRate(0.25);
  },
  reverse() {
    active().logos.rate = -(active().logos.rate || 1);
    custom();
    sync();
  },
  left: () => togglePanel("left"),
  right: () => togglePanel("right"),
  panels,
  immersive,
  leave,
  fullscreen,
  intro: () => openDialog("intro"),
  skip: endIntro,
  close: closeDialog,
  explore: switchExplore,
  save: saveNow,
  two() {
    count = comparisonCount = 2;
    selectWorld(Math.min(selected, 1));
    buildCells();
  },
  four() {
    count = comparisonCount = 4;
    buildCells();
  },
  "copy-logos": () => copyTo(false),
  "copy-all": () => copyTo(true),
  jump() {
    const n = $("#jump").valueAsNumber;
    if (Number.isFinite(n)) {
      active().time = n;
      resetClock();
      sync();
      closeDialog();
    }
  },
  export() {
    exportRecord(
      recordToSave($("#save-name")?.value.trim() || active().preset),
    );
  },
  import: () => $("#json-file").click(),
};
function setRate(delta) {
  active().logos.rate = clamp(
    Math.round((active().logos.rate + delta) * 100) / 100,
    -3,
    3,
  );
  custom();
  sync();
}
function selectWorld(i) {
  if (selected !== i) {
    selected = i;
    explorer.active = false;
    sync();
  }
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("button,[data-world]");
  if (!t) return;
  if (t.dataset.action) actions[t.dataset.action]?.();
  else if (t.dataset.mode) chooseMode(t.dataset.mode);
  else if (t.dataset.dialog) openDialog(t.dataset.dialog);
  else if (t.dataset.preset !== undefined)
    applyPreset(Number(t.dataset.preset));
  else if (t.dataset.world !== undefined) selectWorld(Number(t.dataset.world));
  else if (t.dataset.load !== undefined)
    restore(records()[Number(t.dataset.load)]);
  else if (t.dataset.download !== undefined)
    exportRecord(records()[Number(t.dataset.download)]);
});
$("#modal").addEventListener("close", () => {
  activeDialog = "";
  historyView = [];
  historySave = null;
});
$("#modal").addEventListener("click", (e) => {
  if (e.target === $("#modal")) {
    const r = e.target.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      closeDialog();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("immersed")) {
    leave();
    return;
  }
  if (
    e.repeat ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    $("#modal").open ||
    e.target.closest("input,textarea,select,[contenteditable=true]")
  )
    return;
  if (
    e.target.dataset.world !== undefined &&
    (e.key === "Enter" || e.key === " ")
  ) {
    e.preventDefault();
    selectWorld(Number(e.target.dataset.world));
    return;
  }
  if (e.key === " " && e.target.closest("button,summary")) return;
  const fn = { " ": play, a: switchExplore, f: fullscreen, h: panels }[
    e.key.toLowerCase()
  ];
  if (fn) {
    e.preventDefault();
    fn();
  }
});
$("#mark").innerHTML = mark;
icons();
$(".invariant").insertAdjacentHTML(
  "beforebegin",
  '<div class="compare-tools"></div>',
);
sliders("#primary", LOGOS, Object.keys(LOGOS).slice(0, 5), "logos");
sliders("#advanced", LOGOS, Object.keys(LOGOS).slice(5, 9), "logos");
try {
  renderer = new Renderer(buf, (s) => {
    msg(s);
    dirty = true;
    if (!renderer.lost) drawPreviews();
  });
} catch (e) {
  $("#fatal").hidden = false;
  $("#fatal").textContent = e.message;
}
initPresets();
buildCells();
initIntro();
requestAnimationFrame(animate);
