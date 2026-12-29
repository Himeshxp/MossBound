const fs=require("node:fs");
const {transformSync}=require("esbuild");
const {createHash}=require("node:crypto");
const path=require("node:path");

// Keep the classic script order, but give the shipped game one private scope.
function buildGame(target,android=false){
  const template=fs.readFileSync("index.html","utf8")
    .replace(/    <!-- local tools -->[\s\S]*?<!-- end local tools -->\r?\n/,"");
  const tag=/<script src="([\w-]+\.js)"><\/script>/g;
  const files=Array.from(template.matchAll(tag),match=>match[1]);
  const source=files.map(file=>{
    let code=fs.readFileSync(file,"utf8");
    if(file==="account-config.js" && !android && process.env.VERCEL_PROJECT_PRODUCTION_URL){
      const origin=new URL("https://"+process.env.VERCEL_PROJECT_PRODUCTION_URL).origin;
      code=code.replace("https://stompwood.vercel.app",origin);
    }
    if(!android && file==="settings.js"){
      code=code.replace("Vercel hosts the website and Neon stores cloud saves.", "Vercel hosts the site and counts visits with Web Analytics. Neon stores cloud saves.");
    }
    if(android && file==="settings.js"){
      code=code.replace("Opening Account loads the Google sign-in service.", "Sign in with Google opens the Android account picker.")
        .replace("Vercel hosts the website and Neon stores cloud saves. The game loads Phaser from jsDelivr.", "Guest play works offline. Cloud saves use Vercel and Neon.");
    }
    return code;
  }).join("\n;\n");
  const {code}=transformSync("(()=>{\n"+source+"\n})();",{
    minify:true, target:"es2020", sourcemap:false, legalComments:"none",
    define:{module:"undefined",grantTestCoins:"undefined"}
  });
  const name="stompwood-"+createHash("sha256").update(code).digest("hex").slice(0,12)+".js";
  let first=true;
  const analytics=android ? "" : `
  <script>
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  </script>
  <script defer src="/_vercel/insights/script.js"></script>`;
  const html=template.replace("</title>","</title>"+analytics).replace(tag,()=>{
    if(!first) return "";
    first=false;
    return '<script src="'+name+'"></script>';
  });
  fs.mkdirSync(target,{recursive:true});
  fs.writeFileSync(path.join(target,name),code);
  fs.cpSync("sound_effects",path.join(target,"sound_effects"),{recursive:true});
  fs.mkdirSync(path.join(target,"art"),{recursive:true});
  fs.copyFileSync("art/icon.png",path.join(target,"art/icon.png"));
  fs.writeFileSync(path.join(target,"index.html"),html);
  // Don't leave previous builds' readable game scripts in the publish directory.
  for(const file of fs.readdirSync(target)){
    if(files.includes(file)||(/^stompwood-[a-f0-9]{12}\.js$/.test(file)&&file!==name))
      fs.unlinkSync(path.join(target,file));
  }
}
if(require.main===module) buildGame("dist");
module.exports=buildGame;
