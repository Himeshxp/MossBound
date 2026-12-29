import { OAuth2Client } from "google-auth-library";
import config from "../account-config.js";
import {settle} from "../economy-server.mjs";

const google = new OAuth2Client(config.clientId);
const verify = async token => (await google.verifyIdToken({
  idToken:token, audience:config.clientId
})).getPayload();

function validSave(s) {
  const int=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
  const ranks=(list,n,max)=>Array.isArray(list)&&list.length===n&&list.every(v=>int(v,max));
  return s && typeof s.player==="string" && /^[A-Z0-9 -]{1,12}$/.test(s.player)
    && int(s.wallet,Number.MAX_SAFE_INTEGER) && int(s.open,12) && int(s.mode,4)
    && [0,3,4,5,6,7,8,9,10,11].includes(s.hero) && int(s.skin,3)
    && Array.isArray(s.owned) && s.owned.includes("hero"+s.hero)
    && (s.weapon===null || (int(s.weapon,5)&&s.owned.includes("weapon"+s.weapon)))
    && ranks(s.fireRanks,6,5) && ranks(s.upgrades,15,3)
    && Array.isArray(s.weaponRanks)&&s.weaponRanks.length===6&&s.weaponRanks.every(row=>ranks(row,3,5))
    && s.training && Object.values(s.training).every(row=>ranks(row,4,3))
    && Array.isArray(s.scores) && Array.isArray(s.records) && Array.isArray(s.storedItems)
    && (!s.run || (int(s.run.level,12)&&s.run.stats&&int(s.run.mode,1)));
}

export async function handle(req, authenticate=verify, storeFactory, production=config.production) {
  const origin=req.headers.get("origin");
  const local=origin===config.local;
  const android=origin==="https://appassets.androidplatform.net";
  if (!local && !android && origin!==production) return new Response(null,{status:403});
  const headers={
    "Access-Control-Allow-Origin":origin,"Vary":"Origin","Cache-Control":"no-store",
    "Access-Control-Allow-Headers":"Authorization, Content-Type",
    "Access-Control-Allow-Methods":"POST, OPTIONS"
  };
  const send=(status,data={})=>Response.json(data,{status,headers});
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers});
  if(req.method!=="POST") return send(405);
  const token=req.headers.get("authorization")?.match(/^Bearer ([^ ]+)$/)?.[1];
  if(!token || token.length>8192) return send(401);
  let user;
  try { user=await authenticate(token); } catch { return send(401); }
  if(!user?.sub || user.exp<=Date.now()/1000) return send(401);
  const raw=await req.text();
  if(raw.length>256000) return send(413);
  let body;
  try { body=JSON.parse(raw); } catch { return send(400); }
  const key=user.sub;
  try {
    const store=storeFactory({name:local?"test-accounts":"accounts",consistency:"strong"});
    const row=await store.getWithMetadata(key,{type:"json"});
    if(body?.action==="read"){
      const profile=row?{...row.data}:null;
      if(profile) delete profile._ledger;
      return send(200,{id:key,account:user.email||user.name||"Google player",
        version:row?.etag??null,save:profile});
    }
    const reset=body?.action==="reset";
    if((body?.action!=="write" && !reset) || !validSave(body.save) || (!local && body.save.testGrant)) return send(400);
    if(body.version!==(row?.etag??null)) return send(409);
    const options=body.version===null ? {onlyIfNew:true} : {onlyIfMatch:body.version};
    if(!options.onlyIfNew && (typeof body.version!=="string" || !body.version || body.version==="*")) return send(400);
    let next=body.save;
    if(!local){
      try { next=settle(row?.data,body.save,body.operations??[],reset); }
      catch { return send(422); }
    }
    const result=await store.setJSON(key,next,options);
    return result.modified ? send(200,{version:result.etag}) : send(409);
  } catch { return send(503); }
}
