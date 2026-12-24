const modes = ["EASY", "MEDIUM", "HARD", "HARDCORE", "ENDLESS"];
const ENDLESS = 4;
const runMode = () => stats.endless ? ENDLESS : mode;
const stageNumber = () => stats.endless ? stats.depth : (stats.slot ?? level) + 1;
function nextMap() {
  if (stats.seed != null && stats.endless) {
    const cycle = Math.floor(stats.depth / 12);
    return routeOrder(stats.seed, 0, true, cycle)[stats.depth % 12];
  }
  if (!stats.endless) return stats.order?.[stats.slot + 1] ?? level + 1;
  // Keep every third stop on a map with a full arena. Alternate the two finales.
  const slot = stats.depth % 12;
  return slot === 11 && stats.depth % 24 === 11 ? 12 : slot;
}
let mode = 1,
  raid,
  raidAt,
  elapsed = 0,
  reveal = 0,
  tally = 0,
  shopPage = 0,
  gearPage = 0,
  mapPage = 0,
  feedback = "",
  feedbackUntil = 0;
const damageByMode = [12, 20, 32, 40];
const rowTime = 0.17,
  tallyStart = 0.93,
  tallyEnd = 1.61;
function waitingForResults() {
  return (state === "over" || state === "won") && (tally < 36 || elapsed < tallyEnd + 0.12);
}
// Max HP, shield, running pixels per second, full jump height in pixels.
const baseStats = {
  0: [50, 30, 217, 63],
  3: [70, 15, 220, 62],
  4: [35, 40, 230, 66],
  5: [85, 25, 193, 60],
  6: [30, 45, 210, 69],
  7: [60, 25, 214, 67],
  8: [55, 20, 227, 70],
  9: [90, 35, 185, 58],
  10: [40, 20, 238, 72],
  11: [65, 15, 225, 68],
};
const statNames = ["HP", "SHIELD", "SPEED", "JUMP"];
const boosts = [10, 5, 8, 3];
function heroStats(id) {
  const ranks = save.training[id] || [0, 0, 0, 0];
  const [hp, shield, speed, jump] = baseStats[id].map((n, i) => n + ranks[i] * boosts[i]);
  return { hp, shield, speed, jump, ranks };
}
function recordKill() {
  stats.kills++;
  if (!isPractice()) save.totalKills++;
}
const scoreRates = [1, 1.25, 1.5, 2];
const points = () =>
  Math.round(
    ((stats.coins - (stats.coinBonus || 0)) * 10 + stats.gems * 250 + stats.kills * 50 + stats.clears * 1000) *
      scoreRates[mode],
  );
const clockText = () =>
  Math.floor(stats.seconds / 60) + "M " + String(Math.floor(stats.seconds) % 60).padStart(2, "0") + "S";
// Indexed by run mode. Endless switches underlying difficulties between stages.
const coinRates = [100,125,160,225,135];
function earn(n) {
  if (isPractice()) return 0;
  // Keep fractional bonuses across pickups and checkpoints, but score raw coins.
  const rate = activity ? 100 : coinRates[runMode()];
  const credit = n * (rate - 100) + (stats.coinRemainder || 0);
  const bonus = Math.floor(credit / 100);
  stats.coinRemainder = credit % 100;
  stats.coinBonus = (stats.coinBonus || 0) + bonus;
  score += n;
  const paid = n + bonus;
  stats.stagePaid = (stats.stagePaid ?? 0) + paid;
  stats.coins += paid;
  save.wallet += paid;
  return paid;
}
// Keep wallet changes and consumed pickups in the same save transaction.
function saveRun() {
  if (activity) return persist();
  const area = outside || { loot, mobs, boss, m };
  save.run =
    mode < 2
      ? {
          mode,
          level,
          hero: save.hero,
          hp: p.hp,
          shield: p.shield,
          checkpoint,
          flag: area.m.flag,
          newRoute: !area.m.legacy,
          stats: { ...stats, effects: {...effects} },
          score,
          shards,
          chest,
          items: area.loot.flatMap((o, i) => (o.dead ? [i] : [])),
          wounds: area.mobs.flatMap((e, i) => (!e.dead && e.hp < e.maxHP ? [[i, e.hp]] : [])),
          bossHP: area.boss?.hp,
          bossMaxHP: area.boss?.maxHP,
          kills: area.mobs.flatMap((e, i) => (e.dead ? [i] : [])),
          defeated: area.boss?.hp === 0,
        }
      : null;
  persist();
}
function completeStage() {
  if (activity) return activityClear();
  trackQuest({type:"clear", first:stats.clears===0, clean:!stats.stageDamaged});
  stats.clears++;
  if (!stats.endless) {
    save["best" + level] = Math.max(save["best" + level] || 0, shards);
    const stagePoints = score * 10 + shards * 250;
    if (stagePoints >= (save["high" + level] || 0)) {
      save.stageNames[level] = stats.player;
      save["high" + level] = stagePoints;
    }
    save.open = Math.max(save.open, Math.min(stageNumber(), maps.length - 1));
    if (stageNumber() === maps.length) return finish(true);
  }
  state = "between";
  elapsed = 0;
  fx("achievement");
  p.shield = Math.min(build.shield, p.shield + [16, 10, 8, 0][mode]);
  if (mode === 0) p.hp = Math.min(build.hp, p.hp + 15);
  save.run =
    mode < 2
      ? { mode, level: nextMap(), hero: save.hero, hp: p.hp, shield: p.shield,
          stats: stats.endless ? { ...stats, effects: {...effects}, depth: stats.depth+1 } : { ...stats, effects: {...effects}, slot: stageNumber() } }
      : null;
  if (save.run) save.run.stats.stageDamaged=false;
  if (stats.endless && stats.depth % 3 === 0)
    save.run.pendingRecovery = rollRecovery(save.run);
  persist();
}

