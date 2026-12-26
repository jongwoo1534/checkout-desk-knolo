import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, writeFileSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
export const root=fileURLToPath(new URL('../',import.meta.url));
const path=name=>join(root,'node_modules','@knolo',name,'bin',name==='cli'?'knolo.mjs':'knolo-'+name+'.mjs');
export const bin=Object.fromEntries(['cli','mcp','box'].map(k=>[k,path(k)]));
export const json=file=>JSON.parse(readFileSync(file,'utf8'));
export const write=(file,val)=>writeFileSync(file,JSON.stringify(val,null,2)+'\n');
export const folder=p=>{mkdirSync(p,{recursive:true});return p};
export const scratch=(prefix='run-')=>mkdtempSync(join(folder(join(root,'.work')),prefix));
export function environment(temp){
 const env=Object.create(null);
 for(const k of ['Path','PATH','SystemRoot','SYSTEMROOT','windir','COMSPEC','LANG','LC_ALL'])if(process.env[k])env[k]=process.env[k];
 return {...env,HOME:temp,USERPROFILE:temp,GROK_HOME:join(temp,'empty'),TMPDIR:temp,TEMP:temp,TMP:temp,NO_COLOR:'1',TZ:'UTC'};
}
export function run(temp,kind,...args){
 const child=spawnSync(process.execPath,[bin[kind],...args],{cwd:temp,env:environment(temp),windowsHide:true,timeout:30000,encoding:'utf8',maxBuffer:8*1024*1024});
 if(child.error)throw child.error;
 if(child.status!==0)throw Error('Knolo '+kind+' '+args[0]+' failed ('+child.status+'). '+(child.stderr||child.stdout).slice(0,450));
 return child.stdout.trim();
}
export function box(temp,documents){
 const src=folder(join(temp,'notes')),out=join(temp,'image'),config=join(temp,'build.json');
 for(const [file,note] of Object.entries(documents)){
   if(!/^[a-z0-9-]+\.md$/.test(file)||typeof note!=='string')throw Error('Expected an explicit markdown input');
   writeFileSync(join(src,file),note.replaceAll('\r\n','\n'));
 }
 const scopes={files:{roots:[src]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}};
 write(config,{output:out,grokHome:join(temp,'empty'),agentId:'desk',agents:['desk'],scopes});
 run(temp,'box','build','--config',config);
 const pub=folder(join(temp,'share'));
 run(temp,'box','export','--config',config,'--out',pub,'--license','Apache-2.0');
 const pack=join(pub,'files.v5');
 if(!readFileSync(pack).equals(readFileSync(join(out,'files.v5'))))throw Error('Image copy differs from build output');
 return {pack,policy:join(out,'policy.json'),config:json(join(out,'knolo-mcp.json')),pins:json(join(out,'pins.json'))};
}
