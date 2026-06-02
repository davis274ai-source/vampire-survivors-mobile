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

const assets = {
  map: loadImage("./assets/medieval-arena-base.png"),
  player: loadImage("./assets/player-knight.png")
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
    damage: 18,
    fireRate: 0.72,
    shotCooldown: 0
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
  img.onload = () => {
    if (assets.map.complete && assets.player.complete) state.ready = true;
  };
  return img;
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
    damage: 18,
    fireRate: 0.72,
    shotCooldown: 0
  });
  levelUp.classList.add("hidden");
  restartBtn.style.display = "none";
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

levelUp.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-upgrade]");
  if (!button) return;
  const p = state.player;
  if (button.dataset.upgrade === "fireRate") p.fireRate *= 0.82;
  if (button.dataset.upgrade === "damage") p.damage *= 1.25;
  if (button.dataset.upgrade === "speed") p.speed *= 1.12;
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

window.addEventListener("keydown", (event) => {
  const keyMap = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  if (!keyMap[event.key]) return;
  state.input.x += keyMap[event.key][0];
  state.input.y += keyMap[event.key][1];
});

window.addEventListener("keyup", () => {
  state.input.x = 0;
  state.input.y = 0;
});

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
  const len = Math.hypot(state.input.x, state.input.y) || 1;
  const ix = state.input.x / len;
  const iy = state.input.y / len;
  const mag = Math.min(1, Math.hypot(state.input.x, state.input.y));
  p.x = clamp(p.x + ix * p.speed * mag * dt, 80, 2920);
  p.y = clamp(p.y + iy * p.speed * mag * dt, 80, 2920);

  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnEnemy();
    const pressure = Math.min(0.82, state.time / 260);
    state.spawnTimer = 0.42 - pressure * 0.28;
  }

  p.shotCooldown -= dt;
  if (p.shotCooldown <= 0) {
    shootNearest();
    p.shotCooldown = p.fireRate;
  }

  for (const enemy of state.enemies) {
    const dx = p.x - enemy.x;
    const dy = p.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    enemy.x += (dx / dist) * enemy.speed * dt;
    enemy.y += (dy / dist) * enemy.speed * dt;
    if (dist < p.r + enemy.r) {
      p.hp -= enemy.touchDamage * dt;
      enemy.x -= (dx / dist) * 48 * dt;
      enemy.y -= (dy / dist) * 48 * dt;
    }
  }

  for (const bolt of state.bolts) {
    bolt.x += bolt.vx * dt;
    bolt.y += bolt.vy * dt;
    bolt.life -= dt;
    for (const enemy of state.enemies) {
      if (enemy.dead || Math.hypot(enemy.x - bolt.x, enemy.y - bolt.y) > enemy.r + bolt.r) continue;
      enemy.hp -= bolt.damage;
      bolt.life = 0;
      spark(enemy.x, enemy.y, "#ffd27a");
      if (enemy.hp <= 0) killEnemy(enemy);
      break;
    }
  }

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

  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }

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

function spawnEnemy() {
  const p = state.player;
  const angle = Math.random() * Math.PI * 2;
  const radius = 650 + Math.random() * 310;
  const tier = Math.min(3, Math.floor(state.time / 75));
  state.enemies.push({
    x: clamp(p.x + Math.cos(angle) * radius, 30, 2970),
    y: clamp(p.y + Math.sin(angle) * radius, 30, 2970),
    r: 18 + tier * 2,
    hp: 24 + tier * 18,
    speed: 76 + tier * 12 + Math.random() * 18,
    touchDamage: 13 + tier * 4,
    hue: 350 - tier * 24,
    dead: false
  });
}

function shootNearest() {
  const p = state.player;
  let target = null;
  let best = Infinity;
  for (const enemy of state.enemies) {
    const dist = Math.hypot(enemy.x - p.x, enemy.y - p.y);
    if (dist < best) {
      best = dist;
      target = enemy;
    }
  }
  if (!target || best > 720) return;
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  state.bolts.push({
    x: p.x,
    y: p.y,
    vx: (dx / len) * 590,
    vy: (dy / len) * 590,
    r: 7,
    damage: p.damage,
    life: 1.1
  });
}

function killEnemy(enemy) {
  enemy.dead = true;
  state.kills += 1;
  state.gems.push({ x: enemy.x, y: enemy.y, value: 1 + Math.floor(state.time / 90), life: 35 });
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
    state.levelChoice = true;
    levelUp.classList.remove("hidden");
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
      life: 0.25 + Math.random() * 0.3
    });
  }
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
  const img = assets.player;
  const x = screenX(p.x);
  const y = screenY(p.y);
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.ellipse(x, y + 20, 23, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  if (img.complete) {
    ctx.drawImage(img, x - 31, y - 46, 62, 62);
  } else {
    ctx.fillStyle = "#d8c27a";
    ctx.fillRect(x - 16, y - 24, 32, 42);
  }
}

function drawEnemy(enemy) {
  const x = screenX(enemy.x);
  const y = screenY(enemy.y);
  ctx.fillStyle = "rgba(0,0,0,0.34)";
  ctx.beginPath();
  ctx.ellipse(x, y + enemy.r * 0.75, enemy.r, enemy.r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `hsl(${enemy.hue}, 62%, 38%)`;
  ctx.strokeStyle = "#16070a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, enemy.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffd7cf";
  ctx.fillRect(x - 8, y - 4, 5, 5);
  ctx.fillRect(x + 3, y - 4, 5, 5);
}

function drawBolt(bolt) {
  const x = screenX(bolt.x);
  const y = screenY(bolt.y);
  ctx.fillStyle = "#ffd27a";
  ctx.shadowColor = "#ff9b32";
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(x, y, bolt.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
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
  ctx.globalAlpha = clamp(particle.life * 3, 0, 1);
  ctx.fillStyle = particle.color;
  ctx.fillRect(screenX(particle.x), screenY(particle.y), 3, 3);
  ctx.globalAlpha = 1;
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
