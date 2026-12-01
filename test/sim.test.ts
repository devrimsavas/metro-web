import assert from 'node:assert';
import { type Station } from '../src/stations';
import { STATIONS, STATION_BY_ID } from '../src/stations';
import { type Line, LINES } from '../src/lines';
import {
  type Train, makeTrains, advance, tickDelays, trainPosition, nextStationId, etaSeconds, arrivalsAt,
} from '../src/sim';

let passed = 0;
function test(name: string, fn: () => void) {
  try { fn(); passed++; console.log('ok  -', name); }
  catch (e) { console.log('FAIL-', name); throw e; }
}

// --- deterministic fixture: A(0,0) B(100,0) C(300,0), speed 100 px/s ---
const fix = new Map<string, Station>([
  ['a', { id: 'a', name: 'A', x: 0, y: 0 }],
  ['b', { id: 'b', name: 'B', x: 100, y: 0 }],
  ['c', { id: 'c', name: 'C', x: 300, y: 0 }],
]);
const fixLine: Line = { id: 'x', name: 'X', color: '#fff', speed: 100, stationIds: ['a', 'b', 'c'] };
const fresh = (): Train => ({ lineId: 'x', name: 'X A', segIndex: 0, dir: 1, progress: 0, waitTimer: 0, delay: null });

test('advance moves progress along the segment', () => {
  const t = fresh();
  advance(t, fixLine, fix, 0.5); // 50 px of a 100 px segment
  assert.ok(Math.abs(t.progress - 0.5) < 1e-9);
});

test('arriving at an interior station sets dwell and keeps direction', () => {
  const t = fresh();
  advance(t, fixLine, fix, 1.0); // exactly A->B
  assert.strictEqual(t.segIndex, 1);
  assert.strictEqual(t.dir, 1);
  assert.ok(Math.abs(t.waitTimer - 2) < 1e-9);
});

test('reaching the end flips direction', () => {
  const t: Train = { lineId: 'x', name: 'X A', segIndex: 1, dir: 1, progress: 0, waitTimer: 0, delay: null };
  advance(t, fixLine, fix, 2.0); // B->C is 200 px = 2 s
  assert.strictEqual(t.segIndex, 2);
  assert.strictEqual(t.dir, -1);
  assert.ok(Math.abs(t.waitTimer - 2) < 1e-9);
});

test('trainPosition lerps between stations', () => {
  const t = fresh();
  advance(t, fixLine, fix, 0.5);
  const p = trainPosition(t, fixLine, fix);
  assert.ok(Math.abs(p.x - 50) < 1e-9 && Math.abs(p.y) < 1e-9);
});

test('nextStationId is the station ahead', () => {
  assert.strictEqual(nextStationId(fresh(), fixLine), 'b');
});

test('eta to the next station', () => {
  assert.ok(Math.abs(etaSeconds(fresh(), fixLine, fix, 'b')! - 1) < 1e-9);
});

test('eta accumulates dwell at intermediate stations', () => {
  // A->B (1s) + dwell at B (2s) + B->C (2s) = 5s
  assert.ok(Math.abs(etaSeconds(fresh(), fixLine, fix, 'c')! - 5) < 1e-9);
});

test('eta to the station it is dwelling at is zero', () => {
  assert.strictEqual(etaSeconds(fresh(), fixLine, fix, 'a'), 0);
});

test('eta is null for a station not on the line', () => {
  assert.strictEqual(etaSeconds(fresh(), fixLine, fix, 'zzz'), null);
});

// --- real network ---
const stations = STATION_BY_ID;
const lineById = new Map(LINES.map((l) => [l.id, l]));

test('two trains per line, starting at opposite ends', () => {
  const trains = makeTrains(LINES);
  assert.strictEqual(trains.length, LINES.length * 2);
  const red = trains.filter((t) => t.lineId === 'red');
  assert.strictEqual(red[0].segIndex, 0);
  assert.strictEqual(red[1].segIndex, lineById.get('red')!.stationIds.length - 1);
  assert.strictEqual(red[1].dir, -1);
});

test('arrivals at an interchange come from every line that serves it', () => {
  const trains = makeTrains(LINES);
  // Grand Market is on Red and Purple -> 2 trains each = 4 arrivals.
  const arr = arrivalsAt('grand-market', trains, lineById, stations);
  assert.strictEqual(arr.length, 4);
  for (let i = 1; i < arr.length; i++) assert.ok(arr[i].seconds >= arr[i - 1].seconds);
});

test('every station is served by at least one line', () => {
  const served = new Set<string>();
  for (const l of LINES) for (const id of l.stationIds) served.add(id);
  for (const st of STATIONS) assert.ok(served.has(st.id), `${st.name} is not on any line`);
});

test('a delayed train does not move', () => {
  const t = fresh();
  t.delay = { reason: 'Signal fault', remaining: 5 };
  advance(t, fixLine, fix, 1.0);
  assert.strictEqual(t.progress, 0);
  assert.strictEqual(t.segIndex, 0);
});

test('tickDelays starts a delay when the draw is below the hazard, and clears it after its time', () => {
  const t = fresh();
  // rnd sequence: 0 (<hazard -> start), then reason index, then duration fraction
  const seq = [0, 0, 0];
  let i = 0;
  const rnd = () => seq[Math.min(i++, seq.length - 1)];
  tickDelays([t], 1.0, rnd);
  assert.ok(t.delay && t.delay.reason.length > 0);
  const total = t.delay!.remaining;
  tickDelays([t], total + 0.01, () => 0.99); // high draw -> no new delay; counts down and clears
  assert.strictEqual(t.delay, null);
});

test('eta includes a remaining delay', () => {
  const t = fresh();
  const base = etaSeconds(t, fixLine, fix, 'b')!; // 1s with no delay
  t.delay = { reason: 'Snowfall', remaining: 4 };
  assert.ok(Math.abs(etaSeconds(t, fixLine, fix, 'b')! - (base + 4)) < 1e-9);
});

console.log(`\n${passed} tests passed`);
