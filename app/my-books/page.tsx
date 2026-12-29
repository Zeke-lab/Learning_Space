import Link from "next/link";
import { redirect } from "next/navigation";
import { getAppSession } from "@/lib/auth";
import { books } from "@/lib/book-store";
export const dynamic="force-dynamic";
export default async function MyBooks(){
 const session=await getAppSession();if(!session)redirect('/signin');
 let list: Awaited<ReturnType<typeof books.list>>=[];let unavailable=false;
 try{list=await books.list(session.user.id);}catch{unavailable=true;}
 return <main className="mx-auto w-full min-w-0 max-w-4xl px-6 py-12">
 <nav aria-label="Page navigation" className="sticky-navigation flex flex-wrap items-center gap-3"><Link href="/" className="secondary-button inline-flex items-center">Back to Book Studio</Link></nav>
 <p className="eyebrow mt-12">Your learning space</p><h1 className="mt-3 text-4xl font-semibold">My Books</h1>
 <p className="my-6 text-[var(--muted)]">Open a book to read your saved chapters. You can continue writing or download saved PDF editions from its reading page.</p>
 {unavailable?<p role="alert">Book storage is unavailable. Please try again later. Your browser copies are retained.</p>:list.length===0?<p>No saved books yet. Generate a new outline, or open your browser book and choose Save to My Books.</p>:<ul>{list.map(b=><li key={b.id} className="border-b border-[var(--line)] py-6"><Link className="text-xl font-semibold underline" href={`/my-books/${b.id}`}>{b.title}</Link><p className="mt-2 text-sm">{b.completed} of {b.total} chapters · Updated {new Date(b.updated_at).toLocaleDateString('en-GB',{timeZone:'UTC'})}</p><Link className="mt-3 inline-block underline" href={`/?book=${b.id}`}>Continue writing</Link></li>)}</ul>}
 </main>;
}
