import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { getAppSession } from "@/lib/auth";
import { books } from "@/lib/book-store";
import { uuid } from "@/lib/book-http";
import { BookError } from "@/lib/book-service";
import { markdownToHtml } from "@/lib/markdown-html";
import PageNavigation from "@/components/PageNavigation";
export const dynamic="force-dynamic";
export default async function BookReader({params}:{params:Promise<{id:string}>}){
 const session=await getAppSession();if(!session)redirect('/signin');const {id}=await params;if(!uuid.safeParse(id).success)notFound();
 let book;
 try{book=await books.load(session.user.id,id);}catch(e){if(e instanceof BookError && e.status===404)notFound();return <main className="p-8"><Link href="/my-books">My Books</Link><p role="alert">Book storage is unavailable. Please retry later.</p></main>;}
 return <main id="book-top" className="w-full min-w-0">
  <PageNavigation contentWidth="reader">
   <Link href="/my-books" className="secondary-button inline-flex items-center">Back to My Books</Link>
   <Link href="/" className="secondary-button inline-flex items-center">Back to Book Studio</Link>
   <a href="#book-contents" className="secondary-button inline-flex items-center">Contents</a>
  </PageNavigation>
  <div className="mx-auto w-full min-w-0 max-w-3xl px-6 pb-12">
  <header className="my-10">
   <p className="eyebrow">Your bookshelf</p>
   <h1 className="mt-3 text-4xl font-semibold break-words">{book.outline.bookTitle}</h1>
   {book.outline.subtitle && <p className="mt-4 text-lg text-[var(--muted)]">{book.outline.subtitle}</p>}
   <p className="my-5 text-sm text-[var(--muted)]">{book.chapters.length} of {book.outline.tableOfContents.length} chapters available to read.</p>
   <nav aria-label="Book actions" className="flex flex-wrap gap-3">
    <Link className="secondary-button inline-flex items-center" href={`/?book=${id}`}>Continue writing</Link>
    <a className="secondary-button inline-flex items-center" href="#saved-pdfs">Saved PDFs</a>
   </nav>
  </header>
  <nav id="book-contents" aria-label="Chapters" className="scroll-mt-40 border-y border-[var(--line)] py-6">
   <h2 className="text-xl font-semibold">Contents</h2>
   <ol className="mt-4 space-y-3">{book.outline.tableOfContents.map(ch=><li key={ch.chapterNumber}>
    <a className="underline underline-offset-4" href={`#chapter-${ch.chapterNumber}`}>{ch.chapterNumber}. {ch.chapterTitle}</a>
    {!book.chapters.some(c=>c.chapterNumber===ch.chapterNumber) && <span className="text-sm text-[var(--muted)]"> · Not written yet</span>}
   </li>)}</ol>
  </nav>
  {book.outline.tableOfContents.map(ch=>{
   const saved=book.chapters.find(c=>c.chapterNumber===ch.chapterNumber);
   return <section id={`chapter-${ch.chapterNumber}`} key={ch.chapterNumber} aria-labelledby={`chapter-heading-${ch.chapterNumber}`} className="scroll-mt-40 border-b border-[var(--line)] py-10">
    <h2 id={`chapter-heading-${ch.chapterNumber}`} className="mb-6 text-2xl font-semibold">{ch.chapterNumber}. {ch.chapterTitle}</h2>
    {saved ? <div className="book-reader" dangerouslySetInnerHTML={{__html:markdownToHtml(saved.markdown)}} /> : <p className="text-[var(--muted)]">This chapter has not been written yet. <Link className="underline" href={`/?book=${id}`}>Continue writing</Link> to generate it.</p>}
    <a className="mt-8 inline-block text-sm underline" href="#book-contents">Back to contents</a>
   </section>;
  })}
  <section id="saved-pdfs" className="scroll-mt-40 pt-10">
   <h2 className="mb-4 text-2xl font-semibold">Saved PDFs</h2>
   {book.exports.length?<ul>{book.exports.map(e=><li className="border-b py-4" key={e.id}><a className="underline" href={`/api/books/exports/${e.id}`}>Download PDF · revision {e.book_revision}</a></li>)}</ul>:<p>No PDF saved yet. Choose Continue writing, then Download PDF to generate and save an edition.</p>}
  </section>
  </div>
 </main>;
}
