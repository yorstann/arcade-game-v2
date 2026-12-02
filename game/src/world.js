// NOVA DRIFT II — the world: player, enemies, bosses, bullets, pickups,
// particles, waves and scoring. Pure game logic: no DOM, no audio of its
// own (sounds go through the `sfx` object passed in, which may be null).
// Every roll goes through state.rng, so a seeded run replays exactly.
import { FIELD, PLAYER, COMBO, ENEMY, PICKUP, waveBudget, waveRoster, waveSpeedMult } from './config.js';
import { range, pick, chance } from './rng.js';

export function createState(rng) {
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({ x: rng() * FIELD.width, y: rng() * FIELD.height, s: 0.4 + rng() * 1.6, v: 6 + rng() * 22 });
  }
  return {
    rng,
    time: 0,
    screen: 'title',
    score: 0,
    best: 0,
    kills: 0,
    wave: 0,
    lives: PLAYER.startLives,
    bombs: PLAYER.startBombs,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    player: freshPlayer(),
    bullets: [],
    ebullets: [],
    enemies: [],
    pickups: [],
    particles: [],
    floats: [],
    stars,
    shake: 0,
    flash: 0,
    flashColor: '#ffffff',
    banner: null,
    boss: null,
    spawnQueue: [],
    spawnTimer: 0,
    betweenTimer: 0,
    bossMinionTimer: 0,
    bossIntro: 0,
    overStats: null,
  };
}

function freshPlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height - 90,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fireTimer: 0,
    invuln: 0,
    rapidUntil: 0,
    spreadUntil: 0,
    shieldUntil: 0,
    thrust: 0,
  };
}

export function startRun(state) {
  const stars = state.stars;
  const rng = state.rng;
  const best = state.best;
  Object.assign(state, createState(rng));
  state.stars = stars;
  state.best = best;
  state.screen = 'play';
  showBanner(state, 'WAVE 1', 'clear the drift — good hunting', 2.2);
  startWave(state, 1);
}

export function startWave(state, n) {
  state.wave = n;
  const rng = state.rng;
  const isBossWave = n % 3 === 0;
  const queue = [];
  const budget = isBossWave ? Math.floor(waveBudget(n) * 0.6) : waveBudget(n);
  const roster = waveRoster(n);
  for (let i = 0; i < budget; i += 1) queue.push(pick(rng, roster));
  state.spawnQueue = queue;
  state.spawnTimer = 0.8;
  state.bossMinionTimer = 5;
  if (isBossWave) {
    state.bossIntro = 2.4;
    showBanner(state, 'WARNING', 'VOID MAW approaches', 2.4);
  }
}

function showBanner(state, title, sub, dur) {
  state.banner = { title, sub, t: 0, dur };
}

function spawnEnemy(state, kind, x, y) {
  const def = ENEMY[kind];
  const mult = waveSpeedMult(state.wave);
  const e = {
    kind,
    x: x !== undefined ? x : range(state.rng, 40, FIELD.width - 40),
    y: y !== undefined ? y : -30,
    vx: 0,
    vy: 0,
    hp: def.hp,
    maxHp: def.hp,
    r: def.radius,
    t: 0,
    seed: state.rng() * Math.PI * 2,
    flash: 0,
    fireTimer: range(state.rng, 1.2, 2.4),
    dashState: 'roam',
    dashTimer: range(state.rng, 0.8, 1.6),
    aimX: 0,
    aimY: 0,
    telegraph: 0,
    score: def.score,
    color: def.color,
    speed: def.speed * mult,
    angle: 0,
    orbitA: state.rng() * Math.PI * 2,
    pattern: 'radial',
    patternTimer: 2.5,
    spiralA: 0,
    spawnTimer: 0,
  };
  if (kind === 'boss') {
    const tier = Math.floor(state.wave / 3);
    e.hp = 70 + 30 * (tier - 1);
    e.maxHp = e.hp;
    e.x = FIELD.width / 2;
    e.y = -70;
    e.speed = 46;
  }
  state.enemies.push(e);
  return e;
}

