const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const timerEl = document.getElementById("timer");
const levelEl = document.getElementById("level");
const killsEl = document.getElementById("kills");
const hpBar = document.getElementById("hpBar");
const xpBar = document.getElementById("xpBar");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const stick = document.getElementById("stick");
const stickKnob = stick.querySelector("i");
const toast = document.getElementById("toast");
const levelUp = document.getElementById("levelUp");
const upgradeOptions = document.getElementById("upgradeOptions");

const SPRITE_DIR = "./assets/sprites/processed";

const assets = {
  map: loadImage("./assets/medieval-arena-base.png"),
  playerWalk: loadImage(`${SPRITE_DIR}/player-walk/sheet-transparent.png`),
  projectiles: loadImage(`${SPRITE_DIR}/projectiles/sheet-transparent.png`),
  enemies: {
    imp: loadImage(`${SPRITE_DIR}/demon-imp-walk/sheet-transparent.png`),
    brute: loadImage(`${SPRITE_DIR}/demon-brute-walk/sheet-transparent.png`),
    armored: loadImage(`${SPRITE_DIR}/demon-armored-walk/sheet-transparent.png`)
  }
};

const enemyTypes = {
  imp: {
    name: "Imp",
    r: 18,
    hp: 22,
    speed: 132,
    touchDamage: 13,
    xp: 1,
    drawSize: 48,
    unlockAt: 0,
    weight: 1.0
  },
  brute: {
    name: "Horned Brute",
    r: 26,
    hp: 58,
    speed: 88,
    touchDamage: 22,
    xp: 3,
    drawSize: 66,
    unlockAt: 35,
    weight: 0.48
  },
  armored: {
    name: "Armored Demon",
    r: 30,
    hp: 105,
    speed: 58,
    touchDamage: 34,
    xp: 5,
    drawSize: 72,
    unlockAt: 85,
    weight: 0.25
  }
};

const projectileTypes = {
  fire: {
    label: "火球",
    description: "命中爆炸",
    spriteCol: 0,
    behavior: "explode",
    speed: 600,
    damage: 18,
    cooldown: 0.82,
    radius: 11,
    life: 1.15,
    drawSize: 36,
    color: "#ff8a2b",
    pierce: 0,
    slow: 0,
    explosionRadius: 118,
    explosionDamage: 12
  },
  holy: {
    label: "聖光箭",
    description: "高速直線穿透",
    spriteCol: 1,
    behavior: "pierce_line",
    speed: 980,
    damage: 13,
    cooldown: 1.02,
    radius: 9,
    life: 0.86,
    drawSize: 44,
    color: "#ffe38a",
    pierce: 12,
    slow: 0
  },
  ice: {
    label: "冰晶",
    description: "範圍緩速",
    spriteCol: 2,
    behavior: "frost_burst",
    speed: 520,
    damage: 12,
    cooldown: 1.12,
    radius: 11,
    life: 1.2,
    drawSize: 36,
    color: "#8fe6ff",
    pierce: 0,
    slow: 1.45,
    frostRadius: 140,
    frostDamage: 6
  },
  shadow: {
    label: "暗影鐮刃",
    description: "迴旋返回",
    spriteCol: 3,
    behavior: "boomerang",
    speed: 470,
    damage: 20,
    cooldown: 1.55,
    radius: 14,
    life: 2.15,
    drawSize: 42,
    color: "#b86cff",
    pierce: 99,
    slow: 0,
    returnAfter: 0.78,
    turnRate: 9
  }
};

const state = {
  ready: false,
  paused: false,
  levelChoice: false,
  over: false,
  time: 0,
  kills: 0,
  last: performance.now(),
  dpr: 1,
  viewW: 0,
  viewH: 0,
  camera: { x: 0, y: 0 },
  input: { x: 0, y: 0, active: false },
  player: {
    x: 1881,
    y: 1881,
    r: 22,
    hp: 100,
    maxHp: 100,
    speed: 230,
    level: 1,
    xp: 0,
    nextXp: 8,
    damageMult: 1,
    cooldownMult: 1,
    direction: 0,
    walkFrame: 0,
    walkClock: 0,
    weapons: {
      fire: { enabled: true, cooldown: 0 },
      holy: { enabled: false, cooldown: 0 },
      ice: { enabled: false, cooldown: 0 },
      shadow: { enabled: false, cooldown: 0 }
    }
  },
  enemies: [],
  bolts: [],
  gems: [],
  particles: [],
  spawnTimer: 0
};

