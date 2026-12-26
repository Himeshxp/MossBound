function hasTreasureRoom() {
  return !stats.vaultStages || stats.vaultStages.includes(stats.slot);
}
function nearby() {
  if (!hasTreasureRoom()) return false;
  const [x, y] = m.chest;
  return !chest && Math.abs(p.x - x * T) < 29 && Math.abs(p.y - y * T) < 24;
}
function openChest() {
  if (!nearby()) return;
  chest = true;
  trackQuest({type:"chest"});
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
  {key:"warden", name:"WARDEN", height:92, hp:300, metal:"#754163", edge:"#b57582", light:"#ff633b"},
  {key:"frostJaw", name:"FROST JAW", height:68, hp:500, metal:"#276aa6", edge:"#7beaff", light:"#6effff"},
  {key:"voidMoth", name:"VOID MOTH", height:84, hp:700, metal:"#6035aa", edge:"#e183ff", light:"#ff65cf"},
  {key:"ashKing", name:"ASH KING", height:124, hp:900, metal:"#9e3027", edge:"#ff8e39", light:"#ffdd58"},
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
const arenaWidth=26;
const arenaStart=index=>index===2?159:163;
const arenaCamera=b=>(b.left+b.right-W)/2;
function makeBoss() {
  const slot = stats.slot ?? level;
  const round = stats.endless ? stats.depth/3-1 : slot===2 ? 0 : slot===5 ? 1 : slot===8 ? 2 : 3;
  const mixed = stats.seed != null && (stats.endless || mode >= 2);
  const type = mixed ? shuffled([0,1,2,3],runRandom(stats.seed,30000 + Math.floor(round/4)))[round%4] : round%4;
  const form = guardians[type], baseHP = guardians[round%4].hp;
  const maxHP = stats.endless ? (round < 4 ? baseHP : guardians[3].hp + 76*Math.min(round-3,6))
    : Math.max(guardians[0].hp, baseHP + (mode-1)*20);
  return { ...form, type, round, left:arenaStart(level)*T, right:(arenaStart(level)+arenaWidth)*T, stomps:0, cycle:0, open:false, x: (arenaStart(level)+arenaWidth/2)*T, y: 13 * T, hp: maxHP, maxHP, clock: 0, safe: 0, active: false };
}
function stomp(held) {
  p.v = held ? (save.hero === 7 ? -428 : -380) : -255;
  p.grace = 0;
  p.ground = null;
  p.air = canAirJump();
  fx("stomp");
}
function shoot(x, y, v, kind, source = null) {
  if (effects.cloak) return;
  shots.push({ x, y, v, kind, source, age:0, life:kind?3.4:2.6 });
  burst(x, y, "#ffa445", 4);
}
// Each guardian alternates its standard leap with a distinct landing attack.
const attackHints=["TWIN WAVES","ICE FALL","VOID WAVE","ASH BOUNCE"];
function landingAttack(b) {
  const speed=122+mode*10+Math.min(24,b.round*5);
  if (b.pattern==="leap") {
    for(const dir of [-1,1]) shoot(b.x,226,dir*speed,"wave");
  } else if (b.type===1) {
    for(const x of b.ice) shoot(x,88,0,"ice");
  } else {
    for(const dir of [-1,1]) {
      if(b.type===0) {
        shoot(b.x,226,dir*speed,"wave");
        shoot(b.x,226,dir*speed*0.6,"wave");
      } else if(b.type===2) shoot(b.x,199,dir*speed,"void");
      else shoot(b.x,226,dir*speed,"ash");
    }
  }
}
function evadeStomp(b) {
  b.stomps=0;
  const dir=b.x<(b.left+b.right)/2?1:-1;
  const dest=b.x+dir*(b.phase===3?136:112);
  b.dodge={from:b.x,to:dest,y:b.y,age:0};
  b.safe=0.36;
  burst(b.x,b.y-12,b.light,10);
}
function inArena() {
  return !!(boss?.active || boss?.victory>0);
}
function enterCourt() {
  if (!boss?.hp || boss.active || p.x<boss.left) return;
  boss.active=true;
  shots=[];
  raid=null;
  hitLabels=[];
}
function warden(d, last, held) {
  enterCourt();
  const b = boss;
  if (!b?.hp || !b.active) return;
  p.x = clamp(p.x,b.left,b.right);
  b.safe -= d;
  if (b.dodge) {
    const move=b.dodge;
    move.age+=d;
    const f=Math.min(1,move.age/0.36);
    b.x=move.from+(move.to-move.from)*f*f*(3-2*f);
    b.y=move.y+(234-move.y)*f-60*f*(1-f);
    if (f===1) {
      b.dodge=null;
      b.to=b.x;
      // Resume an exposed window, or wind up a fresh attack from the new position.
      if(!b.open) { b.pattern=null; b.clock=0; }
    }
    return;
  }
  // Finish a leap already in progress, then wait for a visible target.
  if (effects.cloak && (!b.pattern || b.clock<b.wind)) {
    b.clock=0;
    b.pattern=null;
    return guardianContact(b,last);
  }
  b.clock += d;
  const phase = b.hp <= b.maxHP/3 ? 3 : b.hp <= b.maxHP*2/3 ? 2 : 1;
  if (!b.pattern) {
    const alt = b.cycle % 2;
    b.pattern = alt ? "sweep" : "leap";
    if (b.type === 2 && alt) b.pattern = "dive";
    const pressure = Math.min(b.round, 7)*0.025;
    b.wind = 1.15 - mode*0.09 - (phase-1)*0.06 - pressure;
    b.rest = b.wind + 0.7*((b.pattern==="sweep" ? 0.94 : b.pattern==="dive" ? 1.32 : 1.06) - mode*0.045);
    b.from = b.x;
    b.to = clamp(p.x,b.left+56,b.right-56);
    b.phase = phase;
    b.ice=[];
    if(b.type===1 && alt) {
      const target=clamp(p.x,b.left+86,b.right-86);
      b.ice=[target-78,target,target+78];
    }
  }
  const age = b.clock, sweep = b.pattern==="sweep";
  if (age < b.wind*0.55) b.to = clamp(p.x,b.left+56,b.right-56);
  const f = clamp((age-b.wind)/(b.rest-b.wind),0,1);
  if (age < b.rest) {
    b.x = b.from+(b.to-b.from)*f*f*(3-2*f);
    // A sweep leaves room to run underneath. Dives hang before impact.
    const arc = b.pattern==="dive" ? Math.pow(f,1.65) : f;
    b.y = 234 - Math.min(sweep ? 74 : 121,208-b.height)*4*arc*(1-arc);
  } else {
    if (!b.open) {
      b.open = true;
      b.x = b.to;
      b.y = 234;
      b.echo = false;
      burst(b.x,230,gold,24);
      landingAttack(b);
    }
    if ((b.phase===3 || (b.type===3 && b.phase>=2)) && !b.echo && age>b.rest+0.95) {
      b.echo = true;
      for (const dir of [-1,1]) shoot(b.x,226,dir*143,"wave");
    }
    if (age > b.rest + 2.45-mode*0.18) {
      b.clock = 0;
      b.cycle++;
      b.pattern = null;
      b.echo = b.open = false;
      b.safe = 0.38;
    }
  }
  guardianContact(b,last);
}
function guardianContact(b,last) {
  // The exposed core is a separate spring target. The sentinel never resizes.
  const top = b.y - (b.open ? 40 : b.height);
  if (b.safe>0 || Math.abs(p.x-b.x)>36 || p.y<top || p.y>=b.y+19) return;
  if (p.v>=0 && last<=top+9) {
    p.y=top;
    stomp(true);
    b.safe=0.29;
    damageEnemy(b,b.open ? 20 : 10,true);
    if (b.hp && ++b.stomps >= (b.hp<=b.maxHP/3?1:2)) evadeStomp(b);
  } else if (!effects.cloak && !b.open) hurt(false,false,0,true,b);
}
function combat(d, last, held) {
  enterCourt();
  if (!inArena()) fightMobs(d, last, held);
  if (state !== "play") return;
  warden(effects.freeze ? d*(1-limits.bossSlow/100) : d, last, held);
  if (effects.cloak) { shots=[]; return; }
  if (effects.freeze) return;
  for (const o of shots) {
    o.x += o.v * d;
    o.age+=d;
    if(o.kind==="ice") o.y+=265*d;
    if(o.kind==="void") o.y=199-30*Math.sin(o.age*5);
    if(o.kind==="ash") o.y=226-61*Math.abs(Math.sin(o.age*4));
    o.life -= d;
    if (blocks.some((b) => !b.thin && o.x > b.x && o.x < b.x + b.w && o.y > b.y && o.y < b.y + b.h))
      o.life = 0;
    if (o.life > 0 && Math.abs(p.x - o.x) < 10 && Math.abs(p.y - 11 - o.y) < 14) {
      o.life = 0;
      hurt(false,false,0,!!o.kind,o.source);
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
  if (!outside) {
    if (hasTreasureRoom()) door(cx * T, cy * T);
  } else
    sprite(
      [".kkkkkkk.", "kggrrrggk", "kaaaaaaak", "ggggkgggg", "kaagwgaak", "krrgggrrk", "kkkkkkkkk"],
      cx * T - 9,
      cy * T - 14,
      { k: ink, g: chest ? "#996055" : gold, r: "#873745", a: "#bc5532", w: cream },
      2,
    );
  if (outside) door(3 * T, 15 * T);
  if (hasTreasureRoom() && !chest) star(cx * T, cy * T - 23 + Math.sin(t * 4) * 2, gold);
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
// Mirrored pixel art anchored at the soles. Wings, horns and weapons are decorative.
function drawGuardianBody(b,pal) {
  const beat=save.reduceMotion?0:time;
  const bob=R(2*Math.sin(beat*4));
  const pair=draw=>{
    for(const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      draw();
      ctx.restore();
    }
  };
  if(b.type===0) {
    // Gatekeeper: crenellated helm, barred visor and two riveted tower shields.
    pair(()=>{
      sprite(["gggggggk","plppppsk","ssgggssk","kkpppskk","..kllpk.","..kpppk.","..kgpgkk","..kllppsk","..kkkkkkk"],0,-36,pal,4);
      sprite(["gg..gg..g","lgkkggkkg","llpppppsk","ggggggggk","pppsssssk","kkkkkkkkk","rrrkrrrkk","rrrkrkkpk","kkkkkppsk","gkpkpkpsk","gkpkpkpsk","gkpkpkpsk","gggggggsk","sspppssk.","llgggsk.."],0,-92+bob,pal,4);
      sprite(["...kkkkk...","..kglllggk.","kkgppppppgk","glllllllppk","gppppppppsk","kgssssssgk.","kggggggggk.","kgpplpppgk.","kgplglppgk.","kgllrllpgk.","kgplglppgk.","kgpplppsgk.",".kgpsssgk..","..kggggk...","...kkkk...."],23,-66-bob,pal,4);
    });
    sprite(["kkkkkkkkkkk","kgllgggllgk","kppppgppppk","kkkkkkkkkkk","krrrkkkrrrk","kkwwkkkwwkk","kskkkgkkksk",".kgkgkgkgk.",".kgkgkgkgk.","..kkkkkkk.."],-22,-86+bob,pal,4);
    sprite([".gg.","gwwg","grrg",".gg."],-8,-44+bob,pal,4);
  } else if(b.type===1) {
    // Frost Jaw crouches on broad paws under a ridge of broken ice.
    pair(()=>{
      sprite(["......w....w..",".....wl...wl..","...wwll..wlp.w","..wwllpkwllpwl","kwllppplllpplp","llpppppppppspk","ppppplpppsssk.","ppplllppsssk..","ssplpppssskk..","kkplppsssk....","..kllppppsk...","..kwwlwlwwk...","..kwlkklkwk..."],7,-52,pal,4);
      sprite(["..kw.....w","..kwl...wl","wkwllwkwlk","lwllplllpk","llpppppskk","ppppllllpk","ppkwwwrkk.","ppskrrkpk.","kkkpppllk.","sskkllpk..","kllwwwwk..","kwwkwwk...","kkk.kwk...","....kw...."],0,-68+bob,pal,4);
      sprite(["kkwkkwk","kwwwwwk","lppppsk","ppsssk.","kkkkk.."],0,-21-bob,pal,4);
    });
    sprite([".kkkkk.","kssppsk",".kkkkk.","..kkk.."],-14,-40+bob,pal,4);
    pair(()=>sprite([".kkkkkkk","kwwwwwkk","kkkwwwk.","...kwlk.","...kwk..","...kwk..","....k..."],0,-30+bob,pal,4));
  } else if(b.type===2) {
    // A single floating eye with hinged wings and trailing silk.
    pair(()=>{
      for(let j=0;j<9;j++) rect(6+j*2+R(4*Math.sin(beat*6+j/2)),-43+j*4,5,5,j%2?pal.p:pal.l);
      ctx.save();
      ctx.translate(12,-46+bob);
      ctx.scale(0.77+0.23*Math.cos(beat*6),1);
      sprite(["............llkk",".........lllpprk","......lllppprrk.","....llpppprrwpk.","..klppprrppppk..",".klpprrwwrppsk..","klppprwkkrpssk..","kpppprrwrppsk...","ksspplrrpskk....",".kkllpssk.......",".klppplllkk.....","..kpprrrppsk....","..kprwwrrpsk....","...kprrrpssk....","....klppsk......",".....klsk.......","......lk........","......l........."],0,-39,pal,4);
      ctx.restore();
      sprite(["......l.",".....l..","....l...","...l....","..l....."],0,-85+bob,pal,4);
    });
    disc(0,-50+bob,26,pal.k);
    disc(0,-50+bob,22,pal.p);
    disc(0,-50+bob,18,pal.l);
    disc(0,-50+bob,14,pal.r);
    rect(-4,-62+bob,8,24,pal.k);
    rect(-7,-59+bob,6,6,cream);
  } else {
    // A tall, hollow king with a torn mantle and a burning sceptre.
    pair(()=>{
      for(let j=0;j<18;j++) {
        const w=20+Math.floor(j/3)*4;
        rect(0,-72+j*4,w,4,pal.k);
        rect(4,-72+j*4,w-8,4,pal.p);
        rect(w-10,-72+j*4,4,4,j%5===0?pal.g:pal.l);
        rect(w-20,-72+j*4,5,4,pal.s);
      }
      for(let i=0;i<5;i++) {
        const h=14+R(8*Math.sin(beat*6+i*3));
        rect(9+i*6,-76-h,6,h,"#ee4820");
        rect(10+i*6,-73-h,3,h,"#ffce46");
      }
      sprite(["g.....g.","gg...gg.","gg..ggg.","ggggggg.","grgggrg.","kkkkkkk.","lwwwwlk.","wwkkkwk.","lwkrrkk.","llwwlk..","kkwkwk..","wkwwk...","kkkk....","ggggggkk","pllllppsk","skkgkksssk","...kppsk..","....kppsk."],0,-124+bob,pal,4);
    });
    rect(45,-89,7,87,pal.k);
    rect(47,-89,3,85,pal.g);
    sprite(["....w...","...wr.l.","..wrrrl.","l.lrrrlg","g.llrl.g","gg.kk.gg",".gggggg.","...gg..."],32,-110-bob,pal,4);
    sprite([".kkkk.","kllppk","kgppgk",".kkkk."],36,-61,pal,4);
  }
}

function drawWarden(b) {
  if (b.active) {
    for (const gate of [b.left-9,b.right+9]) {
      rect(gate-3,65,6,169,"#e1538266");
      for (let i=0;i<9;i++) star(gate,71+(i*18+time*31)%155,"#ff9283",0.72);
    }
    if (b.dodge) {
      for(let i=1;i<=3;i++) disc(R(b.x+(b.dodge.from-b.x)*i/5),b.y-26,6-i,b.light);
    } else if (b.open && !b.victory) {
      panel(R(cam)+223,37,130,15,ink);
      label("STOMP THE PLUS",R(cam)+288,41,1,gold);
    }
    if (!effects.cloak && b.open && (b.phase===3 || (b.type===3 && b.phase>=2)) && !b.echo && b.clock>b.rest+0.42) {
      for (const side of [-1,1]) disc(R(b.x)+side*38,226,5,gold);
    }
    if (!effects.cloak && !b.dodge && b.pattern && !b.open && !b.victory) {
      for(const x of b.ice) {
        for(let y=99;y<230;y+=10) rect(x-1,y,2,4,"#a6ffffaf");
        for(let j=0;j<6;j++) rect(x-5+j,86+j*2,11-j*2,2,b.light);
        rect(x-8,230,16,3,b.light);
      }
    }
    if (!effects.cloak && !b.dodge && b.pattern && b.clock<b.wind) {
      for (let i=-3;i<=3;i++) rect(b.to+i*10-3,228,7,4,"#ff674d");
      panel(R(cam)+248,37,80,15,ink);
      label(b.pattern==="leap"?"MOVE":attackHints[b.type],R(cam)+288,41,1,gold);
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
  drawGuardianBody(b,pal);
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
    const color=o.kind && boss ? boss.light : "#ec354e";
    if (o.kind==="ice") {
      sprite([".kkkkk.","kwwlllk","kwwlllk",".kwllk.",".kwllk.","..klk..","..klk..","...k..."],
        R(o.x)-7,R(o.y)-8,{k:ink,w:cream,l:color},2);
    } else {
      disc(R(o.x),o.y,6,color);
      disc(R(o.x),o.y,3,o.kind==="void"?ink:gold);
      if(o.kind==="ash") star(o.x,o.y,cream,1);
    }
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
      cam = arenaCamera(boss);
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
  menuFrame(136,13,304,294,"grove");
  rect(168, 57, 240, 1, "#40526a");
  label("PAUSED",288,32,2,gold);
  const choice = (name, y, run, bright = false) => button(name, 288, y, 214, run, bright);
  if (state === "pause") {
    if (activity || save.tips) captionBox(288,270,288,23);
    choice("RESUME", 82, () => (state = "play"), true);
    choice("RESTART", 123, restartCurrent);
    choice("SETTINGS", 164, () => {
      back = "pause";
      state = "settings";
    });
    const canExit = activity || mode < 2;
    if (canExit) choice(activity ? "QUIT" : "SAVE & MENU",205,()=>{
      if (activity) return leaveActivity();
      saveRun();
      state="menu";
    });
    choice("END RUN",canExit ? 246 : 205,endPausedRun);
    if (activity) label(isPractice() ? "END RUN SHOWS YOUR RESULTS" : "LEAVING LOSES YOUR UNBANKED BONUS",288,278);
    else if (save.tips) label(touchUI ? "USE OPENS CHESTS    TAP RESUME" :
      inputType === "pad" ? "Y  OPEN CHEST    START  RESUME" :
      controlHint("use")+"  OPEN CHEST    "+controlHint("fullscreen")+"  FULLSCREEN",288,278);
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
    mobs: [[22, 6, 1]],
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
    mobs: [[24, 8, 1]],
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
    mobs: [[14, 5, 1]],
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
    gems: [],
    trails: [],
    buffs: [],
  };
  buildStage();
  const guard=mobs[0];
  guard.hp=outside.m.vaultHP ?? guard.maxHP;
  guard.dead=guard.hp===0;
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
  outside.m.vaultHP=mobs[0].hp;
  outside.p.hp=p.hp;
  outside.p.shield=p.shield;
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