function spawnBoss(state) {
  const boss = spawnEnemy(state, 'boss');
  state.boss = boss;
  return boss;
}

export function addScore(state, pts, x, y) {
  const gained = pts * state.mult;
  state.score += gained;
  if (x !== undefined) {
    state.floats.push({ x, y, text: `+${gained}`, color: '#ffe14d', t: 0, life: 0.9 });
  }
}

function bumpCombo(state) {
  state.combo += 1;
  state.comboTimer = COMBO.window;
  state.mult = Math.min(COMBO.maxMult, 1 + Math.floor(state.combo / COMBO.perTier));
}

export function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = state.rng() * Math.PI * 2;
    const v = range(state.rng, speed * 0.3, speed);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0,
      maxLife: range(state.rng, 0.35, 0.8),
      size: range(state.rng, 1.5, 3.5),
      color,
      drag: 0.92,
    });
  }
}

function dropPickup(state, x, y, forceKind) {
  let kind = forceKind;
  if (!kind) {
    if (!chance(state.rng, 0.13)) return;
    const roll = state.rng();
    kind = roll < 0.3 ? 'rapid' : roll < 0.55 ? 'spread' : roll < 0.75 ? 'bomb' : 'shield';
  }
  state.pickups.push({ kind, x, y, vy: 42, t: 0, life: 12 });
}

function killEnemy(state, e, sfx, award) {
  const idx = state.enemies.indexOf(e);
  if (idx === -1) return;
  state.enemies.splice(idx, 1);
  state.kills += 1;
  burst(state, e.x, e.y, e.color, e.kind === 'boss' ? 90 : 18, e.kind === 'boss' ? 320 : 200);
  burst(state, e.x, e.y, '#ffffff', 8, 140);
  if (e.kind === 'boss') {
    state.boss = null;
    state.shake = Math.min(1, state.shake + 0.9);
    state.flash = 0.35;
    state.flashColor = '#ff2e63';
    addScore(state, e.score, e.x, e.y);
    dropPickup(state, e.x - 40, e.y, 'life');
    dropPickup(state, e.x + 40, e.y, 'bomb');
    dropPickup(state, e.x, e.y + 20, 'shield');
    if (sfx) sfx.explode(true);
  } else {
    if (award) {
      bumpCombo(state);
      addScore(state, e.score, e.x, e.y);
    }
    if (sfx) sfx.explode(false);
    if (e.kind === 'splitter') {
      for (let i = 0; i < 3; i += 1) {
        const m = spawnEnemy(state, 'mite', e.x + (i - 1) * 26, e.y);
        m.vx = (i - 1) * 90;
        m.vy = 60;
      }
    }
    dropPickup(state, e.x, e.y);
  }
}

function damagePlayer(state, sfx) {
  const p = state.player;
  if (p.invuln > 0) return;
  if (state.time < p.shieldUntil) {
    p.shieldUntil = 0;
    burst(state, p.x, p.y, PICKUP.shield.color, 24, 240);
    state.shake = Math.min(1, state.shake + 0.45);
    if (sfx) sfx.enemyHit();
    p.invuln = 1.0;
    return;
  }
  state.lives -= 1;
  state.combo = 0;
  state.mult = 1;
  state.comboTimer = 0;
  burst(state, p.x, p.y, '#ff2e63', 40, 280);
  state.shake = Math.min(1, state.shake + 0.7);
  state.flash = 0.3;
  state.flashColor = '#ff2e63';
  if (sfx) sfx.playerHit();
  if (state.lives <= 0) {
    state.screen = 'over';
    state.overStats = { score: state.score, kills: state.kills, wave: state.wave };
    if (state.score > state.best) state.best = state.score;
    if (sfx) sfx.gameOver();
    return;
  }
  p.x = FIELD.width / 2;
  p.y = FIELD.height - 90;
  p.vx = 0;
  p.vy = 0;
  p.invuln = PLAYER.invulnTime;
  state.ebullets = state.ebullets.filter((b) => Math.hypot(b.x - p.x, b.y - p.y) > 130);
}

