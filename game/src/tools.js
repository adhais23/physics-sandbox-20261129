// TumbleWorks tools — every build and spawn tool, mouse + keyboard input.
// Tools: grab, beam, ball, box, wheel, spring, rope, anchor, eraser, bomb,
// wind. Keys 1-9 pick a tool; Space pauses; G flips gravity; C clears.

import { addBall, addBox, addConstraint, addParticle, addRope, addSpring, addWheel, explode, pinParticle, removeParticle } from './physics.js';

export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab', hint: 'Drag parts around' },
  { id: 'beam', key: '2', label: 'Beam', hint: 'Drag to lay a wooden beam' },
  { id: 'ball', key: '3', label: 'Ball', hint: 'Click to drop a ball' },
  { id: 'box', key: '4', label: 'Box', hint: 'Click to drop a crate' },
  { id: 'wheel', key: '5', label: 'Wheel', hint: 'Click to drop a wheel' },
  { id: 'spring', key: '6', label: 'Spring', hint: 'Drag between two parts' },
  { id: 'rope', key: '7', label: 'Rope', hint: 'Drag between two parts' },
  { id: 'anchor', key: '8', label: 'Anchor', hint: 'Click a part to pin it' },
  { id: 'eraser', key: '9', label: 'Eraser', hint: 'Click a part to remove it' },
  { id: 'bomb', key: '0', label: 'Bomb', hint: 'Click to blast everything' },
];

const BALL_COLORS = ['#e4572e', '#2e86e4', '#f2c94c', '#37b24d', '#9c6bff'];

