// Offset is fixed by the fictional handbook. Deliberately avoid the host time zone.
export const clockOK=t=>typeof t==='string'&&/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(t);
export function dateOK(s){
 if(typeof s!=='string'||!/^20\d\d-\d\d-\d\d$/.test(s))return false;
 const d=new Date(s+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
}
export function stampOK(s){
 return typeof s==='string'&&s.length===22&&dateOK(s.slice(0,10))&&s[10]==='T'&&clockOK(s.slice(11,16))&&s.slice(16)==='+09:00';
}
export const stamp=(day,time)=>day+'T'+time+'+09:00';
export const supported=['ko','en','ja','zh'];
export function gapInMinutes(granted,base){
 const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
 return minutes(granted)-minutes(base);
}
