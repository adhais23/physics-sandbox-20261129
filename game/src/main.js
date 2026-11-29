// TumbleWorks main — game loop, toolbar, goals panel, presets and the
// screenshot scenes (?shot=cover|bridge|vehicle|chaos&seed=N). The loop runs
// physics on a fixed 1/60 step so a seeded scene plays back the same way
// every time, which is what the screenshots are taken from.

import { createWorld, stepWorld, explode, countParts, clearWorld } from './physics.js';
import { drawWorld } from './render.js';
import { TOOLS, createInput } from './tools.js';
import { createAudio } from './audio.js';
import {
  buildBridge, buildCar, buildCatapult, buildDominoes, buildPendulum, buildPlatform,
  buildTower, buildWrecker, checkGoals, defaultScene, makeGoals, scatterBalls,
} from './world.js';

const W = 1280, H = 800;

const state = {
  paused: false,
  score: 0,
  partsPlaced: 0,
  events: [],
  towerBuilt: false,
  driving: false,
  shot: null,
  shotT: 0,
  cars: [],
};

const world = createWorld({ width: W, height: H, groundY: 700 });
const goals = makeGoals();
const audio = createAudio();
const view = { preview: null, grabLine: null, explosions: [] };
const inputApi = createInput(world, state, view, audio);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7);
const shot = params.get('shot');
state.shot = shot;

