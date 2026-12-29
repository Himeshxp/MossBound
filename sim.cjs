const fs = require("node:fs");
const source = [
  "scenery.js",
  "levels.js",
  "touch.js",
  "settings.js",
  "economy.js",
  "weapons.js",
  "mobs.js",
  "adventure.js",
  "run.js",
  "quests.js",
  "items.js",
  "journal.js",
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
  source + "\n" + inspectCatalog.toString() + "\n(" + (process.argv.includes("--journal") ? testJournal : process.argv.includes("--discovery") ? testDiscovery : process.argv.includes("--catalog") ? inspectCatalog : process.argv.includes("--items") ? testItems : simulate).toString() + ")()",
);
test(
  { Math: { Clamp: (x, a, b) => Math.max(a, Math.min(x, b)) } },
  {},
  () => {},
  require("node:assert/strict"),
);

function testDiscovery() {
  for (const [index,weapon] of weapons.entries()) {
    save.weapon=index;
    start(0);
    stats.vaultStages=[stats.slot];
    p.x=m.chest[0]*T;
    p.y=m.chest[1]*T;
    cooldown=0.1;
    useDoor();
    assert(outside && controls().some(b=>b.key==="fire"));
    assert.equal(cooldown,0.1);
    cooldown=0;
    const guard=mobs[0], hp=guard.hp;
    p.x=guard.x-24;
    p.y=guard.y;
    p.face=1;
    attack();
    if (weapon.speed) advanceWeapon(0.05);
    assert(guard.hp<hp,weapon.name+" vault hit");
    const remaining=cooldown;
    leaveVault();
    assert.equal(save.weapon,index);
    assert.equal(cooldown,remaining);
    assert.equal(projectiles.length,0);
  }
  save.weapon=null;
  assert(!canPracticeGuardian(0));
  save.guardianHistory = guardianHistory({player:"PINE",open:12});
  assert(canPracticeGuardian(0) && !canPracticeGuardian(1));
  assert.deepEqual(save.guardianHistory.defeated,[]);
  save.mode=2;
  start(2);
  stats.seed=42;
  for (const slot of [2,5,8,12,2]) {
    stats.slot=slot;
    boss=makeBoss();
    const key=guardians[boss.type].key;
    const before=[...save.guardianHistory.defeated];
    damageEnemy(boss,1,true);
    assert.deepEqual(save.guardianHistory.defeated,before);
    damageEnemy(boss,boss.hp,true);
    const restored=guardianHistory(JSON.parse(localStorage.mossbound));
    assert.deepEqual(new Set(restored.defeated),new Set([...before,key]));
  }
  assert.equal(save.guardianHistory.defeated.length,4);
  console.log("Guardian discovery checks passed");
}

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
    assert(stats.vaultStages.length>=5 && stats.vaultStages.length<=7);
    assert.equal(new Set(stats.vaultStages).size,stats.vaultStages.length);
    stats.vaultStages=[stats.slot]; // Exercise each vault layout regardless of the draw.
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
        assert.deepEqual([p.hp, p.shield], [30, 10]);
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
  save.wallet = 3567;
  buy("hero", 3);
  buy("hero", 3);
  buy("skin", 1);
  assert.equal(save.wallet, 567); // retired coin purchase cannot spend funds
  buy("upgrade", 2);
  assert.equal(itemValue("freeze"), 6.5);
  assert.equal(save.wallet, 0);
  buy("hero", 4);
  assert.equal(save.hero, 3);
  save.wallet = 2100;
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
    if(i===9) assert.equal(mitigate(20,true),20);
    if(i===10) {
      const speed=p.v;
      tick();
      assert(Math.abs(p.v-speed-1120*0.88/120)<0.01);
      assert(heroHover(i,1)>=3);
    }
    if(i===11) {
      const enemy=mobs[0], hp=enemy.hp;
      damageEnemy(enemy,10,true);
      assert.equal(enemy.hp,hp-13);
    }
    const before = save.totalKills;
    recordKill();
    assert.equal(save.totalKills, before + 1);
    p.shield = 2;
    p.hp = 30;
    p.safe = 0;
    hurt();
    assert.deepEqual([p.hp, p.shield], [i===9?14:12, 0]);
    saveRun();
    start(0, true);
    assert.deepEqual([p.hp, p.shield], [i===9?14:12, 0]);
  }
  save.hero=0;
  start(0);
  // Random remixes can turn every elite on this map into a ranged foe.
  const guard = mobs.find((e) => e.elite) ?? mobs[5];
  Object.assign(guard,{elite:true,fly:0,hp:50,maxHP:50});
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
    assert.equal(target.hp, Math.max(0,20 - w.damage*(w.pellets||1)));
    const terrain=blocks, height=target.height;
    target.height=22; // At max range only the central pellet should connect.
    blocks=[];
    target.hp=100;
    target.dead=false;
    target.x=p.x+w.range+target.half;
    attack();
    advanceWeapon(1);
    assert.equal(target.hp,100-w.damage,w.name+" at max range");
    target.x++;
    attack();
    advanceWeapon(1);
    assert.equal(target.hp,100-w.damage,w.name+" beyond range");
    target.x=p.x+30;
    blocks=[{x:p.x+10,y:p.y-40,h:50,w:4}];
    attack();
    advanceWeapon(1);
    assert.equal(target.hp,100-w.damage,w.name+" wall");
    blocks=terrain;
    target.height=height;
    attack(true);
    advanceWeapon(1);
    assert.equal(target.hp,100-w.damage*(1+(w.pellets||1)),w.name+" automatic");
  }
  equipWeapon(3);
  target.dead=false;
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
      assert.equal(boss.right-boss.left,26*T);
      for (let x = 163; x <= m.end; x++) assert.equal(floorAt(x), 13);
      p.x = 164 * T;
      shoot(p.x,p.y-11,100);
      raid={x:p.x,y:0,wait:1};
      warden(0.01, p.y, false);
      assert.equal(shots.length,0);
      assert.equal(raid,null);
      const enemy=mobs[0], age=enemy.age;
      combat(0.01,p.y,false);
      assert.equal(enemy.age,age);
      assert(!shots.some(o=>!o.kind));
      assert(boss.active);
      assert(!loot.some(o=>!o.dead && o.x>=boss.left));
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
    p.x = m.end*T;
    warden(0,p.y,false);
    assert.equal(p.x,boss.right);
    const count = Math.ceil(boss.maxHP/20);
    damageEnemy(boss,50);
    assert.equal(boss.hp,boss.maxHP);
    boss.clock = boss.rest;
    warden(0,p.y,false);
    for (let hit = 1; hit <= count; hit++) {
      if(boss.dodge) {
        const from=boss.x;
        warden(0.36,p.y,true);
        assert(Math.abs(boss.x-from)>=112);
        assert(boss.x>=boss.left+56 && boss.x<=boss.right-56);
      }
      boss.safe = 0;
      p.x = boss.x;
      p.y = boss.y - 35;
      p.v = 200;
      warden(0, boss.y - 38, true);
      assert.equal(boss.hp, Math.max(0,boss.maxHP-20*hit));
      if(boss.hp) assert.equal(!!boss.dodge,hit%2===0 || boss.hp<=boss.maxHP/3);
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
  // Clear the wider arena using only movement inputs. Follow dodges and jump waves.
  save.mode=3;
  save.hero=0;
  save.weapon=null;
  save.open=12;
  start(12);
  p.x=164*T;
  p.y=234;
  for (let frame=0; frame<15000 && state==="play" && boss.hp; frame++) {
    const l=boss.left+10,r=boss.right-10;
    const target=boss.open ? boss.dodge?.to ?? boss.x : boss.from<(l+r)/2 ? r : l;
    keys.RIGHT.isDown=p.x<target-3;
    keys.LEFT.isDown=p.x>target+3;
    const incoming=shots.some(o=>o.y>195 && (p.x-o.x)*o.v>0 && Math.abs(o.x-p.x)<72);
    if (p.ground && (incoming || (boss.open && Math.abs(p.x-target)<100))) buffer=0.14;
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
      if(n<=12) assert.equal(boss.maxHP,[300,500,700,900][n/3-1]);
      seen.add(boss.name);
      p.x=boss.left;
      warden(0,p.y,false);
      boss.clock=boss.rest;
      warden(0,p.y,false);
      assert.equal(boss.height,[92,68,84,124][boss.type]);
      damageEnemy(boss,boss.maxHP,true);
    }
    completeStage();
    assert.equal(state,"between");
    if(n%2===0) start(save.run.level,true);
    else progress(2);
    if (n%3===0) {
      assert.equal(state,"recovery");
      chooseRecovery(recoveryOptions(save.run).find(o=>o.gain)?.key ?? "continue");
    }
    assert.equal(state,"play");
  }
  assert.equal(seen.size,4);
  finish(false);
  assert.equal(save.scores[0].mode,"ENDLESS");
  assert.equal(save.scores[0].stage,28);
  save.wallet = 500000;
  save.owned = ["hero0", "skin0"];
  save.training = {};
  save.upgrades.fill(0);
  for (const id of roster) {
    buy("hero", id);
    statNames.forEach((_, i) => trainingPrices.forEach(() => train(i)));
  }
  for (const id of roster) {
    const xp=save.mastery[id];
    assert.deepEqual([...skinOrder[id]].sort(),[1,2,3]);
    skinOrder[id].forEach((dye,slot)=>{
      const level=[5,10,20][slot];
      save.mastery[id]=(level-1)*100-1;
      assert.equal(skinAction(id,dye),"LV "+level);
      save.mastery[id]++;
      assert.equal(skinAction(id,dye),"CLAIM");
    });
    save.mastery[id]=xp;
  }
  save.upgrades.forEach((_, i) => gearSteps.forEach(() => buy("upgrade", i)));
  weapons.forEach((_, i) => equipWeapon(i));
  assert.equal(500000 - save.wallet, 219498);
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
  assert.equal(500000 - save.wallet, 312498);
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
  advanceWeapon(fireDelay(2));
  assert.equal(foe.hp, 2);
  advanceWeapon(fireDelay(2));
  assert.equal(cooldown,0);
  assert.equal(projectiles.length,0);
  advanceWeapon(fireDelay(2)-0.01);
  assert.equal(foe.hp, 2);
  advanceWeapon(0.011);
  assert.equal(projectiles.length,1);
  advanceWeapon(0.12);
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
  assert.equal(p.hp,27);
  for (const k of ["armor","speed","shield","extra","double","double","jump","feather","wings"]) activateItem(k);
  tickItems(1);
  activateItem("speed");
  assert.equal(effects.speed,4);
  p.safe=0;
  hurt(false,true);
  assert.deepEqual([effects.shield,p.shield,effects.jump,effects.double,p.hp],[undefined,27,3,32,38]);
  activateItem("shield");
  hurt(true);
  assert.deepEqual([effects.shield,p.shield,build.hp],[10,27,61]);
  start(0,true);
  assert.deepEqual(loot.map(o=>o.key),initial);
  assert.deepEqual([effects.shield,effects.double,build.hp,p.hp],[10,32,61,18]);
  completeStage();
  start(1,false,true);
  assert.equal(build.hp,61);
  tickItems(60);
  assert(!effects.armor && !effects.wings && effects.double===32);
  activateItem("magnet");
  const coin={type:0,x:p.x+90,y:p.y-11};
  loot=[coin];
  const before=score;
  collectLoot(1/120);
  assert(coin.x>p.x+89 && coin.x<p.x+90 && !coin.dead);
  for(let i=0;i<100;i++) collectLoot(1/120);
  assert(coin.dead && score===before+2 && effects.double===31);
  loot=Array.from({length:30},()=>({type:0,x:p.x,y:p.y-11}));
  collectLoot(1/120);
  assert.equal(score,before+62);
  start(2);
  assert.deepEqual(effects,{});
  assert.equal(build.hp,50);
  const enemy=mobs[0];
  assert.equal(itemValue("bomb"),120);
  enemy.x=p.x+115;
  enemy.y=p.y;
  const elite={...enemy,elite:true},far={...enemy,x:p.x+itemValue("bomb")+1};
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
  assert(Math.abs(boss.clock-0.05)<1e-6);
  tickItems(5);
  raid={wait:1};
  activateItem("cloak");
  assert(!raid);
  const shooter={...far,fly:3,wait:0.001,x:p.x+45,b:p.y,lo:p.x,hi:p.x+100};
  moveMob(shooter,0.01);
  assert(!shots.length && !shooter.warn);
  tickItems(7);
  assert(effects.cloak);
  damageEnemy(shooter,1);
  assert(!effects.cloak);
  shooter.stun=0;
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
  assert.equal(limits.wings,45);
  assert(p.flapsUsed===1 && p.v < -245 && p.v >= -260);
  p.v=1;
  buffer=0.1;
  step(1/120);
  assert(p.flapsUsed===2 && p.v < -245 && p.v >= -260);
  p.v=1;
  buffer=0.1;
  step(1/120);
  assert(p.v>0);
  buffer=0;
  for(let i=0;i<80;i++) step(1/120);
  assert(p.ground && p.flapsUsed===0);
  for(let i=0;i<5;i++) activateItem("extra");
  assert.equal(build.hp,83);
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
      const cap=[5,3,2,1][difficulty];
      assert(drops.length>=Math.max(1,cap-1) && drops.length<=cap+Math.ceil(cap*0.55));
      assert(drops.every(o=>items[o.key] && !exclusions[difficulty]?.includes(o.key)));
    }
  }
  save.mode=3;
  start(0);
  p.safe=0;
  hurt();
  assert.deepEqual([state,p.hp,p.shield],["play",40,0]);
  const durations=()=>["magnet","speed","jump","feather","armor"].map(k=>itemValue(k));
  assert.deepEqual(durations(),[3,4,4,6,4]);
  save.upgrades=normalizeGear([3,3,0,0,0,0]);
  assert.deepEqual(durations(),[9,10,10,12,10]);
  save.mode=0;
  save.hero=0;
  start(0);
  save.upgrades.fill(3);
  for(const k of Object.keys(items)) {
    start(0);
    p.hp=1;
    if(k==="bomb") {
      mobs[0].x=p.x+100;
      mobs[0].y=p.y;
    }
    save.reserved=k;
    useReserved();
    assert.equal(save.reserved,undefined,k);
    if(k==="medkit") assert.equal(p.hp,25);
    else if(k==="bomb") assert(mobs[0].dead);
    else if(k==="double") assert.equal(effects.double,41); // purchased pack includes 16 bonus uses
    else assert.equal(effects[k],itemValue(k),k);
  }
  for(const k of exclusions[3]) {
    save.mode=3;
    start(0);
    save.reserved=k;
    useReserved();
    assert.equal(save.reserved,k);
    assert.equal(activateItem(k),false);
    delete save.reserved;
  }
  const originalRandom=Math.random;
  Math.random=runRandom(721,99);
  let coins=0;
  for(const difficulty of [0,1,2,3,ENDLESS]) {
    save.mode=difficulty;
    for(const i of maps.keys()) for(let sample=0;sample<6;sample++) {
      start(i);
      for(const o of loot) if (!o.type) {
        if(m.warden && o.x>=boss.left-9) { assert(o.dead); continue; }
        coins++;
        assert(!o.dead && coinSite(o.x,o.y),[difficulty,i,o.x,o.y].join("/"));
        for(const b of blocks) for(const fraction of (b.lift?[0,0.5,1]:[0])) {
          const x=b.a+(b.lift?b.dx*fraction:0),y=b.b+(b.lift?b.dy*fraction:0);
          assert(o.x+6<=x || o.x-6>=x+b.w || o.y+9<=y || o.y-9>=y+b.h);
        }
      }
      const saved={hp:p.hp,shield:p.shield};
      if(difficulty!==3) activateItem("shield");
      activateItem("speed");
      activateItem("double");
      const snapshot={...effects};
      cooldown=0.45;
      hurt(true);
      assert.equal(p.hp,saved.hp-damageByMode[mode]);
      assert.equal(p.shield,saved.shield);
      assert.deepEqual(effects,snapshot);
      assert.equal(cooldown,0.45);
    }
  }
  Math.random=originalRandom;
  console.log("Item simulation passed",coins,"coin placements");
}

