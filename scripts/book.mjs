import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {root} from './tools.mjs';
export const questions={
 calendar:'퇴실시각표',
 extensions:'"extension decisions"',
 cards:'鍵の返却場所',
 journal:'退房时间变更记录'
};
export const topics=Object.keys(questions);
export function input(){
 return Object.fromEntries(topics.map(t=>[t+'.md',readFileSync(join(root,'handbook',t+'.md'),'utf8').replaceAll('\r\n','\n')]));
}
