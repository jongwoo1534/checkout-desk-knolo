import {readFileSync} from 'node:fs';
import {collect,checkedDir} from './evidence.mjs';
import {scratch} from './tools.mjs';
import {advise} from '../lib/adviser.mjs';

try{
 const [file,...rest]=process.argv.slice(2);
 if(!file||rest.length)throw Error('Expected a single JSON filename, or - for stdin');
 const text=readFileSync(file==='-'?0:file,'utf8').replace(/^\uFEFF/,'');
 if(text.length>16384)throw Error('The example accepts up to 16,384 characters');
 const request=JSON.parse(text);
 const fixture=await collect(scratch('desk-'),checkedDir,{log:()=>{}});
 console.log(JSON.stringify(advise(fixture,request),null,2));
}catch{
 console.error('No decision. Check the local JSON input and run npm run review for source diagnostics.');
 process.exitCode=1;
}
