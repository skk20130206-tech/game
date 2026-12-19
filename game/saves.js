(function(root){
  'use strict';
  const {Game}=root.OrbitCore||require('./core.js');
  const MAIN_KEY='orbit-frontier-save-v1',TRAINING_KEY='justgame-training-v1';
  const FINISHED=JSON.stringify({version:2,active:false});
  class SaveConflict extends Error{
    constructor(){super('Save changed');}
  }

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
      this.trainingRaw=null;this.trainingReadFailed=false;
      try{this.raw=storage().getItem(MAIN_KEY);}catch{this.readFailed=true;}
      try{this.trainingRaw=storage().getItem(TRAINING_KEY);}catch{this.trainingReadFailed=true;}
      if(this.raw!==null){
        try{this.main=parseMain(this.raw);}
        catch{this.locked=true;}
      }
    }
    // Training decides which world opens next. A tab left behind at the academy
    // must not reactivate it on pagehide or overwrite a newer lesson.
    checkCurrent(storage,training){
      if(this.readFailed||(training&&this.trainingReadFailed))throw Error('Protected save');
      if(storage.getItem(MAIN_KEY)!==this.raw||
        (!this.trainingReadFailed&&storage.getItem(TRAINING_KEY)!==this.trainingRaw))throw new SaveConflict();
    }
    writeTraining(record){
      if(record.active!==true||record.game?.training!==true)throw Error('Not a training session');
      const storage=this.storage(),text=JSON.stringify(record);
      this.checkCurrent(storage,true);
      storage.setItem(TRAINING_KEY,text);
      this.trainingRaw=text;
    }
    write(snapshot,{replace=false,leaveTraining=false}={}){
      if(this.readFailed||(!replace&&this.locked)||snapshot.training)throw Error('Protected save');
      const storage=this.storage(),text=JSON.stringify(snapshot);
      this.checkCurrent(storage,leaveTraining);
      storage.setItem(MAIN_KEY,text);
      if(leaveTraining){
        try{storage.setItem(TRAINING_KEY,FINISHED);}
        catch(error){
          if(this.raw===null)storage.removeItem(MAIN_KEY);
          else storage.setItem(MAIN_KEY,this.raw);
          throw error;
        }
        this.trainingRaw=FINISHED;
      }
      this.raw=text;this.locked=false;
    }
  }
  const api={ExpeditionSlot,SaveConflict,parseMain,MAIN_KEY,TRAINING_KEY};
  root.OrbitSaves=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
