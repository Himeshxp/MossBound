import rules from "./economy.js";
import quests from "./quests.js";
const {heroes,gearKeys,gearPrice,trainingPrices,weaponPrices,tuningPrice,reviveCost,
  pickupPrice,items,coinRates,challengeReward,skinLevels,skinOrder,masteryXP,
  masteryCap,levelForXP,milestones}=rules;

const integer=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
function requireValid(ok){
  if(!ok) throw new Error("Invalid transaction");
}
function inventory(s){
  return [...s.storedItems,...(s.reserved===undefined?[]:[s.reserved])].sort();
}
const empty=()=>({
  wallet:0,owned:["hero0","skin0"],storedItems:[],training:{},
  upgrades:gearKeys.map(()=>0),fireRanks:weaponPrices.map(()=>0),
  weaponRanks:weaponPrices.map(()=>[0,0,0])
});

function checkCosmetics(profile,owned,mastery){
  // Keep purchases from the original global skin shop. New skins belong
  // to a specific owned hero and must be unlocked at that hero's level.
  for(const key of profile.owned){
    if(owned.has(key)) continue;
    const match=typeof key==="string" && /^skin:(0|[3-9]|10|11):([1-3])$/.exec(key);
    requireValid(match && owned.has("hero"+match[1]));
    const slot=skinOrder[match[1]].indexOf(Number(match[2]));
    requireValid(levelForXP(mastery[match[1]])>=skinLevels[slot]);
    owned.add(key);
  }
  requireValid(profile.owned.length===owned.size && new Set(profile.owned).size===owned.size);
  function canWear(hero,dye){
    return Object.hasOwn(heroes,hero) && integer(dye,3) &&
      (dye===0 || owned.has("skin"+dye) || owned.has("skin:"+hero+":"+dye));
  }
  requireValid(canWear(profile.hero,profile.skin));
  for(const [hero,dye] of Object.entries(profile.outfits??{})) requireValid(canWear(hero,dye));
  if(profile.badge!=null){
    const {id,index}=profile.badge;
    requireValid(integer(id,11) && owned.has("hero"+id) && integer(index,milestones.length-1)
      && levelForXP(mastery[id])>=milestones[index]);
  }
}

