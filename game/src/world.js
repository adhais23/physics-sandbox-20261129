// TumbleWorks world — preset structures, the bridge gap, and the goals.
// Everything here is built from the physics core: beams, balls, boxes,
// wheels, springs and ropes. The ground has a pit in the middle; bridging
// it is the game's first big challenge.

import {
  addBall, addBox, addConstraint, addParticle, addRope, addSpring,
  addWheel, clearWorld, mulberry32, pinParticle, PIT,
} from './physics.js';

export const GAP = PIT; // the pit: no ground between these x
export const TARGET = { x: 1150, y: 660, r: 42 }; // bullseye zone, right side

const WOOD = '#c98f4e';
const STEEL = '#7d8aa0';
const BALL_COLORS = ['#e4572e', '#2e86e4', '#f2c94c', '#37b24d', '#9c6bff'];

export function buildTower(world, x = 300, baseY = 700, floors = 5) {
  const boxes = [];
  for (let f = 0; f < floors; f++) {
    const y = baseY - 22 - f * 44;
    const color = f % 2 === 0 ? '#d98a4b' : '#b96f35';
    boxes.push(addBox(world, x, y, 64, 40, color));
  }
  // Mortar: short rods between floors so the tower leans and topples as
  // one piece instead of shedding loose boxes at the first touch.
  for (let f = 1; f < boxes.length; f++) {
    const lower = boxes[f - 1].pts, upper = boxes[f].pts;
    addConstraint(world, lower[0], upper[3], { color: '#8a5a28', width: 3, solid: false });
    addConstraint(world, lower[1], upper[2], { color: '#8a5a28', width: 3, solid: false });
  }
  addBall(world, x, baseY - 22 - floors * 44 - 18, 16, '#e4572e');
  return boxes;
}

export function buildBridge(world) {
  // A ready-made plank bridge across the pit, pinned at both ends.
  const pts = [];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const x = GAP.x0 - 10 + ((GAP.x1 - GAP.x0 + 20) / n) * i;
    const p = addParticle(world, x, 668, { mass: 1.5, color: WOOD, kind: 'joint' });
    pts.push(p);
  }
  pinParticle(world, pts[0]);
  pinParticle(world, pts[n]);
  for (let i = 0; i < n; i++) {
    addConstraint(world, pts[i], pts[i + 1], { color: WOOD, width: 8 });
  }
  // Cross-bracing: every joint also ties two steps ahead, so the bridge
  // holds its shape under a driving car instead of folding.
  for (let i = 0; i < n - 1; i++) {
    addConstraint(world, pts[i], pts[i + 2], { color: '#a87a3e', width: 3, solid: false });
  }
  return pts;
}

export function buildCar(world, x = 180, y = 640) {
  const group = `car${world.nextId++}`;
  const body = addBox(world, x, y, 110, 34, '#2e86e4', group);
  const w1 = addWheel(world, x - 38, y + 26, 17, '#22262e', group);
  const w2 = addWheel(world, x + 38, y + 26, 17, '#22262e', group);
  // Axles: each wheel hangs from the two corners on its own side, with
  // the rest length taken from the build position (a wrong rest length
  // injects energy and catapults the car on the first step).
  addConstraint(world, body.pts[3], w1.hub, { stiff: 1, color: STEEL, width: 4, solid: false });
  addConstraint(world, body.pts[0], w1.hub, { stiff: 1, color: STEEL, width: 4, solid: false });
  addConstraint(world, body.pts[2], w2.hub, { stiff: 1, color: STEEL, width: 4, solid: false });
  addConstraint(world, body.pts[1], w2.hub, { stiff: 1, color: STEEL, width: 4, solid: false });
  return { body, wheels: [w1, w2] };
}

export function buildDominoes(world, x0 = 820, y = 700, n = 9) {
  const boxes = [];
  for (let i = 0; i < n; i++) {
    boxes.push(addBox(world, x0 + i * 34, y - 32, 12, 64, i % 2 ? '#f2c94c' : '#e4572e'));
  }
  return boxes;
}

export function buildPendulum(world, x = 640, y = 120) {
  const anchor = addParticle(world, x, y, { pinned: true, r: 5, color: '#e4572e', kind: 'anchor' });
  pinParticle(world, anchor);
  const bob = addBall(world, x + 150, y + 170, 22, '#9c6bff');
  addRope(world, anchor, bob);
  return { anchor, bob };
}

// A launch platform: a flat beam held high over the pit's left edge. A car
// placed on it drives off the end and flies over the pit. Both ends are
// pinned so the platform never sags under the car.
export function buildPlatform(world) {
  const left = addParticle(world, 300, 500, { pinned: true, r: 5, color: '#e4572e', kind: 'anchor' });
  pinParticle(world, left);
  const right = addParticle(world, 520, 500, { pinned: true, r: 5, color: '#e4572e', kind: 'anchor' });
  pinParticle(world, right);
  const mid = addParticle(world, 410, 500, { mass: 2, color: WOOD, kind: 'joint' });
  addConstraint(world, left, mid, { color: WOOD, width: 9 });
  addConstraint(world, mid, right, { color: WOOD, width: 9 });
  return { left, mid, right };
}

