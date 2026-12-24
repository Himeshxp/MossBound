const fs = require("node:fs");
const source = [
  "scenery.js",
  "levels.js",
  "touch.js",
  "settings.js",
  "weapons.js",
  "mobs.js",
  "adventure.js",
  "run.js",
  "items.js",
  "game.js",
]
  .map((name) => fs.readFileSync(name, "utf8"))
  .join("\n")
  .split("function create()")[0];
const test = new Function(
  "Phaser",
  "localStorage",
  "fx",
  "assert",
  source + "\n(" + (process.argv.includes("--items") ? testItems : simulate).toString() + ")()",
);
test(
  { Math: { Clamp: (x, a, b) => Math.max(a, Math.min(x, b)) } },
  {},
  () => {},
  require("node:assert/strict"),
);

function simulate() {
  keys = {
    RIGHT: { isDown: true },
    LEFT: { isDown: false },
    A: { isDown: false },
    D: { isDown: false },
    SPACE: { isDown: true },
    SHIFT: { isDown: true },
  };
  const tick = () => {
    step(1 / 120);
    particles = [];
  };
  for (const stage of maps)
    for (let difficulty = 0; difficulty < 4; difficulty++) {
      const spikes = stageSpikes(stage, difficulty);
      for (const [x, y, n] of spikes) {
        assert(
          stage.land.some(([a, b, w]) => b === y && x - a >= 1.5 && a + w - x - n >= 1.5),
          stage.name + " spike clearance",
        );
        assert(!(stage.flag >= x && stage.flag <= x + n), stage.name + " flag clearance");
      }
    }
  save.mode = 0;
  start(0);
  p.x = 16 * T + 4;
  for (let i = 0; i < 8; i++) tick();
  assert(!p.ground && p.grace > 0);
  action("SPACE");
  tick();
  assert(p.v < 0, "coyote jump");
  keys.RIGHT.isDown = false;
  start(0);
  p.y -= 10;
  p.v = 160;
  p.grace = 0;
  action("SPACE");
  for (let i = 0; i < 10; i++) tick();
  assert(p.v < 0, "buffered jump");
  p.safe = 0;
  hurt();
  hurt();
  assert.deepEqual([p.hp, p.shield], [50, 18]);
  for (let i = 0; i < 6; i++) hurt(true);
  assert.equal(state, "dying");
  start(1);
  const lift = blocks.at(-1);
  p.ground = lift;
  p.x = lift.x + 30;
  p.y = lift.y;
  for (let i = 0; i < 500; i++) {
    tick();
    assert.equal(p.ground, lift);
  }
  start(0);
  p.x = 137 * T;
  p.y = 11 * T;
  for (let i = 0; i < 310; i++) tick();
  assert(shots.length || p.shield < 30, "ranged attack");
  for (let i = 0; i < maps.length; i++) {
    for (let seed = 1; seed < 301; seed++) {
      start(i);
      let rng = seed;
      const random = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
      for (let frame = 0; frame < 12000 && state === "play"; frame++) {
        const battle = boss?.active && boss.hp;
        let target = battle ? boss.x : m.end * T + 20;
        if (battle && !boss.open) target = boss.from < 171*T ? 178*T : 164*T;
        keys.RIGHT.isDown = p.x < target - 3;
        keys.LEFT.isDown = p.x > target + 3;
        if (battle ? p.ground && (boss.open || boss.clock>boss.wind) : (p.ground && random() < 0.09) || (p.air && p.v > 20 && random() < 0.035)) buffer = 0.14;
        tick();
      }
      if (["between", "won"].includes(state)) {
        console.log(i, seed, p.hp);
        break;
      }
      if (seed === 300) throw Error("Stage " + i);
    }
  }

  // Traverse the bonus rooms from their doorways using only movement and jumps.
  for (let i = 0; i < 3; i++) {
    save.open = i;
    start(i);
    p.x = m.chest[0] * T;
    p.y = m.chest[1] * T;
    useDoor();
    assert(outside);
    let path = [
      [9, 16, 24],
      [11, 18, 26],
      [27, 18, 12],
    ][i];
    for (let frame = 0; frame < 2000 && !chest; frame++) {
      const target = path[0] * T;
      keys.RIGHT.isDown = p.x < target - 6;
      keys.LEFT.isDown = p.x > target + 6;
      if (p.ground || (p.air && p.v > 0 && p.v < 30)) buffer = 0.14;
      // Ride the Belfry lift into jumping range before heading for the chest.
      if (i === 2 && path.length === 2) {
        if (p.ground?.lift) path.shift();
      } else if (Math.abs(p.x - target) < 14 && path.length > 1) path.shift();
      tick();
      if (nearby()) useDoor();
    }
    assert(chest && !outside, "chest " + i + " at " + p.x + "," + p.y);
  }
  console.log("All secret rooms cleared");
  keys.LEFT.isDown = keys.RIGHT.isDown = false;
  for (let difficulty = 0; difficulty < 4; difficulty++) {
    save.mode = difficulty;
    start(0);
    assert.deepEqual([p.hp, p.shield], [50, 30]);
    p.x = m.flag * T;
    p.y = floorAt(m.flag) * T;
    tick();
    assert.equal(checkpoint, difficulty < 2);
    p.safe = 0;
    const [sx, sy, sw] = m.spikes.find(([x, y]) => x > 108 && y === 14);
    p.x = (sx + sw / 2) * T;
    p.y = 14 * T;
    tick();
    assert.equal(state,"play");
    {
      assert.deepEqual(
        [p.hp, p.shield],
        [Math.min(50, 80 - damageByMode[difficulty]), Math.max(0, 30 - damageByMode[difficulty])],
      );
      if (difficulty === 1) {
        assert.equal(p.x, m.flag * T);
        hurt(true);
        assert.deepEqual([p.hp, p.shield], [40, 0]);
        hurt(true);

        assert.equal(p.x, m.flag * T);
        hurt(true);
        assert.equal(state, "dying");
        assert.equal(save.run, null);
      }
      if (difficulty === 2) assert.equal(p.x, 3 * T);
      if (difficulty === 0) assert(p.v < 0);
    }
    if (difficulty >= 2) assert.equal(save.run, null);
  }
  save.mode = 1;
  start(0);
  p.hp = 22;
  p.shield = 4;
  completeStage();
  assert.equal(save.run.level, 1);
  start(1, true);
  assert.deepEqual([p.hp, p.shield], [22, 14]);
  assert.equal(stats.clears, 1);
  save.wallet = 99;
  checkpoint = true;
  const records = save.scores.length;
  hurt(true);
  hurt(true);
  progress(1.2);
  revive();
  assert.equal(state, "revive");
  save.wallet = 1000;
  revive();
  revive();
  assert.deepEqual([p.x, p.hp, p.shield, save.wallet], [m.flag * T, 50, 30, 900]);
  completeStage();
  start(2, true);
  assert.equal(revivePrice(), 300);
  hurt(true, false, 100);
  progress(1.2);
  revive();
  assert.equal(revivePrice(), 800);
  assert.equal(save.wallet, 600);
  assert.equal(save.scores.length, records);
  start(0);
  assert.equal(revivePrice(), 100);
  save.wallet = 350;
  buy("hero", 3);
  buy("hero", 3);
  buy("skin", 1);
  buy("upgrade", 2);
  assert.equal(itemValue("freeze"), 4.5);
  assert.equal(save.wallet, 0);
  buy("hero", 4);
  assert.equal(save.hero, 3);
  save.wallet = 500;
  train(2);
  train(2);
  train(2);
  train(2);
  assert.equal(save.wallet, 150);
  assert.equal(heroStats(3).speed, 244);
  assert.equal(heroStats(0).speed, 217);
  for (const i of roster) {
    save.hero = i;
    start(0);
    assert.deepEqual([p.hp, p.shield], baseStats[i].slice(0, 2));
    keys.LEFT.isDown = keys.RIGHT.isDown = false;
    action("SPACE");
    const groundY = p.y;
    tick();
    while (p.v < 0) tick();
    assert(Math.abs(groundY - p.y - build.jump) < 1, "jump height for hero " + i);
    assert.equal(p.shield, build.shield);
    const before = save.totalKills;
    recordKill();
    assert.equal(save.totalKills, before + 1);
    p.shield = 2;
    p.hp = 30;
    p.safe = 0;
    hurt();
    assert.deepEqual([p.hp, p.shield], [12, 0]);
    saveRun();
    start(0, true);
    assert.deepEqual([p.hp, p.shield], [12, 0]);
  }
  start(0);
  const guard = mobs.find((e) => e.elite);
  const kills = stats.kills;
  const land = () => {
    p.x = guard.x;
    p.y = guard.y - guard.height + 1;
    p.v = 180;
    fightMobs(0, guard.y - guard.height - 2, true);
  };
  for (let i = 1; i <= 5; i++) {
    guard.stun = 0;
    land();
    assert.equal(guard.hp, 50 - i * 10);
    assert.equal(stats.kills, kills + (i === 5 ? 1 : 0));
  }
  assert(guard.dead);
  assert.equal(mobs[0].hp, 20);
  start(0);
  assert.equal(save.weapon, null);
  attack();
  assert.equal(projectiles.length, 0);
  save.autoFire = false;
  const target = mobs[0];
  mobs = [target];
  target.y = p.y;
  target.x = p.x + 30;
  for (let id = 0; id < weapons.length; id++) {
    const w = weapons[id];
    save.wallet = w.cost;
    equipWeapon(id);
    assert.equal(save.wallet, 0);
    target.hp = 20;
    target.dead = false;
    attack();
    attack();
    advanceWeapon(1);
    assert.equal(target.hp, 20 - w.damage);
  }
  target.hp = 20;
  target.y = p.y - 40;
  attack();
  advanceWeapon(1);
  assert.equal(target.hp, 20, "no vertical auto aim");
  target.y = p.y;
  target.x = p.x - 25;
  blocks = [{ x: p.x - 14, y: p.y - 40, h: 50, w: 4 }];
  p.face = -1;
  attack();
  advanceWeapon(1);
  assert.equal(target.hp, 20, "wall blocks shots");
  blocks = [];
  p.face = 1;
  attack();
  advanceWeapon(1);
  assert.equal(target.hp, 1, "turn toward enemy");
  saveRun();
  start(0, true);
  assert.equal(mobs[0].hp, 1);
  for (const [difficulty, count] of [1, 2, 4, 5].entries()) {
    save.mode = difficulty;
    let encounters = 0;
    for (let i = 0; i < maps.length; i++) {
      start(i);
      if (!boss) continue;
      encounters++;
      assert.equal(m.end, 182);
      for (let x = 163; x <= 182; x++) assert.equal(floorAt(x), 13);
      p.x = 164 * T;
      warden(0.01, p.y, false);
      assert(boss.active);
    }
    assert.equal(encounters, count);
  }
  for (const stage of [2, 12]) {
    start(stage);
    mobs = [];
    p.x = boss.left;
    warden(0,p.y,false);
    p.x = 0;
    warden(0,p.y,false);
    assert.equal(p.x,boss.left);
    p.x = 182*T;
    warden(0,p.y,false);
    assert.equal(p.x,boss.right);
    const count = Math.ceil(boss.maxHP/20);
    damageEnemy(boss,50);
    assert.equal(boss.hp,boss.maxHP);
    boss.clock = boss.rest;
    warden(0,p.y,false);
    for (let hit = 1; hit <= count; hit++) {
      boss.safe = 0;
      p.x = boss.x;
      p.y = boss.y - 35;
      p.v = 200;
      warden(0, boss.y - 38, true);
      assert.equal(boss.hp, Math.max(0,boss.maxHP-20*hit));
    }
    assert.equal(stats.kills, 1);
    assert(boss.victory && !boss.active);
    for(let i=0;i<230;i++) tick();
    assert.equal(boss.victory,0);
  }
  for (let difficulty=0;difficulty<4;difficulty++) {
    save.mode=difficulty;
    start(0);
    const scout=mobs[0];
    p.x=scout.x+12;
    p.y=scout.y-scout.height-20;
    p.v=100;
    scout.age=3;
    moveMob(scout,0.01);
    assert.equal(!!scout.evade,difficulty>0);
    for (const stage of maps.keys()) {
      start(stage);
      for (const e of mobs) {
        assert(e.lo<=e.hi && e.height>0, "bounds "+stage+" "+e.id);
        for(let k=0;k<180;k++) {
          moveMob(e,1/60);
          assert(e.x>=e.lo && e.x<=e.hi);
        }
      }
    }
  }
  // Clear the last arena without a weapon or a hit, using only movement inputs.
  save.mode=3;
  save.hero=0;
  save.weapon=null;
  save.open=12;
  start(12);
  p.x=164*T;
  p.y=234;
  for (let frame=0; frame<15000 && state==="play" && boss.hp; frame++) {
    const target=boss.open ? boss.x : boss.from<171*T ? 179*T : 163*T;
    keys.RIGHT.isDown=p.x<target-3;
    keys.LEFT.isDown=p.x>target+3;
    if (p.ground && (boss.open || boss.clock>boss.wind)) buffer=0.14;
    tick();
  }
  assert.equal(boss.hp,0);
  assert.equal(state,"play");
  save.mode=ENDLESS;
  start(0);
  const seen = new Set();
  for(let n=1;n<=27;n++){
    assert.equal(stageNumber(),n);
    assert.equal(mode,n%3===1 ? 0 : 1);
    assert.equal(!!boss,n%3===0);
    if(boss){
      if(n<=12) assert.equal(boss.maxHP,[190,300,400,480][n/3-1]);
      seen.add(boss.name);
      p.x=boss.left;
      warden(0,p.y,false);
      boss.clock=boss.rest;
      warden(0,p.y,false);
      assert.equal(boss.height,92);
      damageEnemy(boss,boss.maxHP,true);
    }
    completeStage();
    assert.equal(state,"between");
    if(n%2===0) start(save.run.level,true);
    else progress(2);
  }
  assert.equal(seen.size,4);
  finish(false);
  assert.equal(save.scores[0].mode,"ENDLESS");
  assert.equal(save.scores[0].stage,28);
  save.wallet = 200000;
  save.owned = ["hero0", "skin0"];
  save.training = {};
  save.upgrades.fill(0);
  for (const id of roster) {
    buy("hero", id);
    statNames.forEach((_, i) => trainingPrices.forEach(() => train(i)));
  }
  skins.forEach((_, i) => buy("skin", i));
  save.upgrades.forEach((_, i) => gearPrices.forEach(() => buy("upgrade", i)));
  weapons.forEach((_, i) => equipWeapon(i));
  assert.equal(200000 - save.wallet, 34100);
  weapons.forEach((w, i) => {
    for(let j=0;j<4;j++){
      const before = weaponValues(i);
      ratePrices.forEach(() => upgradeRate(i,j));
      const after = weaponValues(i);
      assert(after[j]>before[j]);
      const wallet=save.wallet;
      upgradeRate(i,j);
      assert.equal(save.wallet,wallet);
    }
    assert.equal(fireDelay(i), w.delay / 1.75);
  });
  assert.equal(200000 - save.wallet, 134100);
  save.autoFire = true;
  save.weapon = 2;
  save.mode = 0;
  start(0);
  const foe = mobs[0];
  mobs = [foe];
  foe.hp = 25;
  foe.x = p.x + 60;
  foe.y = p.y - 60;
  advanceWeapon(1);
  assert.equal(projectiles.length, 0);
  foe.y = p.y;
  advanceWeapon(0.2);
  assert.equal(foe.hp, 2);
  advanceWeapon(fireDelay(2) * 2);
  assert.equal(foe.hp, 2);
  advanceWeapon(0.2);
  assert(foe.dead);
  start(6);
  save.run.newRoute = false;
  start(6, true);
  assert(m.legacy && !save.run.newRoute);
  start(6);
  assert(!m.legacy && save.run.newRoute);
  console.log("Mode, health, weapon, stomp, transition and training tests passed");
}

