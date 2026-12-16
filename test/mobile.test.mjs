import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {bindStick}=require('../game/mobile.js');
const {Game}=require('../game/core.js');

function control(){
  let enabled=true;
  const events={},knob={style:{}},classes=new Set(),pad={
    getBoundingClientRect:()=>({left:50,top:100,width:100,height:100}),
    addEventListener:(type,handler)=>events[type]=handler,
    classList:{add:name=>classes.add(name),remove:(...names)=>names.forEach(n=>classes.delete(n)),
      toggle:(name,on)=>on?classes.add(name):classes.delete(name)},
    setPointerCapture:id=>pad.id=id
  };
  const stick=bindStick(pad,knob,()=>enabled);
  const send=(type,x,y,id=1)=>events[type]({clientX:x,clientY:y,pointerId:id,button:0,preventDefault(){}});
  return{stick,pad,knob,classes,send,pause:()=>enabled=false};
}
test('thumbstick normalizes diagonals, handles the dead zone and preserves a simultaneous action',()=>{
  const {stick,send,classes,pad}=control();
  send('pointerdown',101,151);
  assert.equal(pad.id,1);
  assert.deepEqual(stick.read({interact:true}),{interact:true});
  send('pointermove',121,129);
  const a=stick.read({interact:true});
  assert.ok(Math.abs(Math.hypot(a.dx,a.dy)-1)<1e-9);
  assert.equal(a.dx,-a.dy);assert.equal(a.interact,true);
  assert.equal(a.run,false);
  send('pointermove',202,150);
  assert.ok(classes.has('boost'));
  assert.deepEqual(stick.read({}),{dx:1,dy:0,run:true});
  const g=new Game();
  for(let i=0;i<8;i++)g.tick(1/60,stick.read({}));
  assert.ok(g.state.player.x>100);
});
test('extra fingers, cancelled gestures, losing capture, menu and rotation never leave movement stuck',()=>{
  for(const event of ['pointercancel','pointerup','lostpointercapture','pause','rotate']){
    const {stick,send,classes,pause,knob}=control();
    send('pointerdown',100,195);send('pointerdown',20,150,2);
    send('pointermove',150,150,2);send('pointerup',10,10,2);
    assert.equal(stick.read({}).dy,1);
    if(event==='pause'){pause();send('pointermove',90,90);}
    else if(event==='rotate')stick.reset();
    else send(event,100,195);
    send('pointermove',180,150);
    assert.deepEqual(stick.read({right:true}),{right:true});
    assert.equal(classes.size,0);assert.equal(knob.style.transform,'translate(0px,0px)');
  }
});
test('mobile and desktop share one self-contained game bundle with a keyboard fallback',async()=>{
  for(const file of ['../game/play.txt','../index.html']){
    const html=await readFile(new URL(file,import.meta.url),'utf8');
    assert.ok(html.includes('root.OrbitMobile={bindStick}'));
    assert.ok(html.includes('root.OrbitLandscape='));
    assert.ok(html.includes('stick.read(renderer.input(keys))'));
    assert.ok(html.includes('id="stick-face"')&&html.includes('id="pocket-map"'));
    assert.ok(html.includes('orientationchange')&&html.includes('pointercancel'));
    assert.equal(html.includes('<script src="mobile.js">'),false);
  }
});
