import { books } from "@/lib/book-store";
import { owner,uuid,privateHeaders,bookFailure } from "@/lib/book-http";
import { BookError } from "@/lib/book-service";
export async function GET(_request:Request,ctx:{params:Promise<{id:string}>}){try{const user=await owner();const {id}=await ctx.params;if(!uuid.safeParse(id).success)throw new BookError(404,'PDF not found.');return new Response(new Uint8Array(await books.pdf(user,id)),{headers:{...privateHeaders,'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="book.pdf"'}});}catch(e){return bookFailure(e);}}
