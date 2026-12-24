import Link from "next/link";
import { books } from "@/lib/book-store";
import { uuid } from "@/lib/book-http";
import BookWorkspace from "@/components/BookWorkspace";
import { getAppSession } from "@/lib/auth";
import { workspaceStorageKey } from "@/lib/workspace-storage";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ book?: string }> }) {
  const session = await getAppSession();
  const { book } = await searchParams;
  const storageKey = workspaceStorageKey(session?.user.workspaceId ?? session?.user.id) + (book && uuid.safeParse(book).success ? `:book:${book}` : "");
  let initialBook;
  let loadError = "";
  if (book && session && uuid.safeParse(book).success) {
    try { initialBook = await books.load(session.user.id, book); }
    catch { loadError = "This saved book could not be opened. Return to My Books and retry."; }
  }
  return <BookWorkspace initialBook={initialBook} loadError={loadError} signedIn={Boolean(session)} key={storageKey + (book ?? "")} storageKey={storageKey} accountControls={
    <nav aria-label="Account" className="flex flex-wrap items-center gap-3">
      {session ? <>
        <span className="hidden max-w-40 truncate text-sm text-[var(--muted)] sm:inline">{session.user.name ?? session.user.email}</span>
        <Link className="secondary-button inline-flex items-center" href="/my-books" prefetch={true}>My Books</Link>
        <Link className="secondary-button inline-flex items-center" href="/account" prefetch={true}>Your account</Link>
      </> : <Link className="secondary-button inline-flex items-center" href="/signin">Sign in</Link>}
    </nav>
  } />;
}