export function nearestParticle(world, x, y, maxDist = 34) {
  let best = null, bestD = maxDist;
  for (const p of world.particles) {
    const d = Math.hypot(p.x - x, p.y - y) - p.r;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function createInput(world, state, view, audio) {
  const input = {
    tool: 'beam',
    mouse: { x: 0, y: 0, down: false },
    dragStart: null,
    dragParticle: null,
    grabTarget: null,
    colorIndex: 0,
    windFrom: null,
  };

  function toWorld(clientX, clientY, canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (world.width / rect.width),
      y: (clientY - rect.top) * (world.height / rect.height),
    };
  }

  function spawnAt(tool, x, y) {
    const color = BALL_COLORS[input.colorIndex % BALL_COLORS.length];
    input.colorIndex++;
    if (tool === 'ball') addBall(world, x, y, 16 + Math.random() * 10, color);
    else if (tool === 'box') addBox(world, x, y, 62, 40, color === '#e4572e' ? '#d98a4b' : '#b96f35');
    else if (tool === 'wheel') addWheel(world, x, y, 18, '#22262e');
    else if (tool === 'bomb') {
      explode(world, x, y, 190, 26);
      view.explosions.push({ x, y, r: 90, age: 0, life: 0.45 });
      audio.boom();
    }
    state.partsPlaced++;
    audio.place();
  }

  function linkDrag(tool, a, b) {
    if (tool === 'spring') addSpring(world, a, b);
    else if (tool === 'rope') addRope(world, a, b);
    else if (tool === 'beam') {
      addConstraint(world, a, b, { color: '#c98f4e', width: 7 });
      state.partsPlaced++;
    }
    audio.place();
  }

  function eraseAt(x, y) {
    const p = nearestParticle(world, x, y, 30);
    if (!p) return;
    removeParticle(world, p);
    audio.erase();
  }

  function anchorAt(x, y) {
    const p = nearestParticle(world, x, y, 30);
    if (!p || p.pinned) return;
    pinParticle(world, p);
    audio.place();
  }

  return {
    input,
    setTool(id) {
      input.tool = id;
      input.dragStart = null;
      input.grabTarget = null;
      view.preview = null;
      view.grabLine = null;
    },
    attach(canvas) {
      canvas.addEventListener('mousedown', (e) => {
        const { x, y } = toWorld(e.clientX, e.clientY, canvas);
        input.mouse = { x, y, down: true };
        const tool = input.tool;
        if (tool === 'grab') {
          const p = nearestParticle(world, x, y, 46);
          if (p && !p.pinned) input.grabTarget = p;
        } else if (tool === 'beam' || tool === 'spring' || tool === 'rope') {
          const p = nearestParticle(world, x, y, 30);
          input.dragStart = p ?? addParticle(world, x, y, { mass: 1, color: '#c98f4e', kind: 'joint' });
          input.dragParticle = p ?? input.dragStart;
        } else if (tool === 'ball' || tool === 'box' || tool === 'wheel' || tool === 'bomb') {
          spawnAt(tool, x, y);
        } else if (tool === 'eraser') eraseAt(x, y);
        else if (tool === 'anchor') anchorAt(x, y);
        else if (tool === 'wind') input.windFrom = { x, y };
      });
      canvas.addEventListener('mousemove', (e) => {
        const { x, y } = toWorld(e.clientX, e.clientY, canvas);
        input.mouse.x = x; input.mouse.y = y;
        const tool = input.tool;
        if (tool === 'beam' || tool === 'spring' || tool === 'rope') {
          if (input.dragStart) view.preview = { kind: 'beam', x0: input.dragStart.x, y0: input.dragStart.y, x1: x, y1: y };
        } else if (tool === 'ball') view.preview = { kind: 'ball', x, y, r: 20 };
        else if (tool === 'wheel') view.preview = { kind: 'wheel', x, y, r: 18 };
        else if (tool === 'box') view.preview = { kind: 'box', x, y, w: 62, h: 40 };
        else if (tool === 'bomb') view.preview = { kind: 'bomb', x, y, r: 90 };
        else view.preview = null;
        if (input.grabTarget) view.grabLine = { x0: input.grabTarget.x, y0: input.grabTarget.y, x1: x, y1: y };
        if (input.windFrom) {
          world.windTarget = Math.max(-260, Math.min(260, (x - input.windFrom.x) * 1.4));
        }
      });
      canvas.addEventListener('mouseup', (e) => {
        const { x, y } = toWorld(e.clientX, e.clientY, canvas);
        input.mouse.down = false;
        const tool = input.tool;
        if ((tool === 'beam' || tool === 'spring' || tool === 'rope') && input.dragStart) {
          const end = nearestParticle(world, x, y, 30);
          const b = end ?? addParticle(world, x, y, { mass: 1, color: '#c98f4e', kind: 'joint' });
          if (b !== input.dragStart && Math.hypot(b.x - input.dragStart.x, b.y - input.dragStart.y) > 14) {
            linkDrag(tool, input.dragStart, b);
          } else if (!end && input.dragStart === input.dragParticle) {
            removeParticle(world, input.dragStart);
          }
          input.dragStart = null;
          view.preview = null;
        }
        if (input.grabTarget) { input.grabTarget = null; view.grabLine = null; }
        if (input.windFrom) { input.windFrom = null; }
      });
      canvas.addEventListener('mouseleave', () => {
        view.preview = null;
        if (input.grabTarget) { input.grabTarget = null; view.grabLine = null; }
      });
      window.addEventListener('keydown', (e) => {
        const tool = TOOLS.find((t) => t.key === e.key);
        if (tool) { this.setTool(tool.id); return; }
        if (e.key === ' ') { e.preventDefault(); state.paused = !state.paused; }
        else if (e.key === 'g' || e.key === 'G') { world.gravity *= -1; state.events.push(world.gravity < 0 ? 'Gravity flipped!' : 'Gravity normal'); }
        else if (e.key === 'm' || e.key === 'M') { audio.toggleMute(); }
      });
    },
    // Called every frame while the mouse drags a grabbed part.
    applyGrab() {
      const p = input.grabTarget;
      if (!p) return;
      const k = 0.25;
      p.x += (input.mouse.x - p.x) * k;
      p.y += (input.mouse.y - p.y) * k;
    },
  };
}
