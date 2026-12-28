// Stage only public game files, even on a developer machine.
const fs = require("node:fs");
const html = fs.readFileSync("index.html", "utf8")
  .replace(/    <!-- local tools -->[\s\S]*?<!-- end local tools -->\r?\n/, "");
fs.mkdirSync("dist", { recursive: true });
for (const [, file] of html.matchAll(/<script src="([\w-]+\.js)"/g)) {
  fs.copyFileSync(file, "dist/" + file);
}
fs.cpSync("sound_effects", "dist/sound_effects", { recursive: true });
fs.mkdirSync("dist/art",{recursive:true});
fs.copyFileSync("art/icon.png","dist/art/icon.png");
const legacy=process.env.NETLIFY==="true" && !process.env.VERCEL;
const host=legacy?"stompwood.netlify.app":process.env.VERCEL_PROJECT_PRODUCTION_URL;
if(host){
  const file="dist/account-config.js";
  const config=fs.readFileSync(file,"utf8").replace("https://stompwood.vercel.app",new URL("https://"+host).origin);
  fs.writeFileSync(file,legacy?config.replace("/api/account","/.netlify/functions/account"):config);
}
if(legacy){
  const file="dist/settings.js";
  fs.writeFileSync(file,fs.readFileSync(file,"utf8").replace("Vercel hosts the website and Neon stores cloud saves.","Netlify hosts the website and stores cloud saves."));
}
fs.writeFileSync("dist/index.html", html);