// Both Continue and uninterrupted runs use the same next-stage snapshot.
const boonSeconds = {speed:20,armor:10};
function recoveryPool(run) {
  const max = heroStats(run.hero);
  max.hp += run.stats.effects?.extra || 0;
  const hp=Math.min(20,max.hp-run.hp), shield=Math.min(15,max.shield-run.shield);
  return [
    {key:"hp",icon:"medkit",name:"HEALTH",gain:hp,text:"RESTORE "+hp+" HP"},
    {key:"shield",icon:"shield",name:"HERO SHIELD",gain:shield,text:"RESTORE "+shield+" SH"},
    {key:"speed",icon:"speed",name:"SPEED SHOES",gain:boonSeconds.speed,text:"8 PERCENT FASTER / 20S"},
    {key:"guard",icon:"shield",name:"BARRIER",gain:25,text:"25 POINTS / UP TO 20S"},
    {key:"armor",icon:"armor",name:"ARMOR",gain:boonSeconds.armor,text:"30 PERCENT LESS DMG / 10S"},
    {key:"double",icon:"double",name:"COIN DOUBLER",gain:15,text:"15 EXTRA DOUBLED COINS"},
  ].filter(o=>o.gain>0);
}
function rollRecovery(run) {
  const pool=recoveryPool(run), previous=run.stats.lastPair || [];
  const keys=shuffled(pool.map(o=>o.key),runRandom(run.stats.seed??0,51000+run.stats.depth));
  if (previous.includes(keys[0]) && previous.includes(keys[1])) keys[1]=keys[2];
  return keys.slice(0,2);
}
function recoveryOptions(run) {
  const pool=recoveryPool(run);
  const pair=Array.isArray(run.pendingRecovery) ? run.pendingRecovery : rollRecovery(run);
  return pair.map(key=>pool.find(o=>o.key===key));
}
function chooseRecovery(key) {
  const run=save.run;
  if (state!=="recovery" || !run?.pendingRecovery || !run.stats.endless) return;
  const options=recoveryOptions(run), choice=options.find(o=>o.key===key);
  if (!choice) return;
  applyRecovery(run,choice);
  run.stats.lastPair=options.map(o=>o.key);
  delete run.pendingRecovery;
  start(run.level,true);
}
function applyRecovery(run,choice) {
  const key=choice.key;
  const active=run.stats.effects ??= {};
  if (key==="guard") {
    run.stats.guardPoints=choice.gain;
    run.stats.guardTime=20;
  } else if (key==="double") active.double=(active.double||0)+choice.gain;
  else if (boonSeconds[key]) active[key]=choice.gain;
  else run[key]+=choice.gain;
}
function recoveryScreen() {
  const run=save.run;
  backdrop("ENDLESS REWARDS");
  label("STAGE "+run.stats.depth+" NEXT   /   "+maps[run.level].name.toUpperCase(),288,74);
  const condition=endlessCondition(run.stats);
  if (condition) label((condition.coins?"DOUBLE LOOSE COINS":"10 PERCENT FASTER PATROLS")+
    "   /   "+condition.left+" STAGES",288,89,1,"#9fe5f5");
  label("CHOOSE ONE BONUS",288,110,2,gold);
  recoveryOptions(run).forEach(({key,icon,name,text},i)=>{
    const x=180+i*216;
    panel(x-102,140,204,118,ink);
    itemSprite(icon,x,162,3);
    label(name,x,185,1,gold);
    label(text,x,200);
    button("CHOOSE",x,233,146,()=>chooseRecovery(key));
  });
  label(run.hp+" HP     "+run.shield+" SHIELD",288,274,1,"#9fe5f5");
}
function beginDefeat() {
  if (activity) {
    state="dying"; elapsed=0; persist(); fx("down"); return;
  }
  state = "dying";
  elapsed = 0;
  save.run = null;
  persist();
  fx("down");
}
function revivePrice() {
  return [100, 300, 800, 1600, 3200][stats.revives] ?? 6400 * (stats.revives - 4);
}
function revive() {
  if (state !== "revive" || runMode() === 3 || save.wallet < revivePrice()) return;
  save.wallet -= revivePrice();
  stats.revives++;
  const bossHP = boss?.hp;
  respawn(build.hp, build.shield);
  if (boss) boss.hp = bossHP;
  state = "play";
  saveRun();
  arrival = { at: t, revived: true };
  notifyPlayer("REVIVED   FULL HP AND SHIELD");
  fx("bell");
}
function revivePrompt() {
  rect(0, 0, W, H, "#081124bd");
  panel(122, 44, 332, 236, ink);
  label("REVIVE?", 288, 61, 3, gold);
  label("FULL HP AND SHIELD AT " + (checkpoint ? "CHECKPOINT" : "STAGE START"), 288, 95);
  label(save.wallet + " COINS AVAILABLE", 288, 115, 1, gold);
  button(revivePrice(), 211, 154, 140, revive);
  panel(298, 140, 136, 30, "#505966");
  label("WATCH AD", 366, 147, 2, "#c0c8d1");
  label("REVIVE " + (stats.revives + 1), 211, 181, 1, gold);
  label("COMING SOON", 366, 181, 1, "#aabbcf");
  if (save.wallet < revivePrice()) label("NOT ENOUGH COINS", 288, 202, 1, "#ffa28a");
  button("END RUN", 288, 242, 142, () => {
    if (state === "revive") finish(false);
  });
}
function finish(win) {
  if (activity) return leaveActivity();
  recordPrestige(win);
  build.hp -= effects.extra || 0;
  effects = {};
  flashes = {};
  delete stats.effects;
  delete stats.guardTime;
  delete stats.guardPoints;
  state = win ? "won" : "over";
  save.run = null;
  originStage = 0;
  save.level = 0;
  stats.points = points();
  if (stats.points >= (save.records[runMode()] || 0)) {
    save.records[runMode()] = stats.points;
    save.recordNames[runMode()] = stats.player;
  }
  save.scores.unshift({
    player: stats.player,
    kills: stats.kills,
    points: stats.points,
    mode: modes[runMode()],
    stage: stageNumber(),
    hero: heroes[save.hero][0],
    skin: skins[save.skin][0],
    won: win,
    date: new Date().toISOString(),
  });
  save.scores.length = Math.min(save.scores.length, 100);
  persist();
  elapsed = reveal = tally = 0;
  if (win) fx("achievement");
}
function progress(d) {
  if (launchAt >= 0 && t - launchAt >= 0.25) {
    launchAt = -1;
    start(save.mode === ENDLESS ? 0 : originStage,false,false,selectedPrestige);
    selectedPrestige=0;
    return;
  }
  if (state === "play") {
    if (Math.floor(stats.seconds * 2) !== Math.floor((stats.seconds + d) * 2)) saveRun();
    return;
  }
  elapsed += d;
  if (state === "dying") {
    if (elapsed >= 1.15) {
      elapsed = 0;
      if (activity) return endActivity(false);
      if (runMode() === 3) return finish(false);
      state = "revive";
    }
    return;
  }
  if (state === "between" && elapsed >= 1.65) {
    if (save.run?.pendingRecovery) state = "recovery";
    else start(nextMap(), false, true);
  }
  if (!["won", "over"].includes(state)) return;
  const count = Math.min(5, Math.floor(elapsed / rowTime));
  if (count > reveal) {
    reveal = count;
    statChime(count);
  }
  const n = Math.min(36, Math.floor((Math.max(0, elapsed - tallyStart) * 36) / (tallyEnd - tallyStart)));
  if (n > tally) {
    tally = n;
    tone(270 * 2 ** (n / 15), 0.115, 0.085);
    if (n === 36) fx("bell");
  }
}
function airAttack(d) {
  if (mode === 0 || boss?.active) {
    raid = null;
    return;
  }
  if (time > raidAt && !raid && p.x > 210 && p.y < 265) {
    raid = { x: clamp(p.x + p.u * 0.63, cam + 24, cam + W - 24), y: 0, wait: [0, 1.3, 1.05, 0.9][mode] };
    raidAt = time + [0, 14, 8, 5][mode] + Math.random() * 4;
  }
  if (!raid) return;
  raid.wait -= d;
  if (raid.wait > 0) return;
  raid.y += d * (220 + mode * 36);
  if (Math.abs(raid.x - p.x) < 12 && Math.abs(raid.y - p.y + 11) < 16) {
    raid = null;
    hurt();
    return;
  }
  if (
    raid.y > 310 ||
    blocks.some(
      (b) => !b.thin && raid.x >= b.x && raid.x <= b.x + b.w && raid.y > b.y && raid.y < b.y + b.h,
    )
  ) {
    burst(raid.x, raid.y, "#ffa657");
    raid = null;
  }
}
function drawRaid() {
  if (!raid || outside) return;
  const { x, y, wait } = raid;
  if (wait > 0) {
    const mark = Math.max(54, R(p.y) - 44);
    disc(R(p.x), mark, 10, ink);
    disc(R(p.x), mark, 8, wait < 0.35 ? "#ec294a" : "#bc481c");
    label("!", R(p.x), mark - 7, 2, cream);
  } else {
    for (let i = 0; i < 7; i++) rect(x - 6 + i, y - 4 * i, 13 - 2 * i, 6, i > 2 ? "#ffad42" : "#ed4239");
    disc(R(x), R(y), 6, ink);
    disc(R(x), R(y), 4, gold);
  }
}
let originStage = 0;
let arrival, selectedAt = -1, launchAt = -1;
function selectMode(i) {
  selectedPrestige=0;
  save.mode = i;
  selectedAt = t;
  focusIndex = modes.length;
  fx("select");
}
function launchRun() {
  if (launchAt >= 0) return;
  preferFullscreen();
  launchAt = t;
  fx("launch");
}
// Animate the face only, keeping the button's hit area stationary.
function pulseButton(age, x, y, width, drawButton) {
  if (save.reduceMotion || age < 0 || age >= 0.29) return drawButton();
  const u = age / 0.29;
  const pop = Math.sin(u * Math.PI) * (0.12 - 0.19 * Math.exp(-u * 8));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + pop, 1 + pop);
  ctx.translate(-x, -y);
  drawButton();
  ctx.restore();
  for (const dir of [-1, 1]) {
    star(x + dir * (width / 2 + 4 + u * 14), y - u * 14, gold, 1.3 * (1 - u));
    star(x + dir * (width / 2 + 9 + u * 8), y + u * 10, cream, 1 - u);
  }
}
const heroPages=()=>Math.ceil(roster.length/3);
let heroPage = 0;
const heroes = {
  0: ["PIP", "WIDER COIN REACH", 0],
  3: ["FINN", "LATE LEDGE JUMP", 780],
  4: ["BEA", "QUICK BRAKING", 1020],
  5: ["RIVET", "5 MORE SHIELD", 1320],
  6: ["ORBIT", "MAGNET BOOST", 1140],
  7: ["POGO", "HIGHER STOMP", 1500],
  8: ["MOMO", "HIGHER AIR JUMP", 1800],
  9: ["KNIGHT","HEAVY PLATE",1980],
  10: ["SHADE","FLOATING REAPER",2100],
  11: ["EMBER","FIRE SPIRIT",1860],
};
// Hero IDs remain stable across saved runs, outfits and training.
const roster = Object.keys(heroes).map(Number);
const gearSteps = [1, 2, 4];
const trainingPrices = [90, 180, 330];
const skins = [
  ["ORIGINAL", 0],
  ["GLACIER", 300],
  ["HONEY", 480],
  ["MIDNIGHT", 720],
];
function wallet() {
  panel(12, 10, 118, 24, ink);
  pickup(25, 22, 0);
  label(save.wallet + " COINS", 80, 19, 1, gold);
}
function choose(i) {
  selectedPrestige=0;
  originStage = i;
  selectedAt = -1;
  state = "modes";
}
function backdrop(title) {
  sky(0, 2);
  rect(0, 0, W, H, "#09182a99");
  panel(48, 24, 480, 278, ink);
  panel(52, 28, 472, 270, "#20374e");
  label(title, 288, 44, 2, gold);
}
function difficulty() {
  backdrop(state === "info" ? "RUN RULES" : "CHOOSE DIFFICULTY");
  if (state === "info") {
    const lines = [
      "SHIELD ABSORBS DAMAGE FIRST. VOID DAMAGE BYPASSES IT.",
      "EASY   12 DAMAGE   FLAGS AND SPIKE KNOCKBACK",
      "MEDIUM   20 DAMAGE   SPIKES RESET TO FLAG",
      "HARD   32 DAMAGE   NO FLAGS OR SAVES",
      "HARDCORE   40 DAMAGE   NO FLAGS   NO SAVES   NO REVIVES",
      "REVIVES START AT 100 COINS AND COST MORE EACH TIME.",
      "STOMP THE GLOWING CORE AFTER A BOSS LANDS",
      "SHOP / GEAR FOR ITEMS. VOID BYPASSES ITEM SHIELD.",
      "STAGE REPAIR   EASY 16 SH AND 15 HP   MED 10 SH   HARD 8 SH",
      "DODGE RED AIR STRIKES ON MEDIUM AND ABOVE.",
    ];
    lines.forEach((s, i) => label(s, 288, 77 + i * 17, 1, i < 5 ? cream : "#a3e1ed"));
    button("BACK", 288, 269, 154, () => (state = "modes"), true);
    return;
  }
  const fights = bossStages[save.mode].filter(i => i >= originStage).length;
  if (save.mode === ENDLESS) label("START AT FERN FALLS    BOSS EVERY 3 STAGES", 288, 68, 1, gold);
  else label(save.player + "   START AT " + maps[originStage].name.toUpperCase(), 214, 71);
  if (save.mode !== ENDLESS) label(fights + (fights === 1 ? " BOSS" : " BOSSES"), 424, 71, 1, gold);
  modes.forEach((name, i) => {
    const y = 96 + i * 35;
    pulseButton(save.mode === i ? t - selectedAt : -1, 178, y, 154, () =>
      button(name, 178, y, 154, () => selectMode(i), save.mode === i),
    );
    label(
      [
        "12 DMG   FLAGS   NO RAIDS",
        "20 DMG   FLAGS   RAIDS",
        "32 DMG   NO FLAGS",
        "40 DMG   NO FLAGS   NO REVIVES",
        "EASY AND MEDIUM   BOSS EVERY 3",
      ][i],
      378,
      y - 9,
      1,
      cream,
    );
    label(coinRates[i]/100 + "X COINS   " + (i===ENDLESS?"":scoreRates[i]+"X SCORE   ") + "BEST " + (save.records[i] || 0), 378, y + 4, 1, gold);
  });
  label(["FIXED TRAILS   MIXED LOOT", "MIXED TRAILS AND MOBS", "SHUFFLED MAPS AND HAZARDS",
    "FULL REMIX   40 DAMAGE", "NEW ROUTES EVERY LOOP"][save.mode], 288, 308, 1, "#9beaff");
  const age = launchAt < 0 ? -1 : t - launchAt;
  pulseButton(age, 320, 273, 142, () => button("PLAY", 320, 273, 142, launchRun, true, true));
  button("BACK", 158, 273, 132, () => (state = "menu"));
  button("i", 463, 273, 42, () => (state = "info"));
  label("RULES", 419, 269);
  if (originStage===0 && maxPrestige(save.mode)) {
    button("RANK",465,49,93,()=>state="prestige",!!selectedPrestige);
    if (selectedPrestige) {
      rect(0,302,W,22,ink);
      label(prestigeText(selectedPrestige),288,308,1,gold);
    }
  }
  if (age >= 0) {
    buttons = [];
    if (save.reduceMotion) return;
    const w = W / 2 * clamp((age - 0.09) / 0.16, 0, 1) ** 2;
    rect(0, 0, w, H, ink);
    rect(W - w, 0, w, H, ink);
  }
}
function shopPrice(kind, index) {
  if (kind === "hero") return heroes[index][2];
  if (kind === "skin") return skins[index][1];
  const k=gearKeys[index], step=gearSteps[save.upgrades[index]];
  if (!step) return undefined;
  return gearCosts[k][1]*step;
}
function buy(kind, index) {
  if (kind==="upgrade" && !gearKeys[index]) return;
  const cost = shopPrice(kind, index);
  const key = kind + index;
  const owned = kind!=="upgrade" && save.owned.includes(key);
  if (!Number.isFinite(cost) || (kind === "upgrade" && save.upgrades[index] >= 3)) return;
  if (!owned && save.wallet < cost) {
    feedback = "NEED " + (cost - save.wallet) + " MORE COINS";
    feedbackUntil = t + 1.6;
    fx("hit");
    return;
  }
  if (!owned) save.wallet -= cost;
  if (kind === "upgrade") save.upgrades[index]++;
  else {
    if (!owned) save.owned.push(key);
    if (kind === "hero") {
      save.hero = index;
      save.skin = save.outfits[index] || 0;
    } else {
      save.skin = save.skin === index ? 0 : index;
      save.outfits[save.hero] = save.skin;
    }
  }
  feedback =
    kind === "upgrade" ? "GEAR UPGRADED" : kind === "skin" && !save.skin ? "ORIGINAL LOOK" : "EQUIPPED";
  feedbackUntil = t + 1.4;
  persist();
  fx(!owned ? "purchase" : "select");
}
function purchaseRank(i,shownRank) {
  if (save.upgrades[i]!==shownRank) return;
  if (state!=="shop" && state!=="itemDetail") return;
  buy("upgrade",i);
}
function shop() {
  backdrop("TRAIL SHOP");
  wallet();
  ["HEROES", "SKINS", "GEAR", "TRAIN", "ARMORY"].forEach((name, i) =>
    button(name, [105,201,288,375,471][i], 87, [98,88,80,88,98][i], () => {
      feedbackUntil = 0;
      if (i >= 3) state = ["training","armory"][i-3];
      else shopPage = focusIndex = i;
    }, i === shopPage),
  );
  const pages=Math.ceil(gearKeys.length/3);
  const kind = ["hero", "skin", "upgrade"][shopPage];
  const cards = shopPage === 0 ? roster.slice(heroPage * 3, heroPage * 3 + 3)
    : shopPage === 1 ? [1, 2, 3] : gearKeys.slice(gearPage*3,gearPage*3+3).map(k=>gearKeys.indexOf(k));
  for (const [slot, i] of cards.entries()) {
    const x = 288 + (slot - (cards.length - 1) / 2) * 137;
    const cost = shopPrice(kind, i);
    const price =
      shopPage === 2
        ? save.upgrades[i] === 3
          ? "MAX"
          : cost
        : save[kind] === i
          ? shopPage === 1
            ? "REMOVE"
            : "ON"
          : save.owned.includes(kind + i)
            ? "USE"
            : cost;
    panel(x - 65, 107, 130, 132, ink);
    if (shopPage === 2) {
      const rank = save.upgrades[i];
      gearCard(x,i,rank);
    } else {
      hero(
        x,
        shopPage === 0 ? 153 : 164,
        2,
        1,
        false,
        false,
        shopPage === 0 ? i : save.hero,
        shopPage === 0 ? save.outfits[i] || 0 : i,
      );
      label(shopPage === 0 ? heroes[i][0] : skins[i][0], x, shopPage === 0 ? 154 : 170, 2, gold);
      if (!shopPage) {
        const v = heroStats(i);
        label(v.hp + " HP  " + v.shield + " SH", x, 169, 1, "#abefff");
        label(v.speed + " SPD  " + v.jump + " JMP", x, 179, 1, "#bbffda");
        label(heroes[i][1], x, 189);
      }
    }
    const shownRank=save.upgrades[i];
    button(price, x, 215, 118, () => kind==="upgrade" ? purchaseRank(i,shownRank) : buy(kind, i), price === "USE");
  }
  label(
    t < feedbackUntil
      ? feedback
      : shopPage === 2
        ? "GEAR   "+(gearPage+1)+"/"+pages
        : shopPage === 1
          ? heroes[save.hero][0] + "   SKINS UNLOCK FOR ALL HEROES"
          : "HEROES   " + (heroPage + 1) + "/" + heroPages(),
    288,
    244,
    2,
    gold,
  );
  if (shopPage === 0 || shopPage === 2) {
    for (const dir of [-1, 1]) pageArrow(288 + dir * 222, 177, dir, () => {
      if (shopPage === 2) gearPage = (gearPage+dir+pages)%pages;
      else {
        heroPage = (heroPage + dir + heroPages()) % heroPages();
        // Keep the same arrow focused even on the single-card page.
        focusIndex = 5 + Math.min(3, roster.length - 3 * heroPage) + (dir > 0 ? 1 : 0);
      }
      feedbackUntil = 0;
    });
  }
  button("BACK", 288, 277, 118, () => (state = "menu"));

}
function results() {
  rect(0, 0, W, H, "#081124ad");
  if (state === "between") {
    panel(113, 103, 350, 112, ink);
    label("STAGE " + stageNumber() + " CLEAR", 288, 120, 2, gold);
    label(stageNumber() === 1 ? "DOUBLE JUMP UNLOCKED" : (stats.stagePaid ?? score) + " COINS   " + shards + "/3 GEMS", 288, 149);
    label("NEXT   " + maps[nextMap()].name.toUpperCase(), 288, 177, 2, cream);
    rect(134, 201, 308 * Math.min(1, elapsed / 1.65), 3, gold);
    return;
  }
  panel(104, 18, 368, 288, "#466079", 9);
  panel(106, 20, 364, 284, ink, 8);
  rect(134, 75, 308, 1, "#395269");
  for (const x of [128, 448]) star(x, 46, gold);
  label(state === "won" ? "JOURNEY COMPLETE" : "GAME OVER", 288, 38, 2, gold);
  label(stats.player + "   " + modes[runMode()] + "   STAGE " + stageNumber() + (stats.endless ? "" : " / 13"), 288, 64);
  const rows = [
    ["TIME", clockText()],
    ["STAGES", stats.clears],
    ["FOES", stats.kills],
    ["GEMS", stats.gems],
    ["COINS BANKED", stats.coins],
  ];
  rows.slice(0, reveal).forEach(([name, n], i) => {
    const y = 84 + i * 17 + Math.max(0, 6 - (elapsed - rowTime * (i + 1)) * 70);
    const fresh = elapsed - rowTime * (i + 1) < 0.12;
    panel(141, y - 4, 294, 15, fresh ? "#436780" : i % 2 ? "#223950" : "#1a3046");
    rect(146, y - 1, 2, 9, fresh ? cream : "#5298ae");
    label(name, 205, y);
    label(n, 373, y, 1, gold);
    if (fresh) star(415, y + 3, cream, 0.7);
  });
  if (reveal === 5) {
    label(Math.floor(stats.points * (1 - (1 - tally / 36) ** 2)) + " PTS", 288, 178, 2, gold);
    label("BEST " + save.records[runMode()] + "   " + save.player, 288, 201);
  }
  if (waitingForResults()) return;
  button("NEW RUN", 215, 238, 126, () => start(0), true);
  button("SHOP", 361, 238, 126, () => (state = "shop"));
  button("MENU", 288, 279, 126, () => (state = "menu"));
}

