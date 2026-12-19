(function(root){
  'use strict';
  const {Game}=root.OrbitCore||require('./core.js');
  const MAIN_KEY='orbit-frontier-save-v1',TRAINING_KEY='justgame-training-v1';

  // The Game constructor intentionally falls back to a new game. Never use that
  // fallback as the result of loading a user's only copy.
  function parseMain(text){
    const data=JSON.parse(text);
    if(!data||data.training||!data.inventory||typeof data.inventory!=='object'||Array.isArray(data.inventory))
      throw Error('Not an expedition');
    return new Game().validate(data);
  }

  class ExpeditionSlot{
    constructor(storage=()=>root.localStorage){
      this.storage=storage;this.raw=null;this.main=null;this.locked=false;this.readFailed=false;
      try{this.raw=storage().getItem(MAIN_KEY);}
      catch{this.readFailed=true;return;}
      if(this.raw!==null){
        try{this.main=parseMain(this.raw);}
        catch{this.locked=true;}
      }
    }
    write(snapshot,{replace=false,leaveTraining=false}={}){
      if(this.readFailed||(!replace&&this.locked)||snapshot.training)throw Error('Protected save');
      const storage=this.storage(),text=JSON.stringify(snapshot);
      // An older tab must not silently overwrite another tab's progress.
      if(storage.getItem(MAIN_KEY)!==this.raw)throw Error('Save changed');
      storage.setItem(MAIN_KEY,text);
      if(leaveTraining){
        try{storage.setItem(TRAINING_KEY,JSON.stringify({version:2,active:false}));}
        catch(error){
          if(this.raw===null)storage.removeItem(MAIN_KEY);
          else storage.setItem(MAIN_KEY,this.raw);
          throw error;
        }
      }
      this.raw=text;this.locked=false;
    }
  }
  const api={ExpeditionSlot,parseMain,MAIN_KEY,TRAINING_KEY};
  root.OrbitSaves=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
