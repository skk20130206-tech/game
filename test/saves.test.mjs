import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game}=require('../game/core.js');
const {ExpeditionSlot,SaveConflict,parseMain,MAIN_KEY,TRAINING_KEY}=require('../game/saves.js');
const {TrainingSession}=require('../game/tutorial.js');

function memory(raw){
  const data=new Map(raw===undefined?[]:[[MAIN_KEY,raw]]);
  return {
    getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v),
    removeItem:k=>data.delete(k)
  };
}
function record(iron){
  const state=new Game().snapshot();
  state.inventory.iron=iron;
  return state;
}

test('unsupported, broken and training records remain byte-identical during autosave',()=>{
  for(const raw of ['', '{', 'null',JSON.stringify({...record(75),version:2}),
    JSON.stringify({...record(75),training:true}),JSON.stringify({...record(75),player:{}})]){
    const storage=memory(raw),slot=new ExpeditionSlot(()=>storage);
    assert.equal(slot.locked,true);
    assert.equal(slot.raw,raw);
    assert.throws(()=>parseMain(raw));
    assert.throws(()=>slot.write(record(0)));
    assert.equal(storage.getItem(MAIN_KEY),raw);
    slot.write(record(46),{replace:true});
    assert.equal(slot.locked,false);
    assert.equal(parseMain(storage.getItem(MAIN_KEY)).inventory.iron,46);
  }
});
test('unreadable storage, failed replacement and a second tab cannot silently discard progress',()=>{
  const blocked=new ExpeditionSlot(()=>{throw Error('denied')});
  assert.equal(blocked.readFailed,true);
  assert.throws(()=>blocked.write(record(0),{replace:true}));
  const raw=JSON.stringify(record(75)),storage=memory(raw),slot=new ExpeditionSlot(()=>storage);
  const write=storage.setItem;
  storage.setItem=()=>{throw Error('full')};
  assert.throws(()=>slot.write(record(121),{replace:true}),/full/);
  assert.equal(slot.raw,raw);assert.equal(storage.getItem(MAIN_KEY),raw);
  storage.setItem=write;
  const second=new ExpeditionSlot(()=>storage);
  second.write(record(89));
  assert.throws(()=>slot.write(record(2)),/changed/);
  assert.throws(()=>slot.write(record(5),{replace:true}),/changed/);
  assert.equal(parseMain(storage.getItem(MAIN_KEY)).inventory.iron,89);
});
test('a rejected training transition restores the old slot or leaves a fresh device empty',()=>{
  for(const raw of [undefined,JSON.stringify(record(75))]){
    const storage=memory(raw);
    const training=JSON.stringify({version:2,active:true});
    storage.setItem(TRAINING_KEY,training);
    const slot=new ExpeditionSlot(()=>storage);
    const write=storage.setItem;
    storage.setItem=(k,v)=>{if(k===TRAINING_KEY)throw Error('blocked');write(k,v);};
    assert.throws(()=>slot.write(record(121),{replace:true,leaveTraining:true}),/blocked/);
    assert.equal(storage.getItem(MAIN_KEY),raw??null);
    assert.equal(storage.getItem(TRAINING_KEY),training);
    storage.setItem=write;
    slot.write(record(121),{replace:true,leaveTraining:true});
    assert.equal(JSON.parse(storage.getItem(TRAINING_KEY)).active,false);
    assert.equal(parseMain(storage.getItem(MAIN_KEY)).inventory.iron,121);
  }
});
test('an old tab cannot rewind a lesson, graduate over new progress or reactivate training on close',()=>{
  for(const main of [null,record(75)]){
    const storage=memory(main?JSON.stringify(main):undefined);
    const session=new TrainingSession(main,{version:2,active:true,game:record(0)});
    const g=new Game(session.state),first=new ExpeditionSlot(()=>storage);
    first.writeTraining(session.snapshot(g));
    const old=new ExpeditionSlot(()=>storage),early=session.snapshot(g);
    session.tutorial.done.fill(true);
    first.writeTraining(session.snapshot(g));
    const completed=storage.getItem(TRAINING_KEY);
    assert.throws(()=>old.writeTraining(early),SaveConflict);
    assert.throws(()=>old.write(record(90),{replace:true,leaveTraining:true}),SaveConflict);
    assert.equal(storage.getItem(TRAINING_KEY),completed);
    const late=new ExpeditionSlot(()=>storage);
    first.write(session.destination(g),{replace:true,leaveTraining:true});
    // A replay can return to a byte-identical main save. Check the training key too.
    assert.throws(()=>late.writeTraining(session.snapshot(g)),SaveConflict);
    const restored=new ExpeditionSlot(()=>storage);
    const resumed=new TrainingSession(restored.main,JSON.parse(restored.trainingRaw));
    assert.equal(resumed.active,false);
    assert.equal(resumed.state.inventory.iron,main?75:12);
    first.write(record(93));
    assert.equal(parseMain(storage.getItem(MAIN_KEY)).inventory.iron,93);
  }
});
test('training protects unreadable slots and can retry a failed write without losing the old lesson',()=>{
  const storage=memory(),session=new TrainingSession(null,null);
  const lesson=session.snapshot(new Game(session.state));
  const get=storage.getItem,set=storage.setItem;
  storage.getItem=k=>{if(k===TRAINING_KEY)throw Error('denied');return get(k);};
  const blocked=new ExpeditionSlot(()=>storage);
  storage.getItem=get;
  assert.throws(()=>blocked.writeTraining(lesson));
  assert.throws(()=>blocked.write(record(0),{replace:true,leaveTraining:true}));
  assert.equal(get(MAIN_KEY),null);
  const slot=new ExpeditionSlot(()=>storage);
  slot.writeTraining(lesson);
  const previous=get(TRAINING_KEY);
  lesson.tutorial.done[0]=true;
  storage.setItem=()=>{throw Error('full');};
  assert.throws(()=>slot.writeTraining(lesson),/full/);
  assert.equal(get(TRAINING_KEY),previous);
  storage.setItem=set;
  slot.writeTraining(lesson);
  assert.deepEqual(JSON.parse(get(TRAINING_KEY)),lesson);
  set(MAIN_KEY,JSON.stringify(record(8)));
  assert.throws(()=>slot.writeTraining(lesson),SaveConflict);
});
test('restoring a v36 expedition preserves mid-warp and signal progress through reload',()=>{
  const old=record(50);
  old.mode='space';old.visited.push('solara');old.probeQuest.stage='complete';
  old.relics=old.signals=['solara-relic-0'];old.travel={planet:'solara',age:1.4};
  const next=new Game(parseMain(JSON.stringify(old)));
  const storage=memory(),slot=new ExpeditionSlot(()=>storage);
  slot.write(next.snapshot(),{replace:true,leaveTraining:true});
  const loaded=new Game(new ExpeditionSlot(()=>storage).main);
  assert.deepEqual(loaded.travel,old.travel);
  assert.deepEqual(loaded.state.signals,old.signals);
  assert.equal(loaded.state.inventory.iron,50);
  assert.throws(()=>slot.write({...old,training:true}));
});
