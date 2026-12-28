import {getStore} from "@netlify/blobs";
import {accountStore} from "./storage.mjs";
import {copySaves} from "./copy-saves.mjs";

const {NETLIFY_SITE_ID:siteID,NETLIFY_AUTH_TOKEN:token,DATABASE_URL}=process.env;
if(!siteID || !token || !DATABASE_URL) throw Error("Missing migration environment variables");
const source=getStore({name:"accounts",siteID,token,consistency:"strong"});
const result=await copySaves(source,accountStore({name:"accounts"}));
console.log(result);
if(result.conflicts) throw Error("Conflicting saves left untouched. Reconcile before switching sites.");