function buildShotScene(name) {
  clearWorld(world);
  state.cars = [];
  state.towerBuilt = false;
  if (name === 'cover') {
    // Tower mid-collapse: a tall tower, a wrecker ball swinging in from
    // the right, a car driving at it from the left, balls in the air.
    // The camera freezes just as the ball reaches the tower.
    buildTower(world, 420, 700, 7);
    state.towerBuilt = true;
    const w = buildWrecker(world, 700, 110);
    w.ball.x = 880; w.ball.y = 260;
    state.cars.push(buildCar(world, 100, 640));
    state.driving = true;
    scatterBalls(world, (() => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(), 5, 760, 1180);
    buildDominoes(world, 900, 700, 6);
  } else if (name === 'bridge') {
    // The player-built bridge across the pit, a car crossing it, a ball
    // rolling after it. Toolbar and goals visible, structure in motion.
    buildBridge(world);
    state.cars.push(buildCar(world, 430, 620));
    state.driving = true;
    buildTower(world, 240, 700, 4);
    buildDominoes(world, 900, 700, 7);
  } else if (name === 'vehicle') {
    // A car driving off a high platform over the pit, catapult arm firing,
    // pendulum swinging, dominoes waiting on the far bank.
    buildCatapult(world, 200, 700);
    buildPlatform(world);
    state.cars.push(buildCar(world, 420, 460));
    state.driving = true;
    buildPendulum(world, 760, 110);
    buildDominoes(world, 1060, 700, 5);
    scatterBalls(world, (() => { let s = seed + 3; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(), 2, 100, 500);
  } else if (name === 'chaos') {
    // Everything at once: tower, wrecker, dominoes, pendulum, balls.
    buildTower(world, 300, 700, 6);
    state.towerBuilt = true;
    const w = buildWrecker(world, 620, 100);
    w.ball.x = 500; w.ball.y = 300;
    buildDominoes(world, 820, 700, 9);
    buildPendulum(world, 1080, 110);
    scatterBalls(world, (() => { let s = seed + 9; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(), 7);
    state.cars.push(buildCar(world, 140, 640));
    state.driving = true;
  } else {
    defaultScene(world);
    state.cars.push(buildCar(world, 180, 640));
  }
}

if (shot) buildShotScene(shot);
else {
  defaultScene(world);
  state.cars.push(buildCar(world, 180, 640));
  state.towerBuilt = true;
}

// ---- DOM: toolbar, goals, buttons ----

const toolbar = document.getElementById('toolbar');
for (const tool of TOOLS) {
  const btn = document.createElement('button');
  btn.className = 'tool';
  btn.dataset.tool = tool.id;
  btn.title = `${tool.label} — ${tool.hint}`;
  btn.innerHTML = `<span class="key">${tool.key}</span><span class="tlabel">${tool.label}</span>`;
  btn.addEventListener('click', () => {
    inputApi.setTool(tool.id);
    refreshToolbar();
    audio.unlock();
  });
  toolbar.appendChild(btn);
}

const goalsList = document.getElementById('goals');
function refreshGoals() {
  goalsList.innerHTML = '';
  for (const g of goals) {
    const li = document.createElement('li');
    li.className = g.done ? 'done' : '';
    li.textContent = `${g.done ? '✓ ' : '○ '}${g.label} — ${g.points} pts`;
    goalsList.appendChild(li);
  }
}
refreshGoals();

function refreshToolbar() {
  for (const btn of toolbar.querySelectorAll('.tool')) {
    btn.classList.toggle('active', btn.dataset.tool === inputApi.input.tool);
  }
  document.getElementById('hint').textContent =
    TOOLS.find((t) => t.id === inputApi.input.tool)?.hint ?? '';
}
refreshToolbar();
inputApi.setTool('beam');
refreshToolbar();

const scoreEl = document.getElementById('score');
const partsEl = document.getElementById('parts');
const eventEl = document.getElementById('events');

function setButton(id, fn) {
  document.getElementById(id)?.addEventListener('click', () => { audio.unlock(); fn(); });
}

setButton('pause', () => { state.paused = !state.paused; });
setButton('gravity', () => { world.gravity *= -1; });
setButton('sound', () => { audio.toggleMute(); });
setButton('clear', () => { clearWorld(world); state.cars = []; state.towerBuilt = false; });
setButton('reset', () => {
  clearWorld(world); defaultScene(world);
  state.cars = [buildCar(world, 180, 640)]; state.towerBuilt = true;
});
setButton('drive', () => { state.driving = !state.driving; });
setButton('bomb', () => { explode(world, 640, 420, 320, 30); view.explosions.push({ x: 640, y: 420, r: 150, age: 0, life: 0.5 }); audio.boom(); });

const presets = document.getElementById('presets');
const PRESETS = [
  ['Tower', () => { buildTower(world, 300, 700, 5); state.towerBuilt = true; }],
  ['Bridge', () => buildBridge(world)],
  ['Car', () => state.cars.push(buildCar(world, 180, 640))],
  ['Dominoes', () => buildDominoes(world, 830, 700, 9)],
  ['Pendulum', () => buildPendulum(world, 640, 110)],
  ['Wrecker', () => buildWrecker(world, 900, 110)],
  ['Catapult', () => buildCatapult(world, 200, 700)],
];
for (const [label, fn] of PRESETS) {
  const btn = document.createElement('button');
  btn.className = 'preset';
  btn.textContent = label;
  btn.addEventListener('click', () => { audio.unlock(); fn(); });
  presets.appendChild(btn);
}

inputApi.attach(canvas);
canvas.addEventListener('pointerdown', () => audio.unlock(), { once: true });

// ---- loop ----

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
let shotReady = false;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!state.paused) {
    acc += dt;
    while (acc >= STEP) {
      // Driving cars push their wheels forward — but only with traction:
      // a wheel gets a push when it is resting on something (its vertical
      // speed is near zero), never while it is falling or flying, so a
      // launched car flies on its momentum instead of climbing the walls.
      if (state.driving) {
        for (const car of state.cars) {
          for (const w of car.wheels) {
            const vy = w.tire.y - w.tire.oy;
            if (Math.abs(vy) < 3) w.tire.x += 1.5;
          }
        }
      }
      stepWorld(world, STEP);
      inputApi.applyGrab();
      acc -= STEP;
      state.shotT += STEP;
    }
    // Shot scenes: let the action develop, then freeze the frame for the
    // camera. Each scene has its own moment: the cover freezes as the
    // wrecker ball reaches the tower, the vehicle as the car crosses the pit.
    const freezeAt = { cover: 1.6, bridge: 0.75, vehicle: 0.65, chaos: 2.0 }[state.shot] ?? 2.0;
    if (state.shot && !shotReady && state.shotT > freezeAt) {
      shotReady = true;
      state.paused = true;
      document.title = 'TumbleWorks — shot ready';
      window.__shotReady = true;
    }
    // Goals + sounds.
    const gained = checkGoals(world, goals, state);
    if (gained > 0) {
      state.score += gained;
      refreshGoals();
      audio.goal();
    }
    for (const hit of world.impacts) audio.thud(hit.s);
    world.impacts.length = 0;
  }
  for (const e of view.explosions) e.age += dt;
  view.explosions = view.explosions.filter((e) => e.age < e.life);
  drawWorld(ctx, world, view);
  scoreEl.textContent = `Score ${state.score}`;
  partsEl.textContent = `${countParts(world)} parts`;
  if (state.events.length > 0) {
    eventEl.textContent = state.events[state.events.length - 1];
    if (state.events.length > 8) state.events.shift();
  }
  document.getElementById('pause').textContent = state.paused ? '▶ Play' : '⏸ Pause';
  document.getElementById('drive').textContent = state.driving ? '■ Stop car' : '▶ Drive car';
}

requestAnimationFrame(frame);

// Keep the canvas crisp on any window: the page scales it with CSS.
function fit() {
  // Reserve room for the top bar, side panels and the build toolbar below
  // the canvas, so the whole game fits in a 1280x900 window.
  const scale = Math.min(window.innerWidth / W, (window.innerHeight - 260) / H, 1);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

export { world, state, goals };
