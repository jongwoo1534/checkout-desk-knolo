// Index values in the actual returned object. A JS string index would be
// wrong here: all four DESK records have a multilingual preamble.
const utf8=new TextEncoder();
const byteSize=text=>utf8.encode(text).length;
const component=key=>String(key).replaceAll('~','~0').replaceAll('/','~1');
export const fieldKey=(topic,...parts)=>topic+'#/'+parts.map(component).join('/');

export function indexFields({objects,trace,book}){
 const fields=new Map(),seen=new Set();
 if(trace.length!==4)throw Error('Expected four retrieved objects');
 for(const {topic,bytes} of trace){
  if(!['journal','calendar','extensions','cards'].includes(topic)||seen.has(topic))throw Error('Unrecognized or duplicate chapter');
  seen.add(topic);
  const content=objects[topic],row=book[topic];
  if(row.topic!==topic||!content.startsWith('source: notes/'+topic+'.md\n')||byteSize(content)!==bytes)
   throw Error('Object mismatch for '+topic);
  const marker='\nDESK ',first=content.indexOf(marker);
  const line=JSON.stringify(row);
  if(first<0||first!==content.lastIndexOf(marker)||content.slice(first+marker.length).split('\n')[0]!==line)
   throw Error('Expected one matching compact DESK record for '+topic);
  const start=byteSize(content.slice(0,first+marker.length));

  // Walk the same compact serialization in order. Equal values in different
  // rows must remain separate. The bounds cover a complete JSON token.
  function visit(value,parts,offset){
   const begin=offset;
   if(value===null||typeof value!=='object')offset+=byteSize(JSON.stringify(value));
   else {
    const array=Array.isArray(value);
    offset++; // opening bracket
    let comma=false;
    for(const [key,child] of Object.entries(value)){
     if(comma)offset++;
     comma=true;
     if(!array)offset+=byteSize(JSON.stringify(key))+1;
     offset=visit(child,[...parts,key],offset);
    }
    offset++;
   }
   if(parts.length)fields.set(fieldKey(topic,...parts),{start:begin,end:offset,value});
   return offset;
  }
  if(visit(row,[],start)!==start+byteSize(line))throw Error('Incomplete record');
 }
 return fields;
}

// Resolve only the evidence actually used by a particular review.
export function decisionFields(book,context,report,reference){
 if(report.reason==='stale-journal')return {through:reference('journal','through')};
 if(!report.basis)return {};
 const {ids,rule,ignored}=report.basis;
 const {cards,calendar,journal,extensions}=book;
 const i=calendar.rows.findIndex(r=>r[0]===rule);
 const b=journal.bookings.findIndex(([label,property,date])=>label===context.label&&property===context.property&&date===context.departure);
 if(i<0||b<0)throw Error('Unknown booking or rule');
 const location=cards.locations.indexOf(calendar.rows[i][5]);
 if(location<0)throw Error('Unknown key handoff');
 const eventIndex=id=>journal.events.findIndex(r=>r[0]===id);
 const scope={
  booking:reference('journal','bookings',b),through:reference('journal','through'),
  rule:reference('calendar','rows',i)
 };
 const time=[reference('calendar','rows',i,4)];
 for(const id of ids){
  const index=eventIndex(id),action=journal.events[index][5];
  const grant=action===extensions.grant;
  if(!grant&&action!==extensions.revert)throw Error('Inconsistent decision');
  time.push(reference('journal','events',index),reference('extensions',grant?'grant':'revert'));
  if(grant)time.push(reference('journal','events',index,6),reference('calendar','rows',i,6));
 }
 const passive=ignored.filter(([,why])=>why==='no-change').map(([id])=>{
  const index=eventIndex(id),which=extensions.passive.indexOf(journal.events[index][5]);
  return [reference('journal','events',index),reference('extensions','passive',which)];
 });
 const key=[reference('calendar','rows',i,5),reference('cards','locations',location)];
 const wording=Object.fromEntries(cards.phrases.map(([lang],r)=>[lang,{
  departure:reference('cards','phrases',r,1),
  key:reference('cards','phrases',r,2+location)
 }]));
 return {scope,time:[...new Set(time)],passive,key,wording};
}
