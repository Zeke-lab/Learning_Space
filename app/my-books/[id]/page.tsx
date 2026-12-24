import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { getAppSession } from "@/lib/auth";
import { books } from "@/lib/book-store";
import { uuid } from "@/lib/book-http";
import { BookError } from "@/lib/book-service";
export const dynamic="force-dynamic";
export default async function Editions({params}:{params:Promise<{id:string}>}){
 const session=await getAppSession();if(!session)redirect('/signin');const {id}=await params;if(!uuid.safeParse(id).success)notFound();
 let book;
 try{book=await books.load(session.user.id,id);}catch(e){if(e instanceof BookError && e.status===404)notFound();return <main className="p-8"><Link href="/my-books">My Books</Link><p role="alert">Book storage is unavailable. Please retry later.</p></main>;}
 return <main className="mx-auto max-w-3xl px-6 py-12"><Link href="/my-books">Back to My Books</Link><h1 className="my-6 text-3xl font-semibold">{book.outline.bookTitle}</h1><Link className="secondary-button" href={`/?book=${id}`}>Continue writing</Link><h2 className="mt-10 mb-4 text-2xl">Saved PDFs</h2>{book.exports.length?<ul>{book.exports.map(e=><li className="border-b py-4" key={e.id}><a className="underline" href={`/api/books/exports/${e.id}`}>Download PDF · revision {e.book_revision}</a></li>)}</ul>:<p>No PDF saved yet. Open this book and choose Download PDF to generate and save an edition.</p>}</main>;
}
