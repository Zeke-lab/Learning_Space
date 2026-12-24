import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createBookService} from '../lib/book-service.ts';
test('private book lifecycle, conflicts and PDF ownership',async()=>{
 const db=new PGlite();
 const alice='11111111-1111-4111-8111-111111111111',bob='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333';
 try{
 for(const f of ['001_initial.sql','002_account_identities.sql','004_pdf_data.sql'])await db.exec(await readFile(new URL('../db/migrations/'+f,import.meta.url),'utf8'));
 await db.query("INSERT INTO learning_space.users(id,email) VALUES($1,'alice@example.test'),($2,'bob@example.test')",[alice,bob]);
 await db.exec('CREATE ROLE book_test NOSUPERUSER NOBYPASSRLS; GRANT USAGE ON SCHEMA learning_space TO book_test; GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA learning_space TO book_test;');
 const service=createBookService(async(owner,run)=>{await db.exec('BEGIN; SET LOCAL ROLE book_test');try{await db.query("SELECT set_config('app.user_id',$1,true)",[owner]);const r=await run(db);await db.exec('COMMIT');return r;}catch(e){await db.exec('ROLLBACK');throw e;}});
 const snapshot={id,revision:0,topic:'Learning',outline:{bookTitle:'A book',subtitle:'A subtitle',estimatedTotalPages:10,tableOfContents:[{chapterNumber:1,chapterTitle:'First',estimatedPages:10,coreGoal:'Learn',sections:['Start'],prerequisiteConceptsCovered:[]}]},chapters:[{chapterNumber:1,chapterTitle:'First',markdown:'Myanmar မြန်မာ content'}]};
 assert.equal((await service.save(alice,snapshot)).revision,1);
 assert.equal((await service.list(alice)).length,1);assert.equal((await service.list(bob)).length,0);
 assert.equal((await service.load(alice,id)).chapters[0].markdown,snapshot.chapters[0].markdown);
 await assert.rejects(service.load(bob,id),e=>e.status===404);
 await assert.rejects(service.save(bob,snapshot),e=>e.status===409);
 await assert.rejects(service.save(alice,snapshot),e=>e.status===409);
 assert.equal((await service.save(alice,{...snapshot,revision:1})).revision,2);
 await assert.rejects(service.save(alice,{...snapshot,revision:1}),e=>e.status===409);
 const pdf=Buffer.from('%PDF-1.4 test bytes');await service.savePdf(alice,id,2,pdf);
 let book=await service.load(alice,id);assert.equal(book.exports.length,1);
 const exportId=book.exports[0].id;
 assert.deepEqual(Buffer.from(await service.pdf(alice,exportId)),pdf);
 await assert.rejects(service.pdf(bob,exportId),e=>e.status===404);
 await assert.rejects(service.savePdf(bob,id,2,pdf),e=>e.status===404);
 await assert.rejects(service.savePdf(alice,id,1,pdf),e=>e.status===409);
 await service.savePdf(alice,id,2,pdf);assert.equal((await service.load(alice,id)).exports.length,1);
 await assert.rejects(service.savePdf(alice,id,2,new Uint8Array(8388609)),e=>e.status===413);
 assert.equal((await service.load(alice,id)).revision,2);
 // An incomplete browser snapshot must never erase already accepted chapter text.
 assert.equal((await service.save(alice,{...snapshot,revision:2,chapters:[]})).revision,3);
 assert.equal((await service.load(alice,id)).chapters[0].markdown,snapshot.chapters[0].markdown);
 }finally{await db.close();}
});
