// Explicit opt-in: creates two temporary .invalid profiles and cleans up only their UUIDs.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {connectionConfig,supabaseUrl} from '../db/supabase-config.mjs';
if(!process.argv.includes('--allow-hosted-test'))throw new Error('Pass --allow-hosted-test to create temporary profiles.');
process.loadEnvFile('.env.local');
const {encode}=createRequire(import.meta.url)('next-auth/jwt');
const c=new pg.Client(connectionConfig(supabaseUrl('postgres',process.env.SUPABASE_DB_PASSWORD),'postgres'));
const a=randomUUID(),b=randomUUID(),id=randomUUID(),secret=randomBytes(32).toString('hex'),base='http://127.0.0.1:3041';
let server;let browser;let count=0;
function pass(label){count++;console.log('PASS '+label);}
try{
 await c.connect();
 await c.query("INSERT INTO learning_space.users(id,email,name) VALUES($1,$2,'Book test A'),($3,$4,'Book test B')",[a,`book-${a}@example.invalid`,b,`book-${b}@example.invalid`]);
 server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3041'],{env:{...process.env,NEXTAUTH_URL:base,NEXTAUTH_URL_INTERNAL:base,NEXTAUTH_SECRET:secret},stdio:'ignore',windowsHide:true});
 for(let i=0;i<100;i++){try{await fetch(base+'/signin');break;}catch{await delay(100);}}
 const cookies=await Promise.all([a,b].map(async sub=>'next-auth.session-token='+await encode({secret,token:{sub,sessionVersion:1},maxAge:600})));
 async function req(url,who=0,body,origin=base){return fetch(base+url,{method:body?'POST':'GET',headers:{cookie:cookies[who],origin,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});}
 assert.equal((await fetch(base+'/api/books')).status,401);pass('anonymous book access denied');
 const outline={bookTitle:'Hosted test book',subtitle:'Private edition',estimatedTotalPages:5,tableOfContents:[{chapterNumber:1,chapterTitle:'First',estimatedPages:5,coreGoal:'Learn',sections:['Start'],prerequisiteConceptsCovered:[]}]};
 const markdown='## Chapter 1: First\n'+['I','II','III','IV'].map(p=>'### Part '+p+'\n'+('Practice learning. '.repeat(60))).join('\n');
 const payload={id,revision:0,topic:'Integration test',outline,chapters:[{chapterNumber:1,chapterTitle:'First',markdown}]};
 assert.equal((await req('/api/books',0,payload,'https://untrusted.invalid')).status,403);pass('cross-origin save denied');
 assert.equal((await req('/api/books',0,{...payload,chapters:[{chapterNumber:99,chapterTitle:'Wrong',markdown}]})).status,400);pass('invalid chapter mapping denied');
 let response=await req('/api/books',0,payload);assert.equal(response.status,200);assert.equal((await response.json()).revision,1);pass('book and chapter saved using restricted role');
 assert.equal((await req('/api/books/'+id,1)).status,404);assert.deepEqual(await (await req('/api/books',1)).json(),[]);pass('second user cannot list or open first user book');
 response=await req('/api/books',0,{...payload,revision:1});assert.equal(response.status,200);
 assert.equal((await req('/api/books',0,{...payload,revision:1})).status,409);pass('stale tab cannot overwrite newer revision');
 response=await req('/api/export-pdf',0,{bookId:id,revision:2,bookTitle:'Ignored',markdown:'Ignored'});assert.equal(response.status,200);const bytes=Buffer.from(await response.arrayBuffer());assert.equal(bytes.subarray(0,4).toString(),'%PDF');pass('real PDF rendered and saved before download');
 const book=await (await req('/api/books/'+id)).json();assert.equal(book.exports.length,1);
 const exportId=book.exports[0].id;
 response=await req('/api/books/exports/'+exportId);assert.equal(response.status,200);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
 assert.equal((await req('/api/books/exports/'+exportId,1)).status,404);pass('stored PDF round-trip and cross-user download denial');
 const libraryHtml=await (await req('/my-books')).text();
 assert.match(libraryHtml,new RegExp('href="/my-books/'+id+'"'));
 const readerHtml=await (await req('/my-books/'+id)).text();
 assert.match(readerHtml,/Download PDF/);assert.match(readerHtml,/<h3>Part I<\/h3>/);
 assert.match(readerHtml,/href="#chapter-1"/);
 assert.doesNotMatch(await (await req('/my-books/'+id,1)).text(),/Practice learning/);
 pass('My Books links to formatted private reader with chapter navigation and saved PDFs');
 const {default:puppeteer}=await import('puppeteer-core');
 browser=await puppeteer.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const page=await browser.newPage();await page.setCookie({name:'next-auth.session-token',value:cookies[0].split('=')[1],url:base});
 for(const width of [390,1280]){
  await page.setViewport({width,height:844});await page.goto(base+'/my-books',{waitUntil:'networkidle0'});
  await page.click(`a[href="/my-books/${id}"]`);await page.waitForSelector('.book-reader');
  assert.equal(await page.$eval('.book-reader h3',el=>el.textContent),'Part I');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.click('a[href="#chapter-1"]');assert.equal(new URL(page.url()).hash,'#chapter-1');
  await page.screenshot({path:`tmp/reader-${width}.png`,fullPage:true});
 }
 pass('library title opens reader and chapter links work at mobile and desktop widths');
 await page.setViewport({width:390,height:844});await page.goto(base+'/?book='+id,{waitUntil:'networkidle0'});
 await page.waitForFunction(()=>document.body.innerText.includes('Hosted test book'));
 await page.screenshot({path:'tmp/my-books-mobile.png',fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);pass('saved book opens in mobile browser without horizontal overflow');
 for (const width of [390,1280]) {
  await page.setViewport({width,height:844});await page.goto(base+'/account',{waitUntil:'networkidle0'});
  await page.waitForSelector('nav[aria-label="Account actions"]');
  const bounds=await page.$eval('nav[aria-label="Account actions"]',nav=>{
   const a=nav.querySelector('a').getBoundingClientRect(),b=nav.querySelector('button').getBoundingClientRect();
   return {overlap:a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.equal(bounds.overlap,false);assert.equal(bounds.overflow,false);
  await page.screenshot({path:`tmp/account-${width}.png`,fullPage:true});
 }
 pass('account actions do not overlap at mobile and desktop widths');
 // Simulate one provider failure while exercising the real browser/save/database loop.
 const repairId=randomUUID();
 const repairOutline={...outline,bookTitle:'Repair test book',tableOfContents:[1,2,3].map(n=>({...outline.tableOfContents[0],chapterNumber:n,chapterTitle:'Chapter '+n}))};
 const complete=n=>({chapterNumber:n,chapterTitle:'Chapter '+n,markdown:'## Chapter '+n+'\n'+['I','II','III','IV'].map(p=>'### Part '+p+'\n'+'Practice learning. '.repeat(60)).join('\n')});
 assert.equal((await req('/api/books',0,{id:repairId,revision:0,topic:'Repair checks',outline:repairOutline,chapters:[complete(1)]})).status,200);
 await page.goto(base+'/my-books/'+repairId,{waitUntil:'networkidle0'});
 assert.equal(await page.$$eval('section > p',els=>els.filter(el=>el.textContent.includes('This chapter has not been written yet.')).length),2);
 pass('reader labels both unwritten chapters without inventing content');
 const generationCalls=[];
 await page.setRequestInterception(true);
 page.on('request',async request=>{
  if(new URL(request.url()).pathname==='/api/learn/chapter' && request.method()==='POST'){
   const n=JSON.parse(request.postData()).chapter.chapterNumber;generationCalls.push(n);
   await delay(100);
   if(n===2 && generationCalls.filter(x=>x===2).length===1)await request.respond({status:502,contentType:'application/json',body:JSON.stringify({error:'Temporary provider failure'})});
   else await request.respond({status:200,contentType:'application/json',body:JSON.stringify(complete(n))});
  }else await request.continue();
 });
 await page.goto(base+'/?book='+repairId,{waitUntil:'networkidle0'});
 await page.waitForFunction(()=>document.body.innerText.includes('Repair test book'));
 await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>b.textContent==='Write all chapters').click());
 await page.waitForFunction(()=>document.body.innerText.includes('All chapters are complete and verified in your account.'),{timeout:60000});
 const repaired=await (await req('/api/books/'+repairId)).json();
 assert.equal(repaired.chapters.length,3);assert.ok(repaired.chapters.every(ch=>ch.markdown?.trim()));
 assert.deepEqual(generationCalls.sort(),[2,2,3]);
 pass('Write all retries only the failed missing chapter and verifies all three saved chapters');
 console.log(count+' hosted/local HTTP and browser checks passed.');
}finally{
 await browser?.close();server?.kill();
 await c.query('DELETE FROM learning_space.users WHERE id=ANY($1::uuid[])',[[a,b]]).catch(()=>{});
 await c.end().catch(()=>{});
}
