export const CHAPTER_PARTS = [
  { marker: "I", title: "Foundations", weight: 0.2 },
  { marker: "II", title: "Core concepts", weight: 0.35 },
  { marker: "III", title: "Guided practice and examples", weight: 0.35 },
  { marker: "IV", title: "Recap and next steps", weight: 0.1 },
] as const;

// Repair in smaller, focused responses. Markers are assembled by the server so
// translated headings cannot accidentally fail the chapter's structural check.
export async function completeChapterParts(
  chapter: { chapterNumber: number; chapterTitle: string },
  minimumLength: number,
  write: (part: typeof CHAPTER_PARTS[number], target: number, feedback?: string) => Promise<string>,
) {
  const sections: string[] = [];
  for (const part of CHAPTER_PARTS) {
    const target = Math.ceil(minimumLength * part.weight);
    let text = "", feedback: string | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      text = (await write(part, target, feedback)).trim();
      if (text.length >= target) break;
      feedback = `This part had only ${text.length} characters; it needs at least ${target}. Expand substantive explanations, examples and learner exercises. Return the entire expanded part.`;
    }
    if (text.length < target) throw new Error(`Part ${part.marker} remained too short after focused repair. Please retry this chapter later.`);
    sections.push(`## Part ${part.marker} - ${part.title}\n\n${text}`);
  }
  return { chapterNumber: chapter.chapterNumber, chapterTitle: chapter.chapterTitle, markdown: `# Chapter ${chapter.chapterNumber}: ${chapter.chapterTitle}\n\n${sections.join("\n\n")}` };
}
