import {resolveDesk,compareCards} from './desk.mjs';

// Never echo a submitted card or make a send decision.
export function advise({book,trace,pin},request){
 const sources=trace.map(({topic,receiptId})=>({topic,receiptId}));
 const data={schema:'checkout-desk/1',pin,sources};
 const a=resolveDesk(book,request?.context);
 if(a.status==='hold')return {...data,status:'hold',reason:a.reason,ids:a.ids};
 const basis={rule:a.rule,ids:a.ids,reason:a.reason,ignored:a.ignored};
 if(!Object.hasOwn(request,'cards'))return {...data,status:'draft',basis,cards:a.cards};
 const audit=compareCards(a,request.cards);
 if(audit.status==='match')return {...data,status:'match',basis};
 const issues=audit.issues.map(([language,code])=>{
  if(code==='unexpected-language')return {code};
  const idx=['departure-line','key-line'].indexOf(code);
  return idx<0?{language,code}:{language,code,expected:a.cards[language].split('\n')[idx]};
 });
 return {...data,status:'hold',reason:audit.reason??'copy-review',basis,issues};
}
