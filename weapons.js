// Damage is in HP. A stomp removes 10 HP. Ranges are in world pixels.
const weapons = [
  {
    name: "BAT",
    cost: 1500,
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
    cost: 3000,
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
    cost: 5000,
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
    cost: 8000,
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
];
const weaponInk = {
  k: "#142036",
  l: "#b8dceb",
  r: "#ed4744",
  w: "#fffadd",
  b: "#536480",
  g: "#ee9a40",
  d: "#914332",
};
let autoWait = 0, shotDelay = 0, projectiles = [],
  cooldown = 0,
  swing = 0,
  aim = 1;
function resetWeapon() {
  projectiles = [];
  cooldown = swing = 0;
  autoWait = 0.65;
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
const ratePrices = [300, 600, 1200, 1750, 2400];
let tuning = 0;
function weaponValues(i, ranks = save.weaponRanks[i], fire = save.fireRanks[i]) {
  const w = weapons[i];
  return [+(1/w.delay*(1+fire*0.15)).toFixed(2), Math.round(w.range*(1+ranks[0]*0.08)),
    3+ranks[1]*4, w.damage+ranks[2]*(i>=2 ? 2 : 1)];
}
function tune() {
  backdrop(weapons[tuning].name + " UPGRADES");
  wallet();
  const values = weaponValues(tuning);
  const ranks = [save.fireRanks[tuning], ...save.weaponRanks[tuning]];
  ["SHOTS / SEC","RANGE","KNOCKBACK","DAMAGE"].forEach((name,j) => {
    const y = 98+j*43, rank = ranks[j];
    const next = ranks.slice();
    next[j]++;
    label(name,132,y-10,1,cream);
    for (let k=0;k<5;k++) rect(88+k*18,y+4,15,6,k<rank?gold:"#537490");
    const after = weaponValues(tuning,next.slice(1),next[0])[j];
    label(rank===5 ? values[j] : values[j]+" TO "+after,282,y-4,1,"#90ffea");
    button(ratePrices[rank] ?? "MAX",436,y,116,()=>upgradeRate(tuning,j));
  });
  label(t<feedbackUntil ? feedback : "UPGRADES APPLY TO THIS WEAPON",288,249,1,gold);
  button("BACK",288,278,120,()=>state="armory");
}
const fireDelay = i => weapons[i].delay / (1 + 0.15 * save.fireRanks[i]);
function upgradeRate(i, stat = 0) {
  const track = stat ? save.weaponRanks[i] : save.fireRanks;
  const slot = stat ? stat-1 : i;
  const cost = ratePrices[track[slot]];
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
  wallet();
  label("AUTO FIRE IN SETTINGS   "+controlHint("fire")+" TO ATTACK FASTER", 288, 72);
  for (const [i, w] of weapons.entries()) {
    const x = 120 + i * 112,
      owned = save.owned.includes("weapon" + i),
      active = save.weapon === i;
    panel(x - 53, 93, 106, 176, active ? "#216867" : ink);
    rect(x - 39, 96, 78, 2, w.color);
    const scale = i === 3 ? 3 : 4;
    ctx.save();
    ctx.translate(x, 121);
    if (i === 0) ctx.rotate(-0.46);
    sprite(
      w.pixels,
      (-w.pixels[0].length * scale) / 2,
      (-w.pixels.length * scale) / 2,
      weaponInk,
      scale,
    );
    ctx.restore();
    label(w.name, x, 149, 2, w.color);
    label(weaponValues(i)[3] + " DMG", x, 167);
    label(weaponValues(i)[1] + " PX   RATE " + save.fireRanks[i] + "/5", x, 179, 1, "#9fe5ff");
    button(
      owned ? (active ? "REMOVE" : "EQUIP") : w.cost,
      x,
      207,
      96,
      () => equipWeapon(i),
      owned && !active,
    );
    if (owned) button("TUNE",x,245,96,()=>{ tuning=i; feedbackUntil=0; state="tune"; });
    else label("LOCKED", x, 241, 1, "#98aac4");
  }
  label(t < feedbackUntil ? feedback : "TUNE   RATE   RANGE   KNOCKBACK   DAMAGE", 288, 276, 1, gold);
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
    if (gap >= distance) return;
    distance = gap;
    target = enemy;
    wall = !enemy;
  }
  for (const b of blocks) if (!b.thin) check(b.x, b.x + b.w, b.y, b.y + b.h, null);
  for (const e of mobs) if (!e.dead) check(e.x - e.half, e.x + e.half, e.y - e.height, e.y, e);
  if (boss?.active && boss.hp) check(boss.x - 32, boss.x + 32, boss.y - boss.height, boss.y, boss);
  return { distance, target, wall };
}
function weaponHit(e, dir, stats) {
  if (e === boss) {
    if (!e.open || e.safe > 0) return;
    e.x = clamp(e.x+dir*stats[2]*0.45, e.left+53,e.right-53);
    e.clock = Math.max(e.rest, e.clock - stats[2]*0.003);
  } else e.push = dir*stats[2]*13;
  damageEnemy(e,stats[3]);
}
function attack(automatic = false) {
  if (boss?.victory > 0) return;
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
  autoWait = shotDelay * 2.5;
  swing = 0.2;
  p.face = aim;
  fx(["swing", "arrow", "pistol", "sniper"][save.weapon]);
  if (!w.speed) {
    if (hit.target) weaponHit(hit.target, aim, stats);
  } else {
    projectiles.push({ x, y, dir: aim, left: stats[1], stats, w });
    burst(x + aim * 12, y, w.color, 3);
  }
}
function advanceWeapon(d) {
  cooldown = Math.max(0, cooldown - d);
  swing = Math.max(0, swing - d);
  autoWait -= d;
  if (save.autoFire && autoWait <= 0 && save.weapon !== null && !outside) {
    autoWait = 0.08;
    attack(true);
  }
  for (const shot of projectiles) {
    const step = Math.min(shot.left, shot.w.speed * d);
    const hit = trace(shot.x, shot.y, shot.dir, step);
    shot.x += shot.dir * hit.distance;
    shot.left -= step;
    if (hit.target || hit.wall) {
      if (hit.target) weaponHit(hit.target, shot.dir, shot.stats);
      else burst(shot.x, shot.y, shot.w.color, 4);
      shot.left = 0;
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
  ctx.translate(R(p.x) + dir * 5, R(p.y) - 11);
  ctx.scale(dir, 1);
  if (!w.speed) {
    ctx.rotate(swing ? 0.65 - swing * 9 : -0.95);
    if (swing) ctx.scale(1.5, 1);
  } else if (swing > 0.13) ctx.translate(-2, -1);
  sprite(w.pixels, -1, -Math.floor(w.pixels.length / 2), weaponInk);
  if (swing > 0.14 && w.speed > 400) star(w.pixels[0].length + 1, 0, gold, 1);
  ctx.restore();
}
function weaponStatus() {
  const w = weapons[save.weapon];
  if (!w || outside) return;
  hudPlate(401, 47, 95, 23);
  label(w.name, 429, 55);
  if (cooldown > 0) {
    rect(453, 56, 35, 5, "#38516b");
    rect(453, 56, 35 * (1 - cooldown / shotDelay), 5, gold);
  } else label(save.autoFire ? "AUTO" : "READY", 471, 55, 1, "#6dffba");
}