function inspectCatalog() {
  for (const [id,expected] of [1000,1250,1600,2250,1350].entries()) {
    mode=id===ENDLESS?0:id;
    stats={coins:0,endless:id===ENDLESS};
    score=0;
    const before=save.wallet;
    for(let j=0;j<1000;j++) {
      if(j===17) stats=JSON.parse(JSON.stringify(stats));
      if(stats.endless) mode=j%2;
      earn(1);
    }
    assert.deepEqual([stats.coins,stats.stagePaid,save.wallet-before,score],[expected,expected,expected,1000]);
  }
  assert(pickupPrice("double")<reserveDoublerUses());
  for (const k of Object.keys(items)) assert(Number.isInteger(pickupPrice(k)) && pickupPrice(k)>0);
  for (const n of [1,2,3,5]) {
    let skipped=0;
    for (let seed=0;seed<1000;seed++) {
      const list=Array.from({length:n},()=>({key:"shield"}));
      thinPickups(list,seed);
      skipped+=list.filter(o=>o.dead).length;
    }
    assert(n===1 ? skipped===0 : Math.abs(skipped/(1000*n)-0.15)<0.03);
  }
  save.upgrades.fill(0);
  for (const [i,k] of gearKeys.entries()) {
    state="shop";
    const short=shopPrice("upgrade",i)-1;
    save.wallet=short;
    purchaseRank(i,0);
    assert.deepEqual([save.wallet,save.upgrades[i]],[short,0]);
    save.wallet=10000;
    for(let rank=0;rank<3;rank++) {
      const value=itemValue(k), funds=save.wallet, cost=shopPrice("upgrade",i);
      purchaseRank(i,rank);
      purchaseRank(i,rank);
      assert.equal(save.wallet,funds-cost);
      assert.equal(save.upgrades[i],rank+1);
      assert(itemValue(k)>value,k);
    }
    save.wallet=5000;
    purchaseRank(i,3);
    assert.deepEqual([save.wallet,save.upgrades[i]],[5000,3]);
  }
  let coins=0;
  for(mode=0;mode<4;mode++) for(level=0;level<maps.length;level++) {
    for(let seed=0;seed<8;seed++) {
      stats={seed};
      m=runStage(level,stats,mode);
      assert([50,55,60].includes(m.treasure));
      buildStage();
      for(const o of loot) if(!o.type) {
        coins++;
        assert(!o.dead && coinSite(o.x,o.y));
        for(const b of blocks) {
          for(const phase of b.lift?[0,0.25,0.5,0.75,1]:[0]) {
            const x=b.lift?b.a+b.dx*phase:b.x,y=b.lift?b.b+b.dy*phase:b.y;
            assert(o.x+6<=x || o.x-6>=x+b.w || o.y+9<=y || o.y-9>=y+b.h);
          }
        }
      }
    }
  }
  console.log("Catalog and static layout checks passed",coins);
}

