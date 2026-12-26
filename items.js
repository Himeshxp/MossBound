// Stable string keys in run saves. Currency keeps the original numeric loot IDs.
const tiers = [
  ["COMMON",35,"#c4cbd3"], ["UNCOMMON",30,"#69ec92"], ["RARE",20,"#58baff"],
  ["EPIC",12,"#ce8aff"], ["LEGENDARY",3,"#ffca47"]
];
const items = {
  medkit: ["MEDKIT",0,0,"HEALS ON CONTACT. LEFT IN PLACE AT FULL HP."],
  magnet: ["MAGNET",1,3,"PULLS NEARBY COINS TOWARD YOU."],
  speed: ["SPEED SHOES",1,4,"BOOSTS WALK AND SPRINT SPEED."],
  jump: ["JUMPY SHOES",1,4,"BOOSTS FULL GROUND JUMP HEIGHT."],
  feather: ["FEATHER",1,6,"SOFT LANDINGS. VOID STILL HURTS."],
  shield: ["SHIELD",2,0,"ABSORBS HITS BEFORE HERO SHIELD. SKIPS VOID."],
  double: ["COIN DOUBLER",2,0,"DOUBLES LOOSE COINS ONLY."],
  armor: ["ARMOR",2,4,"REDUCES DAMAGE BEFORE SHIELDS."],
  wings: ["WINGS",3,10,"PRESS JUMP AFTER AIR JUMPS. VOID STILL HURTS."],
  bomb: ["BOMB",3,0,"BLASTS ORDINARY FOES ON PICKUP. SPARES ELITES AND BOSSES."],
  extra: ["EXTRA HP",3,0,"RAISES MAX AND CURRENT HP FOR THIS RUN."],
  cloak: ["INVISIBILITY",3,9,"HIT A FOE TO BREAK STEALTH AND ALERT NEARBY FOES."],
  freeze: ["TIME FREEZE",4,6,"STOPS FOES AND THEIR SHOTS. CONTACT STILL HURTS."]
};
const limits = {speed:9,jump:9,feather:18,wings:45,lift:260,flaps:2,armor:33,double:16,
  bomb:120,extra:11,maxExtra:33,bossSlow:50};
const exclusions = {3:["medkit","shield","armor","extra"]};
const gearKeys=["shield","magnet","freeze","medkit","reach","bounty",
  ...Object.keys(items).filter(k=>!["shield","magnet","freeze","medkit"].includes(k))];
