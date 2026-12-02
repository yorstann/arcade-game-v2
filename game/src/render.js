// NOVA DRIFT II — the renderer: starfield, neon ships, particles, HUD and
// screens. Everything is drawn on one canvas in FIELD coordinates; the
// caller sets the letterbox transform (plus screen shake) before calling.
import { FIELD, PLAYER, PICKUP, PALETTE } from './config.js';

function shipPath(ctx, x, y, angle, size) {
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
  ctx.lineTo(x + Math.cos(angle + 2.5) * size * 0.85, y + Math.sin(angle + 2.5) * size * 0.85);
  ctx.lineTo(x + Math.cos(angle + Math.PI) * size * 0.55, y + Math.sin(angle + Math.PI) * size * 0.55);
  ctx.lineTo(x + Math.cos(angle - 2.5) * size * 0.85, y + Math.sin(angle - 2.5) * size * 0.85);
  ctx.closePath();
}

function polyPath(ctx, x, y, sides, radius, rot) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rot + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flashing = e.flash > 0;
  const body = flashing ? '#ffffff' : e.color;
  ctx.shadowColor = e.color;
  ctx.shadowBlur = flashing ? 26 : 14;
  ctx.fillStyle = body;
  ctx.strokeStyle = body;
  ctx.lineWidth = 2;
  switch (e.kind) {
    case 'drifter': {
      ctx.rotate(e.angle);
      polyPath(ctx, 0, 0, 4, e.r, 0);
      ctx.fill();
      ctx.fillStyle = '#05060f';
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'weaver': {
      ctx.rotate(e.angle);
      shipPath(ctx, 0, 0, 0, e.r + 4);
      ctx.fill();
      break;
    }
    case 'dasher': {
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(e.r + 6, 0);
      ctx.lineTo(-e.r, e.r * 0.8);
      ctx.lineTo(-e.r * 0.4, 0);
      ctx.lineTo(-e.r, -e.r * 0.8);
      ctx.closePath();
      ctx.fill();
      if (e.dashState === 'aim') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 7, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'spinner': {
      ctx.rotate(e.angle);
      polyPath(ctx, 0, 0, 4, e.r, 0);
      ctx.fill();
      ctx.fillStyle = '#05060f';
      polyPath(ctx, 0, 0, 4, e.r * 0.45, 0.6);
      ctx.fill();
      break;
    }
    case 'splitter': {
      ctx.rotate(e.angle * 0.5);
      polyPath(ctx, 0, 0, 6, e.r, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(5, 6, 15, 0.85)';
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * e.r * 0.45, Math.sin(a) * e.r * 0.45, e.r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'mite': {
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#05060f';
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sniper': {
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(e.r + 5, 0);
      ctx.lineTo(0, e.r * 0.7);
      ctx.lineTo(-e.r - 5, 0);
      ctx.lineTo(0, -e.r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#05060f';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'boss': {
      ctx.rotate(e.angle * 0.4);
      polyPath(ctx, 0, 0, 6, e.r, 0);
      ctx.fill();
      ctx.rotate(-e.angle * 0.9);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      polyPath(ctx, 0, 0, 6, e.r * 0.68, 0);
      ctx.stroke();
      ctx.fillStyle = '#05060f';
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff2e63';
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
  ctx.restore();
  // Sniper telegraph: a thin aim line drawn in world space.
  if (e.kind === 'sniper' && e.telegraph > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 77, 109, ${0.25 + 0.55 * (1 - e.telegraph / 0.7)})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(e.angle) * 520, e.y + Math.sin(e.angle) * 520);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlayer(ctx, state) {
  const p = state.player;
  if (p.invuln > 0 && Math.floor(state.time * 14) % 2 === 0) return; // blink while invulnerable
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 18;
  // Engine flame.
  const flame = 10 + p.thrust * 12 + Math.sin(state.time * 40) * 3;
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.moveTo(Math.cos(p.angle + Math.PI) * PLAYER.radius, Math.sin(p.angle + Math.PI) * PLAYER.radius);
  ctx.lineTo(Math.cos(p.angle + Math.PI + 0.35) * (PLAYER.radius + flame), Math.sin(p.angle + Math.PI + 0.35) * (PLAYER.radius + flame));
  ctx.lineTo(Math.cos(p.angle + Math.PI - 0.35) * (PLAYER.radius + flame), Math.sin(p.angle + Math.PI - 0.35) * (PLAYER.radius + flame));
  ctx.closePath();
  ctx.fill();
  // Hull.
  ctx.fillStyle = '#eaf6ff';
  shipPath(ctx, 0, 0, p.angle, PLAYER.radius + 4);
  ctx.fill();
  ctx.fillStyle = '#00f0ff';
  shipPath(ctx, 0, 0, p.angle, PLAYER.radius * 0.55);
  ctx.fill();
  ctx.restore();
  // Shield ring.
  if (state.time < p.shieldUntil) {
    ctx.save();
    ctx.strokeStyle = PICKUP.shield.color;
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(state.time * 6);
    ctx.lineWidth = 2.5;
    ctx.shadowColor = PICKUP.shield.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Active power-up timers as small bars under the ship.
  const timers = [];
  if (state.time < p.rapidUntil) timers.push({ label: 'RAPID', frac: (p.rapidUntil - state.time) / PICKUP.rapid.duration, color: PICKUP.rapid.color });
  if (state.time < p.spreadUntil) timers.push({ label: 'SPREAD', frac: (p.spreadUntil - state.time) / PICKUP.spread.duration, color: PICKUP.spread.color });
  if (timers.length > 0) {
    ctx.save();
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    timers.forEach((t, i) => {
      const y = p.y + PLAYER.radius + 14 + i * 11;
      ctx.fillStyle = 'rgba(5, 6, 15, 0.7)';
      ctx.fillRect(p.x - 26, y - 8, 52, 9);
      ctx.fillStyle = t.color;
      ctx.fillRect(p.x - 25, y - 7, 50 * Math.max(0, t.frac), 7);
    });
    ctx.restore();
  }
}

function drawHud(ctx, state) {
  ctx.save();
  ctx.textBaseline = 'top';
  // Score, top centre.
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px monospace';
  ctx.fillStyle = PALETTE.hud;
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 10;
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 10);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('SCORE', FIELD.width / 2, 42);
  // Combo bar under the score.
  if (state.combo >= 2) {
    const w = 120;
    const frac = state.comboTimer / 4.0;
    ctx.fillStyle = 'rgba(255, 225, 77, 0.25)';
    ctx.fillRect(FIELD.width / 2 - w / 2, 58, w, 6);
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(FIELD.width / 2 - w / 2, 58, w * Math.max(0, frac), 6);
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#ffe14d';
    ctx.fillText(`COMBO x${state.mult}  (${state.combo})`, FIELD.width / 2, 68);
  }
  // Lives, top left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('LIVES', 16, 12);
  for (let i = 0; i < state.lives; i += 1) {
    ctx.save();
    ctx.translate(24 + i * 24, 36);
    ctx.fillStyle = '#eaf6ff';
    shipPath(ctx, 0, 0, -Math.PI / 2, 9);
    ctx.fill();
    ctx.restore();
  }
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('WAVE', FIELD.width - 16, 12);
  ctx.font = 'bold 26px monospace';
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText(String(state.wave), FIELD.width - 16, 26);
  // Bombs, bottom left.
  ctx.textAlign = 'left';
  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('BOMBS  [SPACE]', 16, FIELD.height - 34);
  for (let i = 0; i < state.bombs; i += 1) {
    ctx.save();
    ctx.fillStyle = '#ff8a3d';
    ctx.shadowColor = '#ff8a3d';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(24 + i * 22, FIELD.height - 14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Boss HP bar, bottom centre (never over the boss or the score HUD),
  // only while the fight is live.
  if (state.boss && (state.screen === 'play' || state.screen === 'pause')) {
    const bw = 420;
    const bx = FIELD.width / 2 - bw / 2;
    const by = FIELD.height - 46;
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#ff2e63';
    ctx.fillText('VOID MAW', FIELD.width / 2, by - 4);
    ctx.fillStyle = 'rgba(255, 46, 99, 0.25)';
    ctx.fillRect(bx, by + 10, bw, 10);
    ctx.fillStyle = '#ff2e63';
    ctx.fillRect(bx, by + 10, bw * Math.max(0, state.boss.hp / state.boss.maxHp), 10);
    ctx.strokeStyle = '#ff2e63';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by + 10, bw, 10);
  }
  ctx.restore();
}

function drawBanner(ctx, state) {
  const b = state.banner;
  if (!b) return;
  const fade = b.t < 0.25 ? b.t / 0.25 : b.t > b.dur - 0.4 ? Math.max(0, (b.dur - b.t) / 0.4) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px monospace';
  ctx.fillStyle = '#eaf6ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 18;
  ctx.fillText(b.title, FIELD.width / 2, FIELD.height / 2 - 60);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(b.sub, FIELD.width / 2, FIELD.height / 2 - 8);
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 6, 15, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px monospace';
  ctx.fillStyle = '#eaf6ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 26;
  ctx.fillText('NOVA DRIFT II', FIELD.width / 2, 120);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 17px monospace';
  ctx.fillStyle = '#00f0ff';
  ctx.fillText('NEON ARENA SURVIVAL — BOSSES, SPLITTERS & SNIPERS', FIELD.width / 2, 196);
  ctx.font = '15px monospace';
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText('WASD move   ·   MOUSE aim   ·   AUTO-FIRE   ·   SPACE bomb', FIELD.width / 2, 250);
  ctx.fillText('P pause   ·   M mute   ·   survive the waves, break the combo x8', FIELD.width / 2, 276);
  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', FIELD.width / 2, 340);
  ctx.globalAlpha = 1;
  if (state.best > 0) {
    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`BEST ${state.best}`, FIELD.width / 2, 386);
  }
  ctx.restore();
}

function drawOver(ctx, state) {
  const s = state.overStats || { score: state.score, kills: state.kills, wave: state.wave };
  ctx.save();
  ctx.fillStyle = 'rgba(5, 6, 15, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px monospace';
  ctx.fillStyle = '#ff2e63';
  ctx.shadowColor = '#ff2e63';
  ctx.shadowBlur = 22;
  ctx.fillText('GAME OVER', FIELD.width / 2, 130);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 30px monospace';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText(`FINAL SCORE  ${s.score}`, FIELD.width / 2, 210);
  ctx.font = 'bold 18px monospace';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText(`KILLS ${s.kills}    ·    WAVE ${s.wave}    ·    BEST ${state.best}`, FIELD.width / 2, 262);
  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('PRESS R OR CLICK TO RETRY', FIELD.width / 2, 330);
  ctx.restore();
}

export function draw(ctx, state) {
  ctx.save();
  // Screen shake.
  if (state.shake > 0) {
    const mag = state.shake * state.shake * 11;
    ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
  }
  // Background.
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, PALETTE.bg1);
  grad.addColorStop(1, PALETTE.bg0);
  ctx.fillStyle = grad;
  ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
  // Grid.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= FIELD.width; x += 60) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FIELD.height);
  }
  for (let y = 0; y <= FIELD.height; y += 60) {
    ctx.moveTo(0, y);
    ctx.lineTo(FIELD.width, y);
  }
  ctx.stroke();
  // Stars.
  ctx.fillStyle = PALETTE.star;
  for (const s of state.stars) {
    ctx.globalAlpha = 0.25 + s.s * 0.35;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;

  // Pickups.
  for (const pk of state.pickups) {
    const def = PICKUP[pk.kind];
    const bob = Math.sin(pk.t * 5) * 2;
    ctx.save();
    ctx.translate(pk.x, pk.y + bob);
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#05060f';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pk.kind === 'life' ? '+1' : pk.kind === 'bomb' ? 'B' : pk.kind === 'shield' ? 'S' : pk.kind === 'rapid' ? 'R' : 'W', 0, 1);
    ctx.restore();
  }
  ctx.textBaseline = 'alphabetic';

  // Enemies, bullets, player, particles, floats.
  for (const e of state.enemies) drawEnemy(ctx, e);
  ctx.fillStyle = '#ffe14d';
  ctx.shadowColor = '#ffe14d';
  ctx.shadowBlur = 8;
  for (const b of state.bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  for (const b of state.ebullets) {
    ctx.save();
    ctx.fillStyle = '#ff5d8f';
    ctx.shadowColor = '#ff2e63';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (state.screen === 'play' || state.screen === 'pause') drawPlayer(ctx, state);
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px monospace';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Damage flash.
  if (state.flash > 0) {
    ctx.globalAlpha = Math.min(0.55, state.flash);
    ctx.fillStyle = state.flashColor;
    ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // HUD and screens draw without shake.
  if (state.screen === 'play' || state.screen === 'pause' || state.screen === 'over') drawHud(ctx, state);
  drawBanner(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'pause') {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 6, 15, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px monospace';
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 20);
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('P or ESC to resume', FIELD.width / 2, FIELD.height / 2 + 24);
    ctx.restore();
  }
  if (state.screen === 'over') drawOver(ctx, state);
}
