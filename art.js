const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-!?/.&";
const glyphs = [
  "0e11111f111111",
  "1e11111e11111e",
  "0f10101010100f",
  "1e11111111111e",
  "1f10101e10101f",
  "1f10101e101010",
  "0f10101711110f",
  "1111111f111111",
  "1f04040404041f",
  "0702020212120c",
  "11121418141211",
  "1010101010101f",
  "111b1515111111",
  "11191513111111",
  "0e11111111110e",
  "1e11111e101010",
  "0e11111115120d",
  "1e11111e141211",
  "0f10100e01011e",
  "1f040404040404",
  "1111111111110e",
  "11111111110a04",
  "11111115151b11",
  "11110a040a1111",
  "11110a04040404",
  "1f01020408101f",
  "0e11131519110e",
  "040c040404040e",
  "0e11010204081f",
  "1e01010e01011e",
  "02060a121f0202",
  "1f10101e01011e",
  "0e10101e11110e",
  "1f010204080808",
  "0e11110e11110e",
  "0e11110f01010e",
  "0000001f000000",
  "04040404040004",
  "0e110102040004",
  "01010204081010",
  "00000000000606",
  "0c12140c151209",
];
// Precompute the bitmap font so HUD updates do not parse hex per pixel row.
const fontRows = glyphs.map(glyph =>
  Array.from({length: 7}, (_, j) => parseInt(glyph.slice(j * 2, j * 2 + 2), 16)),
);
function label(str, x, y, s = 1, c = cream, pad = 0) {
  str = String(str);
  x = R(x - ((str.length * 6 - 1) * s) / 2);
  for (let ch of str) {
    let glyph = fontRows[letters.indexOf(ch)];
    if (glyph)
      for (let j = 0; j < 7; j++) {
        let bits = glyph[j];
        for (let i = 0; i < 5; i++)
          if (bits & (16 >> i))
            rect(
              x + i * s - pad,
              y + j * s - pad,
              s + 2 * pad,
              s + 2 * pad,
              typeof c === "function" ? c(j) : c,
            );
      }
    x += 6 * s;
  }
}
function panel(x, y, w, h, c, r = 4) {
  rect(x + r, y, w - 2 * r, h, c);
  rect(x, y + r, w, h - 2 * r, c);
  rect(x + 2, y + 2, w - 4, h - 4, c);
}
let pointer, purchaseFlash;
function priceFace(amount, x, y, w, hot) {
  const ready = save.wallet >= amount;
  const left = R(x - w / 2);
  const title = String(amount);
  const symbol = R(x - title.length * 6 - 5);
  if (!ready) {
    panel(left, y - 13, w, 30, "#363e4a");
    panel(left, y - 14, w, 28, hot ? "#d5dce1" : "#858e9a");
    panel(left + 2, y - 12, w - 4, 24, hot ? "#606975" : "#505966");
    rect(left + 6, y - 11, w - 12, 2, "#77808b");
    sprite(
      ["..ggg..", ".g...g.", ".g...g.", "ggggggg", "ggg.ggg", "ggg.ggg", "ggggggg"],
      symbol - 7,
      y - 7,
      { g: "#c0c8d1" },
      2,
    );
    label(title, x + 11, y - 7, 2, "#e0e4ea");
    return;
  }
  const phase = t * 3 + x * 0.03 + y * 0.05;
  const glow = hot ? 4 : 2 + R(Math.sin(phase));
  panel(left - glow, y - 14 - glow, w + 2 * glow, 31 + glow * 2, "#ffb92838", 6);
  panel(left, y - 12, w, 30, "#bf581c");
  panel(left, y - 14, w, 29, hot ? "#ffffff" : "#ffed83");
  panel(left + 2, y - 12, w - 4, 25, hot ? "#ffe969" : "#ffcb33");
  rect(left + 4, y + 6, w - 8, 6, "#ffa71a");
  rect(left + 5, y - 11, w - 10, 3, "#ffef86");
  // Sweep the highlight behind the price so the digits stay readable.
  const beam = R(((t * 0.52 + x * 0.003 + y * 0.002) % 1) * (w + 120)) - 30;
  for (let j = 0; j < 11; j++) {
    const dx = beam - j;
    if (dx > 4 && dx < w - 16) rect(left + dx, y - 10 + j * 2, 10, 2, "#fff9bc77");
  }
  sprite(
    ["..bbb..", ".bgggb.", "bgwwggb", "bgwaggb", "bgwaggb", "bgggggb", ".baaab.", "..bbb.."],
    symbol - 7,
    y - 8,
    { b: "#9a460d", g: "#ffb300", w: "#fffac2", a: "#d5730d" },
    2,
  );
  label(title, x + 11, y - 7, 2, "#56250c");
  star(left + 5, y + 7, cream, 0.7 + 0.25 * Math.sin(phase));
  star(left + w - 5, y - 10, "#fffdea", 1 + 0.4 * Math.cos(phase));
}

