// Damage is in HP. A stomp removes 10 HP. Ranges are in world pixels.
const weapons = [
  {
    name: "BAT",
    cost: 2000,
    damage: 6,
    range: 36,
    delay: 0.23,
    speed: 0,
    color: "#ffad57",
    pixels: [
      "..........kkkkkkkkk.",
      ".......kkklllllllggk",
      "kk..kkkggggggggggggk",
      "kwwwbwgggddddddddddk",
      "kk..kkkkkkkkkkkkkkk.",
    ],
  },
  {
    name: "BOW",
    cost: 5000,
    damage: 9,
    range: 225,
    delay: 0.4,
    speed: 344,
    color: "#6cffe3",
    pixels: [
      ".kgk....",
      ".kwgk...",
      ".kwkgk..",
      ".kw.kgk.",
      ".kw..krk",
      ".kw..krk",
      "kkwwwggk",
      ".kw..krk",
      ".kw..krk",
      ".kw.kgk.",
      ".kwkgk..",
      ".kwgk...",
      ".kgk....",
    ],
  },
  {
    name: "PISTOL",
    cost: 10000,
    damage: 13,
    range: 320,
    delay: 0.3,
    speed: 560,
    color: "#ffca49",
    pixels: [
      "..kk..k....",
      ".klllllllkk",
      ".krrbbbbbbk",
      ".kddkkkkkkk",
      ".kgkgk.....",
      "kggkk......",
      "kkk........",
    ],
  },
  {
    name: "SNIPER",
    cost: 15000,
    damage: 19,
    range: 560,
    delay: 0.62,
    speed: 1050,
    color: "#ff7a98",
    pixels: [
      "......kkkkk..........",
      ".....krrblwk.........",
      "......kkbkk..........",
      "kkkk.kllllllkk.....kk",
      "kgggkbbbbbbbbbbbbbbbk",
      "kdddbbbkkkkkkkkkkkkkk",
      "kkk.kgkkbk...........",
      "....kkk.kk...........",
    ],
  },
  {
    name:"SWORD",cost: 3000,damage:10,range:48,delay:0.31,speed:0,color:"#a8daff",
    pixels:[
      ".....kk...............",
      ".....kgkkkkkkkkkkkkk..",
      "kk...kgkwwwwwwwwwwwwk.",
      "kgdddggrllllllllllwwlk",
      "kk...kgkbbbbbbbbbbbbk.",
      ".....kgkkkkkkkkkkkkk..",
      ".....kk..............."
    ]
  },
  {
    name:"SHOTGUN",cost: 12000,damage:8,pellets:3,range:155,delay:0.66,speed:490,color:"#ffa27b",
    pixels:[
      ".........kk....k....k.",
      ".......kkbbkkkkkkkkkkk",
      "kkkkkkkkwllllllbbbbblk",
      "kgggggddbbbbkkkkkkkkkk",
      "kdddddkkkkrkgdgdgdk...",
      "kddkk..kdkk.kkkkkk....",
      "kkk...kdk.............",
      "......kk.............."
    ]
  },
];
// Saved IDs stay fixed. Only the display order changes.
const armoryOrder=[0,4,1,2,5,3];
let armoryPage=0;
const weaponInk = {
  k: "#142036",
  l: "#b8dceb",
  r: "#ed4744",
  w: "#fffadd",
  b: "#536480",
  g: "#ee9a40",
  d: "#914332",
};
let shotDelay = 0, projectiles = [],
  cooldown = 0, autoCooldown = 0,
  swing = 0,
  aim = 1;
