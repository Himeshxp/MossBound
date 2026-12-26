// Profile rewards are persistent. Side activities only live in memory and
// never use the campaign's save.run, map cursor or leaderboard.
let activity=null, selectedPrestige=0, masteryPage=0, guardianPage=0;
const arenaMaps=[2,5,8,12];
const milestones=[5,10,15,20,25,30];
const badgeNames=["SPROUT","TRAILBLAZER","RANGER","SENTINEL","CHAMPION"];
const badgeColors=["#82eb98","#65dfff","#a6aaff","#df93ff","#ffbf71",gold];
const journalScreens={
  mastery:masteryScreen, prestige:prestigeScreen,
  bosses:bossScreen, expedition:expeditionScreen, routes:routeScreen,
  bank:bankScreen, activityResult:activityResult
};
function initJournal(profile) {
  for (const key of ["mastery","prestige","bossTimes"]) {
    const data=profile[key];
    if (!data || typeof data!=="object" || Array.isArray(data)) profile[key]={};
  }
  for (const id of roster) {
    const xp=profile.mastery[id];
    profile.mastery[id]=Number.isInteger(xp)?clamp(xp,0,2900):0;
  }
  for (let i=0;i<4;i++) {
    const rank=profile.prestige[i];
    if (!Number.isInteger(rank) || rank<0 || rank>3) delete profile.prestige[i];
  }
  if (!Number.isSafeInteger(profile.bestLegs) || profile.bestLegs<0) profile.bestLegs=0;
}
function journalBack() {
  if (!Object.hasOwn(journalScreens,state)) return false;
  if (activity) leaveActivity();
  else if (state==="prestige") state="modes";
  else state="menu";
  return true;
}
function masteryLevel(id) {
  return 1+Math.floor(save.mastery[id]/100);
}
function awardMastery(event) {
  const xp={kill:2,clear:20,boss:30}[event];
  if (!xp || stats.debug || isPractice()) return;
  const id=save.hero, before=masteryLevel(id);
  save.mastery[id]=Math.min(2900,save.mastery[id]+xp);
  const level=masteryLevel(id);
  if (level>before) {
    const slot=skinLevels.indexOf(level);
    const skin=slot>=0 && skinAction(id,skinOrder[id][slot])==="CLAIM";
    milestonesQueue.push({title:"LEVEL UP",text:heroes[id][0]+"   LV "+level+(skin?"   SKIN READY":"")});
  }
}
function badgeName(id,index) {
  return heroes[id][0]+" "+(badgeNames[index] || "THE LEGEND");
}
function equipBadge(id,index) {
  if (!roster.includes(id) || !Number.isInteger(index) || !milestones[index] ||
      masteryLevel(id)<milestones[index]) return;
  save.badge=save.badge?.id===id && save.badge.index===index ? null : {id,index};
  persist();
  fx("select");
}
function drawMasteryBadge(x,y) {
  const badge=save.badge;
  if (!badge || !roster.includes(badge.id) || !(masteryLevel(badge.id)>=milestones[badge.index])) return;
  const color=badgeColors[badge.index];
  for (const side of [-1,1]) {
    const cx=x+side*65;
    disc(cx,y+3,7,ink);
    disc(cx,y+3,6,color);
    disc(cx,y+3,5,"#304463");
    star(cx,y+3,color,0.9);
  }
  label(badgeName(badge.id,badge.index),x,y,1,color);
}
function masteryScreen() {
  backdrop("HERO MASTERY");
  const id=roster[masteryPage], xp=save.mastery[id], lv=masteryLevel(id);
  for (const dir of [-1,1]) pageArrow(288+dir*201,97,dir,()=>{
    masteryPage=(masteryPage+dir+roster.length)%roster.length;
  });
  captionBox(288,65,328,61);
  hero(157,116,2,1,false,false,id,save.outfits[id]||0);
  label(heroes[id][0]+"   LV "+lv,322,76,2,gold);
  rect(214,98,216,6,ink);
  rect(214,98,216*(lv===30?1:xp%100/100),6,"#6fe9bf");
  label(lv===30?"MAX LEVEL":xp%100+" / 100 XP",322,111);
  captionBox(288,131,408,125,103);
  rect(287,137,1,91,"#704864");
  milestones.forEach((n,i)=>{
    const x=186+i%2*204,y=148+Math.floor(i/2)*35;
    const earned=lv>=n, equipped=save.badge?.id===id && save.badge.index===i;
    label("LV "+n,x-75,y-4,1,earned?badgeColors[i]:"#9daebf");
    if (earned) button(equipped?"REMOVE":badgeNames[i]||"TITLE",x+21,y,146,()=>equipBadge(id,i),equipped);
    else label(badgeNames[i]||badgeName(id,i),x+20,y-4,1,"#a3afbf");
  });
  label("FOE 2 XP    STAGE 20 XP    BOSS 30 XP",288,242,1,gold);
  button("BACK",288,274,130,journalBack);
}