// Replay against the last committed state. The browser's wallet is only a
// consistency check. Counters are kept in the same conditional write as the save.
export function settle(previous,profile,operations,reset,now=Date.now()){
  requireValid(Array.isArray(operations) && operations.length<=5000);
  if(!previous || reset) requireValid(!operations.length);
  const base=previous && !reset ? previous : empty();
  const ledger=structuredClone(previous?._ledger ?? {at:now,budget:1800});
  // Limit bursts even across reconnects, reset, and multiple browser tabs.
  // Gameplay events are client observations, not proof of human play.
  const elapsed=Math.max(0,now-ledger.at);
  ledger.budget=Math.min(1800,ledger.budget+elapsed*0.015);
  ledger.xpBudget=Math.min(500,(ledger.xpBudget??500)+elapsed*0.008);
  ledger.at=now;
  const mastery=Object.fromEntries(Object.keys(heroes).map(id=>[id,base.mastery?.[id]??0]));
  const prestige={...base.prestige};
  let open=base.open??0;
  let bossWins=0;
  let wallet=base.wallet;
  const owned=new Set(base.owned), packs=new Set(inventory(base));
  const ranks=[...base.upgrades], fire=[...base.fireRanks];
  const weapons=structuredClone(base.weaponRanks), training=structuredClone(base.training);
  let progress=quests.normalizeQuests(base.quests,now);
  let event, stage=ledger.stage;
  if(reset) {
    delete ledger.stage;
    delete ledger.campaign;
  }
  function spend(cost){
    requireValid(Number.isSafeInteger(cost)&&cost>0&&cost<=wallet);
    wallet-=cost;
  }
  function award(amount){
    requireValid(Number.isSafeInteger(amount)&&amount>0&&amount<=ledger.budget);
    ledger.budget-=amount;
    wallet+=amount;
  }
  for(const op of operations){
    requireValid(Array.isArray(op));
    const [kind,id,slot,paid]=op;
    switch(kind){
      case "stage": {
        requireValid(integer(id,5) && integer(slot,id===4?Number.MAX_SAFE_INTEGER:12));
        const challenge=id===5;
        const prior=challenge?stage:ledger.campaign;
        const resumed=paid==="resume" && !challenge;
        const fresh=paid==="start";
        requireValid(fresh || resumed || paid==="next");
        const hero=op[4]??profile.hero;
        requireValid(integer(hero,11) && owned.has("hero"+hero));
        if(fresh && !challenge) requireValid(slot===(id===4?1:0));
        if(!fresh && !prior) requireValid(resumed && base.run && slot<=(id===4?base.run.stats?.depth:open));
        if(!fresh && prior?.hero!=null) requireValid(hero===prior.hero);
        const rank=op[5]??(fresh?0:prior?.rank??base.run?.stats?.prestige??0);
        if(id<4) requireValid(integer(rank,3) && rank<=(prestige[id]??-1)+1 &&
          (fresh || prior?.rank==null || rank===prior.rank));
        if(resumed) requireValid(id===0 || id===1 || id===4);
        if(!fresh && prior) requireValid(prior.mode===id);
        if(resumed && prior?.slot===slot && !prior.cleared){
          stage=ledger.stage=prior;
          break;
        }
        if(!fresh && prior) requireValid(prior.cleared && (challenge || slot===prior.slot+1));
        const legStep=challenge && !fresh ? (prior.legStep+1)%4 : 0;
        const boss=challenge?legStep===3:id===4?slot%3===0:rules.bossStages[id].includes(slot);
        stage=ledger.stage={mode:id,slot,boss,legStep,hero,rank,counts:{},
          pending:fresh?0:prior?.pending||0,
          remainder:fresh?0:prior?.remainder??base.run?.stats?.coinRemainder??0};
        if(!challenge) ledger.campaign=stage;
        break;
      }
      case "event":
        requireValid(stage && (!stage.cleared || id?.type==="bank"));
        const caps={coin:300,gem:3,kill:100,chest:1,boss:stage.boss?1:0,pickup:100,clear:1,bank:1};
        requireValid(typeof id?.type==="string" && Object.hasOwn(caps,id.type));
        stage.counts[id.type]=(stage.counts[id.type]||0)+1;
        requireValid(stage.counts[id.type]<=caps[id.type]);
        if(id.type==="boss") bossWins++;
        if(id.type==="clear"){
          requireValid(!stage.boss || stage.counts.boss===1);
          stage.cleared=true;
          if(stage.mode<4){
            open=Math.max(open,Math.min(stage.slot+1,12));
            if(stage.slot===12){
              const rank=stage.rank??0;
              prestige[stage.mode]=Math.max(prestige[stage.mode]??-1,rank);
            }
          }
        }
        if(Object.hasOwn(masteryXP,id.type)){
          const hero=stage.hero??profile.hero;
          requireValid(owned.has("hero"+hero));
          const gain=Math.min(masteryXP[id.type],masteryCap-mastery[hero]);
          requireValid(ledger.xpBudget>=gain);
          ledger.xpBudget-=gain;
          mastery[hero]+=gain;
        }
        if(id.type==="bank") requireValid(stage.mode===5 && stage.cleared && stage.boss);
        if(stage.mode!==5) ledger.campaign=stage;
        event=id;
        progress=quests.applyQuestEvent(progress,id,now);
        break;
      case "earn": {
        requireValid(event && integer(id,100) && slot===(stage.mode===5?0:stage.mode));
        const allowed={coin:[1,2,3],gem:[5],kill:[(event.elite?9:3)+ranks[5]],
          chest:[50,55,60],boss:[100],clear:[15]};
        requireValid(allowed[event.type]?.includes(id));
        if(event.type==="clear") requireValid(stage.mode===5);
        const value=id*coinRates[slot]+stage.remainder;
        requireValid(paid===Math.floor(value/100));
        stage.remainder=value%100;
        award(paid);
        if(event.type==="boss" && stage.mode===5){
          requireValid(ledger.budget>=challengeReward);
          ledger.budget-=challengeReward;
          stage.pending++;
        }
        event=null;
        break;
      }
      case "bank":
        requireValid(event?.type==="bank" && id===stage.pending && id>0);
        stage.pending=0;
        wallet+=id*challengeReward;
        event=null;
        break;
      case "claim": {
        const result=quests.claimQuest(progress,id,now);
        requireValid(result.coins>0);
        progress=result.quests;
        wallet+=result.coins;
        break;
      }
      case "hero":
      case "weapon":
        requireValid(integer(id,kind==="hero"?11:5)&&!owned.has(kind+id));
        spend(kind==="hero"?heroes[id]?.[2]:weaponPrices[id]);
        owned.add(kind+id);
        break;
      case "upgrade":
        requireValid(integer(id,ranks.length-1));
        spend(gearPrice(id,ranks[id]++));
        break;
      case "train": {
        requireValid(integer(id,11)&&owned.has("hero"+id)&&integer(slot,3));
        const row=training[id]??=[0,0,0,0];
        spend(trainingPrices[row[slot]++]);
        break;
      }
      case "tune":
        requireValid(integer(id,5)&&owned.has("weapon"+id)&&integer(slot,3));
        spend(tuningPrice(id,slot,slot?weapons[id][slot-1]++:fire[id]++));
        break;
      case "pack":
        requireValid(typeof id==="string"&&Object.hasOwn(items,id)&&!packs.has(id));
        spend(pickupPrice(id));
        packs.add(id);
        break;
      case "use":
        requireValid(packs.delete(id));
        break;
      case "revive":
        requireValid(integer(id,100000));
        spend(reviveCost(id));
        break;
      default: requireValid(false);
    }
  }
  requireValid(wallet===profile.wallet && Number.isSafeInteger(wallet));
  requireValid(profile.open===open);
  const history=profile.guardianHistory;
  const earlier=new Set(base.guardianHistory?.defeated??[]);
  const defeated=new Set(history?.defeated??[]);
  requireValid(Array.isArray(history?.defeated) && defeated.size===history.defeated.length);
  requireValid(!history.legacyPractice || (previous && !reset && (base.guardianHistory==null || base.guardianHistory.legacyPractice===true)));
  for(const key of earlier) requireValid(defeated.has(key));
  for(const key of defeated) requireValid(["warden","frostJaw","voidMoth","ashKing"].includes(key));
  requireValid(defeated.size-earlier.size<=bossWins);
  for(const id of Object.keys(heroes)) requireValid((profile.mastery?.[id]??0)===mastery[id]);
  for(let mode=0;mode<4;mode++) requireValid(profile.prestige?.[mode]===prestige[mode]);
  checkCosmetics(profile,owned,mastery);
  if(profile.run?.hero!=null) requireValid(owned.has("hero"+profile.run.hero));
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  requireValid(same([...packs].sort(),inventory(profile)) && same(ranks,profile.upgrades)
    && same(fire,profile.fireRanks) && same(weapons,profile.weaponRanks));
  for(const id of new Set([...Object.keys(training),...Object.keys(profile.training)])){
    requireValid(same(training[id],profile.training[id]));
  }
  return {...profile,wallet,owned:[...owned],mastery,prestige,open,quests:progress,_ledger:ledger};
}