function testItems() {
  const rng=runRandom(12345,71);
  const counts=tiers.map(()=>0);
  for(let i=0;i<100000;i++) counts[items[rollItem(rng,0)][1]]++;
  counts.forEach((n,i)=>assert(Math.abs(n/1000-tiers[i][1])<0.5));
  console.log("Tier counts",counts);
  for(let i=0;i<500;i++) assert(!exclusions[3].includes(rollItem(rng,3)));
  assert.equal(rollItem(rng,0,Object.keys(items)),null);
  keys={RIGHT:{},LEFT:{},SPACE:{isDown:true},SHIFT:{}};
  save.mode=1;
  start(0);
  const initial=loot.map(o=>o.key);
  assert(!activateItem("medkit"));
  p.hp=10;
  activateItem("medkit");
  assert.equal(p.hp,25);
  for (const k of ["armor","speed","shield","extra","double","double","jump","feather","wings"]) activateItem(k);
  tickItems(1);
  activateItem("speed");
  assert.equal(effects.speed,4);
  p.safe=0;
  hurt(false,true);
  assert.deepEqual([effects.shield,effects.jump,effects.double,p.hp],[11,3,30,35]);
  hurt(true);
  assert.deepEqual([effects.shield,p.shield,build.hp],[11,16,60]);
  start(0,true);
  assert.deepEqual(loot.map(o=>o.key),initial);
  assert.deepEqual([effects.shield,effects.double,build.hp,p.hp],[11,30,60,35]);
  completeStage();
  start(1,false,true);
  assert.equal(build.hp,60);
  tickItems(60);
  assert(!effects.armor && !effects.wings && effects.double===30);
  activateItem("magnet");
  const coin={type:0,x:p.x+90,y:p.y-11};
  loot=[coin];
  const before=score;
  collectLoot(1/120);
  assert(coin.x>p.x+89 && coin.x<p.x+90 && !coin.dead);
  for(let i=0;i<100;i++) collectLoot(1/120);
  assert(coin.dead && score===before+2 && effects.double===29);
  loot=Array.from({length:30},()=>({type:0,x:p.x,y:p.y-11}));
  collectLoot(1/120);
  assert.equal(score,before+61);
  start(2);
  assert.deepEqual(effects,{});
  assert.equal(build.hp,50);
  const enemy=mobs[0];
  enemy.x=p.x+30;
  enemy.y=p.y;
  const elite={...enemy,elite:true},far={...enemy,x:p.x+100};
  mobs=[enemy,elite,far];
  boss=makeBoss();
  boss.x=p.x;
  activateItem("freeze");
  combat(0.1,p.y,false);
  assert.equal(enemy.age,0);
  activateItem("bomb");
  assert(enemy.dead && !elite.dead && !far.dead && boss.hp===boss.maxHP);
  boss.active=true;
  p.x=boss.left;
  combat(0.1,p.y,false);
  assert(Math.abs(boss.clock-0.06)<1e-6);
  tickItems(5);
  raid={wait:1};
  activateItem("cloak");
  assert(!raid);
  const shooter={...far,fly:3,wait:0.001,x:p.x+45,b:p.y,lo:p.x,hi:p.x+100};
  moveMob(shooter,0.01);
  assert(!shots.length && !shooter.warn);
  tickItems(7);
  shooter.wait=0.001;
  moveMob(shooter,0.01);
  assert.equal(shots.length,1);
  start(0);
  save.open=0;
  activateItem("wings");
  p.y=175;
  p.air=false;
  p.grace=0;
  buffer=0.1;
  step(1/120);
  assert(p.flapped && p.v<0);
  p.v=1;
  buffer=0.1;
  step(1/120);
  assert(p.v>0);
  buffer=0;
  for(let i=0;i<80;i++) step(1/120);
  assert(p.ground && !p.flapped);
  for(let i=0;i<5;i++) activateItem("extra");
  assert.equal(build.hp,80);
  saveRun();
  delete save.run.stats.effects;
  save.run.stats.rareType=5;
  save.run.items=[0];
  start(0,true);
  assert(loot[0].dead && !effects.extra && build.hp===50);
  for (const difficulty of [0,1,2,3]) {
    save.mode=difficulty;
    for (const i of maps.keys()) {
      start(i);
      const drops=loot.filter(o=>o.key);
      assert.equal(drops.length,[5,3,2,1][difficulty]);
      assert(drops.every(o=>items[o.key] && !exclusions[difficulty]?.includes(o.key)));
    }
  }
  save.mode=3;
  start(0);
  p.safe=0;
  hurt();
  assert.deepEqual([state,p.hp,p.shield],["play",40,0]);
  const durations=()=>["magnet","speed","jump","feather","armor"].map(itemValue);
  assert.deepEqual(durations(),[3,4,4,6,4]);
  save.upgrades[0]=save.upgrades[1]=3;
  assert.deepEqual(durations(),[9,10,10,12,10]);
  console.log("Item simulation passed");
}
