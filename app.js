"use strict";
const $ = (q) => document.querySelector(q), all = (q) => [...document.querySelectorAll(q)];
const data = JSON.parse($("#data").textContent);
const { gallery, table, filter, scenes } = data;
const keys = Object.keys(gallery);
const cropIds = Object.keys(scenes);
const clamp = (x, l, h) => Math.min(h, Math.max(l, x));
const n2 = (x) => x.toFixed(2), sign = (x, d = 2) => (x > 0 ? "+" : "") + x.toFixed(d).replace("-", "−");
const accent = "#007c6d", amber = "#bf561e", ink = "#182d3b", grid = "#dbe5e3";
const prefersReduced = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const press = (el, on) => el.setAttribute("aria-pressed", String(on));
function fillRange(el) {
  el.style.setProperty("--pct", 100 * (+el.value - Number(el.min)) / (Number(el.max) - Number(el.min)) + "%");
}
function binary(key) {
  const b = atob(document.getElementById(key).textContent.trim()), bytes = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i);
  return bytes;
}
const files = {};
function asset(id, name, mime) {
  if (files[id]) return files[id];
  const tag = document.getElementById("raw-" + id);
  files[id] = tag ? URL.createObjectURL(new Blob([binary("raw-" + id)], { type: mime })) : "assets/" + name;
  return files[id];
}
function saveLink(url, name) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
}
function saveText(text, name, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  saveLink(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 5e3);
}
function downloadCsv(rows, name) {
  saveText(rows.map((r) => r.join(",")).join("\r\n") + "\r\n", name);
}
const menu = $(".mobile"), nav = $("#nav");
function toggleMenu(open) {
  nav.classList.toggle("visible", open);
  menu.setAttribute("aria-expanded", String(open));
  menu.querySelector("use").setAttribute("href", open ? "#exit" : "#menu");
}
menu.onclick = () => toggleMenu(!nav.classList.contains("visible"));
document.addEventListener("click", (e) => {
  if (!menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav.classList.contains("visible")) {
    toggleMenu(false);
    menu.focus();
  }
});
const sections = all("main>section"), links = all("nav a");
let active = -1;
function follow() {
  let i = 0;
  sections.forEach((s, k) => {
    if (s.getBoundingClientRect().top <= innerHeight * 0.26) i = k;
  });
  if (innerHeight + scrollY >= document.body.offsetHeight - 4) i = sections.length - 1;
  if (i === active) return;
  active = i;
  links.forEach((a, j) => {
    a.classList.toggle("on", i === j);
    if (i === j) a.setAttribute("aria-current", "location");
    else a.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll", follow, { passive: true });
follow();
// Cover illustration. Spacing affects only the projection, not the experimental data.
const stack = $("#stack"), spacing = $("#spacing");
function separate() {
  stack.style.setProperty("--lift", 2.86 + Number(spacing.value) * 0.044 + "%");
  fillRange(spacing);
}
spacing.oninput = separate;
separate();
let drag;
stack.onpointerdown = (e) => {
  if (e.pointerType !== "mouse") return;
  drag = [e.clientY, +spacing.value];
  stack.setPointerCapture(e.pointerId);
};
stack.onpointermove = (e) => {
  if (!drag) return;
  spacing.value = clamp(drag[1] + (e.clientY - drag[0]) * 0.85, 0, 100);
  separate();
};
stack.onlostpointercapture = () => drag = null;
// The embedded film uses the original file. Decode its offline copy only on demand.
const film = $('#film'), video = $('#film video'), box = $('#lightbox');
const chapterButtons = all('.chapters button');
all('dialog').forEach((d) => {
  d.querySelector('.close').onclick = () => d.close();
  d.addEventListener('click', (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  });
});
function playFilm(time) {
  stop();
  if (!video.getAttribute('src')) {
    video.querySelector('track').src = asset('captions', 'en.vtt', 'text/vtt');
    video.src = asset('film', 'omnihsr.mp4', 'video/mp4');
  }
  if (time !== undefined) video.currentTime = time;
  video.controls = true;
  $('#filmplay').hidden = true;
  video.play().catch((err) => {
    if (err.name === 'NotSupportedError') $('#videoerror').hidden = false;
  });
}
$('#watch').onclick = () => {
  $('#overview').scrollIntoView({block:'start'});
  playFilm();
  video.focus({preventScroll:true});
};
$('#filmplay').onclick = () => { playFilm(); video.focus({preventScroll:true}); };
video.onerror = () => $('#videoerror').hidden = false;
$('#getfilm').onclick = () => saveLink(video.src, 'OmniHSR.mp4');
chapterButtons.forEach((b) => b.onclick = () => playFilm(Number(b.dataset.t)));
video.ontimeupdate = () => {
  const t = video.currentTime;
  chapterButtons.forEach((b, i) => {
    if (t >= +b.dataset.t && (i === chapterButtons.length-1 || t < +chapterButtons[i+1].dataset.t)) b.setAttribute('aria-current','true');
    else b.removeAttribute('aria-current');
  });
};
let visibleFilm = false;
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting && visibleFilm && !document.fullscreenElement && !document.pictureInPictureElement) video.pause();
  visibleFilm = entry.isIntersecting;
}).observe(film);

