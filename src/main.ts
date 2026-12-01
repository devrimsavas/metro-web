import { STATIONS, STATION_BY_ID, type Station } from './stations.js';
import { LINES, type Line } from './lines.js';
import {
  type Train, makeTrains, advance, tickDelays, trainPosition, nextStationId, arrivalsAt,
} from './sim.js';
import { Clock } from './clock.js';
import { makeCityMap } from './citymap.js';

const stations = STATION_BY_ID;
const lineById = new Map(LINES.map((l) => [l.id, l]));
const trains = makeTrains(LINES);
const clock = new Clock();
let selectedStationId: string | null = null;

const canvas = document.getElementById('map') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

// --- world -> screen fit (worked out in CSS pixels) --------------------------

let scale = 1, offX = 0, offY = 0, cssW = 0;
const TOP = 14; // top padding inside the map frame
const sx = (x: number) => x * scale + offX;
const sy = (y: number) => y * scale + offY;

function fit(w: number, h: number): void {
  const minX = Math.min(...STATIONS.map((s) => s.x)), maxX = Math.max(...STATIONS.map((s) => s.x));
  const minY = Math.min(...STATIONS.map((s) => s.y)), maxY = Math.max(...STATIONS.map((s) => s.y));
  const padX = 60, padTop = TOP + 20, padBot = 30;
  scale = Math.min((w - padX * 2) / (maxX - minX), (h - padTop - padBot) / (maxY - minY));
  // centre the map block in the available area (the map is much wider than tall,
  // so uniform scaling leaves vertical margin — split it evenly, don't jam to the top)
  const availH = h - padTop - padBot;
  offX = padX - minX * scale + (w - padX * 2 - (maxX - minX) * scale) / 2;
  offY = padTop - minY * scale + (availH - (maxY - minY) * scale) / 2;
}

let cityMap: HTMLCanvasElement | null = null;

function resize(): void {
  const r = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = r.width * dpr;
  canvas.height = r.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cssW = r.width;
  fit(r.width, r.height);
  cityMap = makeCityMap(Math.ceil(r.width), Math.ceil(r.height)); // fictional map backdrop
}

// --- drawing -----------------------------------------------------------------

function drawRails(line: Line): void {
  const ids = line.stationIds;
  ctx.strokeStyle = line.color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < ids.length - 1; i++) {
    const a = stations.get(ids[i])!, b = stations.get(ids[i + 1])!;
    const dx = sx(b.x) - sx(a.x), dy = sy(b.y) - sy(a.y);
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 3, ny = (dx / len) * 3; // perpendicular offset -> double rail
    ctx.beginPath();
    ctx.moveTo(sx(a.x) + nx, sy(a.y) + ny); ctx.lineTo(sx(b.x) + nx, sy(b.y) + ny);
    ctx.moveTo(sx(a.x) - nx, sy(a.y) - ny); ctx.lineTo(sx(b.x) - nx, sy(b.y) - ny);
    ctx.stroke();
  }
}

function drawStations(): void {
  for (const st of STATIONS) {
    const sel = st.id === selectedStationId;
    ctx.beginPath();
    ctx.arc(sx(st.x), sy(st.y), sel ? 7 : 4, 0, Math.PI * 2);
    ctx.fillStyle = sel ? '#ffd24c' : '#cdd6e0';
    ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffd24c'; ctx.lineWidth = 2; ctx.beginPath();
      ctx.arc(sx(st.x), sy(st.y), 12, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = sel ? '#ffd24c' : '#9fb0c2';
    ctx.font = `${sel ? 'bold ' : ''}11px ui-monospace, monospace`;
    const rightEdge = sx(st.x) > cssW - 150;
    ctx.textAlign = rightEdge ? 'right' : 'left';
    ctx.fillText(st.name, sx(st.x) + (rightEdge ? -8 : 8), sy(st.y) - 7);
  }
}

function drawTrain(t: Train): void {
  const line = lineById.get(t.lineId)!;
  const { x, y, angle } = trainPosition(t, line, stations);
  ctx.save();
  ctx.translate(sx(x), sy(y));
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(19, 0); ctx.lineTo(-11, -11); ctx.lineTo(-11, 11); ctx.closePath();
  ctx.fillStyle = line.color;
  ctx.fill();
  ctx.strokeStyle = '#06080c'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
  if (t.delay) { // amber warning ring on delayed trains
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), 12, 0, Math.PI * 2);
    ctx.strokeStyle = '#e0a84c';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function statusLine(t: Train): string {
  const line = lineById.get(t.lineId)!;
  const here = stations.get(line.stationIds[t.segIndex])!.name;
  const to = stations.get(nextStationId(t, line))!.name;
  const dir = t.dir === 1 ? '→ Forward' : '← Backward';
  const state = t.waitTimer > 0 ? `at ${here}` : `${here} → ${to}`;
  return `${t.name} | ${state} | ${dir}`;
}

function drawFrame(w: number, h: number): void {
  // red frame echoing the original (the train status list lives in the side panel)
  ctx.strokeStyle = '#e0564e';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 6, w - 8, h - 12);
}

