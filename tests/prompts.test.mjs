import assert from 'node:assert/strict';
import test from 'node:test';
import {outlineSystemPrompt,outlineUserPrompt,chapterSystemPrompt,chapterUserPrompt,chapterPartUserPrompt} from '../lib/prompts.ts';

const chapter={chapterNumber:2,chapterTitle:'Ordering food in Thai',estimatedPages:8,coreGoal:'Order a meal politely',sections:['Useful phrases','Dialogue','Practice'],prerequisiteConceptsCovered:['Greetings']};

test('outline and chapter systems adapt language lessons and make diagrams optional',()=>{
 for(const prompt of [outlineSystemPrompt,chapterSystemPrompt]){
  assert.match(prompt,/Diagrams are optional/);
  assert.match(prompt,/original script/);
  assert.match(prompt,/dialogues/);
  assert.doesNotMatch(prompt,/Act as a.*technical (?:author|curriculum)/);
 }
 assert.match(outlineUserPrompt('Thai for Burmese speakers'),/Thai for Burmese speakers/);
 assert.doesNotMatch(outlineUserPrompt('Thai'),/for the technical topic/);
});

test('full chapter and focused repair do not reintroduce mandatory architecture or code',()=>{
 const full=chapterUserPrompt({bookTitle:'Everyday Thai',chapter,minimumMarkdownLength:8000,topic:'Thai for beginners, explain in Burmese'});
 assert.match(full,/Original learning request.*Thai for beginners, explain in Burmese/);
 assert.doesNotMatch(full,/comparison with traditional methods, a Mermaid architecture diagram|Use current stable patterns and modern code examples/);
 assert.match(full,/Comparisons and diagrams are optional/);
 assert.match(full,/model answers/);
 for(const part of ['I','II','III','IV'])assert.ok(full.includes('## Part '+part+' - '));
 const repair=chapterPartUserPrompt({bookTitle:'Everyday Thai',chapter,part:{marker:'II',title:'Core concepts'},target:2800,previousDraft:'Structural Architecture Diagram',topic:'Thai for beginners, explain in Burmese'});
 assert.match(repair,/Original learning request.*Thai for beginners, explain in Burmese/);
 assert.match(repair,/Diagrams are optional/);
 assert.match(repair,/do not preserve an unnecessary architecture diagram/);
 assert.match(repair,/Romanization.*do not replace/);
 assert.match(repair,/at least 2800 characters/);
});
