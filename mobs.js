// Horns and wings are decorative. Only the body takes or deals contact damage.
const impColors = {
  k: "#261732",
  r: "#ef2441",
  l: "#ff784b",
  d: "#a20f3c",
  e: "#fffad9",
  g: "#ffc433",
  s: "#596077",
  b: "#323049",
};
const impHead = [
  ".k.........k.",
  ".kek.....kek.",
  ".kgekkkkkegk.",
  "..kllrrrrrk..",
  ".klrrrrrrrrk.",
  ".krrkkrrkkrk.",
  ".kdkegkkgekk.",
  ".kdkkkkkkkkk.",
  "..kdrekkekrk.",
  "...kddddddk..",
];
const armor = [
  "..g...g...g..",
  ".kegkgkgkgek.",
  ".kgggggggggk.",
  "kssbbbbbbssbk",
  "kbbgggggggbbk",
  ".kskkkkkkkbk.",
  ".kbkegkkgekk.",
  "..kkkkkkkkk..",
  ".kbsrreeersbk",
];
const breeds = [
  [13, 32, "#ff4348", "#ff9d54", "#a01446"],
  [12, 29, "#a365ff", "#f2baff", "#532e9f"],
  [13, 37, "#35db9a", "#caff7d", "#126657"],
  [15, 39, "#269bff", "#85faff", "#283890"],
  [18, 46, "#e65d19", "#ffdc61", "#942844"],
];
function placeMob(e) {
  const breed = breeds[e.elite ? 4 : e.fly || 0];
  [e.half, e.height] = breed;
  e.colors = {...impColors, r: breed[2], l: breed[3], d: breed[4]};
  if (e.elite) Object.assign(e.colors, {s:"#b35e31", b:"#572838"});
  const ground = blocks.find(b => !b.lift && b.y === e.b && e.a >= b.x && e.a < b.x+b.w);
  e.lo = e.a - e.r;
  e.hi = e.a + e.r;
  if (ground && e.fly !== 1) {
    const margin = Math.min(e.half, ground.w / 2);
    e.lo = Math.max(ground.x + margin, e.lo - 15);
    e.hi = Math.min(ground.x + ground.w - margin, e.hi + 15);
    for (const [x,y,n] of m.spikes) {
      if (y*T !== e.b) continue;
      const left = x*T-margin, right = (x+n)*T+margin;
      if (e.a < (left+right)/2 && left >= e.lo) e.hi = Math.min(e.hi,left);
      else if (right <= e.hi) e.lo = Math.max(e.lo,right);
      else if (left >= e.lo) e.hi = Math.min(e.hi,left);
    }
    for (const b of blocks) {
      if (b.thin || b.y >= e.b || b.y+b.h <= e.b-e.height) continue;
      if (b.x >= e.a) e.hi = Math.min(e.hi,b.x-margin);
      else if (b.x+b.w <= e.a) e.lo = Math.max(e.lo,b.x+b.w+margin);
      else e.height = Math.min(e.height,e.b-b.y-b.h-2);
    }
  }
  e.x = e.a = clamp(e.a,e.lo,e.hi);
  e.clearance = 46;
  for (const b of blocks) {
    if (b.lift || b.x>=e.hi+e.half || b.x+b.w<=e.lo-e.half) continue;
    if (e.fly===1 && b.y>=e.b) e.clearance=Math.min(e.clearance,b.y-e.b);
    if (e.fly===2 && !b.thin && b.y+b.h<=e.b)
      e.clearance=Math.min(e.clearance,Math.max(0,e.b-b.y-b.h-e.height-2));
  }
  e.dodgeAt = 0.6;
  e.push = 0;
}
function monster(e) {
  const kind = e.fly || 0,
    step = Math.floor(e.age * 9) % 2;
  const x = R(e.x),
    y = R(e.y),
    flip = e.face < 0;
  const colors =
    (!save.reduceMotion && time<e.flashUntil) || e.stun > 0 && Math.floor(e.stun * 18) % 2
      ? { ...impColors, r: cream, d: gold, l: cream }
      : e.colors;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(e.half/10, e.height/(e.elite ? 31 : 25));
  ctx.translate(-x,-y);
  function part(rows, dx, dy) {
    sprite(rows, x + (flip ? -dx - rows[0].length * 2 : dx), y + dy, colors, 2, flip);
  }
  if (kind === 1) {
    const wing = step
      ? ["k......", "kkk....", "krdkk..", ".krrdk.", "..kddkk", "..k.k.k"]
      : [".....kk", "...kkrr", "..krrdd", ".krdkk.", "kdk....", "kk....."];
    for (const side of [-1, 1])
      sprite(wing, x + (side < 0 ? -23 : 9), y - (step ? 29 : 17), colors, 2, side > 0);
  } else {
    const foot = kind === 2 ? ["kggk", "kddk", "kkkk"] : ["krrk", "kddk", "kkkk"];
    part(foot, -10, -6 - (step ? 2 : 0));
    part(foot, 2, -6 - (step ? 0 : 2));
  }
  const bob = e.warn ? 2 : step;
  part(
    ["..kkkkkkk..", ".krrllrrrk.", "kdrkrggrkrk", "kddkrdddkdk", ".kkkggggkk.", "...kkkkk..."],
    -11,
    -15 + bob,
  );
  if (kind === 2) part([".kg....gk.", "keg....gek", ".kg....gk."], -10, -32 + bob);
  part(impHead, -13, -29 + bob);
  if (armored(e)) {
    part(armor, -13, -34 + bob);
    for (let i = -1; i <= 1; i += 2) part(["kgggk", "krsrk", "kdddk", ".kkk."], i * 13 - 5, -17);
  }
  if (kind === 3) {
    part(["..kkkkk", "kkssbgk", "krbbbrk", "kkssbgk", "..kkkkk"], 5, -17);
    if (e.warn) disc(x + e.face * 19, y - 12, 4 + step, cream);
  }
  ctx.restore();
  const bars = e.maxHP / 10;
  const width = bars * 6 - 1;
  const barY = y - (e.height + 12);
  rect(x - R(width / 2) - 1, barY - 1, width + 2, 5, ink);
  for (let i = 0; i < bars; i++) {
    const left = x - R(width / 2) + 6 * i;
    rect(left, barY, 5, 3, "#52425a");
    const fraction = clamp((e.hp - i * 10) / 10, 0, 1);
    if (fraction) rect(left, barY, Math.ceil(5 * fraction), 3, e.elite ? gold : "#ff6e67");
  }
  if (e.warn) {
    const cy = barY - 10;
    disc(x, cy, 7, "#a71737");
    label("!", x, cy - 3, 1, cream);
  }
}
function moveMob(e, d) {
  e.age += d;
  e.stun = Math.max(0, e.stun - d);
  if (e.push) {
    e.x = clamp(e.x + e.push*d,e.lo,e.hi);
    e.push *= Math.exp(-13*d);
    if (Math.abs(e.push)<1) e.push = 0;
  }
  if (e.stun) return;
  const dx = p.x - e.x,
    dist = Math.abs(dx),
    kind = e.fly || 0;
  if (effects.cloak) {
    // Patrol without facing, diving at or winding up against the hidden player.
    const goal=e.a+(e.r-10)*Math.sin(e.age*1.26+e.id);
    e.face=Math.sign(goal-e.x)||e.face;
    e.x=clamp(e.x+clamp(goal-e.x,-41*d,41*d),e.lo,e.hi);
    e.y+=clamp(e.b-e.y,-90*d,90*d);
    e.warn=false;
    return;
  }
  e.alert=Math.max(0,(e.alert||0)-d);
  const close = dist < 195 && Math.abs(e.b - p.y) < 65;
  const rate = 1 + mode * 0.09 + Math.min(0.25, level * 0.025);
  const patrolSpeed = !e.elite && (m.condition?.coins === false || stats.prestige>=3) ? 1.1 : !e.elite && stats.prestige>=1 ? 1.05 : 1;
  const patrol = (e.r - 10) * Math.sin(e.age * 1.26 * rate * patrolSpeed + e.id);
  e.face = dx >= 0 ? 1 : -1;
  e.warn = false;
  e.y = e.b;
  const above = p.v > 15 && p.y < e.b-e.height-8 && p.y > e.b-e.height-55;
  if (mode && above && dist < 27 && e.age > e.dodgeAt && !e.windup && !e.charge) {
    e.dodgeAt = e.age + [0,4,2.6,2][mode];
    if (!e.elite && (mode >= 2 || (e.id + Math.floor(e.age)) % 3 === 0)) {
      e.evade = 0.23;
      e.away = e.x-e.lo > e.hi-e.x ? -1 : 1;
    }
  }
  let goal = e.a + patrol;
  const chasing = close && !kind && !above && (e.alert || (mode && dist < 70+mode*24));
  let pace = e.elite ? 41 : 58 * (chasing || kind === 3 ? 1 : patrolSpeed);
  if (chasing) goal = p.x;
  if (e.evade > 0) {
    e.evade -= d;
    goal = e.away > 0 ? e.hi : e.lo;
    pace = 92;
  }
  if (kind === 1) {
    // Telegraph the dive before dropping into the player's lane.
    const phase = (e.age + e.id * 0.4) % 3.4;
    e.warn = phase > 1.2 && phase < 1.8;
    e.x += clamp(goal-e.x,-pace*d,pace*d);
    e.y +=
      phase >= 1.8 && phase < 2.9
        ? Math.min(e.clearance,34) * Math.sin(((phase - 1.8) * Math.PI) / 1.1)
        : Math.sin(e.age * 5) * 6;
  } else if (kind === 2) {
    const phase = (e.age + e.id * 0.32) % 2.1;
    e.warn = phase > 1.68;
    if (phase < 0.78) e.y -= e.clearance * Math.sin((phase * Math.PI) / 0.78);
    e.x += clamp(goal-e.x,-pace*d,pace*d);
  } else if (kind === 3) {
    if (close && mode) e.x += clamp((e.evade > 0 ? goal : p.x-e.face*98)-e.x,-pace*d,pace*d);
    const delay = 1.52 - mode*0.19 + (e.id%3)*0.11;
    e.wait = close ? (e.wait ?? delay) - d : delay;
    e.warn = e.wait < 0.55;
    if (e.wait <= 0) {
      shoot(e.x, e.y - 12, e.face * (117 + mode * 10), undefined, e);
      e.wait = 2.5 - mode * 0.2;
    }
  } else {

    // Stagger nearby rushes so the player can read each windup.
    if (!e.windup && !e.charge && close && dist < 63 + mode * 12 && e.age > e.ready &&
        !mobs.some(other => !other.dead && other.windup && Math.abs(other.x-e.x)<105)) {
      e.windup = 0.57 - mode*0.07;
      e.dir = e.face;
    }
    if (e.windup > 0) {
      e.warn = true;
      e.windup = Math.max(0, e.windup - d);
      if (!e.windup) e.charge = 0.34;
    } else if (e.charge > 0) {
      e.face = e.dir;
      e.x += d * e.dir * (e.elite ? 114 : 140);
      e.charge = Math.max(0, e.charge - d);
      e.ready = e.age + 1.35;
    } else e.x += clamp(goal - e.x, -d * pace, d * pace);
  }
  e.x = clamp(e.x,e.lo,e.hi);
}
function armored(e) {
  return e.elite && e.hp > 20;
}
function damageEnemy(e, damage, fromAbove = false, armed = false) {
  if (e.hp <= 0) return;
  const crown = e === boss;
  if (crown && !fromAbove && (!e.open || e.safe > 0)) return;
  if (fromAbove && save.hero===11) {
    damage+=3;
    burst(p.x,p.y,"#ff762a",8);
  }
  if (effects.cloak && damage>0) {
    delete effects.cloak;
    for (const foe of mobs) if (!foe.dead && Math.abs(foe.x-p.x)<195) foe.alert=2;
    notifyPlayer("REVEALED / ENEMIES ALERTED");
  }
  const hadArmor = armored(e);
  e.flashUntil=time+0.085;
  const dealt=Math.min(damage,e.hp);
  const prior=hitLabels.at(-1);
  if (prior?.enemy===e && time-prior.start<0.055) {
    prior.amount+=dealt;
    prior.text="-"+prior.amount;
  } else if (save.quality && !save.reduceMotion) {
    floatLabel(e.x,e.y-(crown?e.height+4:e.height+12),"-"+dealt,crown?"#ffd45a":"#fff8df");
    Object.assign(hitLabels.at(-1),{enemy:e,amount:dealt});
  }
  if (!save.reduceMotion && (damage>=18 || e.hp<=damage)) impactPause=crown?0.045:0.025;
  e.hp = Math.max(0, e.hp - damage);
  burst(e.x, e.y - (crown ? 32 : 16), crown ? gold : "#ffe8ad", e.hp ? 7 : 16);
  if (!e.hp) {
    recordKill();
    trackQuest({type:crown ? "boss" : "kill",stomp:fromAbove,elite:!!e.elite,armed});
    if (crown) {
      shots = [];
      e.victory = 1.85;
      e.active = false;
      p.safe = 2;
      const paid=earn(100);
      const key = guardians[e.type]?.key;
      if (!stats.debug && !isPractice() && key && !save.guardianHistory.defeated.includes(key)) {
        save.guardianHistory.defeated.push(key);
        saveRun();
      }
      fx("win");
      notifyPlayer(e.name+" FALLS"+(isPractice()?"":"   "+paid+" COINS"));
    } else {
      e.dead = true;
      fx("defeat");
      burst(e.x,e.y-10,"#ffd861",9);
      earn((e.elite ? 9 : 3) + save.upgrades[5]);
    }
    return;
  }
  if (crown) return;
  e.stun = fromAbove ? 0.34 : 0.09;
  e.warn = false;
  e.windup = e.charge = 0;
  e.ready = e.age + 1;
  if (hadArmor && !armored(e)) fx("crack");
}
function fightMobs(d, last, held) {
  for (const e of mobs) {
    if (e.dead) continue;
    const oldTop = e.y-e.height, oldX=e.x;
    if (!effects.freeze) moveMob(e, d);
    // A charging enemy must not cross a cornered player during recovery.
    if (!effects.cloak && last>oldTop && p.y>e.y-e.height && p.y<e.y+19) {
      const side=Math.sign(oldX-p.x), reach=Math.min(e.half+5, Math.abs(oldX-p.x));
      if ((e.x-p.x)*side<reach) e.x=p.x+side*reach;
    }
    const top = e.y - e.height;
    if (e.stun || Math.abs(e.x - p.x) > e.half + 5 || p.y < top || p.y >= e.y + 19) continue;
    if (p.v >= 0 && last <= oldTop + 6) {
      p.y = top;
      stomp(held);
      damageEnemy(e, 10, true);
    } else if (!effects.cloak) hurt(false, false, e.elite ? 8 : 0, false, e, true);
    if (state !== "play") return;
  }
}
