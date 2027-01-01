(function(root){
  'use strict';
  const {clamp,WORLD_LIMIT}=root.OrbitCore||require('./core.js');
  const {STEP,Terrain}=root.OrbitPhysics||require('./surface-physics.js');
  const FAR=2050, NEAR=16;
  const TAU=Math.PI*2;

  class Camera{
    constructor(view,terrain){
      const {width:w,height:h,camera,yaw,pitch,zoom}=view;
      this.terrain=terrain;this.width=w;this.height=h;
      this.c=Math.cos(yaw);this.s=Math.sin(yaw);
      this.up=Math.sin(pitch);this.back=Math.cos(pitch);
      this.x=camera.x;this.y=camera.y;this.z=terrain.height(this.x,this.y)+16;
      this.cx=w/2;this.cy=h*(w<600 ? .56 : .59);
      this.focal=clamp(h*.91,420,1100);
      this.range=this.focal/(zoom*(w<600?1.12:1.23));
      // Follow part of the rise and pull back so the landing site stays in view.
      const game=view.game,player=game?.state.player;
      if(game&&(game.state.air||game.groundContact!=null)){
        const lift=Math.max(0,player.z-terrain.height(player.x,player.y));
        this.z+=lift*.58;
        this.range+=lift*.65;
      }
      // Project into the open portion of the canvas. Desktop controls sit
      // in the centre and a phone's rack may sit off to one side.
      if(view.surfaceFloor>0){
        const floor=view.surfaceFloor;
        this.cy=Math.min(this.cy,Math.max(h*.32,floor-Math.min(128,h*.145)));
        if(view.game?.trainingStep===0&&terrain.training){
          const npc=view.game.trainingNpc(),player=view.game.state.player;
          if(npc&&Math.hypot(player.x-npc.x,player.y-npc.y)<300){
            const feet=Math.max(...[npc,player].map(n=>this.project(n.x,n.y).y));
            this.cy=Math.max(h*.32,this.cy-Math.max(0,feet+17-floor));
          }
        }
      }
      this.horizon=this.cy-this.focal*this.up/this.back;
    }
    // East, south, altitude -> camera right, down, forward distance.
    view(x,y,z){
      const dx=x-this.x,dy=y-this.y,dz=z-this.z,south=-dx*this.s+dy*this.c;
      return [dx*this.c+dy*this.s,south*this.up-dz*this.back,this.range-south*this.back-dz*this.up];
    }
    project(x,y,above=0){
      const [u,v,depth]=this.view(x,y,this.terrain.height(x,y)+above);
      const scale=this.focal/Math.max(NEAR,depth);
      const a=this.cx+u*scale,b=this.cy+v*scale;
      return {x:a,y:b,depth,scale,visible:depth>=NEAR&&depth<this.range+FAR&&a>=0&&a<this.width&&b>=0&&b<this.height};
    }
    unproject(x,y){
      const u=(x-this.cx)/this.focal,v=(y-this.cy)/this.focal;
      const drop=this.up+v*this.back;
      if(drop<=0)return null;
      const eye=this.z+this.range*this.up;
      // Heights are bounded by +/-29. Restrict bisection to this thin slab.
      let lo=Math.max(NEAR,(eye-30)/drop),hi=Math.min(this.range+FAR,(eye+30)/drop);
      if(lo>=hi)return null;
      const at=d=>{
        const right=u*d,south=this.range*this.back+d*(v*this.up-this.back);
        return {x:this.x+right*this.c-south*this.s,y:this.y+right*this.s+south*this.c};
      };
      const gap=d=>{const p=at(d);return eye-d*drop-this.terrain.height(p.x,p.y);};
      if(gap(hi)>0)return null;
      for(let i=0;i<38;i++){
        const d=(lo+hi)/2;
        if(gap(d)>0)lo=d;else hi=d;
      }
      const p=at((lo+hi)/2);
      if(this.terrain.training&&(p.x< -775||p.x>795||p.y< -345||p.y>705))return null;
      if(Math.max(Math.abs(p.x),Math.abs(p.y))>WORLD_LIMIT+80)return null;
      return p;
    }
  }

  // RGBA pixels, reciprocal depth and a selection ID follow exactly the same
  // coverage rules. Only read the selection buffer on taps, never on every tick.
  const little=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
  const pack=(r,g,b)=>little?0xff000000|(b<<16)|(g<<8)|r:(r<<24)|(g<<16)|(b<<8)|255;
  const colors=new Map();
  function rgb(hex){
    let value=colors.get(hex);
    if(!value){
      const x=parseInt(hex.slice(1,7),16);
      value=[x>>16,x>>8&255,x&255];colors.set(hex,value);
    }
    return value;
  }
  function shade(hex,brightness=1,haze=0,fog=[0,0,0]){
    const a=rgb(hex),k=brightness*(1-haze);
    return pack(Math.min(255,a[0]*k+fog[0]*haze)|0,Math.min(255,a[1]*k+fog[1]*haze)|0,Math.min(255,a[2]*k+fog[2]*haze)|0);
  }
  class Frame{
    constructor(width,height){
      this.width=width;this.height=height;
      const n=width*height;
      this.pixels=new Uint32Array(n);
      this.bytes=new Uint8Array(this.pixels.buffer);
      this.depth=new Float32Array(n);
      this.ids=new Uint16Array(n);
    }
    start(camera,fog){
      this.cam=camera;this.fog=rgb(fog);
      this.sx=this.width/camera.width;this.sy=this.height/camera.height;
      this.fx=camera.focal*this.sx;this.fy=camera.focal*this.sy;
      this.cx=camera.cx*this.sx;this.cy=camera.cy*this.sy;
      this.depth.fill(0);this.ids.fill(0);
      this.targets=[null];this.id=0;this.player=false;
    }
    select(entity,recipe){
      this.id=entity?this.targets.push({entity,recipe})-1:0;
      return this.id;
    }
    pick(x,y,radius=0){
      const x0=Math.floor(x*this.sx),y0=Math.floor(y*this.sy);
      let best=radius*radius+.01,hit=null;
      const rx=Math.ceil(radius*this.sx),ry=Math.ceil(radius*this.sy);
      for(let j=Math.max(0,y0-ry);j<=Math.min(this.height-1,y0+ry);j++){
        for(let i=Math.max(0,x0-rx);i<=Math.min(this.width-1,x0+rx);i++){
          const id=this.ids[j*this.width+i];
          if(!this.targets[id])continue;
          const d=((i-x0)/this.sx)**2+((j-y0)/this.sy)**2;
          if(d<best){best=d;hit=this.targets[id];if(!d)return hit;}
        }
      }
      return hit;
    }
    screen(v){
      const k=1/v[2];
      return [this.cx+v[0]*this.fx*k,this.cy+v[1]*this.fy*k,k];
    }
    // Clip the occasional near-ground triangle before the perspective divide.
    poly(vertices,color){
      if(vertices.some(v=>v[2]<NEAR)){
        const clipped=[];
        let a=vertices.at(-1);
        for(const b of vertices){
          if((a[2]<NEAR)!==(b[2]<NEAR)){
            const k=(NEAR-a[2])/(b[2]-a[2]);
            clipped.push([a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1]),NEAR]);
          }
          if(b[2]>=NEAR)clipped.push(b);
          a=b;
        }
        if(clipped.length<3)return;
        vertices=clipped;
      }
      const a=this.screen(vertices[0]);
      let b=this.screen(vertices[1]);
      for(let i=2;i<vertices.length;i++){
        const c=this.screen(vertices[i]);
        this.triangle(a,b,c,color);b=c;
      }
    }
    triangle(a,b,c,color){
      if(a[1]>b[1]){const t=a;a=b;b=t;}
      if(b[1]>c[1]){const t=b;b=c;c=t;}
      if(a[1]>b[1]){const t=a;a=b;b=t;}
      const first=Math.max(0,Math.ceil(a[1]-.5)),end=Math.min(this.height,Math.ceil(c[1]-.5));
      if(first>=end)return;
      const ab=b[1]-a[1],ac=c[1]-a[1],bc=c[1]-b[1];
      const long=(c[0]-a[0])/ac,upper=(b[0]-a[0])/(ab||1),lower=(c[0]-b[0])/(bc||1);
      const dz=(c[2]-a[2])/ac,span=b[0]-a[0]-ab*long;
      if(Math.abs(span)<1e-7)return;
      const step=(b[2]-a[2]-ab*dz)/span;
      const {width,depth,pixels,ids,id,player}=this;
      for(let row=first;row<end;row++){
        const y=row+.5,h=y-a[1],u=a[0]+h*long,v=y<b[1]?a[0]+h*upper:b[0]+(y-b[1])*lower;
        const left=Math.max(0,Math.ceil(Math.min(u,v)-.5)),right=Math.min(width,Math.ceil(Math.max(u,v)-.5));
        let z=a[2]+h*dz+(left+.5-u)*step;
        for(let k=row*width+left,limit=row*width+right;k<limit;k++,z+=step){
          // Coplanar decals win ties. A turquoise silhouette locates the
          // explorer through cover without erasing the foreground pick ID.
          if(z>=depth[k]*(1-1.2e-7)){
            depth[k]=z;pixels[k]=color;
            // Negative IDs mark navigation geometry. Keep the underlying tap target.
            if(id>=0)ids[k]=id;
          }
          else if(player&&ids[k]!==id)pixels[k]=pack(111,225,214);
        }
      }
    }
    // Composite only the visible surface. Depth stores 1/z, with 0 for sky.
    // Subtract the camera boom so zooming out never fogs nearby resources.
    distanceFog(halfDistance){
      const {depth,bytes,cam,fog}=this;
      const clear=cam.range+190,cutoff=1/clear;
      const [red,green,blue]=fog;
      for(let i=0;i<depth.length;i++){
        const z=depth[i];
        if(z===0||z>=cutoff)continue;
        // Smooth onset at the edge of the clearing, with a faint ridge
        // silhouette retained even beyond the terrain draw distance.
        const t=1-clear*z,h=halfDistance*z;
        const mix=.945*t*t/(t*t+h*h);
        const j=i*4;
        bytes[j]=bytes[j]+(red-bytes[j])*mix+.5;
        bytes[j+1]=bytes[j+1]+(green-bytes[j+1])*mix+.5;
        bytes[j+2]=bytes[j+2]+(blue-bytes[j+2])*mix+.5;
      }
    }
    present(c,allowDirect=false){
      if(!this.image){
        this.image=c.createImageData(this.width,this.height);
        const pixels=new Uint32Array(this.image.data.buffer);
        pixels.set(this.pixels);this.pixels=pixels;
        this.bytes=new Uint8Array(pixels.buffer);
      }
      if(allowDirect&&this.width===c.canvas.width&&this.height===c.canvas.height){
        c.putImageData(this.image,0,0);return;
      }
      if(!this.canvas){
        this.canvas=root.OffscreenCanvas?new root.OffscreenCanvas(this.width,this.height):root.document.createElement('canvas');
        this.canvas.width=this.width;this.canvas.height=this.height;
        this.ctx=this.canvas.getContext('2d');
      }
      this.ctx.putImageData(this.image,0,0);
      c.drawImage(this.canvas,0,0,this.cam.width,this.cam.height);
    }
  }
  root.OrbitSurfaceMath={Terrain,Camera,Frame,STEP,FAR,NEAR,TAU,shade,rgb,pack};
  if(typeof module!=='undefined')module.exports=root.OrbitSurfaceMath;
})(typeof globalThis!=='undefined'?globalThis:this);
