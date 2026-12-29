const fs=require('node:fs');
const target='.local-android/assets/';
require('../build.cjs')(target,true);
fs.copyFileSync('node_modules/phaser/dist/phaser.min.js',target+'phaser.min.js');
fs.copyFileSync('node_modules/phaser/LICENSE.md',target+'phaser-license.txt');
function patch(name,from,to){
 const src=fs.readFileSync(target+name,'utf8');
 if(!src.includes(from))throw Error(name);
 fs.writeFileSync(target+name,src.replace(from,to));
}
patch('index.html','https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/','');
patch('index.html','<title>Stompwood</title>', `<title>Stompwood</title>
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' https://stompwood.vercel.app/api/account; frame-src 'none'; object-src 'none'; base-uri 'none'">`);