function loadImage(src) {
  const img = new Image();
  img.src = src;
  img.onload = checkReady;
  img.onerror = checkReady;
  return img;
}

function checkReady() {
  const all = [
    assets.map,
    assets.playerWalk,
    assets.projectiles,
    assets.enemies.imp,
    assets.enemies.brute,
    assets.enemies.armored
  ];
  state.ready = all.every((img) => img.complete && img.naturalWidth > 0);
}

function resize() {
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.viewW = Math.max(320, window.innerWidth);
  state.viewH = Math.max(420, window.innerHeight);
  canvas.width = Math.floor(state.viewW * state.dpr);
  canvas.height = Math.floor(state.viewH * state.dpr);
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
}

window.addEventListener("resize", resize);
resize();

function reset() {
  state.paused = false;
  state.levelChoice = false;
  state.over = false;
  state.time = 0;
  state.kills = 0;
  state.enemies.length = 0;
  state.bolts.length = 0;
  state.gems.length = 0;
  state.particles.length = 0;
  state.spawnTimer = 0;
  Object.assign(state.player, {
    x: 1881,
    y: 1881,
    hp: 100,
    speed: 230,
    level: 1,
    xp: 0,
    nextXp: 8,
    damageMult: 1,
    cooldownMult: 1,
    direction: 0,
    walkFrame: 0,
    walkClock: 0
  });
  state.player.weapons = {
    fire: { enabled: true, cooldown: 0 },
    holy: { enabled: false, cooldown: 0 },
    ice: { enabled: false, cooldown: 0 },
    shadow: { enabled: false, cooldown: 0 }
  };
  levelUp.classList.add("hidden");
  restartBtn.style.display = "none";
  pauseBtn.textContent = "II";
  toast.textContent = "拖曳左下角移動，角色會自動攻擊";
  toast.style.opacity = "1";
  setTimeout(() => (toast.style.opacity = "0"), 3200);
}

pauseBtn.addEventListener("click", () => {
  if (state.over || state.levelChoice) return;
  state.paused = !state.paused;
  pauseBtn.textContent = state.paused ? "▶" : "II";
});

restartBtn.addEventListener("click", reset);

upgradeOptions.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-upgrade]");
  if (!button) return;
  applyUpgrade(button.dataset.upgrade);
  state.levelChoice = false;
  levelUp.classList.add("hidden");
});

function bindStick() {
  const update = (touch) => {
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = touch.clientX - cx;
    const dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    const max = rect.width * 0.34;
    const ratio = dist > 0 ? Math.min(1, dist / max) : 0;
    state.input.x = dist > 0 ? (dx / dist) * ratio : 0;
    state.input.y = dist > 0 ? (dy / dist) * ratio : 0;
    state.input.active = true;
    stickKnob.style.transform = `translate(${state.input.x * max}px, ${state.input.y * max}px)`;
  };

  stick.addEventListener("touchstart", (event) => update(event.touches[0]), { passive: false });
  stick.addEventListener("touchmove", (event) => {
    event.preventDefault();
    update(event.touches[0]);
  }, { passive: false });
  stick.addEventListener("touchend", clearStick);
  stick.addEventListener("mousedown", (event) => {
    update(event);
    const move = (moveEvent) => update(moveEvent);
    const up = () => {
      clearStick();
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  });
}

function clearStick() {
  state.input.x = 0;
  state.input.y = 0;
  state.input.active = false;
  stickKnob.style.transform = "translate(0, 0)";
}

bindStick();

const keys = new Set();
window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "d", "w", "s"].includes(event.key)) {
    keys.add(event.key);
  }
});
window.addEventListener("keyup", (event) => keys.delete(event.key));