function testJournal() {
  save.mode=1;
  start(0);
  const campaign=()=>JSON.stringify([save.run,save.open,save.level,save.mode,save.records,save.scores]);
  const before=campaign(), wallet=save.wallet;
  save.guardianHistory.defeated=guardians.map(g=>g.key);
  const killBoss=()=>{
    assert(boss.active);
    stats.seconds+=12;
    damageEnemy(boss,boss.hp,true);
    step(2);
  };
  beginActivity("practice",2);
  assert.equal(boss.type,2);
  restartCurrent();
  killBoss();
  assert.equal(state,"activityResult");
  assert.equal(save.bossTimes.voidMoth,12);
  leaveActivity();
  beginActivity("gauntlet");
  p.hp=10;
  p.shield=5;
  for(let i=0;i<4;i++) {
    assert.equal(boss.type,i);
    assert.equal(p.shield,5);
    assert.equal(p.hp,Math.min(50,10+i*15));
    killBoss();
  }
  assert.equal(save.bossTimes.gauntlet,48);
  assert.equal(save.wallet,wallet);
  assert.equal(save.mastery[0],0);
  assert.equal(save.quests.progress.g_boss,0);
  leaveActivity();
  beginActivity("practice",0);
  hurt(true,false,500);
  progress(2);
  assert.equal(state,"activityResult");
  leaveActivity();
  assert.equal(campaign(),before);
  const leg=()=>{
    for(let i=0;i<3;i++) {
      const options=activity.options;
      assert.notEqual(options[0].key,options[1].key);
      assert.notEqual(options[0].bonus.key,options[1].bonus.key);
      assert.notEqual(options[0].map,options[1].map);
      offerRoutes();
      assert.deepEqual(activity.options,options);
      const pick=activity.options[0];
      assert(!activity.path.includes(pick.map));
      selectRoute(pick);
      selectRoute(pick);
      assert.equal(activity.path.length,i+1);
      const coins=save.wallet;
      completeStage();
      assert.equal(save.wallet,coins+(pick.key==="treasure"?15:0));
    }
    killBoss();
    assert.equal(state,"bank");
  };
  beginActivity("expedition");
  leg();
  settleLeg(false);
  leg();
  const earned=save.wallet;
  settleLeg(true);
  settleLeg(true);
  assert.equal(save.wallet,earned+400);
  assert.equal(save.bestLegs,2);
  leaveActivity();
  beginActivity("expedition");
  leg();
  settleLeg(false);
  selectRoute(activity.options[0]);
  const balance=save.wallet;
  hurt(true,false,500);
  progress(2);
  assert.equal(activity.pending,0);
  assert.equal(save.wallet,balance);
  leaveActivity();
  assert.equal(campaign(),before);
  assert.equal(save.mastery[0],330);
  equipBadge(0,0);
  assert(!save.badge);
  save.mastery[0]=399;
  awardMastery("kill");
  equipBadge(0,0);
  assert.equal(save.badge.id,0);
  save.hero=3;
  awardMastery("clear");
  assert.equal(save.mastery[3],20);
  save.mastery[3]=2899;
  awardMastery("boss");
  assert.equal(save.mastery[3],2900);
  start(12);
  stats.clears=13;
  boss.hp=0;
  recordPrestige(true);
  assert.equal(maxPrestige(1),0);
  start(0);
  stats.slot=12;
  stats.clears=13;
  stats.debug=true;
  recordPrestige(true);
  stats.debug=false;
  stats.endless=true;
  recordPrestige(true);
  stats.endless=false;
  assert.equal(maxPrestige(1),0);
  for(let rank=0;rank<=3;rank++) {
    start(0,false,false,rank);
    start(0,true);
    restartCurrent();
    assert.equal(stats.prestige,rank);
    stats.slot=12;
    stats.clears=13;
    recordPrestige(true);
    assert.equal(maxPrestige(1),Math.min(3,rank+1));
  }
  start(0);
  assert.equal(stats.prestige,0);
  console.log("Journal activity, campaign isolation, XP and prestige checks passed");
}
