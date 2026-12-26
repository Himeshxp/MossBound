const assert = require("node:assert/strict");
const source = require("node:fs").readFileSync("quests.js","utf8");
const {questCatalog, normalizeQuests, applyQuestEvent, claimQuest} =
  new Function(source + "\nreturn {questCatalog, normalizeQuests, applyQuestEvent, claimQuest}")();

const now = Date.parse("2026-12-31T23:59:59.999Z");
const fresh = normalizeQuests(undefined,now);
assert.equal(fresh.day,"2026-12-31");
assert.equal(questCatalog.length,22);
assert.equal(claimQuest(fresh,"unknown",now).coins,0);
assert.equal(normalizeQuests({progress:{g_gems:-1}},now).progress.g_gems,0);
for (const q of questCatalog) {
  if (q.event==="login") {
    const paid=claimQuest(fresh,q.id,now);
    assert.equal(paid.coins,25);
    assert.equal(claimQuest(JSON.parse(JSON.stringify(paid.quests)),q.id,now).coins,0);
    assert.equal(claimQuest(paid.quests,q.id,now+1).coins,25);
    continue;
  }
  let data = fresh;
  const event = {type:q.event};
  if (q.flag) {
    assert.equal(applyQuestEvent(fresh,event,now).progress[q.id],0);
    event[q.flag]=true;
  }
  for (let i=1;i<q.target;i++) data = applyQuestEvent(data,event,now);
  assert.equal(claimQuest(data,q.id,now).coins,0);
  data = applyQuestEvent(data,event,now);
  assert.equal(data.progress[q.id],q.target);
  assert.equal(applyQuestEvent(data,event,now).progress[q.id],q.target);
  const paid = claimQuest(data,q.id,now);
  assert.equal(paid.coins,q.coins);
  assert.equal(data.claimed[q.id],false);
  assert.equal(claimQuest(JSON.parse(JSON.stringify(paid.quests)),q.id,now).coins,0);
}
let data = applyQuestEvent(fresh,{type:"clear"},now);
assert.equal(data.progress.g_clean,0);
assert.equal(data.progress.g_first,0);
data = applyQuestEvent(data,{type:"clear",first:true,clean:true},now);
assert.equal(claimQuest(data,"d_clear",now+1).coins,0);
data = claimQuest(data,"g_first",now).quests;
data = claimQuest(data,"d_clear",now).quests;
assert.deepEqual(normalizeQuests(data,now-86400000),data);
for (const time of [now+1,now+3*86400000]) {
  const next = normalizeQuests(data,time);
  assert.equal(next.progress.d_clear,0);
  assert.equal(next.claimed.d_clear,false);
  assert.equal(next.progress.g_clean,1);
  assert.equal(next.claimed.g_first,true);
}
assert.deepEqual(fresh,normalizeQuests(null,now));
const sunday=Date.parse("2027-01-03T23:59:59.999Z");
assert.equal(normalizeQuests(data,now+1).progress.w_clear,2);
assert.equal(normalizeQuests(data,sunday).week,"2026-12-28");
assert.equal(normalizeQuests(data,sunday+1).progress.w_clear,0);
assert.equal(normalizeQuests(data,sunday+1).progress.g_clean,1);
console.log("Quest rules passed for all 22 quests and UTC rollover.");