function purchaseEffects() {
  if (!purchaseFlash) return;
  const { x, y, start, screen } = purchaseFlash;
  const age = (t - start) / 0.55;
  if (age >= 1 || state !== screen) {
    purchaseFlash = null;
    return;
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    star(
      x + Math.cos(angle) * (24 + age * 32),
      y + Math.sin(angle) * (9 + age * 18) - age * 13,
      i % 2 ? cream : gold,
      1 - age,
    );
  }
}

function pageArrow(x, y, dir, run) {
  const hit = q => Math.hypot(q.x - x, q.y - y) <= 21;
  const hot = keyboardFocus ? buttons.length === focusIndex : hit(pointer);
  buttons.push({ hit, run, option: true });
  disc(x, y + 2, 18, "#822e23");
  y += hot ? (pointer.isDown ? 1 : -2) : 0;
  disc(x, y, 18, hot ? cream : "#ff762b");
  disc(x, y, 15, hot ? "#ae411b" : ink);
  sprite(["xxx....", ".xxx...", "..xxx..", "...xxx.", "....xxx", "...xxx.", "..xxx..", ".xxx...", "xxx...."],
    x - (dir > 0 ? 6 : 8), y - 9, { x: hot ? cream : "#ff8838" }, 2, dir < 0);
}

