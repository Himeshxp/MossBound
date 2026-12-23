function fullscreen() {
  if (!document.fullscreenEnabled) return;
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
  change.catch(() => {});
}
function nearby() {
  const [x, y] = m.chest;
  return !chest && Math.abs(p.x - x * T) < 29 && Math.abs(p.y - y * T) < 24;
}
function openChest() {
  if (!nearby()) return;
  chest = true;
  leaveVault();
  earn(20);
  notifyPlayer("TREASURE   20 COINS");
  burst(p.x, p.y - 14, gold, 30);
  fx("treasure");
}
function interact() {
  const [x, y] = m.spring;
  if (p.ground && p.y === y * T && Math.abs(p.x - x * T) < 12) {
    p.v = -552;
    p.ground = null;
    p.grace = 0;
    p.spring = 0.48;
    burst(p.x, p.y, "#78ffff");
    fx("bell");
  }
}
function makeBoss() {
  const maxHP = level === 12 ? 180 : 150;
  return { x: 172 * T, y: 13 * T, hp: maxHP, maxHP, clock: 0, safe: 0, active: false };
}
function stomp(held) {
  p.v = held ? (save.hero === 7 ? -428 : -380) : -255;
  p.grace = 0;
  p.ground = null;
  p.air = save.open > 0;
  fx("stomp");
}
function shoot(x, y, v) {
  shots.push({ x, y, v, life: 2.6 });
  burst(x, y, "#ffa445", 4);
}
function warden(d, last, held) {
  const b = boss;
  if (!b?.hp || (p.x < (level === 2 ? 159 : 163) * T && !b.active)) return;
  if (!b.active) {
    p.barrier = Math.min(p.barrier, 2.5);
    b.active = true;
    notifyPlayer("STOMP THE GOLD CROWN");
  }
  p.x = clamp(p.x, (level === 2 ? 159 : 163) * T, 180 * T);
  b.safe -= d;
  const remaining = b.hp / b.maxHP;
  b.clock += d;
  // Wind up, leap towards the player, land with two ground waves, then rest.
  const age = b.clock;
  if (age < 0.8) {
    b.from = b.x;
    b.to = clamp(p.x, 162 * T, 177 * T);
  } else if (age < 1.65) {
    const f = (age - 0.8) / 0.85;
    b.x = b.from + (b.to - b.from) * f;
    b.y = 234 - 300 * f * (1 - f);
  } else if (!b.landed) {
    b.landed = true;
    b.y = 234;
    for (const v of [-1, 1]) shoot(b.x, 226, v * (130 + 40 * (1 - remaining)));
    burst(b.x, b.y, gold, 20);
  }
  if (age > 3.5 + 0.9 * remaining) {
    b.clock = 0;
    b.landed = false;
  }
  if (b.safe > 0 || Math.abs(p.x - b.x) > 26 || p.y < b.y - 42 || p.y > b.y + 19) return;
  if (p.v > 0 && last <= b.y - 30) {
    b.safe = 0.32;
    stomp(true);
    damageEnemy(b, 10, true);
  } else hurt();
}
function combat(d, last, held) {
  fightMobs(d, last, held);
  if (state !== "play") return;
  warden(d, last, held);
  for (const o of shots) {
    o.x += o.v * d;
    o.life -= d;
    if (blocks.some((b) => !b.thin && o.x > b.x && o.x < b.x + b.w && o.y > b.y && o.y < b.y + b.h))
      o.life = 0;
    if (o.life > 0 && Math.abs(p.x - o.x) < 10 && Math.abs(p.y - 11 - o.y) < 14) {
      o.life = 0;
      hurt();
    }
  }
  shots = shots.filter((o) => o.life > 0);
}
function bridge(b) {
  for (let i = 0; i < b.w; i += 9) {
    const x = b.x + i,
      y = b.y;
    rect(x, y, 9, 10, ink);
    rect(x, y, 8, 7, "#ac5541");
    rect(x, y, 8, 3, "#ffbc67");
    rect(x, y - 21 + Math.sin((i * Math.PI) / b.w) * 7, 10, 2, "#804037");
    if (i % 36 === 0) {
      rect(x, y - 25, 4, 36, "#653338");
      rect(x, y - 24, 4, 4, gold);
    }
  }
}
function props() {
  const [cx, cy] = m.chest,
    [sx, sy] = m.spring;
  if (!outside) door(cx * T, cy * T);
  else
    sprite(
      [".kkkkkkk.", "kggrrrggk", "kaaaaaaak", "ggggkgggg", "kaagwgaak", "krrgggrrk", "kkkkkkkkk"],
      cx * T - 9,
      cy * T - 14,
      { k: ink, g: chest ? "#996055" : gold, r: "#873745", a: "#bc5532", w: cream },
      2,
    );
  if (outside) door(3 * T, 15 * T);
  if (!chest) star(cx * T, cy * T - 23 + Math.sin(t * 4) * 2, gold);
  sprite(
    ["...ww...", "..w..w..", "wwwwwwww", "kkkkkkkk", ".acccca.", "..acca..", ".acccca.", "kkkkkkkk"],
    sx * T - 12,
    sy * T - 16,
    { k: ink, w: cream, a: "#258aa3", c: "#57ffff" },
    2,
  );
  if (!boss) return;
  for (let x of [156, 161, 175, 181]) tower(x * T, 234);
  for (let x of [164, 172]) {
    const a = x * T;
    rect(a - 13, 68, 26, 75, "#78284a");
    rect(a - 10, 68, 20, 70, "#bd3351");
    for (let i = 0; i < 13; i++) rect(a - 13 + i, 142 + i, 26 - 2 * i, 1, "#78284a");
    star(a, 98, gold, 2);
    rect(a - 18, 65, 36, 4, gold);
  }
}
function tower(x, y) {
  for (let i = 0; i < 14; i++) {
    rect(x - 17, y - 10 * i - 10, 34, 10, "#363558");
    rect(x - 15 + (i % 2) * 8, y - 10 * i - 9, 14, 8, "#48446e");
  }
  rect(x - 21, y - 146, 42, 9, "#737398");
  for (let i = -2; i < 3; i++) rect(x + i * 9 - 3, y - 154, 6, 9, "#837ea2");
  for (let j of [55, 108]) {
    panel(x - 5, y - j, 10, 23, ink);
    rect(x - 2, y - j + 3, 4, 16, gold);
    disc(x, y - j + 10, 16, "#ffcd4821");
  }
}
function threats() {
  if (boss?.hp) {
    const b = boss;
    if (b.active && b.clock < 0.8)
      for (let i = -2; i <= 2; i++) rect(b.to + i * 9, 230, 6, 3, "#ff6565");
    if (b.safe <= 0 || Math.floor(time * 12) % 2)
      sprite(
        [
          "..g...g...g..",
          "..gg.ggg.gg..",
          "..ggggggggg..",
          ".kkkkkkkkkkk.",
          "kpppppppppppk",
          "kpllllllllpkk",
          "kpkkkkkkkkkpk",
          "kpkwwkkkwwkpk",
          "kpkggkkkggkpk",
          "kppkkkkkkkppk",
          ".kpppppppppk.",
          ".kkgggggggkk.",
          ".kppk...kppk.",
          ".kkkk...kkkk.",
        ],
        b.x - 19,
        b.y - 42,
        { k: ink, p: "#88459d", l: "#d86dbc", w: cream, g: gold },
        3,
      );
  }
  for (const o of shots) {
    disc(R(o.x), o.y, 9, "#fa594041");
    disc(R(o.x), o.y, 6, "#ec354e");
    disc(R(o.x), o.y, 3, gold);
  }
}
function atmosphere(scroll) {
  const colors = realms[m.biome];
  for (let i = 0; i < (save.lite ? 18 : 56); i++) {
    const x = (noise(i) * W + W - ((scroll * 0.45 + time * 11) % W)) % W;
    const y = (noise(73 + i) * H + time * [9, -22, 32][theme] + H * 1000) % H;
    rect(x, y, theme === 2 ? 1 : 3, theme === 2 ? 4 : 2, ["#fffca6", "#ffb133", "#d9f6ff"][theme]);
  }
  rect(0, 305, W, 19, colors?.[6] ?? ["#19819b", "#cc4653", "#4752a1"][theme]);
  for (let i = 0; i < W; i += 6) {
    const y = R(303 + Math.sin((i + scroll) * 0.08 + time * 4) * 2);
    rect(i, y, 6, 5, colors?.[5] ?? ["#63e6db", "#ffaf47", "#818de4"][theme]);
    if (i % 24 === 0) rect(i, y + 8 + Math.sin(i + time) * 4, 11, 1, cream);
  }
}
function worldMap() {
  rect(0, 0, W, H, "#14374f");
  for (let i = 0; i < 340; i++) rect(noise(i) * W, noise(i + 83) * H, 4 + noise(i) * 10, 2, "#21516a");
  panel(159, 12, 258, 38, ink);
  label("WORLD MAP", 288, 24, 2, gold);
  const islands = [
    [112, 145],
    [288, 105],
    [464, 145],
  ];
  if (mapPage === 4) islands.splice(0, 3, [288, 134]);
  label("PAGE " + (mapPage + 1) + "/5", 288, 57);
  for (let i = 0; mapPage < 4 && i < 36; i++) {
    let x = 114 + i * 10;
    rect(
      x,
      124 + Math.cos((i * Math.PI) / 18) * 20,
      5,
      4,
      i < (save.open - mapPage * 3) * 18 ? gold : "#6c8694",
    );
  }
  islands.forEach(([x, y], slot) => {
    const i = slot + mapPage * 3;
    if (i >= maps.length) return;
    const open = i <= save.open;
    if (open && save.stageNames[i]) label(save.stageNames[i], x, 250, 1, gold);
    for (let j = 0; j < 4; j++)
      panel(
        x - 67 + j * 3,
        y - 28 + j * 2,
        134 - j * 6,
        66 - j * 6,
        ["#49869a", "#82ccd1", "#c79463", ["#74ab49", "#c76643", "#5e65a5"][i % 3]][j],
        12,
      );
    if (maps[i].biome) {
      for (let j = 0; j < 4; j++) trailProp(maps[i].biome, x - 42 + 25*j, y + 6, 0.8);
    } else for (let j = 0; j < 6; j++)
      pine(x - 46 + j * 17, y + 6, 28 + noise(j + i) * 30, ["#24514d", "#813349", "#323965"][i % 3]);
    ctx.save();
    ctx.translate(x + 19, y);
    ctx.scale(0.48, 0.48);
    if (bossStages[save.mode].includes(i)) tower(0, 0);
    else mill(0, 0);
    ctx.restore();
    if (open) hero(x - 17, y + 15, 1, 1, false, false);
    else {
      panel(x - 10, y - 9, 20, 19, ink);
      label("?", x, y - 4, 1, cream);
    }
    if (open) button(maps[i].name.toUpperCase(), x, 211, 146, () => choose(i), i === save.level);
    else {
      panel(x - 70, 195, 140, 32, ink);
      label("LOCKED", x, 207);
    }
    label(
      open
        ? (save["best" + i] || 0) + "/3   BEST " + (save["high" + i] || 0)
        : "CLEAR " + maps[i - 1].name.toUpperCase(),
      x,
      237,
      1,
      cream,
    );
  });
  pageArrow(23, 150, -1, () => {
    mapPage = (mapPage + 4) % 5;
    focusIndex = 0;
  });
  button("BACK", 288, 282, 100, () => (state = "menu"));
  pageArrow(553, 150, 1, () => {
    mapPage = (mapPage + 1) % 5;
    focusIndex = 0;
  });
}
function overlay() {
  rect(0, 0, W, H, "#091329aa");
  panel(136, 24, 304, 278, ink);
  rect(168, 69, 240, 1, "#40526a");
  const title = {
    over: "GAME OVER",
    clear: level === 2 ? "JOURNEY COMPLETE" : "STAGE CLEAR",
    help: "CONTROLS",
    pause: "PAUSED",
    settings: "SETTINGS",
  }[state];
  label(title, 288, 43, 2, gold);
  const choice = (name, y, run, bright = false) => button(name, 288, y, 214, run, bright);
  if (state === "pause") {
    choice("RESUME", 102, () => (state = "play"), true);
    choice("RESTART", 146, () => start(stats.origin));
    choice("SETTINGS", 190, () => {
      back = "pause";
      state = "settings";
    });
    choice(mode < 2 ? "SAVE & MENU" : "END RUN", 234, () => {
      if (mode < 2) {
        saveRun();
        state = "menu";
      } else finish(false);
    });
    label("E  OPEN CHEST    F  FULLSCREEN", 288, 273);
  } else if (state === "settings") {
    function adjust(key, delta) {
      save[key] = clamp(save[key] + delta, 0, 10);
      save.mute = false;
      syncVolume();
      persist();
      fx("select");
    }
    for (const [key, name, y] of [["volume", "SOUND", 91], ["music", "MUSIC", 129]]) {
      label(name, 172, y - 4, 1, cream);
      pageArrow(212, y, -1, () => adjust(key, -1));
      pageArrow(404, y, 1, () => adjust(key, 1));
      for (let i = 0; i < 10; i++)
        rect(244 + i * 11, y - 5, 9, 10, !save.mute && i < save[key] ? gold : "#41566c");
      label(save.mute ? "M" : save[key], 368, y - 4);
    }
    function toggle(key, name, x, y, width) {
      button(name + (save[key] ? " ON" : " OFF"), x, y, width, () => {
        save[key] = !save[key];
        persist();
        fx("select");
      }, save[key]);
    }
    toggle("autoFire", "AUTO", 222, 170, 138);
    toggle("showFPS", "FPS", 363, 170, 122);
    toggle("lite", "LITE", 222, 207, 138);
    button("SCREEN", 363, 207, 122, fullscreen);
    label("AUTO FIRE    LITE REDUCES EFFECTS", 288, 233, 1, "#9beaff");
    button("CONTROLS", 222, 269, 138, () => (state = "help"));
    button("BACK", 363, 269, 122, () => (state = back));
  } else if (state === "help") {
    [
      "A D OR ARROWS   MOVE",
      touchUI ? "HOLD MOVE TO RUN" : "SHIFT   RUN",
      "SPACE W OR UP   JUMP",
      touchUI ? "TAP JUMP FOR FULL HEIGHT" : "TAP TO HOP   HOLD FOR HEIGHT",
      "TAP FIRE OR CLICK TO ATTACK",
      "E   OPEN TREASURE",
      "F   FULLSCREEN     M   MUTE",
      "P   PAUSE     R   RESTART",
      "KITS HEAL   STARS PROTECT",
    ].forEach((s, i) => label(s, 288, 85 + i * 17));
    choice("BACK", 263, () => (state = "settings"), true);
  }
}
// The side rooms share the main physics and keep the outer stage frozen.
let outside = null;
const vaults = [
  {
    name: "Root Cellar",
    land: [
      [0, 15, 32],
      [7, 12, 5, 1],
      [14, 9, 5, 1],
      [21, 6, 5, 1],
    ],
    lifts: [],
    chest: [24, 6],
    spring: [8, 15],
  },
  {
    name: "Fire Vault",
    land: [
      [0, 15, 32],
      [9, 11, 4, 1],
      [23, 8, 5, 1],
    ],
    lifts: [[14, 13, 5, -5]],
    chest: [26, 8],
    spring: [5, 15],
  },
  {
    name: "Belfry",
    land: [
      [0, 15, 32],
      [24, 10, 4, 1],
      [10, 5, 5, 1],
    ],
    lifts: [[15, 11, 5, -5]],
    chest: [12, 5],
    spring: [27, 15],
  },
];
function useDoor() {
  if (outside && Math.abs(p.x - 54) < 30 && p.y > 240) return leaveVault();
  if (!nearby()) return;
  if (outside) return openChest();
  resetWeapon();
  outside = { p, m, blocks, mobs, boss, loot, shots, time, cam };
  m = {
    ...vaults[theme],
    end: 32,
    bridges: [],
    mills: [],
    spikes: [],
    mobs: [],
    gems: [],
    trails: [],
    buffs: [],
  };
  buildStage();
  time = cam = buffer = 0;
  boss = null;
  shots = [];
  particles = [];
  p = { ...p, x: 54, y: 270, u: 0, v: 0, ground: null, grace: 0.1 };
  fx("bell");
}
function leaveVault() {
  resetWeapon();
  ({ p, m, blocks, mobs, boss, loot, shots, time, cam } = outside);
  outside = null;
  particles = [];
  p.safe = 0.65;
  p.u = 0;
  buffer = 0;
}
function door(x, y) {
  panel(x - 15, y - 41, 30, 41, "#8a7180", 7);
  panel(x - 12, y - 38, 24, 38, ink, 6);
  for (let i = -2; i <= 2; i++) rect(x + i * 4 - 1, y - 31, 3, 31, chest ? "#463856" : "#854341");
  rect(x - 11, y - 12, 22, 3, "#402c45");
  rect(x + 6, y - 17, 3, 3, gold);
}
function vaultArt() {
  rect(0, 0, W, H, "#171a32");
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 15; j++)
      rect(i * 19 - (j % 2) * 9, j * 13, 18, 12, noise(i + j * 35) > 0.45 ? "#212441" : "#252947");
  for (let i = 0; i < 5; i++) {
    let x = 44 + i * 122;
    panel(x - 23, 68, 46, 210, "#10152b", 11);
    for (let j = -1; j <= 1; j++)
      rect(x + j * 13 - 5, 79, 10, 109, ["#17635e", "#823244", "#4e478c"][theme]);
    star(x, 107, gold, 2);
    for (let j = 0; j < 4; j++) disc(x, 209, 40 - j * 9, "#ffa92213");
    rect(x - 2, 209, 5, 24, "#8b5651");
    disc(x, 207, 6, "#ff7736");
    disc(x, 205 + R(Math.sin(time * 10) * 2), 4, gold);
  }
}
