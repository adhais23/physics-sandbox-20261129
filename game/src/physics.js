// TumbleWorks physics core — a small 2D verlet engine written for this game.
// Particles carry position + previous position; constraints hold them together.
// Circles are single fat particles, boxes are four particles tied by rods.
// No library, no network: plain numbers, fixed timestep, deterministic seeds.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PIT = { x0: 560, x1: 720 }; // the gap in the ground: no floor here

// Ground height at x: the pit has no ground, so things fall through it.
export function groundAt(x) {
  return x > PIT.x0 && x < PIT.x1 ? Infinity : 700;
}

export function createWorld(opts = {}) {
  return {
    width: opts.width ?? 1280,
    height: opts.height ?? 800,
    groundY: opts.groundY ?? 700,
    gravity: opts.gravity ?? 980,
    wind: 0,
    windTarget: 0,
    particles: [],
    constraints: [],
    circles: [],
    boxes: [],
    springs: [],
    ropes: [],
    anchors: [],
    time: 0,
    stepCount: 0,
    nextId: 1,
    impacts: [],
  };
}

export function addParticle(world, x, y, opts = {}) {
  const p = {
    id: world.nextId++,
    x, y, ox: x, oy: y,
    invMass: opts.pinned ? 0 : 1 / (opts.mass ?? 1),
    r: opts.r ?? 3,
    pinned: !!opts.pinned,
    color: opts.color ?? '#e8e6df',
    kind: opts.kind ?? 'joint',
  };
  world.particles.push(p);
  return p;
}

export function addConstraint(world, a, b, opts = {}) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const c = {
    a, b,
    rest: opts.rest ?? Math.hypot(dx, dy),
    stiff: opts.stiff ?? 1,
    type: opts.type ?? 'rod',
    color: opts.color ?? '#c98f4e',
    width: opts.width ?? 7,
    solid: opts.solid !== false,
    broken: false,
  };
  world.constraints.push(c);
  return c;
}

// A ball: one fat particle that collides as a circle.
export function addBall(world, x, y, r, color, group) {
  const p = addParticle(world, x, y, { r, mass: r * r * 0.004, color, kind: 'ball' });
  if (group) p.group = group;
  world.circles.push(p);
  return p;
}

// A box: four corner particles, edge rods plus two diagonals so it holds shape.
export function addBox(world, cx, cy, w, h, color, group) {
  const hw = w / 2, hh = h / 2;
  const pts = [
    addParticle(world, cx - hw, cy - hh, { mass: 2, color, kind: 'box' }),
    addParticle(world, cx + hw, cy - hh, { mass: 2, color, kind: 'box' }),
    addParticle(world, cx + hw, cy + hh, { mass: 2, color, kind: 'box' }),
    addParticle(world, cx - hw, cy + hh, { mass: 2, color, kind: 'box' }),
  ];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  for (const [i, j] of edges) {
    const c = addConstraint(world, pts[i], pts[j], { color, width: 5, stiff: 1 });
    if (group) c.group = group;
  }
  if (group) for (const p of pts) p.group = group;
  const box = { pts, w, h, color, id: world.nextId++ };
  world.boxes.push(box);
  return box;
}

// A wheel: a ball with a hub particle so axles can attach to it.
export function addWheel(world, x, y, r, color, group) {
  const tire = addBall(world, x, y, r, color, group);
  const hub = addParticle(world, x, y, { r: 4, mass: 0.5, color: '#2b2f36', kind: 'hub' });
  if (group) hub.group = group;
  const c = addConstraint(world, tire, hub, { rest: 0, stiff: 1, color: '#2b2f36', width: 3, solid: false });
  if (group) c.group = group;
  return { tire, hub };
}

export function addSpring(world, a, b, color = '#f2c94c') {
  const s = addConstraint(world, a, b, { type: 'spring', stiff: 0.12, color, width: 3 });
  world.springs.push(s);
  return s;
}

export function addRope(world, a, b, color = '#d8cfc0') {
  const r = addConstraint(world, a, b, { type: 'rope', stiff: 1, color, width: 2, solid: false });
  world.ropes.push(r);
  return r;
}

export function pinParticle(world, p) {
  p.pinned = true;
  p.invMass = 0;
  world.anchors.push(p);
  return p;
}

function integrate(world, dt) {
  const g = world.gravity;
  const wind = world.wind;
  for (const p of world.particles) {
    if (p.pinned) { p.ox = p.x; p.oy = p.y; continue; }
    const vx = (p.x - p.ox) * 0.995;
    const vy = (p.y - p.oy) * 0.995;
    p.ox = p.x; p.oy = p.y;
    p.x += vx + wind * dt * dt * 60;
    p.y += vy + g * dt * dt;
  }
}