function draw(): void {
  const r = canvas.getBoundingClientRect();
  ctx.clearRect(0, 0, r.width, r.height);
  if (cityMap) ctx.drawImage(cityMap, 0, 0, r.width, r.height);
  for (const line of LINES) drawRails(line);
  drawStations();
  for (const t of trains) drawTrain(t);
  drawFrame(r.width, r.height);
}

// --- interaction -------------------------------------------------------------

function hit(px: number, py: number): Station | null {
  let best: Station | null = null, bestD = 16;
  for (const st of STATIONS) {
    const d = Math.hypot(px - sx(st.x), py - sy(st.y));
    if (d < bestD) { bestD = d; best = st; }
  }
  return best;
}

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const st = hit(e.clientX - r.left, e.clientY - r.top);
  selectedStationId = st ? (st.id === selectedStationId ? null : st.id) : null;
  updatePanel();
});

// --- panel -------------------------------------------------------------------

const $ = (id: string) => document.getElementById(id)!;
const fmtEta = (s: number) => (s < 0.5 ? 'arriving' : `${Math.round(s)} min`);
const swatch = (c: string) => `<span class="swatch" style="background:${c}"></span>`;

function updateClock(): void {
  $('time').textContent = clock.time;
  $('date').textContent = clock.date;
  $('season').textContent = clock.season;
}

function updatePanel(): void {
  // line legend with each train's next stop + eta
  let html = '';
  for (const line of LINES) {
    const its = trains.filter((t) => t.lineId === line.id);
    const rows = its.map((t) => {
      const to = stations.get(nextStationId(t, line))!.name;
      const eta = arrivalsAt(stations.get(nextStationId(t, line))!.id, [t], lineById, stations)[0];
      const label = t.waitTimer > 0 ? 'boarding' : fmtEta(eta ? eta.seconds : 0);
      return `<div><b>${t.name.slice(-1)}</b> → ${to} · ${label}</div>`;
    }).join('');
    html += `<div class="line"><div class="head">${swatch(line.color)}${line.name}</div>
      <div class="trains">${rows}</div></div>`;
  }
  $('legend').innerHTML = html;

  // per-train status list, with a delay note under any held train
  $('trainsStatus').innerHTML = trains.map((t) => {
    let h = `<div style="color:${lineById.get(t.lineId)!.color}">${statusLine(t)}</div>`;
    if (t.delay) h += `<div class="delay">⚠ Delayed — ${t.delay.reason}</div>`;
    return h;
  }).join('');

  // arrivals board for the selected station
  if (!selectedStationId) {
    $('arrHead').textContent = 'Arrivals';
    $('arrHint').style.display = '';
    $('arrivals').innerHTML = '';
    return;
  }
  const st = stations.get(selectedStationId)!;
  $('arrHead').textContent = `Arrivals · ${st.name}`;
  $('arrHint').style.display = 'none';
  const arr = arrivalsAt(st.id, trains, lineById, stations);
  $('arrivals').innerHTML = arr.length
    ? arr.map((a) => `<div class="row">${swatch(a.line.color)}
        <span class="name">${a.line.name} ${a.train.name.slice(-1)}</span>
        <span class="eta">${fmtEta(a.seconds)}</span></div>`).join('')
    : '<p class="hint">No line serves this station.</p>';
}

// --- loop --------------------------------------------------------------------

let last = performance.now();
let acc = 0;
function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  tickDelays(trains, dt, Math.random);
  for (const t of trains) advance(t, lineById.get(t.lineId)!, stations, dt);
  clock.update(dt);
  draw();
  acc += dt;
  if (acc >= 0.25) { acc = 0; updateClock(); updatePanel(); }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
updateClock();
updatePanel();
requestAnimationFrame(frame);
