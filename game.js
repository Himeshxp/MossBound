const W = 576,
  H = 324,
  T = 18,
  clamp = Phaser.Math.Clamp;
let state = "menu",
  level = 0,
  m,
  p,
  blocks,
  mobs,
  loot,
  cam,
  time = 0,
  t = 0,
  keys,
  buffer = 0,
  particles = [],
  score,
  shards,
  checkpoint,
  buttons = [],
  back;
// Set to false before release to remove both testing features.
const testing = true;
let save = {};
try {
  save = JSON.parse(localStorage.mossbound || "{}") || {};
} catch {}
save.wallet ??= 0;
save.hero ??= 0;
save.weapon ??= null;
save.fireRanks ??= [0, 0, 0, 0];
save.autoFire ??= true;
save.volume ??= 8;
save.music ??= 6;
save.showFPS ??= false;
save.lite ??= typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
save.skin ??= 0;
save.mode ??= 0;
save.owned ??= ["hero0", "skin0"];
save.upgrades ??= [0, 0, 0];
for (let i = 0; i < 6; i++) save.upgrades[i] ??= 0;
save.records ??= [];
save.outfits ??= {};
save.outfits[save.hero] = save.skin;
save.scores ??= [];
save.recordNames ??= [];
save.stageNames ??= [];
save.training ??= {};
if (!heroes[save.hero]) {
  save.hero = 0;
  save.skin = save.outfits[0] || 0;
}
if (save.run?.hero != null && !heroes[save.run.hero]) save.run.hero = 0;
save.totalKills ??= save.run?.stats?.kills ?? 0;
if (!save.player) {
  const names = ["MOSS", "PINE", "EMBER", "CLOVER", "ACORN", "BIRCH"];
  save.player =
    names[Math.floor(Math.random() * names.length)] + Math.floor(1000 + Math.random() * 9000);
  persist();
}
let build;
save.open = Math.max(
  save.open || 0,
  save.level || 0,
  save.best1 != null ? 2 : save.best0 != null ? 1 : 0,
);
// Older saves had one checkpoint and no separate coin wallet.
if (save.run === undefined && Number.isInteger(save.flag) && maps[save.flag]) {
  const i = save.flag;
  const coins = save.score || 0;
  save.wallet += coins;
  save.run = {
    mode: 1,
    level: i,
    hp: 3,
    checkpoint: true,
    flag: save.court ? 157 : maps[i].flag,
    score: coins,
    chest: save.chest,
    shards: save.shards,
    items: save.items,
    kills: save.kills,
    stats: {
      origin: i,
      seconds: save.stats?.seconds || 0,
      kills: save.stats?.kills || 0,
      coins,
      gems: save.shards || 0,
      clears: 0,
      rare: -1,
    },
  };
}
if (testing && !save.testGrant) {
  save.wallet += 1_000_000;
  save.testGrant = true;
  persist();
}
let theme = 0,
  shots,
  boss,
  chest,
  notice,
  noticeTime,
  stats,
  keyboardFocus = false,
  focusIndex = 0,
  lastScreen;