function solveConstraints(world) {
  for (const c of world.constraints) {
    if (c.broken) continue;
    const a = c.a, b = c.b;
    let dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    if (c.type === 'rope') {
      if (dist <= c.rest) continue;
    }
    let diff = (dist - c.rest) / dist;
    if (c.type === 'spring') diff *= c.stiff;
    const w = a.invMass + b.invMass;
    if (w === 0) continue;
    const offx = dx * diff, offy = dy * diff;
    a.x += offx * (a.invMass / w);
    a.y += offy * (a.invMass / w);
    b.x -= offx * (b.invMass / w);
    b.y -= offy * (b.invMass / w);
  }
}

function collideParticles(world) {
  const ps = world.particles;
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      if (a.invMass === 0 && b.invMass === 0) continue;
      const min = a.r + b.r;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / d;
      const w = a.invMass + b.invMass;
      const ax = dx * push * (a.invMass / w);
      const ay = dy * push * (a.invMass / w);
      a.x -= ax; a.y -= ay;
      b.x += dx * push * (b.invMass / w);
      b.y += dy * push * (b.invMass / w);
      const speed = Math.abs((b.x - b.ox) - (a.x - a.ox)) + Math.abs((b.y - b.oy) - (a.y - a.oy));
      if (speed > 6) world.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, s: speed });
    }
  }
}

// Balls bounce off beams (rod constraints treated as solid segments).
// A body's own rods never push its own circles: a car's wheels sit under
// its chassis and would otherwise be shoved out of the body every step.
function collideCirclesWithBeams(world) {
  for (const p of world.circles) {
    for (const c of world.constraints) {
      if (!c.solid || c.broken || c.type !== 'rod') continue;
      if (c.group && p.group && c.group === p.group) continue;
      if (c.a === p || c.b === p) continue;
      const ax = c.a.x, ay = c.a.y, bx = c.b.x, by = c.b.y;
      const abx = bx - ax, aby = by - ay;
      const len2 = abx * abx + aby * aby;
      if (len2 === 0) continue;
      let t = ((p.x - ax) * abx + (p.y - ay) * aby) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + abx * t, cy = ay + aby * t;
      const dx = p.x - cx, dy = p.y - cy;
      const d = Math.hypot(dx, dy);
      if (d >= p.r + c.width / 2 || d === 0) continue;
      const push = (p.r + c.width / 2 - d) / d;
      p.x += dx * push; p.y += dy * push;
    }
  }
}

function collideBounds(world) {
  const { width } = world;
  for (const p of world.particles) {
    if (p.pinned) continue;
    const g = groundAt(p.x);
    if (p.y + p.r > g) {
      p.y = g - p.r;
      p.ox = p.x - (p.x - p.ox) * 0.97; // ground friction: keep 97% of the slide
    }
    if (p.x - p.r < 0) { p.x = p.r; }
    if (p.x + p.r > width) { p.x = width - p.r; }
    if (p.y - p.r < 0) { p.y = p.r; p.oy = p.y; }
  }
}

export function stepWorld(world, dt) {
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    integrate(world, h);
    for (let i = 0; i < 3; i++) solveConstraints(world);
    collideParticles(world);
    collideCirclesWithBeams(world);
    collideBounds(world);
  }
  world.wind += (world.windTarget - world.wind) * 0.08;
  world.time += dt;
  world.stepCount++;
  // Anything that fell through the pit is gone for good.
  for (const p of [...world.particles]) {
    if (p.y > world.height + 60) removeParticle(world, p);
  }
  if (world.impacts.length > 40) world.impacts.length = 40;
}

export function explode(world, x, y, radius, power) {
  for (const p of world.particles) {
    if (p.pinned) continue;
    const dx = p.x - x, dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius || d === 0) continue;
    const f = (1 - d / radius) * power;
    p.x += (dx / d) * f;
    p.y += (dy / d) * f - f * 0.4;
  }
  // Long rods near the blast snap: structures really fall apart.
  for (const c of world.constraints) {
    if (c.type !== 'rod') continue;
    const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.6) c.broken = true;
  }
}

export function removeParticle(world, p) {
  world.particles = world.particles.filter((q) => q !== p);
  world.constraints = world.constraints.filter((c) => c.a !== p && c.b !== p);
  world.circles = world.circles.filter((q) => q !== p);
  world.anchors = world.anchors.filter((q) => q !== p);
  for (const box of world.boxes) box.pts = box.pts.filter((q) => q !== p);
  world.boxes = world.boxes.filter((b) => b.pts.length === 4);
}

export function clearWorld(world) {
  world.particles.length = 0;
  world.constraints.length = 0;
  world.circles.length = 0;
  world.boxes.length = 0;
  world.springs.length = 0;
  world.ropes.length = 0;
  world.anchors.length = 0;
  world.impacts.length = 0;
  world.wind = 0;
  world.windTarget = 0;
}

export function countParts(world) {
  return world.circles.length + world.boxes.length + world.constraints.filter((c) => !c.broken).length;
}
