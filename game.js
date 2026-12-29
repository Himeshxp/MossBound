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
// The optional test tools are excluded from the hosted build.
const testing = typeof grantTestCoins === "function";
let save = {};
try {
  save = JSON.parse(localStorage.mossbound || "{}") || {};
} catch {}
initializeProfile(save);
function initializeProfile(save) {
save.guardianHistory = guardianHistory(save);
save.wallet ??= 0;
save.quests = normalizeQuests(save.quests, Date.now());
save.hero ??= 0;
save.weapon ??= null;
save.fireRanks = weapons.map((_,i)=>save.fireRanks?.[i] ?? 0);
save.weaponRanks = weapons.map((_,i)=>save.weaponRanks?.[i] ?? [0,0,0]);
save.autoFire ??= true;
save.volume ??= 8;
save.music ??= 6;
save.showFPS ??= false;
save.quality ??= save.lite ? 0 : 2;
if (!gameSizes.includes(save.gameSize)) save.gameSize=100;
delete save.lite;
save.reduceMotion ??= typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
save.contrast ??= false;
save.autoFull ??= true;
save.tips ??= true;
save.bindings ??= structuredClone(keyDefaults);
// Only migrate untouched phone presets. Keep player-edited positions and sizes.
if (!save.touchPads || (mobileScreen && !save.customPads &&
    JSON.stringify(save.touchPads)===JSON.stringify(defaultLayout(false)))) {
  save.touchPads = defaultLayout();
}
save.skin ??= 0;
save.mode ??= 0;
save.owned ??= ["hero0", "skin0"];
save.upgrades = normalizeGear(save.upgrades);
if (!Object.hasOwn(items,save.reserved)) delete save.reserved;
save.storedItems=Object.keys(items).filter(k=>k!==save.reserved && save.storedItems?.includes(k));
save.records ??= [];
initJournal(save);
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
}
if (!save.player) {
  state="agreement";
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
    },
  };
}
if (testing) grantTestCoins();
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
  if (state==="agreement") return;
  try {
    const serialized=JSON.stringify(save);
    if (typeof cloudSave!=="undefined" && cloudSave.active) cloudSave.saveAccount(serialized);
    else localStorage.mossbound=serialized;
  } catch {}
}
function floorAt(x) {
  return m.land.find(([a, y, w]) => x >= a && x < a + w)[1];
}
function start(i, resume = false, carry = false, rank = 0) {
  if (!carry && state !== "modes") preferFullscreen();
  const old = resume ? save.run : null;
  if (old?.pendingRecovery && old.stats?.endless) {
    state = "recovery";
    return;
  }
  if (!carry) {
    mode = activity ? 1 : (old?.mode ?? save.mode ?? 1);
    stats = old
      ? { ...old.stats }
      : {
          debug: state === "debug",
          prestige: !activity && state!=="debug" && i===0 && rank<=maxPrestige(mode) ? rank : 0,
          seconds: 0,
          kills: 0,
          coins: 0,
          gems: 0,
          clears: 0,
          origin: i,
          seed: activity?.seed ?? Math.floor(Math.random() * 4294967296),
        };
  }
  if (!carry) {
    stats.endless ??= mode === ENDLESS;
    stats.depth ??= Math.min(i + 1, 12);
    if (!activity) save.mode = stats.endless ? ENDLESS : mode;
    stats.slot ??= i;
    // Store the draw with the run. Older saves keep their original entrances.
    if (!old && !activity && !stats.endless && !stats.debug) {
      const random=runRandom(stats.seed,74000);
      const count=5+Math.floor(random()*3);
      stats.vaultStages=shuffled(maps.map((_,slot)=>slot),random).slice(0,count);
    }
    if (!old && !stats.endless && mode >= 2) {
      stats.order = routeOrder(stats.seed, i, false);
    }
  } else if (stats.endless) stats.depth++;
  else stats.slot++;
  if (activity) stats.slot=i;
  // Use the original tuning tables for both legs of an Endless run.
  if (stats.endless) mode = stats.depth % 3 === 1 ? 0 : 1;
  delete stats.rare;
  delete stats.rareType;
  stats.revives ??= 0;
  stats.stageDamaged = old ? (stats.stageDamaged ?? true) : false;
  stats.player = save.player || "GUEST";
  if (old?.hero != null) {
    save.hero = old.hero;
    save.skin = save.outfits[old.hero] || 0;
  }
  build = heroStats(save.hero);
  beginItems();
  // Old saves counted hearts. Convert their remaining fraction to combined durability.
  const legacy = old && old.shield == null;
  const remaining = legacy ? Math.ceil((old.hp * (build.hp + build.shield)) / 3) : 0;
  const hp = legacy ? Math.min(build.hp, remaining) : (old?.hp ?? (carry ? p.hp : build.hp));
  const shield = legacy
    ? Math.max(0, remaining - build.hp)
    : (old?.shield ?? (carry ? p.shield : build.shield));
  level = i;
  const warden = activity ? activity.arena : stats.endless ? stats.depth % 3 === 0 : bossStages[mode].includes(stats.slot);
  const layout = i >= 3 && old?.items && !old.newRoute ? journeyStage(i - 3, true) : maps[i];
  m = stats.seed == null || layout.legacy
    ? { ...layout, originalSpikes: layout.spikes, spikes: stageSpikes(layout, mode) }
    : runStage(i, stats, mode,activity?.route==="den");
  m.warden = warden;
  if(!isPractice()) walletEvent("stage",activity?5:runMode(),stats.endless?stats.depth:stats.slot,
    old?"resume":carry?"next":"start",save.hero,stats.prestige||0);
  m.condition = endlessCondition(stats);
  // Extend only this encounter. Keep the approach and checkpoint tiles intact.
  if (warden) {
    m.end = arenaStart(i)+arenaWidth+2;
    m.land=m.land.map(tile=>{
      const [x,y,w]=tile;
      return y===13 && x+w===186 ? [x,y,m.end+4-x] : tile;
    });
  }
  else if (i === 2 || i === 12) m.end = 166;
  theme = m.theme ?? i;
  outside = null;
  time = cam = buffer = noticeTime = 0;
  particles = [];
  hitLabels=[]; coinPulse=-1; impactPause=0;
  shots = [];
  raid = null;
  raidAt = 5 + Math.random() * 4;
  checkpoint = !!old?.checkpoint;
  if (checkpoint && i !== 1) m.flag = old.flag;
  chest = !!old?.chest;
  m.vaultHP=old?.vaultHP;
  boss = m.warden ? makeBoss() : null;
  score = old?.score || 0;
  stats.stagePaid = old?.score != null ? (old.stats.stagePaid ?? score) : 0;
  shards = old?.shards || 0;
  buildStage();
  for (const id of old?.items || []) if (loot[id]) loot[id].dead = true;
  for (const id of old?.broken || []) if (mobs[id]?.elite) mobs[id].hp = 10;
  for (const [id, hp] of old?.wounds || []) if (mobs[id]) mobs[id].hp = hp;
  for (const id of old?.kills || []) if (mobs[id]) mobs[id].dead = true;
  if (old?.defeated && boss) boss.hp = 0;
  respawn(hp, shield);
  if (boss && old?.bossHP != null) {
    // Preserve the remaining health fraction when boss health changes.
    const previousMax=old.bossMaxHP || boss.maxHP/2;
    boss.hp=Math.min(boss.maxHP, Math.round(old.bossHP*boss.maxHP/previousMax));
  }
  state = "play";
  arrival = { at: t, revived: false };
  if (!carry) fx("start");
  if (activity) prepareActivityStage();
  else if (!stats.endless) save.level = i;
  saveRun();
}
function canAirJump() {
  return save.open > 0 || (stats.endless && stats.depth > 1);
}
function respawn(hp, shield, recovery=false) {
  if (recovery) projectiles=[];
  else resetWeapon();
  shots = [];
  buffer = 0;
  raid = null;
  if (boss?.hp) boss = {...makeBoss(),hp:boss.hp};
  const x = checkpoint && !outside ? m.flag : 3;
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
    contactUntil: new WeakMap(),
    shield: Math.min(shield, build.shield),
    flapsUsed: 0,
    air: canAirJump(),
    stun: 0,
    spring: 0,
  };
  cam = clamp(p.x - 170, 0, (m.end + 4) * T - W);
}
let hitLabels=[],coinPulse=-1,impactPause=0;
function floatLabel(x,y,text,color,duration=0.48) {
  if (save.reduceMotion || !save.quality) return;
  if (hitLabels.length>=14) hitLabels.shift();
  hitLabels.push({x,y:Math.max(66,y),text,color,start:time,duration});
}
function burst(x, y, c, n = 10) {
  n = Math.ceil(n * (save.reduceMotion ? 0.12 : [0.18,0.55,1][save.quality]));
  if (particles.length >= [36,110,320][save.quality]) return;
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
// A direct hit briefly releases only that mob. Other bodies still block movement.
// Only trim inward movement: never shove the player into terrain or block retreat.
function blockContact(oldX, enemy, reach, height) {
  if (enemy===p.escapeMob && stats.seconds<p.escapeUntil) return;
  if (p.y <= enemy.y-height || p.y >= enemy.y+19) return;
  const side=Math.sign(enemy.x-oldX);
  if (!side || (p.x-oldX)*side<=0 || (enemy.x-p.x)*side>=reach) return;
  // Keep jump momentum so the player can clear the enemy as soon as
  // their feet pass its top, even when starting right beside it.
  p.x=oldX+side*Math.max(0,Math.abs(enemy.x-oldX)-reach);
  if (p.ground) p.u=0;
}
function hurt(fall = false, spike = false, bonus = 0, guardian = false, source = null, mobContact = false) {
  if (state !== "play") return;
  if (!fall && (p.safe>1e-8 || (source && p.contactUntil.get(source)>stats.seconds+1e-8))) return;
  stats.stageDamaged = true;
  fx("hit");
  const damage = mitigate(guardian ? [8,12,18,22][mode] : damageByMode[mode] + bonus, fall);
  const absorbed = fall ? 0 : Math.min(p.shield, damage);
  p.shield -= absorbed;
  p.hp = Math.max(0, p.hp - (damage - absorbed));
  burst(p.x, p.y - 10, absorbed ? "#5bdfff" : "#ff8660");
  if (!p.hp) return beginDefeat();
  if (fall || (spike && mode >= 1)) {
    respawn(p.hp, p.shield,true);
    notifyPlayer(checkpoint ? "BACK AT CHECKPOINT" : "BACK AT STAGE START");
  } else {
    if (mobContact) {
      p.escapeMob=source;
      p.escapeUntil=stats.seconds+0.5;
    }
    p.stun = mobContact ? 0.08 : 0.13;
    p.grace = 0;
    p.safe = guardian ? 0.5 : mobContact ? 0.32 : 0.22;
    if (source && !guardian) p.contactUntil.set(source,stats.seconds+0.6);
    const away = source && !spike ? Math.sign(p.x-source.x) : 0;
    p.u = (away || -p.face) * (mobContact ? 105 : 150);
    p.v = -222;
    p.ground = null;
  }
  saveRun();
}
function step(d) {
  if (boss?.victory > 0) {
    boss.victory = Math.max(0,boss.victory-d);
    if (activity && !boss.victory) return activityClear();
    const beat = Math.floor(boss.victory*6);
    if (beat !== boss.beat && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      boss.beat = beat;
      burst(boss.x + Math.sin(beat*4)*114, 85+beat*10, ["#ffcb43","#ff799e","#67ffec"][beat%3], 25);
    }
    return;
  }
  time += d;
  stats.seconds += d;
  noticeTime -= d;
  p.stun -= d;
  p.spring -= d;
  p.safe = Math.max(0,p.safe-d);
  tickItems(d);
  enterCourt();
  if (!activity && !inArena() && save.reserved) useReserved();
  if (!outside && !effects.freeze && !effects.cloak) airAttack(d);
  if (state !== "play") return;
  buffer -= d;
  p.grace -= d;
  const last = p.y, support = p.ground;
  for (let b of blocks)
    if (b.lift) {
      let f = (1 - Math.cos(time * 1.65)) / 2,
        x = b.a + b.dx * f,
        y = b.b + b.dy * f;
      if (p.ground === b) {
        p.x += x - b.x;
        p.y = y;
      }
      b.prev = b.y;
      b.x = x;
      b.y = y;
    }
  let dir =
    +(pad.right || keys.RIGHT.isDown || touchHeld("right")) -
    +(pad.left || keys.LEFT.isDown || touchHeld("left"));
  const walking = touchHeld("right") || touchHeld("left");
  p.stride = walking && dir === p.face ? p.stride + d : 0;
  const sprint = pad.run || keys.SHIFT.isDown ? 1 : clamp((p.stride - 0.25) / 0.24, 0, 1);
  const speed = build.speed * (effects.speed ? 1+limits.speed/100 : 1) * (0.8 + sprint * 0.2);
  if (dir) p.face = dir;
  const accel = p.ground ? (dir ? 2020 : save.hero === 4 ? 4100 : 2450) : dir ? 1480 : 1030;
  if (p.stun <= 0) p.u += clamp(dir * speed - p.u, -d * accel, d * accel);
  if (p.v >= 0 && buffer <= 0) p.touchJump = false;
  const held = pad.jump || p.touchJump || keys.SPACE.isDown || touchHeld("jump");
  if (
    buffer > 0 &&
    p.grace <= 0 &&
    (p.air || (effects.wings && p.flapsUsed<limits.flaps)) &&
    p.stun <= 0 &&
    !(
      p.v > 0 && blocks.some((b) => p.x > b.x - 6 && p.x < b.x + b.w + 6 && b.y >= p.y && b.y - p.y < 12)
    )
  ) {
    if (p.air) {
      p.air = false;
      p.v = save.hero === 8 ? -358 : -322;
    } else {
      p.flapsUsed++;
      p.v = -limits.lift;
      flashItem("flap",0.32);
    }
    buffer = 0;
    fx("jump");
    burst(p.x, p.y, "#79efff", 14);
  }
  if (p.grace > 0 && buffer > 0) {
    p.v = -Math.sqrt(2240 * build.jump * (effects.jump ? 1+limits.jump/100 : 1)) - 1120 / 240;
    if (effects.jump) burst(p.x,p.y,"#7dff99",13);
    p.grace = buffer = 0;
    p.ground = null;
    fx("jump");
    burst(p.x, p.y, "#fff6ce", 5);
  }
  if (!held && p.spring <= 0 && p.v < -180) p.v += d * 1250;
  const slow = p.v<0 ? 0 : effects.wings ? limits.wings : effects.feather ? limits.feather : save.hero===10 ? 12 : 0;
  const gravity = 1-slow/100;
  p.v = Math.min(540*gravity, p.v + 1120 * gravity * d);
  const oldX=p.x;
  p.x = clamp(p.x + p.u * d, 7, outside ? W - 7 : (m.end + 3) * T);
  if (!effects.cloak && boss?.active && !boss.dodge) {
    blockContact(oldX,boss,36,boss.open?40:boss.height);
  } else if (!effects.cloak && !inArena()) {
    for (const e of mobs) if (!e.dead) blockContact(oldX,e,e.half+5,e.height);
  }
  const overlap = (b) => p.x + 6 > b.x && p.x - 6 < b.x + b.w;
  for (let b of blocks)
    if (!b.thin && overlap(b) && Math.min(last, p.y) > b.y + 0.01 && p.y - 21 < b.y + b.h) {
      p.x = p.x < b.x + b.w / 2 ? b.x - 6 : b.x + b.w + 6;
      p.u = 0;
    }
  p.y += p.v * d;
  if (p.y < 24) {
    p.y = 24;
    p.v = 0;
  }
  p.ground = null;
  for (let b of blocks)
    if (overlap(b)) {
      // Sweep both surfaces from their pre-carry positions. Prefer stable support at ties.
      if (last <= (b.prev ?? b.y) + 0.01 && p.y >= b.y && p.v >= 0 &&
          (!p.ground || b.y < p.y || (b === support && b.y === p.y))) {
        if (p.v > 270) {
          const dust=particles.length;
          burst(p.x,b.y-2,"#ffedbc",p.v>420?10:5);
          for(let j=dust;j<particles.length;j++) {
            particles[j].v*=0.38;
            particles[j].u*=1.65;
            particles[j].life*=0.52;
          }
        }
        p.y = b.y;
        p.ground = b;
        p.v = 0;
        p.grace = (save.hero === 3 ? 0.19 : 0.115) + [0.06, 0.025, 0, 0][mode];
        p.flapsUsed = 0;
        p.air = canAirJump();
        p.spring = 0;
      } else if (!b.thin && last - 21 >= b.y + b.h && p.y - 21 < b.y + b.h) {
        p.y = b.y + b.h + 21;
        p.v = 0;
      }
    }
  if (p.y > 345) return hurt(true);
  interact();
  for (const spike of m.spikes) {
    if (Math.abs(p.x - (spike[0] + spike[2] / 2) * T) > spike[2]*T/2+13) continue;
    if (touchesHazard(hazardPose(m, spike, time), p)) {
      const before=p;
      hurt(false, true, 0, false, spike);
      if (before!==p) return;
      break;
    }
  }
  if (state !== "play") return;
  enterCourt();
  advanceWeapon(d);
  combat(d * [0.76, 0.9, 1, 1][mode], last, held);
  if (state !== "play") return;
  if (!inArena()) collectLoot(d);
  if (outside) return;
  if (!activity && mode < 2) {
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
  if (boss?.active) cam += (arenaCamera(boss)-cam)*(1-Math.exp(-6*d));
  else cam += (clamp(p.x - 243 + p.u * 0.19, 0, (m.end + 4) * T - W) - cam) * (1 - Math.exp(-7 * d));
}
function activateButton(button) {
  if (!button) return;
  const menu=state!=="play";
  const balance=save.wallet;
  button.run();
  if (menu && save.wallet===balance) fx("select");
}
function action(k) {
  if (launchAt >= 0 || state === "dying" || waitingForResults()) return;
  if (k === "M") mute();
  else if (k === "I" && state === "menu") choose(0);
  else if (k === "F") fullscreen();
  else if (k === "ESC" || k === "P") {
    if (state==="agreement") return;
    if (state==="terms" || state==="credits" || state==="contact") { state="settings"; return; }
    if (journalBack()) return;
    if (state === "between" || state === "recovery" || state === "revive" || waitingForResults()) return;
    if (state === "play") {
      state = "pause";
      saveRun();
    } else if (state === "pause") state = "play";
    else if (state === "itemDetail") state = "shop";
    else if (state === "reset") { if (!resetBusy) state = "profile"; }
    else if (["keyboard","layout","debug"].includes(state)) {
      captureKey = dragging = null;
      state = "settings";
    }
    else if (state === "tune") state = "armory";
    else if (state === "training" || state === "armory") state = "shop";
    else if (state === "settings") state = back;
    else state = "menu";
  } else if (state === "play") {
    if (["SPACE", "UP", "W"].includes(k)) buffer = 0.14;
    if (k === "E") useDoor();
    if (k === "FIRE") attack();
  } else {
    if (lastScreen && lastScreen!==state) return;
    const options = buttons.filter((b) => b.option);
    if (!options.length) return;
    if (["DOWN", "RIGHT", "S", "D", "UP", "LEFT", "W", "A"].includes(k)) {
      const sign = ["DOWN", "RIGHT", "S", "D"].includes(k) ? 1 : -1;
      keyboardFocus = true;
      focusIndex = (focusIndex + options.length + sign) % options.length;
    } else if (["ENTER", "SPACE"].includes(k)) activateButton(options[focusIndex]);
  }
}
let ctx, tex;
function buildStage() {
  blocks = [...m.land, ...m.lifts].map(([x, y, w, h, deck = 4], j) => {
    let lift = j >= m.land.length;
    return {
      x: x * T,
      y: y * T,
      w: (lift ? deck : w) * T,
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
    dead: id === m.retiredMob,
  }));
  for (const e of mobs) e.hp = e.maxHP = e.elite ? 50 : e.fly === 3 ? 40 : 20;
  mobs.forEach(placeMob);
  loot = [];
  function item(x, y, type) {
    loot.push({ x: (x + 0.5) * T, y: y * T, type });
  }
  m.trails.forEach(([x, y, n]) => {
    for (let i = 0; i < n; i++) item(x + i, y, 0);
  });
  m.gems.forEach((v) => item(...v, 1));
  // Retain the original item indices for saved games, including dormant slots.
  m.buffs.forEach((v, i) => {
    item(...v, 2);
    loot.at(-1).scatter = true;
    if (i !== Math.floor(m.buffs.length / 2) && !(mode === 0 && i === 0)) loot.at(-1).dead = true;
  });
  if (outside) return;
  // Keep pickup indices stable for saves from before the arena extension.
  for (const [a, y, w] of m.land)
    for (let x = a + 1; x < Math.min(a+w,m.warden?186:Infinity) - 1; x += 2) {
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
    const supplyX = level === 2 ? 98 : level === 1 ? 93 : m.flag - 3;
    item(supplyX, floorAt(supplyX) - 1, 2);
    if (mode === 0 || mode === 1) item(m.end - 2, floorAt(m.end) - 1, 2);
    if (mode === 0) {
      const rest = m.land.find(
        ([x, y, w, h]) =>
          x > m.flag / 3 &&
          x < m.flag &&
          !h &&
          w >= 5 &&
          !m.spikes.some(([a, b, n]) => b === y && a < x + 3 && a + n > x),
      );
      if (rest) item(rest[0] + 1, rest[1] - 1, 2);
      else item(5, floorAt(5) - 1, 2);
    }
  }
  if (m.stageSeed != null) scatterRewards(m, loot);
  placeCoins();
  const random = runRandom(m.stageSeed ?? level, 71);
  for (const o of loot) if (o.type===2 && !o.dead) {
    o.key=rollItem(random,mode);
    if (!o.key) o.dead=true;
  }
  thinPickups(loot,m.stageSeed ?? level);
  addBonusPickups(m.stageSeed ?? level);
  // Preserve save indices even when the arena replaces a normal loot site.
  if (m.warden) for (const o of loot) if (o.x>=arenaStart(level)*T-9) o.dead=true;
  placeBombs();
}

let pad = {};
function readPad() {
  const device = Array.from(navigator.getGamepads?.() || []).find(g => g?.mapping === "standard");
  if (!device) { pad = {}; return; }
  const down = i => device.buttons[i]?.pressed;
  const next = {left:down(14)||device.axes[0]<-0.5, right:down(15)||device.axes[0]>0.5,
    up:down(12), down:down(13), jump:down(0), run:down(5), use:down(3), fire:down(2)||down(7),
    pause:down(9), back:down(1)};
  for (const k in next) if (next[k] && !pad[k]) {
    if (!ac) unlock();
    activeInput("pad");
    if (captureKey) { if (k === "back") captureKey=null; continue; }
    if (state === "play" && k === "fire") attack();
    else if (state !== "play" || !["up","down","left","right"].includes(k))
      action(({jump:"SPACE",use:"E",pause:"P",back:"ESC"})[k] || k.toUpperCase());
  }
  pad = next;
}
function create() {
  this.game.events.once("postrender",()=>document.getElementById("launch")?.remove());
  tex = this.textures.createCanvas("screen", W, H);
  ctx = tex.context;
  ctx.imageSmoothingEnabled = false;
  this.add.image(0, 0, "screen").setOrigin(0);

  keys = liveKeys();
  const refresh = () => requestAnimationFrame(() => {
    this.scale.getParentBounds();
    this.scale.refresh();
  });
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(refresh);
    observer.observe(this.scale.parent);
    this.events.once("shutdown", () => observer.disconnect());
  }
  document.addEventListener("fullscreenchange",refresh);
  document.addEventListener("webkitfullscreenchange",refresh);
  window.visualViewport?.addEventListener("resize",refresh);
  window.addEventListener("keyup",e=>pressedCodes.delete(e.code));
  window.addEventListener("pointerup",()=>{
    if (manualFull) fullscreen(false,true);
    manualFull=false;
    if (pendingFull && (launchAt>=0 || state==="play")) fullscreen(true);
    pendingFull=false;
  });
  window.addEventListener("pagehide", () => {
    if (state === "play") saveRun();
  });
  this.game.events.on("blur", () => {
    pressedCodes.clear();
    fingers.clear();
    dragging=null;
    if (state === "between") return;
    if (state === "play") {
      state = "pause";
      saveRun();
    }
  });
  window.addEventListener("keydown", (e) => {
    if (rewardAds.busy) return;
    unlock();
    if (!cloudSave.visible) handleKeys(e);
  });
  activeInput(mobileScreen ? "touch" : "keyboard");
  this.input.addPointer(3);
  const release = q => {
    fingers.delete(q.id);
    if (dragging?.id === q.id) dragging = null;
  };
  this.input.on("pointerup", release);
  this.input.on("pointerupoutside", release);
  this.input.on("pointermove", q => {
    keyboardFocus = false;
    if (state === "layout" && dragging?.id === q.id)
      movePad(dragging.pad,q.x-dragging.dx,q.y-dragging.dy);
  });
  this.input.on("pointerdown", q => {
    if (cloudSave.visible || rewardAds.busy) return;
    keyboardFocus = false;
    unlock();
    activeInput(q.wasTouch ? "touch" : "keyboard");
    if (!q.wasTouch && q.button !== 0) return;
    if (lastScreen!==state) return;
    const button = buttons.find((b) => b.hit(q));
    if (launchAt >= 0) return;
    if (button) activateButton(button);
    else if (state === "layout") grabPad(q);
    else if (state === "play" && q.wasTouch) pressPad(q);
    else if (state === "play" && q.x >= 0 && q.x < W && q.y >= 0 && q.y < H) attack();
  });
}
let fpsStart, fpsFrames = 0, fpsValue;
document.addEventListener("visibilitychange", () => {
  fpsStart = fpsValue = undefined;
  fpsFrames = 0;
});
function update(_, ms) {
  const now = performance.now();
  // Do not average time spent on menus or in the background into gameplay FPS.
  if (state!=="play" || lastScreen!=="play") {
    fpsStart=fpsValue=undefined;
    fpsFrames=0;
  }
  if (fpsStart === undefined) fpsStart = now;
  else fpsFrames++;
  if (now - fpsStart >= 500) {
    fpsValue = R(fpsFrames * 1000 / (now - fpsStart));
    fpsFrames = 0;
    fpsStart = now;
  }
  if (rewardAds.busy) return;
  let d = Math.min(0.05, ms / 1000);
  t += d;
  if (state==="quests" || state==="menu") refreshQuestDay();
  if (cloudSave.visible) return;
  readPad();
  updatePads();
  if (state==="play" && impactPause>0) {
    const held=Math.min(impactPause,d);
    impactPause-=held;
    d-=held;
  }
  progress(d);
  rewardAds.prepare();
  for (let left = d; left > 0 && state === "play"; left -= 1 / 120) step(Math.min(left, 1 / 120));
  if (state === "play" || state === "dying")
    particles = particles.filter((o) => {
      o.x += o.u * d;
      o.y += o.v * d;
      if (!o.smoke) o.v += 300 * d;
      return (o.life -= d) > 0;
    });
  if (hitLabels.length) hitLabels=hitLabels.filter(hit=>time-hit.start<hit.duration);
  music(Math.min(0.05,ms/1000));
  buttons = [];
  if (lastScreen !== state) {
    if (state !== "play") pressedCodes.clear();
    if (state !== "layout") dragging = null;
    focusIndex = state === "modes" ? save.mode : 0;
    lastScreen = state;
  }
  if (this.gameSize !== save.gameSize) {
    this.gameSize = save.gameSize;
    const fill = save.gameSize === "full";
    this.scale.parent.classList.toggle("keep-aspect", !!phoneDisplay && !fill);
    this.scale.parent.style.inset = fill ? "0" : (100 - save.gameSize) / 2 + "%";
    this.scale.getParentBounds();
    this.scale.refresh();
  }
  const cursor=this.input.activePointer;
  draw(cursor);
  if (save.showFPS && state === "play" && fpsValue !== undefined) {
    hudPlate(518, 29, 51, 15);
    label(fpsValue + " FPS", 544, 33, 1, "#87ffcd");
  }
  this.input.setDefaultCursor(
    buttons.some((b) => b.hit(cursor)) ? "pointer" : "default",
  );
  tex.refresh();
}
new Phaser.Game({
  type: Phaser.CANVAS,
  parent: "playfield",
  width: W,
  height: H,
  pixelArt: true,
  scale: { expandParent: false, mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: {
    create,
    update,
  },
});
