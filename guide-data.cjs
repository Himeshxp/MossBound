const fs=require('node:fs'),e=require('./economy.js');
const {questCatalog,questNames}=new Function(fs.readFileSync('quests.js','utf8')+';return {questCatalog,questNames}')();
const pretty=s=>s.charAt(0)+s.slice(1).toLowerCase().replaceAll('hp','HP');
function table(label,head,rows){
 return '<details><summary>'+label+'</summary><table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('\n')+'</tbody></table></details>';
}
const tables=['daily','weekly','general'].map(p=>table(pretty(p.toUpperCase())+' quests',['Goal','Target','Coins'],questCatalog.filter(q=>q.period===p).map(q=>[pretty(questNames[q.id]),q.target,q.coins])));
tables.push(table('Heroes',['Hero','Passive','Coins'],Object.values(e.heroes).sort((a,b)=>a[2]-b[2]).map(([n,d,c])=>[pretty(n),pretty(d),c||'Free'])),
table('Weapons',['Weapon','Coins'],['Bat','Bow','Pistol','Sniper','Sword','Shotgun'].map((x,i)=>[x,e.weaponPrices[i]]).sort((a,b)=>a[1]-b[1])),
table('Items',['Item','Effect','Coins'],Object.entries(e.items).map(([k,[n,,,d]])=>[pretty(n),pretty(d),e.pickupPrice(k)])),
table('Gear upgrades',['Gear','Lv 1','Lv 2','Lv 3'],e.gearKeys.map((k,i)=>[pretty(e.items[k]?.[0]||k.toUpperCase()),...[0,1,2].map(r=>e.gearPrice(i,r))])));
const path='guide/index.html';
fs.writeFileSync(path,fs.readFileSync(path,'utf8').replace(/<!--tables-->[\s\S]*?<\/section>/,'<!--tables-->\n'+tables.join('\n')+'\n</section>'));
