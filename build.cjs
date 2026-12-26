// Stage only runtime scripts and audio for Netlify, even on a developer machine.
const fs = require("node:fs");
const html = fs.readFileSync("index.html", "utf8")
  .replace(/    <!-- local tools -->[\s\S]*?<!-- end local tools -->\r?\n/, "");
fs.mkdirSync("dist", { recursive: true });
for (const [, file] of html.matchAll(/<script src="([\w-]+\.js)"/g)) {
  fs.copyFileSync(file, "dist/" + file);
}
fs.cpSync("sound_effects", "dist/sound_effects", { recursive: true });
fs.writeFileSync("dist/index.html", html);
