const fs=require("node:fs");
const assert=require("node:assert/strict");
const {chromium}=require("playwright-core");
(async()=>{
  const browser=await chromium.launch({channel:"chrome"});
  try{
    for(const dir of ["dist",".local-android/assets"]){
      const apk=dir!=="dist";
      if(apk && !process.argv.includes("--android")) continue;
      const page=await browser.newPage({viewport:{width:576,height:324}});
      page.setDefaultTimeout(4500);
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      if(apk) await page.addInitScript(()=>{
        window.StompwoodDisplay={isFullscreen:()=>true};
        window.StompwoodLogin={signIn:()=>window.stompwoodLoginResult("","cancel")};
      });
      const origin=apk?"https://appassets.androidplatform.net":"https://stompwood.vercel.app";
      await page.route("**/*",route=>{
        const url=new URL(route.request().url());
        if(url.hostname==="cdn.jsdelivr.net") return route.fulfill({path:"node_modules/phaser/dist/phaser.min.js"});
        if(url.hostname==="accounts.google.com") return route.fulfill({contentType:"application/javascript",body:
          'window.google={accounts:{id:{initialize(){},renderButton(el){el.textContent="Mock Google"}}}}'});
        const file=dir+"/"+(decodeURIComponent(url.pathname.slice(1))||"index.html");
        return url.origin===origin&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
      });
      await page.goto(origin);
      await page.waitForSelector("#launch",{state:"detached"});
      assert(await page.evaluate(()=>typeof save==="undefined" && typeof walletEvent==="undefined" &&
        typeof grantTestCoins==="undefined" && typeof start==="undefined" && typeof cloudSave==="undefined"));
      assert(!fs.readdirSync(dir).some(file=>file.endsWith(".map")||["game.js","economy.js","debug.local.js"].includes(file)));
      for(const [x,y] of [[188,268],[388,268],[437,264],[288,267]]){
        await page.mouse.click(x,y);
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      }
      await page.locator("#account[open] .google").getByText(apk?"Sign in with Google":"Mock Google").waitFor();
      if(apk) await page.locator(".google button").click();
      await page.locator(".close").click();
      assert.deepEqual(errors,[]);
      console.log(dir,"startup, menu, profile, account dialog and private scope passed");
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