function button(name, x, y, w, run, bright = false, icon = false) {
  // The hit area never moves when the face lifts or presses down.
  const baseY = y;
  const hit = (q) => Math.abs(q.x - x) < w / 2 && q.y >= baseY - 16 && q.y <= baseY + 18;
  const selected = keyboardFocus && buttons.length === focusIndex;
  const hovered = !keyboardFocus && hit(pointer);
  const hot = selected || hovered;
  const price = typeof name === "number";
  const activate = () => {
    const before = save.wallet;
    run();
    if (price && save.wallet < before) purchaseFlash = { x, y: baseY, start: t, screen: state };
  };
  buttons.push({ hit, run: activate, option: true });
  w -= 4;
  if (price) {
    const lift = hot && save.wallet >= name ? (pointer.isDown ? 1 : -1) : 0;
    return priceFace(name, x, baseY + lift, w, hot);
  }
  const isBack = name === "BACK",
    a = x - w / 2;
  const red = isBack || name === "RESET DATA" || name === "ERASE ALL";
  const c = bright && !red ? ink : cream;
  const rim = hot ? cream : red ? "#87233d" : bright ? "#9d521d" : "#142b44";
  const face = red
    ? hot
      ? "#e94953"
      : "#c73149"
    : bright
      ? hot
        ? "#ffe685"
        : "#ffce49"
      : hot
        ? "#247890"
        : "#305672";
  const shine = red ? "#ff9091" : bright ? "#fff2a9" : "#6393ac";
  const pressed = hovered && pointer.isDown;
  y += pressed ? 2 : hot ? -1 : 0;
  panel(a, baseY - 12, w, 29, red ? "#7d253b" : bright ? "#ab6226" : "#162e49", 5);
  panel(a, y - 14, w, 28, rim, 5);
  panel(a + 2, y - 12, w - 4, 24, face);
  rect(a + 6, y - 11, w - 12, 2, shine);
  rect(a + 5, y + 9, w - 10, 1, "#0d1b3322");
  if (hot && w >= name.length * 12 + 20) {
    rect(a + 4, y - 3, 2, 5, c);
    rect(a + w - 6, y - 3, 2, 5, c);
  }
  label(name, x + (isBack ? 11 : icon ? 9 : 0), y - 8, 2, c);
  if (isBack)
    sprite(
      ["...w....", "..ww....", ".ww.....", "wwwwwwww", ".ww.....", "..ww....", "...w...."],
      x - 35,
      y - 8,
      { w: cream },
      2,
    );
  if (icon)
    for (let i = 0; i < 6; i++)
      rect(x - name.length * 6 - 10 + i * 2, y - 9 + i * 1.4, 2, 16 - i * 2.8, c);
}
function menu() {
  sky(0, false);
  for (let i = 0; i < 4; i++) {
    let x = 314 + i * 17 + Math.sin(t * 1.4 + i) * 3,
      y = 39 + Math.sin(i * 12 + t) * 5 + i * 4;
    rect(x, y, 3, 1, ink);
    rect(x + 3, y + 1, 2, 1, ink);
    rect(x + 5, y, 3, 1, ink);
  }
  pine(544, 215, 161, "#164858", "#206461");
  pine(494, 213, 106, "#1b5858", "#28786a");
  pine(575, 233, 202, "#102d44", "#173f4c");
  for (let i = 0; i < 24; i++)
    disc(
      399 + i * 9,
      219 + Math.sin(i * 3) * 8 - (i > 11 ? 14 : 0),
      11 + R(noise(i) * 9),
      i % 2 ? "#236f52" : "#348449",
    );
  ctx.save();
  ctx.translate(350, 213);
  ctx.scale(2, 2);
  grass(0, 0, 130, 70);
  ctx.restore();
  for (let i = 0; i < 62; i++) {
    let a = 350 + R(noise(i + 101) * 220),
      b = 215 + R(noise(i + 43) * 16);
    rect(a, b, 5, 4, b < 221 ? "#ddf67a" : "#62bd44");
    if (i % 5 === 0)
      for (let j = 0; j < noise(i) * 17; j++) {
        let xx = a + R(3 * Math.sin(j));
        rect(xx, 230 + j * 5, 3, 6, "#155343");
        rect(xx + (j % 2 ? -4 : 2), 229 + j * 5, 5, 5, j % 2 ? "#279255" : "#47ae45");
      }
  }
  for (let i = 0; i < 11; i++) flower(356 + noise(i) * 213, 213, [cream, gold, "#ff7853"][i % 3], 2);
  hero(439, 214, 4, -1, false, false);
  for (let i = 0; i < 6; i++)
    star(370 + noise(i) * 114, 92 + noise(i + 8) * 99, cream, Math.sin(t * 3 + i) > 0.3 ? 1 : 0.5);
  let bx = 373 + Math.cos(t) * 9,
    by = 125 + Math.sin(2 * t) * 6;
  sprite(["gg...gg", "gogkgog", ".ggkgg.", ".ogkgo."], bx, by, { g: gold, o: "#fa692f", k: ink }, 2);
  for (let i = 0; i < 9; i++) pine(i * 14 - 26, 343, 154 - i * 11, "#10374a", "#195154");
  for (let i = 0; i < 65; i++)
    disc(i * 10, 333 + Math.sin(i * 0.18 - 2) * 9, 15 + R(noise(i) * 12), "#102a3c");
  let x = 181;
  for (let [dy, pad, c] of [
    [6, 4, ink],
    [2, 4, ink],
    [0, 3, ink],
    [3, 1, "#d56a33"],
    [0, 1, (j) => (j < 4 ? cream : j === 4 ? "#ffe594" : "#ffce48")],
  ])
    label("MOSSBOUND", x, 77 + dy, 5, c, pad);
  sprite(
    ["......ggg", "ggg..ggg", ".ggggg...", "....g....", "....g...."],
    x - 12,
    61,
    { g: "#205342" },
    3,
  );
  const resume = save.run;
  button(
    resume ? "CONTINUE" : "PLAY",
    x,
    158,
    208,
    () => (resume ? start(resume.level, true) : choose(0)),
    true,
    true,
  );
  button("SHOP", x - 54, 200, 100, () => (state = "shop"));
  button("MAP", x + 54, 200, 100, () => {
    mapPage = Math.floor(save.open / 3);
    state = "levels";
  });
  button("SETTINGS", x, 242, 208, () => {
    back = "menu";
    state = "settings";
  });
  if (resume) button("NEW RUN", x, 284, 208, () => choose(0));
  wallet();
  panel(407, 226, 60, 18, ink);
  label(heroes[save.hero][0], 437, 232, 1, gold);
  button(save.player, 437, 264, 178, () => (state = "profile"));
  panel(392, 284, 90, 17, ink);
  label("PROFILE", 437, 289);
  for (let i = 0; i < 36; i++)
    rect((noise(i) * W + t * 7) % W, (noise(i + 6) * H + t * 4) % H, 2, 2, "#ffffafbb");
}
function pickup(x, y, type, spinning = false) {
  if (type === 3) {
    sprite(
      [
        "..kkkkk..",
        "..kwwwk..",
        "kkkkkkkkk",
        "krrrwrrrk",
        "krrwwwrrk",
        "krrrwrrrk",
        "kdddddddk",
        "kkkkkkkkk",
      ],
      x - 9,
      y - 8,
      { k: ink, w: cream, r: "#ff5163", d: "#bb3045" },
      2,
    );
    return;
  }
  if (type === 4 || type === 5) {
    disc(R(x), R(y), 10, type === 4 ? "#ac5af5" : "#49ccee");
    star(x, y, cream, 2);
    star(x, y, gold);
    return;
  }
  if (type === 0) {
    const w = spinning ? R(3 + 2 * Math.sin(t * 6 + x * 0.02)) : 5;
    rect(x - w, y - 6, w * 2, 12, "#a04a26");
    rect(x - w, y - 6, w * 2, 10, gold);
    rect(x - w + 1, y - 5, 2, 7, cream);
    rect(x + 1, y - 3, 1, 6, "#de7a21");
  } else if (type === 1)
    sprite(
      ["..ww..", ".wccw.", "wcbbbw", ".cbbd.", "..dd.."],
      x - 9,
      y - 8,
      { w: cream, c: "#68f7ff", b: "#139bea", d: "#3d56c1" },
      3,
    );
  else {
    disc(x, y, 9, "#ffffff66");
    star(x, y, gold, 2);
    star(x, y, cream);
  }
}
function drawArrival() {
  if (!arrival || state !== "play") return;
  const age = t - arrival.at;
  if (age >= 0.64) return;
  const u = age / 0.64, out = 1 - (1 - u) ** 3;
  const x = R(p.x), y = R(p.y) - 12;
  const color = arrival.revived ? "#68ffce" : gold;
  ctx.save();
  ctx.globalAlpha = 1 - u;
  // An expanding halo breaks into alternating stars and rising motes.
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16 + u * 0.7;
    const r = 8 + out * (i % 4 ? 22 : 34);
    const dx = R(Math.cos(a) * r), dy = R(Math.sin(a) * r * 0.72);
    if (i % 4 === 0) star(x + dx, y + dy - 12 * u, i % 8 ? color : cream, 1.25 - u);
    else rect(x + dx, y + dy, 2, 2, color);
  }
  for (let i = -3; i <= 3; i++) {
    const h = (20 + (i * i * 13) % 29) * (1 - u);
    rect(x + i * 6, y + 12 - 38 * u - h, 2, h, i % 2 ? color : cream);
  }
  ctx.restore();
}
function paintTerrain(b) {
  if (!b.thin) {
    for (let j = 1; j < b.w / T; j++) {
      let x = b.x + j * T,
        n = noise(x);
      if (m.biome) {
        if (j % 2 && b.y < 270) trailProp(m.biome, x, b.y, n);
        continue;
      }
      if (n > 0.8 && b.y < 270) pine(x, b.y, 42 + n * 52, "#145154", "#247457");
      if (n < 0.52 && b.y < 270) flower(x, b.y, n < 0.26 ? cream : "#ff8c46");
    }
    if (b.h === 72) {
      rect(b.x, b.y, b.w, 126, "#1c2339");
      for (let j = 10; j < b.w; j += 36) {
        rect(b.x + j, b.y + b.h - 3, 6, 130 - b.h, "#42364e");
        disc(b.x + j, b.y + 107, 12, "#ffab352a");
        rect(b.x + j, b.y + 103, 4, 7, gold);
      }
    }
  }
  if (m.bridges.includes(b.a / T)) bridge(b);
  else grass(b.x, b.y, b.w, Math.min(b.h, H - b.y + 4), b.thin, theme);
}
function world() {
  let scroll = R(cam);
  if (outside) vaultArt();
  else if (m.biome) skyline(m.biome, scroll);
  else sky(scroll, theme);
  atmosphere(scroll);
  ctx.save();
  ctx.translate(-scroll, 0);
  for (let b of blocks) {
    if (b.x > scroll + W || b.x + b.w < scroll) continue;
    if (b.lift) paintTerrain(b);
    else {
      // Bake static platforms with their foliage once as they enter view.
      if (!b.tile) {
        const tile = document.createElement("canvas");
        tile.width = b.w + 80;
        tile.height = Math.max(108, Math.min(H - b.y, b.h === 72 ? 130 : b.h + 5) + 104);
        const screen = ctx;
        ctx = tile.getContext("2d");
        ctx.translate(40 - b.x, 104 - b.y);
        paintTerrain(b);
        ctx = screen;
        b.tile = tile;
      }
      ctx.drawImage(b.tile, b.x - 40, b.y - 104);
    }
    if (b.lift) for (let j = 6; j < 70; j += 14) rect(b.x + j, b.y + 5, 5, 3, gold);
  }
  props();
  for (let tile of m.mills) {
    if (Math.abs(tile * T - scroll - W / 2) < W / 2 + 60) mill(tile * T, floorAt(tile) * T);
  }
  for (let [x, y, n] of m.spikes) {
    if (x * T >= scroll + W || (x + n) * T <= scroll) continue;
    for (let i = 0; i < n * 2; i++)
      for (let j = 0; j < 5; j++) {
        let a = x * T + i * 9 + 4 - j,
          b = y * T - 15 + 3 * j;
        rect(a, b, j * 2 + 1, 3, "#b12c48");
        rect(a, b, j + 1, 3, "#ff8364");
      }
  }
  for (const o of loot) {
    if (!o.dead && o.x > scroll - 15 && o.x < scroll + W + 15)
      pickup(o.x, o.y + Math.sin(time * 4 + o.x) * 2, o.type, true);
  }
  for (const e of mobs) if (!e.dead && e.x > scroll - 30 && e.x < scroll + W + 30) monster(e);
  threats();
  drawRaid();
  if (!outside) {
    let a = m.flag * T,
      b = floorAt(m.flag) * T;
    if (mode < 2) {
      rect(a, b - 51, 4, 51, ink);
      rect(a + 4, b - 48, 23, 15, checkpoint ? gold : "#ed4050");
      star(a + 14, b - 41, cream);
    }
    a = m.end * T;
    b = floorAt(m.end) * T;
    panel(a - 21, b - 63, 42, 66, ink, 8);
    panel(a - 17, b - 59, 34, 62, "#17a9bb", 7);
    panel(a - 13, b - 54, 26, 55, "#85ffdb", 6);
    if (boss?.hp) panel(a - 13, b - 53, 26, 54, "#693456");
    star(a, b - 30 + Math.sin(t * 4) * 4, cream, 2);
    const [cx, cy] = m.chest;
    if (!chest && (Math.abs(p.x - cx * T) > 65 || p.y < (cy - 3) * T)) {
      for (let i = -30; i < 30; i += 6) {
        const h = 42 + R(noise(i) * 12);
        rect(cx * T + i, cy * T - h, 6, h, "#292740");
        rect(cx * T + i, cy * T - h, 3, h - 6, "#39314b");
      }
      star(cx * T, cy * T - 22, gold, 1 + Math.sin(t * 4) * 0.35);
    }
  }
  drawArrival();
  if (p.barrier > 0) disc(R(p.x), R(p.y) - 11, 19, "#ffef764f");
  if (state === "dying") drawDefeat();
  else if (p.safe <= 0 || Math.floor(time * 15) % 2 || (p.safe <= 1 && p.hp === build.hp))
    hero(R(p.x), R(p.y), 1, p.face, Math.abs(p.u) > 10, !p.ground);
  drawWeapons();
  for (let o of particles) rect(o.x, o.y, 3, 3, o.c);
  ctx.restore();
  drawStatus();
  weaponStatus();
  if (boss?.active && boss.hp) {
    panel(183, 43, 210, 20, ink);
    label("WARDEN   " + boss.hp + " / " + boss.maxHP + " HP", 288, 46, 1, gold);
    rect(193, 56, 190, 4, "#563245");
    rect(193, 56, (190 * boss.hp) / boss.maxHP, 4, "#ff6552");
  }
  const tip = nearby()
    ? outside
      ? "E   OPEN CHEST"
      : "E   ENTER SECRET ROOM"
    : outside
      ? "E AT THE DOOR TO RETURN"
      : noticeTime > 0
        ? notice
        : level === 1 && p.x < 240
          ? "PRESS JUMP AGAIN IN AIR"
          : "";
  if (state === "dying") return;
  if (!touchUI && !tip && save.weapon !== null && !outside && time < 4 && p.x < 220) {
    hudPlate(183, 293, 210, 21);
    label("LEFT CLICK   ATTACK AT YOUR HEIGHT", 288, 300, 1, gold);
  } else if (tip) {
    const width = tip.length * 6 + 22;
    hudPlate(288 - width / 2, touchUI ? 65 : 293, width, 21);
    label(tip, 288, touchUI ? 72 : 300, 1, gold);
  } else if (!touchUI && !outside && level === 0 && p.x < 220 && time < 6) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, 6 - time);
    for (const [key, verb, x, w] of [
      ["A/D", "MOVE", 15, 27],
      ["SPACE", "JUMP", 81, 39],
      ["SHIFT", "RUN", 159, 39],
    ]) {
      panel(x, 271, w, 17, cream);
      label(key, x + w / 2, 276, 1, ink);
      label(verb, x + w + 17, 276);
    }
    ctx.restore();
  }
}
function drawDefeat() {
  const q = Math.min(1, elapsed / 0.84);
  const floor = Math.min(311, p.y);
  ctx.save();
  ctx.translate(R(p.x - 10 * p.face * q), R(floor - 12 + q * 6 - Math.sin(Math.PI * q) * 29));
  ctx.rotate((-p.face * q * Math.PI) / 2);
  ctx.globalAlpha = q < 0.95 && Math.floor(elapsed * 17) % 2 ? 0.34 : 1;
  hero(0, 12, 1, p.face, false, q < 0.8);
  ctx.restore();
}
function hudPlate(x, y, w, h) {
  panel(x, y, w, h, "#12304bdf", 5);
  rect(x + 6, y, w - 12, 1, "#a9e2ef88");
}
function drawStatus() {
  ctx.save();
  if (p.y < 66) ctx.globalAlpha = 0.46;
  hudPlate(8, 8, 139, 35);
  for (const [title, y, value, max, color] of [
    ["HP", 15, p.hp, build.hp, "#ff6066"],
    ["SH", 28, p.shield, build.shield, "#4edbff"],
  ]) {
    label(title, 22, y, 1, color);
    rect(35, y, 59, 7, "#466078");
    rect(35, y, (59 * value) / max, 7, color);
    rect(35, y, (59 * value) / max, 2, "#ffffff66");
    label(value + "/" + max, 119, y);
  }
  hudPlate(151, 8, 55, 35);
  pickup(164, 18, 0);
  label(stats.coins, 187, 15, 1, gold);
  pickup(164, 33, 1);
  label(shards + "/3", 187, 30);
  hudPlate(216, 8, 144, 35);
  label(level + 1 + "  " + m.name.toUpperCase(), 288, 14);
  const start = 226,
    width = 124;
  rect(start, 32, width, 4, "#45647d");
  rect(start, 32, width * Math.min(1, p.x / (m.end * T)), 4, "#68ebbf");
  if (!outside && mode < 2) {
    const x = start + (width * m.flag) / m.end;
    rect(x, 24, 2, 13, cream);
    rect(x + 2, 24, 6, 5, checkpoint ? gold : "#ff626e");
  }
  rect(start + width - 2, 30, 2, 8, cream);
  hudPlate(370, 8, 126, 35);
  label(clockText(), 401, 15);
  label(modes[mode], 462, 15, 1, "#9fe5f5");
  label(points() + " PTS", 433, 29, 1, gold);
  if (save.open && p.air) star(139, 50, "#8fffff");
  const timers = [
    [p.barrier, barrierDuration(), gold],
    [p.frost, duration(2), "#6beeff"],
    [p.magnet, duration(1), "#af63ff"],
  ];
  timers.forEach(([remaining, total, color], i) => {
    if (remaining > 0) rect(11, 46 + i * 5, (118 * remaining) / total, 3, color);
  });
  ctx.restore();
}
function draw(q) {
  pointer = q;
  if (state === "name") nameScreen();
  else if (state === "profile") profile();
  else if (testing && state === "reset") resetScreen();
  else if (state === "training") training();
  else if (state === "armory") armory();
  else if (state === "shop") shop();
  else if (["modes", "info"].includes(state)) difficulty();
  else if (state === "levels") worldMap();
  else {
    if (state === "menu" || (["settings", "help"].includes(state) && back === "menu")) menu();
    else world();
    if (!["menu", "play", "dying"].includes(state)) {
      buttons = [];
      if (state === "revive") revivePrompt();
      else if (["between", "over", "won"].includes(state)) results();
      else overlay();
    }
  }
  purchaseEffects();
  if (state === "play" && arrival && !arrival.revived && t - arrival.at < 0.2) {
    const w = W / 2 * (1 - (t - arrival.at) / 0.2) ** 3;
    rect(0, 0, w, H, ink);
    rect(W - w, 0, w, H, ink);
  }
  function icon(x, fn) {
    buttons.push({ hit: (q) => Math.abs(q.x - x) < 14 && Math.abs(q.y - 23) < 14, run: fn });
    const hot = buttons.at(-1).hit(pointer);
    panel(x - 13, 10, 26, 26, hot ? "#32869a" : "#173450eb");
    rect(x - 9, 11, 18, 1, hot ? cream : "#7ea6b8");
  }
  icon(551, mute);
  sprite(
    ["...w.....", "..ww..w..", "wwww.w.w.", "wwww.w.w.", "wwww.w.w.", "..ww..w..", "...w....."],
    543,
    16,
    { w: save.mute ? "#8897a4" : cream },
    2,
  );
  if (save.mute) for (let i = 0; i < 8; i++) rect(543 + i * 2, 29 - i * 2, 3, 2, "#ff5656");
  if (state === "play") {
    if (touchUI) drawPads();
    icon(519, () => (state = "pause"));
    rect(514, 17, 4, 12, cream);
    rect(521, 17, 4, 12, cream);
  }
}