function maxPrestige(i) {
  return i>=0 && i<4 ? Math.min(3,(save.prestige[i]??-1)+1) : 0;
}
function recordPrestige(win) {
  if (!win || stats.endless || stats.debug || activity || stats.origin!==0 ||
      stats.clears!==maps.length || stageNumber()!==maps.length || boss?.hp) return;
  const rank=stats.prestige||0;
  if (rank<=maxPrestige(mode)) save.prestige[mode]=Math.max(save.prestige[mode]??-1,rank);
}
function prestigeText(rank) {
  if (!rank) return "STANDARD CAMPAIGN";
  return "P"+rank+"   PATROLS "+(rank===3?10:5)+" PERCENT FASTER"+
    (rank>=2?"   MEDKIT HEALS 10 PERCENT LESS":"");
}
function prestigeScreen() {
  backdrop("PRESTIGE");
  captionBox(288,64,432,187,19);
  label(modes[save.mode]+"   /   FULL CAMPAIGN",288,71);
  for (let rank=0;rank<=3;rank++) {
    const y=99+rank*44, enabled=rank<=maxPrestige(save.mode);
    if(rank) rect(86,y-21,404,1,"#563651");
    if (enabled) button(rank?"P"+rank:"NORMAL",135,y,116,()=>{
      selectedPrestige=rank;
      state="modes";
    },selectedPrestige===rank);
    else label("LOCKED",135,y-4,1,"#a7b1c0");
    label(rank?"PATROLS "+(rank===3?10:5)+" PERCENT FASTER":"STANDARD RULES",352,y-9,1,gold);
    label(rank>=2?"MEDKIT HEALS 10 PERCENT LESS":"FULL MEDKIT HEALING",352,y+4);
  }
  button("BACK",288,275,134,journalBack);
}

