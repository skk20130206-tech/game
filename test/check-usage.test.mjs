import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {displayedUsage,queryServer,rateUsage} from '../scripts/check-usage.mjs';

const now=1800000000;
const windowOf=(windowDurationMins,usedPercent,resetsAt=now+600)=>({windowDurationMins,usedPercent,resetsAt});
const bucket=(a,b)=>({limitId:'codex',primary:windowOf(300,a),secondary:windowOf(10080,b)});

test('either quota stops work at exactly half, even when the other window is unavailable',()=>{
  for(const [short,week,decision] of [[0,0,'below'],[49.9,49,'below'],[50,0,'skip'],[1,50,'skip'],
    [100,null,'skip'],[undefined,76,'skip'],[45,undefined,'unknown']]){
    assert.equal(rateUsage({rateLimits:bucket(short,week)},now).decision,decision);
  }
  assert.equal(rateUsage({rateLimits:{rateLimitReachedType:'usage_limit_reached'}},now).decision,'skip');
});

test('identify the general bucket and durations, ignoring non-account credits and model limits',()=>{
  const other={...bucket(98,70),limitId:'other'};
  const codex={primary:windowOf(10080,32),secondary:windowOf(300,10),credits:{balance:'private'}};
  assert.deepEqual(rateUsage({rateLimits:other,rateLimitsByLimitId:{codex,other}},now),
    {decision:'below',usedPercent:{'5h':10,week:32},source:'codex'});
  assert.equal(rateUsage({rateLimits:other},now).decision,'unknown');
  assert.equal(rateUsage({credits:{balance:0}},now).decision,'unknown');
});

test('expired, malformed, missing and duplicate windows do not authorize normal work',()=>{
  for(const invalid of [null,windowOf(300,'0'),windowOf(300,-1),windowOf(300,101),windowOf(300,98,now),
    windowOf(300,20,now*1000),windowOf(10080,10),windowOf(15,8)]){
    assert.equal(rateUsage({rateLimits:{primary:invalid,secondary:windowOf(10080,5)}},now).decision,'unknown');
  }
});

test('explicit screen percentages distinguish remaining from used, without guessing missing data',()=>{
  assert.deepEqual(displayedUsage(['--remaining','77.3','50']),
    {decision:'skip',source:'display',usedPercent:{'5h':22.7,week:50}});
  assert.equal(displayedUsage(['--used','0','49.9']).decision,'below');
  assert.equal(displayedUsage(['--remaining','-','50']).decision,'skip');
  for(const args of [['--remaining','51','-'],['--used','', '2'],['--used','1','101'],['--other','4','3']])
    assert.equal(displayedUsage(args).decision,'unknown');
});

test('stdio handshake requests only account usage and ignores unrelated messages',async()=>{
  const child=spawn(process.execPath,['-e',`
    const lines=require('node:readline').createInterface({input:process.stdin});
    let step=0;
    lines.on('line',line=>{
      const msg=JSON.parse(line);
      if(msg.method!==['initialize','initialized','account/rateLimits/read'][step++])process.exit(3);
      if(msg.id===1)console.log('{"id":1,"result":{}}');
      if(msg.id===2){
        console.log('{"method":"other","params":{"email":"private"}}');
        console.log(JSON.stringify({id:2,result:{rateLimits:{limitId:'codex',
          primary:{windowDurationMins:300,usedPercent:45},
          secondary:{windowDurationMins:10080,usedPercent:59},credits:{balance:'private'}}}}));
      }
    });
  `]);
  assert.deepEqual(await queryServer(child),{decision:'skip',source:'codex',usedPercent:{'5h':45,week:59}});
  assert.equal(child.exitCode,0);
});

test('unavailable CLI, read-only state, timeout and errors are never interpreted as zero usage',async()=>{
  const unavailable=await queryServer(spawn('absent-justgame-usage-binary',[]));
  assert.equal(unavailable.decision,'unknown');
  const failure=await queryServer(spawn(process.execPath,['-e',"console.error('Read-only file system')"]));
  assert.deepEqual(failure,{decision:'unknown',reason:'state-unavailable'});
  const slow=await queryServer(spawn(process.execPath,['-e','process.stdin.resume()']),5);
  assert.deepEqual(slow,{decision:'unknown',reason:'timeout'});
  const invalid=await queryServer(spawn(process.execPath,['-e',`
    process.stdin.once('data',()=>console.log('{"id":1,"error":{"message":"private"}}'))
  `]));
  assert.deepEqual(invalid,{decision:'unknown',reason:'init-failed'});
});

test('exit codes distinguish verified low, skip and unavailable results',()=>{
  const script=fileURLToPath(new URL('../scripts/check-usage.mjs',import.meta.url));
  for(const [a,b,status] of [['99','51',0],['50','99',10],['99','-',20]]){
    const result=spawnSync(process.execPath,[script,'--remaining',a,b],{encoding:'utf8'});
    assert.equal(result.status,status,result.stderr);
    assert.ok(JSON.parse(result.stdout).decision);
  }
});