export function fireBomb(state, sfx) {
  if (state.screen !== 'play' || state.bombs <= 0) return;
  state.bombs -= 1;
  const cleared = state.ebullets;
  state.ebullets = [];
  for (const b of cleared) burst(state, b.x, b.y, '#ff8a3d', 2, 90);
  const victims = [...state.enemies];
  for (const e of victims) {
    e.hp -= 3;
    e.flash = 0.12;
    if (e.hp <= 0) killEnemy(state, e, null, true);
  }
  if (state.boss) {
    state.boss.hp -= 12;
    state.boss.flash = 0.15;
    if (state.boss.hp <= 0) killEnemy(state, state.boss, sfx, true);
  }
  state.flash = 0.4;
  state.flashColor = '#ffffff';
  state.shake = 1;
  if (sfx) sfx.bomb();
}

function firePlayerBullet(state, sfx) {
  const p = state.player;
  const spread = state.time < p.spreadUntil;
  const angles = spread ? [-0.16, 0, 0.16] : [0];
  for (const off of angles) {
    const a = p.angle + off;
    state.bullets.push({
      x: p.x + Math.cos(a) * (PLAYER.radius + 6),
      y: p.y + Math.sin(a) * (PLAYER.radius + 6),
      vx: Math.cos(a) * PLAYER.bulletSpeed,
      vy: Math.sin(a) * PLAYER.bulletSpeed,
      r: PLAYER.bulletRadius,
      life: 1.2,
    });
  }
  if (sfx) sfx.shoot();
}

function fireEnemyBullet(state, e, angle, speed, radius) {
  state.ebullets.push({
    x: e.x + Math.cos(angle) * (e.r + 4),
    y: e.y + Math.sin(angle) * (e.r + 4),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    r: radius || 5,
    life: 6,
  });
}

