// Change one invented approval in a temporary copy. The checked-in pack is read only.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {scratch,json} from './tools.mjs';
import {input} from './book.mjs';
import {prepare,collect,checkedDir} from './evidence.mjs';
import {resolveDesk,compareCards} from '../lib/desk.mjs';
import {reviewBatch} from '../lib/batch.mjs';
import {scenarios} from '../lib/scenarios.mjs';

const documents=input(),temp=scratch('variation-'),where=join(temp,'candidate');
const rows=documents['journal.md'].split('\n');
const i=rows.findIndex(l=>l.startsWith('DESK '));
const data=JSON.parse(rows[i].slice(5));
const approval=data.events.find(r=>r[0]==='E3');
assert.equal(approval[6],'12:30');
approval[6]='12:05';
rows[i]='DESK '+JSON.stringify(data);
documents['journal.md']=rows.join('\n');
const {pin}=prepare(temp,where,documents);
assert.notEqual(pin.stateRoot,json(join(checkedDir,'pin.json')).stateRoot);
const fixture=await collect(temp,where,{writeReceipts:true,documents});
const {book}=fixture;
const batch=reviewBatch(fixture,[{context:scenarios[3][1]}]);
const field=batch.items[0].evidence.time.find(k=>batch.spans[k].value==='12:05');
assert.ok(field?.startsWith('journal#/events/'));
const {start,end}=batch.spans[field];
assert.equal(Buffer.from(fixture.objects.journal).subarray(start,end).toString('utf8'),'"12:05"');
const previous=json(join(checkedDir,'decisions.json')).rows;
const changed=[];
for(const [index,[title,c]] of scenarios.entries()){
 const a=resolveDesk(book,c),old=previous[index].answer;
 if(![2,3].includes(index)){assert.deepEqual(a,old);continue}
 changed.push(title);
 assert.equal(a.time,'12:05');
 assert.equal(a.extensionMinutes,95);
 assert.deepEqual(a.ids,['E3']);
 const audit=compareCards(a,old.cards);
 assert.deepEqual(audit.issues,['ko','en','ja','zh'].map(lang=>[lang,'departure-line']));
 for(const lang of Object.keys(a.cards))assert.equal(a.cards[lang],old.cards[lang].replace('12:30','12:05'));
}
assert.equal(changed.length,2);
console.log('Fresh image, four freshly verified receipts. Only E3-dependent drafts changed.');
console.log('12:30 -> 12:05 in four languages for '+changed.join(' and ')+'.');
console.log('Key locations, other stays, revocation and hold did not change.');
