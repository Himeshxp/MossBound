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
          vaultHP: outside ? mobs[0].hp : m.vaultHP,
          items: area.loot.flatMap((o, i) => (o.dead ? [i] : [])),
          wounds: area.mobs.flatMap((e, i) => (!e.dead && e.hp < e.maxHP ? [[i, e.hp]] : [])),
          bossHP: area.boss?.hp,
          bossMaxHP: area.boss?.maxHP,
          kills: area.mobs.flatMap((e, i) => (e.dead && i!==area.m.retiredMob ? [i] : [])),
          defeated: area.boss?.hp === 0,
        }
      : null;
  persist();
}
function playClearSound() {
  if (!milestonesQueue.some(reward=>reward.title==="QUEST COMPLETE")) fx("achievement");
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
  playClearSound();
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
    {key:"speed",icon:"speed",name:"SPEED SHOES",gain:boonSeconds.speed,text:limits.speed+"% FASTER / 20S"},
    {key:"guard",icon:"shield",name:"BARRIER",gain:25,text:"25 POINTS / UP TO 20S"},
    {key:"armor",icon:"armor",name:"ARMOR",gain:boonSeconds.armor,text:limits.armor+"% LESS DMG / 10S"},
    {key:"double",icon:"double",name:"COIN DOUBLER",gain:15,text:"2X NEXT 15 COINS"},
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
  captionBox(288,65,400,38);
  label("STAGE "+run.stats.depth+" NEXT   /   "+maps[run.level].name.toUpperCase(),288,74);
  const condition=endlessCondition(run.stats);
  if (condition) label((condition.coins?"DOUBLE LOOSE COINS":"10 PERCENT FASTER PATROLS")+
    "   /   "+condition.left+" STAGES",288,89,1,"#9fe5f5");
  label("CHOOSE ONE BONUS",288,110,2,gold);
  recoveryOptions(run).forEach(({key,icon,name,text},i)=>{
    const x=180+i*216;
    captionBox(x,140,204,118);
    itemSprite(icon,x,162,3);
    label(name,x,185,1,gold);
    label(text,x,200);
    button("CHOOSE",x,233,146,()=>chooseRecovery(key));
  });
  captionBox(288,267,204,21);
  label(run.hp+" HP     "+run.shield+" SHIELD",288,274,1,"#9fe5f5");
}
// Voluntary defeat skips the revive offer. Activities keep the campaign save.
function endPausedRun() {
  if (state!=="pause") return;
  p.hp=0;
  fx("down");
  if (activity) endActivity(false);
  else finish(false);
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
  restoreAfterDefeat();
}
function restoreAfterDefeat() {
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
  menuFrame(122,44,332,236,"dusk");
  label("REVIVE?", 288, 61, 3, gold);
  captionBox(288,86,286,44,21);
  label("FULL HP AND SHIELD AT " + (checkpoint ? "CHECKPOINT" : "STAGE START"), 288, 95);
  label(save.wallet + " COINS AVAILABLE", 288, 115, 1, gold);
  const ad=rewardAds.ready("revive");
  button(revivePrice(), ad?211:288, 154, 140, revive);
  if(ad) button("WATCH AD",366,154,140,()=>rewardAds.watch("revive"),true);
  label("REVIVE " + (stats.revives + 1), ad?211:288, 181, 1, gold);
  if(ad) label("FREE REVIVE",366,181,1,gold);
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
    skin: skins[save.skin],
    won: win,
    date: new Date().toISOString(),
  });
  save.scores.length = Math.min(save.scores.length, 100);
  persist();
  elapsed = reveal = tally = 0;
  if (win) playClearSound();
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
// About 2,000 coins per full Easy campaign.
const heroes = {
  0: ["PIP", "WIDER COIN REACH", 0],
  3: ["FINN", "LATE LEDGE JUMP", 3000],
  4: ["BEA", "QUICK BRAKING", 4000],
  5: ["RIVET", "5 MORE SHIELD", 6000],
  6: ["ORBIT", "MAGNET BOOST", 4000],
  7: ["POGO", "HIGHER STOMP", 5000],
  8: ["MOMO", "HIGHER AIR JUMP", 9000],
  9: ["KNIGHT","-2 HIT DAMAGE",11000],
  10: ["SHADE","12% SLOWER FALL",13000],
  11: ["EMBER","+3 STOMP DAMAGE",7000],
};
// Hero IDs remain stable across saved runs, outfits and training.
const roster = Object.keys(heroes).map(Number);
const shopHeroes = [...roster].sort((a,b)=>heroes[a][2]-heroes[b][2]);
const gearSteps = [1, 2, 4];
const trainingPrices = [300, 650, 1000];
// Keep dye IDs stable for old purchases and saved outfits.
const skins = ["ORIGINAL","GLACIER","HONEY","MIDNIGHT"];
const skinLevels = [5,10,20];
const skinOrder = {
  0:[2,1,3], // Pip
  3:[2,3,1], // Finn
  4:[2,1,3], // Bea
  5:[3,1,2], // Rivet
  6:[3,1,2], // Orbit
  7:[2,3,1], // Pogo
  8:[1,2,3], // Momo
  9:[3,1,2], // Knight
  10:[3,2,1], // Shade
  11:[2,1,3], // Ember
};
let skinReveal;
function skinAction(id,dye) {
  const slot=skinOrder[id].indexOf(dye);
  if (slot<0) return;
  // Legacy coin purchases remain global. New claims belong to one hero.
  if (save.owned.includes("skin"+dye) || save.owned.includes("skin:"+id+":"+dye))
    return save.outfits[id]===dye ? "EQUIPPED" : "EQUIP";
  return masteryLevel(id)>=skinLevels[slot] ? "CLAIM" : "LV "+skinLevels[slot];
}
function skinReady(id) {
  return save.owned.includes("hero"+id) && skinOrder[id].some(dye=>skinAction(id,dye)==="CLAIM");
}
function useSkin(id,dye,action,x) {
  if (state!=="shop" || shopPage!==1 || save.hero!==id || !save.owned.includes("hero"+id)
      || action!==skinAction(id,dye)) return;
  if (action==="CLAIM") {
    save.owned.push("skin:"+id+":"+dye);
    skinReveal={id,dye,start:t};
    purchaseFlash={x,y:214,start:t,screen:state};
    feedback=skins[dye]+" CLAIMED";
    fx("claim");
  } else if (action==="EQUIP" || action==="EQUIPPED") {
    if (skinReveal?.id===id && skinReveal.dye===dye && t-skinReveal.start<0.35) return;
    save.outfits[id]=save.skin=action==="EQUIP"?dye:0;
    feedback=save.skin?"EQUIPPED":"ORIGINAL LOOK";
    fx("select");
  } else return;
  feedbackUntil=t+1.4;
  persist();
}
function skinCard(x,id,dye) {
  const action=skinAction(id,dye);
  const age=skinReveal?.id===id && skinReveal.dye===dye ? t-skinReveal.start : 1;
  const reveal=!save.reduceMotion && age>=0 && age<0.65;
  if (reveal) {
    disc(x,142,29,"#67421c");
    disc(x,142,26,"#ac6421");
    for(let i=0;i<8;i++) {
      const angle=i*Math.PI/4+age, r=30+age*24;
      star(x+r*Math.cos(angle),142+0.56*r*Math.sin(angle),i%2?cream:gold,1.3-age);
    }
  }
  hero(x,164,2,1,false,false,id,dye);
  label(skins[dye],x,170,2,gold);
  if (action.startsWith("LV ")) {
    panel(x-48,202,96,25,"#39354b",5);
    label(action,x,207,2,"#ccc4da");
  } else {
    label(action==="EQUIPPED"?"TAP TO REMOVE":"LV "+skinLevels[skinOrder[id].indexOf(dye)],x,188,1,cream);
    button(action==="CLAIM"?claimButton:action,x,214,108,()=>useSkin(id,dye,action,x),action==="EQUIP");
  }
}
function wallet(balance=save.wallet, x=12, y=10) {
  const text=balance+(balance===1 ? " COIN" : " COINS");
  const width=32+text.length*6;
  panel(x,y,width,24,"#492e26",5);
  panel(x+1,y+1,width-2,22,"#ffcb58",4);
  panel(x+2,y+2,width-4,20,ink,3);
  pickup(x+13,y+12,0);
  label(text,x+23+text.length*3,y+9,1,gold);
}
function choose(i) {
  selectedPrestige=0;
  originStage = i;
  selectedAt = -1;
  state = "modes";
}
// Each vista is painted once, at the game's native pixel resolution.
const menuThemes={
  treasure:["#472049","#e86b39","#ffe69a","#a74034","#722437","#461c32","#200f23","#ffed9c","#ffb42e"],
  dawn:["#762970","#f16a68","#ffcf74","#b54b68","#702e5a","#411d49","#240f32","#ffdf76","#ff9462"],
  dusk:["#261341","#794083","#ff7965","#78315e","#4d2359","#301735","#1b0d26","#ff9888","#ea4668"],
  grove:["#174a54","#30a68e","#ffe38f","#43887c","#236064","#123a44","#08242e","#ffdf79","#70edbb"]
};
const menuScenes=new Map();
function menuVista(theme) {
  const [top,mid,horizon,far,near,tree,base,shine]=menuThemes[theme];
  if (!menuScenes.has(theme)) {
    const layer=document.createElement("canvas");
    layer.width=W; layer.height=H;
    const screen=ctx;
    ctx=layer.getContext("2d");
    const sky=ctx.createLinearGradient(0,0,0,205);
    sky.addColorStop(0,top);
    sky.addColorStop(0.56,mid);
    sky.addColorStop(1,horizon);
    rect(0,0,W,H,sky);
    const sy=theme==="dusk"?78:115;
    for(const r of [59,45,35]) disc(76,sy,r,"#ffdd9920");
    disc(76,sy,28,theme==="dusk"?"#ffdfdd":"#fff5ba");
    if(theme==="dusk") disc(86,sy-8,24,"#55296b");
    cloud(-26,sy+4,1,"#fff4cc80");
    cloud(432,94,1,"#ffeedc66");
    cloud(510,62,0.6,"#fff4cc88");
    for(let i=0;i<2;i++) {
      for(let x=0;x<W;x+=4) {
        const y=R((160+i*47+Math.sin(x/39+i*6)*27+Math.sin(x/15+i*3)*9)/4)*4;
        rect(x,y,4,H-y,i?near:far);
      }
    }
    for(let i=0;i<35;i++) pine(i*17,286,56+noise(i)*60,tree,near);
    for(const [x,h] of [[-3,215],[54,124],[110,86],[480,133],[525,164],[577,238]]) pine(x,304,h,base,tree);
    for(let x=0;x<W;x+=4) {
      const y=R(274+15*Math.sin(x/54)+noise(x)*5);
      rect(x,y,4,H-y,base);
      if(noise(x+3)>0.64) rect(x,y-3,3,4,shine);
    }
    ctx=screen;
    menuScenes.set(theme,layer);
  }
  ctx.drawImage(menuScenes.get(theme),0,0);
  const phase=save.reduceMotion?0:t;
  for(let i=0;i<(save.quality?36:10);i++) {
    const x=R(noise(51+i)*W), y=R(noise(80+i)*H+Math.sin(i+phase)*4);
    if(i%5===0) star(x,y,cream,0.7);
    else rect(x,y,2,2,shine);
  }
}
function menuFrame(x,y,w,h,theme) {
  const [, , , , ,tree,base,shine,trim]=menuThemes[theme];
  panel(x,y+4,w,h,base,10);
  panel(x,y,w,h,base,10);
  panel(x+2,y+2,w-4,h-4,trim,8);
  panel(x+4,y+4,w-8,h-8,tree,7);
  panel(x+7,y+7,w-14,h-14,base,6);
  const wash=ctx.createLinearGradient(0,y,0,y+h);
  wash.addColorStop(0,theme==="treasure"?"#893e22":theme==="grove"?"#155451":theme==="dusk"?"#692743":"#743251");
  wash.addColorStop(0.58,tree);
  wash.addColorStop(1,base);
  panel(x+8,y+8,w-16,h-16,wash,5);
  for(const a of [x+10,x+w-11]) for(const b of [y+10,y+h-11]) {
    star(a,b,shine,1.2);
    rect(a-1,b-1,3,3,cream);
  }
}
// Shared inset for instructions, stats and subtitles on menu screens.
function captionBox(cx,top,width,height,divider=0) {
  const left=cx-width/2;
  panel(left,top,width,height,"#100c1d",6);
  panel(left+1,top+1,width-2,height-2,"#21152d",5);
  if(divider) rect(left+14,top+divider,width-28,1,"#704864");
}
// Single-line notes size to the rendered caption, including temporary feedback.
function captionNote(text,cx,cy,color=gold) {
  captionBox(cx,cy-8,String(text).length*6+24,16);
  label(text,cx,cy-4,1,color);
}
function backdrop(title,theme="grove") {
  menuVista(theme);
  menuFrame(48,24,480,278,theme);
  label(title,288,46,2,menuThemes[theme][6]);
  label(title,288,44,2,menuThemes[theme][7]);
}
// These lines explain the mechanics. Level counts and boss locations come from the run schedule.
const arcadeRules = [
  ["NO FALLING FIREBALLS","SPIKES PUSH YOU BACK","HP AND SHIELD REFILL EACH LEVEL"],
  ["FALLING FIREBALLS","SPIKES RESET TO LAST FLAG","SHIELD REFILLS EACH LEVEL"],
  ["MORE FIREBALLS","SPIKES RESET THE LEVEL","PARTIAL SHIELD REFILL"],
  ["MORE FIREBALLS / LESS WARNING","SPIKES RESET THE LEVEL","NO SHIELD REFILL"],
  ["1 EASY THEN 2 MEDIUM LEVELS","FIREBALLS ON MEDIUM","BONUS AFTER EACH BOSS"]
];
function difficulty() {
  backdrop("CHOOSE DIFFICULTY");
  const i=save.mode, endless=i===ENDLESS;
  const bosses=bossStages[i].filter(slot=>slot>=originStage).length;
  const goal=endless ? "BOSS EVERY 3 LEVELS" :
    (maps.length-originStage)+" LEVELS / "+bosses+(bosses===1?" BOSS":" BOSSES");
  const x=378;
  captionBox(x,75,260,164,40);
  label(goal,x,87,2,gold);
  const [danger,spikes,recovery]=arcadeRules[i];
  label(danger,x,129,"compact","#ffbb97");
  label(spikes,x,148);
  label(recovery,x,167,1,"#85ffcf");
  rect(x-110,187,220,1,"#704864");
  label(i===2||i===3?"NO CHECKPOINTS OR SAVES":"CHECKPOINTS AND SAVES",x,198);
  label(i===3?"NO REVIVES":"COIN REVIVES",x,217,1,i===3?"#ffad91":cream);
  modes.forEach((name,index)=>{
    const y=90+index*36;
    pulseButton(i===index?t-selectedAt:-1,154,y,166,()=>
      button(name,154,y,166,()=>selectMode(index),i===index));
  });
  if (selectedPrestige) captionNote(prestigeText(selectedPrestige),288,312,"#b6edff");
  const age = launchAt < 0 ? -1 : t - launchAt;
  pulseButton(age,x,273,204,()=>button("PLAY",x,273,204,launchRun,true,true));
  button("BACK",154,273,166,()=>state="menu");
  if (originStage===0 && maxPrestige(save.mode)) {
    button("RANK",465,49,93,()=>state="prestige",!!selectedPrestige);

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
  if (kind !== "upgrade") return;
  const k=gearKeys[index], step=gearSteps[save.upgrades[index]];
  if (!step) return undefined;
  return Math.round(gearCosts[k][1]*step/2);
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
    save.hero = index;
    save.skin = save.outfits[index] || 0;
  }
  feedback =
    kind === "upgrade" ? "GEAR UPGRADED" : "EQUIPPED";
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
  wallet(save.wallet,72,39);
  ["HEROES", "SKINS", "GEAR", "TRAIN", "ARMORY"].forEach((name, i) =>
    button(name, [105,201,288,375,471][i], 83, [96,86,78,86,96][i], () => {
      feedbackUntil = 0;
      if (i >= 3) state = ["training","armory"][i-3];
      else shopPage = focusIndex = i;
    }, i === shopPage),
  );
  const readyHero=shopHeroes.find(skinReady);
  if (readyHero!==undefined) rewardDot(235,74);
  const pages=Math.ceil(gearKeys.length/3);
  const kind = ["hero", "skin", "upgrade"][shopPage];
  const cards = shopPage === 0 ? shopHeroes.slice(heroPage * 3, heroPage * 3 + 3)
    : shopPage === 1 ? skinOrder[save.hero] : gearKeys.slice(gearPage*3,gearPage*3+3).map(k=>gearKeys.indexOf(k));
  for (const [slot, i] of cards.entries()) {
    const x = 288 + (slot - (cards.length - 1) / 2) * 137;
    captionBox(x,105,124,131);
    if (shopPage===1) {
      skinCard(x,save.hero,i);
      continue;
    }
    const cost=shopPrice(kind,i);
    const price=shopPage===2 ? (save.upgrades[i]===3 ? "MAX" : cost)
      : save.hero===i ? "ON" : save.owned.includes(kind+i) ? "USE" : cost;
    if (shopPage===2) gearCard(x,i,save.upgrades[i]);
    else {
      hero(x,153,2,1,false,false,i,save.outfits[i]||0);
      if (skinReady(i)) rewardDot(x+49,117);
      label(heroes[i][0],x,155,"compact",gold);
      const v=heroStats(i);
      label(v.hp+" HP  "+v.shield+" SH",x,171,1,"#abefff");
      label(heroes[i][1],x,186);
    }
    const shownRank=save.upgrades[i];
    button(price, x, shopPage===0 ? 216 : 214, 108, () => kind==="upgrade" ? purchaseRank(i,shownRank) : buy(kind, i), price === "USE");
  }
  const skinHint=readyHero!==undefined && !skinReady(save.hero) ? " / "+heroes[readyHero][0]+" TO CLAIM" : "";
  const note=shopPage===2 ? "GEAR   "+(gearPage+1)+"/"+pages :
    shopPage===1 ? heroes[save.hero][0]+"   LV "+masteryLevel(save.hero)+skinHint : "HEROES   "+(heroPage+1)+"/"+heroPages();
  captionNote(t<feedbackUntil?feedback:note,288,249);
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
  button("BACK", 288, 276, 112, () => (state = "menu"));

}
function results() {
  rect(0, 0, W, H, "#081124ad");
  if (state === "between") {
    menuFrame(113,103,350,112,"dawn");
    captionBox(288,114,324,82);
    label("STAGE " + stageNumber() + " CLEAR", 288, 120, 2, gold);
    label(stageNumber() === 1 ? "DOUBLE JUMP UNLOCKED" : (stats.stagePaid ?? score) + " COINS   " + shards + "/3 GEMS", 288, 149);
    label("NEXT   " + maps[nextMap()].name.toUpperCase(), 288, 177, 2, cream);
    rect(134, 201, 308 * Math.min(1, elapsed / 1.65), 3, gold);
    return;
  }
  const title=state==="won"?"JOURNEY COMPLETE":"GAME OVER";
  const phase=save.reduceMotion?0:elapsed;
  menuVista("treasure");
  menuFrame(104,14,368,296,"treasure");
  // Polished gold rails and glints stay outside the text and button columns.
  for(const y of [16,307]) rect(118,y,340,1,"#fff4ad");
  for(const side of [-1,1]) {
    const x=288+side*153;
    for(let i=0;i<(save.quality?13:4);i++) {
      const a=i*3.7+side+phase*2.5;
      const y=26+((i*71+side*15+280-phase*9%270)%270);
      star(x+side*(5+noise(i)*11),y,i%3?gold:cream,0.55+0.4*Math.sin(a));
    }
  }
  const accent=menuThemes[state==="won"?"dawn":"dusk"][7];
  rect(134,75,308,1,accent);
  for (const x of [135,441]) star(x,45,accent,1.5);
  label(title,288,34,3,accent);
  label(stats.player + "   " + modes[runMode()] + "   STAGE " + stageNumber() + (stats.endless ? "" : " / 13"), 288, 64);
  captionBox(288,78,302,137,91);
  const rows = [
    ["TIME", clockText()],
    ["STAGES", stats.clears],
    ["FOES", stats.kills],
    ["GEMS", stats.gems],
    ["COINS BANKED", stats.coins],
  ];
  rows.slice(0, reveal).forEach(([name, n], i) => {
    const y = 84 + i * 17 + (save.reduceMotion?0:Math.max(0, 6 - (elapsed - rowTime * (i + 1)) * 70));
    const fresh = elapsed - rowTime * (i + 1) < 0.12;
    panel(141, y - 4, 294, 15, fresh ? "#904664" : i % 2 ? "#351635" : "#25112e");
    rect(146, y - 1, 2, 9, fresh ? cream : accent);
    label(name, 205, y);
    label(n, 373, y, 1, i===4 ? gold : "#9effde");
    if (fresh) star(415, y + 3, cream, 0.7);
  });
  if (reveal === 5) {
    label(Math.floor(stats.points * (1 - (1 - tally / 36) ** 2)) + " PTS", 288, 178, 2, gold);
    label("BEST " + save.records[runMode()] + "   " + save.player, 288, 201);
  }
  if (waitingForResults()) return;
  button("NEW RUN", 215, 238, 126, () => start(0), true);
  button("SHOP", 361, 238, 126, () => (state = "shop"));
  const ad=rewardAds.ready("results");
  button("MENU", ad||stats.adBonus?191:288, 279, 110, () => (state = "menu"));
  if(ad) button("WATCH AD +25",354,279,182,()=>rewardAds.watch("results"),true);
  if(stats.adBonus) label("+25 COINS",354,272,2,gold);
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
  captionBox(288,150,274,40);
  label(draftName || "TYPE YOUR NAME", 288, 163, 2, draftName ? cream : "#7690a7");
  if (Math.floor(t * 2) % 2 === 0) rect(draftName ? 292 + draftName.length * 5 : 193, 161, 2, 18, gold);
  captionBox(288,195,302,38);
  label("UP TO 12 LETTERS  NUMBERS  SPACES OR DASHES", 288, 202);
  label(cloudSave.active?"YOUR NAME AND SCORES SYNC WITH YOUR ACCOUNT":"YOUR GUEST PROFILE STAYS ON THIS DEVICE", 288, 218, 1, "#99dce4");
  button("SAVE", 209, 260, 132, acceptName, true);
  button("BACK", 367, 260, 132, cancelName);
}

