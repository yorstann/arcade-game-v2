// Deterministic screenshot scenes. Each scene plays the real rules forward
// from a fresh world for a fixed number of 1/60s steps, steered by an
// autopilot, so the frame is what a real game looks like and the same seed
// always gives the same frame. No DOM, no audio: the caller renders the
// returned state once.
import { FIELD } from './config.js';
import { createState, startRun, updateWorld, nearestEnemy } from './world.js';
import { mulberry32 } from './rng.js';

const STEP = 1 / 60;

function makePilotInput(state, horizon, skill) {
  const p = state.player;
  const flee = skill === undefined ? 1 : skill;
  // Flee vector: away from the nearest enemy bullet and enemy, weighted.
  let fx = 0;
  let fy = 0;
  for (const b of state.ebullets) {
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 150) {
      const w = (150 - d) / 150;
      fx += (dx / d) * w * 2.2 * flee;
      fy += (dy / d) * w * 2.2 * flee;
    }
  }
  for (const e of state.enemies) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 110) {
      const w = (110 - d) / 110;
      fx += (dx / d) * w * 1.6 * flee;
      fy += (dy / d) * w * 1.6 * flee;
    }
  }
  // A weak pilot wanders instead of fleeing cleanly.
  if (flee < 1) {
    fx += Math.sin(state.time * 1.7) * 0.9;
    fy += Math.cos(state.time * 1.3) * 0.9;
  }
  // Drift back toward the centre when nothing threatens.
  fx += (FIELD.width / 2 - p.x) * 0.0012;
  fy += (FIELD.height * 0.62 - p.y) * 0.0012;
  const mag = Math.hypot(fx, fy) || 1;
  const mx = fx / mag;
  const my = fy / mag;
  // Aim at the nearest enemy (boss first), else straight up.
  const target = state.boss || nearestEnemy(state);
  const aimX = target ? target.x : p.x;
  const aimY = target ? target.y : p.y - 200;
  return {
    moveVector: () => ({ x: mx, y: my }),
    mouseX: aimX,
    mouseY: aimY,
    takeBomb: () => false,
  };
}

function stepScene(state, seconds, horizon, skill) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen !== 'play') break;
    updateWorld(state, makePilotInput(state, horizon, skill), STEP, null);
  }
  return state;
}

// A weak pilot for the game-over scene: short look-ahead, so it gets
// caught out once the waves speed up, the way a hurried player is.
function weakPilotInput(state) {
  return makePilotInput(state, 0.25, 0.3);
}

function stepWeak(state, maxSeconds) {
  const steps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen !== 'play') break;
    updateWorld(state, weakPilotInput(state), STEP, null);
  }
  return state;
}

export function runShot(kind, seed) {
  const rng = mulberry32(seed === undefined ? 1337 : seed);
  const state = createState(rng);
  if (kind === 'start') {
    return state; // title screen, fresh state
  }
  startRun(state);
  if (kind === 'play') {
    // Mid wave 2: score, combo, lives, wave and a pickup all on screen.
    stepScene(state, 16, 0.7, 1);
    return state;
  }
  if (kind === 'boss') {
    // Play until the wave-3 boss is on screen, settled at its hover
    // height, and hurt — or 150s pass.
    const steps = Math.round(150 / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (state.screen !== 'play') break;
      if (state.boss && state.boss.hp < state.boss.maxHp * 0.85 && state.boss.y >= 145) break;
      updateWorld(state, makePilotInput(state, 0.7, 1), STEP, null);
    }
    return state;
  }
  if (kind === 'end') {
    stepWeak(state, 600);
    return state;
  }
  return state;
}
