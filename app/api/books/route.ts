import { z } from "zod";
import { bookOutlineSchema,generatedChapterSchema } from "@/schemas/book";
import { books } from "@/lib/book-store";
import { BookError } from "@/lib/book-service";
import { owner,sameOrigin,privateHeaders,bookFailure,boundedJson,uuid } from "@/lib/book-http";
export const runtime='nodejs';
export const dynamic='force-dynamic';
const snapshot=z.object({id:uuid,revision:z.number().int().min(0),topic:z.string().trim().min(1).max(10000),outline:bookOutlineSchema,chapters:z.array(generatedChapterSchema).max(20)}).superRefine((s,ctx)=>{
 const numbers=s.outline.tableOfContents.map(c=>c.chapterNumber);
 if(new Set(numbers).size!==numbers.length || numbers.some(n=>n>20) || new Set(s.chapters.map(c=>c.chapterNumber)).size!==s.chapters.length || s.chapters.some(c=>!s.outline.tableOfContents.some(ch=>ch.chapterNumber===c.chapterNumber&&ch.chapterTitle===c.chapterTitle)))ctx.addIssue({code:'custom',message:'Invalid chapter mapping'});
});
export async function GET(){try{return Response.json(await books.list(await owner()),{headers:privateHeaders});}catch(e){return bookFailure(e);}}
export async function POST(request:Request){try{sameOrigin(request);const user=await owner();const parsed=snapshot.safeParse(await boundedJson(request));if(!parsed.success)throw new BookError(400,'Invalid book. Check the topic and outline.');return Response.json(await books.save(user,parsed.data),{headers:privateHeaders});}catch(e){return bookFailure(e);}}
