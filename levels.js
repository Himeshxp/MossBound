// Coordinates are in tiles. Solid shelves have a fourth parameter (depth).
const maps=[
// Keep the tunnel slot for seeded layouts and saved enemy IDs, but never spawn it.
{name:'Fern Falls',retiredMob:6,theme:0,end:164,flag:79,bridges:[44,127],spring:[41,14],chest:[94,16],mills:[13,77],
 land:[[0,14,16],[18,13,9],[29,11,6],[37,14,7],[44,14,7,1],[51,14,3],[43,10,4,1],[49,7,5,1],[56,12,8],[57,6,4,1],[62,8,3,1],[66,10,5],[74,12,8],[85,9,16,4],[82,16,25],[89,6,4,1],[96,5,4,1],[101,12,6,1],[109,14,8],[120,12,6],[127,15,8,1],[136,11,7],[145,13,6],[153,14,15]],
 lifts:[[127,12,5,0]],spikes:[[23,13,2],[48,14,1],[92,9,2],[114,14,2],[148,13,1]],
 mobs:[[10,14,4],[32,11,2],[39,14,2,2],[59,12,3,2],[67,7,2,1],[88,9,2],[98,16,2,2],[111,14,2],[139,11,2,3],[157,14,3]],
 gems:[[51,5],[92,15],[132,8]], buffs:[[33,9],[58,5],[103,10],[141,9]],
 trails:[[6,12,4],[15,10,4],[29,9,4],[43,8,3],[56,4,4],[65,8,5],[76,10,4],[86,15,5],[96,4,3],[102,10,4],[118,9,4],[129,9,5],[145,10,4],[157,12,4]]},
{name:'Ember Ridge',theme:1,end:184,flag:94,bridges:[19,77,137],spring:[57,12],chest:[113,15],mills:[55],
 land:[[0,14,11],[13,12,6],[19,12,2,1],[21,10,6],[77,15,5,1],[137,15,4,1],[141,12,2,1],[30,13,8],[40,11,4],[47,9,5],[54,12,13],[58,8,4,1],[64,5,4,1],[69,10,5],[84,12,12],[86,8,4,1],[91,6,4,1],[96,10,5],[104,8,4,1],[110,8,12,4],[101,15,25],[124,11,4,1],[128,13,6],[144,9,5],[151,11,5],[158,13,6],[166,10,4],[172,12,16]],
 lifts:[[75,10,6,0],[135,13,4,-4]],spikes:[[16,12,2],[33,13,3],[60,12,2],[87,12,2],[114,8,3],[109,15,1],[119,15,1],[160,13,2],[176,12,3]],
 mobs:[[7,14,2],[24,10,2,2],[42,8,2,1],[49,9,2,3],[56,12,2],[65,12,1],[71,7,2,1],[85,12,1,2],[98,10,2],[112,8,1],[116,15,2,2],[125,8,2,1],[131,13,2,3],[146,9,2],[153,8,2,1],[168,7,2,1],[181,12,2,2]],
 gems:[[66,3],[115,14],[140,6]],buffs:[[25,8],[55,10],[94,10],[123,14],[155,9]],
 trails:[[5,12,4],[14,9,4],[22,8,4],[32,10,5],[40,9,4],[48,7,3],[58,6,4],[64,3,2],[70,8,3],[77,7,5],[90,10,4],[103,14,5],[113,5,5],[122,14,4],[129,11,4],[139,7,3],[151,9,4],[165,8,4],[176,9,4]]},
 // Moonlit aqueduct, flooded crypt, bell towers and the warden's court.
 {name:'Moonkeep',theme:2,end:182,flag:96,bridges:[12,38,64,118,148],spring:[32,14],chest:[78,16],mills:[],
 land:[[0,13,12],[12,13,8,1],[20,11,6],[28,14,10],[32,8,4,1],[38,14,8,1],[39,6,5,1],[46,11,6],[54,9,5],[61,12,3],[64,12,5,1],
 [72,9,17,4],[69,16,24],[76,6,5,1],[84,5,4,1],[90,12,3,1],[95,13,10],[107,10,5],[115,8,3],[118,8,7,1],[126,11,6],[134,13,7],[137,8,4,1],[144,10,4],[148,10,8,1],[156,13,30]],
 lifts:[[42,10,0,-3],[120,14,2,-2],[140,12,0,-3]],
 spikes:[[16,13,2],[41,14,2],[81,16,1],[81,9,2],[110,10,1],[129,11,2],[151,10,2]],
 mobs:[[8,13,3,2],[24,11,1,3],[36,14,2],[42,10,2,1],[49,11,2,2],[56,9,2,3],[66,9,2,1],[74,9,2],[86,16,2],[102,13,2,2],[117,5,2,1],[127,11,1,3],[136,13,2,2],[146,7,2,1]],
 gems:[[41,5],[85,15],[139,6]],buffs:[[21,10],[51,9],[93,11],[123,7],[158,12]],
 trails:[[5,11,4],[14,10,5],[21,9,3],[29,12,3],[33,7,3],[39,5,2],[40,12,4],[47,9,4],[55,7,3],[63,10,5],[70,15,5],[77,5,3],[84,4,4],[89,15,4],[96,11,5],[107,8,4],[116,6,4],[121,13,4],[129,8,4],[135,11,5],[144,8,4],[150,7,4]]}
]
// Each 24-tile crossing joins the next at a safe landing near row 13.
// Local coordinates let bridges, patrols, loot and lifts move together.
const crossings={
  // Themed routes. Each spans 24 tiles and rejoins the trail at its far end.
  K:{land:[[0,13,5],[5,11,4],[9,9,6],[15,11,4],[19,13,5],[11,5,3,1]],mobs:[[12,9,2,2]],gem:[12,4]},
  L:{land:[[0,12,3],[3,13,18,1],[21,12,3],[5,9,4,1],[11,7,4,1],[17,9,4,1]],bridges:[3],spikes:[[10,13,2]],mobs:[[12,13,4]],gem:[13,6]},
  M:{land:[[0,13,4],[6,10,3],[12,7,4],[18,10,3],[21,13,3],[9,15,8,1]],lifts:[[4,15,0,-6,2],[16,15,0,-6,2]],mobs:[[14,7,1,3]],gem:[14,6]},
  N:{land:[[0,12,5],[5,15,14],[8,10,8,1],[10,6,4,1],[19,12,5]],mobs:[[12,15,5],[17,9,2,1]],spikes:[[10,15,2]],gem:[12,5]},
  O:{land:[[0,13,4],[10,10,4],[20,13,4]],lifts:[[4,13,2,-3],[14,10,2,3]],mobs:[[12,7,2,1]],gem:[12,8]},
  P:{land:[[0,13,4],[7,10,3,1],[13,6,4,1],[20,12,4],[10,15,4]],lifts:[[4,15,0,-6,3],[16,14,0,-6]],mobs:[[12,15,1]],gem:[15,5]},
  Q:{land:[[0,11,4],[4,15,16],[20,11,4],[7,11,3,1],[14,9,4,1]],spikes:[[7,15,2],[16,15,2]],mobs:[[12,12,2,1]],gem:[16,8]},
  R:{land:[[0,13,4],[8,11,8],[20,13,4],[10,7,4,1]],lifts:[[4,14,0,-6],[16,8,0,6]],spikes:[[11,11,3]],mobs:[[12,7,1,3]],gem:[12,6]},
  S:{land:[[0,12,5],[5,16,14,1],[19,11,5],[7,8,4,1],[14,6,4,1]],bridges:[5],lifts:[[11,14,0,-5]],mobs:[[12,16,5],[16,6,1]],gem:[16,5]},
  T:{land:[[0,13,4],[4,10,4],[8,7,8],[16,10,4],[20,13,4]],spikes:[[11,7,3]],mobs:[[6,10,1,3],[18,10,1,2]],gem:[12,4]},
  A:{land:[[0,13,7],[9,11,6],[17,9,4],[21,13,3]],spikes:[[11,11,2]],mobs:[[5,13,2,2]],gem:[19,7]},
  B:{land:[[0,12,4],[4,12,15,1],[19,12,5],[8,8,4,1],[14,6,4,1]],bridges:[4],spikes:[[7,12,2],[14,12,3]],mobs:[[21,12,2,3]],gem:[16,5]},
  C:{land:[[0,13,6],[7,16,10,1],[18,11,6]],bridges:[7],lifts:[[6,12,7,-3]],mobs:[[20,11,2,2]],gem:[14,7]},
  D:{land:[[0,12,4],[7,9,12,4],[4,16,17],[21,13,3],[11,6,4,1]],mobs:[[16,9,2]],spikes:[[10,9,2]],gem:[17,15]},
  E:{land:[[0,13,8],[9,9,3],[14,6,4,1],[19,11,5],[10,15,8,1]],bridges:[10],mobs:[[7,10,2,1],[22,11,1,3]],gem:[16,5]},
  F:{land:[[0,13,5],[8,11,3],[14,9,3],[20,12,4]],lifts:[[5,15,0,-5,3],[17,15,0,-4,3]],mobs:[[10,8,2,1]],gem:[15,6]},
  G:{land:[[0,13,10],[11,10,4],[16,13,8],[5,8,4,1],[10,5,3,1]],spikes:[[6,13,3],[18,13,2]],mobs:[[13,10,1,2],[22,13,1]],gem:[11,4]},
  H:{land:[[0,11,5],[6,14,12],[19,12,5],[8,10,3,1],[14,7,4,1]],spikes:[[11,14,3]],mobs:[[9,14,2,2],[21,12,2,3]],gem:[15,5]},
  I:{land:[[0,13,6],[9,10,5],[17,13,7],[14,7,5,1]],spikes:[[19,13,3]],mobs:[[11,10,2,3],[17,9,2,1]],gem:[16,6]},
  J:{land:[[0,13,6],[7,15,12,1],[19,11,5],[10,9,4,1]],bridges:[7],spikes:[[9,15,2],[15,15,2]],lifts:[[14,12,1,-5]],mobs:[[21,11,2,2]],gem:[12,7]}
};
const journeys=[
 ["Sun Dunes",0,"KCDTHG","desert"],["Lantern Bay",1,"LHEDSK","festival"],["Ice Spires",2,"MEADJO","ice"],
 ["Hollow Wood",0,"NDQHCI","horror"],["Lava Locks",1,"OIFDRA","lava"],["Moon Drift",2,"PFBIDM","moon"],
 ["Mire Trail",0,"QJDNGL","marsh"],["Brass Peak",1,"RGCTDO","forge"],["Night Tide",2,"SJDEPF","aurora"],
 ["Last Crown",2,"TFMDGR","crown"]
];
// A saved pickup or wound refers to the exact section ordering when collected.
const legacyPaths = ["ACDBHG","BHEDFC","FEADJB","GDBHCI","CIFDAG","JFBIDE","EJDIGH","IGCFDJ","HJDEIF","JFIDGE"];
// Separate streams keep a route stable when another feature draws random numbers.
// Pick the first effect on an independent stream, then alternate so each
// six-stage interval brings a change. No extra save fields or route rolls.
function endlessCondition(run) {
  if (!run.endless || run.depth <= 6) return null;
  const block = Math.floor((run.depth - 7) / 6);
  const first = runRandom(run.seed ?? 0, 41001)() < 0.5 ? 0 : 1;
  const coins = (first + block) % 2 === 0;
  return {
    coins,
    label: coins ? "2X COINS" : "PATROLS 1.1X",
    left: 6 - (run.depth - 7) % 6,
  };
}
function runRandom(seed, stream) {
  let value = (seed ^ Math.imul(stream + 1, 0x9e3779b1)) >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let n = Math.imul(value ^ value >>> 15, value | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}
function shuffled(values, random) {
  const list = [...values];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Preserve the chosen starting map, the tutorial and the campaign finale.
function routeOrder(seed, origin, endless, cycle = 0) {
  const random = runRandom(seed, 10000 + cycle);
  const order = maps.map((_, i) => i);
  if (endless) {
    const deck = shuffled(order.slice(1), random);
    // Ember Ridge has no arena. Only draw it into a non-boss slot.
    const ember = deck.indexOf(1);
    if ((ember + 2) % 3 === 0) [deck[0], deck[ember]] = [1, deck[0]];
    return [0, ...deck.slice(0, 11)];
  }
  const first = Math.max(3, origin + 1);
  return [...order.slice(0, first), ...shuffled(order.slice(first, 12), random), ...order.slice(Math.max(first, 12))];
}

// Keep signature scenery, a vault and a mix of ground, aerial and lift sections.
function remixPath(index, intensity, random) {
  const original = journeys[index][2];
  const signature = original[0];
  const pool = new Set([signature, "D"]);
  const add = choices => {
    const key = shuffled(choices, random).find(k => !pool.has(k));
    if (key) pool.add(key);
  };
  for (let i = 0; i < 4 - intensity; i++) add(original);
  if (![...pool].some(k => crossings[k].lifts)) add("COFR");
  if (pool.size < 6) add("ABLNGHQ");
  while (pool.size < 6) add(Object.keys(crossings));
  const rest = shuffled([...pool].filter(k => k !== signature), random);
  // Never put the secret room at spawn or directly against the arena.
  const door = rest.indexOf("D");
  if (door === 4) [rest[1], rest[4]] = [rest[4], rest[1]];
  return signature + rest.join("");
}

function journeyStage(index, legacy = false, remix = null) {
 const [name,theme,route,biome] = journeys[index];
 const path = legacy ? legacyPaths[index] : remix || route;
 const final=name==="Last Crown";
 const stage={name,theme,biome,legacy,flag:84,end:final?182:166,land:[[0,13,9],[81,13,8],[161,13,25]],bridges:[],mills:[],mobs:[],lifts:[],spikes:[],trails:[[5,11,4],[81,11,6]],spring:[7,13],gems:[],buffs:[[35,10],[115,10]]};
 for(let j=0;j<6;j++){
   const origin=9+24*j+(j>=3?8:0), section=crossings[path[j]];
   for(const field of ["land","mobs","spikes","lifts"])
     for(const [x,...rest] of section[field]||[])stage[field].push([x+origin,...rest]);
   for(const x of section.bridges||[])stage.bridges.push(origin+x);
   if(path[j]==="D")stage.chest=[origin+12,16];
   if(j%2===1)stage.gems.push([origin+section.gem[0],section.gem[1]]);
   for(const [x,y,w] of section.land)if(w>=3)stage.trails.push([origin+x+1,y-1,Math.min(6,w-2)]);
 }

 // Guard the approach to the flag, keeping the respawn ledge clear.
 if (!legacy) stage.mobs.push([77,8,2,1]);
 if(final)stage.buffs.push([162,12]);
 return stage;
}
journeys.forEach((_, i) => maps.push(journeyStage(i)));
// Zero-based stage indices, ordered by difficulty.
const bossStages = [[12], [2, 12], [2, 5, 8, 12], [2, 5, 8, 10, 12], [2, 5, 8, 11, 12]];

// Upper paths on the bespoke maps leave the required jumps intact.
const sidePaths = [
  [[[6,11],[11,11]], [[74,9],[78,9]], [[110,11],[114,11]]],
  [[[5,11],[8,11]], [[30,10],[35,10]], [[158,10],[161,10]]],
  [[[5,10],[9,10]], [[55,6],[58,6]], [[96,10],[101,10]]]
];

function runStage(index, run, difficulty, den=false) {
  const stageSeed = run.seed ^ Math.imul(run.endless ? run.depth : index+1, 0x45d9f3b);
  const random = runRandom(stageSeed, 0);
  const intensity = run.endless ? Math.min(3, 1 + Math.floor(run.depth / 6)) : difficulty;
  const base = index >= 3 && intensity
    ? journeyStage(index-3, false, remixPath(index-3, intensity, random))
    : maps[index];
  const stage = { ...base, stageSeed, land: [...base.land], trails: [...base.trails],
    originalSpikes: base.spikes, treasure: 50 + 5 * Math.floor(random()*3) };
  if (index < 3 && intensity) {
    for (const pair of shuffled(sidePaths[index], random).slice(0, intensity === 1 ? 2 : 3)) {
      const [x,y] = pair[Math.floor(random()*2)];
      stage.land.push([x,y,3,1]);
      stage.trails.push([x,y-1,3]);
    }
  }
  if (intensity) {
    const [x,y] = base.chest;
    // Moonkeep's crypt has a floor trap immediately to the right of its door.
    const shifts = index === 2 ? [-2,-1,0] : [-2,-1,0,1,2];
    stage.chest = [x + shifts[Math.floor(random()*shifts.length)], y];
  }
  stage.spikes = stageSpikes(stage, difficulty, intensity >= 2 || run.endless ? runRandom(stageSeed,1) : null);
  if (intensity) remixMobs(stage, den ? 3 : intensity, runRandom(stageSeed,2));
  return stage;
}

function remixMobs(stage, intensity, random) {
  const placed = [];
  let shooters = 0;
  for (const [x,y,r,kind] of stage.mobs) {
    const floor = stage.land.find(([a,b,w]) => b === y && x >= a && x < a+w);
    if (kind === 1 || !floor) {
      placed.push([x,y,r,kind]);
      continue;
    }
    const [a,,w] = floor;
    const spot = shuffled([x-1,x,x+1,x-2,x+2],random).find(u =>
      u >= Math.max(8,a+1) && u <= a+w-1 && Math.abs(u-stage.flag) > 3 &&
      !placed.some(([v,b]) => Math.abs(v-u)<3 && Math.abs(b-y)<2) &&
      !stage.spikes.some(([v,b,n]) => b===y && u>v-1 && u<v+n+1) &&
      !stage.land.some(([v,b,n,h]) => b<y && b+(h||18)>y-2 && u>=v && u<v+n));
    let type = kind;
    if (w >= 5 && spot != null && random() < 0.3 + intensity*0.14) {
      type = intensity >= 2 && shooters < 2 && spot > 22 && random() < 0.22 ? 3 : kind === 2 ? 0 : 2;
    }
    if (type === 3) shooters++;
    placed.push([spot ?? x,y,r,type]);
  }
  stage.mobs = placed;
}

// Trade places with coins to keep the economy and saved pickup IDs stable.
function scatterRewards(stage, items) {
  const random = runRandom(stage.stageSeed,3);
  const safe = items.filter(o => o.type === 0 && o.x > 10*T && o.x < (stage.end-12)*T &&
    stage.land.some(([x,y,w]) => o.y === (y-1)*T && o.x >= (x+1)*T && o.x <= (x+w-1)*T) &&
    !stage.spikes.some(([x,y,w]) => Math.abs(o.y-y*T)<3*T && o.x>(x-1)*T && o.x<(x+w+1)*T) &&
    !stage.land.some(([x,y,w,h]) => o.x>=x*T && o.x<(x+w)*T && o.y>=y*T && o.y<(y+(h||18))*T));
  for (const slot of items.filter(o => o.scatter && !o.dead)) {
    const choices = safe.filter(o => (o.x < stage.flag*T) === (slot.x < stage.flag*T));
    if (!choices.length) continue;
    const coin = choices[Math.floor(random()*choices.length)];
    [coin.x,slot.x] = [slot.x,coin.x];
    [coin.y,slot.y] = [slot.y,coin.y];
    safe.splice(safe.indexOf(coin),1);
  }
  for (const coin of safe) {
    if (random() > 0.22 || coin.y < 6*T) continue;
    if (stage.land.some(([x,y,w]) => coin.x>=x*T && coin.x<(x+w)*T && y*T<coin.y && y*T>=coin.y-3*T)) continue;
    if (!items.some(o => o !== coin && Math.abs(o.x-coin.x)<12 && Math.abs(o.y-coin.y+T)<15)) coin.y -= T;
  }
}

// Use the platform centre, splitting long spans evenly for paired hazards.
// Keep original spike coordinates for the pickup ordering in older saves.
function stageSpikes(stage,difficulty,random = null) {
  const platforms = new Map();
  const sites = [...stage.spikes];
  // Introduce these hazards on a broad shelf before the first crossing.
  if (!stage.legacy && stage.biome === "desert") sites.push([20,9,1]);
  if (!stage.legacy && stage.biome === "moon") sites.push([29,12,1]);
  for(const spike of sites){
    const [x,y]=spike;
    const support=stage.land.find(([a,b,w])=>b===y && x>=a && x<a+w);
    if(!support)throw Error("Missing spike support in "+stage.name);
    if(!platforms.has(support))platforms.set(support,[]);
    platforms.get(support).push(spike);
  }
  const spikes=[];
  for(const [[x,y,width],group] of platforms){
    const roaming = stage.biome === "horror" || stage.biome === "moon";
    if (roaming && group.length > 1) group.length = 1;
    const segment=width/group.length;
    group.forEach(([, ,count],i)=>{
      const size=Math.min(count, [1,2,3,3,2][difficulty], stage.biome ? 2 : 3, segment - 3);
      const room = Math.min(2, (segment - size - 3) / 2);
      const offset = random && !stage.bridges.includes(x) ? Math.floor(random()*3-1) * room : 0;
      const center = x + segment*(i+.5);
      const safe = ![stage.flag, stage.spring[0], stage.chest[0]].some(a => Math.abs(a-center-offset)<size/2+1.5);
      spikes.push([center+(safe ? offset : 0)-size/2,y,size]);
    });
  }
  return spikes;
}

// The same position and footprint drive the sprite and its damage area.
function hazardPose(stage, [left, floor, span], clock) {
  const kind = stage.biome || ["thorn", "ember", "rune"][stage.theme];
  const base = floor * T;
  const phase = clock * 2.4 + left;
  let x = (left + span / 2) * T, y = base - 10;
  if (kind === "horror") {
    x += Math.sin(phase) * (span * T - 16) / 2;
    y -= 4 + Math.sin(phase * 2) * 3;
  } else if (kind === "moon") y -= 7 + Math.sin(phase) * 5;
  const single = ["horror","moon","desert","forge","marsh","festival","aurora","rune"].includes(kind);
  return { kind, x: Math.round(x), y: Math.round(y), count: single ? 1 : span };
}

function touchesHazard({kind, x, y, count}, player) {
  const dx = Math.abs(player.x - x), feet = player.y - y;
  if (feet <= -9 || feet >= 29) return false;
  if (kind === "desert") return dx < 8 || (dx < 13 && feet > -4 && feet < 24);
  if (kind === "moon" || kind === "forge" || kind === "rune") {
    return Math.hypot(Math.max(0, dx - 5), Math.max(0, -feet, feet - 20)) < 8;
  }
  return dx < count * 9 + 3 && feet > (kind === "thorn" ? -5 : -8);
}

// Validate after reward scattering. Keep each loot index stable for checkpoint saves.
// Coin half-size includes its outline (6 x 7) and two pixels of vertical bob.
function coinSite(x,y) {
  if (x<7 || x>m.end*T-7 || y<24 || y>H-9) return false;
  let floor=Infinity;
  for (const b of blocks) {
    const dx=b.lift?b.dx:0, dy=b.lift?b.dy:0;
    if (x+6<=b.a+Math.min(0,dx) || x-6>=b.a+b.w+Math.max(0,dx)) continue;
    const top=b.b+Math.min(0,dy), bottom=b.b+b.h+Math.max(0,dy);
    if (y+9>top && y-10<bottom) return false;
    if (!b.lift && b.y>y && x>=b.x+6 && x<=b.x+b.w-6) floor=Math.min(floor,b.y);
  }
  // A standing player or a single normal jump from the surface below must reach it.
  if (floor-y>70 || floor-y<11) return false;
  for (const [a,b,n] of m.spikes) {
    if (x+6>a*T && x-6<(a+n)*T && y-10<b*T && floor>b*T-32) return false;
  }
  return !m.chest || Math.abs(x-m.chest[0]*T)>18 || Math.abs(y-m.chest[1]*T)>46;
}
function placeCoins() {
  const occupied=loot.filter(o=>o.type && !o.dead);
  const available=(x,y)=>!occupied.some(o=>Math.abs(o.x-x)<14 && Math.abs(o.y-y)<18);
  let sites;
  for (const o of loot) {
    if (o.type) continue;
    if (!coinSite(o.x,o.y) || !available(o.x,o.y)) {
      if (!sites) {
        sites=[];
        for (const b of blocks) if (!b.lift)
          for (let x=b.x+T/2;x<b.x+b.w;x+=T)
            for (let y=b.y-T;y>=b.y-3*T;y-=T)
              if (coinSite(x,y)) sites.push({x,y});
      }
      let best, distance=Infinity;
      for (const site of sites) {
        const d=(site.x-o.x)**2+(site.y-o.y)**2;
        if (d<distance && available(site.x,site.y)) {
          best=site;
          distance=d;
        }
      }
      if (!best) { o.dead=true; continue; }
      Object.assign(o,best);
    }
    occupied.push(o);
  }
}
