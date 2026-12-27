import {join} from 'node:path';
import assert from 'node:assert/strict';
import {scratch,json,root} from './tools.mjs';
import {collect,checkedDir} from './evidence.mjs';
import {printReport,reportFor} from './summary.mjs';
import {reviewBatch} from '../lib/batch.mjs';

const fixture=await collect(scratch('read-'),checkedDir);
const {book,trace,pin,objects}=fixture;
assert.deepEqual(trace,json(join(checkedDir,'sources.json')));
const review=reportFor(book);
assert.deepEqual(review,json(join(checkedDir,'decisions.json')));
console.log('Verified image '+pin.sha256);
printReport(review);

const batch=reviewBatch(fixture,json(join(root,'examples','shift.json')));
assert.deepEqual(batch.counts,{draft:2,match:1,hold:2});
for(const [id,{start,end,value}] of Object.entries(batch.spans)){
 const object=Buffer.from(objects[id.split('#')[0]],'utf8');
 assert.equal(object.subarray(start,end).toString('utf8'),JSON.stringify(value));
}
const [time,key]=batch.items[2].issues;
assert.equal(time.language,'ja');
assert.equal(key.language,'zh');
assert.equal(batch.spans[time.fields.at(-1)].value.replace('{time}','12:30'),time.expected);
assert.equal(batch.spans[key.fields.at(-1)].value,key.expected);
console.log('Shift review:',batch.items.length,'requests,',trace.length,'lookups,',Object.keys(batch.spans).length,'UTF-8 ranges checked.');