// Names use the same glyphs as the in-game scoreboard.
let draftName = "";
function editName() {
  if (touchUI) {
    const text = window.prompt("Player name (up to 12 letters, numbers, spaces or dashes)", save.player);
    if (text !== null) {
      draftName = text
        .toUpperCase()
        .replace(/[^A-Z0-9 -]/g, "")
        .slice(0, 12);
      acceptName();
    }
    return;
  }
  draftName = "";
  state = "name";
}
function acceptName() {
  const name = draftName.trim();
  if (name && name!==save.player) {
    for (const entry of save.scores) if (entry.player===save.player) entry.player=name;
    save.player=name;
    if (save.run?.stats) save.run.stats.player=name;
    if (stats) stats.player=name;
    for (const names of [save.recordNames,save.stageNames])
      names.forEach((value,i)=>{ if (value) names[i]=name; });
  }
  persist();
  state = "profile";
  fx("select");
}
function cancelName() {
  state = "profile";
}
function typeName(e) {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === "Backspace") draftName = draftName.slice(0, -1);
  else if (e.key === "Enter" && !e.repeat) acceptName();
  else if (e.key === "Escape") cancelName();
  else if (/^[A-Za-z0-9 -]$/.test(e.key) && draftName.length < 12) draftName += e.key.toUpperCase();
}
function nameScreen() {
  backdrop("PLAYER NAME");
  for (let i = 0; i < 6; i++) {
    const x = 138 + i * 60;
    panel(x - 21, 129, 42, 7, ink, 3);
    hero(x, 130, 2, i < 3 ? 1 : -1, false, false, i + 3, 0);
  }
  panel(151, 150, 274, 40, ink);
  label(draftName || "TYPE YOUR NAME", 288, 163, 2, draftName ? cream : "#7690a7");
  if (Math.floor(t * 2) % 2 === 0) rect(draftName ? 292 + draftName.length * 6 : 193, 161, 2, 18, gold);
  label("UP TO 12 LETTERS  NUMBERS  SPACES OR DASHES", 288, 202);
  label("YOUR NAME AND SCORES STAY ON THIS DEVICE", 288, 218, 1, "#99dce4");
  button("SAVE", 209, 260, 132, acceptName, true);
  button("BACK", 367, 260, 132, cancelName);
}

