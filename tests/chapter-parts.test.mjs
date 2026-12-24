import test from 'node:test';
import assert from 'node:assert/strict';
import { completeChapterParts } from '../lib/chapter-parts.ts';
test('focused repair assembles all exact Part headings and meets full chapter length',async()=>{
 const calls=[];
 const chapter=await completeChapterParts({chapterNumber:2,chapterTitle:'Thai conversation'},8000,async(part,target)=>{calls.push(part.marker);return 'မြန်မာ'.repeat(Math.ceil(target/6)+50);});
 assert.deepEqual(calls,['I','II','III','IV']);assert.ok(chapter.markdown.length>=8000);
 for(const part of calls)assert.ok(chapter.markdown.includes('## Part '+part+' -'));
});
test('short parts receive corrective feedback and are not silently accepted',async()=>{
 let calls=0;
 await assert.rejects(completeChapterParts({chapterNumber:1,chapterTitle:'Test'},8000,async(_part,_target,feedback)=>{calls++;if(calls===2)assert.match(feedback,/only 5 characters/);return 'short';}),/remained too short/);
 assert.equal(calls,2);
});
