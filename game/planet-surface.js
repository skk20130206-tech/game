(function(root){
  'use strict';
  const {clamp,rand}=root.OrbitCore;
  const TAU=Math.PI*2;
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);
  const ramp=(a,b,x)=>smooth(clamp((x-a)/(b-a),0,1));
  const palettes={
    verdant:['#0c4578','#138fa8','#a6e4c5','#65b768','#347d5a','#9cc474','#f4fff4'],
    solara: ['#833e45','#b85734','#da763a','#f79747','#ffd283','#ffd68f','#fff0c4'],
    nix:    ['#122f5a','#14628c','#278db8','#73d1e8','#b8e2f8','#92bce5','#f6fffe'],
    ember:  ['#292338','#463042','#62414b','#86505a','#af6553','#e99562','#fff4b7'],
    prisma: ['#2a2264','#5444b3','#8763d3','#cd81d6','#8e73ee','#62e2e9','#fde7ff']
  };
  // Periodic longitude, with finer octaves for mountain chains, ice and cloud fronts.
  function* atlas(p,w){
    const h=w/2,texels=new Uint8ClampedArray(w*h*4),rng=rand(p.seed);
    const values=Float32Array.from({length:256*256},rng),colors=palettes[p.id].map(rgb);
    function noise(u,v,n){
      const x=u*n,y=v*n,ix=Math.floor(x),iy=Math.floor(y);
      const a=ix&(n-1),b=(ix+1)&(n-1),c=(iy&255)*256,d=((iy+1)&255)*256;
      const f=smooth(x-ix);
      return mix(mix(values[c+a],values[c+b],f),mix(values[d+a],values[d+b],f),smooth(y-iy));
    }
    const ridges=(x,y)=>noise(x,y,8)*.45+noise(x,y,16)*.26+noise(x,y,32)*.16+noise(x,y,64)*.09+noise(x,y,128)*.04;
    for(let i=0;i<w*h;i++){
      if(w>128&&i&&i%4096===0)yield;
      const u=(i%w)/w,v=(i/w|0)/h,pole=Math.abs(v*2-1);
      const bend=noise(u,v,4)-.5,fine=noise(u,v,128)-.5,y=v+bend*.15+fine*.009;
      const base=ridges(u+.14*bend,y),cloud=ridges(u+.05*base,y*1.5+.24*base+8);
      const edge=Math.abs(base-.5),grit=(rng()-.5)*9;
      let index,ice=0,hot=0;
      switch(p.id){
        case 'verdant':
          index=base<.49?clamp((base-.22)*5,0,1.5):base<.51?2:clamp(3+(.57-base)*7+noise(u,v,64),3,5);
          ice=Math.max(ramp(.7,.91,pole+fine*.06+base*.14),ramp(.53,.76,cloud)*.92);
          break;
        case 'solara':
          index=clamp(base*6+Math.sin(y*51+base*5)*.8+Math.sin(y*157+base*22)*.3,0,5);
          ice=ramp(.48,.82,cloud)*.45;break;
        case 'nix':
          index=clamp(1+base*6-3.8*Math.exp(-edge*65),0,5);
          ice=Math.max(ramp(.47,.82,cloud),ramp(.58,.86,pole+base*.16));break;
        case 'ember':
          index=clamp(base*5+fine*1.5,0,4.8);
          hot=Math.max(1-ramp(.001,.023,edge),.7*ramp(.68,.88,cloud));break;
        case 'prisma':
          index=clamp(2.3+Math.sin(26*y+9*base)*1.5+1.8*(cloud-.45),0,4.7);
          ice=ramp(.54,.78,cloud)*.7;hot=.52*Math.exp(-edge*95);break;
      }
      const j=Math.floor(index);
      for(let k=0;k<3;k++){
        const rock=mix(colors[j][k],colors[j+1][k],index-j);
        const lava=p.id==='ember'?[255,76+hot*104,26][k]:colors[5][k];
        texels[i*4+k]=mix(mix(rock,colors[6][k],ice),lava,hot)+grit;
      }
      texels[i*4+3]=hot*230;
    }
    return {texels,w,h};
  }
  function makeCanvas(size){
    if(!root.OffscreenCanvas&&!root.document)return null;
    const canvas=root.OffscreenCanvas?new root.OffscreenCanvas(size,size):root.document.createElement('canvas');
    canvas.width=canvas.height=size;return canvas;
  }
  // A software sphere shader. Inverse-map the visible hemisphere to latitude/longitude.
  // Cache longitude, latitude and diffuse light; spin by sampling a different texel column.
  function sphere(size,tilt,texture,p){
    const canvas=makeCanvas(size),ctx=canvas?.getContext('2d');
    if(!ctx?.createImageData)return null;
    const image=ctx.createImageData(size,size),data=image.data,light=rgb(p.light);
    const lookup=new Int32Array(size*size),shade=new Float32Array(size*size),rim=new Uint8ClampedArray(size*size);
    const cs=Math.cos(tilt),sn=Math.sin(tilt),{w,h}=texture;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=y*size+x,a=(x+.5)*2/size-1,b=1-(y+.5)*2/size;
      const z2=1-a*a-b*b;
      if(z2<0){lookup[i]=-1;continue;}
      const z=Math.sqrt(z2),ny=b*cs+z*sn,nz=z*cs-b*sn;
      const lon=Math.atan2(a,nz)/TAU+.5,lat=.5-Math.asin(clamp(ny,-1,1))/Math.PI;
      lookup[i]=Math.min(h-1,Math.floor(lat*h))*w+(Math.floor(lon*w)&(w-1));
      const diffuse=-.65*a+.62*b+.43*z,day=ramp(-.12,.7,diffuse);
      shade[i]=.105+.55*day+.48*Math.max(0,diffuse);
      rim[i]=255*(1-z)**3*(.51+.49*day);
      data[i*4+3]=255*Math.min(1,z2*size*.36);
    }
    return {image,canvas,tilt,offset:-1,paint(offset){
      if(offset===this.offset)return;
      this.offset=offset;
      const tex=texture.texels;
      for(let i=0;i<lookup.length;i++){
        const uv=lookup[i];if(uv<0)continue;
        const j=((uv&~(w-1))+((uv+offset)&(w-1)))*4;
        const f=Math.max(shade[i],tex[j+3]/224),r=rim[i]/255;
        data[i*4]=tex[j]*f+light[0]*r+4;
        data[i*4+1]=tex[j+1]*f+light[1]*r+7;
        data[i*4+2]=tex[j+2]*f+light[2]*r+18;
      }
      ctx.putImageData(image,0,0);
    }};
  }
  // Budget one texture strip per frame, starting during takeoff or warp.
  // The same seed supplies a small, immediately available map on a cold load.
  function prepare(cache,p){
    if(!root.OffscreenCanvas&&!root.document)return;
    let material=cache.get(p.id);
    if(!material){material={};cache.set(p.id,material);}
    if(material.tex?.w===512)return;
    material.builder??=atlas(p,512);
    const step=material.builder.next();
    if(step.done){
      material.tex=step.value;
      material.surface=material.builder=null;
    }
  }
  function globe(cache,p,r,heading,tilt,time){
    if(!root.OffscreenCanvas&&!root.document)return null;
    if(r>70)prepare(cache,p);
    let material=cache.get(p.id);
    if(!material){material={};cache.set(p.id,material);}
    material.tex??=atlas(p,128).next().value;
    const size=material.tex.w===512&&r>70?384:128;
    if(!material.surface||Math.abs(tilt-material.surface.tilt)>.095||material.surface.canvas.width<size)
      material.surface=sphere(size,tilt,material.tex,p);
    if(!material.surface)return null;
    material.surface.paint(Math.round((heading/TAU+time*.008)*material.tex.w)&(material.tex.w-1));
    return material.surface.canvas;
  }
  globe.prepare=prepare;
  root.OrbitGlobe=globe;
  if(typeof module!=='undefined'&&module.exports)module.exports=globe;
})(typeof globalThis!=='undefined'?globalThis:this);