function profile() {
  backdrop("PROFILE");
  wallet(save.wallet,72,39);
  const id=save.hero, lv=masteryLevel(id), xp=save.mastery[id]%100;
  const mint="#86f6d2", sky="#9ddfff";
  captionBox(147,72,158,171);
  panel(73,77,148,72,"#203954",4);
  for(let i=0;i<6;i++) star(91+(i%3)*12+(i>2?88:0),96+[11,29,5,25,8,18][i],i%2?mint:gold,0.5);
  rect(79,142,136,2,"#326976");
  rect(93,144,108,1,"#62cbaa");
  hero(147,143,2,1,false,false);
  if(save.badge) drawMasteryBadge(147,81);
  else label(cloudSave.active?"CLOUD PROFILE":"GUEST PROFILE",147,82,1,mint);
  label(save.player,147,158,2,gold);
  label(heroes[id][0]+" / "+skins[save.skin],147,182);
  label("LV "+lv+"   "+(lv===30?"MAX LEVEL":xp+" / 100 XP"),147,205,1,mint);
  rect(87,220,120,5,ink);
  rect(87,220,Math.round(120*(lv===30?1:xp/100)),5,mint);

  const scores=modes.map((_,i)=>save.records[i]||0);
  const unlocked=roster.filter(k=>save.owned.includes("hero"+k)).length;
  const bosses=save.guardianHistory.defeated.length;
  [["HIGH SCORE",Math.max(...scores),gold],["MOBS KILLED",save.totalKills,mint],
   ["BOSSES",bosses+"/"+guardians.length,sky]].forEach(([name,value,color],i)=>{
    const x=277+i*93;
    captionBox(x,72,88,42);
    label(name,x,79);
    label(value,x,93,String(value).length>7?"compact":2,color);
  });
  captionBox(370,119,274,98);
  label("ARCADE",270,127,1,sky);
  label("LAST STAGE",365,127,1,sky);
  label("BEST PTS",465,127,1,sky);
  modes.forEach((name,i)=>{
    const y=143+i*14;
    if(i%2===0) rect(240,y-3,260,13,"#35243f");
    label(name,246+(name.length*6-1)/2,y);
    if(save.prestige[i]>0) label("P"+save.prestige[i],308,y,1,gold);
    const latest=save.scores.find(entry=>entry.mode===name);
    label(latest?(latest.won?"CLEAR":latest.stage):"-",365,y,1,mint);
    label(scores[i],465,y,1,gold);
  });
  captionBox(370,221,274,22);
  label("HEROES "+unlocked+"/"+roster.length,291,228,1,sky);
  rect(347,226,1,12,"#704864");
  label("CHALLENGE BEST "+save.bestLegs+(save.bestLegs===1?" LEG":" LEGS"),426,228,1,mint);
  button("EDIT NAME", 140, 267, 138, editName, true);
  button(cloudSave.label,288,267,156,cloudSave.open,cloudSave.active);
  button("BACK", 436, 267, 138, () => (state = "menu"));
  button("RESET DATA", 440, 49, 146, () => {
    resetMessage="";
    state="reset";
  });
}

