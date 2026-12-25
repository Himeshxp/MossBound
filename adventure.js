function nearby() {
  const [x, y] = m.chest;
  return !chest && Math.abs(p.x - x * T) < 29 && Math.abs(p.y - y * T) < 24;
}
function openChest() {
  if (!nearby()) return;
  chest = true;
  leaveVault();
  const reward = earn(m.treasure ?? 55);
  notifyPlayer("TREASURE   " + reward + " COINS");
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
const guardians = [
  {key:"warden", name:"WARDEN", hp:380, metal:"#754163", edge:"#b57582", light:"#ff633b"},
  {key:"frostJaw", name:"FROST JAW", hp:600, metal:"#276aa6", edge:"#7beaff", light:"#6effff"},
  {key:"voidMoth", name:"VOID MOTH", hp:800, metal:"#6035aa", edge:"#e183ff", light:"#ff65cf"},
  {key:"ashKing", name:"ASH KING", hp:960, metal:"#9e3027", edge:"#ff8e39", light:"#ffdd58"},
];
function guardianHistory(profile) {
  const old = profile.guardianHistory;
  const keys = Array.isArray(old?.defeated) ? old.defeated : [];
  return {
    defeated: guardians.map(g => g.key).filter(key => keys.includes(key)),
    // Older profiles can practice Warden without receiving credit for a kill.
    legacyPractice: old == null ? Object.keys(profile).length > 0 : old.legacyPractice === true,
  };
}
function canPracticeGuardian(type) {
  const key = guardians[type]?.key;
  const history = save.guardianHistory;
  return history.defeated.includes(key) || (history.legacyPractice && key === "warden");
}
function makeBoss() {
  const slot = stats.slot ?? level;
  const round = stats.endless ? stats.depth/3-1 : slot===2 ? 0 : slot===5 ? 1 : slot===8 ? 2 : 3;
  const mixed = stats.seed != null && (stats.endless || mode >= 2);
  const type = mixed ? shuffled([0,1,2,3],runRandom(stats.seed,30000 + Math.floor(round/4)))[round%4] : round%4;
  const form = guardians[type], baseHP = guardians[round%4].hp;
  const maxHP = stats.endless ? (round < 4 ? baseHP : 960 + 80*Math.min(round-3,6))
    : Math.max(380, baseHP + (mode-1)*20);
  return { ...form, type, round, left:(level===2?159:163)*T, right:180*T, cycle:0, height:92, open:false, x: 172 * T, y: 13 * T, hp: maxHP, maxHP, clock: 0, safe: 0, active: false };
}
function stomp(held) {
  p.v = held ? (save.hero === 7 ? -428 : -380) : -255;
  p.grace = 0;
  p.ground = null;
  p.air = canAirJump();
  fx("stomp");
}
function shoot(x, y, v) {
  shots.push({ x, y, v, life: 2.6 });
  burst(x, y, "#ffa445", 4);
}
function warden(d, last, held) {
  const b = boss;
  if (!b?.hp || (!b.active && p.x < b.left)) return;
  if (!b.active) {
    b.active = true;
    raid = null;
    // The opening hint is drawn separately so checkpoint messages cannot replace it.
  }
  p.x = clamp(p.x,b.left,b.right);
  b.safe -= d;
  b.clock += d;
  const phase = b.hp <= b.maxHP/3 ? 3 : b.hp <= b.maxHP*2/3 ? 2 : 1;
  if (!b.pattern) {
    const alt = b.cycle % 2;
    b.pattern = alt && (phase > 1 || b.type !== 0) ? "sweep" : "leap";
    if (b.type === 2 && alt) b.pattern = "dive";
    const pressure = Math.min(b.round, 7)*0.025;
    b.wind = 1.15 - mode*0.09 - (phase-1)*0.06 - pressure;
    b.rest = b.wind + 0.7*((b.pattern==="sweep" ? 0.94 : b.pattern==="dive" ? 1.32 : 1.06) - mode*0.045);
    b.from = b.x;
    b.to = clamp(effects.cloak ? b.x : p.x,b.left+56,b.right-56);
    b.phase = phase;
  }
  const age = b.clock, sweep = b.pattern==="sweep";
  if (age < b.wind*0.55) b.to = clamp(effects.cloak ? b.x : p.x,b.left+56,b.right-56);
  const f = clamp((age-b.wind)/(b.rest-b.wind),0,1);
  if (age < b.rest) {
    b.x = b.from+(b.to-b.from)*f*f*(3-2*f);
    // A sweep leaves room to run underneath. Dives hang before impact.
    const arc = b.pattern==="dive" ? Math.pow(f,1.65) : f;
    b.y = 234 - (sweep ? 74 : 121)*4*arc*(1-arc);
  } else {
    if (!b.open) {
      b.open = true;
      b.x = b.to;
      b.y = 234;
      b.echo = false;
      burst(b.x,230,gold,24);
      if (!sweep || b.type === 3)
        for (const dir of [-1,1]) shoot(b.x,226,dir*(113+mode*11+Math.min(24,b.round*5)));
      if (b.type === 1 && sweep)
        for (const dir of [-1,1]) shoot(b.x,181,dir*134);
      if (b.type === 2 && b.pattern==="dive") {
        burst(b.x,201,b.light,22);
        for (const dir of [-1,1]) shoot(b.x,161,dir*95);
      }
    }
    if ((b.phase===3 || (b.type===3 && b.phase>=2)) && !b.echo && age>b.rest+0.95) {
      b.echo = true;
      for (const dir of [-1,1]) shoot(b.x,226,dir*143);
    }
    if (age > b.rest + 2.45-mode*0.18) {
      b.clock = 0;
      b.cycle++;
      b.pattern = null;
      b.echo = b.open = false;
      b.safe = 0.38;
    }
  }
  // The exposed core is a separate spring target. The sentinel never resizes.
  const top = b.y - (b.open ? 40 : b.height);
  if (b.safe>0 || Math.abs(p.x-b.x)>36 || p.y<top || p.y>=b.y+19) return;
  if (p.v>=0 && last<=top+9) {
    p.y=top;
    stomp(true);
    b.safe=0.29;
    damageEnemy(b,b.open ? 20 : 10,true);
  } else if (!b.open) hurt(false,false,5);
}
function combat(d, last, held) {
  fightMobs(d, last, held);
  if (state !== "play") return;
  warden(effects.freeze ? d*(1-limits.bossSlow/100) : d, last, held);
  if (effects.freeze) return;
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
function drawWarden(b) {
  if (b.active) {
    for (const gate of [b.left-9,b.right+9]) {
      rect(gate-3,65,6,169,"#e1538266");
      for (let i=0;i<9;i++) star(gate,71+(i*18+time*31)%155,"#ff9283",0.72);
    }
    if (b.open && !b.victory) {
      panel(R(cam)+223,68,130,15,ink);
      label("STOMP THE PLUS",R(cam)+288,72,1,gold);
    }
    if (b.open && (b.phase===3 || (b.type===3 && b.phase>=2)) && !b.echo && b.clock>b.rest+0.42) {
      for (const side of [-1,1]) disc(R(b.x)+side*38,226,5,gold);
    }
    if (b.clock<b.wind) {
      for (let i=-3;i<=3;i++) rect(b.to+i*10-3,228,7,4,"#ff674d");
      panel(R(cam)+248,68,80,15,ink);
      label(b.pattern==="sweep"?"RUN UNDER":b.pattern==="dive"?"DIVE":"MOVE",R(cam)+288,72,1,gold);
    }
  }
  const fall = b.victory ? 1-b.victory/1.85 : 0;
  if (fall>0.58) return;
  const hot = b.open || b.victory;
  const pal = {k:"#1c102c",s:"#443052",p:b.metal,l:b.edge,g:hot?cream:gold,
    r:b.safe>0?cream:b.phase===3?"#ff3030":b.light,w:cream};
  ctx.save();
  ctx.translate(R(b.x),R(b.y));
  if (fall) {
    ctx.globalAlpha = Math.max(0,1-fall*1.9);
    ctx.translate(0,fall*36);
  }
  const flap = R(5*Math.sin(time*5));
  for (const side of [-1,1]) {
    ctx.save();
    ctx.scale(side,1);
    if (b.type===1) {
      sprite(["........w.",".......wl.","......wll.","..w..wllp.",".wl.wllpk.","wllwllpk..","llpllpkk..","ppplpk....","kkppk....."],19,-97,pal,4);
    } else if (b.type===2) {
      ctx.translate(25,-58);
      ctx.rotate(0.12*Math.sin(time*5));
      sprite([".........lllkk","......lllpppk.","....llpprrppk.","..llppprwwrpk.","klppppprrrpk..","kppppplllpk...","kkpplllkkk....",".kllppppkk....","..kppprrppk...","...kppwwrpk...","....kppppk....",".....kkpk.....",".......k......"],0,-42+flap,pal,4);
    } else if (b.type===3) {
      for (let i=0;i<5;i++) {
        const h = 19+R(9*Math.sin(time*7+i*3));
        rect(14+i*7,-72-h,6,h,"#d94024");
        rect(15+i*7,-66-h,3,h,"#ffce46");
      }
    }
    ctx.restore();
  }
  for (const side of [-1,1]) {
    ctx.save();
    ctx.scale(side,1);
    sprite(["..kkkkkk..",".kpppppsk.","kllpppssk.","kspgppssk.","ksssssssk.","..ksssk...","..kpppk...","..kkkkkk..","..kgggggk.","..kkkkkkk."],0,-50,pal,5);
    sprite([".........kg","........kgk","..kkkkkkggk",".kllppppgsk","kpppppppssk","ksssrrsssk.",".kkksskkk..","..kppppsk..","..kgggggk..","..ksssssk..","...kkkkk..."],7,-65+R(Math.sin(time*4)*3),pal,4);
    ctx.restore();
  }
  if (b.type===1) {
    sprite(["......w......","..w..wlw..w..","..llwlllwll..",".kllplllpllk.","klppplllppplk","kpppplllppppk",".krrkpppkrrk.","..kkkplpkkk..",".kwkkkkkkkwk.",".kwwkkkkkwwk.","..w.wkkkw.w..","....w...w...."],-26,-92,pal,4);
  } else if (b.type===2) {
    sprite([".l.........l.","..l.......l..","...lkkkkkl...","..kkpppppkk..",".kplllllllpk.","kplkkkkkkklpk","kpkrrwwwrrkpk","kpkrrwkwrrkpk","kpkrrwwwrrkpk",".kplkkkkklpk.","..kkpppppkk..","....kkpkk....","......k......"],-26,-92,pal,4);
  } else sprite(["..g....g....g..","..gg..ggg..gg..","k.ggggggggggg.k","kkgrgggrgggrgkk","kpkgggggggggkpk","kppkkkkkkkkkppk",".ksllpppppllsk.",".kkssssssssskk.","..kkrkkkkkrkk..","..kswrrkrrwsk..","..kkskkgkkskk..","...kwkkkkkwk...","...kwrwwwrwk...","....kssrssk....",".....ksssk.....","......kgk......",".....kgrgk.....","......kgk......"],-30,-92,pal,4);
  ctx.restore();
  if (b.open && !b.victory) {
    const x=R(b.x), y=R(b.y)-26;
    disc(x,y,19,"#ffdb5433");
    disc(x,y,15,ink);
    disc(x,y,13,gold);
    disc(x,y,10,"#b93922");
    rect(x-7,y-2,14,4,cream);
    rect(x-2,y-7,4,14,cream);
    sprite(["...w...","...w...","w..w..w",".w.w.w.","..www..","...w..."],x-7,y-31+R(Math.sin(time*7)*2),{w:gold},2);
  }
}
function victoryBanner() {
  const age = 1.85-boss.victory;
  const lite = save.quality === 0 || save.reduceMotion;
  if (!lite && age<0.35) rect(0,0,W,H,"rgba(255,204,104,"+(0.28*(1-age/0.35))+")");
  if (age<0.24) return;
  const y = lite ? 87 : 87-R(16*Math.max(0,1-(age-0.24)*5)**2);
  panel(149,y,278,62,ink);
  rect(155,y+2,266,2,gold);
  label(boss.name+" DEFEATED",288,y+12,2,gold);
  if (age>0.62) label(isPractice()?"TIME   "+timeLabel(stats.seconds):activity?"100 COINS":coinRates[runMode()]+" COINS   GATE OPEN",288,y+40,1,cream);
  if (!lite) for (let i=0;i<32;i++)
    star((i*79)%W,55+(age*97+i*37)%230,i%2?gold:cream,0.7);
}
function threats() {
  if (boss?.hp || boss?.victory>0) drawWarden(boss);
  for (const o of shots) {
    disc(R(o.x), o.y, 9, "#fa594041");
    disc(R(o.x), o.y, 6, boss?.active ? boss.light : "#ec354e");
    disc(R(o.x), o.y, 3, gold);
  }
}
function atmosphere(scroll) {
  const colors = realms[m.biome];
  const detail = save.reduceMotion ? 0 : save.quality;
  for (let i = 0; i < [0,20,56][detail]; i++) {
    const x = (noise(i) * W + W - ((scroll * 0.45 + time * 11) % W)) % W;
    const y = (noise(73 + i) * H + time * [9, -22, 32][theme] + H * 1000) % H;
    rect(x, y, theme === 2 ? 1 : 3, theme === 2 ? 4 : 2, ["#fffca6", "#ffb133", "#d9f6ff"][theme]);
  }
  rect(0, 305, W, 19, colors?.[6] ?? ["#19819b", "#cc4653", "#4752a1"][theme]);
  const width = [W,12,6][detail];
  for (let i = 0; i < W; i += width) {
    const y = detail ? R(303 + Math.sin((i + scroll) * 0.08 + time * 4) * 2) : 303;
    rect(i, y, width, 5, colors?.[5] ?? ["#63e6db", "#ffaf47", "#818de4"][theme]);
    if (detail === 2 && i % 24 === 0) rect(i, y + 8 + Math.sin(i + time) * 4, 11, 1, cream);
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
  captionBox(288,49,86,19);
  label("PAGE " + (mapPage + 1) + "/5", 288, 55);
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
    if (open && save.stageNames[i]) label(save.player, x, 250, 1, gold);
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
    captionBox(x,195,164,54,28);
    const name=open?maps[i].name.toUpperCase():"LOCKED";
    label(name,x,name.length>13?206:202,name.length>13?1:2,i===save.level?gold:cream);
    label(
      open
        ? (save["best" + i] || 0) + "/3   BEST " + (save["high" + i] || 0)
        : "CLEAR " + maps[i - 1].name.toUpperCase(),
      x,
      232,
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
let debugMap = 0, debugMode = 0, debugBoss = 0;
function openDebug() {
  debugMode = back === "pause" ? runMode() : save.mode;
  debugMap = back === "pause" ? level : save.level || 0;
  debugBoss = Math.max(0, bossStages[debugMode].indexOf(debugMap));
  state = "debug";
}
function debugMenu() {
  backdrop("DEBUG");
  wallet();
  const arenas = bossStages[debugMode];
  function row(y, title, value, change) {
    label(title, 119, y - 4, 1, "#9beaff");
    for (const dir of [-1, 1]) pageArrow(282 + dir * 96, y, dir, () => change(dir));
    label(value, 282, y - 4, 1, cream);
  }
  function launch(i, fight) {
    save.mode = debugMode;
    start(i);
    if (fight) {
      p.x = boss.left + 12;
      p.y = 13 * T;
      cam = (m.end + 4) * T - W;
      warden(0, p.y, false);
    }
  }
  row(88, "DIFFICULTY", modes[debugMode], dir => {
    debugMode = (debugMode + dir + modes.length) % modes.length;
    debugBoss = 0;
  });
  row(131, "MAP", (debugMap + 1) + "  " + maps[debugMap].name.toUpperCase(), dir => {
    debugMap = (debugMap + dir + maps.length) % maps.length;
  });
  button("GO", 454, 131, 98, () => launch(debugMap, false), true);
  const arena = arenas[debugBoss];
  row(174, "BOSS", (arena + 1) + "  " + maps[arena].name.toUpperCase(), dir => {
    debugBoss = (debugBoss + dir + arenas.length) % arenas.length;
  });
  button("FIGHT", 454, 174, 98, () => launch(arena, true), true);
  label("SET COINS", 119, 218, 1, "#9beaff");
  [0, 1000, 1000000].forEach((amount, i) => {
    button(["ZERO", "1K", "1M"][i], 212 + i * 100, 222, 94, () => {
      save.wallet = amount;
      persist();
      fx("select");
    }, save.wallet === amount);
  });
  label("GO AND FIGHT REPLACE THE CURRENT RUN", 288, 245, 1, gold);
  button("BACK", 288, 277, 122, () => state = "settings");
}
function overlay() {
  rect(0, 0, W, H, "#091329aa");
  menuFrame(136,24,304,278,"grove");
  rect(168, 69, 240, 1, "#40526a");
  label("PAUSED",288,43,2,gold);
  const choice = (name, y, run, bright = false) => button(name, 288, y, 214, run, bright);
  if (state === "pause") {
    if (activity || save.tips) captionBox(288,265,288,23);
    choice("RESUME", 102, () => (state = "play"), true);
    choice("RESTART", 146, restartCurrent);
    choice("SETTINGS", 190, () => {
      back = "pause";
      state = "settings";
    });
    choice(activity ? "QUIT" : mode < 2 ? "SAVE & MENU" : "END RUN", 234, () => {
      if (activity) return leaveActivity();
      if (mode < 2) {
        saveRun();
        state = "menu";
      } else finish(false);
    });
    if (activity) label("NO REVIVES   QUIT OR RESTART LOSES UNBANKED BONUS",288,273);
    else if (save.tips) label(touchUI ? "USE OPENS CHESTS    TAP RESUME" :
      inputType === "pad" ? "Y  OPEN CHEST    START  RESUME" :
      controlHint("use")+"  OPEN CHEST    "+controlHint("fullscreen")+"  FULLSCREEN",288,273);
  }
}
// The side rooms share the main physics and keep the outer stage frozen.
let outside = null;
const vaults = [
  {
    name: "Root Cellar",
    land: [
      [0, 15, 32],
      [6, 12, 6, 1],
      [12, 9, 7, 1],
      [18, 6, 8, 1],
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
  hitLabels = [];
  p = { ...p, x: 54, y: 270, u: 0, v: 0, ground: null, grace: 0.1 };
  fx("bell");
}
function leaveVault() {
  resetWeapon();
  ({ p, m, blocks, mobs, boss, loot, shots, time, cam } = outside);
  outside = null;
  particles = [];
  hitLabels = [];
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
