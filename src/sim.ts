// Pure simulation core: train movement along a line and arrival-time estimates.
// No DOM, no rendering — this is the part the tests exercise.

import { type Station } from './stations.js';
import { type Line, WAIT_SECONDS } from './lines.js';

export interface Delay {
  reason: string;
  remaining: number; // seconds left before the train resumes
}

export interface Train {
  lineId: string;
  name: string;     // e.g. "Red Line A"
  segIndex: number; // station index the train is at / leaving
  dir: 1 | -1;      // travel direction along the station list
  progress: number; // 0..1 along the segment segIndex -> segIndex+dir
  waitTimer: number; // seconds left dwelling at the current station (0 = moving)
  delay: Delay | null; // non-null while the train is held up
}

// Possible causes shown when a train is delayed.
export const DELAY_REASONS = [
  'Signal fault',
  'Snowfall',
  'Train crossing ahead',
  'Track maintenance',
  'Congestion',
];

// Delay tuning (seconds, in the train movement timebase).
const DELAY_MEAN_INTERVAL = 55; // average gap between delays per train
const DELAY_MIN = 5;
const DELAY_MAX = 13;

function pos(stations: Map<string, Station>, id: string): Station {
  const st = stations.get(id);
  if (!st) throw new Error(`unknown station ${id}`);
  return st;
}

function dist(a: Station, b: Station): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Two trains per line, starting at opposite ends in opposite directions.
export function makeTrains(lines: Line[]): Train[] {
  const trains: Train[] = [];
  for (const line of lines) {
    const last = line.stationIds.length - 1;
    trains.push({ lineId: line.id, name: `${line.name} A`, segIndex: 0, dir: 1, progress: 0, waitTimer: 0, delay: null });
    trains.push({ lineId: line.id, name: `${line.name} B`, segIndex: last, dir: -1, progress: 0, waitTimer: 0, delay: null });
  }
  return trains;
}

// Advance a train by dt seconds (mutates it). Frame-rate independent: it consumes
// dt across dwell time and one or more segments as needed.
// Randomly start and clear delays. rnd() returns [0,1); inject it so tests are
// deterministic. Call this once per frame before advance().
export function tickDelays(trains: Train[], dt: number, rnd: () => number): void {
  for (const t of trains) {
    if (t.delay) {
      t.delay.remaining -= dt;
      if (t.delay.remaining <= 0) t.delay = null;
    } else if (rnd() < dt / DELAY_MEAN_INTERVAL) {
      const reason = DELAY_REASONS[Math.floor(rnd() * DELAY_REASONS.length)];
      t.delay = { reason, remaining: DELAY_MIN + rnd() * (DELAY_MAX - DELAY_MIN) };
    }
  }
}

export function advance(t: Train, line: Line, stations: Map<string, Station>, dt: number): void {
  if (t.delay) return; // held in place while delayed
  const n = line.stationIds.length;
  let remaining = dt;
  let guard = 0;
  while (remaining > 1e-9 && guard++ < 1000) {
    if (t.waitTimer > 0) {
      const d = Math.min(remaining, t.waitTimer);
      t.waitTimer -= d;
      remaining -= d;
      continue;
    }
    const next = t.segIndex + t.dir;
    const from = pos(stations, line.stationIds[t.segIndex]);
    const to = pos(stations, line.stationIds[next]);
    const segLen = dist(from, to);
    const timeToEnd = ((1 - t.progress) * segLen) / line.speed;
    if (remaining < timeToEnd) {
      t.progress += (remaining * line.speed) / segLen;
      remaining = 0;
    } else {
      remaining -= timeToEnd;
      t.segIndex = next;
      t.progress = 0;
      t.waitTimer = WAIT_SECONDS;
      if (t.segIndex === n - 1) t.dir = -1;
      else if (t.segIndex === 0) t.dir = 1;
    }
  }
}

// Current world position of the train (for drawing).
export function trainPosition(t: Train, line: Line, stations: Map<string, Station>): { x: number; y: number; angle: number } {
  const from = pos(stations, line.stationIds[t.segIndex]);
  const next = t.segIndex + t.dir;
  const to = pos(stations, line.stationIds[next] ?? line.stationIds[t.segIndex]);
  const x = from.x + (to.x - from.x) * t.progress;
  const y = from.y + (to.y - from.y) * t.progress;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return { x, y, angle };
}

// The station this train is currently heading toward.
export function nextStationId(t: Train, line: Line): string {
  return line.stationIds[t.segIndex + t.dir] ?? line.stationIds[t.segIndex];
}

// Seconds until this train next arrives at `targetId`, accounting for the rest of
// the current segment, dwell time at intermediate stations, and direction flips at
// the ends. Returns null if the station is not on the train's line.
export function etaSeconds(t: Train, line: Line, stations: Map<string, Station>, targetId: string): number | null {
  if (!line.stationIds.includes(targetId)) return null;

  const n = line.stationIds.length;
  let segIndex = t.segIndex;
  let dir = t.dir;
  let progress = t.progress;
  let waitTimer = t.waitTimer;
  let time = t.delay ? t.delay.remaining : 0; // held time counts toward the ETA

  // Already dwelling at the target: it is arriving now (unless currently delayed).
  if (line.stationIds[segIndex] === targetId && progress === 0) return time;

  let guard = 0;
  while (guard++ < 4 * n + 4) {
    if (waitTimer > 0) { time += waitTimer; waitTimer = 0; }
    const next = segIndex + dir;
    const from = pos(stations, line.stationIds[segIndex]);
    const to = pos(stations, line.stationIds[next]);
    time += ((1 - progress) * dist(from, to)) / line.speed;
    segIndex = next;
    progress = 0;
    if (line.stationIds[segIndex] === targetId) return time;
    if (segIndex === n - 1) dir = -1;
    else if (segIndex === 0) dir = 1;
    waitTimer = WAIT_SECONDS;
  }
  return null;
}

export interface Arrival { train: Train; line: Line; seconds: number; }

// All upcoming arrivals at a station, soonest first, one entry per train that serves it.
export function arrivalsAt(
  stationId: string,
  trains: Train[],
  lineById: Map<string, Line>,
  stations: Map<string, Station>,
): Arrival[] {
  const out: Arrival[] = [];
  for (const t of trains) {
    const line = lineById.get(t.lineId)!;
    const eta = etaSeconds(t, line, stations, stationId);
    if (eta !== null) out.push({ train: t, line, seconds: eta });
  }
  return out.sort((a, b) => a.seconds - b.seconds);
}