export function buildCatapult(world, x = 180, y = 700) {
  const base = addParticle(world, x, y - 6, { pinned: true, r: 5, color: '#e4572e', kind: 'anchor' });
  pinParticle(world, base);
  const armEnd = addParticle(world, x + 130, y - 60, { mass: 1, color: WOOD, kind: 'joint' });
  addConstraint(world, base, armEnd, { color: WOOD, width: 9 });
  const springTop = addParticle(world, x + 120, y - 4, { pinned: true, r: 4, color: '#e4572e', kind: 'anchor' });
  pinParticle(world, springTop);
  addSpring(world, springTop, armEnd);
  const ball = addBall(world, x + 128, y - 84, 14, '#2e86e4');
  return { base, armEnd, ball };
}

export function buildWrecker(world, x = 980, y = 110) {
  const anchor = addParticle(world, x, y, { pinned: true, r: 5, color: '#e4572e', kind: 'anchor' });
  pinParticle(world, anchor);
  const ball = addBall(world, x, y + 260, 34, '#3a3f47');
  addRope(world, anchor, ball);
  return { anchor, ball };
}

export function scatterBalls(world, rng, n = 6, x0 = 120, x1 = 1120) {
  for (let i = 0; i < n; i++) {
    addBall(world, x0 + rng() * (x1 - x0), 120 + rng() * 260, 12 + rng() * 16, BALL_COLORS[i % BALL_COLORS.length]);
  }
}

export function defaultScene(world) {
  clearWorld(world);
  buildTower(world, 300, 700, 5);
  buildCar(world, 180, 640);
  buildDominoes(world, 830, 700, 8);
  addBall(world, 1050, 200, 18, '#37b24d');
  addBall(world, 1150, 140, 14, '#f2c94c');
}

// ---- goals: checked every frame, each worth points once ----

export function makeGoals() {
  return [
    { id: 'bridge', label: 'Bridge the pit', done: false, points: 300 },
    { id: 'tower', label: 'Tower ten: 10 boxes high', done: false, points: 300 },
    { id: 'target', label: 'Bullseye: ball in the ring', done: false, points: 200 },
    { id: 'demolish', label: 'Demolition: flatten the tower', done: false, points: 200 },
    { id: 'flyer', label: 'Air time: part above the roof', done: false, points: 150 },
  ];
}

function bridgeSpans(world) {
  // A chain of live rods whose ends rest on opposite banks of the pit.
  const live = world.constraints.filter((c) => c.type === 'rod' && !c.broken);
  const parent = new Map();
  const find = (p) => {
    let r = p;
    while (parent.get(r) && parent.get(r) !== r) r = parent.get(r);
    return r;
  };
  const union = (a, b) => { parent.set(find(a), find(b)); };
  for (const p of world.particles) parent.set(p, p);
  for (const c of live) union(c.a, c.b);
  const groups = new Map();
  for (const p of world.particles) {
    const r = find(p);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(p);
  }
  for (const pts of groups.values()) {
    const left = pts.some((p) => p.x <= GAP.x0 + 4 && p.y > 640);
    const right = pts.some((p) => p.x >= GAP.x1 - 4 && p.y > 640);
    if (left && right) return true;
  }
  return false;
}

export function checkGoals(world, goals, state) {
  let gained = 0;
  const byId = (id) => goals.find((g) => g.id === id);
  if (!byId('bridge').done && bridgeSpans(world)) {
    byId('bridge').done = true; gained += 300; state.events.push('Bridge complete! +300');
  }
  if (!byId('tower').done) {
    // Two boxes stacked with their centres above ~8 floors count as a ten-high tower.
    const high = world.boxes.filter((b) => {
      const cy = (b.pts[0].y + b.pts[2].y) / 2;
      return cy < 340;
    }).length;
    if (high >= 2) { byId('tower').done = true; gained += 300; state.events.push('Tower ten! +300'); }
  }
  if (!byId('target').done) {
    const hit = world.circles.some((p) => Math.hypot(p.x - TARGET.x, p.y - TARGET.y) < TARGET.r);
    if (hit) { byId('target').done = true; gained += 200; state.events.push('Bullseye! +200'); }
  }
  if (!byId('demolish').done && state.towerBuilt) {
    const flat = world.boxes.every((b) => b.pts.every((p) => p.y > 620));
    if (world.boxes.length >= 4 && flat) { byId('demolish').done = true; gained += 200; state.events.push('Demolition! +200'); }
  }
  if (!byId('flyer').done) {
    if (world.particles.some((p) => p.y < 60 && !p.pinned)) {
      byId('flyer').done = true; gained += 150; state.events.push('Air time! +150');
    }
  }
  return gained;
}

export { mulberry32 };
