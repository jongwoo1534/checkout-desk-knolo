import {join} from 'node:path';
import {existsSync} from 'node:fs';
import {scratch,write} from './tools.mjs';
import {prepare,collect,checkedDir} from './evidence.mjs';
import {printReport,reportFor} from './summary.mjs';

const temp=scratch('build-');
const dest=process.argv.includes('--initial')?checkedDir:join(temp,'candidate');
if(existsSync(dest))throw Error('Destination already exists. Use npm run replay for a fresh local check.');
const {pin}=prepare(temp,dest);
console.log(pin);
const {book,trace}=await collect(temp,dest,{writeReceipts:true});
write(join(dest,'sources.json'),trace);
const review=reportFor(book);
write(join(dest,'decisions.json'),review);printReport(review);
console.log('Built in '+dest);
