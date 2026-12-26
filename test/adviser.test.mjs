import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {root,json} from '../scripts/tools.mjs';
import {input,topics} from '../scripts/book.mjs';
import {parseReturned} from '../scripts/evidence.mjs';
import {advise} from '../lib/adviser.mjs';

const read=name=>json(join(root,name+'.json'));
const files=input();
const book=Object.fromEntries(topics.map(t=>[t,parseReturned(t,'source: notes/'+t+'.md\n\n'+files[t+'.md'])]));
const fixture={book,trace:read('evidence/sources'),pin:read('evidence/pin')};
const adviseRequest=request=>advise(fixture,request);
const mixed=read('examples/mixed'),clean=read('examples/clean');
test('adviser can draft from the book and check a complete set',()=>{
 const generated=adviseRequest({context:clean.context});
 assert.equal(generated.status,'draft');
 assert.deepEqual(generated.cards,clean.cards);
 const checked=adviseRequest(clean);
 assert.equal(checked.status,'match');
 assert.equal(checked.sources.length,4);
 assert(!('cards' in checked));
});
test('mixed drafts return only the necessary corrections with source references',()=>{
 const result=adviseRequest(mixed);
 assert.equal(result.status,'hold');
 assert.deepEqual(result.issues,[
  {language:'ja',code:'departure-line',expected:clean.cards.ja.split('\n')[0]},
  {language:'zh',code:'key-line',expected:clean.cards.zh.split('\n')[1]}
 ]);
 assert.equal(result.basis.rule,'AC8');assert.deepEqual(result.basis.ids,['E3']);
 assert.deepEqual(result.sources.map(s=>s.topic),topics);
});
test('review output omits submitted free text and unexpected property names',()=>{
 const result=adviseRequest({context:clean.context,cards:{...clean.cards,ja:'guest text','random label':'untrusted'}});
 assert.equal(result.status,'hold');
 assert.doesNotMatch(JSON.stringify(result),/guest text|random label|untrusted/);
 assert.equal(adviseRequest({context:clean.context,cards:null}).reason,'missing-cards');
});
test('incomplete contexts and stale data return no suggested copy',()=>{
 for(const request of [null,{},read('examples/expired')]){
  const decision=adviseRequest(request);
  assert.equal(decision.status,'hold');assert(!('cards' in decision));assert(!('basis' in decision));
 }
});
