// Zero-based stage indices, ordered by difficulty.
const bossStages = [[12], [2, 12], [2, 5, 8, 12], [2, 5, 8, 10, 12], [2, 5, 8, 11, 12]];
// Shared browser and server prices. Array indices are persistent save IDs.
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

const coinRates = [100,125,160,225,135];

const heroes = {
  0: ["PIP", "WIDER COIN REACH", 0],
  3: ["FINN", "LATE LEDGE JUMP", 2750],
  4: ["BEA", "QUICK BRAKING", 3750],
  5: ["RIVET", "5 MORE SHIELD", 5500],
  6: ["ORBIT", "MAGNET BOOST", 3750],
  7: ["POGO", "HIGHER STOMP", 4500],
  8: ["MOMO", "HIGHER AIR JUMP", 8000],
  9: ["KNIGHT","-2 HIT DAMAGE",10000],
  10: ["SHADE","12% SLOWER FALL",12000],
  11: ["EMBER","+3 STOMP DAMAGE",6500],
};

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
const masteryXP={kill:2,clear:20,boss:30};
const masteryCap=2900;
const milestones=[5,10,15,20,25,30];
const levelForXP=xp=>1+Math.floor(xp/100);

const gearSteps = [1, 2, 4];
const trainingPrices = [300, 650, 1000];

const weaponPrices=[2000,5000,10000,15000,3000,12000];
const ratePrices = [260, 452, 680, 972, 1296];
function tuningPrice(i,stat,rank) {
  const price=ratePrices[rank];
  if (!price) return;
  // Fire rate compounds with damage. Heavy shots and volleys gain 2-3 damage per rank.
  const premium=stat===0 || (stat===3 && (i===2 || i===3 || i===5));
  const cost=premium ? price*1.25 : price;
  const unit=cost>=1000 ? 1000 : 25;
  return Math.round(cost/unit)*unit;
}

const challengeReward=200;


function gearPrice(index,rank){
  const step=gearSteps[rank];
  if(step) {
    const price=Math.round(gearCosts[gearKeys[index]][1]*step/2);
    return 50*Math.round(price/50);
  }
}
function reviveCost(rank){
  return [100,300,800,1600,3200][rank] ?? 6400*(rank-4);
}
function walletEvent(...operation){
  if(typeof cloudSave!=="undefined") cloudSave.record(operation);
}
if(typeof module!=="undefined") module.exports={skinOrder,skinLevels,masteryXP,masteryCap,milestones,levelForXP,bossStages,heroes,gearKeys,gearPrice,trainingPrices,
  weaponPrices,tuningPrice,reviveCost,pickupPrice,items,coinRates,challengeReward};
