import {createReadStream} from 'node:fs';
import {readBatch} from '../lib/batch.mjs';
import {collect,checkedDir} from './evidence.mjs';
import {scratch} from './tools.mjs';

try{
 const [path,...extra]=process.argv.slice(2);
 if(!path||extra.length)throw Error('Expected a JSON array file, or - for stdin');
 const result=await readBatch(path==='-'?process.stdin:createReadStream(path),()=>{
  return collect(scratch('batch-'),checkedDir,{log:()=>{}});
 });
 process.stdout.write(JSON.stringify(result,null,2)+'\n');
}catch{
 process.stderr.write('No batch result. Check 1–50 synthetic requests, input size and UTF-8. Run npm run review to check the receipts.\n');
 process.exitCode=1;
}
