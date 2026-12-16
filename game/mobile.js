(function(root){
  'use strict';
  // One pointer owns the stick. The other thumb can keep holding the action button.
  function bindStick(pad,knob,enabled){
    let pointer=null,axes=null;
    function reset(){
      pointer=null;axes=null;
      knob.style.transform='translate(0px,0px)';
      pad.classList.remove('engaged','boost');
    }
    function update(e){
      if(pointer!==e.pointerId)return;
      if(!enabled()){reset();return;}
      const b=pad.getBoundingClientRect(),r=Math.min(b.width,b.height)/2;
      if(!r){reset();return;}
      const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
      const d=Math.hypot(x,y),k=Math.min(1,r*.61/(d||1));
      const run=d>r*.86;
      knob.style.transform='translate('+(x*k)+'px,'+(y*k)+'px)';
      axes=d>r*.14?{dx:x/d,dy:y/d,run}:null;
      pad.classList.toggle('boost',run);
    }
    pad.addEventListener('pointerdown',e=>{
      if(pointer!==null||e.button!==0||!enabled())return;
      e.preventDefault();pointer=e.pointerId;
      pad.setPointerCapture?.(pointer);
      pad.classList.add('engaged');update(e);
    });
    pad.addEventListener('pointermove',update);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])
      pad.addEventListener(type,e=>{if(pointer===e.pointerId)reset();});
    pad.addEventListener('contextmenu',e=>e.preventDefault());
    return{reset,read(input){return axes?{...input,...axes}:input;}};
  }
  root.OrbitMobile={bindStick};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.OrbitMobile;
})(typeof globalThis!=='undefined'?globalThis:this);
