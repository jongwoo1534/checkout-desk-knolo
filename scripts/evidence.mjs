import {join} from 'node:path';
import {copyFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {box,run,root,folder,write,json} from './tools.mjs';
import {mount} from './mount.mjs';
import {questions,topics,input} from './book.mjs';
const checked=(s,what)=>{try{return JSON.parse(s)}catch{throw Error('Expected JSON from '+what)}};
export const checkedDir=join(root,'evidence');
export const asset=directory=>({pack:join(directory,'desk.v5'),pin:json(join(directory,'pin.json')),policy:join(directory,'policy.json')});
export function prepare(temp,directory,documents=input()){
 const b=box(temp,documents);
 const pin=b.pins.scopes.files;
 const names=Object.keys(b.pins.scopes);assert.deepEqual(names,['files']);
 const valid=checked(run(temp,'cli','verify',b.pack),'knolo verify');
 assert.equal(valid.stateRoot,pin.stateRoot);
 write(join(folder(directory),'pin.json'),{sha256:pin.sha256,stateRoot:pin.stateRoot});
 copyFileSync(b.pack,join(directory,'desk.v5'));
 copyFileSync(b.policy,join(directory,'policy.json'));
 return asset(directory);
}
export function parseReturned(topic,content){
 const head='source: notes/'+topic+'.md\n';
 assert.ok(content.startsWith(head),'Incorrect document for '+topic);
 const notes=content.split('\n').filter(line=>line.startsWith('DESK '));
 assert.equal(notes.length,1,'One structured block expected in '+topic);
 const record=JSON.parse(notes[0].slice(5));assert.equal(record.topic,topic);
 return record;
}
function paths(directory,topic){
 const f=suffix=>join(folder(join(directory,'receipts')),topic+'.'+suffix+'.json');
 return {bundle:f('bundle'),verify:f('verify'),cite:f('cite')};
}
function validateResult(temp,directory,topic,saving){
 const {bundle,verify,cite}=paths(directory,topic),{pack,pin}=asset(directory);
 const replay=checked(run(temp,'cli','receipt','verify',bundle,'--pack',pack),'receipt verify');
 assert.equal(replay.ok,true);assert.equal(replay.decision,'allow');
 assert.equal(replay.integrity,'record-and-replay');assert.equal(replay.byteSha256,pin.sha256);
 assert.equal(replay.stateRoot,pin.stateRoot);
 const citation=checked(run(temp,'cli','receipt','cite',bundle,'--pack',pack),'receipt cite');
 assert.equal(citation.version,'knolo-verified-answer-v1');assert.equal(citation.pack.stateRoot,pin.stateRoot);
 assert.equal(citation.pack.byteSha256,pin.sha256);
 if(saving){write(verify,replay);write(cite,citation)}
 else{assert.deepEqual(replay,json(verify));assert.deepEqual(citation,json(cite))}
 const {receipt}=json(bundle);
 assert.equal(receipt.query,questions[topic]);assert.equal(receipt.receiptId,replay.receiptId);
 assert.equal(receipt.match,'all');assert.equal(receipt.hitCount,1);
 assert.equal(receipt.returned.length,1);
 const ref=receipt.returned[0];
 assert.equal(receipt.queryResult.hits[0].objectId,ref.objectId);
 return {ref,citation,receipt};
}
export async function collect(temp,directory,{writeReceipts=false,documents=input(),log=console.log}={}){
 const current=asset(directory),{pin}=current;
 return mount(temp,current,async({tools,call,config})=>{
  for(const name of ['knolo_search','knolo_verify','knolo_get'])assert.ok(tools.some(t=>t.name===name));
  const probed=await call('knolo_verify',{imageId:'handbook'});
  assert.equal(probed.results.length,1);
  assert.equal(probed.results[0].byteSha256,pin.sha256);assert.equal(probed.results[0].stateRoot,pin.stateRoot);
  const book={},trace=[],objects={};
  for(const topic of topics){
   const query=questions[topic];
   const answer=await call('knolo_search',{query,imageIds:['handbook'],limit:5});
   assert.equal(answer.hits.length,1,'Expected one complete match for '+topic);
   const hit=answer.hits[0];
   assert.equal(hit.match,'all');assert.equal(hit.imageId,'handbook');assert.equal(hit.stateRoot,pin.stateRoot);
   if(writeReceipts){
    const out=paths(directory,topic).bundle;
    const response=checked(run(temp,'cli','receipt','export',hit.receiptId,'--config',config,'--out',out),'receipt export');
    assert.equal(response.ok,true);
   }
   const {ref,citation,receipt}=validateResult(temp,directory,topic,writeReceipts);
   assert.equal(hit.objectId,ref.objectId);assert.equal(hit.planRoot,receipt.queryResult.planRoot);
   assert.equal(hit.resultRoot,receipt.queryResult.resultRoot);
   const {imageId,objectId,stateRoot}=hit;
   const doc=await call('knolo_get',{imageId,objectId,stateRoot});
   assert.equal(doc.objectId,ref.objectId);assert.equal(doc.stateRoot,pin.stateRoot);
   assert.equal(ref.start,0);assert.equal(ref.end,Buffer.byteLength(doc.content,'utf8'),'Incomplete byte range for '+topic);
   assert.equal(doc.content.split('\n\n').slice(1).join('\n\n').trimEnd(),documents[topic+'.md'].trimEnd(),'Returned text must match the packaged source');
   book[topic]=parseReturned(topic,doc.content);
   objects[topic]=doc.content;
   trace.push({topic,query,receiptId:receipt.receiptId,objectId,bundleSha256:citation.bundleSha256,bytes:ref.end});
   log(topic.padEnd(12),query.padEnd(23),ref.end+' bytes',receipt.receiptId,'OK');
  }
  return {book,trace,pin,objects};
 });
}
