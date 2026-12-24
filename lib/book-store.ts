import "server-only";
import { Pool } from "pg";
import { connectionConfig } from "../db/supabase-config.mjs";
import { createBookService } from "./book-service";
let pool: Pool | undefined;
export const books = createBookService(async (owner, run) => {
 if(!process.env.DATABASE_URL) throw new Error("Book storage is not configured.");
 pool ??= new Pool({...connectionConfig(process.env.DATABASE_URL,"learning_space_app"),max:3,idleTimeoutMillis:60000,keepAlive:true});
 const c=await pool.connect();
 try {await c.query('BEGIN');await c.query("SELECT set_config('app.user_id',$1,true)",[owner]);const result=await run(c);await c.query('COMMIT');return result;}
 catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}
});