let resetBusy=false, resetMessage="";
function resetProfileScreen(){
  const cloud=cloudSave.active;
  backdrop(cloud?"RESET CLOUD SAVE?":"RESET GUEST DATA?");
  captionBox(288,76,426,146);
  label(save.player,288,94,1,gold);
  label("LOSE COINS   PURCHASES   SCORES AND RUNS",288,122);
  label(cloud?"NAME AND DEVICE SETTINGS STAY":"LOCAL PROFILE AND SETTINGS ALSO RESET",288,143);
  label(cloud?"GUEST SAVE STAYS SAFE":"GOOGLE SAVES STAY SAFE",288,167,1,"#9beaff");
  const waiting=cloud && cloudSave.label!=="SAVED";
  label(resetBusy?"RESETTING":resetMessage || (waiting?"SYNC YOUR ACCOUNT FIRST":"THIS CANNOT BE UNDONE"),288,199,1,"#ff9999");
  if(resetBusy) return;
  button("CANCEL",181,248,170,()=>state="profile",true);
  if(waiting) return;
  button("ERASE ALL",395,248,170,async ()=>{
    if(resetBusy || state!=="reset") return;
    resetBusy=true;
    try {
      if(cloud){
        await cloudSave.resetProgress();
        state="profile";
      } else {
        localStorage.removeItem("mossbound");
        location.reload();
      }
    } catch {
      resetMessage=cloud?"RESET UNCONFIRMED   RECONNECT TO CHECK":"COULD NOT CLEAR LOCAL SAVE";
    } finally { resetBusy=false; }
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
  wallet(save.wallet,72,39);
  const id = save.hero,
    values = heroStats(id);
  captionBox(288,70,452,164);
  rect(198,83,1,138,"#704864");
  hero(132, 166, 3, 1, false, false);
  label(heroes[id][0], 132, 182, 2, gold);
  label(heroes[id][1], 132, 207);
  statNames.forEach((key, i) => {
    const rank = values.ranks[i],
      v = values[key.toLowerCase()],
      y = 93 + i * 39;
    if(i) rect(211,y-19,163,1,"#704864");
    label(key, 235, y - 9);
    for (let j = 0; j < 3; j++) rect(215 + 14 * j, y + 5, 12, 4, j < rank ? gold : "#476884");
    label(rank === 3 ? String(v) : v + " TO " + (v + boosts[i]), 327, y - 4, 1, "#9beaff");
    button(rank === 3 ? "MAX" : trainingPrices[rank], 445, y, 106, () => train(i), rank < 3);
  });
  captionNote(t<feedbackUntil?feedback:"SPEED IN PIXELS PER SECOND   JUMP IN PIXELS",288,248);
  button("BACK", 288, 277, 118, () => (state = "shop"));
}