function notifyPlayer(message) {
  notice = message;
  noticeTime = 2.3;
}
function persist() {
  try {
    localStorage.mossbound = JSON.stringify(save);
  } catch {}
}
function floorAt(x) {
  return m.land.find(([a, y, w]) => x >= a && x < a + w)[1];
}
function start(i, resume = false, carry = false) {
  const old = resume ? save.run : null;
  if (!carry) {
    mode = old?.mode ?? save.mode ?? 1;
    stats = old
      ? { ...old.stats }
      : {
          seconds: 0,
          kills: 0,
          coins: 0,
          gems: 0,
          clears: 0,
          origin: i,
          rareType: Math.random() < 0.5 ? 4 : 5,
          rare: Math.random() < 0.28 ? i + Math.floor(Math.random() * Math.min(3, maps.length - i)) : -1,
        };
  }
  stats.revives ??= 0;
  stats.player ??= save.player || "GUEST";
  if (old?.hero != null) {
    save.hero = old.hero;
    save.skin = save.outfits[old.hero] || 0;
  }
  build = heroStats(save.hero);
  // Old saves counted hearts. Convert their remaining fraction to combined durability.
  const legacy = old && old.shield == null;
  const remaining = legacy ? Math.ceil((old.hp * (build.hp + build.shield)) / 3) : 0;
  const hp = legacy ? Math.min(build.hp, remaining) : (old?.hp ?? (carry ? p.hp : build.hp));
  const shield = legacy
    ? Math.max(0, remaining - build.hp)
    : (old?.shield ?? (carry ? p.shield : build.shield));
  level = i;
  const warden = bossStages[mode].includes(i);
  const layout = i >= 3 && old?.items && !old.newRoute ? journeyStage(i - 3, true) : maps[i];
  m = { ...layout, warden, originalSpikes: layout.spikes, spikes: stageSpikes(layout, mode) };
  // The late stages share a flat 25-tile landing, long enough for a full arena.
  if (warden) m.end = 182;
  else if (i === 2) m.end = 166;
  theme = m.theme ?? i;
  outside = null;
  time = cam = buffer = noticeTime = 0;
  particles = [];
  shots = [];
  raid = null;
  raidAt = 5 + Math.random() * 4;
  checkpoint = !!old?.checkpoint;
  if (checkpoint && i !== 1) m.flag = old.flag;
  chest = !!old?.chest;
  boss = m.warden ? makeBoss() : null;
  score = old?.score || 0;
  shards = old?.shards || 0;
  buildStage();
  for (const id of old?.items || []) if (loot[id]) loot[id].dead = true;
  for (const id of old?.broken || []) if (mobs[id]?.elite) mobs[id].hp = 10;
  for (const [id, hp] of old?.wounds || []) if (mobs[id]) mobs[id].hp = hp;
  for (const id of old?.kills || []) if (mobs[id]) mobs[id].dead = true;
  if (old?.defeated && boss) boss.hp = 0;
  respawn(hp, shield);
  if (boss && old?.bossHP != null) boss.hp = old.bossHP;
  state = "play";
  arrival = { at: t, revived: false };
  if (!carry) fx("start");
  save.level = i;
  saveRun();
}
function respawn(hp, shield) {
  resetWeapon();
  shots = [];
  buffer = 0;
  raid = null;
  if (boss?.hp) boss = makeBoss();
  const x = checkpoint ? m.flag : 3;
  p = {
    x: x * T,
    y: floorAt(x) * T,
    v: 0,
    u: 0,
    hp: Math.min(hp, build.hp),
    face: 1,
    grace: 0.1,
    stride: 0,
    touchJump: false,
    safe: 0.85,
    shield: Math.min(shield, build.shield),
    barrier: 0,
    frost: 0,
    magnet: 0,
    air: save.open > 0,
    stun: 0,
    spring: 0,
  };
  cam = clamp(p.x - 170, 0, (m.end + 4) * T - W);
}
function burst(x, y, c, n = 10) {
  if (save.lite) n = Math.ceil(n / 2);
  for (let i = 0; i < n; i++)
    particles.push({
      x,
      y,
      c,
      u: Math.random() * 110 - 55,
      v: -Math.random() * 110,
      life: 0.2 + Math.random() * 0.4,
    });
}
function hurt(fall = false, spike = false, bonus = 0) {
  if (state !== "play" || (!fall && (p.safe > 0 || p.barrier > 0))) return;
  fx("hit");
  const damage = mode === 3 ? p.hp + p.shield : damageByMode[mode] + bonus;
  const absorbed = Math.min(p.shield, damage);
  p.shield -= absorbed;
  p.hp = Math.max(0, p.hp - (damage - absorbed));
  burst(p.x, p.y - 10, absorbed ? "#5bdfff" : "#ff8660");
  if (!p.hp) return beginDefeat();
  if (fall || (spike && mode >= 1)) {
    respawn(p.hp, p.shield);
    notifyPlayer(checkpoint ? "BACK AT CHECKPOINT" : "BACK AT STAGE START");
  } else {
    p.stun = 0.13;
    p.grace = 0;
    p.safe = [1.55, 1.05, 0.7, 0.4][mode];
    p.u = -p.face * 150;
    p.v = -222;
    p.ground = null;
  }
  saveRun();
}
function step(d) {
  time += d;
  stats.seconds += d;
  noticeTime -= d;
  p.stun -= d;
  p.spring -= d;
  p.safe -= d;
  p.barrier -= d;
  p.magnet -= d;
  p.frost -= d;
  if (!outside) airAttack(d);
  if (state !== "play") return;
  buffer -= d;
  p.grace -= d;
  for (let b of blocks)
    if (b.lift) {
      let f = (1 - Math.cos(time * 1.65)) / 2,
        x = b.a + b.dx * f,
        y = b.b + b.dy * f;
      if (p.ground === b) {
        p.x += x - b.x;
        p.y += y - b.y;
      }
      b.prev = p.ground === b ? y : b.y;
      b.x = x;
      b.y = y;
    }
  let dir =
    +(keys.RIGHT.isDown || keys.D.isDown || touchHeld("right")) -
    +(keys.LEFT.isDown || keys.A.isDown || touchHeld("left"));
  const walking = touchHeld("right") || touchHeld("left");
  p.stride = walking && dir === p.face ? p.stride + d : 0;
  const sprint = keys.SHIFT.isDown ? 1 : clamp((p.stride - 0.25) / 0.24, 0, 1);
  const speed = build.speed * (0.8 + sprint * 0.2);
  if (dir) p.face = dir;
  const accel = p.ground ? (dir ? 2020 : save.hero === 4 ? 4100 : 2450) : dir ? 1480 : 1030;
  if (p.stun <= 0) p.u += clamp(dir * speed - p.u, -d * accel, d * accel);
  if (p.v >= 0 && buffer <= 0) p.touchJump = false;
  const held = p.touchJump || keys.SPACE.isDown || keys.W.isDown || keys.UP.isDown || touchHeld("jump");
  if (
    buffer > 0 &&
    p.grace <= 0 &&
    p.air &&
    p.stun <= 0 &&
    !(
      p.v > 0 && blocks.some((b) => p.x > b.x - 6 && p.x < b.x + b.w + 6 && b.y >= p.y && b.y - p.y < 12)
    )
  ) {
    p.air = false;
    p.v = save.hero === 8 ? -358 : -322;
    buffer = 0;
    fx("jump");
    burst(p.x, p.y, "#79efff", 14);
  }
  if (p.grace > 0 && buffer > 0) {
    p.v = -Math.sqrt(2240 * build.jump) - 1120 / 240;
    p.grace = buffer = 0;
    p.ground = null;
    fx("jump");
    burst(p.x, p.y, "#fff6ce", 5);
  }
  if (!held && p.spring <= 0 && p.v < -180) p.v += d * 1250;
  p.v = Math.min(540, p.v + 1120 * d);
  p.x = clamp(p.x + p.u * d, 7, outside ? W - 7 : (m.end + 3) * T);
  const overlap = (b) => p.x + 6 > b.x && p.x - 6 < b.x + b.w;
  for (let b of blocks)
    if (!b.thin && overlap(b) && p.y > b.y + 0.01 && p.y - 21 < b.y + b.h) {
      p.x = p.x < b.x + b.w / 2 ? b.x - 6 : b.x + b.w + 6;
      p.u = 0;
    }
  let last = p.y;
  p.y += p.v * d;
  if (p.y < 24) {
    p.y = 24;
    p.v = 0;
  }
  p.ground = null;
  for (let b of blocks)
    if (overlap(b)) {
      if (last <= (b.prev ?? b.y) + 0.01 && p.y >= b.y && p.v >= 0) {
        if (p.v > 330) burst(p.x, b.y, "#ffedbc", 6);
        p.y = b.y;
        p.ground = b;
        p.v = 0;
        p.grace = (save.hero === 3 ? 0.19 : 0.115) + [0.06, 0.025, 0, 0][mode];
        p.air = save.open > 0;
        p.spring = 0;
      } else if (!b.thin && last - 21 >= b.y + b.h && p.y - 21 < b.y + b.h) {
        p.y = b.y + b.h + 21;
        p.v = 0;
      }
    }
  if (p.y > 345) return hurt(true);
  interact();
  for (let [x, y, n] of m.spikes)
    if (p.x > x * T && p.x < (x + n) * T && p.y > y * T - 10 && p.y < y * T + 15) hurt(false, true);
  if (state !== "play") return;
  advanceWeapon(d);
  combat(d * [0.76, 0.9, 1, 1][mode] * (p.frost > 0 ? 0.4 : 1), last, held);
  if (state !== "play") return;
  for (const o of loot) {
    if (o.dead || Math.abs(o.x - p.x) > 160 || (o.type === 3 && p.hp >= build.hp)) continue;
    const radius =
      o.type === 0
        ? p.magnet > 0
          ? save.hero === 6
            ? 158
            : 100
          : save.hero === 0
            ? 28
            : save.hero === 6
              ? 24
              : 19
        : 19;
    const reach = radius + (o.type === 0 ? save.upgrades[4] * 4 : 0);
    if (Math.hypot(o.x - p.x, o.y - p.y + 11) >= reach) continue;
    o.dead = true;
    burst(o.x, o.y, "#ffdc59", 6);
    fx(o.type ? "item" : "coin");
    if (!o.type) earn(1);
    if (o.type === 1) {
      shards++;
      stats.gems++;
      earn(5);
    }
    if (o.type === 2) {
      p.barrier = barrierDuration();
      notifyPlayer("TEMPORARY BARRIER");
    }
    if (o.type === 3) {
      p.hp = Math.min(build.hp, p.hp + 30 + 5 * save.upgrades[3]);
      notifyPlayer("HP RESTORED");
    }
    if (o.type === 5) {
      p.frost = duration(2);
      notifyPlayer("RARE   FROST SLOWS FOES");
    }
    if (o.type === 4) {
      p.magnet = duration(1);
      notifyPlayer("RARE   COIN STORM");
    }
  }
  if (outside) return;
  if (mode < 2) {
    const court = level === 2 ? 157 : 162;
    if (m.warden && m.flag !== court && p.x >= court * T) {
      m.flag = court;
      checkpoint = false;
    }
    if (!checkpoint && p.x >= m.flag * T) {
      checkpoint = true;
      notifyPlayer("CHECKPOINT SAVED   HP UNCHANGED");
      fx("bell");
      saveRun();
    }
  }
  if (p.x >= m.end * T && p.ground && !boss?.hp) completeStage();
  cam += (clamp(p.x - 243 + p.u * 0.19, 0, (m.end + 4) * T - W) - cam) * (1 - Math.exp(-7 * d));
}
function action(k) {
  if (launchAt >= 0 || state === "dying" || waitingForResults()) return;
  if (k === "M") mute();
  else if (k === "R" && ["play", "pause"].includes(state)) start(stats.origin);
  else if (k === "I" && ["menu", "modes"].includes(state)) state = "info";
  else if (k === "F") fullscreen();
  else if (k === "ESC" || k === "P") {
    if (state === "between" || state === "revive" || waitingForResults()) return;
    if (state === "play") {
      state = "pause";
      saveRun();
    } else if (state === "pause") state = "play";
    else if (state === "reset") state = "profile";
    else if (state === "info") state = "modes";
    else if (state === "help") state = "settings";
    else if (state === "training" || state === "armory") state = "shop";
    else if (state === "settings") state = back;
    else state = "menu";
  } else if (state === "play") {
    if (["SPACE", "UP", "W"].includes(k)) buffer = 0.14;
    if (k === "E") useDoor();
  } else {
    const options = buttons.filter((b) => b.option);
    if (!options.length) return;
    if (["DOWN", "RIGHT", "S", "D", "UP", "LEFT", "W", "A"].includes(k)) {
      const sign = ["DOWN", "RIGHT", "S", "D"].includes(k) ? 1 : -1;
      keyboardFocus = true;
      focusIndex = (focusIndex + options.length + sign) % options.length;
    } else if (["ENTER", "SPACE"].includes(k)) options[focusIndex]?.run();
  }
}
let ctx, tex;
function buildStage() {
  blocks = [...m.land, ...m.lifts].map(([x, y, w, h], j) => {
    let lift = j >= m.land.length;
    return {
      x: x * T,
      y: y * T,
      w: lift ? 72 : w * T,
      h: lift ? 10 : (h || 18) * T,
      lift,
      thin: lift || h === 1,
      a: x * T,
      b: y * T,
      dx: w * T,
      dy: h * T,
    };
  });
  mobs = m.mobs.map(([x, y, r, fly], id) => ({
    x: x * T,
    y: y * T,
    a: x * T,
    b: y * T,
    r: r * T,
    age: 0,
    ready: 0.5,
    face: -1,
    stun: 0,
    elite: !fly && id > 0 && (level > 0 || id === 5 || id === 7 || id === 9) && y < 15,
    fly,
    id,
  }));
  for (const e of mobs) e.hp = e.maxHP = e.elite ? 50 : e.fly === 3 ? 40 : 20;
  loot = [];
  function item(x, y, type) {
    loot.push({ x: (x + 0.5) * T, y: y * T, type });
  }
  m.trails.forEach(([x, y, n]) => {
    for (let i = 0; i < n; i++) item(x + i, y, 0);
  });
  m.gems.forEach((v) => item(...v, 1));
  // Retain the original item indices for saved games, but only expose selected stars.
  m.buffs.forEach((v, i) => {
    item(...v, 2);
    if (i !== Math.floor(m.buffs.length / 2) && !(mode === 0 && i === 0)) loot.at(-1).dead = true;
  });
  if (outside) return;
  // Low trails reward grounded routes, with space around spikes.
  for (const [a, y, w] of m.land)
    for (let x = a + 1; x < a + w - 1; x += 2) {
      if (
        x >= 5 &&
        !m.originalSpikes.some(([sx, sy, n]) => sy === y && x >= sx && x < sx + n) &&
        !loot.some((o) => Math.abs(o.x - (x + 0.5) * T) < 12 && Math.abs(o.y - (y - 1) * T) < 15)
      )
        item(x, y - 1, 0);
    }
  // Lift low coins above moved hazards so they still trace a safe arc.
  for (const o of loot)
    if (
      o.type === 0 &&
      m.spikes.some(
        ([x, y, n]) => o.x >= (x - 0.25) * T && o.x <= (x + n + 0.25) * T && o.y === (y - 1) * T,
      )
    )
      o.y -= T;
  if (mode < 3) {
    const healX = level === 2 ? 98 : level === 1 ? 93 : m.flag - 3;
    item(healX, floorAt(healX) - 1, 3);
    if (mode === 0 || mode === 1) item(m.end - 2, floorAt(m.end) - 1, 3);
    if (mode === 0) {
      const rest = m.land.find(
        ([x, y, w, h]) =>
          x > m.flag / 3 &&
          x < m.flag &&
          !h &&
          w >= 5 &&
          !m.spikes.some(([a, b, n]) => b === y && a < x + 3 && a + n > x),
      );
      if (rest) item(rest[0] + 1, rest[1] - 1, 3);
      else item(5, floorAt(5) - 1, 3);
    }
  }
  if (stats.rare === level) item(7, floorAt(7) - 2, stats.rareType ?? 4);
}

