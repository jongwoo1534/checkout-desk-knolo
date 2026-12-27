// The renderer inlines the same resolver that the command-line tests exercise.
const $=name=>document.getElementById(name);
const node=(tag,text,klass)=>{
 const el=document.createElement(tag);
 el.textContent=text;
 if(klass)el.className=klass;
 return el;
};
const langs={ko:'한국어',en:'English',ja:'日本語',zh:'简体中文'};
const properties={ALDER:'Alder Court',BIRCH:'Birch House'};
const returns={desk:'Reception',box:'Return box',table:'Room table'};
const reasons={
 'other-stay':'separate property or departure date',
 'not-yet-known':'recorded later than the selected time',
 'no-change':'a request or a refusal leaves the current decision in effect',
 'superseded':'replaced by a later decision'
};
const choices=[
 {property:'ALDER',departure:'2027-03-01',start:555,example:5,stops:[[4,'Request'],[5,'Approval'],[10,'Refusal'],[15,'Revocation'],[61,'Past coverage']]},
 {property:'BIRCH',departure:'2027-03-01',start:555,example:4,stops:[[2,'Before approval'],[3,'Approval'],[60,'Last minute covered'],[61,'Past coverage']]},
 {property:'ALDER',departure:'2027-02-28',start:480,example:10,stops:[[2,'Before approval'],[3,'Approval'],[10,'Seven minutes later']]}
];
const pad=n=>String(n).padStart(2,'0');
const hhmm=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const mode=() => choices[Number($('booking').value)];
function mix(a){
 const drafts={...a.cards};
 if(!$('switch').checked)return drafts;
 const otherTime=a.time===a.standard?'12:30':a.standard;
 drafts.ja=drafts.ja.replace(a.time,otherTime);
 const {locations,phrases}=fixture.book.cards;
 const zh=phrases.find(row=>row[0]==='zh');
 const different=locations.findIndex(x=>x!==a.location);
 drafts.zh=drafts.zh.split('\n')[0]+'\n'+zh[2+different];
 return drafts;
}
const positions=indexFields(fixture);
const returned=Object.fromEntries(fixture.trace.map(row=>[row.topic,{...row,bytes:utf8.encode(fixture.objects[row.topic])}]));
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
let current;
function inspectField(id){
 const {start,end,value}=positions.get(id);
 const {bytes,receiptId}=returned[id.split('#')[0]];
 const cut=decode(bytes.subarray(start,end));
 if(cut!==JSON.stringify(value))throw Error('Source slice does not match');
 const left=Array.from(decode(bytes.subarray(0,start))).slice(-32).join('');
 const right=Array.from(decode(bytes.subarray(end))).slice(0,32).join('');
 $('tokenName').textContent=id;
 $('excerpt').replaceChildren('…'+left,node('mark',cut),right+(Array.from(right).length===32?'…':''));
 $('interval').textContent='UTF-8 ['+start+', '+end+') · '+(end-start)+' bytes';
 $('receipt').textContent=receiptId;
 for(const button of $('steps').children)button.setAttribute('aria-pressed',String(button.value===id));
}
function lineProof(){
 const {a,ctx}=current;
 const language=$('locale').value,type=$('line').value;
 const blocked=a.status==='hold',timeLine=type==='departure';
 const basis=blocked?a:{basis:a},evidence=decisionFields(fixture.book,ctx,basis,fieldKey);
 $('locale').disabled=blocked;$('line').disabled=blocked;
 $('steps').replaceChildren();
 const step=(name,path)=>{
  const b=node('button',name);b.value=path;b.type='button';
  b.addEventListener('click',()=>inspectField(path));$('steps').append(b);
 };
 $('traceLabel').textContent=blocked?'Review coverage':'Expected line';
 $('expected').lang=blocked?'en':language;
 if(blocked){
  $('expected').textContent='No guest line. The record ends before the selected minute.';
  step('Last covered minute',evidence.through);
  inspectField(evidence.through);return;
 }
 $('expected').textContent=a.cards[language].split('\n')[Number(!timeLine)];
 step('Booking',evidence.scope.booking);step('Policy '+a.rule,evidence.scope.rule);
 let primary;
 if(timeLine){
  const [standard,decisive,verb,approved,limit]=evidence.time;
  step('Standard '+a.standard,standard);
  if(limit)step('Latest allowed',limit);
  if(decisive){
   step('Decision '+a.ids[0],decisive);step('Status rule',verb);
  }
  if(approved)step('Approved '+a.time,approved);
  for(const [entry,verb] of evidence.passive){
   const event=positions.get(entry).value;
   step(event[0]+' '+event[5],entry);step(event[0]+' effect',verb);
  }
  primary=approved??decisive??standard;
 }else{
  step('Key location',evidence.key[0]);step('Column',evidence.key[1]);
  primary=evidence.wording[language].key;
 }
 step('Wording · '+langs[language],evidence.wording[language][type]);
 inspectField(primary);
}
function traceLine(lang,i){
 $('why').open=true;
 $('locale').value=lang;$('line').value=i?'key':'departure';lineProof();
 $('why').querySelector('summary').focus({preventScroll:true});
 $('why').scrollIntoView({block:'start'});
}
$('locale').addEventListener('change',lineProof);
$('line').addEventListener('change',lineProof);
function paintCards(a){
 const hold=a.status!=='draft';
 $('switch').disabled=hold;
 if(hold)$('switch').checked=false;
 $('copies').replaceChildren();
 const drafts=mix(a),audit=compareCards(a,drafts);
 $('diff').className=audit.status==='hold'?'warn':'';
 $('diff').textContent=hold?'Hold all copies. The journal needs an update.':
  audit.status==='hold'?'Hold the batch. Two lines need attention.':'All eight lines match the retrieved templates.';
 if(hold)return;
 for(const lang of supported){
  const card=node('div',''),heading=node('h3',langs[lang]);
  heading.lang=lang;card.append(heading);
  for(const [i,line] of drafts[lang].split('\n').entries()){
   const flag=audit.issues.some(([l,field])=>l===lang&&field===(i?'key-line':'departure-line'));
   const p=node('p',line,'line'+(flag?' flag':''));
   p.lang=lang;card.append(p);
   if(flag){
    const correction=node('p',i?'Check the key instruction. Use “':'Check the time. Use “','correction');
    const correct=node('span',a.cards[lang].split('\n')[i]);correct.lang=lang;
    const show=node('button',i?'Trace key return':'Trace time','traceButton');
    show.type='button';show.addEventListener('click',()=>traceLine(lang,i));
    correction.append(correct,'”');card.append(correction,show);
   }
  }
  $('copies').append(card);
 }
}
function paint(){
 const choice=mode(),{property,departure,start}=choice;
 const offset=Number($('minute').value),time=hhmm(start+offset);
 const ctx={property,departure,label:'B7',at:stamp(departure,time)};
 const a=resolveDesk(fixture.book,ctx);
 $('clock').textContent=time;
 $('minute').setAttribute('aria-valuetext',time+' local time');
 for(const b of $('stops').children)b.setAttribute('aria-pressed',String(Number(b.value)===offset));
 $('hotel').textContent=properties[property]+' · B7';
 $('ledger').replaceChildren();$('explain').replaceChildren();
 const entries=fixture.book.journal.events.filter(r=>keyMatch(r.slice(1),ctx)&&r[4]<=ctx.at).sort((x,y)=>x[4].localeCompare(y[4]));
 const last=entries.at(-1);
 const latest=last?last[0]+' · '+(last[4].slice(0,10)!==departure?'Previous day, ':'')+last[4].slice(11,16)+' · '+last[5]+(last[6]?' '+last[6]:''):'No decision recorded yet.';
 $('summary').textContent='Latest entry for this stay — '+latest;
 if(a.status==='hold'){
  $('promise').textContent='Hold';$('key').textContent='Staff review';
  $('basis').textContent='The journal ends at 10:15 on 1 March. Ask the desk for a newer record before preparing any guest copy.';
  $('ledger').append(node('span',a.reason));$('explain').append(node('li','No entries were used past the stated coverage.'));
 }else{
  $('promise').textContent=a.time;$('key').textContent=returns[a.location];
  const declined=last?.[5]==='declined';
  const explanation=a.reason==='revoked'?'The extension was revoked. The standard time applies.':
   a.reason==='approved'?(declined?'Declining a further request leaves the earlier approval in effect.':'The approval adds '+a.extensionMinutes+' minutes to the standard time.') :
   last?.[5]==='requested'?'The guest has asked for more time. Staff have not approved a change.':'Use the standard time until an approval is recorded.';
  $('basis').textContent=explanation;
  for(const label of [a.rule+' · '+a.standard,...a.ids.map(x=>x+' · '+a.reason)])$('ledger').append(node('span',label));
  for(const [event,reason] of a.ignored)$('explain').append(node('li',event+' — '+reasons[reason]));
 }
 current={a,ctx};paintCards(a);lineProof();
}
function selectStay(){
 const {stops,example}=mode();
 $('minute').value=String(example);
 $('stops').replaceChildren();
 for(const [offset,name] of stops){
  const b=node('button',name);b.type='button';b.value=String(offset);
  b.addEventListener('click',()=>{$('minute').value=b.value;paint()});
  $('stops').append(b);
 }
 paint();
}
for(const [index,r] of fixture.trace.entries()){
 const item=node('div','','entry'),phrase=node('span',r.query);
 phrase.lang=supported[index];
 item.append(node('strong',r.topic),phrase,node('span',r.bytes+' bytes'),node('code',r.receiptId));
 $('proofs').append(item);
}
$('pin').textContent='sha256  '+fixture.pin.sha256+'\nstateRoot  '+fixture.pin.stateRoot;
$('booking').addEventListener('change',selectStay);
$('minute').addEventListener('input',paint);
$('switch').addEventListener('change',paint);
selectStay();