function loop(now) {
  const dt = Math.min(0.033, (now - state.last) / 1000);
  state.last = now;
  if (state.ready && !state.paused && !state.levelChoice && !state.over) update(dt);
  draw();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);

function update(dt) {
  const p = state.player;
  state.time += dt;
  updateKeyboardInput();
  const inputLen = Math.hypot(state.input.x, state.input.y);
  const mag = Math.min(1, inputLen);
  const ix = inputLen > 0 ? state.input.x / inputLen : 0;
  const iy = inputLen > 0 ? state.input.y / inputLen : 0;
  p.x = clamp(p.x + ix * p.speed * mag * dt, 80, 2920);
  p.y = clamp(p.y + iy * p.speed * mag * dt, 80, 2920);
  updateFacingAndWalk(p, ix, iy, mag, dt);

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnEnemyWavelet();
    state.spawnTimer = spawnInterval();
  }

  updateWeapons(dt);
  updateEnemies(dt);
  updateBolts(dt);
  updateGems(dt);
  updateParticles(dt);

  state.enemies = state.enemies.filter((enemy) => !enemy.dead);
  state.bolts = state.bolts.filter((bolt) => bolt.life > 0);
  state.gems = state.gems.filter((gem) => !gem.dead && gem.life > 0);
  state.particles = state.particles.filter((particle) => particle.life > 0);

  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    restartBtn.style.display = "block";
    toast.textContent = `生存 ${formatTime(state.time)}，擊倒 ${state.kills} 隻`;
    toast.style.opacity = "1";
  }
}

function updateKeyboardInput() {
  if (state.input.active) return;
  let x = 0;
  let y = 0;
  if (keys.has("ArrowLeft") || keys.has("a")) x -= 1;
  if (keys.has("ArrowRight") || keys.has("d")) x += 1;
  if (keys.has("ArrowUp") || keys.has("w")) y -= 1;
  if (keys.has("ArrowDown") || keys.has("s")) y += 1;
  const len = Math.hypot(x, y) || 1;
  state.input.x = x / len;
  state.input.y = y / len;
}

function updateFacingAndWalk(p, ix, iy, mag, dt) {
  if (mag > 0.08) {
    if (Math.abs(ix) > Math.abs(iy)) p.direction = ix < 0 ? 1 : 2;
    else p.direction = iy < 0 ? 3 : 0;
    p.walkClock += dt;
    if (p.walkClock > 0.12) {
      p.walkClock = 0;
      p.walkFrame = (p.walkFrame + 1) % 4;
    }
  } else {
    p.walkFrame = 0;
    p.walkClock = 0;
  }
}

function spawnInterval() {
  return clamp(0.5 - state.time / 850, 0.12, 0.5);
}

function spawnEnemyWavelet() {
  const minute = Math.floor(state.time / 60);
  const count = 1 + Math.floor(state.time / 55) + (Math.random() < Math.min(0.6, state.time / 240) ? 1 : 0);
  for (let i = 0; i < count; i += 1) spawnEnemy(minute);
}

function pickEnemyType() {
  const available = Object.entries(enemyTypes).filter(([, spec]) => state.time >= spec.unlockAt);
  const total = available.reduce((sum, [, spec]) => sum + spec.weight, 0);
  let roll = Math.random() * total;
  for (const [key, spec] of available) {
    roll -= spec.weight;
    if (roll <= 0) return key;
  }
  return "imp";
}