function updateEnemy(state, e, dt, sfx) {
  const p = state.player;
  e.t += dt;
  if (e.flash > 0) e.flash -= dt;
  const dx = p.x - e.x;
  const dy = p.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  switch (e.kind) {
    case 'drifter': {
      e.vx += nx * e.speed * 2.4 * dt;
      e.vy += ny * e.speed * 2.4 * dt;
      const sp = Math.hypot(e.vx, e.vy) || 1;
      const cap = e.speed;
      if (sp > cap) { e.vx = (e.vx / sp) * cap; e.vy = (e.vy / sp) * cap; }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.angle = Math.atan2(e.vy, e.vx);
      break;
    }
    case 'weaver': {
      e.y += e.speed * 0.62 * dt;
      e.x += Math.sin(e.t * 2.6 + e.seed) * 150 * dt;
      e.angle = Math.atan2(e.speed * 0.62, Math.cos(e.t * 2.6 + e.seed) * 150);
      break;
    }
    case 'dasher': {
      if (e.dashState === 'roam') {
        e.x += nx * e.speed * 0.7 * dt;
        e.y += ny * e.speed * 0.7 * dt;
        e.dashTimer -= dt;
        if (e.dashTimer <= 0 && dist < 420) {
          e.dashState = 'aim';
          e.dashTimer = 0.55;
          e.aimX = nx;
          e.aimY = ny;
        }
      } else if (e.dashState === 'aim') {
        e.flash = 0.08;
        e.dashTimer -= dt;
        if (e.dashTimer <= 0) {
          e.dashState = 'dash';
          e.dashTimer = 0.42;
          e.vx = e.aimX * 540;
          e.vy = e.aimY * 540;
        }
      } else {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.dashTimer -= dt;
        if (e.dashTimer <= 0) {
          e.dashState = 'roam';
          e.dashTimer = range(state.rng, 1.0, 1.8);
        }
      }
      e.angle = Math.atan2(e.vy || ny, e.vx || nx);
      break;
    }
    case 'spinner': {
      e.orbitA += dt * 0.9;
      const cx = FIELD.width / 2;
      const cy = 190;
      const tx = cx + Math.cos(e.orbitA) * 240;
      const ty = cy + Math.sin(e.orbitA) * 110;
      e.x += (tx - e.x) * 1.4 * dt;
      e.y += (ty - e.y) * 1.4 * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 0 && e.y < FIELD.height) {
        e.fireTimer = 2.3;
        const base = Math.atan2(dy, dx);
        for (const off of [-0.22, 0, 0.22]) fireEnemyBullet(state, e, base + off, 190, 5);
        if (sfx) sfx.enemyHit();
      }
      e.angle += dt * 2;
      break;
    }
    case 'splitter': {
      e.x += nx * e.speed * dt;
      e.y += ny * e.speed * dt;
      e.angle += dt * 1.2;
      break;
    }
    case 'mite': {
      e.x += (nx * e.speed + Math.sin(e.t * 6 + e.seed) * 60) * dt;
      e.y += (ny * e.speed + Math.cos(e.t * 5 + e.seed) * 60) * dt;
      e.angle = Math.atan2(ny, nx);
      break;
    }
    case 'sniper': {
      if (dist > 300) {
        e.x += nx * e.speed * dt;
        e.y += ny * e.speed * dt;
      } else if (dist < 210) {
        e.x -= nx * e.speed * 0.8 * dt;
        e.y -= ny * e.speed * 0.8 * dt;
      } else {
        e.x += -ny * 46 * dt;
      }
      e.telegraph -= dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.telegraph <= 0) {
        e.telegraph = 0.7;
        e.fireTimer = 2.6;
      } else if (e.telegraph > 0 && e.telegraph - dt <= 0) {
        fireEnemyBullet(state, e, Math.atan2(dy, dx), 520, 6);
        e.telegraph = 0;
        if (sfx) sfx.enemyHit();
      }
      e.angle = Math.atan2(dy, dx);
      break;
    }
    case 'boss': {
      updateBoss(state, e, dt, sfx);
      break;
    }
    default:
      break;
  }

  // Keep roamers inside the field (bosses and snipers may hover near edges).
  if (e.kind !== 'boss') {
    if (e.x < -50 || e.x > FIELD.width + 50 || e.y > FIELD.height + 60) {
      const idx = state.enemies.indexOf(e);
      if (idx !== -1) state.enemies.splice(idx, 1);
    }
  }
}

function updateBoss(state, boss, dt, sfx) {
  const p = state.player;
  const enraged = boss.hp < boss.maxHp * 0.3;
  const rate = enraged ? 0.65 : 1;
  // Drift down into the arena, then strafe across the upper third (kept
  // below the score/combo HUD so the boss never covers it).
  if (boss.y < 150) {
    boss.y += 55 * dt;
  } else {
    boss.x += Math.sin(boss.t * 0.7) * 120 * dt;
    boss.x = Math.max(70, Math.min(FIELD.width - 70, boss.x));
  }
  boss.patternTimer -= dt;
  boss.spawnTimer -= dt;
  if (boss.spawnTimer <= 0) {
    boss.spawnTimer = 6;
    for (let i = 0; i < 2; i += 1) spawnEnemy(state, 'mite', boss.x + (i === 0 ? -60 : 60), boss.y + 30);
  }
  if (boss.patternTimer <= 0) {
    boss.pattern = pick(state.rng, ['radial', 'aimed', 'spiral']);
    boss.patternTimer = (boss.pattern === 'spiral' ? 2.6 : 3.6) * rate;
    boss.spiralA = state.rng() * Math.PI * 2;
    if (boss.pattern === 'radial') {
      const n = 16;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * Math.PI * 2 + boss.t;
        fireEnemyBullet(state, boss, a, 165, 6);
      }
      if (sfx) sfx.bossAlarm();
    } else if (boss.pattern === 'aimed') {
      const base = Math.atan2(p.y - boss.y, p.x - boss.x);
      for (const off of [-0.3, -0.15, 0, 0.15, 0.3]) fireEnemyBullet(state, boss, base + off, 250, 6);
      if (sfx) sfx.bossAlarm();
    }
  }
  if (boss.pattern === 'spiral') {
    boss.spiralA += dt * 3.4;
    boss.fireTimer -= dt;
    if (boss.fireTimer <= 0) {
      boss.fireTimer = 0.14;
      for (const off of [0, Math.PI]) fireEnemyBullet(state, boss, boss.spiralA + off, 150, 5);
    }
  }
  boss.angle += dt * 0.8;
}

