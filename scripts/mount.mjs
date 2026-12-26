import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {join} from 'node:path';
import {bin,environment,write,folder} from './tools.mjs';
export async function mount(temp,asset,run){
 const config=join(temp,'desk-mcp.json');
 const {pack,policy,pin}=asset;
 write(config,{agentId:'desk',auditDir:folder(join(temp,'audit')),mounts:[{id:'handbook',path:pack,policyPath:policy,sha256:pin.sha256,stateRoot:pin.stateRoot,agents:['desk'],principal:'box:reader'}]});
 const proc=spawn(process.execPath,[bin.mcp,'--config',config],{cwd:temp,windowsHide:true,env:environment(temp),stdio:['pipe','pipe','pipe']});
 let serial=0,errors='',failure;
 proc.stderr.on('data',chunk=>{errors=(errors+chunk.toString()).slice(-900)});
 const waiters=new Map();
 function fail(error){failure=error;for(const pair of waiters.values())pair.reject(error)}
 proc.on('error',fail);proc.stdin.on('error',fail);
 const done=new Promise(resolve=>proc.once('close',code=>{fail(Error('Knolo MCP closed '+code+' '+errors));resolve()}));
 const reader=createInterface({input:proc.stdout});
 reader.on('line',line=>{
  try{
   if(!line.trim())return;
   const payload=JSON.parse(line),pair=waiters.get(payload.id);
   if(!pair)return;
   if(payload.error)pair.reject(Error(payload.error.message));else pair.resolve(payload.result);
  }catch(err){fail(Error('Invalid MCP response: '+err.message))}
 });
 const send=obj=>proc.stdin.write(JSON.stringify({jsonrpc:'2.0',...obj})+'\n');
 async function rpc(method,params={}){
  if(failure)throw failure;
  const id=++serial;
  let timer;
  try{return await new Promise((resolve,reject)=>{
    timer=setTimeout(()=>reject(Error(method+' exceeded 15s. '+errors)),15000);
    waiters.set(id,{resolve,reject});send({id,method,params});
  })}finally{clearTimeout(timer);waiters.delete(id)}
 }
 async function call(name,args={}){
  const result=await rpc('tools/call',{name,arguments:args});
  const body=result.content?.find(item=>item.type==='text')?.text;
  if(result.isError)throw Error(name+' rejected: '+String(body).slice(0,280));
  if(result.structuredContent)return result.structuredContent;
  return JSON.parse(body);
 }
 try{
  await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'checkout-desk',version:'1.0.0'}});
  send({method:'notifications/initialized'});
  const tools=(await rpc('tools/list')).tools;
  return await run({tools,call,config});
 }finally{
  proc.stdin.end();const fallback=setTimeout(()=>proc.kill(),1800);await done;clearTimeout(fallback);reader.close();
 }
}
