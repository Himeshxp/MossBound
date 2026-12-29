// Local integration test. No external requests, credentials, or real player data.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {chromium}=require("playwright-core");
const config=require("./account-config.js");

(async()=>{
  const {handle}=await import("./server/account.mjs");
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
    return handle(new Request(config.production+"/api/account",{
      method:"POST",headers:{origin,authorization:"Bearer "+token},body:JSON.stringify(body)
    }),async t=>{
      if(t==="bad") throw Error();
      return {sub:t,exp:Date.now()/1000+60};
    },storage);
  }
  assert.equal((await call(config.local,"bad",{})).status,401);
  assert.equal((await call("https://example.org","a",{})).status,403);
  const android="https://appassets.androidplatform.net";
  const browser=await chromium.launch({channel:"chrome"});
  try{
    async function login(origin,guest=false,failFirst=false){
      const page=await browser.newPage({viewport:{width:576,height:324}});
      if(origin===android) await page.addInitScript(()=>{
        window.StompwoodLogin={
          signIn(){window.stompwoodLoginResult("a","")},
          signOut(){}
        };
      });
      page.setDefaultTimeout(4500);
      page.on("pageerror",err=>console.error(err.message));
      await page.route("**/*",async route=>{
        const req=route.request(),url=new URL(req.url());
        if(url.pathname.endsWith("/phaser.min.js"))return route.fulfill({path:"node_modules/phaser/dist/phaser.min.js",contentType:"text/javascript"});
        if(url.hostname==="accounts.google.com")return route.fulfill({contentType:"text/javascript",body:
          'window.google={accounts:{id:{initialize(o){this.options=o},renderButton(el){el.textContent="Mock Google";el.onclick=()=>this.options.callback({credential:"a"})},disableAutoSelect(){}}}}'});
        if(url.pathname==="/api/account"){
          if(req.method()==="OPTIONS"){
            const r=await handle(new Request(url,{method:"OPTIONS",headers:{origin}}));
            return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers)});
          }
          const token=failFirst?"bad":req.headers().authorization.split(" ")[1];
          failFirst=false;
          const r=await call(origin,token,req.postDataJSON());
          return route.fulfill({status:r.status,headers:Object.fromEntries(r.headers),body:await r.text()});
        }
        // These integration tests drive internal state in the development scripts.
        const path=(url.pathname.slice(1)||"index.html");
        if(url.origin!==origin || !/^[\w.-]+$/.test(path) || !fs.existsSync(path))return route.abort();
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
      if(origin===config.production) await page.evaluate(()=>{save.wallet=1000000;persist()});
      await page.mouse.click(288,267);
      if(origin===config.production){
        assert.match(await page.locator("#account p").textContent(),/0 coins/);
        if(failFirst){
          await page.locator(".google").click();
          await page.locator('h2[aria-label="SIGN-IN FAILED"]').waitFor();
          assert.equal(await page.evaluate(()=>cloudSave.active),false);
        }
      }
      await page.locator(".google").click();
      await page.waitForFunction(()=>cloudSave.label==="SAVED");
      await page.locator('h2[aria-label="SIGNED IN"]').waitFor({state:"attached"});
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
    const prod=await login(config.production,false,true);
    assert.equal(await prod.evaluate(()=>save.wallet),0);
    await prod.evaluate(()=>{
      state="quests";
      collectQuest("d_login",100);
      start(0);
      trackQuest({type:"coin"});
      earn(1);
      state="profile";
      saveRun();
    });
    await prod.waitForFunction(()=>cloudSave.label==="SAVED");
    assert.equal(rows.get("accountsa").data.wallet,26);
    await prod.evaluate(()=>{save.wallet=1000000;persist()});
    await prod.waitForFunction(()=>cloudSave.label==="SAVE REJECTED");
    assert.equal(rows.get("accountsa").data.wallet,26);
    const clean=structuredClone(rows.get("accountsa").data);
    delete clean._ledger;
    // Simulate a pre-update account with an existing, legitimate 250 coins.
    const old={...clean,wallet:250};
    rows.set("accountslegacy",{etag:"1",data:old});
    const write=(save,operations=[],version="1",action="write")=>
      call(config.production,"legacy",{action,save,operations,version});
    const forged={...old,wallet:1000000,_ledger:{budget:1000000}};
    assert.equal((await write(forged)).status,422);
    assert.equal((await write(forged,[],"1","reset")).status,422);
    assert.equal((await call(config.production,"new",{action:"write",save:forged,version:null})).status,422);
    assert.equal((await write({...old,owned:[...old.owned,"weapon3"]})).status,422);
    for(const change of [
      {mastery:{0:2900}}, {open:12}, {prestige:{0:3}}, {badge:{id:0,index:0}},
      {guardianHistory:{defeated:["warden"]}},
      {owned:[...old.owned,"skin:0:2"]}, {skin:2}, {outfits:{0:2}}
    ]) assert.equal((await write({...old,...change})).status,422);
    const ready={...old,mastery:{...old.mastery,0:398},owned:[...old.owned,"skin1"]};
    rows.set("accountsskins",{etag:"1",data:ready});
    const unlock={...ready,mastery:{...ready.mastery,0:400},owned:[...ready.owned,"skin:0:2"],
      skin:2,outfits:{0:2},badge:{id:0,index:0}};
    const claimSkin=save=>call(config.production,"skins",{action:"write",version:"1",save,
      operations:[["stage",0,0,"start",0,0],["event",{type:"kill"}]]});
    assert.equal((await claimSkin({...unlock,owned:[...unlock.owned,"skin:0:3"]})).status,422);
    assert.equal((await claimSkin(unlock)).status,200);
    assert(rows.get("accountsskins").data.owned.includes("skin1"));
    rows.set("accountscampaign",{etag:"1",data:old});
    const stages=Array.from({length:13},(_,i)=>[
      ["stage",0,i,i?"next":"start",0,0],
      ...(i===12?[["event",{type:"boss"}]]:[]),
      ["event",{type:"clear"}]
    ]).flat();
    const victory={...old,open:12,prestige:{0:0},mastery:{...old.mastery,0:290},
      guardianHistory:{defeated:["ashKing"]}};
    const campaign=operations=>call(config.production,"campaign",{action:"write",version:"1",save:victory,operations});
    assert.equal((await campaign(stages.filter(op=>op[1]?.type!=="boss"))).status,422);
    assert.equal((await campaign(stages)).status,200);
    assert.equal((await write({...old,wallet:275},[["claim","d_login"]])).status,422);
    assert.equal((await write(forged,[["stage",0,0,"start"],["event",{type:"coin"}],["earn",1,0,999750]])).status,422);
    assert.equal(rows.get("accountslegacy").data.wallet,250);
    const pack={...old,reserved:"double",wallet:230};
    assert.equal((await write(pack,[["pack","double"]])).status,200);
    assert.equal((await write(pack,[["pack","double"]])).status,409);
    assert.equal(rows.get("accountslegacy").data.wallet,230);
    const rich={...clean,wallet:25000};
    rows.set("accountslegacy",{etag:"3",data:rich});
    const bought=structuredClone(rich);
    bought.owned.push("hero3","weapon0");
    bought.training[3]=[1,0,0,0];
    bought.fireRanks[0]=1;
    bought.upgrades[0]=1;
    bought.wallet-=2750+2000+300+325+350;
    const order=[["hero",3],["weapon",0],["train",3,0],["tune",0,0],["upgrade",0]];
    assert.equal((await write({...bought,wallet:25000},order,"3")).status,422);
    assert.equal((await write(bought,order,"3")).status,200);
    const leg=[0,1,2,3].flatMap(i=>[
      ["stage",5,i,i?"next":"start"],
      ...(i===3?[["event",{type:"boss"}],["earn",100,0,100]]:[]),
      ["event",{type:"clear"}]
    ]);
    bought.mastery[0]+=110;
    assert.equal((await write({...bought,wallet:bought.wallet+100},leg,"4")).status,200);
    const bank=[["event",{type:"bank"}],["bank",1]];
    assert.equal((await write({...bought,wallet:bought.wallet+300},bank,"5")).status,200);
    assert.equal((await write({...bought,wallet:bought.wallet+500},bank,"6")).status,422);
    const burst=Array.from({length:10},()=>[["stage",3,12,"start"],
      ["event",{type:"boss"}],["earn",100,3,225]]).flat();
    assert.equal((await write({...bought,wallet:bought.wallet+2550},burst,"6")).status,422);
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
    const phone=await login(android);
    assert.equal(await phone.evaluate(()=>save.wallet),26);
    await phone.evaluate(()=>{save.player="PHONE";persist()});
    await phone.waitForFunction(()=>cloudSave.label==="SAVED");
    const web=await login(config.production);
    assert.equal(await web.evaluate(()=>save.player),"PHONE");
    const version=rows.get("accountsa").etag;
    await openReset(guest);
    await Promise.all([guest.waitForEvent("load"),guest.mouse.click(395,248)]);
    await guest.waitForFunction(()=>lastScreen==="agreement");
    assert.equal(await guest.evaluate(()=>localStorage.getItem("mossbound")),null);
    assert.equal(rows.get("accountsa").etag,version);
    console.log("Account sync, restore, conflicts, cancellation and isolated cloud and guest resets passed");
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
