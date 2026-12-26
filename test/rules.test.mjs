import test from 'node:test';
import assert from 'node:assert/strict';

import {compareCards,resolveDesk} from '../lib/desk.mjs';
import {stampOK,clockOK,dateOK,stamp} from '../lib/clock.mjs';
import {scenario,scenarios} from '../lib/scenarios.mjs';
import {parseReturned} from '../scripts/evidence.mjs';
import {questions,input as files} from '../scripts/book.mjs';
import {reportFor} from '../scripts/summary.mjs';

const inputs=files();
const book=Object.fromEntries(Object.keys(questions).map(t=>[t,
 parseReturned(t,'source: notes/'+t+'.md\nlocator: local test\n\n'+inputs[t+'.md'])]));
const at=hhmm=>scenario(stamp('2027-03-01',hhmm));
const sample=at('09:20');
const amend=(patch,c=sample)=>{const b=structuredClone(book);patch(b);return resolveDesk(b,c)};
const make=(when,state,t,id='E88')=>[id,'B7','ALDER','2027-03-01',stamp('2027-03-01',when),state,t];
function held(out,reason){
 assert.equal(out.status,'hold');assert.equal(out.reason,reason);assert.deepEqual(out.cards,{});assert(!Object.hasOwn(out,'time'));
}
test('five checkpoints around approval, refusal and revocation',()=>{
 const cases=[
  ['09:19','standard','10:30',0],['09:20','approved','12:30',120],
  ['09:25','approved','12:30',120],['09:29','approved','12:30',120],['09:30','revoked','10:30',0],
 ];
 for(const [time,reason,want,n] of cases){
  const out=resolveDesk(book,at(time));assert.equal(out.time,want);assert.equal(out.reason,reason);
  assert.equal(out.location,'desk');assert.equal(out.rule,'AC8');assert.equal(out.extensionMinutes,n);
 }
});
test('known at 23:56 but due next day, lookup uses departure date',()=>{
 const answer=resolveDesk(book,scenarios[0][1]);assert.equal(answer.rule,'AC8');assert.equal(answer.time,'10:30');
 assert.deepEqual(answer.ids,[]);assert(answer.ignored.some(([i,r])=>i==='E2'&&r==='no-change'));
 assert(answer.ignored.some(([i,r])=>i==='E3'&&r==='not-yet-known'));
});
test('property and date each scope the repeated B7 label',()=>{
 const b=resolveDesk(book,scenarios[1][1]),y=resolveDesk(book,scenarios[5][1]);
 assert.deepEqual([b.time,b.location,b.ids],['13:00','table',['E6']]);
 assert.deepEqual([y.time,y.location,y.ids],['13:00','box',['E1']]);
 held(resolveDesk(book,{...sample,label:'B8'}),'booking-not-unique');
 held(amend(b=>b.journal.bookings.push(b.journal.bookings[0])),'booking-not-unique');
});
test('all four authorized sentences carry the right time and local key handoff',()=>{
 const expected=resolveDesk(book,sample);
 assert.deepEqual(expected.cards,{
  ko:'퇴실은 12:30까지입니다.\n열쇠는 프런트에 맡겨 주세요.',
  en:'Your check-out time is 12:30.\nHand the key to reception.',
  ja:'チェックアウトは12:30までです。\n鍵はフロントへお返しください。',
  zh:'请于12:30前退房。\n请把钥匙交给前台。'
 });
 assert.deepEqual(compareCards(expected,expected.cards),{status:'match',issues:[]});
});
test('the problem is localized to two lines, despite valid evidence for every source',()=>{
 const out=reportFor(book);assert.equal(out.audit.status,'hold');
 assert.deepEqual(out.audit.issues,[['ja','departure-line'],['zh','key-line']]);
 const all=out.rows[2].answer;
 for(const language of Object.keys(all.cards)){
   const original=all.cards[language];
   for(const [i,issue] of [[0,'departure-line'],[1,'key-line']]){
    const rows=original.split('\n');rows[i]+='?';
    assert.deepEqual(compareCards(all,{...all.cards,[language]:rows.join('\n')}).issues,[[language,issue]]);
   }
   const copy={...all.cards};delete copy[language];
   assert.deepEqual(compareCards(all,copy).issues,[[language,'missing']]);
 }
 assert.equal(compareCards(all,{...all.cards,es:'extra'}).status,'hold');
 assert.equal(compareCards(all,{...all.cards,ja:all.cards.ja.replace('\n','\r\n')}).status,'match');
 assert.equal(compareCards(all,{...all.cards,ko:all.cards.ko+'\nextra'}).status,'hold');
});
test('no standard-time fallback after the journal horizon',()=>{
 assert.equal(resolveDesk(book,at('10:15')).time,'10:30');
 held(resolveDesk(book,at('10:16')),'stale-journal');
 held(amend(b=>delete b.journal.through),'stale-journal');
 held(amend(b=>delete b.journal.events),'missing-events');
 held(amend(b=>b.journal.through=stamp('2027-03-01','11:00'),at('10:30')),'departure-already-due');
});
test('hold the batch for a gap or overlap in the calendar',()=>{
 held(amend(b=>b.calendar.rows.splice(1,1)),'calendar-not-unique');
 held(amend(b=>b.calendar.rows.push(['AC9',...b.calendar.rows[1].slice(1)])),'calendar-not-unique');
 held(amend(b=>b.calendar.rows[1][3]='2027-03-01'),'invalid-calendar');
 held(amend(b=>b.calendar.rows[1][5]='unknown'),'invalid-phrases');
});
test('coincident approvals need agreement, and only the latest decisive instant counts',()=>{
 const add=(status,time,when='09:20')=>amend(b=>b.journal.events.push(make(when,status,time)));
 held(add('approved','12:00'),'decision-conflict');
 held(add('revoked',null),'decision-conflict');
 assert.deepEqual(add('approved','12:30').ids,['E3','E88']);
 assert.equal(add('approved','12:00','09:19').time,'12:30');
 assert.equal(add('requested','14:01').time,'12:30');
 assert.equal(add('declined','13:00').time,'12:30');
 assert.equal(add('approved','14:00','09:21').time,'12:30');
});
test('boundary minutes and unknown states are explicit',()=>{
 const one=(v,action='approved')=>amend(b=>{b.journal.events=[make('09:10',action,v)]});
 for(const val of ['10:29','10:30','13:01'])held(one(val),'outside-window');
 assert.equal(one('13:00').time,'13:00');assert.equal(one('10:31').extensionMinutes,1);
 held(one('12:30','tentative'),'unrecognized-event');
 held(one('03:60'),'invalid-value');held(one('12:10','revoked'),'invalid-value');
 held(amend(b=>b.extensions.passive.push('approved')),'invalid-event-vocabulary');
});
test('identical event redelivery is harmless, ID reuse is not',()=>{
 const a=amend(b=>b.journal.events.push(b.journal.events[4]));
 assert.deepEqual(a,resolveDesk(book,sample));
 held(amend(b=>b.journal.events.push(make('09:00','approved','11:30','E3'))),'id-conflict');
});
test('every minute and every valid approval amount in the 150-minute window',()=>{
 const atMinute=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 for(let i=0;i<1440;i++){
  const value=atMinute(i),decision=amend(b=>{b.journal.events=[make('08:30','approved',value)]});
  if(i<=630||i>780)held(decision,'outside-window');
  else{assert.equal(decision.time,value);assert.equal(decision.extensionMinutes,i-630)}
 }
});
test('an absent language, duplicated language or extra time slot cannot yield cards',()=>{
 held(amend(b=>b.cards.phrases.pop()),'invalid-phrases');
 held(amend(b=>b.cards.phrases[1][0]='ko'),'invalid-phrases');
 held(amend(b=>b.cards.phrases[0][1]+='{time}'),'invalid-phrases');
 held(amend(b=>b.cards.phrases[0][2]+=' 15:00'),'invalid-phrases');
 held(amend(b=>delete b.cards),'incomplete-handbook');
});
test('reject calendar rollover and offsets the exercise does not support',()=>{
 assert(dateOK('2028-02-29'));assert(!dateOK('2027-02-29'));
 assert(!clockOK('24:00'));assert(!clockOK('9:00'));assert(!clockOK('10:60'));
 for(const s of ['2027-02-30T09:00+09:00','2027-03-01T09:00Z','2027-03-01T09:00+08:00','2027-03-01 09:00+09:00']){
  assert(!stampOK(s));held(resolveDesk(book,scenario(s)),'invalid-context');
 }
 held(amend(b=>b.journal.events[0][4]='broken'),'invalid-event-instant');
 held(amend(b=>b.journal.events.push(null)),'invalid-event-key');
});
function* permutations(arr){
 if(!arr.length){yield [];return}
 for(let i=0;i<arr.length;i++){
  for(const tail of permutations(arr.slice(0,i).concat(arr.slice(i+1))))yield [arr[i],...tail];
 }
}
test('all 720 input orders give the same seven decisions and explanation traces',()=>{
 const golden=scenarios.map(([,c])=>resolveDesk(book,c));let n=0;
 for(const events of permutations(book.journal.events)){
  const b={...book,journal:{...book.journal,events}};
  scenarios.forEach(([,c],i)=>assert.deepEqual(resolveDesk(b,c),golden[i]));n++;
 }
 assert.equal(n,720);
});
test('reject missing, duplicate and mixed chapters',()=>{
 assert.throws(()=>parseReturned('calendar','source: notes/journal.md\n\n'+inputs['calendar.md']));
 assert.throws(()=>parseReturned('calendar','source: notes/calendar.md\n\n'+inputs['journal.md']));
 assert.throws(()=>parseReturned('calendar','source: notes/calendar.md\n\n'+inputs['calendar.md']+'\nDESK {}'));
 assert.throws(()=>parseReturned('calendar','source: notes/calendar.md\n\nno table here'));
});
