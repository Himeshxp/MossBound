// Local integration test. No external requests, credentials, or real player data.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium}=require("playwright-core");
const config=require("./account-config.js");

(async()=>{
  const {handle}=await import("./netlify/functions/account.mjs");
  const rows=new Map();
  const storage=({name})=>({
    getWithMetadata:key=>rows.get(name+key),
    setJSON(key,data,options){
      const old=rows.get(name+key);
      if(options.onlyIfNew ? old : old?.etag!==options.onlyIfMatch) return {modified:false};
      const etag=String(Number(old?.etag||0)+1);
      rows.set(name+key,{data,etag});
      return {modified:true,etag};
    }
  });
  async function call(origin,token,body){
    return handle(new Request(config.production+"/.netlify/functions/account",{
      method:"POST",headers:{origin,authorization:"Bearer "+token},body:JSON.stringify(body)
    }),async t=>{
      if(t==="bad") throw Error();
      return {sub:t,exp:Date.now()/1000+60};
    },storage);
  }
  assert.equal((await call(config.local,"bad",{})).status,401);
  assert.equal((await call("https://example.org","a",{})).status,403);
  const browser=await chromium.launch({channel:"chrome"});
  try{
    async function login(origin,guest=false){
      const page=await browser.newPage({viewport:{width:576,height:324}});
      page.setDefaultTimeout(4500);
      page.on("pageerror",err=>console.error(err.message));
      await page.route("**/*",async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.pathname.endsWith("/phaser.min.js"))return route.fulfill({path:"node_modules/phaser/dist/phaser.min.js",contentType:"text/javascript"});
        if(url.hostname==="accounts.google.com")return route.fulfill({contentType:"text/javascript",body:
          'window.google={accounts:{id:{initialize(o){this.options=o},renderButton(el){el.textContent="Mock Google";el.onclick=()=>this.options.callback({credential:"a"})},disableAutoSelect(){}}}}'});
        if(url.pathname==="/.netlify/functions/account"){
          const r=await call(origin,req.headers().authorization.split(" ")[1],req.postDataJSON());
          return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()});
        }
        const path=(origin===config.local?"":"dist/")+(url.pathname.slice(1)||"index.html");
        if(url.origin!==origin || !/^[\w.-]+$/.test(path.replace(/^dist\//,"")) || !fs.existsSync(path))return route.abort();
        await route.fulfill({path});
      });
      await page.goto(origin);
      await page.waitForFunction(()=>typeof lastScreen!=="undefined"&&lastScreen==="agreement");
      if(guest){
        await page.mouse.click(501,151);
        await page.waitForFunction(()=>termsIndex===1);
        await page.mouse.click(75,151);
        await page.waitForFunction(()=>termsIndex===0 && !agreed);
      }
      await page.mouse.click(188,268);
      await page.waitForFunction(()=>agreed&&buttons.filter(b=>b.option).length===4);
      await page.mouse.click(388,268);
      await page.waitForFunction(()=>lastScreen==="menu");
      // Fresh clones don't include the private debug script.
      if(origin===config.local && !fs.existsSync("debug.local.js")){
        await page.evaluate(()=>{save.wallet=1000000;persist()});
      }
      await page.mouse.click(437,264);
      await page.waitForFunction(()=>lastScreen==="profile");
      if(guest) return page;
      await page.mouse.click(288,267);
      await page.locator(".google").click();
      await page.waitForFunction(()=>cloudSave.label==="SAVED");
      await page.locator(".close").click();
      return page;
    }
    const first=await login(config.local);
    assert.equal(await first.evaluate(()=>save.wallet),1000000);
    const stale=await login(config.local);
    await first.evaluate(()=>{equipWeapon(3)});
    await first.waitForFunction(()=>cloudSave.label==="SAVED");
    const second=await login(config.local);
    assert.deepEqual(await second.evaluate(()=>[save.wallet,save.weapon,save.owned.includes("weapon3")]),[985000,3,true]);
    await stale.evaluate(()=>equipWeapon(2));
    await stale.waitForFunction(()=>cloudSave.label==="SAVE CONFLICT");
    assert.equal(rows.get("test-accountsa").data.wallet,985000);
    const prod=await login(config.production);
    assert.equal(await prod.evaluate(()=>save.wallet),0);
    assert.equal((await (await call(config.local,"b",{action:"read"})).json()).save,null);
    async function openReset(page){
      await page.mouse.click(440,49);
      await page.waitForFunction(()=>lastScreen==="reset");
    }
    const guestSave=await second.evaluate(()=>localStorage.mossbound);
    await openReset(second);
    await second.mouse.click(181,248);
    await second.waitForFunction(()=>lastScreen==="profile");
    assert.equal(rows.get("test-accountsa").data.wallet,985000);
    await openReset(second);
    await second.mouse.click(395,248);
    await second.waitForFunction(()=>lastScreen==="profile");
    assert.equal(await second.evaluate(()=>localStorage.mossbound),guestSave);
    const restored=await login(config.local);
    assert.deepEqual(await restored.evaluate(()=>[save.wallet,save.weapon,save.owned.includes("weapon3")]),[0,null,false]);
    const guest=await login(config.production,true);
    const version=rows.get("accountsa").etag;
    await openReset(guest);
    await Promise.all([guest.waitForEvent("load"),guest.mouse.click(395,248)]);
    await guest.waitForFunction(()=>lastScreen==="agreement");
    assert.equal(await guest.evaluate(()=>localStorage.getItem("mossbound")),null);
    assert.equal(rows.get("accountsa").etag,version);
    console.log("Account sync, restore, conflicts, cancellation and isolated cloud and guest resets passed");
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