// About 2,000 coins per 13-stage Easy clear. A reserve buys one use,
// while a rank improves every future pickup. Doubler must pay for itself.
const gearCosts = {
  //        reserve before rounding, upgrade base before half-price scaling
  medkit: [81,243],
  magnet: [105,308],
  speed: [122,356],
  jump: [130,389],
  feather: [146,421],
  shield: [259,729],
  double: [20,486],
  armor: [219,616],
  bomb: [243,648],
  wings: [340,851],
  extra: [470,1013],
  cloak: [292,713],
  freeze: [567,1134],
  reach: [null,405],
  bounty: [null,972]
};
function pickupPrice(k) {
  return Math.round(gearCosts[k][0]/10)*10;
}
function thinPickups(list,seed) {
  // Keep saved loot indices and the original tier rolls. Never remove the sole drop.
  const drops=list.filter(o=>o.key && !o.dead);
  if (drops.length<2) return;
  const random=runRandom(seed,72);
  if (random()<drops.length*0.15) {
    const skipped=drops[Math.floor(random()*drops.length)];
    skipped.dead=true;
    delete skipped.key;
  }
}
// Add 55% to the actual surviving count. Append so old save indices stay valid.
function addBonusPickups(seed) {
  const rng=runRandom(seed,73);
  const count=loot.filter(o=>o.key && !o.dead).length;
  let extra=Math.floor(count*0.55+rng());
  if (!extra) return;
  const sites=[];
  for (const b of blocks) if (!b.lift) {
    for (let x=b.x+T/2;x<b.x+b.w;x+=T) {
      const y=b.y-T;
      if (x>8*T && x<(m.end-12)*T && coinSite(x,y)) sites.push({x,y});
    }
  }
  for (const {x,y} of shuffled(sites,rng)) {
    if (loot.some(o=>!o.dead && (o.key ? Math.abs(x-o.x)<6*T :
        Math.abs(x-o.x)<16 && Math.abs(y-o.y)<18))) continue;
    const key=rollItem(rng,mode);
    if (!key) break;
    loot.push({x,y,type:2,key});
    if (!--extra) break;
  }
}
// Relocate only rolled bombs. Keep loot order and RNG unchanged for saved runs.
function placeBombs() {
  const bombs=loot.filter(o=>!o.dead && o.key==="bomb");
  if (!bombs.length) return;
  const end=(m.warden ? arenaStart(level) : m.end)*T-T;
  const targets=mobs.filter(e=>!e.dead && !e.elite && e.x<end);
  const placed=[];
  for (const bomb of bombs) {
    let best, high=-Infinity;
    for (const b of blocks) {
      if (b.lift) continue;
      const y=b.y-T;
      for (let x=b.x+T/2;x<b.x+b.w;x+=T) {
        if (x<6*T || x>=end || !coinSite(x,y)) continue;
        if (loot.some(o=>o!==bomb && !o.dead && Math.abs(o.x-x)<17 && Math.abs(o.y-y)<20)) continue;
        if (placed.some(o=>Math.abs(o.x-x)<limits.bomb*1.5)) continue;
        // Leave room for the pickup to trigger before the player reaches its centre.
        const nearby=targets.filter(e=>bombTarget(e,limits.bomb-19,x,y));
        if (!nearby.length) continue;
        const between=nearby.some(e=>e.x<x) && nearby.some(e=>e.x>x);
        const farthest=Math.max(...nearby.map(e=>Math.hypot(e.x-x,e.y-e.height/2-y)));
        const distance=nearby.length===1 ? Math.abs(nearby[0].x-x-3*T) : farthest;
        const score=Math.min(3,nearby.length)*500+(between?200:0)-distance
          -Math.abs(x-bomb.x)*0.01;
        if (score>high) { best={x,y}; high=score; }
      }
    }
    if (best) Object.assign(bomb,best);
    placed.push(bomb);
  }
}
function normalizeGear(ranks) {
  // Earlier purchases bundled these four durations with Shield or Magnet.
  return gearKeys.map((k,i)=>{
    const shared={armor:0,speed:1,jump:1,feather:1}[k];
    const rank=ranks?.[i] ?? (shared!=null ? ranks?.[shared] : 0);
    return Number.isInteger(rank) ? Math.max(0,Math.min(3,rank)) : 0;
  });
}
function itemValue(k,rank=save.upgrades[gearKeys.indexOf(k)]) {
  switch (k) {
    case "shield": return 10+3*rank+(save.hero===5?5:0);
    case "medkit": return 33+5*rank;
    case "reach": return 4*rank;
    case "bounty": return rank;
    case "double": return limits.double+3*rank;
    case "bomb": return limits.bomb+8*rank;
    case "extra": return limits.extra+rank;
    case "freeze": case "cloak": return items[k][2]+rank*0.5;
    case "wings": return items[k][2]+rank;
    default: return items[k][2]+2*rank;
  }
}
function gearStat(k,rank) {
  const units={shield:"SH",medkit:"PERCENT",reach:"PX",bounty:"COINS",double:"COINS",bomb:"PX",extra:"HP"};
  return itemValue(k,rank)+" "+(units[k]||"SEC");
}
function eligibleItem(k) {
  return Object.hasOwn(items,k) && !exclusions[mode]?.includes(k);
}
// One copy per type. Swapping never consumes the previous purchase.
function equipPickup(k,expected) {
  if (state!=="itemDetail" || inspected!==k || save.reserved!==expected) return;
  if (k!==expected && !save.storedItems.includes(k)) return;
  if (expected) save.storedItems.push(expected);
  if (expected===k) delete save.reserved;
  else {
    save.storedItems.splice(save.storedItems.indexOf(k),1);
    save.reserved=k;
  }
  persist();
  fx("select");
}
function buyPickup(k) {
  if (state!=="itemDetail" || inspected!==k || save.reserved===k || save.storedItems.includes(k) || !Object.hasOwn(items,k)) return;
  const price=pickupPrice(k);
  if (save.wallet<price) return fx("hit");
  save.wallet-=price;
  if(save.reserved) save.storedItems.push(save.reserved);
  save.reserved=k;
  persist();
  fx("purchase");
}
// The shop pack must be profitable even without difficulty multipliers.
function reserveDoublerUses() {
  return limits.double + itemValue("double");
}
function useReserved() {
  const k=save.reserved;
  if (!k || !eligibleItem(k) || outside || effects[k] && k!=="double" && k!=="extra") return;
  if (k==="bomb" && !mobs.some(e=>bombTarget(e,itemValue(k)))) return;
  if (!activateItem(k,true)) return;
  delete save.reserved;
  saveRun();
}
function bombTarget(e,radius,x=p.x,y=p.y-11) {
  return !e.dead && !e.elite && Math.hypot(e.x-x,e.y-e.height/2-y)<=radius;
}
function magnetRange() {
  return (save.hero===6?170:120)+itemValue("reach");
}
function rollItem(random, difficulty, banned = exclusions[difficulty] || []) {
  const pools = tiers.map((_,i)=>Object.keys(items).filter(k=>items[k][1]===i && !banned.includes(k)));
  const weights = pools.map((pool,i)=>pool.length ? tiers[i][1] : 0);
  let n = random()*weights.reduce((a,b)=>a+b,0);
  for (const [i,w] of weights.entries()) {
    n -= w;
    if (n<0) return pools[i][Math.floor(random()*pools[i].length)];
  }
  return null;
}
let effects = {}, flashes = {};
function beginItems() {
  effects = {};
  flashes = {};
  for (const k of Object.keys(items)) {
    if (!eligibleItem(k)) continue;
    const value = stats.effects?.[k];
    if (!Number.isFinite(value) || value<=0) continue;
    if (items[k][2] || k==="shield") effects[k]=Math.min(value,(stats.endless || activity?.kind==="expedition") && boonSeconds[k] || itemValue(k));
    if (k==="double" && Number.isSafeInteger(value)) effects.double=value;
    if (k==="extra") effects.extra=Math.min(Math.floor(value),limits.maxExtra);
  }
  build.hp += effects.extra || 0;
  stats.effects = effects;
}
function tickItems(d) {
  if (stats.guardTime && (stats.guardTime-=d)<=0) stats.guardTime=stats.guardPoints=0;
  for (const k in effects) if (items[k][2] && (effects[k]-=d)<=0) delete effects[k];
  for (const k in flashes) if ((flashes[k].left-=d)<=0) delete flashes[k];
}
function flashItem(k,seconds=0.6) {
  flashes[k]={x:p.x,y:p.y-11,left:seconds,total:seconds};
}
function mitigate(damage,voidHit) {
  if (voidHit) return damage;
  if (save.hero===9) damage=Math.max(1,damage-2);
  if (effects.armor) damage = Math.round(damage*(1-limits.armor/100));
  if (stats.guardPoints) {
    const used=Math.min(stats.guardPoints,damage);
    stats.guardPoints-=used;
    damage-=used;
    if (!stats.guardPoints) stats.guardTime=0;
    flashItem("impact",0.25);
    if (!damage) fx("crack");
  }
  if (damage && effects.shield) {
    const used = Math.min(effects.shield,damage);
    effects.shield -= used;
    if (!effects.shield) delete effects.shield;
    damage -= used;
    flashItem("impact",0.25);
    burst(p.x,p.y-10,"#70faff");
    fx("crack");
  }
  return damage;
}
function activateItem(k,reserved=false) {
  if (!eligibleItem(k)) return false;
  const value = reserved && k==="double" ? reserveDoublerUses() : itemValue(k);
  if (k==="medkit") {
    if (p.hp>=build.hp) return false;
    const factor=stats.prestige>=2 ? 0.9 : 1;
    p.hp=Math.min(build.hp,p.hp+Math.round(build.hp*value*factor/100));
  } else if (k==="extra") {
    const add=Math.min(value,limits.maxExtra-(effects.extra||0));
    if (!add) return false;
    effects.extra=(effects.extra||0)+add;
    build.hp+=add;
    p.hp+=add;
  } else if (k==="bomb") {
    for (const e of mobs)
      if (bombTarget(e,value))
        damageEnemy(e,e.hp);
  } else if (k==="double") effects.double=(effects.double||0)+value;
  else effects[k]=Math.max(value,effects[k]||0);
  if (k==="cloak") {
    raid=null;
    shots=[];
    if (outside) outside.shots=[];
    for (const e of mobs) {
      e.windup=e.charge=e.evade=e.alert=0;
      e.warn=false;
      e.wait=undefined;
    }
  }
  flashItem(k);
  if (items[k][1]>=2) floatLabel(p.x,p.y-38,items[k][0],tiers[items[k][1]][2],0.75);
  const [name,tier] = items[k];
  notifyPlayer(k==="medkit" && stats.prestige>=2 ? "MEDKIT   "+(value*9/10)+" PERCENT MAX HP" : tiers[tier][0]+"   "+name);
  burst(p.x,p.y-10,tiers[tier][2],14);
  fx(k==="bomb"?"bomb":k==="extra"?"treasure":"item");
  return true;
}
function collectLoot(d) {
  const reach=(save.hero===0?28:save.hero===6?24:19)+itemValue("reach");
  const range=effects.magnet?magnetRange():reach;
  for (const o of loot) {
    if (o.dead) continue;
    if (o.pull && (!effects.magnet || Math.hypot(o.x-p.x,o.y-p.y+11)>=range)) {
      o.x=o.homeX;
      o.y=o.homeY;
      o.pull=0;
    }
    if (Math.abs(o.x-p.x)>range) continue;
    const dx=p.x-o.x,dy=p.y-11-o.y,r=Math.hypot(dx,dy);
    if (!o.type && effects.magnet && r<range && r>9) {
      if (!o.pull) { o.homeX=o.x; o.homeY=o.y; }
      o.pull=Math.min(640,(o.pull||0)+1650*d);
      const f=Math.min(1,o.pull*d/r);
      o.x+=dx*f;
      o.y+=dy*f;
      continue;
    }
    if (r>=(o.type?19:reach)) continue;
    if (o.type>=2) {
      if (!activateItem(o.key)) continue;
      trackQuest({type:"pickup"});
    } else {
      burst(o.x,o.y,"#ffdc59",6);
      fx(o.type?"item":"coin");
      if (!o.type) coinPulse=t;
      trackQuest({type:o.type===1 ? "gem" : "coin"});
      if (o.type===1) {
        shards++;
        stats.gems++;
        earn(5);
      } else {
        // One physical pickup, one allowance, additive bonuses.
        earn(1 + (m.condition?.coins ? 1 : 0) + (effects.double ? 1 : 0));
        if (effects.double && !--effects.double) delete effects.double;
      }
    }
    o.dead=true;
  }
}
