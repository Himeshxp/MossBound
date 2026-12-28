// Pure operations on save.quests. Dates use UTC and timestamps are milliseconds.
const questCatalog = [
  { id:"d_login", period:"daily", event:"login", target:1, coins:25 },
  { id:"d_coins", period:"daily", event:"coin", target:40, coins:25 },
  { id:"d_kills", period:"daily", event:"kill", target:12, coins:35 },
  { id:"d_clear", period:"daily", event:"clear", target:2, coins:40 },
  { id:"d_chest", period:"daily", event:"chest", target:1, coins:40 },
  { id:"d_stomp", period:"daily", event:"kill", flag:"stomp", target:5, coins:35 },
  { id:"d_items", period:"daily", event:"pickup", target:6, coins:30 },
  { id:"w_clear", period:"weekly", event:"clear", target:15, coins:180 },
  { id:"w_kills", period:"weekly", event:"kill", target:100, coins:150 },
  { id:"w_boss", period:"weekly", event:"boss", target:3, coins:200 },
  { id:"w_elite", period:"weekly", event:"kill", flag:"elite", target:10, coins:160 },
  { id:"w_gems", period:"weekly", event:"clear", flag:"allGems", target:4, coins:180 },
  { id:"w_endless", period:"weekly", event:"clear", flag:"endless", target:8, coins:160 },
  { id:"g_first", period:"general", event:"clear", target:1, coins:50, flag:"first" },
  { id:"g_gems", period:"general", event:"gem", target:30, coins:100 },
  { id:"g_boss", period:"general", event:"boss", target:5, coins:150 },
  { id:"g_clean", period:"general", event:"clear", target:3, coins:200, flag:"clean" },
  { id:"g_bank", period:"general", event:"bank", target:1, coins:180 },
  { id:"g_hard", period:"general", event:"clear", flag:"hardClean", target:1, coins:200 },
  { id:"g_finisher", period:"general", event:"boss", flag:"stomp", target:1, coins:180 },
  { id:"g_armed", period:"general", event:"kill", flag:"armed", target:75, coins:150 },
  { id:"g_veteran", period:"general", event:"kill", target:500, coins:350 },
];

function questDay(timestamp) {
  return new Date(timestamp).toISOString().slice(0,10);
}

function questMonday(day) {
  const date=new Date(day);
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  return questDay(date);
}

function normalizeQuests(saved, timestamp) {
  const today = questDay(timestamp);
  const previous = saved?.day;
  const valid = typeof previous === "string" && /^\d{4}-\d{2}-\d{2}$/.test(previous)
    && Number.isFinite(Date.parse(previous)) && questDay(previous) === previous;
  const day = valid && previous > today ? previous : today;
  const week=questMonday(day);
  const progress = {}, claimed = {};
  for (const {id,period,target} of questCatalog) {
    const reset = period === "weekly" ? saved?.week !== week : period === "daily" && previous !== day;
    const count = saved?.progress?.[id];
    claimed[id] = !reset && saved?.claimed?.[id] === true;
    progress[id] = claimed[id] || id==="d_login" ? target : !reset && Number.isSafeInteger(count)
      ? Math.max(0, Math.min(target,count)) : 0;
  }
  return {version:2, day, week, progress, claimed};
}

// Each call represents one physical pickup, kill or stage clear, regardless of value.
function applyQuestEvent(saved, event, timestamp) {
  const quests = normalizeQuests(saved, timestamp);
  for (const q of questCatalog) {
    if (event?.type !== q.event || (q.flag && event[q.flag] !== true)) continue;
    if (quests.progress[q.id] < q.target) quests.progress[q.id]++;
  }
  return quests;
}

// The caller stores the new state and wallet credit together, even on rollover.
function claimQuest(saved, id, timestamp) {
  const quests = normalizeQuests(saved, timestamp);
  const q = questCatalog.find(entry => entry.id === id);
  if (!q || quests.claimed[id] || quests.progress[id] < q.target)
    return {quests, coins:0};
  quests.claimed[id] = true;
  return {quests, coins:q.coins};
}

function trackQuest(event) {
  if (stats.debug || isPractice()) return;
  if (event.type==="clear") {
    event.allGems=shards>=3;
    event.endless=!!stats.endless;
    event.hardClean=event.clean && !activity && !stats.endless && mode>=2;
  }
  walletEvent("event",event);
  awardMastery(event.type);
  const previous=save.quests;
  save.quests=applyQuestEvent(previous,event,Date.now());
  for(const q of questCatalog) {
    if(q.event===event.type && questReady(q) && previous.progress[q.id]<q.target)
      milestonesQueue.push({title:"QUEST COMPLETE",text:questNames[q.id]});
  }
}
function questReady(q) {
  return !save.quests.claimed[q.id] && save.quests.progress[q.id]>=q.target;
}
const milestonesQueue=[];
let rewardFlights=[];
function collectQuest(id,y) {
  if (state!=="quests") return;
  const result=claimQuest(save.quests,id,Date.now());
  save.quests=result.quests;
  if (!result.coins) return;
  walletEvent("claim",id);
  save.wallet+=result.coins;
  persist();
  fx("claim");
  if (!save.reduceMotion) rewardFlights.push({
    y,start:t,amount:result.coins,count:[3,6,10][save.quality],landed:0
  });
  focusIndex=questTab;
}

