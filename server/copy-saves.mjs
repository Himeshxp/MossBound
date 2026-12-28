import {isDeepStrictEqual} from "node:util";

// Re-running a transfer must never replace progress already saved on Vercel.
export async function copySaves(source,target){
  let copied=0, matched=0, conflicts=0;
  for(const {key} of (await source.list()).blobs){
    const data=await source.get(key,{type:"json"});
    if(!data || !Number.isSafeInteger(data.wallet) || data.wallet<0) throw Error("Unexpected profile format");
    const result=await target.setJSON(key,data,{onlyIfNew:true});
    const saved=await target.getWithMetadata(key);
    if(!isDeepStrictEqual(saved?.data,data)){
      if(result.modified) throw Error("Save verification failed. Keep the original store.");
      conflicts++;
    }else if(result.modified) copied++;
    else matched++;
  }
  return {copied,matched,conflicts};
}
