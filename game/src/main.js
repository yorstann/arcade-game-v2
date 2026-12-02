// NOVA DRIFT II — boot, main loop and screen state machine. The game runs
// in a fixed 960x540 field, letterboxed onto the window. Shot mode
// (?shot=start|play|boss|end) renders one deterministic scene and stops,
// which is how the screenshots are taken.
import { FIELD } from './config.js';
import { createState, startRun, updateWorld } from './world.js';
import { draw } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { runShot } from './shots.js';
import { makeRng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotKind = params.get('shot');
const shotSeed = params.get('seed') ? Number(params.get('seed')) : 1337;

function fitCanvas() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  const scale = Math.min(w / FIELD.width, h / FIELD.height);
  const ox = (w - FIELD.width * scale) / 2;
  const oy = (h - FIELD.height * scale) / 2;
  return { scale, ox, oy };
}

let view = fitCanvas();
window.addEventListener('resize', () => { view = fitCanvas(); });

const input = new Input(canvas);
const sfx = new SoundBank();

if (shotKind) {
  // Deterministic scene: run the sim, draw one frame, stop.
  const state = runShot(shotKind, shotSeed);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  ctx.fillStyle = '#05060f';
  ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
  draw(ctx, state);
  document.title = `NOVA DRIFT II — ${shotKind}`;
} else {
  const state = createState(makeRng());
  let last = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    input.setView(view.scale, view.ox, view.oy);

    if (input.takePause() && (state.screen === 'play' || state.screen === 'pause')) {
      state.screen = state.screen === 'play' ? 'pause' : 'play';
    }
    if (input.takeConfirm()) {
      sfx.unlock();
      if (state.screen === 'title') {
        sfx.musicOn = true;
        startRun(state);
      } else if (state.screen === 'over') {
        startRun(state);
      }
    }
    if (input.keys.has('KeyM') && !frame.mPressed) {
      frame.mPressed = true;
      sfx.toggleMute();
    }
    if (!input.keys.has('KeyM')) frame.mPressed = false;
    if (state.screen === 'over' && input.keys.has('KeyR')) startRun(state);

    updateWorld(state, input, dt, sfx);
    sfx.musicTick(now);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#02030a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    draw(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Debug hook for the headless playtest: read live state, force-start a run.
  window.NOVA = {
    version: 'nova-drift-ii',
    state,
    input,
    start: () => startRun(state),
    snapshot: () => ({
      screen: state.screen,
      score: state.score,
      kills: state.kills,
      wave: state.wave,
      lives: state.lives,
      bombs: state.bombs,
      combo: state.combo,
      mult: state.mult,
      enemies: state.enemies.length,
      ebullets: state.ebullets.length,
      boss: state.boss ? { hp: state.boss.hp, maxHp: state.boss.maxHp } : null,
    }),
  };
}