function spawnEnemy(minute) {
  const p = state.player;
  const typeKey = pickEnemyType();
  const spec = enemyTypes[typeKey];
  const angle = Math.random() * Math.PI * 2;
  const radius = 650 + Math.random() * 360;
  const scaling = 1 + state.time / 360;
  state.enemies.push({
    type: typeKey,
    x: clamp(p.x + Math.cos(angle) * radius, 30, 2970),
    y: clamp(p.y + Math.sin(angle) * radius, 30, 2970),
    r: spec.r,
    hp: spec.hp * scaling,
    maxHp: spec.hp * scaling,
    speed: spec.speed * (1 + minute * 0.035),
    baseSpeed: spec.speed,
    touchDamage: spec.touchDamage,
    xp: spec.xp,
    drawSize: spec.drawSize,
    direction: 0,
    walkFrame: Math.floor(Math.random() * 4),
    walkClock: Math.random() * 0.12,
    slowTimer: 0,
    dead: false
  });
}

function updateWeapons(dt) {
  const p = state.player;
  for (const [key, weapon] of Object.entries(p.weapons)) {
    if (!weapon.enabled) continue;
    weapon.cooldown -= dt;
    if (weapon.cooldown <= 0) {
      shootNearest(key);
      weapon.cooldown = projectileTypes[key].cooldown * p.cooldownMult;
    }
  }
}

function shootNearest(typeKey) {
  const p = state.player;
  const spec = projectileTypes[typeKey];
  let target = null;
  let best = Infinity;
  for (const enemy of state.enemies) {
    const dist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
    if (dist < best) {
      best = dist;
      target = enemy;
    }
  }
  if (!target || best > 760) return;
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  const angle = Math.atan2(dy, dx);
  state.bolts.push({
    type: typeKey,
    x: p.x,
    y: p.y,
    startX: p.x,
    startY: p.y,
    vx: (dx / len) * spec.speed,
    vy: (dy / len) * spec.speed,
    angle,
    r: spec.radius,
    damage: spec.damage * p.damageMult,
    life: spec.life,
    maxLife: spec.life,
    returning: false,
    pierceLeft: spec.pierce,
    hitIds: new Set()
  });
}

function updateEnemies(dt) {
  const p = state.player;
  for (const enemy of state.enemies) {
    const dx = p.x - enemy.x;
    const dy = p.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const slowMult = enemy.slowTimer > 0 ? 0.55 : 1;
    enemy.x += (dx / dist) * enemy.speed * slowMult * dt;
    enemy.y += (dy / dist) * enemy.speed * slowMult * dt;
    enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
    updateEnemyWalk(enemy, dx, dy, dt);
    if (dist < p.r + enemy.r) {
      p.hp -= enemy.touchDamage * dt;
      enemy.x -= (dx / dist) * 52 * dt;
      enemy.y -= (dy / dist) * 52 * dt;
    }
  }
}

function updateEnemyWalk(enemy, dxToPlayer, dyToPlayer, dt) {
  if (Math.abs(dxToPlayer) > Math.abs(dyToPlayer)) enemy.direction = dxToPlayer < 0 ? 1 : 2;
  else enemy.direction = dyToPlayer < 0 ? 3 : 0;
  enemy.walkClock += dt;
  if (enemy.walkClock > 0.14) {
    enemy.walkClock = 0;
    enemy.walkFrame = (enemy.walkFrame + 1) % 4;
  }
}

function updateBolts(dt) {
  for (const bolt of state.bolts) {
    steerBolt(bolt, dt);
    bolt.x += bolt.vx * dt;
    bolt.y += bolt.vy * dt;
    bolt.life -= dt;
    for (const enemy of state.enemies) {
      if (enemy.dead || bolt.hitIds.has(enemy)) continue;
      if (Math.hypot(enemy.x - bolt.x, enemy.y - bolt.y) > enemy.r + bolt.r) continue;
      const spec = projectileTypes[bolt.type];
      applyWeaponHit(enemy, bolt);
      bolt.hitIds.add(enemy);
      spark(enemy.x, enemy.y, spec.color);
      spawnImpact(enemy.x, enemy.y, bolt.type);
      applySpecialEffect(bolt, enemy);
      if (bolt.pierceLeft > 0) bolt.pierceLeft -= 1;
      else {
        bolt.life = 0;
        break;
      }
    }
  }
}

