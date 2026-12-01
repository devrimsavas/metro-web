// A procedurally generated, FICTIONAL city backdrop that looks map-like:
// land, a river, parks, and a jittered street grid with a few major avenues.
// It is purely decorative — drawn once to an offscreen canvas and blitted under
// the metro. Seeded, so it stays the same between redraws.

function mulberry32(seed: number): () => number {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COLOR = {
  land: '#0e131b',
  block: '#141b26',
  roadMinor: '#212b39',
  roadMajor: '#2d3a4b',
  park: '#13251b',
  water: '#102a3c',
};

export function makeCityMap(w: number, h: number, seed = 7): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  const rnd = mulberry32(seed);

  // land
  ctx.fillStyle = COLOR.land;
  ctx.fillRect(0, 0, w, h);

  // street grid (jittered), with building-block fills between streets
  const spacing = 66;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let x = -spacing; x < w + spacing; x += spacing) xs.push(x + (rnd() - 0.5) * 22);
  for (let y = -spacing; y < h + spacing; y += spacing) ys.push(y + (rnd() - 0.5) * 22);

  // blocks
  ctx.fillStyle = COLOR.block;
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < ys.length - 1; j++) {
      if (rnd() < 0.55) {
        const pad = 4 + rnd() * 4;
        ctx.fillRect(xs[i] + pad, ys[j] + pad, xs[i + 1] - xs[i] - pad * 2, ys[j + 1] - ys[j] - pad * 2);
      }
    }
  }

  // minor streets
  ctx.strokeStyle = COLOR.roadMinor;
  ctx.lineWidth = 1;
  for (const x of xs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (const y of ys) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

  // a few major avenues (thicker)
  ctx.strokeStyle = COLOR.roadMajor;
  ctx.lineWidth = 3;
  for (let k = 0; k < 3; k++) {
    const x = xs[Math.floor(rnd() * xs.length)];
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    const y = ys[Math.floor(rnd() * ys.length)];
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  // one diagonal boulevard
  ctx.beginPath(); ctx.moveTo(rnd() * w * 0.3, 0); ctx.lineTo(w * (0.6 + rnd() * 0.3), h); ctx.stroke();

  // parks
  ctx.fillStyle = COLOR.park;
  for (let k = 0; k < 4; k++) {
    const px = rnd() * w, py = rnd() * h, pw = 50 + rnd() * 90, ph = 40 + rnd() * 70;
    roundRect(ctx, px, py, pw, ph, 12);
    ctx.fill();
  }

  // a meandering river crossing the map, plus a small lake
  ctx.strokeStyle = COLOR.water;
  ctx.lineWidth = 16 + rnd() * 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let ry = h * (0.2 + rnd() * 0.5);
  ctx.moveTo(-20, ry);
  for (let x = 0; x <= w + 20; x += w / 7) {
    ry += (rnd() - 0.5) * h * 0.28;
    ry = Math.max(h * 0.08, Math.min(h * 0.92, ry));
    ctx.lineTo(x, ry);
  }
  ctx.stroke();

  ctx.fillStyle = COLOR.water;
  const lx = w * (0.2 + rnd() * 0.6), ly = h * (0.2 + rnd() * 0.6);
  ctx.beginPath();
  ctx.ellipse(lx, ly, 40 + rnd() * 40, 28 + rnd() * 30, rnd() * Math.PI, 0, Math.PI * 2);
  ctx.fill();

  return cv;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
