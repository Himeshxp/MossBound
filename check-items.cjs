require("node:fs").mkdirSync("test-results/screenshots",{recursive:true});
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const page=await browser.newPage({viewport:{width:576,height:324},hasTouch:true});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.route("**/phaser.min.js",route=>route.fulfill({path:"node_modules/phaser/dist/phaser.min.js",contentType:"text/javascript"}));
    await page.goto(require("url").pathToFileURL("index.html").href);
    const screen=async name=>page.waitForFunction(s=>typeof lastScreen!=="undefined" && lastScreen===s && buttons.length,name,{timeout:3000});
    await screen("agreement");
    await page.touchscreen.tap(188,268);
    await page.waitForFunction(()=>agreed && buttons.filter(b=>b.option).length===4);
    await page.touchscreen.tap(388,268);
    await screen("menu");
    await page.evaluate(()=>{save.wallet=10000});
    const shopOnly=process.argv.includes("--shop-only");
    if(!shopOnly) {
      await page.evaluate(()=>{save.autoFull=false;start(0);state="pause"});
      await screen("pause");
      assert.equal(await page.evaluate(()=>buttons.filter(b=>b.option).length),5);
    }
    if (shopOnly) await page.touchscreen.tap(48,76);
    else await page.evaluate(()=>state="shop");
    await screen("shop");
    await page.mouse.click(288,87);
    await screen("shop");
    await page.waitForTimeout(100);
    await page.screenshot({path:"test-results/screenshots/gear-tab.png"});
    await page.touchscreen.tap(151,144);
    await screen("itemDetail");
    assert.equal(await page.evaluate(()=>inspected),"shield");
    await page.keyboard.press("Escape");
    await screen("shop");
    for(let i=0;i<7;i++) await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await screen("itemDetail");
    assert.equal(await page.evaluate(()=>inspected),"magnet");
    await page.evaluate(()=>{
      window.testPad={mapping:"standard",axes:[0,0],buttons:[]};
      Object.defineProperty(navigator,"getGamepads",{value:()=>[window.testPad]});
    });
    const press=async i=>page.evaluate(async i=>{
      window.testPad.buttons[i]={pressed:true};
      readPad();
      window.testPad.buttons[i].pressed=false;
      readPad();
    },i);
    await press(1);
    await screen("shop");
    for(let i=0;i<9;i++) await press(15);
    await press(0);
    await screen("itemDetail");
    assert.equal(await page.evaluate(()=>inspected),"freeze");
    await page.evaluate(()=>{state="shop";shopPage=2;gearPage=0});
    await screen("shop");
    const wallet=await page.evaluate(()=>save.wallet);
    await page.screenshot({path:"test-results/screenshots/item-gear.png"});
    await page.mouse.click(151,144);
    await screen("itemDetail");
    await page.screenshot({path:"test-results/screenshots/item-detail.png"});
    assert.deepEqual(await page.evaluate(()=>[inspected,save.wallet,save.upgrades[0]]),["shield",wallet,0]);
    await page.keyboard.press("Escape");
    await screen("shop");
    await page.mouse.dblclick(151,214);
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(()=>save.upgrades[0]),1);
    assert.equal(await page.evaluate(()=>save.wallet),wallet-365);
    for(let i=0;i<5;i++) {
      assert.equal(await page.evaluate(()=>gearPage),i);
      await page.touchscreen.tap(510,177);
      await page.waitForTimeout(65);
    }
    await page.touchscreen.tap(151,144);
    await screen("itemDetail");
    await page.mouse.dblclick(287,270);
    assert.deepEqual(await page.evaluate(()=>[save.wallet,save.reserved]),[wallet-625,"shield"]);
    await page.reload();
    await screen("menu");
    assert.deepEqual(await page.evaluate(()=>[save.upgrades[0],save.reserved,save.wallet]),[1,"shield",wallet-625]);
    if(shopOnly) {
      // A second purchase stows the first. Switching and removing are free.
      await page.touchscreen.tap(44,80);
      await screen("shop");
      await page.touchscreen.tap(288,87);
      await screen("shop");
      await page.touchscreen.tap(510,177);
      await page.waitForFunction(()=>gearPage===1);
      await page.waitForTimeout(80);
      await page.touchscreen.tap(151,144);
      await screen("itemDetail");
      await page.mouse.dblclick(286,270);
      assert.deepEqual(await page.evaluate(()=>[save.reserved,save.storedItems,save.wallet]),["medkit",["shield"],wallet-705]);
      await page.waitForTimeout(360);
      await page.touchscreen.tap(286,270);
      assert(await page.evaluate(()=>!save.reserved && save.storedItems.includes("medkit")));
      await page.keyboard.press("Escape");
      await screen("shop");
      await page.touchscreen.tap(66,177);
      await page.waitForFunction(()=>gearPage===0);
      await page.waitForTimeout(80);
      await page.touchscreen.tap(151,144);
      await screen("itemDetail");
      await page.waitForTimeout(360);
      await page.touchscreen.tap(286,270);
      await page.reload();
      await screen("menu");
      assert.deepEqual(await page.evaluate(()=>[save.reserved,save.storedItems,save.wallet]),["shield",["medkit"],wallet-705]);
      await page.evaluate(()=>{
        const saved=JSON.parse(localStorage.mossbound);
        delete saved.storedItems;
        saved.upgrades=[2,3,1,2,1,3];
        localStorage.mossbound=JSON.stringify(saved);
      });
      await page.reload();
      await screen("menu");
      assert.deepEqual(await page.evaluate(()=>["speed","jump","feather","armor"].map(k=>save.upgrades[gearKeys.indexOf(k)])),[3,3,3,2]);
      const checked=await page.evaluate(()=>{
        state="itemDetail";
        return Object.keys(items).map(k=>{
          inspected=k;
          delete save.reserved;
          const price=pickupPrice(k);
          save.wallet=price-1;
          buyPickup(k);
          if(save.reserved || save.wallet!==price-1) return false;
          save.wallet=price*2;
          buyPickup(k);
          buyPickup(k);
          const saved=JSON.parse(localStorage.mossbound);
          return saved.reserved===k && saved.wallet===price;
        });
      });
      assert.deepEqual(checked,Array(13).fill(true));
      assert.deepEqual(errors,[]);
      console.log("Shop UI, purchases and save checks passed");
      return;
    }
    await page.evaluate(()=>{save.autoFull=false;save.mode=3;start(0)});
    await screen("play");
    assert.deepEqual(await page.evaluate(()=>[save.reserved,!!effects.shield]),["shield",false]);
    await page.evaluate(()=>{save.mode=0;start(0);save.showFPS=true});
    await page.waitForFunction(()=>effects.shield===13 && fpsValue>0);
    assert.equal(await page.evaluate(()=>save.reserved),undefined);
    await page.evaluate(()=>{
      state="play";
      for(const k of Object.keys(items)) activateItem(k);
    });
    await screen("play");
    await page.waitForTimeout(200);
    await page.screenshot({path:"test-results/screenshots/item-effects.png"});
    assert.deepEqual(errors,[]);
    console.log("Item browser checks passed");
  } finally {await browser.close();}
})();