let questTab=0, questPage=0, questSecond=-1;
function refreshQuestDay() {
  const now=Date.now(), second=Math.floor(now/1000);
  if (second===questSecond) return;
  questSecond=second;
  if (questDay(now)>save.quests.day) {
    save.quests=normalizeQuests(save.quests,now);
    focusIndex=questTab;
    persist();
  }
}
function openQuests() {
  refreshQuestDay();
  questTab=questPage=0;
  state="quests";
}
const questNames={
  d_login:"DAILY LOGIN",
  d_chest:"OPEN A TREASURE CHEST", d_stomp:"DEFEAT FOES BY STOMPING", d_items:"COLLECT TRAIL ITEMS",
  w_elite:"DEFEAT ELITE FOES", w_gems:"CLEAR STAGES WITH ALL 3 GEMS", w_endless:"CLEAR ENDLESS STAGES",
  g_bank:"CASH OUT IN CHALLENGE MODE", g_hard:"HITLESS CLEAR / HARD OR HIGHER",
  g_finisher:"FINISH A BOSS WITH A STOMP", g_armed:"DEFEAT FOES WITH WEAPONS",
  w_clear:"CLEAR STAGES", w_kills:"DEFEAT NON-BOSS ENEMIES", w_boss:"DEFEAT BOSSES",
  d_coins:"COLLECT LOOSE COINS", d_kills:"DEFEAT NON-BOSS ENEMIES",
  d_clear:"CLEAR STAGES", g_first:"CLEAR THE FIRST STAGE OF A RUN",
  g_gems:"COLLECT GEMS", g_boss:"DEFEAT BOSSES",
  g_clean:"CLEAR STAGES WITHOUT A HIT", g_veteran:"DEFEAT NON-BOSS ENEMIES",
};
// Credit the save on click. Only the displayed balance waits for arrivals.
function drawRewards() {
  if (state!=="quests" || save.reduceMotion) {
    rewardFlights.length=0;
    return;
  }
  rewardFlights=rewardFlights.filter(f=>{
    const age=t-f.start;
    let landed=0;
    for (let i=0;i<f.count;i++) {
      const u=(age-i*0.055)/0.55;
      if (u<0) continue;
      if (u>=1) { landed++; continue; }
      const v=u*u*(3-2*u), arc=Math.sin(Math.PI*u);
      const x=427-402*v+arc*((i%3)-1)*26;
      const y=f.y+(22-f.y)*v-arc*(1-v)*(f.y*0.58+6*(i%4));
      if (save.quality) star(x+10,y+4,cream,0.6);
      pickup(x,y,0,true);
    }
    if (landed>f.landed) {
      f.landed=landed;
      if (landed%2 || landed===f.count) fx("coin");
    }
    if (landed) {
      const pulse=age-0.55-(landed-1)*0.055;
      if (pulse<0.2) {
        itemRing(25,22,8+pulse*32,gold,1);
        star(35,14,cream,1);
      }
    }
    return age<0.8+0.055*f.count;
  });
}
function questScreen() {
  backdrop("QUESTS");
  wallet(save.wallet-rewardFlights.reduce((n,f)=>n+Math.round(f.amount*(1-f.landed/f.count)),0));
  const periods=["daily","weekly","general"];
  const period=periods[questTab];
  if(period==="daily"){
    if(rewardAds.ready("daily")) button("WATCH AD +25",438,49,156,()=>rewardAds.watch("daily"),true);
    else if(save.dailyAdDay===save.quests.day) label("+25 CLAIMED",438,48,1,gold);
  }
  const rows=questCatalog.filter(q=>q.period===period)
    .sort((a,b)=>Number(questReady(b))-Number(questReady(a)));
  const pages=Math.ceil(rows.length/3);
  periods.forEach((name,i)=>{
    const x=143+i*145;
    const ready=questCatalog.some(q=>q.period===name && questReady(q));
    button(name.toUpperCase(),x,88,138,()=>{
      questTab=focusIndex=i;
      questPage=0;
    },questTab===i);
    if (ready) rewardDot(x+59,79);
  });
  const visible=rows.slice(questPage*3,questPage*3+3);
  if(visible.length) captionBox(288,111,440,visible.length*44);
  visible.forEach((q,i)=>{
    const y=113+i*44, n=save.quests.progress[q.id];
    if(i) rect(82,y-2,412,1,"#563651");
    const name=questNames[q.id];
    label(name,84+(name.length*6-1)/2,y+8,1,cream);
    rect(84,y+24,124,5,"#40526a");
    rect(84,y+24,124*n/q.target,5,"#62e6b3");
    label(n+"/"+q.target,241,y+23);
    pickup(291,y+20,0);
    label(q.coins,317,y+16,1,gold);
    if (questReady(q)) button(claimButton,427,y+19,128,()=>collectQuest(q.id,y+19));
    else label(save.quests.claimed[q.id]?"CLAIMED":"IN PROGRESS",427,y+16,1,
      save.quests.claimed[q.id]?"#62e6b3":"#aac7d9");
  });
  if (pages>1) {
    for (const dir of [-1,1]) pageArrow(373+dir*110,270,dir,()=>{
      questPage=(questPage+pages+dir)%pages;
      focusIndex=questTab;
    });
    label((questPage+1)+" / "+pages,373,questTab===2?267:255);
  }
  if (questTab!==2) {
    const reset=Date.parse(questTab===1?save.quests.week:save.quests.day)+(questTab===1?7:1)*86400000;
    const seconds=Math.ceil((reset-Date.now())/1000);
    captionNote("RESET IN "+Math.floor(seconds/3600)+"H "+Math.floor(seconds%3600/60)+"M "+seconds%60+"S",373,278);
  }
  button("BACK",157,270,140,()=>state="menu");
}

if(typeof module!=="undefined") module.exports={normalizeQuests,applyQuestEvent,claimQuest};
