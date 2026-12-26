import assert from 'node:assert/strict';
import {scenarios} from '../lib/scenarios.mjs';
import {resolveDesk,compareCards} from '../lib/desk.mjs';
export function reportFor(book){
 const rows=scenarios.map(([title,context])=>{
   const answer=resolveDesk(book,context);
   return {title,context,answer};
 });
 const guest=rows[2].answer;
 assert.equal(guest.time,'12:30');
 const initial=rows[0].answer;
 const oldPlace=rows[5].answer;
 const copy={...guest.cards,ja:initial.cards.ja,zh:oldPlace.cards.zh.replace('13:00','12:30')};
 const audit=compareCards(guest,copy);
 assert.deepEqual(audit.issues,[['ja','departure-line'],['zh','key-line']]);
 return {rows,audit:{asOf:rows[2].context.at,copy,...audit}};
}
export function printReport(report){
 for(const {title,answer:a} of report.rows){
  console.log(title.padEnd(26),a.status==='hold'?'HOLD '+a.reason:[a.time,a.location.padEnd(5),a.rule,a.reason,...a.ids].join(' '));
 }
 console.log('Mixed draft:',report.audit.issues.map(pair=>pair.join(' ')).join(', '));
}