function resetWeapon() {
  projectiles = [];
  cooldown = autoCooldown = swing = 0;
}
function equipWeapon(index) {
  const w = weapons[index],
    key = "weapon" + index;
  const buying = !save.owned.includes(key);
  if (buying) {
    if (save.wallet < w.cost) {
      feedback = "NEED " + (w.cost - save.wallet) + " MORE COINS";
      feedbackUntil = t + 1.5;
      fx("hit");
      return;
    }
    save.wallet -= w.cost;
    save.owned.push(key);
  }
  save.weapon = save.weapon === index ? null : index;
  feedback = save.weapon === null ? "UNARMED" : w.name + " EQUIPPED";
  feedbackUntil = t + 1.4;
  persist();
  fx(buying ? "purchase" : "select");
}
const ratePrices = [260, 452, 680, 972, 1296];
function tuningPrice(i,stat,rank) {
  const price=ratePrices[rank];
  if (!price) return;
  // Fire rate compounds with damage. Heavy shots and volleys gain 2-3 damage per rank.
  const premium=stat===0 || (stat===3 && (i===2 || i===3 || weapons[i].pellets));
  const cost=premium ? price*1.25 : price;
  const unit=cost>=1000 ? 1000 : 25;
  return Math.round(cost/unit)*unit;
}
let tuning = 0;
function weaponValues(i, ranks = save.weaponRanks[i], fire = save.fireRanks[i]) {
  const w = weapons[i];
  return [+(1/w.delay*(1+fire*0.15)).toFixed(2), Math.round(w.range*(1+ranks[0]*0.08)),
    3+ranks[1]*4, w.damage+ranks[2]*(i===2 || i===3 ? 2 : 1)];
}
function tune() {
  backdrop(weapons[tuning].name + " UPGRADES");
  wallet(save.wallet,72,39);
  captionBox(288,68,430,191,166);
  const values = weaponValues(tuning);
  const ranks = [save.fireRanks[tuning], ...save.weaponRanks[tuning]];
  ["RATE / SEC","RANGE","KNOCKBACK",weapons[tuning].pellets?"PER PELLET":"DAMAGE"].forEach((name,j) => {
    const y = 91+j*39, rank = ranks[j];
    const next = ranks.slice();
    next[j]++;
    label(name,143,y-13,2,cream);
    for (let k=0;k<5;k++) rect(100+k*18,y+4,15,6,k<rank?gold:"#537490");
    const after = weaponValues(tuning,next.slice(1),next[0])[j];
    label(rank===5 ? values[j] : values[j]+" TO "+after,292,y-7,2,"#90ffea");
    button(tuningPrice(tuning,j,rank) ?? "MAX",436,y,116,()=>upgradeRate(tuning,j));
  });
  label(t<feedbackUntil ? feedback : "UPGRADES APPLY TO THIS WEAPON",288,240,2,gold);
  button("BACK",288,278,120,()=>state="armory");
}
const fireDelay = i => weapons[i].delay / (1 + 0.15 * save.fireRanks[i]);
function upgradeRate(i, stat = 0) {
  const track = stat ? save.weaponRanks[i] : save.fireRanks;
  const slot = stat ? stat-1 : i;
  const cost = tuningPrice(i,stat,track[slot]);
  if (!cost || !save.owned.includes("weapon" + i)) return;
  feedbackUntil = t + 1.4;
  if (save.wallet < cost) {
    feedback = "NEED " + (cost - save.wallet) + " MORE COINS";
    return fx("hit");
  }
  save.wallet -= cost;
  track[slot]++;
  feedback = weapons[i].name + "   UPGRADED";
  persist();
  fx("purchase");
}
function armory() {
  backdrop("ARMORY");
  button("BACK", 451, 48, 110, () => (state = "shop"));
  wallet(save.wallet,72,39);
  captionNote("AUTO FIRE IN SETTINGS",288,75,"#bceaff");
  const pages=armoryOrder.length/3;
  for (const dir of [-1,1]) pageArrow(288+dir*222,174,dir,()=>{
    armoryPage=(armoryPage+dir+pages)%pages;
    feedbackUntil=0;
  });
  for (const [slot,i] of armoryOrder.slice(armoryPage*3,armoryPage*3+3).entries()) {
    const x=151+137*slot, w=weapons[i],
      owned = save.owned.includes("weapon" + i),
      active = save.weapon === i;
    captionBox(x,91,124,174);
    if(active) panel(x-60,93,120,170,"#14534e");
    rect(x - 39, 96, 78, 2, w.color);
    const scale = 3;
    ctx.save();
    ctx.translate(x, 122);
    ctx.rotate(i===1 ? 0.45 : i===0 || i===4 ? -0.32 : -0.1);
    sprite(
      w.pixels,
      (-w.pixels[0].length * scale) / 2,
      (-w.pixels.length * scale) / 2,
      weaponInk,
      scale,
    );
    ctx.restore();
    label(w.name, x, 146, 2, w.color);
    label((w.pellets?"3 X ":"")+weaponValues(i)[3] + " DMG", x, 161,2);
    label(weaponValues(i)[1] + " PX   RATE " + save.fireRanks[i] + "/5", x, 180, 1, "#9fe5ff");
    button(
      owned ? (active ? "REMOVE" : "EQUIP") : w.cost,
      x,
      207,
      106,
      () => equipWeapon(i),
      owned && !active,
    );
    if (owned) button("TUNE",x,245,106,()=>{ tuning=i; feedbackUntil=0; state="tune"; });
    else label("LOCKED", x, 238, 2, "#c7def6");
  }
  captionNote(t<feedbackUntil?feedback:"WEAPONS   "+(armoryPage+1)+"/"+pages,288,282);
}
// Trace a horizontal segment against solid terrain and live bodies.
// Aiming may turn the player around, but never changes the shot height.
function trace(x, y, dir, range) {
  let distance = range,
    target = null,
    wall = false;
  function check(left, right, top, bottom, enemy) {
    if (y < top || y > bottom || (dir > 0 ? right < x : left > x)) return;
    const gap = Math.max(0, dir > 0 ? left - x : x - right);
    if (gap > distance || (gap === distance && (wall || target))) return;
    distance = gap;
    target = enemy;
    wall = !enemy;
  }
  for (const b of blocks) if (!b.thin) check(b.x, b.x + b.w, b.y, b.y + b.h, null);
  if (!inArena()) for (const e of mobs) if (!e.dead) check(e.x - e.half, e.x + e.half, e.y - e.height, e.y, e);
  if (boss?.active && boss.hp) check(boss.x - 32, boss.x + 32, boss.y - boss.height, boss.y, boss);
  return { distance, target, wall };
}
function weaponHit(e, dir, stats) {
  if (e === boss) {
    if (!e.open || e.safe > 0) return;
    e.x = clamp(e.x+dir*stats[2]*0.45, e.left+53,e.right-53);
    e.clock = Math.max(e.rest, e.clock - stats[2]*0.003);
  } else e.push = dir*stats[2]*13;
  damageEnemy(e,stats[3],false,true);
}
function attack(automatic = false) {
  if (boss?.victory > 0 || (automatic && (effects.cloak || autoCooldown > 0))) return;
  const w = weapons[save.weapon];
  if (!w || outside || state !== "play" || cooldown > 0 || p.stun > 0) return;
  const x = p.x,
    y = p.y - 11;
  aim = p.face;
  const stats = weaponValues(save.weapon);
  const forward = trace(x, y, aim, stats[1]),
    rear = trace(x, y, -aim, stats[1]);
  const visible = (hit) => hit.target && hit.target.x >= cam && hit.target.x <= cam + W;
  let hit = forward;
  if (visible(rear) && (!visible(forward) || rear.distance < forward.distance)) {
    aim = -aim;
    hit = rear;
  }
  if (automatic && (!visible(hit) || (hit.target === boss && !boss.open))) return;
  cooldown = shotDelay = fireDelay(save.weapon);
  autoCooldown = 2 * shotDelay;
  swing = 0.2;
  p.face = aim;
  fx(w.name.toLowerCase());
  if (!w.speed) {
    if (hit.target) weaponHit(hit.target, aim, stats);
  } else {
    for (const slope of w.pellets ? [-0.12,0,0.12] : [0])
      projectiles.push({ x, y, dir: aim, left: stats[1], stats, w, slope });
    if (w!==weapons[1] && save.quality && !save.reduceMotion) {
      const muzzle=x+aim*(4+w.pixels[0].length);
      const height=y-heroHover(save.hero,1)-(w.pellets?2:1);
      const count=(w.pellets?5:3)*save.quality;
      for(let i=0;i<count;i++) particles.push({
        x:muzzle, y:height, u:aim*(15+Math.random()*46), v:-15-Math.random()*30,
        c:i%2?"#f5f2e6":"#aab8cc", life:0.18+Math.random()*0.14, smoke:true
      });
    }
  }
}
function advanceWeapon(d) {
  cooldown = Math.max(0, cooldown - d);
  autoCooldown = Math.max(0, autoCooldown - d);
  swing = Math.max(0, swing - d);
  if (save.autoFire && !autoCooldown && save.weapon !== null) attack(true);
  for (const shot of projectiles) {
    let travel = Math.min(shot.left, shot.w.speed*d);
    // Subdivide angled pellets so spread and wall hits survive slow frames.
    while (travel>0) {
      const step=shot.slope ? Math.min(4,travel) : travel;
      const hit=trace(shot.x,shot.y,shot.dir,step);
      shot.x+=shot.dir*hit.distance;
      shot.y+=shot.slope*hit.distance;
      shot.left-=step;
      travel-=step;
      if (hit.target || hit.wall) {
        if (hit.target) weaponHit(hit.target,shot.dir,shot.stats);
        else burst(shot.x,shot.y,shot.w.color,4);
        shot.left=0;
        break;
      }
    }
  }
  projectiles = projectiles.filter((o) => o.left > 0);
}
function drawWeapons() {
  const w = weapons[save.weapon];
  if (!w || outside) return;
  for (const shot of projectiles) {
    const len = shot.w.speed > 800 ? 30 : 12;
    rect(shot.x - (shot.dir > 0 ? len : 0), shot.y - 1, len, 2, shot.w.color);
    rect(shot.x - 2, shot.y - 2, 4, 4, cream);
    if (shot.w === weapons[1]) rect(shot.x - 10 * shot.dir, shot.y - 3, 2, 6, "#e99043");
  }
  if (p.hp <= 0) return;
  const dir = swing ? aim : p.face;
  ctx.save();
  ctx.translate(R(p.x) + dir * 5, R(p.y) - 11 - heroHover(save.hero,1));
  ctx.scale(dir, 1);
  if (!w.speed) {
    ctx.rotate(swing ? 0.65 - swing * 9 : -0.95);
    if (swing && save.quality && !save.reduceMotion) {
      // Draw a tapered arc behind the leading edge in weapon-local coordinates.
      const radius=(w.pixels[0].length-2)*1.5;
      const sweep=Math.min(1.22,(0.2-swing)*10);
      ctx.save();
      for(let i=0;i<32;i++) {
        const f=i/32, a=-sweep*f;
        ctx.globalAlpha=(1-f)*Math.min(1,swing*24);
        const x=radius*Math.cos(a), y=radius*Math.sin(a);
        rect(x-2,y-2,4,4,w.color);
        rect(x,y-1,2,2,cream);
        if(i<19 && save.quality>1) rect(x*0.77,y*0.77,2,2,w.color);
      }
      ctx.restore();
    }
    if (swing) ctx.scale(1.5, 1);
  } else if (swing > 0.1 && !save.reduceMotion) {
    const kick=(swing-0.1)*10*(w.pellets?4:w.speed>800?3:1.5);
    ctx.translate(-kick,-1);
    ctx.rotate(-kick*0.04);
  }
  sprite(w.pixels, -1, -Math.floor(w.pixels.length / 2), weaponInk);
  if (swing>0.14 && w.speed && save.quality && !save.reduceMotion) {
    const tip=w.pixels[0].length;
    if(w===weapons[1]) {
      for (const side of [-1,1]) rect(tip,side*3,5,1,"#affff0");
    } else {
      const y=w.pellets?-2:-1;
      star(tip+2,y,gold,w.pellets?1.5:1);
      rect(tip,y-1,w.pellets?10:6,2,cream);
    }
  }
  ctx.restore();
}
function weaponStatus(left,right,cell,height) {
  const w=weapons[save.weapon];
  cell(w.name,left,right,cooldown>0?cream:save.autoFire?"#79ffbc":gold);
  const width=right-left-8;
  rect(left+4,height+2,width,2,"#38516b");
  rect(left+4,height+2,width*(cooldown>0?1-cooldown/shotDelay:1),2,save.autoFire?"#65efa7":gold);
}
