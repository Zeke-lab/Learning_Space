import { hasCompleteChapterSections, minimumChapterMarkdownLength } from "@/schemas/book";
import type { BookChapter, BookOutline, GeneratedChapter } from "@/types/book";
export function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function isGeneratedChapterFor(chapter: BookChapter, candidate: unknown): candidate is GeneratedChapter {
  if (!candidate || typeof candidate !== "object") return false;

  const generated = candidate as Partial<GeneratedChapter>;
  return (
    generated.chapterNumber === chapter.chapterNumber &&
    generated.chapterTitle === chapter.chapterTitle &&
    typeof generated.markdown === "string" &&
    generated.markdown.trim().length >= minimumChapterMarkdownLength(chapter.estimatedPages) &&
    hasCompleteChapterSections(generated.markdown)
  );
}

export function compileBook(outline: BookOutline, chapters: GeneratedChapter[]) {
  const chapterMap = new Map(
    chapters
      .filter((generated) =>
        outline.tableOfContents.some((chapter) => isGeneratedChapterFor(chapter, generated)),
      )
      .map((chapter) => [chapter.chapterNumber, chapter]),
  );
  const contents = outline.tableOfContents.map((chapter) => `${chapter.chapterNumber}. [${chapter.chapterTitle}](#chapter-${chapter.chapterNumber}-${slugify(chapter.chapterTitle)})`).join("\n");
  const body = outline.tableOfContents.map((chapter) => chapterMap.get(chapter.chapterNumber)?.markdown ?? `## Chapter ${chapter.chapterNumber}: ${chapter.chapterTitle}\n\n_Not generated yet._`).join("\n\n---\n\n");
  return `# ${outline.bookTitle}\n\n_${outline.subtitle}_\n\nEstimated length: ${outline.estimatedTotalPages} pages\n\n## Table of Contents\n\n${contents}\n\n---\n\n${body}\n`;
}
