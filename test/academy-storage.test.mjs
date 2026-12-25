import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const OrbitCore=require('../game/core.js'),OrbitSaves=require('../game/saves.js');
const OrbitTutorial=require('../game/tutorial.js'),OrbitMotion=require('../game/motion.js');
const {MAIN_KEY,TRAINING_KEY,parseMain}=OrbitSaves;
const load=name=>readFileSync(new URL('../game/'+name,import.meta.url),'utf8');
const source=load('app.js'),shell=load('shell.html');
const noop=()=>{};

// Exercise the actual graduation handlers without a canvas, network or browser dependencies.
function academy({denied=false,main=null}={}){
  const lesson=new OrbitTutorial.TrainingSession(main,{version:2,active:true,game:new OrbitCore.Game().snapshot()});
  const g=new OrbitCore.Game(lesson.state);
  Object.assign(g.state.player,g.trainingNpc());g.collectStarterTools();
  lesson.tutorial.done.fill(true);
  const data=new Map([[TRAINING_KEY,JSON.stringify(lesson.snapshot(g))]]);
  if(main)data.set(MAIN_KEY,JSON.stringify(main));
  const storage={
    full:true,
    getItem(k){if(denied&&k===MAIN_KEY)throw Error('denied');return data.get(k)??null;},
    setItem(k,v){if(this.full&&k===MAIN_KEY)throw Error('full');data.set(k,v);},
    removeItem:k=>data.delete(k)
  };
  const listeners={},elements=new Map(),get=id=>elements.get(id);
  let file,frame;
  const index=html=>new Map(Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>[m[1],element()]));
  let controls=new Map();
  function element(){
    return {style:{},dataset:{},children:[],classList:{add:noop,remove:noop,toggle:noop},
      append:noop,appendChild:noop,remove:noop,setAttribute:noop,focus:noop,
      events:{},addEventListener(type,fn){this.events[type]=fn;},
      querySelector:element,querySelectorAll:()=>[],click(){this.onclick?.();},
      showModal(){this.open=true;},close(){this.open=false;},
      set innerHTML(value){if(this===get('modal-content'))controls=index(value);}
    };
  }
  for(const [id,el] of index(shell))elements.set(id,el);
  const ui=id=>controls.get(id)||get(id);
  class Renderer{
    reset(){} stopHaptics(){} draw(){} effect(){} input(keys){return keys;}
    project(){return {x:0,y:0};}
    labelPoint(){return this.project();}
  }
  const win={OrbitCore,OrbitTutorial,OrbitMotion,OrbitRenderer:{Renderer},
    OrbitMobile:{bindStick:()=>({reset:noop,read:keys=>keys})},Orbit2D:{},localStorage:storage,
    document:{...element(),getElementById:ui,createElement:element,body:element()},navigator:{},
    performance,Blob,URL:{createObjectURL:b=>{file=b;return 'blob:test';}},requestAnimationFrame:fn=>{frame=fn;},
    HTMLInputElement:class{},HTMLTextAreaElement:class{},
    setTimeout:noop,clearTimeout:noop,addEventListener:(type,fn)=>{listeners[type]=fn;}};
  win.window=win;
  vm.createContext(win);
  vm.runInContext(load('saves.js'),win);
  vm.runInContext(source,win);
  listeners['orbit:start']();
  return {ui,storage,data,listeners,tick:now=>frame(now),download:async()=>parseMain(await file.text())};
}

test('failed graduation offers an explicit file-only game, never writing it back on blur or exit',async()=>{
  for(const denied of [false,true]){
    const {ui,storage,data,listeners,download}=academy({denied});
    const before=new Map(data);
    ui('training-finish').click();
    assert.match(ui('play-phase').textContent,/훈련/);
    assert.deepEqual(data,before);
    ui('retry-expedition').click();
    assert.match(ui('save-error').textContent,/아직 저장/);
    ui('file-expedition').click();
    assert.match(ui('play-phase').textContent,/자유 탐험/);
    assert.equal(ui('pocket-file').hidden,false);
    assert.match(ui('save-indicator').textContent,/꺼짐/);
    storage.full=false;
    let warned=false;
    const exit={preventDefault:()=>{warned=true;}};
    listeners.beforeunload(exit);assert.ok(warned);
    ui('pocket-file').click();ui('export-save').click();
    warned=false;listeners.beforeunload(exit);assert.equal(warned,false);
    const loaded=await download();
    assert.equal(loaded.training,false);
    assert.deepEqual(loaded.inventory,{iron:12,biomass:8,crystal:4});
    assert.deepEqual(loaded.tools,['pickaxe','axe','sword']);
    listeners.blur();listeners.pagehide();
    assert.deepEqual(data,before);
  }
});
test('retry after freeing space resumes the existing game, and conflicting training never offers a stale copy',()=>{
  const old=new OrbitCore.Game().snapshot();old.inventory.iron=103;
  const {ui,storage,data}=academy({main:old});
  ui('training-finish').click();
  assert.equal(data.get(MAIN_KEY),JSON.stringify(old));
  storage.full=false;
  ui('retry-expedition').click();
  assert.equal(parseMain(data.get(MAIN_KEY)).inventory.iron,103);
  assert.equal(JSON.parse(data.get(TRAINING_KEY)).active,false);
  assert.equal(ui('save-indicator').textContent,'저장됨');
  const stale=academy();
  stale.data.set(MAIN_KEY,JSON.stringify(old));
  stale.ui('training-finish').click();
  assert.equal(stale.ui('file-expedition'),undefined);
  assert.match(stale.ui('save-error').textContent,/다른 탭/);
  assert.equal(stale.data.get(MAIN_KEY),JSON.stringify(old));
});

test('a delayed dialog close cannot interrupt a hold started just after choosing a repair material',()=>{
  const g=new OrbitCore.Game();
  g.collectStarterTools();g.startProbeQuest();g.finishProbeScene();
  Object.assign(g.state.inventory,{iron:12,biomass:8,crystal:4});
  const {ui,storage,data,listeners,tick}=academy({main:g.snapshot()});
  storage.full=false;
  ui('training-finish').click();
  ui('probe-mission-open').click();
  ui('probe-gather').click();
  listeners.keydown({code:'KeyE',preventDefault:noop});
  ui('modal').events.close();
  const start=performance.now();
  for(let i=0;i<50;i++)tick(start+100*i);
  listeners.keyup({code:'KeyE'});
  const loaded=parseMain(data.get(MAIN_KEY));
  assert.equal(loaded.stats.mined,1);
  assert.equal(loaded.inventory.iron,18);
});
