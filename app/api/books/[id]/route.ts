import { books } from "@/lib/book-store";
import { owner,uuid,privateHeaders,bookFailure } from "@/lib/book-http";
import { BookError } from "@/lib/book-service";
export async function GET(_request:Request,ctx:{params:Promise<{id:string}>}){try{const user=await owner();const {id}=await ctx.params;if(!uuid.safeParse(id).success)throw new BookError(404,'Book not found.');return Response.json(await books.load(user,id),{headers:privateHeaders});}catch(e){return bookFailure(e);}}
