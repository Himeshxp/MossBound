const fs=require('node:fs');
const target='.local-android/assets/';
fs.cpSync('dist',target,{recursive:true});
fs.copyFileSync('node_modules/phaser/dist/phaser.min.js',target+'phaser.min.js');
fs.copyFileSync('node_modules/phaser/LICENSE.md',target+'phaser-license.txt');
function patch(name,from,to){
 const src=fs.readFileSync(target+name,'utf8');
 if(!src.includes(from))throw Error(name);
 fs.writeFileSync(target+name,src.replace(from,to));
}
patch('index.html','https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/','');
patch('account.js','Google sign-in is available on the game website and 127.0.0.1:5500.','Android saves on this phone. For Google cloud saves, play at stompwood.vercel.app in a browser.');
patch('settings.js','Google sign-in is optional.','This offline app saves locally. Google sign-in is web only.');
patch('settings.js','Opening Account loads','On the website, opening Account loads');
patch('settings.js','Vercel hosts the website and Neon stores cloud saves. The game loads Phaser from jsDelivr.', 'This app runs offline. The web game uses Vercel, Neon and jsDelivr.');
