"use client";

import { FormEvent, KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";

import {
  generatedChapterSchema,
} from "@/schemas/book";
import type { BookChapter, BookOutline, GeneratedChapter } from "@/types/book";
import { compileBook, slugify, isGeneratedChapterFor } from "@/lib/book-manuscript";
import { repairMissingChapters, CHAPTER_REPAIR_ROUNDS } from "@/lib/chapter-queue";

const DownloadPdfButton = dynamic(() => import("@/components/DownloadPdfButton"), { ssr: false });

async function readApiResponse(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error("The deployed API route was not found. Redeploy the app as a Next.js server, not a static export.");
  }
  return response.json() as Promise<{ error?: string } & Record<string, unknown>>;
}

type SavedBook = { id: string; revision: number; topic: string; outline: BookOutline; chapters: GeneratedChapter[] };
export default function BookWorkspace({ storageKey, accountControls, signedIn = false, initialBook, loadError = "" }: { storageKey: string; accountControls: ReactNode; signedIn?: boolean; initialBook?: SavedBook; loadError?: string }) {
  const cloud = useRef<{ id: string; revision: number; fingerprint?: string }>({ id: initialBook?.id ?? "", revision: initialBook?.revision ?? 0, fingerprint: initialBook ? JSON.stringify({ topic: initialBook.topic, outline: initialBook.outline, chapters: initialBook.chapters }) : undefined });
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const [cloudEnabled, setCloudEnabled] = useState(Boolean(initialBook));
  const [saveStatus, setSaveStatus] = useState(loadError);
  const cloudFailure = useRef(false);
  function saveBook(acceptedChapters?: GeneratedChapter[]) {
    if (!outline || !signedIn) return Promise.reject(new Error("Sign in and create a book first."));
    if (!cloud.current.id) cloud.current = { id: crypto.randomUUID(), revision: 0 };
    const target = cloud.current;
    const snapshot = { topic: topic.trim() || outline.bookTitle, outline, chapters: acceptedChapters ?? chapters };
    const fingerprint = JSON.stringify(snapshot);
    setSaveStatus("Saving to your account...");
    const task = saveQueue.current.catch(() => {}).then(async () => {
      if (cloudFailure.current) throw new Error("Reopen this book from My Books to resolve the save conflict.");
      if (target.fingerprint === fingerprint) { setSaveStatus("Saved to your account"); return { bookId: target.id, revision: target.revision }; }
      const response = await fetch("/api/books", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...snapshot, id: target.id, revision: target.revision }) });
      const result = await response.json();
      if (!response.ok) { if (response.status === 409 && target === cloud.current) cloudFailure.current = true; throw new Error(result.error ?? "Book could not be saved."); }
      target.revision = result.revision;
      target.fingerprint = fingerprint;
      try {
        if (target === cloud.current) {
          const local = JSON.parse(window.localStorage.getItem(storageKey) ?? "null");
          if (local) window.localStorage.setItem(storageKey, JSON.stringify({ ...local, cloud: { id: target.id, revision: target.revision } }));
        }
      } catch { /* Cloud save succeeded even if the browser is full. */ }
      setSaveStatus("Saved to your account");
      return { bookId: target.id, revision: target.revision };
    });
    saveQueue.current = task;
    return task.catch(e => { setSaveStatus(e.message); throw e; });
  }

  const [topic, setTopic] = useState("");
  const [outline, setOutline] = useState<BookOutline | null>(null);
  const [chapters, setChapters] = useState<GeneratedChapter[]>([]);
  const acceptedChapters = useRef<GeneratedChapter[]>([]);
  const batchController = useRef<AbortController | null>(null);
  const [batchRound, setBatchRound] = useState(1);
  const [batchStatus, setBatchStatus] = useState("");
  useEffect(() => () => { batchController.current?.abort(); }, []);
  const [hasRestoredSession, setHasRestoredSession] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeChapters, setActiveChapters] = useState<number[]>([]);
  const generationBusy = useRef(false);
  const hasActiveChapters = activeChapters.length > 0;
  const [loadingDots, setLoadingDots] = useState(1);
  const [spinnerRotation, setSpinnerRotation] = useState(0);
  const [isWritingAll, setIsWritingAll] = useState(false);
  const [batchProgress, setBatchProgress] = useState<number | null>(null);
  const [batchTotal, setBatchTotal] = useState<number | null>(null);
  const [chapterErrors, setChapterErrors] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const generatedCount = outline
    ? outline.tableOfContents.filter((chapter) =>
        chapters.some((generated) => isGeneratedChapterFor(chapter, generated)),
      ).length
    : 0;
  const compiledBook = useMemo(() => (outline ? compileBook(outline, chapters) : ""), [outline, chapters]);

  useEffect(() => {
    if (!hasActiveChapters) return;

    const intervalId = window.setInterval(() => {
      setLoadingDots((current) => (current % 3) + 1);
    }, 350);
    const rotationId = window.setInterval(() => {
      setSpinnerRotation((current) => (current + 30) % 360);
    }, 50);

    return () => {
      window.clearInterval(intervalId);
      window.clearInterval(rotationId);
    };
  }, [hasActiveChapters]);

  useEffect(() => {
    let restoredOutline: BookOutline | null = null;
    let restoredChapters: GeneratedChapter[] = [];
    let restoredTopic = "";
    let restoredCloud = false;

    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as { outline?: BookOutline; chapters?: GeneratedChapter[]; topic?: string; cloud?: {id: string; revision: number} };
        restoredOutline = parsed.outline ?? null;
        restoredTopic = typeof parsed.topic === "string" ? parsed.topic : "";
        if (!initialBook && signedIn && parsed.cloud && /^[0-9a-f-]{36}$/.test(parsed.cloud.id) && Number.isInteger(parsed.cloud.revision)) {
          cloud.current = parsed.cloud;
          restoredCloud = true;
        }
        restoredChapters = Array.isArray(parsed.chapters) ? parsed.chapters : [];
      }
    } catch {
      window.localStorage.removeItem(storageKey);
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setOutline(initialBook?.outline ?? restoredOutline);
      setTopic(initialBook?.topic ?? restoredTopic);
      if (restoredCloud) setCloudEnabled(true);
      acceptedChapters.current = initialBook?.chapters ?? restoredChapters;
      setChapters(acceptedChapters.current);
      setHasRestoredSession(true);
    });

    return () => {
      cancelled = true;
    };
  }, [storageKey, initialBook, signedIn]);

  useEffect(() => {
    if (!hasRestoredSession) return;

    if (!outline) {
      window.localStorage.removeItem(storageKey);
      return;
    }

    window.localStorage.setItem(storageKey, JSON.stringify({ outline, chapters, topic, cloud: cloud.current.id ? { id: cloud.current.id, revision: cloud.current.revision } : undefined }));
  }, [hasRestoredSession, outline, chapters, storageKey, topic]);

  useEffect(() => {
    if (!hasRestoredSession || !cloudEnabled || !outline || loadError) return;
    const timer = window.setTimeout(() => { void saveBook(acceptedChapters.current).catch(() => {}); }, 700);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outline, chapters, cloudEnabled, hasRestoredSession]);

  async function handleOutlineSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (generationBusy.current || loading) return;
    cloud.current = { id: crypto.randomUUID(), revision: 0 }; cloudFailure.current = false; setCloudEnabled(signedIn);
    setLoading(true); setError(""); setOutline(null); acceptedChapters.current = []; setChapters([]); setChapterErrors({});
    try {
      const response = await fetch("/api/learn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ topic }) });
      const data = await readApiResponse(response);
      if (!response.ok) throw new Error(data.error ?? "The outline could not be created.");
      setOutline(data as BookOutline);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The outline could not be created.");
    } finally { setLoading(false); }
  }

  function handleTopicKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  async function generateChapter(chapter: BookChapter, fromBatch = false, signal?: AbortSignal): Promise<boolean> {
    if (!outline || loading || (!fromBatch && generationBusy.current)) return false;
    if (!fromBatch) {
      generationBusy.current = true;
      setError("");
    }
    setActiveChapters((current) => [...current, chapter.chapterNumber]);
    setChapterErrors((current) => {
      const next = { ...current };
      delete next[chapter.chapterNumber];
      return next;
    });
    try {
      const nextChapter = outline.tableOfContents.find((candidate) => candidate.chapterNumber === chapter.chapterNumber + 1);
      const response = await fetch("/api/learn/chapter", { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(300000)]) : AbortSignal.timeout(300000), method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bookTitle: outline.bookTitle, topic, chapter, nextChapterTitle: nextChapter?.chapterTitle }) });
      const data = await readApiResponse(response);
      if (!response.ok) throw new Error(data.error ?? "The chapter could not be generated.");
      const parsedChapter = generatedChapterSchema.safeParse(data);
      if (!parsedChapter.success || !isGeneratedChapterFor(chapter, parsedChapter.data)) {
        throw new Error("The response did not contain a complete chapter. No chapter was saved.");
      }
      acceptedChapters.current = [...acceptedChapters.current.filter(item => item.chapterNumber !== chapter.chapterNumber), parsedChapter.data].sort((a, b) => a.chapterNumber - b.chapterNumber);
      setChapters(acceptedChapters.current);
      setChapterErrors((current) => {
        const next = { ...current };
        delete next[chapter.chapterNumber];
        return next;
      });
      return true;
    } catch (requestError) {
      if (signal?.aborted) return false;
      const message = requestError instanceof Error ? requestError.message : "The chapter could not be generated.";
      const chapterError = `Chapter ${chapter.chapterNumber} (“${chapter.chapterTitle}”) was not saved. ${message}`;
      setError(chapterError);
      setChapterErrors((current) => ({
        ...current,
        [chapter.chapterNumber]: message,
      }));
      return false;
    } finally {
      setActiveChapters((current) => current.filter((number) => number !== chapter.chapterNumber));
      if (!fromBatch) generationBusy.current = false;
    }
  }

  async function writeAllChapters() {
    if (!outline || loading || generationBusy.current) return;
    generationBusy.current = true;
    const controller = new AbortController();
    batchController.current = controller;
    const regenerating = new Set(generatedCount === outline.tableOfContents.length ? outline.tableOfContents.map(ch => ch.chapterNumber) : []);
    setIsWritingAll(true); setBatchProgress(0); setBatchTotal(0); setBatchRound(1); setError("");
    setBatchStatus("Checking all chapters...");
    if (signedIn) setCloudEnabled(true);
    async function missing() {
      let verified = acceptedChapters.current;
      if (signedIn) {
        setBatchStatus("Saving and checking your account's chapters...");
        const saved = await saveBook(acceptedChapters.current);
        const response = await fetch(`/api/books/${saved.bookId}`, { cache: "no-store" });
        const data = await readApiResponse(response);
        if (!response.ok || !Array.isArray(data.chapters)) throw new Error(String(data.error ?? "Could not verify saved chapters. Your browser copy is retained."));
        if (data.revision !== saved.revision) {
          cloudFailure.current = true;
          throw new Error("This book changed in another tab during verification. Reopen it from My Books.");
        }
        verified = data.chapters as GeneratedChapter[];
        // Recover accepted server content that a partial browser snapshot omitted.
        const recovered = outline!.tableOfContents.flatMap(ch => {
          if (acceptedChapters.current.some(item => isGeneratedChapterFor(ch, item))) return [];
          const stored = verified.find(item => isGeneratedChapterFor(ch, item));
          return stored ? [stored] : [];
        });
        if (recovered.length) {
          const recoveredNumbers = new Set(recovered.map(ch => ch.chapterNumber));
          acceptedChapters.current = [...acceptedChapters.current.filter(ch => !recoveredNumbers.has(ch.chapterNumber)), ...recovered].sort((a, b) => a.chapterNumber - b.chapterNumber);
          setChapters(acceptedChapters.current);
        }
      }
      return outline!.tableOfContents.filter(ch => regenerating.has(ch.chapterNumber) || !verified.some(item => isGeneratedChapterFor(ch, item)));
    }
    try {
      const result = await repairMissingChapters(missing, async ch => {
        const success = await generateChapter(ch, true, controller.signal);
        if (success) regenerating.delete(ch.chapterNumber);
        return success;
      }, {
        signal: controller.signal,
        onRound: (round, total) => {
          setBatchRound(round); setBatchTotal(total); setBatchProgress(0);
          setBatchStatus(round === 1 ? "Writing chapters..." : `Retry pass ${round}/${CHAPTER_REPAIR_ROUNDS}: writing only missing chapters...`);
        },
        onSettled: setBatchProgress,
      });
      if (result.complete) {
        setError(""); setBatchStatus("All chapters are complete" + (signedIn ? " and verified in your account." : "."));
      } else {
        const numbers = result.missing.map(ch => ch.chapterNumber).join(", ");
        setBatchStatus(result.cancelled ? "Stopped. Completed chapters are retained." : "Some chapters still need attention.");
        setError(`${result.cancelled ? "Stopped" : `After ${CHAPTER_REPAIR_ROUNDS} passes`}, chapters ${numbers} are still missing or awaiting regeneration. Check the errors and choose Write all chapters to resume only unfinished work.`);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not verify all chapters. Your browser copy is retained.");
      setBatchStatus("Completion could not be verified. Retry when the connection is available.");
    } finally {
      batchController.current = null;
      generationBusy.current = false; setIsWritingAll(false); setBatchProgress(null); setBatchTotal(null);
    }
  }

  function clearBook() {
    if (generationBusy.current) return;
    cloud.current = { id: "", revision: 0 }; cloudFailure.current = false; setCloudEnabled(false); setSaveStatus("");
    setOutline(null);
    acceptedChapters.current = [];
    setChapters([]);
    setBatchStatus("");
    setChapterErrors({});
    setError("");
    setTopic("");
    window.localStorage.removeItem(storageKey);
  }

  function downloadBook() {
    const blob = new Blob([`\ufeff${compiledBook}`], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a");
    link.href = url; link.download = `${slugify(outline?.bookTitle ?? "complete-book")}.md`; link.click(); URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen w-full min-w-0">
      <header className="sticky-navigation">
        <div className="px-5 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[var(--ink)] text-sm font-bold text-[var(--paper)]">AB</span><span className="text-sm font-semibold tracking-[0.12em] text-[var(--ink)] uppercase">AI Book Studio</span></div>
            {accountControls}
          </div>
        </div>
      </header>
      <div className="px-5 pb-6 sm:px-8 lg:px-12">
       <div className="mx-auto max-w-6xl">
        {loadError && <p role="alert">{loadError}</p>}
        <section className="grid gap-10 py-14 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-end lg:py-20"><div><p className="mb-4 text-xs font-bold tracking-[0.2em] text-[var(--accent)] uppercase">A learning book, built in chapters</p><h1 className="max-w-4xl text-5xl leading-[0.98] font-semibold tracking-[-0.045em] text-[var(--ink)] sm:text-7xl">Turn a learning goal into a book.</h1><p className="mt-6 max-w-xl text-lg leading-8 text-[var(--muted)]">Build a learning path, then write lessons with explanations, examples, and practice suited to your subject.</p></div><aside className="border-l-2 border-[var(--accent)] pl-5 text-sm leading-6 text-[var(--muted)]"><p className="font-semibold text-[var(--ink)]">The book pipeline</p><p className="mt-2">Outline. Write two chapters at a time. Assemble. Export.</p></aside></section>
        <form className="grid gap-4 border-y border-[var(--line)] py-5 md:grid-cols-[1fr_auto] md:items-end" onSubmit={handleOutlineSubmit}><div><label className="field-label" htmlFor="topic">What would you like to learn?</label><textarea className="field-input min-h-32 resize-y" id="topic" value={topic} onChange={(event) => setTopic(event.target.value)} onKeyDown={handleTopicKeyDown} placeholder="e.g. Everyday Thai for Burmese-speaking beginners, or Vector Databases and RAG" maxLength={10000} required /><div className="mt-2 text-right text-xs text-[var(--muted)]" aria-live="polite">{topic.length.toLocaleString()} / 10,000 characters</div></div><button className="primary-button" type="submit" disabled={loading || hasActiveChapters || isWritingAll}>{loading ? "Building outline..." : "Generate outline"}</button></form>
        <div aria-live="polite" className="min-h-10 pt-4">{error && <p className="text-sm font-medium text-[var(--error)]">{error}</p>}</div>
        {outline ? <div className="pb-16">
          <section className="border-b border-[var(--line)] pb-12 pt-6"><p className="eyebrow">Master class</p><h2 className="mt-3 max-w-4xl text-4xl font-semibold tracking-[-0.04em] text-[var(--ink)] sm:text-6xl">{outline.bookTitle}</h2><p className="mt-5 max-w-2xl text-xl leading-8 text-[var(--muted)]">{outline.subtitle}</p><div className="mt-8 flex flex-wrap gap-x-8 gap-y-2 text-sm font-semibold text-[var(--ink)]"><span>Estimated page count: <strong className="text-[var(--accent)]">{outline.estimatedTotalPages}</strong></span><span>Total chapters: <strong className="text-[var(--accent)]">{outline.tableOfContents.length}</strong></span><span>Generated: <strong className="text-[var(--accent)]">{generatedCount}/{outline.tableOfContents.length}</strong></span></div></section>
          <section className="pt-12">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="eyebrow">Step 01</p>
                <h3 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[var(--ink)]">Table of contents</h3>
              </div>
              <button className="secondary-button" type="button" onClick={clearBook} disabled={hasActiveChapters || isWritingAll}>Clear book</button>
            </div>
            <div className={`mt-6 grid gap-6 rounded-xl border border-[var(--line)] p-5 md:grid-cols-2 ${signedIn ? "xl:grid-cols-3" : ""}`}>
              <section aria-labelledby="writing-actions-heading" className="min-w-0">
                <h4 id="writing-actions-heading" className="mini-heading mb-3">Writing</h4>
                <div className="flex flex-wrap items-start gap-3">
                <button
                  className={isWritingAll ? "writing-button" : "secondary-button"}
                  type="button"
                  onClick={writeAllChapters}
                  disabled={isWritingAll || hasActiveChapters || loading}
                  aria-busy={isWritingAll}
                  aria-label={isWritingAll ? `Writing up to two chapters at a time. ${batchProgress ?? 0} of ${batchTotal ?? 0} finished` : undefined}
                >
                  {isWritingAll ? <><span className="writing-spinner" aria-hidden="true" style={{ transform: `rotate(${spinnerRotation}deg)` }} />Writing chapters<span aria-hidden="true">{".".repeat(loadingDots)}</span></> : generatedCount === outline.tableOfContents.length ? "Regenerate all chapters" : "Write all chapters"}
                </button>
                {isWritingAll && <button className="secondary-button" type="button" onClick={() => { batchController.current?.abort(); setBatchStatus("Stopping..."); }}>Stop writing</button>}
                </div>
                {(isWritingAll || batchStatus) && <div role="status" className="mt-3 space-y-1 text-sm leading-6 text-[var(--muted)]">
                  {isWritingAll && (batchTotal ?? 0) > 0 && <p>Pass {batchRound} · {batchProgress ?? 0} of {batchTotal} chapters finished.</p>}
                  {batchStatus && <p>{batchStatus}</p>}
                </div>}
              </section>
              {signedIn && <section aria-labelledby="saving-actions-heading" className="min-w-0">
                <h4 id="saving-actions-heading" className="mini-heading mb-3">Saving</h4>
                <button className="secondary-button" type="button" disabled={hasActiveChapters || isWritingAll} onClick={() => { setCloudEnabled(true); void saveBook(acceptedChapters.current).catch(() => {}); }}>Save to My Books</button>
                {saveStatus && <p role="status" className="mt-3 break-words text-sm leading-6 text-[var(--muted)]">{saveStatus}</p>}
              </section>}
              <section aria-labelledby="download-actions-heading" className="min-w-0">
                <h4 id="download-actions-heading" className="mini-heading mb-3">Downloads</h4>
                <div className="flex flex-wrap items-start gap-3">
                  <DownloadPdfButton bookTitle={outline.bookTitle} markdown={compiledBook} beforeDownload={signedIn ? () => saveBook(acceptedChapters.current) : undefined} />
                  {generatedCount > 0 && <button className="secondary-button" type="button" onClick={downloadBook}>Download Markdown</button>}
                </div>
              </section>
            </div>
            {hasActiveChapters && (
              <div className="generation-status" role="status" aria-live="polite">
                <span className="writing-spinner" aria-hidden="true" style={{ transform: `rotate(${spinnerRotation}deg)` }} />
                <div className="generation-status-content">
                  <p>{activeChapters.length === 1 ? "Generating one chapter" : "Generating two chapters at the same time"}. Automatic quality checks and retries are enabled.</p>
                  <ul>
                    {activeChapters.map((number) => <li key={number}>Chapter {number}: {outline.tableOfContents.find((chapter) => chapter.chapterNumber === number)?.chapterTitle ?? "chapter"}</li>)}
                  </ul>
                  <div className="generation-progress" aria-hidden="true" />
                </div>
              </div>
            )}
            <div className="chapter-table mt-6" role="table" aria-label="Book table of contents">
              <div className="chapter-table-head hidden md:grid" role="row">
                <span>Chapter</span><span>Title</span><span>Pages</span><span>Primary focus</span><span>Action</span>
              </div>
              {outline.tableOfContents.map((chapter) => {
                const generated = chapters.some((item) => isGeneratedChapterFor(chapter, item));
                const isWritingChapter = activeChapters.includes(chapter.chapterNumber);
                const chapterError = chapterErrors[chapter.chapterNumber];
                return (
                  <div className="chapter-row" key={chapter.chapterNumber} role="row">
                    <span className="chapter-index">Chapter {chapter.chapterNumber}</span>
                    <div>
                      <h4 className="font-semibold text-[var(--ink)]">{chapter.chapterTitle}</h4>
                      <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{chapter.coreGoal}</p>
                    </div>
                    <span className="text-sm text-[var(--muted)]">{chapter.estimatedPages} pp.</span>
                    <span className="text-sm leading-6 text-[var(--muted)]">{chapter.sections[0]}</span>
                    <div className="chapter-action">
                      <button
                        className={isWritingChapter ? "writing-button" : generated ? "completed-button" : "secondary-button"}
                        type="button"
                        onClick={() => generateChapter(chapter)}
                        disabled={hasActiveChapters || isWritingAll || loading}
                        aria-busy={isWritingChapter}
                        aria-label={isWritingChapter ? `Writing chapter ${chapter.chapterNumber}: ${chapter.chapterTitle}` : chapterError ? `Retry writing chapter ${chapter.chapterNumber}: ${chapter.chapterTitle}` : undefined}
                      >
                        {isWritingChapter
                          ? <><span className="writing-spinner" aria-hidden="true" style={{ transform: `rotate(${spinnerRotation}deg)` }} />Writing<span aria-hidden="true">{".".repeat(loadingDots)}</span></>
                          : generated ? "Regenerate" : chapterError ? "Retry chapter" : "Write chapter"}
                      </button>
                      {chapterError && <p className="chapter-error" role="alert">{chapterError} Use Retry chapter to try again.</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="mt-12 border-t border-[var(--line)] pt-12"><p className="eyebrow">Step 03</p><h3 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[var(--ink)]">Complete manuscript</h3><p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--muted)]">Your Markdown book assembles as chapters arrive. Unwritten chapters remain clearly marked until you generate them.</p><pre className="manuscript-preview mt-6 max-h-96 overflow-auto whitespace-pre-wrap">{compiledBook}</pre></section>
        </div> : <section className="empty-state pb-16" aria-label="How AI Book Studio works"><div className="empty-line" /><p className="eyebrow">A structured way to go deep</p><p className="mt-3 max-w-lg text-2xl leading-9 font-medium tracking-[-0.02em] text-[var(--ink)]">No 200-page prompt. Build the curriculum first, then let every chapter earn its place.</p></section>}
       </div>
      </div>
    </main>
  );
}
