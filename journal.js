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
  if (xp && !stats.debug && !isPractice())
    save.mastery[save.hero]=Math.min(2900,save.mastery[save.hero]+xp);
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
  hero(157,116,2,1,false,false,id,save.outfits[id]||0);
  label(heroes[id][0]+"   LV "+lv,322,76,2,gold);
  rect(214,98,216,6,ink);
  rect(214,98,216*(lv===30?1:xp%100/100),6,"#6fe9bf");
  label(lv===30?"MAX LEVEL":xp%100+" / 100 XP",322,111);
  milestones.forEach((n,i)=>{
    const x=186+i%2*204,y=146+Math.floor(i/2)*38;
    const earned=lv>=n, equipped=save.badge?.id===id && save.badge.index===i;
    panel(x-98,y-17,196,34,ink);
    label("LV "+n,x-75,y-4,1,earned?badgeColors[i]:"#9daebf");
    if (earned) button(equipped?"REMOVE":badgeNames[i]||"TITLE",x+21,y,146,()=>equipBadge(id,i),equipped);
    else label(badgeNames[i]||badgeName(id,i),x+20,y-4,1,"#a3afbf");
  });
  label("FOE 2 XP    STAGE 20 XP    BOSS 30 XP",288,246,1,gold);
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
  label(modes[save.mode]+"   /   FULL CAMPAIGN",288,71);
  for (let rank=0;rank<=3;rank++) {
    const y=99+rank*44, enabled=rank<=maxPrestige(save.mode);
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
  label(g.name,288,82,2,g.edge);
  label("MEDIUM   "+g.hp+" HP    BEST "+timeLabel(save.bossTimes[g.key]),288,106);
  if (unlocked) button("PRACTICE",288,144,196,()=>beginActivity("practice",guardianPage));
  else label("DEFEAT THIS BOSS TO UNLOCK",288,141,1,gold);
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
    cam=(m.end+4)*T-W;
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
  backdrop(activity.won?"COMPLETE":"DEFEATED");
  label(isPractice()?activityHeading():"EXPEDITION",288,92,2,gold);
  label("TIME "+timeLabel(stats.seconds),288,128);
  if (isPractice()) {
    const key=activity.kind==="gauntlet"?"gauntlet":guardians[activity.index].key;
    label("PERSONAL BEST "+timeLabel(save.bossTimes[key]),288,153,1,"#91f1de");
  } else {
    label(activity.legs+(activity.legs===1?" LEG":" LEGS")+"   /   "+save.bestLegs+" BEST",288,153);
    label("BONUS BANKED "+(activity.banked||0)+" COINS",288,180,1,gold);
  }
  button("RETRY",288,222,166,restartCurrent,true);
  button("BACK",288,267,166,leaveActivity);
}

const trails={
  treasure:["TREASURE TRAIL","15 EXTRA COINS ON CLEAR","double"],
  rest:["SANCTUARY","HEAL 15 HP ON ENTRY","medkit"],
  den:["MONSTER DEN","TOUGHER FOES AND A RARE ITEM","shield"]
};
function expeditionScreen() {
  backdrop("EXPEDITION");
  label("THREE TRAILS AND A BOSS",288,88,2,gold);
  label("CHOOSE YOUR ROUTE AT EACH FORK",288,118);
  label("MEDIUM   NO CHECKPOINTS OR REVIVES",288,137);
  label("BANK 75 COINS PER LEG OR RISK THE BONUS TO CONTINUE",288,164,1,"#9fe5ff");
  label("BEST   "+save.bestLegs+" LEGS",288,188,1,gold);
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
  const choices=shuffled(pool,rng), routes=shuffled(Object.keys(trails),rng);
  a.options=routes.slice(0,2).map((key,i)=>({key,map:choices[i]}));
  state="routes";
}
function selectRoute(option) {
  if (state!=="routes" || !activity.options.includes(option)) return;
  activity.path.push(option.map);
  activity.route=option.key;
  start(option.map,false,activity.started);
}
function routeScreen() {
  backdrop("CHOOSE A TRAIL");
  const a=activity;
  label("LEG "+(a.legs+1)+"   /   TRAIL "+(a.path.length+1)+" OF 3   /   "+a.pending+" COINS AT RISK",288,73);
  a.options.forEach(option=>{
    const x=176+224*a.options.indexOf(option);
    const [name,description,icon]=trails[option.key];
    panel(x-106,94,212,146,ink);
    itemSprite(icon,x,119,3);
    label(name,x,145,1,gold);
    label(maps[option.map].name.toUpperCase(),x,162);
    label(description,x,180,1,"#9fe5ff");
    button("ENTER",x,213,148,()=>selectRoute(option));
  });
  button("QUIT",288,270,128,leaveActivity);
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
    a.pending+=75;
    save.bestLegs=Math.max(save.bestLegs,a.legs);
    state="bank";
  } else if (a.path.length===3) enterArena();
  else offerRoutes();
  persist();
}
function settleLeg(cash) {
  if (state!=="bank" || !activity.pending) return;
  if (!cash) return beginLeg();
  activity.banked=activity.pending;
  save.wallet+=activity.pending;
  endActivity(true);
}
function bankScreen() {
  backdrop("LEG COMPLETE");
  label(activity.pending+" BONUS COINS",288,96,2,gold);
  label("CASH OUT NOW OR PLAY ANOTHER LEG FOR 75 MORE",288,137);
  label("DEFEAT OR QUITTING LOSES THE UNBANKED BONUS",288,159,1,"#ffa98e");
  label("YOUR OTHER COINS ARE SAFE",288,182);
  button("CASH OUT",182,233,178,()=>settleLeg(true),true);
  button("CONTINUE",394,233,178,()=>settleLeg(false));
  label("BACK FORFEITS THE BONUS",288,270);
}