function profile() {
  backdrop("PROFILE");
  wallet();
  panel(72, 76, 162, 161, ink);
  hero(153, 160, 3, 1, false, false);
  label(save.player, 153, 172, 2, gold);
  drawMasteryBadge(153,86);
  label(heroes[save.hero][0] + "   " + skins[save.skin][0], 153, 201);
  label("STAGE " + (save.open + 1) + " / " + maps.length, 153, 219, 1, "#82e4ff");
  const scores = modes.map((_, i) => save.records[i] || 0);
  panel(247, 76, 255, 69, ink);
  label("HIGH SCORE", 313, 89);
  label("MOBS KILLED", 437, 89);
  label(Math.max(...scores), 313, 109, 2, gold);
  label(save.totalKills, 437, 109, 2, "#75eaff");
  modes.forEach((name, i) => {
    label(name, 287, 155 + i * 19);
    if (save.prestige[i]>0) {
      panel(321,152+i*19,21,13,ink,2);
      label("P"+save.prestige[i],332,155+i*19,1,gold);
    }
    label(save.recordNames[i] ? save.player : "-", 385, 155 + i * 19, 1, "#97c7df");
    label(scores[i], 472, 155 + i * 19, 1, gold);
  });
  button("EDIT NAME", 178, 267, 172, editName, true);
  button("BACK", 396, 267, 172, () => (state = "menu"));
  if (testing) button("RESET DATA", 440, 49, 146, () => (state = "reset"));
}

