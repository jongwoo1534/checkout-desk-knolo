import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {root,json} from '../scripts/tools.mjs';
import {input,topics} from '../scripts/book.mjs';
import {parseReturned} from '../scripts/evidence.mjs';
import {indexFields} from '../lib/fields.mjs';
import {readBatch,reviewBatch} from '../lib/batch.mjs';
import {advise} from '../lib/adviser.mjs';
const sample=name=>json(join(root,'examples',name+'.json'));
const shift=sample('shift');
const synthetic=()=>{
 const objects={},book={},trace=[];
 const files=input();
 for(const topic of topics){
  const str='source: notes/'+topic+'.md\nlocator: test\n\n'+files[topic+'.md'];
  book[topic]=parseReturned(topic,str);
  objects[topic]=str;
  trace.push({topic,bytes:Buffer.byteLength(str),receiptId:'test-'+topic});
 }
 return {objects,book,trace,pin:{only:'test fixture'}};
};
const fixture=synthetic();
function rewrite(fix,topic){
 const raw=fix.objects[topic];
 const next=raw.slice(0,raw.indexOf('\nDESK '))+'\nDESK '+JSON.stringify(fix.book[topic])+'\n';
 fix.objects[topic]=next;
 fix.trace.find(x=>x.topic===topic).bytes=Buffer.byteLength(next);
}
function readField(fix,id,{start,end,value}){
 const [topic,path]=id.split('#');
 const bytes=Buffer.from(fix.objects[topic]);
 const token=new TextDecoder('utf8',{fatal:true}).decode(bytes.subarray(start,end));
 const field=path.slice(1).split('/').reduce((v,k)=>v[k.replaceAll('~1','/').replaceAll('~0','~')],fix.book[topic]);
 assert.deepEqual(JSON.parse(token),field);
 assert.deepEqual(field,value);
 return token;
}
test('all indexed values are whole UTF-8 tokens even with escaped keys, repeats and emoji',()=>{
 const f=synthetic();
 f.book.cards['a~/b']=['줄\n"☕" ☃','🧾',null,true,2.25,[],{}];
 rewrite(f,'cards');
 const fields=indexFields(f);
 assert.ok(fields.has('cards#/a~0~1b/1'));
 for(const [id,row] of fields)readField(f,id,row);
 const one=fields.get('journal#/events/0/1'),other=fields.get('journal#/events/1/1');
 assert.equal(one.value,other.value);assert.notEqual(one.start,other.start);
 const text=f.objects.cards,k=fields.get('cards#/phrases/2/1');
 assert.ok(k.start>text.indexOf(JSON.stringify(k.value)));
});
test('one load reviews five cases in order and does not alter single-request behavior',async()=>{
 const raw=Buffer.from('\ufeff'+JSON.stringify(shift));
 let loads=0;
 const result=await readBatch(Readable.from(Array.from(raw,b=>Buffer.from([b]))),async()=>{loads++;return fixture});
 assert.equal(loads,1);assert.equal(result.sources.length,4);
 assert.deepEqual(result.counts,{draft:2,match:1,hold:2});
 for(const [pos,row] of result.items.entries()){
  const {position,evidence,...copy}=structuredClone(row);
  assert.equal(pos,position);
  if(copy.issues)for(const issue of copy.issues)delete issue.fields;
  const {pin,sources,schema,...original}=advise(fixture,shift[pos]);
  assert.deepEqual(copy,original);
 }
 for(const [id,span] of Object.entries(result.spans))readField(fixture,id,span);
});
test('a refused request explains the unchanged time and a key error uses separate fields',()=>{
 const out=reviewBatch(fixture,shift),[before,match,refusal,after,stale]=out.items;
 const [ja,zh]=refusal.issues;
 const values=f=>f.map(id=>out.spans[id].value);
 assert.equal(before.evidence.time.length,1);
 assert.equal(match.evidence.scope.rule,refusal.evidence.scope.rule);
 assert.equal(refusal.evidence.passive.length,2);
 assert.deepEqual(refusal.evidence.passive.map(pair=>values(pair)[1]),['requested','declined']);
 assert.equal(ja.language,'ja');
 assert.ok(ja.fields.includes('journal#/events/4/6'));
 assert.ok(values(ja.fields).includes('12:30'));
 assert.equal(values(ja.fields).at(-1).replace('{time}','12:30'),ja.expected);
 assert.deepEqual(values(zh.fields),['desk','desk',zh.expected]);
 assert.equal(zh.language,'zh');
 assert.ok(values(after.evidence.time).includes('revoked'));
 assert.ok(!values(after.evidence.time).includes('12:30'));
 assert.equal(stale.reason,'stale-journal');
 assert.deepEqual(stale.evidence,{through:'journal#/through'});
 assert.ok(!stale.cards);
});
test('a shuffled journal and different approval amount move the evidence with the row',()=>{
 const f=synthetic();
 const events=f.book.journal.events.reverse(),n=events.findIndex(r=>r[0]==='E3');
 events[n][6]='12:05';rewrite(f,'journal');
 f.book.cards.phrases.reverse();rewrite(f,'cards');
 const out=reviewBatch(f,[sample('mixed')]);
 const issue=out.items[0].issues.find(it=>it.language==='ja'&&it.code==='departure-line');
 assert.ok(issue.fields.includes('journal#/events/'+n+'/6'));
 assert.ok(issue.fields.includes('cards#/phrases/1/1'));
 assert.match(issue.expected,/12:05/);
 for(const id of issue.fields)readField(f,id,out.spans[id]);
});
test('no batch or partial output for missing or inconsistent source material',()=>{
 for(const change of [
  f=>{f.trace.length=3},
  f=>{f.trace[0]=f.trace[1]},
  f=>{f.trace[0].bytes--},
  f=>{f.book.journal.events[4][6]='12:25'},
  f=>{f.objects.journal=f.objects.journal.replace('12:30','12:31')},
  f=>{f.objects.journal+='\nDESK {}\n';f.trace.find(t=>t.topic==='journal').bytes=Buffer.byteLength(f.objects.journal)}
 ]){
  const f=synthetic();change(f);assert.throws(()=>reviewBatch(f,shift));
 }
});
test('the same index serves fifty inputs without storing free text or unexpected keys',()=>{
 const input={...shift[1],cards:{...shift[1].cards,ja:'PRIVATE_TEXT',PRIVATE_FIELD:'guest-id'}};
 const out=reviewBatch(fixture,Array(50).fill(input));
 assert.deepEqual(out.counts,{draft:0,match:0,hold:50});
 assert.deepEqual(out.spans,reviewBatch(fixture,[input]).spans);
 assert.doesNotMatch(JSON.stringify(out),/PRIVATE_TEXT|PRIVATE_FIELD|guest-id/);
 assert.deepEqual(reviewBatch(fixture,[{}]).spans,{});
});
test('malformed, oversized and truncated input is rejected before making any queries',async()=>{
 let calls=0;
 const load=()=>{calls++;return fixture};
 for(const raw of ['{}','[]','[null]','[[]]','[',JSON.stringify(Array(51).fill({})),
  JSON.stringify([{key:'x'.repeat(16384)}]),Buffer.from([91,123,125,93,0xc2]),
  Buffer.concat([Buffer.from('[{}]'),Buffer.alloc(1024*1024,32)])]){
  await assert.rejects(()=>readBatch(Readable.from([raw]),load));
 }
 assert.equal(calls,0);
 await assert.rejects(()=>readBatch(Readable.from(['[{}]']),async()=>{throw Error('replay failed')}),/replay failed/);
});
