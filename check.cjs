require("node:fs").mkdirSync("test-results/screenshots",{recursive:true});
const { chromium } = require("playwright-core");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width: 576, height: 324 } });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.route("**/phaser.min.js", route => route.fulfill({path:"node_modules/phaser/dist/phaser.min.js", contentType:"text/javascript"}));
    await page.goto(require("url").pathToFileURL("index.html").href);
    await page.waitForFunction(()=>typeof lastScreen!=="undefined" && lastScreen==="agreement");
    await page.keyboard.press("Escape");
    await page.mouse.click(388,268);
    await page.waitForFunction(()=>state==="agreement" && !agreed);
    await page.mouse.click(188,268);
    await page.waitForFunction(()=>agreed && buttons.filter(b=>b.option).length===2);
    await page.mouse.click(388,268);
    await page.waitForFunction(()=>lastScreen==="menu");
    const assert = require("node:assert/strict");
    assert.equal(await page.evaluate(() => state), "menu");
    const localTools=await page.evaluate(()=>testing);
    assert.equal(await page.evaluate(() => save.wallet),localTools ? 1_000_000 : 0);
    if (!localTools) await page.evaluate(()=>{save.wallet=1000;persist()});
    assert.match(await page.evaluate(() => save.player), /^[A-Z]+[0-9]{4}$/);
    await page.mouse.click(437, 264);
    await page.waitForTimeout(120);
    await page.mouse.click(178, 267);
    await page.waitForTimeout(120);
    await page.keyboard.type("River-7");
    await page.waitForTimeout(100);
    await page.screenshot({ path: "test-results/screenshots/name.png" });
    await page.keyboard.press("Enter");
    await page.waitForTimeout(130);
    await page.mouse.click(396, 267);
    await page.waitForTimeout(120);
    await page.screenshot({ path: "test-results/screenshots/menu.png" });
    await page.keyboard.press("Enter");
    await page.waitForTimeout(85);
    await page.screenshot({ path: "test-results/screenshots/modes.png" });
    for (let i=0;i<5;i++) {
      await page.mouse.click(154,90+i*36);
      await page.waitForFunction(i=>state==="modes" && save.mode===i,i);
    }
    await page.mouse.click(178, 131);
    await page.waitForTimeout(120);
    assert(await page.evaluate(() => state === "modes" && save.mode === 1));
    await page.mouse.click(320, 273);
    await page.waitForFunction(() => state === "play");
    await page.waitForTimeout(350);
    await page.screenshot({ path: "test-results/screenshots/play.png" });
    assert(await page.evaluate(() => Object.values(samples).every(s => s.readyState >= 2 && !s.error)));
    assert(
      await page.evaluate(() => samples.start.currentTime > 0 && !samples.start.error),
      "start MP3 played",
    );
    await page.keyboard.press("Escape");
    await page.waitForTimeout(85);
    assert.equal(await page.evaluate(() => state), "pause");
    await page.keyboard.press("r");
    await page.waitForTimeout(85);
    assert.equal(await page.evaluate(() => state), "play");
    await page.keyboard.down("ArrowRight");
    await page.keyboard.down("Space");
    await page.waitForTimeout(250);
    assert(await page.evaluate(() => p.x > 60 && p.y < 240));
    await page.keyboard.up("ArrowRight");
    await page.keyboard.up("Space");
    await page.evaluate(() => {
      start(1);
      p.x = m.flag * T;
      p.y = floorAt(m.flag) * T;
      score = 12;
      shards = 1;
      step(1 / 120);
    });
    const atFlag = await page.evaluate(() => save.run.score);
    await page.reload();
    await page.waitForFunction(() => typeof tex !== "undefined" && tex);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(85);
    assert.deepEqual(await page.evaluate(() => [checkpoint, level, score, shards]), [
      true,
      1,
      atFlag,
      1,
    ]);
    const snap = async (name) => {
      await page.waitForTimeout(110);
      await page.screenshot({ path: "test-results/screenshots/" + name + ".png" });
    };
    await page.keyboard.press("Escape");
    await page.waitForTimeout(85);
    await snap("pause");
    await page.mouse.click(288, 190);
    await page.waitForTimeout(85);
    await snap("settings");
    for (const [x,y] of [[370,186],[136,163],[370,254],[136,199],[261,126],[261,193]]) {
      await page.mouse.click(x,y);
      await page.waitForTimeout(85);
    }
    assert.equal(await page.evaluate(() => save.music), 5);
    assert.equal(await page.evaluate(() => save.autoFire), false);
    assert.equal(await page.evaluate(() => save.showFPS), true);
    assert.equal(await page.evaluate(() => save.volume), 7);
    await page.evaluate(() => {
      save.open = 2;
      state = "levels";
    });
    await snap("map");
    await page.mouse.click(464, 211);
    assert.equal(await page.evaluate(()=>state),"levels");
    await page.evaluate(()=>choose(2));
    await page.waitForTimeout(85);
    await page.mouse.click(178, 131);
    await page.waitForTimeout(120);
    assert(await page.evaluate(() => state === "modes" && save.mode === 1));
    await page.mouse.click(320, 273);
    await page.waitForFunction(() => state === "play");
    await page.waitForFunction(() => state === "play" && level === 2);
    await page.evaluate(() => {
      p.x = 161 * T;
      cam = 150 * T;
      p.y = 234;
    });
    await snap("boss");
    await page.waitForFunction(() => samples.boss.currentTime > 0 && !samples.boss.paused);
    await page.evaluate(() => {
      boss.hp = 10;
      boss.open = true;
      boss.safe = 0;
      damageEnemy(boss,10,true);
    });
    await page.waitForFunction(() => boss.victory < 1.1);
    await snap("victory");
    await page.evaluate(() => {
      start(1);
      stats.vaultStages=[stats.slot]; // Force the Fire Vault for the entry check.
      time=8;
      const coin=loot.find(o=>!o.dead && o.type===0);
      p.x=coin.x; p.y=coin.y+11;
      collectLoot(0);
      if (!coin.dead) throw Error("Expected a coin before vault entry");
      p.x = m.chest[0] * T;
      p.y = m.chest[1] * T;
      cam = p.x - 225;
    });
    await snap("vault");
    await page.keyboard.press("e");
    await page.waitForTimeout(85);
    assert(await page.evaluate(() => !!outside && time>0));
    await snap("room");
    assert(await page.evaluate(() => samples.boss.paused));
    await page.evaluate(() => {
      p.x = m.chest[0] * T;
      p.y = m.chest[1] * T;
    });
    await page.keyboard.press("e");
    await page.waitForTimeout(100);
    assert(await page.evaluate(() => chest && stats.coins >= (m.treasure ?? 55) && !outside));
    await page.evaluate(() => {
      p.x = m.end * T;
      p.y = 216;
      step(0.008);
    });
    await snap("result");
    assert(await page.evaluate(() => samples.treasure.currentTime > 0 &&
      (samples.achievement.currentTime > 0 || milestonesQueue.some(q=>q.title==="QUEST COMPLETE"))));
    await page.waitForFunction(() => state === "play" && level === 2);
    assert(await page.evaluate(() => level === 2 && state === "play"));
    await page.evaluate(() => {
      p.hp = 1;
      p.shield = 0;
      hurt(true);
    });
    await snap("defeat");
    await page.evaluate(() => {
      window.chimes = [];
      const original = statChime;
      statChime = (i) => {
        window.chimes.push(i);
        original(i);
      };
    });
    assert.equal(await page.evaluate(() => state), "dying");
    await page.waitForFunction(() => state === "revive");
    await snap("revive");
    const balance = await page.evaluate(() => save.wallet);
    await page.mouse.click(366, 154);
    assert.equal(await page.evaluate(() => state), "revive");
    await page.mouse.click(211, 154);
    await page.waitForFunction(() => state === "play");
    await snap("revived");
    assert(await page.evaluate(() => arrival.revived));
    assert.equal(await page.evaluate(() => save.wallet), balance - 100);
    await page.evaluate(() => hurt(true, false, 500));
    await page.waitForFunction(() => state === "revive");
    await page.mouse.click(288, 242);
    await page.waitForFunction(() => state === "over" && reveal >= 1);
    assert(await page.evaluate(() => buttons.every((b) => !b.option)));
    await page.mouse.click(215, 238);
    await page.keyboard.press("Enter");
    await snap("counting");
    assert.equal(await page.evaluate(() => state), "over");
    await page.waitForFunction(() => state === "over" && tally === 36 && buttons.some((b) => b.option));
    await snap("over");
    assert.deepEqual(await page.evaluate(() => window.chimes), [1, 2, 3, 4, 5]);
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(80);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => state), "shop");
    await snap("shop");
    assert.equal(await page.evaluate(() => save.scores[0].player), "RIVER-7");
    const click = async (x, y) => {
      await page.mouse.click(x, y);
      await page.waitForTimeout(100);
    };
    await click(510, 177);
    await page.evaluate(() => (save.wallet = 4999));
    await snap("heroes2");
    await click(288, 214);
    assert.deepEqual(await page.evaluate(() => [save.wallet, save.hero]), [4999, 0]);
    await page.evaluate(() => (save.wallet = 6000));
    await click(425, 214);
    assert.deepEqual(await page.evaluate(() => [save.wallet, save.hero]), [0, 5]);
    await click(510, 177);
    await snap("heroes3");
    await page.evaluate(() => {
      for (const id of roster)
        for (let dye = 0; dye <= 3; dye++)
          for (const face of [-1, 1]) hero(0, 0, 1, face, true, true, id, dye);
    });
    await page.evaluate(() => (save.wallet = 9450));
    await click(288, 214);
    await click(196, 87);
    await click(152, 214);
    assert.deepEqual(await page.evaluate(() => [save.hero, save.skin, save.wallet]), [8, 0, 450]);
    await page.evaluate(() => save.mastery[8] = 400);
    await page.waitForTimeout(100);
    await snap("skins");
    await click(152, 214);
    assert.deepEqual(await page.evaluate(() => [skinAction(8,1), save.skin, save.wallet]), ["EQUIP", 0, 450]);
    await page.waitForTimeout(400);
    await click(152, 214);
    assert.deepEqual(await page.evaluate(() => [save.hero, save.skin, save.wallet]), [8, 1, 450]);
    await click(104, 87);
    await click(510, 177);
    await click(510, 177);
    await page.evaluate(() => (save.wallet = 3989));
    await page.mouse.click(288, 214);
    await page.waitForTimeout(90);
    await page.mouse.click(288, 87);
    await snap("gear");
    await page.mouse.click(425, 214);
    await page.waitForTimeout(90);
    assert.deepEqual(await page.evaluate(() => [save.hero, save.wallet, save.upgrades[2]]), [3, 422, 1]);
    await click(510, 177);
    await snap("perks");
    await click(152, 214);
    assert.deepEqual(await page.evaluate(() => [save.wallet, save.upgrades[3]]), [300, 1]);
    await click(380, 87);
    await snap("training");
    await click(445, 178);
    assert.deepEqual(await page.evaluate(() => [heroStats(3).speed, save.wallet]), [228, 0]);
    await page.evaluate(() => {
      save.open = 12;
      mapPage = 4;
      state = "levels";
    });
    await page.waitForFunction(() => lastScreen === "levels");
    await click(23, 150);
    assert.equal(await page.evaluate(() => mapPage), 3);
    await click(553, 150);
    assert.equal(await page.evaluate(() => mapPage), 4);
    await snap("lastmap");
    await page.mouse.click(288, 211);
    assert.equal(await page.evaluate(()=>state),"levels");
    await page.evaluate(()=>choose(12));
    await page.waitForTimeout(100);
    await page.mouse.click(178, 201);
    await page.waitForFunction(() => save.mode === 3);
    await page.mouse.click(320, 273);
    await page.waitForFunction(() => state === "play");
    await snap("hardcore");
    assert(await page.evaluate(() => level === 12 && mode === 3 && state === "play"));
    await page.evaluate(() => {
      p.hp = 1;
      p.shield = 0;
      hurt(true);
      state = "shop";
    });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(80);
    assert.equal(await page.evaluate(() => state), "menu");
    if (await page.evaluate(()=>!!document.fullscreenElement)) await page.evaluate(()=>document.exitFullscreen());
    await page.keyboard.press("f");
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => !!document.fullscreenElement));
    await page.keyboard.press("f");
    await page.reload();
    await page.waitForFunction(() => typeof tex !== "undefined" && tex);
    assert.deepEqual(
      await page.evaluate(() => [save.player, save.scores[0].player, save.outfits[8], state]),
      ["RIVER-7", "RIVER-7", 1, "menu"],
    );
    await click(437, 264);
    await snap("profile");
    await click(178, 267);
    await page.keyboard.type("River-8");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(120);
    assert.deepEqual(await page.evaluate(() => [save.player, save.scores[0].player]), [
      "RIVER-8",
      "RIVER-8",
    ]);
    await click(396, 267);
    await click(48, 76);
    await click(472, 87);
    assert.equal(await page.evaluate(() => state), "armory");
    await click(120, 216);
    assert.equal(await page.evaluate(() => save.weapon), null);
    await page.evaluate(() => {
      save.wallet = 10000;
      feedbackUntil = 0;
    });
    await click(510,177);
    await snap("armory");
    await click(151, 216);
    assert(await page.evaluate(() => samples.purchase.currentTime > 0));
    assert.deepEqual(await page.evaluate(() => [save.weapon, save.wallet]), [2, 0]);
    await click(151, 216);
    assert.equal(await page.evaluate(() => save.weapon), null);
    await click(151, 216);
    await page.evaluate(() => save.wallet = 325);
    await click(151, 245);
    await snap("tuning");
    await click(436,98);
    assert.deepEqual(await page.evaluate(() => [save.fireRanks[2], save.wallet]), [1, 0]);
    await snap("rate");
    await page.reload();
    await page.waitForFunction(() => typeof tex !== "undefined" && tex);
    assert.deepEqual(await page.evaluate(() =>
      [save.weapon, save.fireRanks[2], save.autoFire, save.showFPS, save.volume, save.music]
    ), [2, 1, false, true, 7, 5]);
    await page.evaluate(() => {
      save.mode = 0;
      start(0);
    });
    await page.waitForTimeout(120);
    await page.mouse.move(300, 160);
    await page.mouse.down();
    await page.waitForTimeout(850);
    await snap("armed");
    assert.equal(await page.evaluate(() => mobs[0].hp), 7, "one shot per click");
    await page.mouse.up();
    await page.mouse.click(300, 160, { button: "right" });
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => mobs[0].hp), 7);
    await click(300, 160);
    await page.waitForFunction(() => mobs[0].dead, undefined, { timeout: 1500 });
    assert.equal(await page.evaluate(() => stats.kills), 1);
    await page.evaluate(() => {
      state = "profile";
      localStorage.setItem("unrelated", "keep");
    });
    if (localTools) {
      await snap("test-profile");
      await click(440, 49);
      await snap("reset");
      await click(181, 248);
      assert.deepEqual(await page.evaluate(() =>
        [save.weapon, save.fireRanks[2], save.autoFire, save.showFPS, save.volume, save.music]
      ), [2, 1, false, true, 7, 5]);
      await click(440, 49);
      await Promise.all([page.waitForEvent("load"), page.mouse.click(395, 248)]);
      await page.waitForFunction(() => typeof tex !== "undefined" && tex);
      assert.deepEqual(
        await page.evaluate(() => [save.wallet, save.weapon, save.open, save.scores.length,
          save.totalKills, save.owned.length, localStorage.getItem("unrelated")]),
        [1_000_000, null, 0, 0, 0, 2, "keep"],
      );
    }
    const phone = await browser.newPage({
      viewport: { width: 768, height: 432 },
      hasTouch: true,
      isMobile: true,
    });
    phone.on("pageerror", (e) => errors.push(e.message));
    await phone.route("**/phaser.min.js", route => route.fulfill({path:"node_modules/phaser/dist/phaser.min.js", contentType:"text/javascript"}));
    await phone.goto(require("url").pathToFileURL("index.html").href);
    await phone.waitForFunction(() => typeof tex !== "undefined" && tex && buttons.length > 0);
    const tap = (x, y) => phone.touchscreen.tap((x * 4) / 3, (y * 4) / 3);
    await tap(188,268);
    await phone.waitForFunction(()=>agreed && buttons.filter(b=>b.option).length===2);
    await tap(388,268);
    await phone.waitForFunction(()=>lastScreen==="menu");
    await tap(437, 264);
    await phone.waitForFunction(() => lastScreen === "profile");
    phone.once("dialog", (dialog) => dialog.accept("Scout9"));
    await tap(178, 267);
    await phone.waitForFunction(() => save.player === "SCOUT9");
    await tap(396, 267);
    await phone.waitForFunction(() => lastScreen === "menu");
    await tap(223, 122);
    await phone.waitForFunction(() => state === "modes" && lastScreen === "modes");
    await tap(154, 90);
    assert(await phone.evaluate(() => state === "modes"));
    await tap(320, 273);
    await phone.waitForFunction(() => state === "play" && touchUI);
    const session = await phone.context().newCDPSession(phone);
    const multi = (type, touchPoints) => session.send("Input.dispatchTouchEvent", { type, touchPoints });
    const move = { x: 135, y: 385, id: 0 },
      jump = { x: 719, y: 385, id: 1 };
    await multi("touchStart", [move]);
    await phone.waitForTimeout(120);
    await multi("touchStart", [move, jump]);
    await phone.waitForTimeout(200);
    await phone.screenshot({ path: "test-results/screenshots/mobile.png" });
    assert(await phone.evaluate(() => p.x > 75 && p.y < 220 && touchHeld("right") && touchHeld("jump")));
    await multi("touchEnd", []);
    await phone.waitForTimeout(100);
    assert(await phone.evaluate(() => fingers.size === 0));
    await phone.evaluate(() => {
      save.weapon = 2;
      start(0);
    });
    await phone.waitForTimeout(100);
    await tap(474, 289);
    await phone.waitForFunction(() => mobs[0].hp === 7, undefined, { timeout: 2000 });
    await phone.waitForFunction(() => mobs[0].dead, undefined, { timeout: 2500 });
    assert(await phone.evaluate(() => save.autoFire && save.quality === 2));
    await phone.evaluate(() => start(0));
    await phone.waitForTimeout(100);
    await tap(539, 289);
    await phone.waitForFunction(() => p.y < 193, undefined, {timeout: 1100});
    await tap(await phone.evaluate(()=>canFull()?485:520),15);
    await phone.waitForFunction(() => lastScreen === "pause");
    await phone.close();
    assert.deepEqual(errors, []);
    console.log("Browser checks passed");
  } finally {
    await browser.close();
  }
})();
