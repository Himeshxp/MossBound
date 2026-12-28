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
const host=process.env.VERCEL_PROJECT_PRODUCTION_URL;
if(host){
  const file="dist/account-config.js";
  const config=fs.readFileSync(file,"utf8").replace("https://stompwood.vercel.app",new URL("https://"+host).origin);
  fs.writeFileSync(file,config);
}
fs.writeFileSync("dist/index.html", html);