// Figure 8 uses the short training schedule. These are NOT the full-model gallery assets.
const pathNotes = {
  botswana: ['Follow the red streak', 'Direct prediction loses the streak. OmniHSR preserves its direction, but softens its edges.'],
  chikusei: ['Look at the bright spots', 'Both outputs capture the broad shapes. Several small structures in the reference still merge in the reconstruction.'],
  cave: ['Look at the highlight', 'Even with 31 bands, direct prediction shifts the color. Neither model fully separates the two bright reflections.']
};
function showPath(key) {
  const field = data.ablation.crops[key];
  all('[data-path]').forEach(b => press(b, b.dataset.path === key));
  for (const [kind, label] of [['values','direct prediction'],['omni','OmniHSR'],['ref','reference']]) {
    const img = $('#path-'+kind);
    img.src = field.images[kind];
    img.alt = `${gallery[key].name}, 4×: ${label}`;
  }
  $('#valueDb').textContent = n2(field.values)+' dB';
  $('#omniDb').textContent = n2(field.omni)+' dB';
  $('#pathTitle').textContent = pathNotes[key][0];
  $('#pathText').textContent = pathNotes[key][1];
}
all('[data-path]').forEach(b => b.onclick = () => showPath(b.dataset.path));
showPath('botswana');

const diagram = $('#diagram'), zoomFigure = $('#zoomFigure'), diagramView = $('.diagramview');
function zoomDiagram(on) {
  diagramView.classList.toggle('zoomed', on);
  zoomFigure.textContent = on ? 'Fit to width' : 'Zoom in';
  diagramView.scrollTo(0, 0);
}
$('#showDiagram').onclick = $('#expandDiagram').onclick = () => {
  video.pause();
  stop();
  diagramView.querySelector('img').src = $('#architecture').src;
  diagram.showModal();
  zoomDiagram(innerWidth < 780);
};
zoomFigure.onclick = () => zoomDiagram(!diagramView.classList.contains('zoomed'));
let slide = 0, mode = "bic";
const wipe = $("#wipe");
function moveWipe() {
  const x = +wipe.value;
  $("#compare").style.setProperty("--cut", x + "%");
  $("#leftlabel").hidden = x < 23;
  $(".rightlabel").hidden = x > 75;
  wipe.setAttribute("aria-valuetext", `${x}% ${mode === "bic" ? "bicubic" : "reference"}, ${100 - x}% OmniHSR`);
}
wipe.oninput = moveWipe;
function compare() {
  let key = keys[slide], g = gallery[key], left = mode === "bic" ? "Bicubic" : "Reference";
  $("#lbtitle").textContent = `${g.name} · ${g.bands} bands`;
  $("#lbsub").textContent = `4× reconstruction · Drag the divider to compare`;
  $("#after").src = data.images[key].omni;
  $("#before").src = data.images[key][mode];
  $("#before").alt = left + " view";
  $("#leftlabel").textContent = left;
  $("#lbnum").textContent = `${slide + 1} / ${keys.length}`;
  $("#lbscores").textContent = mode === "bic" ? `Crop PSNR: ${n2(g.scores.bic)} dB (bicubic) vs. ${n2(g.scores.omni)} dB (OmniHSR).` : `Reference and reconstruction use bands ${g.tri.join(", ")} as red, green and blue.`;
  press($("#bic"), mode === "bic");
  press($("#ref"), mode === "ref");
  moveWipe();
}
all(".tile").forEach((t, i) => t.onclick = () => {
  stop();
  video.pause();
  slide = i;
  mode = "bic";
  wipe.value = 50;
  compare();
  box.showModal();
});
$("#prev").onclick = () => {
  slide = (slide + keys.length - 1) % keys.length;
  compare();
};
$("#nextscene").onclick = () => {
  slide = (slide + 1) % keys.length;
  compare();
};
["bic", "ref"].forEach((m) => $("#" + m).onclick = () => {
  mode = m;
  compare();
});
box.onkeydown = (e) => {
  if (e.target === wipe) return;
  if (e.key === "ArrowLeft") $("#prev").click();
  if (e.key === "ArrowRight") $("#nextscene").click();
};
// Line plots use CSS-pixel coordinates so text stays legible on narrow screens.
function preparePlot(svg, l, r, t, b, lo, hi, n) {
  const W = svg.clientWidth, H = svg.clientHeight;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const x = (i) => l + i * (W - l - r) / (n - 1), y = (v) => H - b - (v - lo) * (H - b - t) / (hi - lo);
  let s = "";
  const add = (v) => s += v;
  const line = (x1, y1, x2, y2, c = grid, w = 1, d = "") => add(`<line x1="${x1}" x2="${x2}" y1="${y1}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${d}/>`);
  const label = (a, u, v, align = "middle") => add(`<text x="${u}" y="${v}" font-size="12" text-anchor="${align}">${a}</text>`);
  function path(vals, c, w = 2, style = "") {
    add(`<polyline points="${Array.from(vals, (v, i) => x(i).toFixed(2) + "," + y(v).toFixed(2)).join(" ")}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${style}/>`);
  }
  function point(i, v, color) {
    add(`<circle cx="${x(i)}" cy="${y(v)}" r="4.2" fill="${color}" stroke="white" stroke-width="1.45"/>`);
  }
  function axis(vals, fmt) {
    vals.forEach((v) => {
      line(l, y(v), W - r, y(v));
      label(fmt(v), l - 6, y(v) + 4, "end");
    });
    const ticks = W < 345 ? 3 : 4;
    for (let i = 0; i <= ticks; i++) {
      let j = Math.round((n - 1) * i / ticks);
      label(j + 1, x(j), H - 6);
    }
  }
  return { W, H, x, y, line, point, axis, path, render: () => svg.innerHTML = s };
}
// One actual Gaussian primitive in Chikusei. No approximation of the entire output by a lone filter.
const band = $("#band"), animate = $("#animate");
let timer = null;
const responses = filter.patch.map((p) => p.reduce((v, a, j) => v + a * filter.kernel[j], 0));
const height = Math.ceil(Math.max(...responses.map(Math.abs)) * 1e3) / 1e3;
function matrix(target, arr, weights) {
  const max = weights ? Math.max(...arr.map(Math.abs)) : Math.max(...arr), min = weights ? 0 : Math.min(...arr);
  target.replaceChildren(...arr.map((val) => {
    let el = document.createElement("span");
    el.className = "cell";
    let pct = weights ? Math.sqrt(Math.abs(val) / max) : 0.12 + 0.85 * ((val - min) / (max - min || 1));
    const c = weights ? val < 0 ? [190, 74, 20] : [0, 113, 95] : [17, 77, 119];
    let rgb = c.map((k, i) => Math.round([239, 245, 244][i] * (1 - pct) + k * pct));
    el.style.background = `rgb(${rgb.join(",")})`;
    el.style.color = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] < 144 ? "white" : ink;
    el.textContent = (Math.abs(val) < 5e-3 ? "0.00" : n2(val)).replace("-", "−");
    el.title = val.toFixed(6);
    return el;
  }));
}
matrix($("#weights"), filter.kernel, true);
function showBand() {
  let k = +band.value - 1;
  fillRange(band);
  $("#bval").value = k + 1;
  matrix($("#patch"), filter.patch[k], false);
  $("#response").textContent = sign(responses[k], 5);
  const { axis, x, y, line, path, point, render, H } = preparePlot($("#resplot"), 48, 15, 14, 25, -height, height, 128);
  axis([-height, 0, height], (v) => v === 0 ? "0" : v.toFixed(3));
  line(x(0), y(0), x(127), y(0), "#afc3bf");
  path(responses, accent, 2.3);
  line(x(k), 9, x(k), H - 24, "#779790", 1, 'stroke-dasharray="3 3"');
  point(k, responses[k], accent);
  render();
}
function stop() {
  clearInterval(timer);
  timer = null;
  animate.classList.remove("playing");
  animate.querySelector("span").textContent = "Play bands";
}
band.oninput = () => {
  stop();
  showBand();
};
animate.onclick = () => {
  if (timer) return stop();
  video.pause();
  if (+band.value === 128) band.value = 1;
  showBand();
  animate.classList.add("playing");
  animate.querySelector("span").textContent = "Pause";
  timer = setInterval(() => {
    band.value = +band.value + 1;
    showBand();
    if (+band.value === 128) stop();
  }, prefersReduced() ? 350 : 110);
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    video.pause();
    stop();
  }
});
// Full floating-point probes: [row, column, reference / bicubic / prediction, band].
let ds, row, col, curves;
const probes = {}, map = $("#probemap"), cursor = $("#cursor");
function setScene(name) {
  ds = name;
  const g = scenes[ds];
  probes[ds] ??= new Float32Array(binary("grid-" + ds).buffer);
  cursor.max = g.bands;
  cursor.value = Math.round(g.bands * 0.54);
  $("#probeimg").src = data.images[ds].omni;
  $("#probeimg").alt = `${gallery[ds].name}, 4× reconstruction, ${g.bands} bands`;
  all("#scenes button").forEach((b) => press(b, b.dataset.ds === ds));
  pick(...g.example);
}
function drawSpectrum() {
  let k = +cursor.value - 1, N = +cursor.max, peak = Math.max(...curves.map((c) => Math.max(...c))), low = Math.min(...curves.map((c) => Math.min(...c)));
  const step = [1e-3, 2e-3, 5e-3, 0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25, 0.3, 0.4].find((s) => s * 4 >= peak - low + 1e-4) || 0.5;
  const lo = Math.max(0, Math.floor((low - 0.04 * step) / step) * step), hi = Math.max(lo + 2 * step, Math.ceil((peak + 0.04 * step) / step) * step);
  let a = preparePlot($("#specplot svg"), 43, 17, 12, 26, lo, hi, N);
  let ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + step * i);
  a.axis(ticks, (v) => v === 0 ? "0" : v.toFixed(step < 0.01 || step === 0.025 ? 3 : 2));
  a.line(a.x(k), 8, a.x(k), a.H - 23, "#779790", 1, 'stroke-dasharray="4 3"');
  a.path(curves[1], amber, 1.95);
  a.path(curves[2], accent, 2.7);
  a.path(curves[0], ink, 1.65, 'stroke-dasharray="4 4"');
  const colors = [ink, amber, accent];
  [0, 1, 2].forEach((j) => a.point(k, curves[j][k], colors[j]));
  a.render();
  $("#bandRead").innerHTML = `Band ${k + 1} &nbsp; ` + curves.map((c, j) => `<span style="color:${colors[j]}">${c[k].toFixed(4)}</span>`).join(" &nbsp; ");
  cursor.setAttribute("aria-valuetext", `Band ${k + 1}, reference ${curves[0][k].toFixed(4)}, bicubic ${curves[1][k].toFixed(4)}, OmniHSR ${curves[2][k].toFixed(4)}`);
}
function pick(r, c) {
  row = clamp(r, 0, 31);
  col = clamp(c, 0, 31);
  let g = scenes[ds], bands = g.bands, at = (row * 32 + col) * 3 * bands;
  curves = [0, 1, 2].map((i) => probes[ds].subarray(at + i * bands, at + (i + 1) * bands));
  const rmse = (ar) => Math.sqrt(ar.reduce((s, v, i) => s + (v - curves[0][i]) ** 2, 0) / bands);
  const b = rmse(curves[1]), o = rmse(curves[2]);
  let digs = 5;
  while (digs < 9 && b !== o && b.toFixed(digs) === o.toFixed(digs)) digs++;
  $("#cross").style.left = (col + 0.5625) * 100 / 32 + "%";
  $("#cross").style.top = (row + 0.5625) * 100 / 32 + "%";
  $(".maplabel").style.display = row >= 27 && col < 15 ? "none" : "";
  $("#coordinates").value = `Pixel (${col * 8 + 4}, ${row * 8 + 4})`;
  $("#pointtext").innerHTML = `<strong>${o === b ? "Both match equally well" : (o < b ? "OmniHSR" : "Bicubic") + " is closer"} here.</strong> Spectral RMSE: ${o.toFixed(digs)} for OmniHSR and ${b.toFixed(digs)} for bicubic.`;
  $("#counts").textContent = `OmniHSR has lower error at ${g.probesImproved} of 1,024 sampled points in this crop.`;
  for (const [q, p] of [["#pos", g.example], ["#neg", g.counter]]) press($(q), row === p[0] && col === p[1]);
  drawSpectrum();
}
all("#scenes button").forEach((b) => b.onclick = () => setScene(b.dataset.ds));
$("#pos").onclick = () => pick(...scenes[ds].example);
$("#neg").onclick = () => pick(...scenes[ds].counter);
function probeAt(e) {
  const r = map.getBoundingClientRect();
  pick(Math.round((e.clientY - r.top) / r.height * 32 - 0.5625), Math.round((e.clientX - r.left) / r.width * 32 - 0.5625));
}
map.onpointerdown = (e) => {
  map.setPointerCapture(e.pointerId);
  probeAt(e);
};
map.onpointermove = (e) => {
  if (map.hasPointerCapture(e.pointerId)) probeAt(e);
};
map.onkeydown = (e) => {
  let d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
  if (d) {
    e.preventDefault();
    pick(row + d[0], col + d[1]);
  }
};
cursor.oninput = drawSpectrum;
cursor.onpointermove = (e) => {
  if (e.pointerType === "mouse" && !e.buttons) {
    const r = cursor.getBoundingClientRect();
    cursor.value = 1 + Math.round((e.clientX - r.left - 9) / (r.width - 18) * (+cursor.max - 1));
    drawSpectrum();
  }
};
$("#csv").onclick = () => {
  const x = col * 8 + 4, y = row * 8 + 4;
  downloadCsv([["dataset", "x", "y", "band_index", "reference", "bicubic", "omnihsr"], ...Array.from(curves[0], (_, k) => [gallery[ds].name, x, y, k + 1, ...curves.map((c) => c[k])])], `${ds}-x${x}-y${y}.csv`);
};
// Table 1. Maximize over the six *networks* separately for each dataset and factor.
let selected = 3;
const baseline = $("#baseline"), methods = Object.keys(table.rows).filter((k) => k !== "OmniHSR"), names = ["Pavia U", "Chikusei"];
function stat(j, i) {
  let names2 = baseline.value === "best" ? methods : [baseline.value];
  let base = Math.max(...names2.map((n) => table.rows[n][j][i]));
  let model = names2.filter((n) => table.rows[n][j][i] === base).join(" / ");
  let ours = table.rows.OmniHSR[j][i];
  return { model, base, ours, gain: +(ours - base).toFixed(2) };
}
function showScore(i) {
  selected = i;
  all(".dbcol").forEach((b, k) => press(b, i === k));
  $("#benchread").innerHTML = names.map((name, j) => {
    let s = stat(j, i);
    return `<div><strong>${name} at ${table.scales[i]}× &nbsp; <b>${sign(s.gain)} dB</b></strong>OmniHSR ${n2(s.ours)} dB &nbsp; vs. &nbsp; ${s.model} ${n2(s.base)} dB</div>`;
  }).join("");
}
function benchmark() {
  let div = $("#benchplot");
  div.replaceChildren();
  const v = table.scales.map((_, i) => [stat(0, i), stat(1, i)]);
  let max = Math.ceil(Math.max(...v.flat().map((s) => s.gain)) * 2) / 2;
  for (let k = 0; k <= 4; k++) {
    const line = document.createElement("div");
    line.className = "gridline";
    line.style.bottom = k * 25 + "%";
    line.innerHTML = "<span>" + Number((max * k / 4).toFixed(3)) + "</span>";
    div.append(line);
  }
  table.scales.forEach((scale, i) => {
    const b = document.createElement("button");
    b.className = "dbcol" + (scale > 8 ? " out" : "");
    b.innerHTML = v[i].map((s) => `<i style="height:${100 * s.gain / max}%"></i>`).join("") + `<span>${scale}×</span>`;
    b.setAttribute("aria-label", `${scale}×: Pavia U ${sign(v[i][0].gain)} dB, Chikusei ${sign(v[i][1].gain)} dB`);
    b.onclick = b.onfocus = () => showScore(i);
    b.onpointerenter = (e) => {
      if (e.pointerType === "mouse") showScore(i);
    };
    div.append(b);
  });
  showScore(selected);
}
baseline.onchange = benchmark;
$("#tablecsv").onclick = () => {
  let arr = [["dataset", "factor", ...methods, "OmniHSR", "best_network_dB", "gain_dB"]];
  names.forEach((name, j) => table.scales.forEach((s, i) => {
    let bas = methods.map((n) => table.rows[n][j][i]), best = Math.max(...bas), ours = table.rows.OmniHSR[j][i];
    arr.push([name, s, ...bas, ours, best, n2(ours - best)]);
  }));
  downloadCsv(arr, "OmniHSR-table-1-transfer.csv");
};
// Table 12. Compute gains from the published two-decimal scores, not from Table 1.
const abRows = data.ablation.cells, against = $('#abAgainst');
const abNames = [...new Set(abRows.map(c => c.name))];
const abLabels = {values:'Direct prediction', free:'Unconstrained filter', bicubic:'Bicubic', omni:'OmniHSR'};
const abHelp = {
  values:'The decoder predicts each spectral value directly instead of combining the measured spectra.',
  free:'The filter can have a nonzero sum, so a constant patch can receive a nonzero correction.',
  bicubic:'Bicubic interpolation uses fixed spatial weights and no learned correction.'
};
let abIndex = abRows.findIndex(c => c.name === 'Botswana' && c.scale === 4);
const abGain = c => Number((c.omni[0]-c[against.value][0]).toFixed(2));
function inspectAblation(i) {
  abIndex = i;
  const r = abRows[i], cmp = against.value;
  all('.abcell').forEach(b => press(b, Number(b.dataset.index) === i));
  $('#abRow').textContent = `${r.name} · ${r.bands} bands · ${r.scale}×`;
  $('#abGain').textContent = sign(abGain(r))+' dB';
  $('#abGain').classList.toggle('loss', abGain(r)<0);
  $('#abScores').innerHTML = `<div><span>Method</span><span>PSNR ↑</span><span>SAM ↓</span></div>` +
    ['omni', cmp].map(k=>`<div><span>${abLabels[k]}</span><span>${n2(r[k][0])} dB</span><span>${n2(r[k][1])}°</span></div>`).join('');
  $('#abExplanation').textContent = abHelp[cmp]+' Lower spectral angle (SAM) means a closer match in spectral shape.';
}
function buildAblation() {
  const matrix = $('#abMatrix');
  const max = Math.max(...abRows.map(abGain));
  matrix.innerHTML = '<span>Dataset</span><span>2×</span><span>4×</span><span>8×</span>';
  abNames.forEach(name => {
    const row = document.createElement('strong');
    row.textContent = name;
    matrix.append(row);
    abRows.forEach((c, i) => {
      if (c.name !== name) return;
      const b = document.createElement('button'), gain = abGain(c);
      b.className = 'abcell';
      b.dataset.index = i;
      b.textContent = sign(gain);
      b.setAttribute('aria-label', `${name}, ${c.scale}×: ${sign(gain)} dB vs. ${abLabels[against.value]}`);
      const level = Math.sqrt(Math.abs(gain)/max);
      b.style.backgroundColor = gain < 0 ? '#ffe1ce' : (level > .74 ? `rgb(0,${Math.round(152-level*49)},${Math.round(130-level*43)})` : `rgba(0,119,101,${.055+level*.74})`);
      b.style.color = gain < 0 ? '#963b0c' : level > .74 ? '#fff' : '#082d29';
      b.onfocus = b.onclick = () => inspectAblation(i);
      matrix.append(b);
    });
  });
  const wins = abRows.filter(c=>abGain(c)>0).length;
  $('#abCount').textContent = `Higher PSNR in ${wins} of 21 cases.` + (against.value === 'free' ? ' The exception is Harvard at 8× (−0.06 dB).' : ' ARAD is the training dataset; the other six are unseen.');
  inspectAblation(abIndex);
}
against.onchange = buildAblation;
$('#abCsv').onclick = () => {
  const cols = ['bicubic','values','free','omni'];
  const csv = [['dataset','bands','factor',...cols.flatMap(k=>[k+'_PSNR_dB', k+'_SAM_deg']),'omni_minus_values_dB','omni_minus_free_dB','omni_minus_bicubic_dB']];
  abRows.forEach(c => csv.push([c.name,c.bands,c.scale,...cols.flatMap(k=>c[k].map(n2)),...['values','free','bicubic'].map(k=>n2(c.omni[0]-c[k][0]))]));
  downloadCsv(csv,'OmniHSR-table-12-ablation.csv');
};
buildAblation();
$("#pdf").onclick = () => saveLink(asset("paper", "paper.pdf", "application/pdf"), "OmniHSR-2609.39926v1.pdf");
$("#copybib").onclick = async () => {
  let bib = $("#bib").textContent, el = $("#copybib span");
  let ok = false;
  try {
    await navigator.clipboard.writeText(bib);
    ok = true;
  } catch {
    let txt = document.createElement("textarea");
    txt.value = bib;
    txt.style.position = "fixed";
    txt.style.top = "-1000px";
    document.body.append(txt);
    txt.select();
    try {
      ok = document.execCommand("copy");
    } catch {
    }
    txt.remove();
  }
  if (!ok) saveText(bib, "OmniHSR.bib", "text/plain");
  el.textContent = ok ? "Copied" : "Saved .bib";
  setTimeout(() => el.textContent = "Copy BibTeX", 1800);
};
showBand();
setScene("chikusei");
benchmark();
const resize = new ResizeObserver(() => {
  showBand();
  drawSpectrum();
  follow();
});
resize.observe($(".plotcol"));
resize.observe($(".correction"));
