const {chromium}=require("playwright-core");

(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try{
   const page=await browser.newPage({viewport:{width:512,height:512}});
   await page.route("https://icon.local/*",r=>r.fulfill({path:"art/stompwood-logo.png"}));
   await page.setContent('<style>body{margin:0}img{width:120%;position:absolute;left:-10%;top:-10%}</style><img src="'+"https://icon.local/source.png"+'">');
   await page.screenshot({path:"art/icon.png"});
 }finally{await browser.close()}
})();