function isPractice() {
  return activity!=null && activity.kind!=="expedition";
}
function timeLabel(seconds) {
  return seconds>0 ? seconds.toFixed(2)+"S" : "---";
}
function gauntletUnlocked() {
  return guardians.every(g=>save.guardianHistory.defeated.includes(g.key));
}
function bossScreen() {
  backdrop("BOSS RUSH");
  const g=guardians[guardianPage], unlocked=canPracticeGuardian(guardianPage);
  for (const dir of [-1,1]) pageArrow(288+dir*193,109,dir,()=>{
    guardianPage=(guardianPage+dir+guardians.length)%guardians.length;
  });
  captionBox(288,68,338,180,99);
  label(g.name,288,80,2,g.light);
  label("MEDIUM   "+g.hp+" HP    BEST "+timeLabel(save.bossTimes[g.key]),288,105);
  rect(137,122,302,1,"#704864");
  if (unlocked) button("PRACTICE",288,144,196,()=>beginActivity("practice",guardianPage));
  else label("DEFEAT THIS BOSS TO UNLOCK",288,139,1,gold);
  if (gauntletUnlocked()) button("GAUNTLET",288,191,196,()=>beginActivity("gauntlet",0));
  else label("GAUNTLET   "+save.guardianHistory.defeated.length+"/4 BOSSES DEFEATED",288,185,1,gold);
  label("GAUNTLET BEST "+timeLabel(save.bossTimes.gauntlet)+"   /   15 HP BETWEEN FIGHTS",288,215);
  label("NO REVIVES   NO COINS OR XP",288,234,1,"#9fe5ff");
  button("BACK",288,270,136,journalBack);
}
function beginActivity(kind,index=0) {
  if (kind==="practice" && !canPracticeGuardian(index)) return;
  if (kind==="gauntlet" && !gauntletUnlocked()) return;
  activity={kind,index,seed:Math.floor(Math.random()*4294967296),legs:0,pending:0,started:false};
  if (isPractice()) enterArena();
  else beginLeg();
}
function enterArena() {
  activity.arena=true;
  activity.route=null;
  start(arenaMaps[activity.index],false,activity.started);
}
function prepareActivityStage() {
  activity.started=true;
  if (activity.arena) {
    mobs=[]; loot=[]; m.spikes=[];
    p.x=boss.left+12;
    p.y=13*T;
    cam=arenaCamera(boss);
    warden(0,p.y,false);
  } else if (activity.route==="rest") p.hp=Math.min(p.hp+15,build.hp);
  else if (activity.route==="den") {
    const rare=Object.keys(items).filter(k=>items[k][1]===2);
    const random=runRandom(activity.seed,66000+stats.clears);
    loot.push({x:p.x,y:p.y-11,type:2,key:rare[Math.floor(random()*rare.length)]});
  }
}
function restartCurrent() {
  if (activity) beginActivity(activity.kind,activity.kind==="practice"?activity.index:0);
  else {
    if (stats.debug) state="debug";
    start(stats.origin,false,false,stats.prestige||0);
  }
}
function leaveActivity() {
  const practice=isPractice();
  activity=null;
  outside=null;
  effects={};
  flashes={};
  mode=save.mode;
  state=practice?"bosses":"expedition";
  persist();
}
function activityHeading() {
  if (isPractice()) return activity.kind==="practice"?"PRACTICE":"GAUNTLET "+(activity.index+1)+"/4";
  return "LEG "+(activity.legs+1)+"   "+(activity.arena?"BOSS":activity.path.length+"/3");
}
function activityStatus() {
  return isPractice() ? timeLabel(stats.seconds) : activity.pending+" AT RISK";
}
function endActivity(won) {
  if (state==="activityResult") return;
  activity.won=won;
  if (won && isPractice()) {
    const key=activity.kind==="gauntlet"?"gauntlet":guardians[activity.index].key;
    save.bossTimes[key]=Math.min(save.bossTimes[key]||Infinity,stats.seconds);
  }
  activity.pending=0;
  state="activityResult";
  persist();
}
function activityResult() {
  const theme=activity.won?"dawn":"dusk";
  const accent=menuThemes[theme][7];
  menuVista(theme);
  menuFrame(130,33,316,267,theme);
  const heading=activity.won?"COMPLETE":"DEFEATED";
  panel(158,18,260,52,"#270f2c",9);
  panel(161,21,254,46,accent,7);
  panel(164,24,248,39,activity.won?"#a83b38":"#581a3b",6);
  for (const x of [189,387]) star(x,44,cream,1.4);
  label(heading,288,36,3,"#501530");
  label(heading,288,33,3,cream);
  label(isPractice()?activityHeading():"CHALLENGE MODE",288,82,2,accent);
  captionBox(288,108,262,86,37);
  label("TIME   "+timeLabel(stats.seconds),288,121,2,cream);
  if (isPractice()) {
    const key=activity.kind==="gauntlet"?"gauntlet":guardians[activity.index].key;
    label("PERSONAL BEST",288,153,1,"#ffc8df");
    label(timeLabel(save.bossTimes[key]),288,168,2,"#85ffcf");
  } else {
    label(activity.legs+(activity.legs===1?" LEG":" LEGS")+"   /   "+save.bestLegs+" BEST",288,153,1,"#85ffcf");
    label("BONUS BANKED "+(activity.banked||0)+" COINS",288,168,2,gold);
  }
  button("RETRY",288,222,166,restartCurrent,true);
  button("BACK",288,267,166,leaveActivity);
}

