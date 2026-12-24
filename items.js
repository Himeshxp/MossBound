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
  cloak: ["INVISIBILITY",3,6,"BREAKS TARGET LOCK. CONTACT AND SHOTS STILL HURT."],
  freeze: ["TIME FREEZE",4,4,"STOPS FOES AND THEIR SHOTS. CONTACT STILL HURTS."]
};
const limits = {speed:8,jump:8,feather:15,wings:35,lift:190,armor:30,double:15,
  bomb:82,extra:10,maxExtra:30,bossSlow:40};
const exclusions = {3:["medkit","shield","armor","extra"]};
const gearKeys = ["shield","magnet","freeze","medkit","reach","bounty"];
function itemValue(k) {
  const [guard,pull,ice,heal,reach,bounty] = save.upgrades;
  switch (k) {
    case "shield": return 25+5*guard+(save.hero===5?5:0);
    case "armor": return items[k][2]+2*guard;
    case "speed": case "jump": case "feather": case "magnet":
      return items[k][2]+2*pull;
    case "freeze": return items[k][2]+ice*0.5;
    case "medkit": return 30+5*heal;
    case "reach": return 4*reach;
    case "bounty": return bounty;
    default: return items[k][2] || limits[k];
  }
}
function magnetRange() {
  return (save.hero===6?158:110)+itemValue("reach");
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
    const value = stats.effects?.[k];
    if (!Number.isFinite(value) || value<=0) continue;
    if (items[k][2] || k==="shield") effects[k]=Math.min(value,itemValue(k));
    if (k==="double" && Number.isSafeInteger(value)) effects.double=value;
    if (k==="extra") effects.extra=Math.min(Math.floor(value),limits.maxExtra);
  }
  build.hp += effects.extra || 0;
  stats.effects = effects;
}
function tickItems(d) {
  for (const k in effects) if (items[k][2] && (effects[k]-=d)<=0) delete effects[k];
  for (const k in flashes) if ((flashes[k].left-=d)<=0) delete flashes[k];
}
function flashItem(k,seconds=0.6) {
  flashes[k]={x:p.x,y:p.y-11,left:seconds,total:seconds};
}
function mitigate(damage,voidHit) {
  if (effects.armor) damage = Math.round(damage*(1-limits.armor/100));
  if (!voidHit && effects.shield) {
    const used = Math.min(effects.shield,damage);
    effects.shield -= used;
    damage -= used;
    flashItem("impact",0.25);
    burst(p.x,p.y-10,"#70faff");
    fx("crack");
  }
  return damage;
}
function activateItem(k) {
  const value = itemValue(k);
  if (k==="medkit") {
    if (p.hp>=build.hp) return false;
    p.hp=Math.min(build.hp,p.hp+Math.round(build.hp*value/100));
  } else if (k==="extra") {
    const add=Math.min(value,limits.maxExtra-(effects.extra||0));
    if (!add) return false;
    effects.extra=(effects.extra||0)+add;
    build.hp+=add;
    p.hp+=add;
  } else if (k==="bomb") {
    for (const e of mobs)
      if (!e.dead && !e.elite && Math.hypot(e.x-p.x,e.y-e.height/2-p.y+11)<=value)
        damageEnemy(e,e.hp);
  } else if (k==="double") effects.double=(effects.double||0)+value;
  else effects[k]=value;
  if (k==="cloak") {
    raid=null;
    for (const e of mobs) e.windup=e.charge=e.evade=0;
  }
  flashItem(k);
  const [name,tier] = items[k];
  notifyPlayer(tiers[tier][0]+"   "+name);
  burst(p.x,p.y-10,tiers[tier][2],14);
  fx(k==="bomb"?"bomb":k==="extra"?"treasure":"item");
  return true;
}
function collectLoot(d) {
  const reach=(save.hero===0?28:save.hero===6?24:19)+itemValue("reach");
  const range=effects.magnet?magnetRange():reach;
  for (const o of loot) {
    if (o.dead || Math.abs(o.x-p.x)>range) continue;
    const dx=p.x-o.x,dy=p.y-11-o.y,r=Math.hypot(dx,dy);
    if (!o.type && effects.magnet && r<range && r>9) {
      o.pull=Math.min(640,(o.pull||0)+1650*d);
      const f=Math.min(1,o.pull*d/r);
      o.x+=dx*f;
      o.y+=dy*f;
      continue;
    }
    if (r>=(o.type?19:reach)) continue;
    if (o.type>=2) {
      if (!activateItem(o.key)) continue;
    } else {
      burst(o.x,o.y,"#ffdc59",6);
      fx(o.type?"item":"coin");
      if (o.type===1) {
        shards++;
        stats.gems++;
        earn(5);
      } else if (effects.double) {
        earn(2);
        effects.double--;
      } else earn(1);
    }
    o.dead=true;
  }
}
