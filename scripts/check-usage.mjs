// Read-only preflight for the Justgame scheduled task. Never shipped to players.
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';

const windows=new Map([[300,'5h'],[10080,'week']]);
const valid=n=>Number.isFinite(n)&&n>=0&&n<=100;
const unknown=reason=>({decision:'unknown',reason});

function decide(usedPercent,source,reached=false){
  const values=Object.values(usedPercent);
  if(reached||values.some(n=>n>=50))return {decision:'skip',source,usedPercent};
  if(values.length!==windows.size)return {...unknown('incomplete'),source,usedPercent};
  return {decision:'below',source,usedPercent};
}

// Only the account's general Codex allowance counts, not model-specific limits,
// context tokens, credit balances or the number of scheduled runs.
export function rateUsage(result,now=Date.now()/1000){
  const quota=result?.rateLimitsByLimitId?.codex??result?.rateLimits;
  if(!quota||(quota.limitId!=null&&quota.limitId!=='codex'))return unknown('no-codex-limit');
  const used={};
  for(const w of [quota.primary,quota.secondary]){
    const key=windows.get(w?.windowDurationMins);
    if(!key||!valid(w.usedPercent))continue;
    if(w.resetsAt!=null&&(!Number.isSafeInteger(w.resetsAt)||w.resetsAt<=now||
      w.resetsAt>now+w.windowDurationMins*60+60))continue;
    used[key]=Math.max(used[key]??0,w.usedPercent);
  }
  return decide(used,'codex',!!quota.rateLimitReachedType);
}

// Only for fresh values explicitly displayed by the official Usage screen.
// Order is 5 hours, then week. A dash means the window was not visible.
export function displayedUsage([mode,...args]){
  if(!['--remaining','--used'].includes(mode)||args.length!==2)return unknown('invalid-input');
  const used={};
  for(const [i,key] of [...windows.values()].entries()){
    const raw=args[i];
    if(raw==='-')continue;
    if(!/^\d{1,3}(?:\.\d{1,4})?$/.test(raw)||!valid(Number(raw)))return unknown('invalid-input');
    used[key]=mode==='--used'?Number(raw):Number((100-Number(raw)).toFixed(4));
  }
  return decide(used,'display');
}

// No model turn, login flow, purchases or reset requests. Only print the
// selected percentages, never the original response, stderr or account details.
export function queryServer(child,timeoutMs=15000){
  return new Promise(resolve=>{
    let answer,initialized=false,readOnly=false;
    const timer=setTimeout(()=>finish(unknown('timeout')),timeoutMs);
    function finish(value){
      if(answer)return;
      answer=value;
      clearTimeout(timer);
      child.stdin.end();
      const stop=setTimeout(()=>child.kill('SIGKILL'),1000);
      stop.unref();
      child.once('close',()=>clearTimeout(stop));
    }
    const send=msg=>child.stdin.write(JSON.stringify(msg)+'\n');
    child.on('error',err=>finish(unknown(err.code==='ENOENT'?'no-cli':'startup')));
    child.stdin.on('error',()=>finish(unknown('io')));
    child.stderr.on('data',buf=>{
      if(/read-only file system|unable to open database file/i.test(buf.toString()))readOnly=true;
    });
    child.on('close',()=>{
      clearTimeout(timer);
      resolve(answer??unknown(readOnly?'state-unavailable':'server-closed'));
    });
    createInterface({input:child.stdout}).on('line',line=>{
      if(answer)return;
      let msg;
      try{msg=JSON.parse(line);}catch{return;}
      if(!initialized&&msg?.id===1){
        if(!msg.result)return finish(unknown('init-failed'));
        initialized=true;
        send({method:'initialized'});
        send({id:2,method:'account/rateLimits/read'});
      }else if(initialized&&msg?.id===2){
        finish(msg.error?unknown('query-failed'):rateUsage(msg.result));
      }
    });
    send({id:1,method:'initialize',params:{clientInfo:{name:'justgame_usage',version:'1.0.0'}}});
  });
}

async function liveUsage(){
  // Run outside the checkout so project settings cannot customize the reader.
  const dir=await mkdtemp(join(tmpdir(),'justgame-usage-'));
  try{
    const child=spawn('codex',['app-server','--listen','stdio://','-c','sqlite_home='+JSON.stringify(dir),
      '-c','log_dir='+JSON.stringify(dir)],{cwd:dir,stdio:'pipe'});
    return await queryServer(child);
  }finally{
    await rm(dir,{recursive:true,force:true});
  }
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
  const args=process.argv.slice(2);
  const result=args.length?displayedUsage(args):await liveUsage().catch(()=>unknown('local-error'));
  console.log(JSON.stringify(result));
  process.exitCode={below:0,skip:10,unknown:20}[result.decision];
}
