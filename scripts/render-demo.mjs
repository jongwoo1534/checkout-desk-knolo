import {join} from 'node:path';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {root,scratch,json} from './tools.mjs';
import {checkedDir,collect} from './evidence.mjs';
import {reportFor} from './summary.mjs';

const content=file=>readFileSync(join(root,file),'utf8').replaceAll('\r\n','\n');
const fixture=await collect(scratch('demo-'),checkedDir);
assert.deepEqual(fixture.trace,json(join(checkedDir,'sources.json')));
assert.deepEqual(reportFor(fixture.book),json(join(checkedDir,'decisions.json')));
const safe=JSON.stringify(fixture).replaceAll('<','\\u003c').replaceAll('&','\\u0026');
const inline=file=>content(file).replace(/^import .*;$/gm,'').replace(/^export /gm,'');
const program=['const fixture='+safe+';',inline('lib/clock.mjs'),inline('lib/desk.mjs'),inline('lib/fields.mjs'),content('demo/interface.mjs')].join('\n');
assert.doesNotMatch(program,/<\/script|\bimport\s/i);
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const output=content('demo/template.html').replace('/*STYLE*/',()=>content('demo/style.css'))
 .replace('/*SCRIPT*/',()=>program).replace('/*LICENSE*/',()=>escape(content('LICENSE')));
if(process.argv.includes('--check'))assert.equal(output,content('demo/index.html'));
else writeFileSync(join(root,'demo','index.html'),output);
console.log('Offline demo checked against four receipts.');
