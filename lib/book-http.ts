import { z } from "zod";
import { getAppSession } from "./auth";
import { BookError } from "./book-service";
export const uuid = z.string().uuid();
export async function owner() {
 const session=await getAppSession();
 if(!session || !uuid.safeParse(session.user.id).success) throw new BookError(401,"Sign in again to save books.");
 return session.user.id;
}
export function sameOrigin(request: Request) {
 if(!process.env.NEXTAUTH_URL || request.headers.get('origin')!==new URL(process.env.NEXTAUTH_URL).origin) throw new BookError(403,"Submit from Learning Space.");
}
export const privateHeaders={"Cache-Control":"private, no-store"};
export function bookFailure(e: unknown) {
 return Response.json({error:e instanceof BookError?e.message:"Book storage is unavailable. Your browser copy is retained; retry later."},{status:e instanceof BookError?e.status:503,headers:privateHeaders});
}
export async function boundedJson(request: Request) {
 const reader=request.body?.getReader();if(!reader) throw new BookError(400,"Missing book.");
 const chunks:Uint8Array[]=[];let length=0;
 while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>3000000){await reader.cancel();throw new BookError(413,"Book exceeds the 3 MB save limit.");}chunks.push(value);}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new BookError(400,"Invalid JSON.");}
}