function create() {
  tex = this.textures.createCanvas("screen", W, H);
  ctx = tex.context;
  ctx.imageSmoothingEnabled = false;
  this.add.image(0, 0, "screen").setOrigin(0);

  keys = this.input.keyboard.addKeys("UP,LEFT,RIGHT,W,A,D,SHIFT,SPACE,ESC,P,R,M,ENTER");
  window.addEventListener("pagehide", () => {
    if (state === "play") saveRun();
  });
  this.game.events.on("blur", () => {
    if (state === "between") return;
    if (state === "play") {
      state = "pause";
      saveRun();
    }
  });
  window.addEventListener("keydown", (e) => {
    unlock();
    if (state === "name") return typeName(e);
    if (!e.repeat)
      action(e.code.replace("Key", "").replace("Arrow", "").replace("Escape", "Esc").toUpperCase());
  });
  touchUI = matchMedia("(pointer: coarse)").matches;
  this.input.addPointer(3);
  this.input.on("pointerup", (q) => fingers.delete(q.id));
  this.input.on("pointerupoutside", (q) => fingers.delete(q.id));
  this.input.on("pointermove", () => (keyboardFocus = false));
  this.input.on("pointerdown", (q) => {
    keyboardFocus = false;
    unlock();
    if (q.wasTouch) touchUI = true;
    if (!q.wasTouch && q.button !== 0) return;
    const button = buttons.find((b) => b.hit(q));
    if (launchAt >= 0) return;
    if (button) button.run();
    else if (state === "play" && q.wasTouch) pressPad(q);
    else if (state === "play" && q.x >= 0 && q.x < W && q.y >= 0 && q.y < H) attack();
  });
}
function update(_, ms) {
  let d = Math.min(0.05, ms / 1000);
  t += d;
  updatePads();
  progress(d);
  for (let left = d; left > 0 && state === "play"; left -= 1 / 120) step(Math.min(left, 1 / 120));
  if (state === "play" || state === "dying")
    particles = particles.filter((o) => {
      o.x += o.u * d;
      o.y += o.v * d;
      o.v += 300 * d;
      return (o.life -= d) > 0;
    });
  music();
  buttons = [];
  if (lastScreen !== state) {
    focusIndex = state === "modes" ? save.mode : 0;
    lastScreen = state;
  }
  draw(this.input.activePointer);
  if (save.showFPS) {
    panel(6, 65, 54, 15, ink);
    label(R(this.game.loop.actualFps) + " FPS", 33, 69, 1, "#87ffcd");
  }
  this.input.setDefaultCursor(
    buttons.some((b) => b.hit(this.input.activePointer)) ? "pointer" : "default",
  );
  tex.refresh();
}
new Phaser.Game({
  type: Phaser.CANVAS,
  width: W,
  height: H,
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: {
    create,
    update,
  },
});