function steerBolt(bolt, dt) {
  const spec = projectileTypes[bolt.type];
  if (spec.behavior !== "boomerang") return;
  const age = bolt.maxLife - bolt.life;
  if (age >= spec.returnAfter) bolt.returning = true;
  if (!bolt.returning) {
    bolt.angle += 3.8 * dt;
    return;
  }
  const dx = state.player.x - bolt.x;
  const dy = state.player.y - bolt.y;
  const dist = Math.hypot(dx, dy) || 1;
  const desiredVx = (dx / dist) * spec.speed;
  const desiredVy = (dy / dist) * spec.speed;
  const mix = clamp(spec.turnRate * dt, 0, 1);
  bolt.vx += (desiredVx - bolt.vx) * mix;
  bolt.vy += (desiredVy - bolt.vy) * mix;
  bolt.angle = Math.atan2(bolt.vy, bolt.vx);
  if (dist < 34 && age > spec.returnAfter + 0.2) bolt.life = 0;
}

function applyWeaponHit(enemy, bolt) {
  const spec = projectileTypes[bolt.type];
  enemy.hp -= bolt.damage;
  enemy.slowTimer = Math.max(enemy.slowTimer, spec.slow);
  if (enemy.hp <= 0) killEnemy(enemy);
}

function applySpecialEffect(bolt, hitEnemy) {
  const spec = projectileTypes[bolt.type];
  if (spec.behavior === "explode") {
    damageEnemiesInRadius(hitEnemy.x, hitEnemy.y, spec.explosionRadius, spec.explosionDamage * state.player.damageMult, 0, spec.color, hitEnemy);
    ringBurst(hitEnemy.x, hitEnemy.y, spec.explosionRadius, spec.color, 18);
  }
  if (spec.behavior === "frost_burst") {
    damageEnemiesInRadius(hitEnemy.x, hitEnemy.y, spec.frostRadius, spec.frostDamage * state.player.damageMult, spec.slow, spec.color, hitEnemy);
    ringBurst(hitEnemy.x, hitEnemy.y, spec.frostRadius, spec.color, 14);
  }
}

function damageEnemiesInRadius(x, y, radius, damage, slow, color, excludeEnemy) {
  for (const enemy of state.enemies) {
    if (enemy.dead || enemy === excludeEnemy) continue;
    const dist = Math.hypot(enemy.x - x, enemy.y - y);
    if (dist > radius + enemy.r) continue;
    enemy.hp -= damage;
    enemy.slowTimer = Math.max(enemy.slowTimer, slow);
    spark(enemy.x, enemy.y, color);
    if (enemy.hp <= 0) killEnemy(enemy);
  }
}

function ringBurst(x, y, radius, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count;
    const speed = radius * 1.4;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color,
      life: 0.28,
      size: 4
    });
  }
}

function updateGems(dt) {
  const p = state.player;
  for (const gem of state.gems) {
    const dx = p.x - gem.x;
    const dy = p.y - gem.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < 132) {
      gem.x += (dx / dist) * 420 * dt;
      gem.y += (dy / dist) * 420 * dt;
    }
    gem.life -= dt;
    if (dist < p.r + 12) {
      gem.dead = true;
      gainXp(gem.value);
    }
  }
}

function updateParticles(dt) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
}

function killEnemy(enemy) {
  enemy.dead = true;
  state.kills += 1;
  state.gems.push({ x: enemy.x, y: enemy.y, value: enemy.xp, life: 35 });
  spark(enemy.x, enemy.y, "#9cffd0");
}

function gainXp(amount) {
  const p = state.player;
  p.xp += amount;
  if (p.xp >= p.nextXp) {
    p.xp -= p.nextXp;
    p.level += 1;
    p.nextXp = Math.floor(p.nextXp * 1.35 + 4);
    p.hp = Math.min(p.maxHp, p.hp + 16);
    showUpgradeOptions();
  }
}

function showUpgradeOptions() {
  const options = buildUpgradeOptions();
  upgradeOptions.innerHTML = "";
  for (const option of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.upgrade = option.key;
    button.textContent = option.label;
    upgradeOptions.appendChild(button);
  }
  state.levelChoice = true;
  levelUp.classList.remove("hidden");
}