function applyPickup(state, kind, sfx) {
  const p = state.player;
  if (kind === 'rapid') p.rapidUntil = state.time + PICKUP.rapid.duration;
  else if (kind === 'spread') p.spreadUntil = state.time + PICKUP.spread.duration;
  else if (kind === 'bomb') state.bombs = Math.min(PLAYER.maxBombs, state.bombs + 1);
  else if (kind === 'shield') p.shieldUntil = state.time + PICKUP.shield.duration;
  else if (kind === 'life') state.lives = Math.min(PLAYER.maxLives, state.lives + 1);
  addScore(state, 100);
  if (sfx) sfx.pickup();
}

export function updateWorld(state, input, dt, sfx) {
  state.time += dt;
  // Starfield always drifts, even on the title screen.
  for (const s of state.stars) {
    s.y += s.v * dt;
    if (s.y > FIELD.height) { s.y = -2; s.x = state.rng() * FIELD.width; }
  }
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t >= state.banner.dur) state.banner = null;
  }
  // Particles and score popups always animate.
  for (const pt of state.particles) {
    pt.life += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= pt.drag;
    pt.vy *= pt.drag;
  }
  state.particles = state.particles.filter((pt) => pt.life < pt.maxLife);
  for (const f of state.floats) {
    f.t += dt;
    f.y -= 34 * dt;
  }
  state.floats = state.floats.filter((f) => f.t < f.life);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.6);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.4);

  if (state.screen !== 'play') return;

  const p = state.player;
  if (p.invuln > 0) p.invuln -= dt;

  // --- player movement ---
  const mv = input.moveVector();
  p.vx += mv.x * PLAYER.accel * dt;
  p.vy += mv.y * PLAYER.accel * dt;
  p.vx *= Math.pow(PLAYER.drag, dt * 60);
  p.vy *= Math.pow(PLAYER.drag, dt * 60);
  const spd = Math.hypot(p.vx, p.vy);
  if (spd > PLAYER.maxSpeed) {
    p.vx = (p.vx / spd) * PLAYER.maxSpeed;
    p.vy = (p.vy / spd) * PLAYER.maxSpeed;
  }
  p.x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, p.x + p.vx * dt));
  p.y = Math.max(PLAYER.radius, Math.min(FIELD.height - PLAYER.radius, p.y + p.vy * dt));
  p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
  p.thrust = Math.min(1, spd / PLAYER.maxSpeed);
  if (spd > 60 && chance(state.rng, 0.6)) {
    state.particles.push({
      x: p.x - Math.cos(p.angle) * PLAYER.radius,
      y: p.y - Math.sin(p.angle) * PLAYER.radius,
      vx: -p.vx * 0.2 + range(state.rng, -20, 20),
      vy: -p.vy * 0.2 + range(state.rng, -20, 20),
      life: 0, maxLife: 0.35, size: 2, color: '#00f0ff', drag: 0.94,
    });
  }

  // --- auto-fire ---
  p.fireTimer -= dt;
  const interval = PLAYER.fireInterval * (state.time < p.rapidUntil ? 0.55 : 1);
  if (p.fireTimer <= 0) {
    p.fireTimer = interval;
    firePlayerBullet(state, sfx);
  }

  // --- bomb ---
  if (input.takeBomb()) fireBomb(state, sfx);
  if (state.screen !== 'play') return;

  // --- combo decay ---
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      state.mult = 1;
    }
  }

  // --- boss intro ---
  if (state.bossIntro > 0) {
    state.bossIntro -= dt;
    if (state.bossIntro <= 0) {
      spawnBoss(state);
      if (sfx) sfx.bossAlarm();
    }
  }

  // --- spawning ---
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = Math.max(0.35, 0.9 - state.wave * 0.05);
      const kind = state.spawnQueue.shift();
      spawnEnemy(state, kind);
    }
  }
  // Trickle minions while a boss is up so the fight never goes quiet.
  if (state.boss) {
    state.bossMinionTimer -= dt;
    if (state.bossMinionTimer <= 0) {
      state.bossMinionTimer = 4.5;
      const alive = state.enemies.filter((e) => e.kind !== 'boss').length;
      if (alive < 4) spawnEnemy(state, pick(state.rng, ['drifter', 'weaver']));
    }
  }

  // --- enemies ---
  for (const e of [...state.enemies]) updateEnemy(state, e, dt, sfx);

  // --- player bullets ---
  for (const b of state.bullets) {
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  state.bullets = state.bullets.filter((b) => b.life > 0 && b.x > -20 && b.x < FIELD.width + 20 && b.y > -20 && b.y < FIELD.height + 20);

  // --- enemy bullets ---
  for (const b of state.ebullets) {
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  state.ebullets = state.ebullets.filter((b) => b.life > 0 && b.x > -30 && b.x < FIELD.width + 30 && b.y > -30 && b.y < FIELD.height + 30);

  // --- bullets vs enemies ---
  for (const b of [...state.bullets]) {
    for (const e of [...state.enemies]) {
      const d = Math.hypot(b.x - e.x, b.y - e.y);
      if (d < b.r + e.r) {
        b.life = 0;
        e.hp -= 1;
        e.flash = 0.09;
        burst(state, b.x, b.y, e.color, 4, 120);
        if (e.hp <= 0) killEnemy(state, e, sfx, true);
        else if (sfx) sfx.enemyHit();
        break;
      }
    }
  }
  state.bullets = state.bullets.filter((b) => b.life > 0);

  // --- enemies vs player ---
  if (p.invuln <= 0) {
    for (const e of [...state.enemies]) {
      if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + PLAYER.radius - 2) {
        e.hp -= 1;
        e.flash = 0.09;
        if (e.hp <= 0) killEnemy(state, e, sfx, true);
        damagePlayer(state, sfx);
        if (state.screen !== 'play') return;
        break;
      }
    }
  }

  // --- enemy bullets vs player ---
  if (p.invuln <= 0) {
    for (const b of [...state.ebullets]) {
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + PLAYER.radius - 3) {
        b.life = 0;
        damagePlayer(state, sfx);
        if (state.screen !== 'play') return;
        break;
      }
    }
  }
  state.ebullets = state.ebullets.filter((b) => b.life > 0);

  // --- pickups ---
  for (const pk of state.pickups) {
    pk.t += dt;
    pk.life -= dt;
    pk.y += pk.vy * dt;
    const d = Math.hypot(pk.x - p.x, pk.y - p.y);
    if (d < 130) {
      pk.x += ((p.x - pk.x) / d) * 190 * dt;
      pk.y += ((p.y - pk.y) / d) * 190 * dt;
    }
    if (d < PLAYER.radius + 16) {
      pk.life = 0;
      applyPickup(state, pk.kind, sfx);
    }
  }
  state.pickups = state.pickups.filter((pk) => pk.life > 0 && pk.y < FIELD.height + 20);

  // --- wave clear ---
  if (state.spawnQueue.length === 0 && state.enemies.length === 0 && !state.boss && state.bossIntro <= 0) {
    const bonus = 250 * state.wave;
    addScore(state, bonus);
    showBanner(state, `WAVE ${state.wave} CLEAR`, `bonus +${bonus * state.mult}`, 2.2);
    if (sfx) sfx.waveClear();
    startWave(state, state.wave + 1);
  }
}

export function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - state.player.x, e.y - state.player.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}
