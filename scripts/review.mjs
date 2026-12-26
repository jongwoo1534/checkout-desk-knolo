import {join} from 'node:path';
import assert from 'node:assert/strict';
import {scratch,json} from './tools.mjs';
import {collect,checkedDir} from './evidence.mjs';
import {printReport,reportFor} from './summary.mjs';

const {book,trace,pin}=await collect(scratch('read-'),checkedDir);
assert.deepEqual(trace,json(join(checkedDir,'sources.json')));
const review=reportFor(book);
assert.deepEqual(review,json(join(checkedDir,'decisions.json')));
console.log('Verified image '+pin.sha256);
printReport(review);
