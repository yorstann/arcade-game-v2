// NOVA DRIFT II — tuning constants. One job: every number the game balances on.
export const FIELD = { width: 960, height: 540 };

export const PLAYER = {
  radius: 13,
  accel: 1700,
  maxSpeed: 350,
  drag: 0.88,
  fireInterval: 0.15,
  bulletSpeed: 640,
  bulletRadius: 4,
  invulnTime: 2.2,
  startLives: 3,
  startBombs: 2,
  maxBombs: 3,
  maxLives: 5,
};

export const COMBO = {
  window: 4.0,
  perTier: 5,
  maxMult: 8,
};

export const ENEMY = {
  drifter: { hp: 1, radius: 14, speed: 72, score: 50, color: '#ff5d8f', glow: '#ff5d8f' },
  weaver: { hp: 1, radius: 13, speed: 118, score: 60, color: '#ffb02e', glow: '#ffb02e' },
  dasher: { hp: 2, radius: 14, speed: 92, score: 100, color: '#ff7a1a', glow: '#ff7a1a' },
  spinner: { hp: 2, radius: 15, speed: 62, score: 120, color: '#c77dff', glow: '#c77dff' },
  splitter: { hp: 3, radius: 23, speed: 46, score: 150, color: '#3ddc84', glow: '#3ddc84' },
  mite: { hp: 1, radius: 8, speed: 178, score: 25, color: '#8affc1', glow: '#8affc1' },
  sniper: { hp: 2, radius: 13, speed: 78, score: 150, color: '#ff4d6d', glow: '#ff4d6d' },
  boss: { radius: 48, score: 2000, color: '#ff2e63', glow: '#ff2e63' },
};

export const PICKUP = {
  rapid: { color: '#ffe14d', label: 'RAPID', duration: 12 },
  spread: { color: '#4dc9ff', label: 'SPREAD', duration: 12 },
  bomb: { color: '#ff8a3d', label: '+BOMB' },
  shield: { color: '#7dffd4', label: 'SHIELD', duration: 20 },
  life: { color: '#ff5d8f', label: '+1 LIFE' },
};

export const PALETTE = {
  bg0: '#05060f',
  bg1: '#0a0e24',
  grid: 'rgba(90, 140, 255, 0.10)',
  star: '#cfe6ff',
  hud: '#eaf6ff',
  dim: '#8fa8c8',
  accent: '#00f0ff',
  danger: '#ff2e63',
};

// Enemy budget for a wave: how many non-boss ships the wave fields.
export function waveBudget(wave) {
  return 5 + 3 * wave;
}

// Which enemy kinds may appear in a wave (unlocks over waves).
export function waveRoster(wave) {
  const roster = ['drifter', 'weaver'];
  if (wave >= 2) roster.push('dasher');
  if (wave >= 2) roster.push('spinner');
  if (wave >= 3) roster.push('splitter');
  if (wave >= 4) roster.push('sniper');
  return roster;
}

// Speed multiplier for enemies in a wave (caps at +60%).
export function waveSpeedMult(wave) {
  return Math.min(1.6, 1 + 0.07 * (wave - 1));
}
