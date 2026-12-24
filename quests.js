// Pure operations on save.quests. Dates use UTC and timestamps are milliseconds.
const questCatalog = [
  { id:"d_coins", period:"daily", event:"coin", target:40, coins:25 },
  { id:"d_kills", period:"daily", event:"kill", target:12, coins:35 },
  { id:"d_clear", period:"daily", event:"clear", target:2, coins:40 },
  { id:"w_clear", period:"weekly", event:"clear", target:15, coins:180 },
  { id:"w_kills", period:"weekly", event:"kill", target:100, coins:150 },
  { id:"w_boss", period:"weekly", event:"boss", target:3, coins:200 },
  { id:"g_first", period:"general", event:"clear", target:1, coins:50, flag:"first" },
  { id:"g_gems", period:"general", event:"gem", target:30, coins:100 },
  { id:"g_boss", period:"general", event:"boss", target:5, coins:150 },
  { id:"g_clean", period:"general", event:"clear", target:3, coins:200, flag:"clean" },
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
    progress[id] = claimed[id] ? target : !reset && Number.isSafeInteger(count)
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
  awardMastery(event.type);
  save.quests=applyQuestEvent(save.quests,event,Date.now());
}
function questReady(q) {
  return !save.quests.claimed[q.id] && save.quests.progress[q.id]>=q.target;
}
function collectQuest(id) {
  if (state!=="quests") return;
  const result=claimQuest(save.quests,id,Date.now());
  save.quests=result.quests;
  if (!result.coins) return;
  save.wallet+=result.coins;
  persist();
  fx("purchase");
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
  w_clear:"CLEAR STAGES", w_kills:"DEFEAT NON-BOSS ENEMIES", w_boss:"DEFEAT BOSSES",
  d_coins:"COLLECT LOOSE COINS", d_kills:"DEFEAT NON-BOSS ENEMIES",
  d_clear:"CLEAR STAGES", g_first:"CLEAR THE FIRST STAGE OF A RUN",
  g_gems:"COLLECT GEMS", g_boss:"DEFEAT BOSSES",
  g_clean:"CLEAR STAGES WITHOUT A HIT", g_veteran:"DEFEAT NON-BOSS ENEMIES",
};
function questScreen() {
  backdrop("QUESTS");
  wallet();
  const period=["daily","weekly","general"][questTab];
  const rows=questCatalog.filter(q=>q.period===period);
  const pages=Math.ceil(rows.length/3);
  ["DAILY","WEEKLY","GENERAL"].forEach((name,i)=>{
    button(name,143+i*145,88,138,()=>{
      questTab=focusIndex=i;
      questPage=0;
    },questTab===i);
  });
  rows.slice(questPage*3,questPage*3+3).forEach((q,i)=>{
    const y=113+i*44, n=save.quests.progress[q.id];
    panel(68,y,440,40,ink);
    label(questNames[q.id],172,y+8,1,cream);
    rect(84,y+24,124,5,"#40526a");
    rect(84,y+24,124*n/q.target,5,"#62e6b3");
    label(n+"/"+q.target,241,y+23);
    pickup(291,y+20,0);
    label(q.coins,317,y+16,1,gold);
    if (questReady(q)) button("CLAIM",427,y+19,128,()=>collectQuest(q.id),true);
    else label(save.quests.claimed[q.id]?"CLAIMED":"IN PROGRESS",427,y+16,1,
      save.quests.claimed[q.id]?"#62e6b3":"#aac7d9");
  });
  if (pages>1) {
    for (const dir of [-1,1]) pageArrow(360+dir*70,270,dir,()=>{
      questPage=(questPage+pages+dir)%pages;
      focusIndex=questTab;
    });
    label((questPage+1)+" / "+pages,360,267);
  } else {
    const reset=Date.parse(questTab===1?save.quests.week:save.quests.day)+(questTab===1?7:1)*86400000;
    const seconds=Math.ceil((reset-Date.now())/1000);
    label("RESET IN "+Math.floor(seconds/3600)+"H "+Math.floor(seconds%3600/60)+"M "+seconds%60+"S",372,267,1,gold);
  }
  button("BACK",157,270,140,()=>state="menu");
}