function buildUpgradeOptions() {
  const p = state.player;
  const lockedWeapons = Object.entries(p.weapons)
    .filter(([, weapon]) => !weapon.enabled)
    .map(([key]) => ({ key: `unlock:${key}`, label: `解鎖 ${projectileTypes[key].label}：${projectileTypes[key].description}` }));
  const basics = [
    { key: "fireRate", label: "全武器攻擊速度 +14%" },
    { key: "damage", label: "全武器傷害 +22%" },
    { key: "speed", label: "移動速度 +10%" },
    { key: "maxHp", label: "最大生命 +20" }
  ];
  const pool = [...lockedWeapons, ...basics].sort(() => Math.random() - 0.5);
  return pool.slice(0, 3);
}

function applyUpgrade(key) {
  const p = state.player;
  if (key.startsWith("unlock:")) {
    const weaponKey = key.split(":")[1];
    p.weapons[weaponKey].enabled = true;
    p.weapons[weaponKey].cooldown = 0.15;
    return;
  }
  if (key === "fireRate") p.cooldownMult *= 0.86;
  if (key === "damage") p.damageMult *= 1.22;
  if (key === "speed") p.speed *= 1.1;
  if (key === "maxHp") {
    p.maxHp += 20;
    p.hp = Math.min(p.maxHp, p.hp + 24);
  }
}

function spark(x, y, color) {
  for (let i = 0; i < 8; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 90;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color,
      life: 0.25 + Math.random() * 0.3,
      size: 3
    });
  }
}

function spawnImpact(x, y, typeKey) {
  state.particles.push({
    x,
    y,
    vx: 0,
    vy: 0,
    color: projectileTypes[typeKey].color,
    life: 0.18,
    size: 18,
    impactType: typeKey
  });
}

function draw() {
  const p = state.player;
  ctx.clearRect(0, 0, state.viewW, state.viewH);
  state.camera.x = p.x - state.viewW / 2;
  state.camera.y = p.y - state.viewH / 2;

  drawBackground();
  drawWorld();
  drawHud();
}

function drawBackground() {
  const img = assets.map;
  if (!img.complete) {
    ctx.fillStyle = "#111621";
    ctx.fillRect(0, 0, state.viewW, state.viewH);
    return;
  }
  const tile = 1254;
  const startX = Math.floor(state.camera.x / tile) * tile;
  const startY = Math.floor(state.camera.y / tile) * tile;
  for (let y = startY; y < state.camera.y + state.viewH + tile; y += tile) {
    for (let x = startX; x < state.camera.x + state.viewW + tile; x += tile) {
      ctx.drawImage(img, Math.round(x - state.camera.x), Math.round(y - state.camera.y), tile, tile);
    }
  }
}

function drawWorld() {
  const items = [
    ...state.gems.map((item) => ({ kind: "gem", item, y: item.y })),
    ...state.enemies.map((item) => ({ kind: "enemy", item, y: item.y })),
    { kind: "player", item: state.player, y: state.player.y },
    ...state.bolts.map((item) => ({ kind: "bolt", item, y: item.y })),
    ...state.particles.map((item) => ({ kind: "particle", item, y: item.y }))
  ].sort((a, b) => a.y - b.y);

  for (const entry of items) {
    if (entry.kind === "gem") drawGem(entry.item);
    if (entry.kind === "enemy") drawEnemy(entry.item);
    if (entry.kind === "player") drawPlayer(entry.item);
    if (entry.kind === "bolt") drawBolt(entry.item);
    if (entry.kind === "particle") drawParticle(entry.item);
  }
}

function screenX(x) {
  return x - state.camera.x;
}

function screenY(y) {
  return y - state.camera.y;
}

function drawPlayer(p) {
  const x = screenX(p.x);
  const y = screenY(p.y);
  drawShadow(x, y + 20, 23, 10);
  drawSheetFrame(assets.playerWalk, 4, 4, p.walkFrame, p.direction, x, y - 8, 58, 58);
}

