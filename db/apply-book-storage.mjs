import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {connectionConfig,supabaseUrl} from './supabase-config.mjs';
process.loadEnvFile('.env.local');
const c=new pg.Client(connectionConfig(supabaseUrl('postgres',process.env.SUPABASE_DB_PASSWORD),'postgres'));
try{
 await c.connect();
 const installed=(await c.query("SELECT 1 FROM information_schema.columns WHERE table_schema='learning_space' AND table_name='exports' AND column_name='pdf_data'")).rows.length;
 if(!installed)await c.query(await readFile(new URL('./migrations/004_pdf_data.sql',import.meta.url),'utf8'));
 const check=(await c.query("SELECT has_column_privilege('learning_space_app','learning_space.exports','pdf_data','SELECT,INSERT,UPDATE') AS allowed")).rows[0];
 if(!check.allowed)throw new Error('Restricted role missing PDF permissions');
 console.log('Private PDF storage migration installed; restricted role permissions checked. No existing books or accounts changed.');
}catch(e){console.error('Book migration failed; check administrator connection privately. Code: '+(e.code??'unknown'));process.exitCode=1;}
finally{await c.end().catch(()=>{});}
