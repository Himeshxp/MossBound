import {neon} from "@neondatabase/serverless";
import {randomUUID} from "node:crypto";

let db;
async function connect(){
  const sql=neon(process.env.DATABASE_URL);
  await sql`CREATE TABLE IF NOT EXISTS stompwood_saves (
    namespace text NOT NULL, player_id text NOT NULL, data jsonb NOT NULL,
    etag text NOT NULL, PRIMARY KEY(namespace,player_id))`;
  return sql;
}
export function accountStore({name}){
  async function connection(){
    db??=connect().catch(error=>{db=null;throw error});
    return db;
  }
  return {
    async getWithMetadata(key){
      const sql=await connection();
      const [row]=await sql`SELECT data, etag FROM stompwood_saves
        WHERE namespace=${name} AND player_id=${key}`;
      return row;
    },
    async setJSON(key,data,{onlyIfNew,onlyIfMatch}){
      const sql=await connection(), etag=randomUUID(), payload=JSON.stringify(data);
      const rows=onlyIfNew
        ? await sql`INSERT INTO stompwood_saves(namespace,player_id,data,etag)
           VALUES (${name},${key},${payload}::jsonb,${etag}) ON CONFLICT DO NOTHING RETURNING etag`
        : await sql`UPDATE stompwood_saves SET data=${payload}::jsonb,etag=${etag}
           WHERE namespace=${name} AND player_id=${key} AND etag=${onlyIfMatch} RETURNING etag`;
      return {modified:rows.length===1,etag};
    }
  };
}
