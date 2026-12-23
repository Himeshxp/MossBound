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
function monster(e) {
  const kind = e.fly || 0,
    step = Math.floor(e.age * 9) % 2;
  const x = R(e.x),
    y = R(e.y),
    flip = e.face < 0;
  const colors =
    e.stun > 0 && Math.floor(e.stun * 18) % 2
      ? { ...impColors, r: cream, d: gold, l: cream }
      : impColors;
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
  const bars = e.maxHP / 10;
  const width = bars * 6 - 1;
  const barY = y - (armored(e) ? 41 : 37);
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
  if (e.stun) return;
  const dx = p.x - e.x,
    dist = Math.abs(dx),
    kind = e.fly || 0;
  const close = dist < 195 && Math.abs(e.b - p.y) < 65;
  const rate = 1 + mode * 0.09 + Math.min(0.25, level * 0.025);
  const patrol = (e.r - 10) * Math.sin(e.age * 1.4 * rate + e.id);
  e.face = dx >= 0 ? 1 : -1;
  e.warn = false;
  e.y = e.b;
  if (kind === 1) {
    // Telegraph the dive before dropping into the player's lane.
    const phase = (e.age + e.id * 0.4) % 3.4;
    e.warn = phase > 1.2 && phase < 1.8;
    e.x = e.a + patrol;
    e.y +=
      phase >= 1.8 && phase < 2.9
        ? 38 * Math.sin(((phase - 1.8) * Math.PI) / 1.1)
        : Math.sin(e.age * 5) * 6;
  } else if (kind === 2) {
    const phase = (e.age + e.id * 0.32) % 2.1;
    e.warn = phase > 1.68;
    const ceiling = blocks.some(
      (b) => !b.thin && e.a > b.x && e.a < b.x + b.w && e.b > b.y + b.h && e.b - b.y - b.h < 78,
    );
    if (phase < 0.78) e.y -= (ceiling ? 19 : 46) * Math.sin((phase * Math.PI) / 0.78);
    e.x = e.a + patrol;
  } else if (kind === 3) {
    e.wait = close ? (e.wait ?? 1.35) - d : 1.35;
    e.warn = e.wait < 0.55;
    if (e.wait <= 0) {
      shoot(e.x, e.y - 12, e.face * (117 + mode * 10));
      e.wait = 2.5 - mode * 0.2;
    }
  } else {
    const range = e.r - 10;
    if (!e.windup && !e.charge && close && dist < 79 && e.age > e.ready) {
      e.windup = 0.43;
      e.dir = e.face;
    }
    if (e.windup > 0) {
      e.warn = true;
      e.windup = Math.max(0, e.windup - d);
      if (!e.windup) e.charge = 0.34;
    } else if (e.charge > 0) {
      e.face = e.dir;
      e.x = clamp(e.x + d * e.dir * 156, e.a - range, e.a + range);
      e.charge = Math.max(0, e.charge - d);
      e.ready = e.age + 1.35;
    } else e.x += clamp(e.a + patrol - e.x, -d * 64, d * 64);
  }
}
function armored(e) {
  return e.elite && e.hp > 20;
}
function damageEnemy(e, damage, fromAbove = false) {
  if (e.hp <= 0) return;
  const crown = e === boss;
  const hadArmor = armored(e);
  e.hp = Math.max(0, e.hp - damage);
  burst(e.x, e.y - (crown ? 32 : 16), crown ? gold : "#ffe8ad", e.hp ? 7 : 16);
  if (!e.hp) {
    recordKill();
    if (crown) {
      shots = [];
      earn(30);
      fx("win");
      notifyPlayer("GATE OPEN");
    } else {
      e.dead = true;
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
    moveMob(e, d);
    const top = e.y - (armored(e) ? 31 : 25);
    if (e.stun || Math.abs(e.x - p.x) > 16 || p.y < top || p.y >= e.y + 19) continue;
    if (p.barrier > 0 || (p.v >= 0 && last <= top + 6)) {
      stomp(held);
      damageEnemy(e, 10, true);
    } else hurt(false, false, e.elite ? 8 : 0);
    if (state !== "play") return;
  }
}