const trails={
  treasure:["TREASURE TRAIL","15 EXTRA COINS ON CLEAR","double"],
  rest:["SANCTUARY","HEAL 15 HP ON ENTRY","medkit"],
  den:["MONSTER DEN","TOUGHER FOES AND A RARE ITEM","shield"]
};
const challengeReward=200;
function expeditionScreen() {
  backdrop("CHALLENGE MODE");
  captionBox(288,70,274,132,65);
  label("THREE TRAILS AND A BOSS",288,81,2,gold);
  label("CHOOSE A ROUTE AT EACH FORK",288,104);
  label("MEDIUM   NO CHECKPOINTS OR REVIVES",288,119,1,"#ffc8df");
  label("BANK "+challengeReward+" COINS PER LEG",288,145,2,"#85ffcf");
  label("OR RISK THE BONUS AND CONTINUE",288,167);
  label("BEST   "+save.bestLegs+(save.bestLegs===1?" LEG":" LEGS"),288,184,1,gold);
  button("START",288,226,156,()=>beginActivity("expedition"),true);
  button("BACK",288,270,156,journalBack);
}
function beginLeg() {
  activity.path=[];
  activity.index=Math.floor(runRandom(activity.seed,61000+activity.legs)()*guardians.length);
  activity.arena=false;
  offerRoutes();
}
function offerRoutes() {
  const a=activity;
  const rng=runRandom(a.seed,62000+a.legs*4+a.path.length);
  const pool=maps.map((_,i)=>i).filter(i=>i!==arenaMaps[a.index] && !a.path.includes(i));
  const choices=shuffled(pool,rng);
  const hero=save.hero;
  const max=heroStats(hero);
  const run=a.started ? {hero,stats,hp:p.hp,shield:p.shield} : {hero,stats:{},...max};
  // Shuffle ties, then prefer bonuses not seen recently. Only commit on selection.
  const bonuses=shuffled(recoveryPool(run),rng);
  const recent=a.recentBonuses || [];
  const previous=recent.slice(-2);
  const unseen=bonuses.filter(b=>!recent.includes(b.key));
  if (unseen.length>=2) bonuses.sort((l,r)=>Number(recent.includes(l.key))-Number(recent.includes(r.key)));
  else {
    // At full health and shield only four bonuses qualify. Mix the two
    // previous pairs instead of alternating the same two forks forever.
    const first=unseen[0] || bonuses.find(b=>!previous.includes(b.key));
    const second=bonuses.find(b=>previous.includes(b.key));
    bonuses.splice(0,2,first,second);
  }
  const routes=shuffled(Object.keys(trails).filter(key=>key!=="rest" ||
    run.hp<max.hp+(run.stats.effects?.extra||0)),rng);
  if (routes.slice(0,2).some((route,i)=>route==="rest" && bonuses[i].key==="hp")) [routes[0],routes[1]]=[routes[1],routes[0]];
  a.options=routes.slice(0,2).map((key,i)=>({key,map:choices[i],bonus:bonuses[i]}));
  a.popupAt=t;
  state="routes";
}
function selectRoute(option) {
  if (state!=="routes" || !activity.options.includes(option)) return;
  activity.path.push(option.map);
  activity.route=option.key;
  const shown=activity.options.map(o=>o.bonus.key);
  activity.recentBonuses=[...(activity.recentBonuses||[]).slice(-2),...shown];
  start(option.map,false,activity.started);
  const run={stats,hp:p.hp,shield:p.shield};
  applyRecovery(run,option.bonus);
  p.hp=run.hp;
  p.shield=run.shield;
}
function challengePopup(title,bank=false) {
  if (activity.started) world();
  else menuVista("grove");
  const u=save.reduceMotion ? 1 : Math.min(1,(t-activity.popupAt)/0.24);
  ctx.save();
  ctx.globalAlpha=u*0.48;
  rect(0,0,W,H,"#091329");
  ctx.globalAlpha=Math.min(1,u*3);
  const scale=1+0.22*(u-1)**2*(3*(u-1)+2);
  ctx.translate(288,162);
  ctx.scale(scale,scale);
  ctx.translate(-288,-162);
  const width=bank?366:406;
  menuFrame(288-width/2,37,width,252,bank?"dawn":"grove");
  label(title,288,50,2,gold);
  if (save.quality && !save.reduceMotion) {
    for (const dir of [-1,1]) star(288+dir*(82+u*12),57,gold,1+Math.sin(u*Math.PI));
  }
}
function routeScreen() {
  challengePopup("CHOOSE A TRAIL");
  const a=activity;
  captionNote("LEG "+(a.legs+1)+"   /   TRAIL "+(a.path.length+1)+" OF 3   /   "+a.pending+" COINS AT RISK",288,75,cream);
  a.options.forEach(option=>{
    const x=193+190*a.options.indexOf(option);
    const [name,description]=trails[option.key];
    const bonus=option.bonus;
    captionBox(x,90,182,148,66);
    itemSprite(bonus.icon,x,109,2);
    label(bonus.name,x,126,2,gold);
    label(bonus.text,x,145,1,"#90ffea");
    label(name,x,162,1,gold);
    label(description,x,174,1,"#9fe5ff");
    label(maps[option.map].name.toUpperCase(),x,188);
    button("ENTER",x,215,148,()=>selectRoute(option));
  });
  button("QUIT",288,260,128,leaveActivity);
  ctx.restore();
}
function activityClear() {
  if (state!=="play") return;
  const a=activity;
  if (isPractice()) {
    if (a.kind==="gauntlet" && a.index<guardians.length-1) {
      a.index++;
      p.hp=Math.min(build.hp,p.hp+15);
      enterArena();
    } else endActivity(true);
    return;
  }
  trackQuest({type:"clear",first:stats.clears===0,clean:!stats.stageDamaged});
  stats.clears++;
  if (a.route==="treasure") earn(15);
  if (a.arena) {
    a.legs++;
    a.pending+=challengeReward;
    save.bestLegs=Math.max(save.bestLegs,a.legs);
    a.popupAt=t;
    state="bank";
  } else if (a.path.length===3) enterArena();
  else offerRoutes();
  persist();
}
function settleLeg(cash) {
  if (state!=="bank" || !activity.pending) return;
  if (!cash) return beginLeg();
  trackQuest({type:"bank"});
  activity.banked=activity.pending;
  save.wallet+=activity.pending;
  endActivity(true);
}
function bankScreen() {
  challengePopup("LEG COMPLETE",true);
  captionBox(288,78,306,126,47);
  label(activity.pending+" BONUS COINS",288,96,2,gold);
  label("CASH OUT NOW OR PLAY ANOTHER LEG FOR "+challengeReward+" MORE",288,137);
  label("DEFEAT OR QUITTING LOSES THE UNBANKED BONUS",288,159,1,"#ffa98e");
  label("YOUR OTHER COINS ARE SAFE",288,182);
  button("CASH OUT",202,228,164,()=>settleLeg(true),true);
  button("CONTINUE",374,228,164,()=>settleLeg(false));
  captionNote("BACK FORFEITS THE BONUS",288,262,cream);
  ctx.restore();
}