function drawEnemy(enemy) {
  const x = screenX(enemy.x);
  const y = screenY(enemy.y);
  drawShadow(x, y + enemy.r * 0.72, enemy.r, enemy.r * 0.45);
  drawSheetFrame(
    assets.enemies[enemy.type],
    4,
    4,
    enemy.walkFrame,
    enemy.direction,
    x,
    y - 5,
    enemy.drawSize,
    enemy.drawSize
  );
  if (enemy.hp < enemy.maxHp) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(x - 18, y - enemy.drawSize * 0.52, 36, 4);
    ctx.fillStyle = "#db4638";
    ctx.fillRect(x - 18, y - enemy.drawSize * 0.52, 36 * clamp(enemy.hp / enemy.maxHp, 0, 1), 4);
  }
}

function drawBolt(bolt) {
  const spec = projectileTypes[bolt.type];
  const x = screenX(bolt.x);
  const y = screenY(bolt.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bolt.angle);
  if (spec.behavior === "boomerang") ctx.rotate((bolt.maxLife - bolt.life) * 9);
  drawSheetFrameAtOrigin(assets.projectiles, 4, 2, spec.spriteCol, 0, 0, 0, spec.drawSize, spec.drawSize);
  ctx.restore();
}

function drawGem(gem) {
  const x = screenX(gem.x);
  const y = screenY(gem.y);
  ctx.fillStyle = "#43d9ff";
  ctx.strokeStyle = "#0c4264";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 9);
  ctx.lineTo(x + 8, y);
  ctx.lineTo(x, y + 9);
  ctx.lineTo(x - 8, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawParticle(particle) {
  ctx.globalAlpha = clamp(particle.life * 4, 0, 1);
  if (particle.impactType) {
    const spec = projectileTypes[particle.impactType];
    drawSheetFrame(assets.projectiles, 4, 2, spec.spriteCol, 1, screenX(particle.x), screenY(particle.y), 38, 38);
  } else {
    ctx.fillStyle = particle.color;
    ctx.fillRect(screenX(particle.x), screenY(particle.y), particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
}

function drawShadow(x, y, rx, ry) {
  ctx.fillStyle = "rgba(0,0,0,0.36)";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSheetFrame(img, cols, rows, col, row, cx, cy, dw, dh) {
  ctx.save();
  ctx.translate(cx, cy);
  drawSheetFrameAtOrigin(img, cols, rows, col, row, 0, 0, dw, dh);
  ctx.restore();
}

function drawSheetFrameAtOrigin(img, cols, rows, col, row, cx, cy, dw, dh) {
  if (!img.complete || img.naturalWidth === 0) return;
  const fw = img.naturalWidth / cols;
  const fh = img.naturalHeight / rows;
  ctx.drawImage(
    img,
    col * fw,
    row * fh,
    fw,
    fh,
    cx - dw / 2,
    cy - dh / 2,
    dw,
    dh
  );
}

function drawHud() {
  const p = state.player;
  timerEl.textContent = formatTime(state.time);
  levelEl.textContent = `Lv ${p.level}`;
  killsEl.textContent = `Kills ${state.kills}`;
  hpBar.style.transform = `scaleX(${clamp(p.hp / p.maxHp, 0, 1)})`;
  xpBar.style.transform = `scaleX(${clamp(p.xp / p.nextXp, 0, 1)})`;

  if (state.paused) centerText("PAUSED");
  if (!state.ready) centerText("LOADING");
  if (state.over) centerText("GAME OVER");
}

function centerText(text) {
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.fillRect(0, state.viewH / 2 - 34, state.viewW, 68);
  ctx.fillStyle = "#f6ead0";
  ctx.font = "800 28px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text, state.viewW / 2, state.viewH / 2 + 10);
  ctx.textAlign = "left";
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, "0");
  const s = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

setTimeout(() => (toast.style.opacity = "0"), 3600);