let resetFailed = false;
function resetScreen() {
  backdrop("RESET TEST DATA?");
  label("THIS ERASES YOUR LOCAL MOSSBOUND SAVE", 288, 93, 1, gold);
  label("PROFILE   SCORES   PROGRESS   PURCHASES", 288, 121);
  label("SETTINGS AND SAVED RUNS WILL ALSO BE LOST.", 288, 139);
  label("FRESH WALLET   1000000 COINS", 288, 177, 1, gold);
  if (resetFailed) label("COULD NOT CLEAR BROWSER STORAGE", 288, 205, 1, "#ff8585");
  button("CANCEL", 181, 248, 170, () => (state = "profile"), true);
  button("ERASE ALL", 395, 248, 170, () => {
    if (!testing) return;
    try {
      localStorage.removeItem("mossbound");
      location.reload();
    } catch {
      resetFailed = true;
    }
  });
}

function train(i) {
  const id = save.hero;
  const ranks = heroStats(id).ranks;
  const cost = trainingPrices[ranks[i]];
  if (ranks[i] >= 3) return;
  if (save.wallet < cost) {
    feedback = "NEED " + (cost - save.wallet) + " MORE COINS";
    fx("hit");
  } else {
    save.wallet -= cost;
    ranks[i]++;
    save.training[id] = ranks;
    feedback = heroes[id][0] + "   " + statNames[i] + " UPGRADED";
    persist();
    fx("purchase");
  }
  feedbackUntil = t + 1.6;
}

function training() {
  backdrop("HERO TRAINING");
  wallet();
  const id = save.hero,
    values = heroStats(id);
  panel(69, 77, 127, 160, ink);
  hero(132, 166, 3, 1, false, false);
  label(heroes[id][0], 132, 182, 2, gold);
  label(heroes[id][1], 132, 211);
  statNames.forEach((key, i) => {
    const rank = values.ranks[i],
      v = values[key.toLowerCase()],
      y = 94 + i * 42;
    label(key, 235, y - 9);
    for (let j = 0; j < 3; j++) rect(215 + 14 * j, y + 5, 12, 4, j < rank ? gold : "#476884");
    label(rank === 3 ? String(v) : v + " TO " + (v + boosts[i]), 327, y - 4, 1, "#9beaff");
    button(rank === 3 ? "MAX" : trainingPrices[rank], 445, y, 106, () => train(i), rank < 3);
  });
  label(t < feedbackUntil ? feedback : "SPEED IN PIXELS PER SECOND   JUMP IN PIXELS", 288, 244, 1, gold);
  button("BACK", 288, 277, 118, () => (state = "shop"));
}
