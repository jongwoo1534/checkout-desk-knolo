import {clockOK,stampOK,dateOK,stamp,supported,gapInMinutes} from './clock.mjs';

const hold=(reason,ids=[])=>({status:'hold',reason,ids:[...ids].sort(),cards:{}});
const tuple=(row,n)=>Array.isArray(row)&&row.length===n;
const keyMatch=(row,c)=>row[0]===c.label&&row[1]===c.property&&row[2]===c.departure;
const id=x=>typeof x==='string'&&/^[A-Z][A-Z0-9-]{0,30}$/.test(x);
const words=x=>typeof x==='string'&&x.trim().length>0&&!/[\r\n]/.test(x);
const distinct=values=>new Set(values).size===values.length;

function render(templates,time,place){
 const {locations,phrases}=templates;
 if(!tuple(locations,3)||!tuple(phrases,4)||!distinct(locations)||
    !['desk','box','table'].every(k=>locations.includes(k)))return;
 if(!locations.includes(place))return;
 const cards={};
 for(const row of phrases){
  if(!tuple(row,5)||!row.every(words))return;
  const [lang,first,...directions]=row;
  if(!supported.includes(lang)||Object.hasOwn(cards,lang))return;
  if(first.split('{time}').length!==2||!distinct(directions))return;
  const literal=first.replace('{time}','')+directions.join('');
  if(/[{}]|\d{1,2}:\d{2}/u.test(literal))return;
  cards[lang]=first.replace('{time}',time)+'\n'+directions[locations.indexOf(place)];
 }
 return cards;
}

// No I/O. Inputs are local fictional records from the four handbook chapters.
export function resolveDesk(book,c){
 if(!c||!id(c.label)||!id(c.property)||!stampOK(c.at)||!dateOK(c.departure))
  return hold('invalid-context');
 if(!['calendar','journal','extensions','cards'].every(t=>book?.[t]?.topic===t))
  return hold('incomplete-handbook');
 const {calendar,journal,extensions,cards}=book;
 if(!stampOK(journal.through)||c.at>journal.through)return hold('stale-journal');
 if(!Array.isArray(journal.bookings)||!journal.bookings.every(r=>tuple(r,3)&&id(r[0])&&id(r[1])&&dateOK(r[2])))
  return hold('invalid-bookings');
 if(journal.bookings.filter(r=>keyMatch(r,c)).length!==1)return hold('booking-not-unique');
 if(!Array.isArray(calendar.rows)||!calendar.rows.every(r=>tuple(r,7)&&id(r[0])&&id(r[1])&&dateOK(r[2])&&dateOK(r[3])&&r[2]<r[3]&&clockOK(r[4])&&clockOK(r[6])&&r[4]<=r[6])||!distinct(calendar.rows.map(r=>r[0])))
  return hold('invalid-calendar');
 const policies=calendar.rows.filter(r=>r[1]===c.property&&r[2]<=c.departure&&c.departure<r[3]);
 if(policies.length!==1)return hold('calendar-not-unique',policies.map(r=>r[0]));
 const [rule,,,,standard,location,limit]=policies[0];
 const {grant,revert,passive}=extensions;
 if(!words(grant)||!words(revert)||!tuple(passive,2)||!passive.every(words)||!distinct([grant,revert,...passive]))
  return hold('invalid-event-vocabulary');
 if(!Array.isArray(journal.events))return hold('missing-events');
 const matches=[],ignored=[],seen=new Map();
 for(const row of journal.events){
  if(!tuple(row,7)||!id(row[0])||!id(row[1])||!id(row[2])||!dateOK(row[3]))return hold('invalid-event-key');
  const [event,,,,when,action,value]=row;
  const fingerprint=JSON.stringify(row);
  if(seen.has(event)){
   if(seen.get(event)!==fingerprint)return hold('id-conflict',[event]);
   continue;
  }
  seen.set(event,fingerprint);
  if(!keyMatch(row.slice(1),c)){ignored.push([event,'other-stay']);continue}
  if(!stampOK(when))return hold('invalid-event-instant',[event]);
  if(when>c.at){ignored.push([event,'not-yet-known']);continue}
  if(![grant,revert,...passive].includes(action))return hold('unrecognized-event',[event]);
  if(action===revert?value!==null:!clockOK(value))return hold('invalid-value',[event]);
  if(passive.includes(action)){ignored.push([event,'no-change']);continue}
  if(action===grant&&(value<=standard||value>limit))return hold('outside-window',[event]);
  matches.push({event,when,action,value});
 }
 const last=matches.reduce((max,r)=>max>r.when?max:r.when,'');
 const latest=matches.filter(r=>r.when===last),ids=latest.map(x=>x.event).sort();
 if(new Set(latest.map(x=>x.value)).size>1)return hold('decision-conflict',ids);
 for(const ev of matches)if(ev.when<last)ignored.push([ev.event,'superseded']);
 const chosen=latest[0],time=chosen?.value??standard;
 if(c.at>=stamp(c.departure,time))return hold('departure-already-due',ids);
 const out=render(cards,time,location);
 if(!out)return hold('invalid-phrases');
 return {status:'draft',rule,standard,location,time,extensionMinutes:gapInMinutes(time,standard),
  reason:chosen?.action??'standard',ids,ignored:ignored.sort(([a],[b])=>a<b?-1:a>b?1:0),cards:out};
}

// A strict check for this fixed template contract. Paraphrases go to a person.
export function compareCards(expected,actual){
 if(expected.status!=='draft')return {status:'hold',reason:expected.reason,issues:[]};
 if(!actual||typeof actual!=='object'||Array.isArray(actual))return {status:'hold',reason:'missing-cards',issues:[]};
 const issues=[];
 for(const lang of supported){
  if(!Object.hasOwn(actual,lang)||typeof actual[lang]!=='string'){issues.push([lang,'missing']);continue}
  const received=actual[lang].replaceAll('\r\n','\n').split('\n');
  const want=expected.cards[lang].split('\n');
  if(received.length!==2)issues.push([lang,'line-count']);
  if(received[0]!==want[0])issues.push([lang,'departure-line']);
  if(received[1]!==want[1])issues.push([lang,'key-line']);
 }
 for(const extra of Object.keys(actual))if(!supported.includes(extra))issues.push([extra,'unexpected-language']);
 return {status:issues.length?'hold':'match',issues};
}
