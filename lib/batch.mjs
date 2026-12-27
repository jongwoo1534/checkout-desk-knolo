import {advise} from './adviser.mjs';
import {decisionFields,fieldKey,indexFields} from './fields.mjs';

function checkList(list){
 if(!Array.isArray(list)||list.length<1||list.length>50)
  throw Error('Expected 1 to 50 requests');
 for(const r of list){
  if(!r||Array.isArray(r)||typeof r!=='object'||JSON.stringify(r).length>16384)
   throw Error('Each request should be a JSON object up to 16,384 characters');
 }
}

export function reviewBatch(fixture,requests){
 checkList(requests);
 return renderBatch(fixture,requests);
}
function renderBatch(fixture,requests){
 const {book,pin,trace}=fixture,index=indexFields(fixture);
 const spans={},counts={draft:0,match:0,hold:0};
 const reference=(...parts)=>{
  const key=fieldKey(...parts);
  if(!index.has(key))throw Error('Unresolved field '+key);
  spans[key]=index.get(key);
  return key;
 };
 const items=requests.map((request,position)=>{
  const {schema,sources,pin:checked,...report}=advise(fixture,request);
  const evidence=decisionFields(book,request.context,report,reference);
  for(const issue of report.issues??[]){
   const words=evidence.wording?.[issue.language];
   if(issue.code==='departure-line')issue.fields=[...evidence.time,words.departure];
   if(issue.code==='key-line')issue.fields=[...evidence.key,words.key];
  }
  counts[report.status]++;
  return {position,...report,evidence};
 });
 return {schema:'checkout-desk/batch-1',pin,sources:trace,counts,items,spans};
}

// The loader is shared by the entire batch. Nothing is emitted here.
export async function readBatch(stream,load){
 let size=0;
 const parts=[];
 for await(const chunk of stream){
  const bytes=Buffer.from(chunk);
  size+=bytes.length;
  if(size>1024*1024)throw Error('Batch exceeds 1 MiB');
  parts.push(bytes);
 }
 const requests=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)));
 checkList(requests);
 return renderBatch(await load(),requests);
}
