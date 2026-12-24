import { createHash, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { BookOutline, GeneratedChapter } from "../types/book";
export type Snapshot = { id: string; revision: number; topic: string; outline: BookOutline; chapters: GeneratedChapter[] };
type Transaction = <T>(owner: string, run: (client: Pick<PoolClient, "query">) => Promise<T>) => Promise<T>;
export class BookError extends Error { status: number; constructor(status: number, message: string) { super(message); this.status=status; } }
export function createBookService(transaction: Transaction) {
 return {
  list: (owner: string) => transaction(owner, async c => (await c.query(`SELECT b.id,b.title,b.updated_at,b.revision,
   (SELECT count(*)::int FROM learning_space.chapters c WHERE c.book_id=b.id AND c.owner_id=$1 AND c.markdown IS NOT NULL) AS completed,
   (SELECT count(*)::int FROM learning_space.chapters c WHERE c.book_id=b.id AND c.owner_id=$1) AS total
   FROM learning_space.books b WHERE b.owner_id=$1 ORDER BY b.updated_at DESC LIMIT 200`, [owner])).rows),
  load: (owner: string, id: string) => transaction(owner, async c => {
   const b=(await c.query('SELECT * FROM learning_space.books WHERE owner_id=$1 AND id=$2',[owner,id])).rows[0];
   if(!b) throw new BookError(404,'Book not found.');
   const rows=(await c.query('SELECT * FROM learning_space.chapters WHERE owner_id=$1 AND book_id=$2 ORDER BY chapter_number',[owner,id])).rows;
   const exports=(await c.query("SELECT id,book_revision,created_at FROM learning_space.exports WHERE owner_id=$1 AND book_id=$2 AND status='ready' AND pdf_data IS NOT NULL ORDER BY created_at DESC",[owner,id])).rows;
   return {id:b.id,revision:b.revision,topic:b.topic,outline:{bookTitle:b.title,subtitle:b.subtitle,estimatedTotalPages:b.estimated_total_pages,tableOfContents:rows.map(r=>({chapterNumber:r.chapter_number,chapterTitle:r.title,estimatedPages:r.estimated_pages,coreGoal:r.core_goal,sections:r.sections,prerequisiteConceptsCovered:r.prerequisite_concepts}))},chapters:rows.filter(r=>r.markdown).map(r=>({chapterNumber:r.chapter_number,chapterTitle:r.title,markdown:r.markdown})),exports};
  }),
  save: (owner: string, s: Snapshot) => transaction(owner, async c => {
   // One locked book revision prevents stale tabs overwriting newer content.
   if(s.revision===0) {
    const inserted=await c.query(`INSERT INTO learning_space.books(id,owner_id,topic,title,subtitle,estimated_total_pages) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING RETURNING id`,[s.id,owner,s.topic,s.outline.bookTitle,s.outline.subtitle,s.outline.estimatedTotalPages]);
    if(!inserted.rows.length) throw new BookError(409,'This book already exists. Reopen it from My Books before saving.');
   }
   const b=(await c.query('SELECT revision FROM learning_space.books WHERE owner_id=$1 AND id=$2 FOR UPDATE',[owner,s.id])).rows[0];
   if(!b) throw new BookError(404,'Book not found.');
   if((s.revision===0 && b.revision!==1)||(s.revision>0 && b.revision!==s.revision)) throw new BookError(409,'This book changed in another tab. Reopen it from My Books before saving.');
   const revision=s.revision===0?1:s.revision+1;
   await c.query('UPDATE learning_space.books SET topic=$3,title=$4,subtitle=$5,estimated_total_pages=$6,revision=$7 WHERE owner_id=$1 AND id=$2',[owner,s.id,s.topic,s.outline.bookTitle,s.outline.subtitle,s.outline.estimatedTotalPages,revision]);
   for(const ch of s.outline.tableOfContents){
    const markdown=s.chapters.find(x=>x.chapterNumber===ch.chapterNumber)?.markdown??null;
    await c.query(`INSERT INTO learning_space.chapters(owner_id,book_id,chapter_number,title,estimated_pages,core_goal,sections,prerequisite_concepts,markdown) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT(book_id,chapter_number) DO UPDATE SET title=EXCLUDED.title,estimated_pages=EXCLUDED.estimated_pages,core_goal=EXCLUDED.core_goal,sections=EXCLUDED.sections,prerequisite_concepts=EXCLUDED.prerequisite_concepts,markdown=CASE WHEN learning_space.chapters.title=EXCLUDED.title THEN COALESCE(EXCLUDED.markdown,learning_space.chapters.markdown) ELSE EXCLUDED.markdown END,content_revision=learning_space.chapters.content_revision+CASE WHEN EXCLUDED.markdown IS DISTINCT FROM learning_space.chapters.markdown AND EXCLUDED.markdown IS NOT NULL THEN 1 ELSE 0 END`,[owner,s.id,ch.chapterNumber,ch.chapterTitle,ch.estimatedPages,ch.coreGoal,JSON.stringify(ch.sections),JSON.stringify(ch.prerequisiteConceptsCovered),markdown]);
   }
   await c.query('DELETE FROM learning_space.chapters WHERE owner_id=$1 AND book_id=$2 AND NOT(chapter_number=ANY($3::int[]))',[owner,s.id,s.outline.tableOfContents.map(ch=>ch.chapterNumber)]);
   return {id:s.id,revision};
  }),
  savePdf: (owner: string, book: string, revision: number, pdf: Uint8Array) => transaction(owner, async c => {
   if(pdf.byteLength>8388608) throw new BookError(413,'PDF exceeds the 8 MB storage limit.');
   const b=(await c.query('SELECT revision FROM learning_space.books WHERE owner_id=$1 AND id=$2 FOR UPDATE',[owner,book])).rows[0];
   if(!b) throw new BookError(404,'Book not found.');
   if(b.revision!==revision) throw new BookError(409,'The book changed during export. Save and export again.');
   const id=randomUUID();
   await c.query(`INSERT INTO learning_space.exports(id,owner_id,book_id,format,book_revision,status,object_key,byte_size,sha256,pdf_data)
    VALUES($1,$2,$3,'pdf',$4,'ready',$5,$6,$7,$8)
    ON CONFLICT(book_id,book_revision,format) WHERE format='pdf' DO UPDATE SET pdf_data=EXCLUDED.pdf_data,byte_size=EXCLUDED.byte_size,sha256=EXCLUDED.sha256`,[id,owner,book,revision,`database:${id}`,pdf.byteLength,createHash('sha256').update(pdf).digest('hex'),Buffer.from(pdf)]);
  }),
  pdf: (owner: string, id: string) => transaction(owner, async c => {
   const row=(await c.query("SELECT pdf_data FROM learning_space.exports WHERE owner_id=$1 AND id=$2 AND status='ready' AND format='pdf'",[owner,id])).rows[0];
   if(!row?.pdf_data) throw new BookError(404,'PDF not found.');return row.pdf_data as Buffer;
  })
 };
}
