(function(){
  'use strict';
  const {Game,solarRate,SHIELD,rareVein,ORE,WRECK,ORE_RETURN,ORE_HP,siteDistance,PRODUCTION_SECONDS,HELPER_BONUS,productionStatus,SHIP_PARTS,STAR_GARDEN,exhibitStatus,TOOL_TIERS,toolStats,MAX_LEVEL,XP_REWARDS,SHIP_TIERS,PROBE,SIGNALS,probePose,PLANETS,surfaceSpeedMultiplier,SPECIES,BUILDINGS,RESOURCE_NAMES,TOOLS,RESOURCE_TOOLS,WORLD_LIMIT,clamp}=window.OrbitCore;
  const {Renderer,drawPlanet}=window.OrbitRenderer;
  const Motion=window.OrbitMotion;
  let motionSettings=Motion.normalize();try{motionSettings=Motion.normalize(JSON.parse(localStorage.getItem(Motion.STORAGE_KEY)||'null'));}catch(e){}
  let motionEditor=null;
  const $=id=>document.getElementById(id),SOUND_KEY='orbit-frontier-sound',TUTORIAL_KEY='justgame-tutorial-v2';
  const {ExpeditionSlot,parseMain,SaveConflict}=window.OrbitSaves;
  const slot=new ExpeditionSlot(),saved=slot.main;
  let storageAvailable=!slot.readFailed&&!slot.trainingReadFailed;
  let fileOnly=false,fileDirty=false;
  let trainingRecord=null;try{trainingRecord=JSON.parse(slot.trainingRaw);}catch(e){}
  let session=new window.OrbitTutorial.TrainingSession(saved,trainingRecord);
  let game=new Game(session.state,motionSettings);
  window.OrbitEntry={training:session.active,resuming:!!trainingRecord?.active,main:!!saved,protectedSave:slot.locked};
  let renderer;
  try{renderer=new Renderer($('world'),$('radar'),game);}catch(error){
    const message=document.createElement('div');message.className='graphics-error';
    const title=document.createElement('h2');title.textContent='3D 화면을 시작할 수 없어요';
    const detail=document.createElement('p');detail.textContent=error.message;
    const reload=document.createElement('button');reload.className='primary-button';reload.textContent='다시 시작';reload.onclick=()=>location.reload();
    message.append(title,detail,reload);$('game-area').appendChild(message);return;
  }
  const keys={};let startOpen=true;game.paused=true;
  const stick=window.OrbitMobile.bindStick($('touch-pad'),$('stick-face'),
    ()=>!startOpen&&!game.paused&&!game.travel&&!game.flight&&!game.probeCinematic);
  window.addEventListener('resize',stick.reset);
  window.addEventListener('orientationchange',stick.reset);
  const modal=$('modal');let signalPad=null,buildOpen=false,missionOpen=true,lastHud=0,lastSave=0,lastFrame=performance.now(),missionSignature='',locationSignature='',bannerTimer=null,lowOxygenWarned=false;
  let tutorial=session.tutorial,tutorialStep=tutorial.step,tutorialCollapsed=false,tutorialWaypoint=null,completionShown=false;
  tutorial.sync(game);
  const tutorialControls=['touch-pad','interact-button','scan-button','build-button','ship-button','map-tab'];
  const trainingChanged='다른 탭에서 진행 기록이 바뀌었어요. 새로고침하면 마지막으로 저장된 기록에서 이어집니다.';
  function clearTutorialWaypoint(){if(game.waypoint===tutorialWaypoint)game.waypoint=null;tutorialWaypoint=null;}
  function restartTutorial(){
    if(!save()){toast('현재 기록을 저장하지 못해 훈련을 다시 시작하지 않았어요. 저장 관리를 확인해 주세요.',true);return;}
    const main=session.active?session.main:game.snapshot();
    const next=new window.OrbitTutorial.TrainingSession(main,{version:2,active:true,game:new Game().snapshot()});
    const training=new Game(next.state);
    try{slot.writeTraining(next.snapshot(training));}
    catch(error){toast(error instanceof SaveConflict?trainingChanged:'훈련을 저장하지 못했어요. 현재 탐험을 유지합니다.',true);return;}
    session=next;tutorial=next.tutorial;completionShown=false;
    replaceGame(training);closeModal();showTrainingIntro();
  }
  function showTransfer(title,detail){
    document.querySelector('.training-transfer')?.remove();
    const layer=document.createElement('div');layer.className='training-transfer';layer.setAttribute('role','status');
    const icon=document.createElement('span');icon.textContent='✦';
    const heading=document.createElement('strong');heading.textContent=title;
    const sub=document.createElement('small');sub.textContent=detail;
    layer.append(icon,heading,sub);$('game-area').append(layer);setTimeout(()=>layer.remove(),1350);
  }
  function showTrainingIntro(){
    showModal('첫 탐험은, 루미와 함께','SIGMA ACADEMY / 탐험가 훈련',
      '<div class="academy-welcome"><canvas class="guide-portrait" width="256" height="256" role="img" aria-label="교관 루미"></canvas><div><span class="academy-tag">별도의 훈련 기지 · 7개의 실습</span><h3>작은 연습부터<br>첫 우주 비행까지.</h3><p>접수대에서 루미를 만나고, 안내를 따라 직접 움직여 보세요.</p></div></div>'+
      '<div class="academy-course"><span>01 만나기</span><span>02 채굴 · 스캔</span><span>03 건설 · 교류</span><span>04 모의 비행</span></div>'+
      '<p class="modal-intro">'+(session.main?'기존 탐험은 보관됩니다. 훈련을 마치면 원래 위치로 돌아가요.':'훈련을 마치면 출발 재료를 받고 본게임의 첫 행성으로 이동해요.')+
      (storageAvailable?' 진행 상황은 자동 저장돼요.':' 자동 저장을 사용할 수 없어요. 수료 후 파일로 저장할 수 있어요.')+'</p>'+
      '<button id="training-begin" class="primary-button">'+(tutorial.step?'훈련 기지 이어가기':'훈련 기지로 이동')+'</button>'+(!session.main&&!slot.locked?restoreControls():''));
    if($('save-file'))bindRestore(showTrainingIntro);
    $('training-begin').onclick=()=>{closeModal();renderer.reset();save();hud(true);showTransfer('시그마 훈련 기지','도착 후 빛나는 목표를 따라가세요');};
  }
  function moveToTutorialGoal(){
    const info=tutorial.guide(game);if(!info.target)return;
    tutorialWaypoint={...info.target,label:info.zone||'실습 목표'};game.waypoint=tutorialWaypoint;
    if(info.targetId)game.approach(info.targetId);
    else game.walkTo(info.target);
    renderer.pan={x:0,y:0};
  }
  function showInstructor(){
    if(!session.active)return;
    const info=tutorial.guide(game);
    showModal('교관 루미','LUMI / 탐험가 훈련 담당',
      '<div class="instructor-chat"><canvas class="guide-portrait" width="256" height="256" role="img" aria-label="안내 로봇 루미"></canvas><blockquote>'+(info.line||'모든 훈련을 마쳤어요! 이제 새로운 행성들이 탐험가님을 기다리고 있어요.')+'</blockquote></div>'+
      '<div class="instructor-task"><span class="academy-tag">'+(info.zone||'ALL CLEAR / 훈련 수료')+'</span><h3>'+(info.title||'정식 탐험을 시작할 시간')+'</h3><p>'+(info.text||'본게임으로 이동해 자유롭게 탐험하세요.')+'</p></div>'+
      (info.target?'<button id="instructor-go" class="primary-button">목표로 안내받기 →</button>':'')+
      '<button id="instructor-continue" class="'+(info.target?'subtle-button':'primary-button')+'">'+(tutorial.complete?'본게임으로 출발':'직접 해볼게요')+'</button>');
    if($('instructor-go'))$('instructor-go').onclick=()=>{closeModal();moveToTutorialGoal();hud(true);};
    $('instructor-continue').onclick=()=>{if(tutorial.complete)enterMainGame();else{closeModal();hud(true);}};
  }
  const instructorButton=document.createElement('button');instructorButton.id='instructor-radio';instructorButton.className='subtle-button';instructorButton.textContent='루미와 무전하기';instructorButton.onclick=showInstructor;$('tutorial-card').append(instructorButton);
  function activateExpedition(next,leaveTraining){
    if(fileOnly)return false;
    // Commit storage before switching the player, renderer or tutorial state.
    try{slot.write(next.snapshot(),{replace:true,leaveTraining});}
    catch(error){
      if(session.active&&leaveTraining&&!slot.locked&&!(error instanceof SaveConflict)){
        showFileChoice(next);
        return false;
      }
      const message=session.active&&error instanceof SaveConflict?trainingChanged:
        '저장하지 못했어요. 기존 탐험은 유지됩니다. 다른 탭의 기록과 저장 공간을 확인해 주세요.';
      if($('file-expedition'))$('file-expedition').disabled=true;
      if($('save-error'))setText('save-error',message);else toast(message,true);
      return false;
    }
    openExpedition(next,false);
    return true;
  }
  function showFileChoice(next){
    showModal('본게임을 저장할 수 없어요','저장 공간 또는 브라우저 권한 확인',
      '<p class="modal-intro">저장 공간을 확보한 뒤 다시 시도하거나 이번 탭에서 파일로만 진행할 수 있어요.</p>'+
      '<div class="reward">파일 모드는 자동 저장이 꺼져요. 창을 닫거나 새로고침하기 전에 반드시 ‘파일 저장’에서 기록을 내보내세요.</div>'+
      '<div class="settings-actions"><button id="retry-expedition">저장 다시 시도</button>'+
      '<button id="file-expedition">파일 모드로 본게임 시작</button></div>'+
      '<p id="save-error" role="alert" class="save-error"></p>');
    $('retry-expedition').onclick=()=>{
      if(!activateExpedition(next,true)&&!$('save-error')?.textContent)setText('save-error','아직 저장할 수 없어요. 저장 공간과 브라우저 권한을 확인해 주세요.');
    };
    $('file-expedition').onclick=()=>{
      openExpedition(next,true);
      toast('파일 모드 · 종료 전에 ‘파일 저장’을 눌러 기록을 내보내세요.',true);
    };
  }
  function openExpedition(next,files){
    fileOnly=files;fileDirty=files;storageAvailable=!files;
    session=new window.OrbitTutorial.TrainingSession(next.state,null);
    tutorial=session.tutorial;completionShown=true;
    replaceGame(next);closeModal();hud(true);
    setText('save-indicator',files?'자동 저장 꺼짐':'저장됨');
    if(files){
      $('pocket-level').hidden=true;$('pocket-file').hidden=false;
      setText('settings-button','파일 저장');
      window.addEventListener('beforeunload',e=>{
        if(fileDirty){e.preventDefault();e.returnValue=true;}
      });
    }
  }
  function enterMainGame(replace=false){
    const next=session.destination(game);if(!next)return;
    if(slot.locked&&replace!==true){showRecovery();return;}
    const returning=!!session.main;
    if(!activateExpedition(new Game(next),true))return;
    showTransfer('정식 탐험 시작',returning?'원래 탐험으로 돌아왔어요':'베르단트에 도착했어요 · 출발 재료 지급 완료');
    toast('본게임 시작! 다섯 행성을 탐험하고 나만의 기지를 넓혀보세요.');
  }
  function showTrainingComplete(){
    completionShown=true;save();showModal('탐험가 훈련 수료!','ALL CLEAR / 7개 실습 완료',
      '<div class="academy-graduate"><span>✦</span><h3>이제, 당신만의 탐험을 시작하세요.</h3><p>루미: 첫 만남부터 우주 비행까지 모두 해냈어요.<br>새로운 행성에서도 오늘 배운 걸 기억해 주세요!</p></div>'+
      '<div class="reward">'+(session.main?'보관한 본게임의 원래 위치로 돌아갑니다.':'수료 선물 · 철광석 12 · 식물 8 · 수정 4')+'</div><button id="training-finish" class="primary-button">본게임으로 출발 →</button>'+
      '<p id="save-error" class="save-error" role="alert"></p>');$('training-finish').onclick=enterMainGame;
  }
  function updateTutorial(){
    tutorial.sync(game);$('game-area').classList.toggle('training-active',session.active);
    setText('play-phase',session.active?'TUTORIAL / 탐험가 훈련':'MAIN GAME / 자유 탐험');
    setText('phase-status',session.active?'훈련 스테이션 · 교관 루미와 연습 중':fileOnly?'파일 모드 · 자동 저장 꺼짐':'본게임 · 자유 탐험');
    if(session.active&&tutorial.complete&&!completionShown&&!startOpen&&!modal.open){showTrainingComplete();return;}
    if(tutorial.step!==tutorialStep){
      tutorialStep=tutorial.step;clearTutorialWaypoint();if(session.active)save();
      toast(tutorial.complete?'모든 실습을 마쳤어요!':'루미: 잘했어요! 다음은 '+(window.OrbitTutorial.STEPS[tutorial.step]?.short||'출발')+' 실습이에요.');
    }
    const visible=session.active&&!startOpen&&!modal.open&&!buildOpen&&(tutorial.active||tutorial.complete);
    $('tutorial-card').hidden=!visible;$('game-area').classList.toggle('tutorial-visible',visible);
    tutorialControls.forEach(id=>$(id).classList.remove('tutorial-focus'));
    if(!visible)return;
    const info=tutorial.guide(game),count=tutorial.done.filter(Boolean).length;
    if(info.target){tutorialWaypoint={...info.target,label:info.zone||'실습 목표'};game.waypoint=tutorialWaypoint;}
    setText('tutorial-step',tutorial.complete?'7 / 7 · 훈련 완료':(tutorial.step+1)+' / 7 · '+info.zone);
    const route=window.OrbitTutorial.STEPS.map((step,i)=>'<span class="'+(tutorial.done[i]?'done':i===tutorial.step?'current':'')+'" aria-label="'+step.short+': '+(tutorial.done[i]?'완료':i===tutorial.step?'진행 중':'대기')+'" title="'+step.short+'">'+(tutorial.done[i]?'✓':i+1)+'</span>').join('');if($('tutorial-route').innerHTML!==route)$('tutorial-route').innerHTML=route;
    setText('lumi-guidance',info.line||'멋진 탐험을 기대할게요!');
    instructorButton.hidden=tutorial.step===0;
    setText('tutorial-title',tutorial.complete?'첫 탐험을 마쳤어요!':info.title);
    setText('tutorial-description',tutorial.complete?'준비가 끝났어요. 본게임 시작을 누르면 자유 탐험으로 넘어갑니다.':info.text);
    setText('tutorial-note',tutorial.complete?'루미의 훈련을 수료했어요. 본게임으로 출발하세요.':info.note+(info.distance!==undefined?' · 목표까지 '+info.distance+'m':''));
    $('tutorial-body').hidden=tutorialCollapsed;$('tutorial-toggle').setAttribute('aria-expanded',String(!tutorialCollapsed));
    $('tutorial-toggle').setAttribute('aria-label',tutorialCollapsed?'튜토리얼 펼치기':'튜토리얼 접기');setText('tutorial-toggle',tutorialCollapsed?'+':'−');
    $('tutorial-skip').hidden=true;
    $('tutorial-action').hidden=!info.action&&!tutorial.complete;setText('tutorial-action',tutorial.complete?'본게임 시작':info.label||'목표 위치 표시');
    const refuel=tutorial.active&&game.state.mode==='space'&&game.state.fuel<18;
    $('tutorial-refuel').hidden=!refuel;$('tutorial-refuel').disabled=game.solarCharge>0||!!game.travel;
    setText('tutorial-refuel',game.solarCharge>0?'비상 충전 중 · '+Math.ceil(game.solarCharge)+'초':game.state.inventory.biomass>=3?'연료 합성 · 식물 3개':'비상 태양광 충전 · 6초');
    $('tutorial-progress').setAttribute('aria-valuenow',String(count));$('tutorial-progress-bar').style.width=(count/7*100)+'%';
    if(tutorial.active)for(const id of info.controls)$(id).classList.add('tutorial-focus');
  }
  function dismissTutorial(){if(tutorial.complete)enterMainGame();}
  $('tutorial-skip').onclick=dismissTutorial;
  $('tutorial-toggle').onclick=()=>{tutorialCollapsed=!tutorialCollapsed;updateTutorial();};
  $('tutorial-action').onclick=()=>{
    if(tutorial.complete){dismissTutorial();return;}
    const info=tutorial.guide(game);
    if(info.action==='mark'&&info.target){moveToTutorialGoal();toast('목표로 이동합니다. WASD를 누르거나 다른 곳을 클릭하면 멈출 수 있어요.');}
    else if(info.action==='build')toggleBuild(true);
    else if(info.action==='map')showMap();
    else if(info.action==='land'){game.land();processEvents();}
    else if(info.action==='equip'){game.equipTool(info.tool);processEvents();}
    else if(info.action==='kit'){game.collectStarterTools();processEvents();}
    hud(true);
  };
  $('tutorial-refuel').onclick=()=>{game.refuel();processEvents();hud(true);};
  let audioContext=null,soundEnabled=true,audioBus=null,engineSound=null,lastFootstep=0;
  try{soundEnabled=localStorage.getItem(SOUND_KEY)!=='off';}catch(e){}
  function setText(id,text){const e=$(id);if(e.textContent!==String(text))e.textContent=text;}
  function clearInput(){stick.reset();Object.keys(keys).forEach(k=>delete keys[k]);game.waitForRelease=false;if(game.velocity&&!game.state.air)game.velocity={x:0,y:0,z:0};}
  function toast(text,error=false){
    const box=$('toast-stack'),el=document.createElement('div');el.className='toast'+(error?' error':'');el.textContent=text;box.appendChild(el);
    while(box.children.length>3)box.firstChild.remove();setTimeout(()=>{el.classList.add('fade-out');setTimeout(()=>el.remove(),320);},4300);
  }
  function ensureAudio(){
    if(!soundEnabled)return;
    try{
      if(!audioContext){
        audioContext=new(window.AudioContext||window.webkitAudioContext)();audioBus=audioContext.createGain();audioBus.gain.value=.5;audioBus.connect(audioContext.destination);
        const o=audioContext.createOscillator(),gain=audioContext.createGain(),filter=audioContext.createBiquadFilter();o.type='sawtooth';o.frequency.value=47;filter.type='lowpass';filter.frequency.value=170;gain.gain.value=0;o.connect(filter);filter.connect(gain);gain.connect(audioBus);o.start();engineSound={o,gain,filter};
      }
      if(audioContext.state==='suspended')void audioContext.resume().catch(()=>{});
    }catch(e){soundEnabled=false;updateSoundButton();}
  }
  function sound(kind,event){
    if(!soundEnabled)return;ensureAudio();if(!audioContext||!audioBus)return;
    try{
      const map={jump:[235,.11,'sine'],dive:[140,.16,'triangle'],touchdown:[64,.12,'triangle'],mine:[190,.13,'triangle'],collect:[640,.22,'sine'],build:[140,.48,'triangle'],scan:[460,.65,'sine'],warp:[70,1.1,'sawtooth'],launch:[56,.85,'sawtooth'],land:[48,.55,'triangle'],click:[390,.06,'sine'],discovery:[720,.48,'sine'],step:[92,.065,'triangle'],friend:[520,.35,'sine'],relic:[850,.8,'sine'],rest:[280,.7,'sine']},spec=map[kind]||map.click,now=audioContext.currentTime;
      const o=audioContext.createOscillator(),gain=audioContext.createGain();o.type=spec[2];o.frequency.setValueAtTime(spec[0],now);o.frequency.exponentialRampToValueAtTime(Math.max(25,spec[0]*(kind==='warp'?6:kind==='land'?.5:1.45)),now+spec[1]);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(kind==='step'?.025:.12,now+.015);gain.gain.exponentialRampToValueAtTime(.0001,now+spec[1]);o.connect(gain);
      if(audioContext.createStereoPanner){const pan=audioContext.createStereoPanner();const position=event&&Number.isFinite(event.x)?event:null;pan.pan.value=position?clamp(((position.x-game.state.player.x)*Math.cos(renderer.yaw)+(position.y-game.state.player.y)*Math.sin(renderer.yaw))/230,-.9,.9):0;gain.connect(pan);pan.connect(audioBus);}else gain.connect(audioBus);
      o.start(now);o.stop(now+spec[1]+.03);
      if(['launch','land','warp','mine'].includes(kind)){
        const duration=kind==='mine'?.09:.55,buffer=audioContext.createBuffer(1,Math.ceil(audioContext.sampleRate*duration),audioContext.sampleRate),data=buffer.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);
        const noise=audioContext.createBufferSource(),filter=audioContext.createBiquadFilter(),volume=audioContext.createGain();noise.buffer=buffer;filter.type='lowpass';filter.frequency.value=kind==='mine'?1100:360;volume.gain.value=kind==='mine'?.035:.09;noise.connect(filter);filter.connect(volume);volume.connect(audioBus);noise.start();
      }
    }catch(e){}
  }
  function updateEngineAudio(){
    if(!audioContext||!engineSound)return;const s=game.state,active=soundEnabled&&!game.paused;
    audioBus.gain.setTargetAtTime(soundEnabled?.5:0,audioContext.currentTime,.06);
    const thrust=active&&game.flight?Motion.flightPose(game.flight.kind,game.flight.motion||Motion.DEFAULTS[game.flight.kind],game.flight.age/game.flight.duration).thrust*.05:active&&s.mode==='space'?(game.travel?.075:game.moving?(game.boosting?.05:.025):.008):0;
    engineSound.gain.gain.setTargetAtTime(thrust,audioContext.currentTime,.12);engineSound.o.frequency.setTargetAtTime(game.flight?75:game.travel?140:game.boosting?90:game.moving?62:39,audioContext.currentTime,.15);
    if(active&&s.mode==='surface'&&game.moving&&s.time-lastFootstep>.33&&!s.air){sound('step');lastFootstep=s.time;}
  }
  function updateSoundButton(){const b=$('sound-button');b.setAttribute('aria-pressed',String(soundEnabled));b.setAttribute('aria-label',soundEnabled?'소리 끄기':'소리 켜기');b.title=soundEnabled?'소리 끄기':'소리 켜기';b.style.color=soundEnabled?'var(--accent)':'';}
  function toggleCamera(){const close=renderer.toggleView();$('view-button').innerHTML=(close?'전체 보기':'확대 보기')+' <kbd>V</kbd>';toast(game.state.mode==='space'?'비행 시점을 정면으로 맞췄어요.':close?'캐릭터를 크게 봅니다. V로 넓게 볼 수 있어요.':'주변을 넓게 봅니다. 휠로도 확대·축소할 수 있어요.');}
  function updateImmersionButton(){setText('immersion-button',renderer.immersive?'화면 효과 ON':'화면 효과 OFF');$('immersion-button').classList.toggle('enabled',renderer.immersive);}
  function showImmersion(){
    showModal('나에게 맞는 화면 효과','EFFECTS / 화면 설정','<p class="modal-intro">채굴 파편, 반짝임과 우주 비행 효과를 조절합니다. 아래에서 효과의 세기를 조절하세요.</p><div class="experience-settings"><label class="setting-row"><span><strong>화면 효과</strong><small>채굴 파편 · 화면 흔들림 · 워프 궤적</small></span><input type="checkbox" id="fx-enabled" '+(renderer.immersive?'checked':'')+'></label><label class="setting-range" for="fx-intensity"><span>효과 강도 <output id="intensity-value">'+Math.round(renderer.intensity*100)+'%</output></span><input type="range" min="0" max="100" value="'+Math.round(renderer.intensity*100)+'" id="fx-intensity"><small>화면 움직임이 부담스럽다면 낮추거나 꺼주세요.</small></label><label class="setting-row"><span><strong>효과음과 엔진 소리</strong><small>자원의 방향에 따라 좌우로 들리는 소리</small></span><input type="checkbox" id="fx-sound" '+(soundEnabled?'checked':'')+'></label><label class="setting-row"><span><strong>기기 진동</strong><small>'+(typeof navigator.vibrate==='function'?'진동 기능이 있는 지원 기기에서 작동합니다.':'이 브라우저는 진동 API를 지원하지 않습니다.')+'</small></span><input type="checkbox" id="fx-haptics" '+(renderer.haptics?'checked':'')+' '+(typeof navigator.vibrate==='function'?'':'disabled')+'></label></div><p class="experience-note">화면 움직임이 부담스러우면 효과를 끄거나 강도를 낮춰 주세요. 탐험과 조작은 그대로 이어집니다.</p><button id="fx-resume" class="primary-button">이 설정으로 탐험하기</button>');
    $('fx-enabled').onchange=e=>{renderer.setImmersive(e.target.checked);updateImmersionButton();};
    $('fx-intensity').oninput=e=>{renderer.intensity=clamp(Number(e.target.value)/100,0,1);setText('intensity-value',Math.round(renderer.intensity*100)+'%');renderer.storeSettings();};
    $('fx-sound').onchange=e=>{soundEnabled=e.target.checked;try{localStorage.setItem(SOUND_KEY,soundEnabled?'on':'off');}catch(err){}updateSoundButton();ensureAudio();updateEngineAudio();};
    $('fx-haptics').onchange=e=>{renderer.haptics=e.target.checked;renderer.storeSettings();if(renderer.haptics)renderer.pulse([30,40,45]);else renderer.stopHaptics();};
    $('fx-resume').onclick=closeModal;
  }
  function save(silent=true){
    // Never resume writing a temporary expedition, even if storage recovers later.
    if(startOpen||fileOnly)return false;
    try{
      if(session.active)slot.writeTraining(session.snapshot(game));
      else{
        slot.write(game.snapshot());
        try{localStorage.setItem(TUTORIAL_KEY,JSON.stringify(tutorial.snapshot()));}catch{}
      }
      storageAvailable=true;
      setText('save-indicator',session.active?'튜토리얼 저장됨':'자동 저장됨');
      if(!silent)toast('이 브라우저에 탐험 기록을 저장했어요.');
      return true;
    }catch(error){
      const warn=storageAvailable||!silent;
      const conflict=session.active&&error instanceof SaveConflict;
      storageAvailable=false;setText('save-indicator',conflict?'다른 탭에서 저장됨':session.active?'훈련 저장 불가':'저장 불가 · 파일로 백업');
      const message=conflict?trainingChanged:session.active?'훈련을 저장하지 못했어요. 저장 공간을 확인해 주세요.':'저장할 수 없어요. 다른 탭이나 저장 공간을 확인하고 파일로 내보내 주세요.';
      if(!silent&&$('save-error'))setText('save-error',message);
      else if(warn)toast(message,true);
      return false;
    }
  }
  function showModal(title,eyebrow,html){
    stopSignal();if(game.pendingInteraction)game.miningTarget=null;game.pendingInteraction=null;modal.scrollTop=0;
    if(motionEditor){motionEditor.destroy();motionEditor=null;}modal.classList.remove('motion-modal','progression-modal');modal.dataset.panel='';
    clearInput();game.paused=true;renderer.stopHaptics();updateEngineAudio();game.moveTarget=null;$('modal-title').textContent=title;$('modal-eyebrow').textContent=eyebrow;$('modal-content').innerHTML=html;
    const guide=modal.querySelector('.guide-portrait');
    if(guide?.getContext)window.OrbitPortraits.portrait(guide,null,game.state.training);
    if(!modal.open)modal.showModal();updateTutorial();
  }
  function closeModal(force=false){if(motionEditor?.dirty&&force!==true){motionEditor.requestClose();return;}stopSignal();if(modal.open)modal.close();game.paused=startOpen||document.hidden;lastFrame=performance.now();clearInput();$('map-tab').classList.remove('active');$('journal-tab').classList.remove('active');$('explore-tab').classList.add('active');if(!startOpen)$('world').focus({preventScroll:true});}
  // The close event may arrive after a purchase has already opened its result.
  // closeModal already cleared the old input. A fresh key or touch may now be held.
  modal.addEventListener('close',()=>{if(modal.open)return;stopSignal();if(motionEditor){motionEditor.destroy();motionEditor=null;}modal.classList.remove('motion-modal');game.paused=startOpen||document.hidden;lastFrame=performance.now();$('map-tab').classList.remove('active');$('journal-tab').classList.remove('active');$('explore-tab').classList.add('active');});
  const resourceSymbols={iron:'◆',crystal:'♦',biomass:'❋'};
  const resourceDetails={iron:'곡괭이로 채굴 · 건축과 우주선 강화',crystal:'칼로 채굴 · 설비와 항법 장치',biomass:'베르단트 전용 · 도끼로 채집'};
  function progressionHero(){
    const info=game.levelInfo();
    return '<div class="growth-summary"><div><span class="eyebrow">EXPLORER LEVEL</span><h3>Lv.'+info.level+' <small>탐험가</small></h3></div><div class="growth-progress"><strong>'+(game.state.training?'훈련 중 · 본게임에서 경험치를 얻어요':info.needed?info.current+' / '+info.needed+' XP':'최고 레벨 달성')+'</strong><div class="xp-meter"><i style="width:'+info.percent+'%"></i></div><p>'+(info.needed?'다음 레벨까지 '+info.remaining+' XP':'나만의 기지를 더 넓혀 보세요.')+'</p></div></div>';
  }
  function productionLabel(job){
    if(!job)return '생산 시작하기';
    return RESOURCE_NAMES[job.resource]+' '+job.amount+'개 · '+(job.ready?'수령 가능':job.remaining+'초 남음');
  }
  function productionLinks(){
    const s=game.state;
    if(s.training)return '';
    return PLANETS.map(p=>{
      const route=game.productionRoute(p.id),local=s.mode==='surface'&&p.id===s.planet;
      if(!route||(!local&&!route.job))return '';
      const {job,ready}=route;
      const title=ready>1?'수령 가능한 집 '+ready+'곳':productionLabel(job);
      return `<button class="eco-link" data-outpost="${p.id}"><strong>${p.name} 기지 · ${title}</strong><span>${local?'집으로 가기':'성계 지도'} →</span></button>`;
    }).join('');
  }
  function visitOutpost(planetId){
    const route=game.productionRoute(planetId),s=game.state;
    if(!route)return;
    if(s.mode!=='surface'||planetId!==s.planet){showMap();return;}
    const b=route.house;
    if(game.rangeTo(b)<160){showBuilding(b.id);return;}
    closeModal();renderer.pan={x:0,y:0};
    if(!game.approach(b.id))toast('지금은 집으로 이동할 수 없어요.',true);
  }
  function showInventory(){
    if(startOpen||game.flight||game.travel||game.probeCinematic)return;
    if(buildOpen)toggleBuild(false);
    const s=game.state,owned=s.tools.length;
    showModal('나의 인벤토리','EXPLORER / INVENTORY',progressionHero()+
      '<div class="inventory-section-title"><h3>보유 재료</h3><span>채집한 재료는 자동으로 보관됩니다</span></div><div class="bag-grid">'+Object.entries(RESOURCE_NAMES).map(([id,name])=>'<article class="bag-item"><span class="bag-symbol '+id+'">'+resourceSymbols[id]+'</span><div><h4>'+name+'</h4><strong>'+s.inventory[id]+'<small> 개</small></strong></div><p>'+resourceDetails[id]+'</p></article>').join('')+'</div>'+
      (s.training||!s.salvage.rooms.includes('bridge')?'':`<button id="bag-nebula" class="nebula-link">✧ 성운석 ${s.salvage.nebula}개 · 성운 보호막 ${s.salvage.shield}단계 →</button>`)+
      surveyLink('bag-survey')+productionLinks()+
      '<div class="inventory-section-title"><h3>탐사 장비</h3><span>'+owned+' / 3 보유 · 장비를 선택해 장착</span></div><div class="bag-grid">'+Object.entries(TOOLS).map(([id,tool])=>{
        const has=s.tools.includes(id),active=s.equippedTool===id,stats=toolStats(id,s.toolTiers[id]);
        return `<article class="bag-tool ${active?'equipped':''}">
          <canvas width="140" height="140" aria-hidden="true"></canvas><h4>${has?stats.name:tool.name}</h4>
          <p>${RESOURCE_NAMES[tool.resource]} · ${stats.hits}회에 ${stats.amount}개</p>
          <button class="small-button" data-bag-equip="${id}" ${!has||active?'disabled':''}>${active?'✓ 장착 중':has?'장착하기':'미보유'}</button>
        </article>`;
      }).join('')+'</div><button id="bag-bench" class="subtle-button" hidden></button>'+
      (owned<3?'<button id="bag-get-tools" class="subtle-button">'+(s.training?'루미에게 도구 받으러 가기':'우주선에서 기본 도구 받기')+'</button>':'')+
      '<details class="growth-details"><summary>경험치 획득 방법과 다음 목표</summary><p>채집 완료 +12 · 새 생명체 발견 +25 · 첫 교류 +15 · 건축 +35 · 유적 조사 +60 · 새 행성 착륙 +80 · 탐사기 복구 +120 XP</p><p>반복 스캔·대화·재방문에는 경험치가 추가되지 않아요. 훈련 경험치는 본게임과 분리됩니다.</p><div class="unlock-list">'+SHIP_TIERS.slice(1).map(t=>'<span>Lv.'+t.level+' · '+t.name+' · '+planetName(t.planet)+'</span>').join('')+'</div></details><button id="bag-ship" class="subtle-button">우주선 강화 확인 →</button>');
    modal.classList.add('progression-modal');modal.dataset.panel='inventory';
    if($('bag-get-tools'))$('bag-get-tools').onclick=()=>{closeModal();if(s.training)game.approach('training-instructor');else game.collectStarterTools();processEvents();hud(true);};
    modal.querySelectorAll('[data-bag-equip]').forEach(button=>{
      const key=button.dataset.bagEquip;
      button.onclick=()=>{
        closeModal();
        const result=game.equipTool(key);
        processEvents();if(!result.ok)toast(result.reason,true);
        hud(true);showInventory();
      };
      window.Orbit2D.toolPreview(button.closest('article').querySelector('canvas'),key,s.toolTiers[key]);
    });
    modal.querySelectorAll('[data-outpost]').forEach(button=>button.onclick=()=>visitOutpost(button.dataset.outpost));
    setupBenchLink();
    $('bag-ship').onclick=()=>showShipUpgrade();
    if($('bag-nebula'))$('bag-nebula').onclick=()=>showShipUpgrade();
    if($('bag-survey'))$('bag-survey').onclick=showSurvey;
  }
  function setupBenchLink(){
    const s=game.state;
    if(s.training||s.mode!=='surface')return;
    const bench=game.world().buildings.filter(b=>b.type==='workbench')
      .sort((a,b)=>game.rangeTo(a)-game.rangeTo(b))[0];
    const button=$('bag-bench');
    button.hidden=false;
    button.textContent=!bench?'제작대 짓기 · 합금 Lv.2 / 공명 Lv.5':game.rangeTo(bench)<160?'제작대 열기':'가까운 제작대로 이동';
    button.onclick=()=>{
      if(bench&&game.rangeTo(bench)<160){showWorkbench(bench.id);return;}
      closeModal();game.pendingInteraction=null;
      if(!bench){
        game.selectedBuild='workbench';toggleBuild(true);
        document.querySelector('[data-building="workbench"]').scrollIntoView({block:'nearest'});
      }else{
        renderer.pan={x:0,y:0};game.approach(bench.id);
      }
    };
  }
  function showWorkbench(benchId,id=game.state.equippedTool||'pickaxe',crafted=false,notice=''){
    const s=game.state,level=game.levelInfo().level,current=s.toolTiers[id];
    const status=game.toolCraftStatus(benchId,id);
    const preview=(crafted||status.max)?current:status.tier;
    const grade=TOOL_TIERS[preview],resource=RESOURCE_NAMES[TOOLS[id].resource];
    const before=toolStats(id,crafted?current-1:current),after=toolStats(id,preview);
    const compare=(a,b,unit)=>a===b?b+unit:`<s>${a}${unit}</s> → <b>${b}${unit}</b>`;
    const choices=Object.entries(TOOLS).map(([key,tool])=>`
      <button data-recipe="${key}" aria-pressed="${key===id}">
        <canvas width="112" height="112" aria-hidden="true"></canvas>
        <span>${tool.name}<small>${s.tools.includes(key)?TOOL_TIERS[s.toolTiers[key]].name:'미보유'}</small></span>
      </button>`).join('');
    const materials=Object.entries(grade.cost).map(([key,n])=>`
      <div class="${s.inventory[key]>=n?'ready':'missing'}">
        <span>${resourceSymbols[key]} ${RESOURCE_NAMES[key]}</span><strong>${s.inventory[key]} / ${n}</strong>
      </div>`).join('');
    let actions;
    if(crafted||status.max){
      actions=`<p class="craft-done" role="status">${crafted?'✓ 제작 완료 · 장착했어요':status.reason}</p>
        ${status.max?'<button class="primary-button" id="craft-back">탐험으로 돌아가기</button>':
          '<button class="primary-button" id="craft-next">다음 등급 보기 · '+status.next.name+' Lv.'+status.next.level+'</button>'}`;
    }else{
      actions=`<div class="craft-label">제작 재료 <span>보유 / 필요</span></div>
        <div class="upgrade-costs">${materials}</div>
        <p class="craft-note" role="status">${notice||(status.ok?'제작하면 재료가 차감되고 새 도구를 바로 장착해요.':status.reason)}</p>
        <button class="primary-button" id="craft-confirm" ${status.ok?'':'disabled'}>${after.name} 제작하기</button>`;
    }
    showModal('제작대','WORKBENCH  /  탐험가 Lv.'+level,`
      <div class="craft-picker" role="group" aria-label="도구 선택과 현재 등급">${choices}</div>
      <section class="craft-sheet" data-grade="${preview}">
        <div class="craft-art"><canvas width="520" height="440" aria-hidden="true"></canvas></div>
        <div class="craft-info">
          <div class="craft-meta">${resource} 전용 · Lv.${grade.level} ${level<grade.level?'필요':'해금'}</div>
          <h3>${after.name}</h3>
          <dl><div><dt>필요 타격 수</dt><dd>${compare(before.hits,after.hits,'회')}</dd></div>
            <div><dt>${resource} 획득</dt><dd>${compare(before.amount,after.amount,'개')}</dd></div></dl>
          ${actions}
        </div>
      </section>
      <button class="subtle-button" id="workbench-inventory">인벤토리 · 도구 장착 →</button>`);
    modal.classList.add('progression-modal');modal.dataset.panel='workbench';modal.scrollTop=0;
    modal.querySelectorAll('[data-recipe]').forEach(button=>{
      const key=button.dataset.recipe;
      window.Orbit2D.toolPreview(button.querySelector('canvas'),key,s.toolTiers[key]);
      button.onclick=()=>showWorkbench(benchId,key);
    });
    window.Orbit2D.toolPreview(modal.querySelector('.craft-art canvas'),id,preview);
    $('workbench-inventory').onclick=showInventory;
    if($('craft-back'))$('craft-back').onclick=closeModal;
    if($('craft-next'))$('craft-next').onclick=()=>showWorkbench(benchId,id);
    if($('craft-confirm'))$('craft-confirm').onclick=()=>{
      closeModal();
      const result=game.craftTool(benchId,id,status.tier);
      processEvents();hud(true);
      showWorkbench(benchId,id,result.ok,result.reason);
    };
    modal.querySelector('.craft-picker [aria-pressed="true"]').focus({preventScroll:true});
  }
  function dockTabs(parts){
    const count=Object.values(game.state.shipParts).reduce((a,b)=>a+b,0);
    return `<div class="dock-tabs"><button id="dock-hull" aria-pressed="${!parts}">선체 · 항로</button>
      <button id="dock-parts" aria-pressed="${parts}">부품 강화 <small>${count} / 12</small></button></div>`;
  }
  function dockReturn(){
    closeModal();game.returnToShip();game.waypoint={x:0,y:0,label:'우주선 정비 지점'};renderer.pan={x:0,y:0};
  }
  const drawFittedShip=window.OrbitRenderer.fittedShip;
  function partValue(id,stats){
    if(id==='engine')return stats.speed+'배';
    if(id==='recycler')return stats.warpCost+' 연료';
    if(id==='scanner')return stats.radius+' · '+stats.recharge+'초';
    return stats.oxygenSaving+'% 절약';
  }
  function showParts(id='scanner',notice='',installed=false){
    if(session.active||startOpen||game.travel||game.flight||game.probeCinematic)return;
    if(buildOpen)toggleBuild(false);
    const s=game.state,part=SHIP_PARTS[id],stats=game.shipInfo(),status=game.partStatus(id);
    const {rank,after,cost}=status,preview=!!after&&!installed;
    const fitted=preview?{...s.shipParts,[id]:rank+1}:s.shipParts;
    const picker=Object.entries(SHIP_PARTS).map(([key,spec])=>{
      const n=s.shipParts[key];
      return `<button data-part="${key}" style="--module:${spec.tint}" aria-pressed="${key===id}">
        <span>${spec.name}</span><small>${partValue(key,stats)}</small>
        <span class="part-meter" aria-label="${n}단계">${[1,2,3].map(i=>`<i class="${i<=n?'lit':''}"></i>`).join('')}</span></button>`;
    }).join('');
    const materials=upgradeMaterials(cost||{});
    const actions=installed||status.max?
      `<p role="status" class="part-result">${notice||status.reason}</p>
        <button id="part-done" class="primary-button">${status.max?'탐험으로 돌아가기':'다음 단계 보기'}</button>`:
      `<div class="craft-label">필요 재료<span>보유 / 필요</span></div><div class="upgrade-costs">${materials}</div>
        <p class="upgrade-rule" role="status">${notice||status.reason||'강화하면 재료를 사용하고 효과가 바로 적용돼요.'}</p>
        ${status.needsShip?'<button class="primary-button" id="part-home">우주선으로 이동 →</button>':
          status.needsHull?'<button class="primary-button" id="part-hull">선체 강화 보기 →</button>':
          `<button id="part-install" class="primary-button" ${status.ok?'':'disabled'}>${part.name} ${rank+1}단계로 강화</button>`}`;
    showModal('우주선 강화','SHIPYARD / '+stats.name+' · '+stats.title,dockTabs(true)+shieldPanel()+`
      <div class="parts-console" style="--module:${part.tint}">
        <div class="parts-picker">${picker}</div>
        <div class="parts-detail">
          <div class="ship-blueprint"><canvas id="fitting-preview" width="480" height="340" aria-label="${part.name} ${fitted[id]}단계"></canvas>
            <span>${preview?'강화 후 미리보기':'현재 장착 상태'}</span></div>
          <div class="part-copy"><h3>${part.name} <small>${rank} / 3</small></h3>
            <p>${part.step}</p>
            <small>${id==='support'?'별비와 합산한 산소 절약률':id==='scanner'?'탐지 반경 · 재충전':part.benefit}</small>
            <strong>${partValue(id,stats)}${preview?` → <b>${partValue(id,after)}</b>`:''}</strong></div>
        </div>${actions}
        ${id==='scanner'&&installed?'<button class="subtle-button" id="scan-friends">도감에서 희귀 친구 찾기 →</button>':''}
        <p class="shipyard-note">선체 MK I · II · III에서 각각 1 · 2 · 3단계가 열려요. 선체를 바꿔도 부품은 유지돼요.</p>
      </div>`);
    modal.classList.add('progression-modal');modal.dataset.panel='upgrade';
    drawFittedShip($('fitting-preview'),fitted,id);
    bindShield();
    $('dock-hull').onclick=()=>showShipUpgrade();
    modal.querySelectorAll('[data-part]').forEach(b=>b.onclick=()=>{
      showParts(b.dataset.part);
      modal.querySelector('[data-part="'+b.dataset.part+'"]').focus({preventScroll:true});
    });
    if($('scan-friends'))$('scan-friends').onclick=showJournal;
    if($('part-home'))$('part-home').onclick=dockReturn;
    if($('part-hull'))$('part-hull').onclick=()=>showShipUpgrade();
    if($('part-done'))$('part-done').onclick=()=>status.max?closeModal():showParts(id);
    if($('part-install'))$('part-install').onclick=()=>{
      closeModal();
      const result=game.upgradePart(id,rank);
      processEvents();hud(true);
      showParts(id,result.ok?'✓ '+part.name+' '+result.rank+'단계 장착 · '+partValue(id,stats)+' → '+partValue(id,game.shipInfo()):result.reason,result.ok);
    };
  }
  function solarOffer(){
    const plan=game.solarBlueprint();
    if(!plan)return '';
    return `<button id="solar-open" class="solar-offer"><strong>태양유리 외피 · ${plan.ready?'도면 완성':'유적 '+plan.count+'/3'}</strong>
      <span>솔라라에서 식물 없이 MK II 만들기 →</span></button>`;
  }
  function startGather(node){
    const tool=RESOURCE_TOOLS[node.type];
    renderer.pan={x:0,y:0};
    if(game.state.equippedTool!==tool&&!game.equipTool(tool).ok)return;
    if(!game.approach(node.id))toast('이동할 수 없어요. 채집 지점을 다시 확인해 주세요.',true);
  }
  function showSolarGlass(){
    const status=game.shipUpgradeStatus('solar'),{plan,next}=status;
    if(!plan)return;
    const s=game.state,cost=next.cost;
    const sites=plan.sites.map(r=>r.found?
      `<details><summary>✓ ${r.name}</summary><p>${r.record}</p></details>`:
      `<button data-survey="${r.id}"><strong>${r.name}</strong><span>${Math.round(game.rangeTo(r))}m · 조사하러 가기 →</span></button>`).join('');
    const node=plan.ready&&game.missingDeposit(cost);
    const needsKit=Object.keys(cost).some(k=>s.inventory[k]<cost[k]&&!s.tools.includes(RESOURCE_TOOLS[k]));
    let hint='조사하러 갈 유적을 고르세요. 처음 조사한 곳마다 철광석 4개와 수정 5개를 얻어요.',action='',run;
    if(plan.ready){
      hint=status.reason;
      if(status.ok){
        hint='철광석 '+cost.iron+'개와 수정 '+cost.crystal+'개를 사용해 닉스 항로를 엽니다. 식물은 그대로 남아요.';
        action='태양유리로 MK II 강화하기';
        run=()=>{
          const result=game.upgradeShip(status.tier,'solar');
          if(result.ok)showSignals({solarBuilt:true});
          else toast(result.reason,true);
        };
      }else if(node){
        hint='자동으로 한 번 친 뒤 E나 채집 버튼을 길게 누르세요. 닉스 항로나 우주선 강화에서 도면을 다시 열 수 있어요.';
        action=TOOLS[RESOURCE_TOOLS[node.type]].name+' 장착 · '+RESOURCE_NAMES[node.type]+' 찾기';
        run=()=>startGather(node);
      }else if(status.needsShip){
        action='우주선으로 돌아가기';
        hint='도착하면 우주선 강화에서 태양유리 외피를 다시 선택하세요.';
        run=()=>{game.returnToShip();renderer.pan={x:0,y:0};};
      }else if(needsKit){
        action='우주선에서 탐사 도구 받기';
        run=()=>game.collectStarterTools();
      }else if(status.missing.length)hint+=' · 스캐너 범위 밖을 탐색해 보세요.';
    }
    showModal('태양유리 외피','솔라라 · MK II 선택 제작법',`
      <div class="solar-plan">
        <div class="solar-head"><canvas id="solar-tile" width="240" height="240" aria-hidden="true"></canvas>
          <div><strong>${plan.ready?'도면 완성':'도면 복원 · '+plan.count+' / 3'}</strong>
          <p>솔라라 유적 세 곳의 기록을 모으면 이곳에서 식물 대신 수정을 더 써서 선체를 강화할 수 있어요.</p></div></div>
        <div class="solar-sites">${sites}</div>
        <div class="craft-label">MK II · Lv.${next.level} <span>보유 / 필요</span></div>
        <div class="upgrade-costs">${upgradeMaterials(cost)}</div>
        <p class="upgrade-rule">${hint}</p>
        ${action?`<button class="primary-button" id="solar-action">${action}</button>`:''}
        <button class="subtle-button" id="solar-standard">기본 강화 보기</button>
      </div>`);
    modal.dataset.panel='solar';
    const c=$('solar-tile').getContext('2d');
    c.translate(120,120);c.scale(2,2);window.Orbit2D.solarGlass(c,plan.sites.map(r=>r.found));
    modal.querySelectorAll('[data-survey]').forEach(b=>b.onclick=()=>{
      const site=plan.sites.find(r=>r.id===b.dataset.survey);
      closeModal();renderer.pan={x:0,y:0};
      if(game.approach(site.id))game.waypoint={x:site.x,y:site.y,label:site.name};
      else toast('유적에 접근할 수 없어요. 잠시 후 다시 시도하세요.',true);
    });
    if(run)$('solar-action').onclick=()=>{closeModal();run();processEvents();hud(true);};
    $('solar-standard').onclick=()=>showShipUpgrade();
  }
  function upgradeMaterials(cost){
    return Object.entries(cost).map(([k,n])=>
      `<div class="${game.state.inventory[k]>=n?'ready':'missing'}"><span>${resourceSymbols[k]} ${RESOURCE_NAMES[k]}</span><strong>${game.state.inventory[k]} / ${n}</strong></div>`).join('');
  }
  function shieldPanel(){
    const status=game.shieldStatus();
    if(status.locked)return '';
    const {rank,nebula,saving,next,max,reason}=status;
    const upgrade=max?'':`<small>성운석 ${nebula} / 1　·　철광석 ${game.state.inventory.iron} / ${SHIELD.iron}</small>`;
    const action=max?surveyLink('shield-survey'):status.needsShip?'<button id="shield-return">우주선으로 이동 →</button>':
      status.ok?`<button id="shield-fit" data-rank="${rank}">${rank+1}단계 장착</button>`:'';
    return `<section class="shield-panel">
      <div class="shield-copy">
        <h3>성운 보호막 <span>${rank} / ${SHIELD.savings.length-1}</span></h3>
        <p>가속 중 연료 절약 <b>${saving}%${max?'':' → '+next+'%'}</b></p>
        ${upgrade}
        <small>${reason||'장착하면 표시된 재료를 쓰고 가속할 때 자동으로 켜져요.'}</small>
      </div>${action}
    </section>`;
  }
  function bindShield(){
    const owner=game,fit=$('shield-fit');
    if($('shield-return'))$('shield-return').onclick=dockReturn;
    if($('shield-survey'))$('shield-survey').onclick=showSurvey;
    if(fit)fit.onclick=()=>{
      if(owner!==game||fit!==$('shield-fit')||!modal.open)return;
      closeModal();
      const result=game.installShield(Number(fit.dataset.rank));
      processEvents();hud(true);
      showShipUpgrade(result.ok?'성운 보호막 '+result.rank+'단계 장착 완료 · 가속 연료 '+result.saving+'% 절약':result.reason);
    };
  }
  function showShipUpgrade(notice=''){
    if(startOpen||game.flight||game.travel||game.probeCinematic)return;
    if(buildOpen)toggleBuild(false);
    const s=game.state,current=game.shipInfo(),status=game.shipUpgradeStatus(),next=status.next&&game.shipInfo(status.tier),level=game.levelInfo().level;
    const alternative=solarOffer();
    const plantHint=next&&!session.active&&s.inventory.biomass<next.cost.biomass&&s.planet!=='verdant'?
      ' 기본 강화에 쓸 식물은 베르단트에서만 채집할 수 있어요.':'';
    showModal('우주선 강화','SHIPYARD / UPGRADE',(session.active?'':dockTabs(false)+shieldPanel())+
      '<div class="ship-overview"><div class="ship-blueprint"><canvas id="upgrade-ship-preview" width="320" height="230" aria-label="현재 우주선 '+current.name+'"></canvas><span>'+current.name+' / '+current.title+'</span></div><div class="ship-overview-copy"><span class="eyebrow">YOUR NEXT FRONTIER</span><h3>'+current.name+' <small>'+current.title+'</small></h3><p>자원을 모으고 우주선을 강화해 더 먼 행성으로 떠나세요.</p><dl><div><dt>탐험가</dt><dd>Lv.'+level+'</dd></div><div><dt>비행 속도</dt><dd>'+current.speed+'배</dd></div><div><dt>워프 연료</dt><dd>'+current.warpCost+'</dd></div></dl></div></div>'+
      (notice?'<p class="upgrade-notice" role="status">'+notice+'</p>':'')+
      alternative+
      (next?'<section class="next-upgrade"><div class="inventory-section-title"><h3>다음 강화 · '+next.name+'</h3><span>필요 레벨 '+next.level+'</span></div><div class="upgrade-benefits"><div><span>비행 속도</span><strong>'+current.speed+' → '+next.speed+'배</strong></div><div><span>워프 연료</span><strong>'+current.warpCost+' → '+next.warpCost+'</strong></div><div><span>새 항로</span><strong>'+planetName(next.planet)+'</strong></div></div><div class="upgrade-costs">'+upgradeMaterials(next.cost)+'</div><p class="upgrade-rule">'+(status.ok?'강화를 실행하면 표시된 재료를 사용합니다.':status.reason+plantHint)+'</p><button id="ship-upgrade-confirm" class="primary-button" '+(!status.ok?'disabled':'')+'>'+next.name+'로 강화하기</button>'+(status.needsShip?'<button id="upgrade-go-ship" class="subtle-button">우주선으로 이동 →</button>':'')+'</section>':'<p class="upgrade-notice">최고 단계 강화 완료 · 모든 행성 항로가 열렸어요.</p>')+
      '<div class="ship-route-list" aria-label="우주선 강화 단계">'+SHIP_TIERS.map((t,i)=>'<div class="'+(i===s.progression.shipTier?'current':i<s.progression.shipTier?'complete':'')+'"><span>'+t.name+'</span><strong>'+planetName(t.planet)+'</strong><small>'+(i===0?'기본 항로':'Lv.'+t.level)+'</small></div>').join('')+'</div><p class="shipyard-note">강화는 행성에 착륙한 뒤 우주선 가까이에서 진행해요. 기존에 방문한 행성은 계속 갈 수 있어요.</p><button id="ship-bag" class="subtle-button">인벤토리로 돌아가기 →</button>');
    modal.classList.add('progression-modal');modal.dataset.panel='upgrade';
    drawFittedShip($('upgrade-ship-preview'),s.shipParts);
    bindShield();
    if(alternative)$('solar-open').onclick=showSolarGlass;
    if(!session.active)$('dock-parts').onclick=()=>showParts();
    if($('ship-upgrade-confirm'))$('ship-upgrade-confirm').onclick=()=>{closeModal();const result=game.upgradeShip(status.tier);processEvents();hud(true);showShipUpgrade(result.ok?SHIP_TIERS[result.tier].name+' 강화 완료 · '+planetName(SHIP_TIERS[result.tier].planet)+' 항로 해금':result.reason);};
    if($('upgrade-go-ship'))$('upgrade-go-ship').onclick=dockReturn;
    $('ship-bag').onclick=showInventory;
  }
  function showMotionEditor(){
    showModal('모션 스튜디오','JUSTGAME / MOTION LAB','');modal.classList.add('motion-modal');
    motionEditor=new window.OrbitMotionEditor.MotionEditor($('modal-content'),motionSettings,{
      apply(config){try{localStorage.setItem(Motion.STORAGE_KEY,JSON.stringify(config));}catch(e){return{ok:false,reason:'설정 저장에 실패했어요. 설정 내보내기로 파일을 보관해 주세요.'};}motionSettings=config;game.setMotion(config);return{ok:true};},
      close:()=>closeModal(true)
    });
    $('motion-play').focus();
  }
  window.addEventListener('orbit:motion',showMotionEditor);
  modal.addEventListener('cancel',e=>{if(motionEditor){e.preventDefault();motionEditor.requestClose();}});
  window.addEventListener('orbit:start',()=>{startOpen=false;game.paused=modal.open||document.hidden;lastFrame=performance.now();clearInput();ensureAudio();if(slot.locked)showRecovery();else if(session.active&&!tutorial.complete)showTrainingIntro();hud(true);});
  modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal();}});
  $('modal-close').onclick=closeModal;
  function nextSignal(){
    const remaining=SIGNALS.filter(v=>!game.state.signals.includes(v.id));
    return remaining.find(v=>v.planet===game.state.planet)||
      remaining.find(v=>game.planetAccess(v.planet).ok)||remaining[0];
  }
  function gardenStep({action,species,planet}){
    const name=planetName(planet);
    if(!species&&planet){
      const label={return:'우주선으로 돌아가기',launch:'이륙하기',map:'성계 지도 열기',land:name+' 착륙하기'};
      return [label[action],name+'에 지어 둔 집이 있어요. 돌아가서 다섯 친구를 지붕에 전시해 보세요.'];
    }
    switch(action){
      case 'track':return ['서식지 추적',SPECIES[species].hint+' 멈추면 스캔해 보세요.'];
      case 'scan':return ['지금 스캔하기','스캔 범위 안에 희귀 친구가 있어요. 신호를 확인해 보세요.'];
      case 'meet':return [SPECIES[species].name+' 만나러 가기','발견한 친구에게 다가가 인사하면 정원에 별 하나가 켜져요.'];
      case 'return':return ['우주선으로 돌아가기',name+'에 아직 인사하지 않은 친구가 있어요. 먼저 우주선으로 돌아가요.'];
      case 'launch':return ['이륙하기','이륙한 뒤 성계 지도에서 '+name+' 궤도로 이동하세요.'];
      case 'map':return ['성계 지도 열기',name+' 항로를 추천해요. 다른 행성의 희귀 친구를 먼저 만나도 좋아요.'];
      case 'land':return [name+' 착륙하기','지금 궤도 아래에서 희귀 친구의 신호가 들려요.'];
      case 'exhibit':return ['정원 전시 보기','다섯 친구가 모두 모였어요! 집 지붕에 함께 띄울 수 있어요.'];
    }
  }
  function updateGardenHud(route){
    const {planet,count,required,action}=route,done=count===required;
    const signature=['garden',planet,count,action,game.oxygenSaving()].join('/');
    if(missionSignature===signature)return;
    missionSignature=signature;
    const progress=count+'/'+required;
    setText('mission-title',STAR_GARDEN.name+' · '+progress);
    setText('mission-description',done?(planet?planetName(planet)+'의 집으로 돌아가세요.':'다섯 친구가 모였어요.'):planetName(planet)+'의 희귀 친구에게 인사하세요.');
    $('mission-list').innerHTML='<li class="'+(action==='exhibit'?'done':'')+'">'+gardenStep(route)[0]+'</li>';
    $('mission-progress-bar').style.width=count/required*100+'%';
    setText('mission-note','별빛 신호 4/4 · 산소 소모 −'+game.oxygenSaving()+'%');
    setText('probe-mission-open',(done?(planet?planetName(planet)+' 기지':'정원 전시'):planetName(planet)+' 희귀 친구')+' · '+progress+' →');
  }
  function showGarden(route,log){
    const {planet,count,required,action}=route,done=count===required;
    const [label,hint]=gardenStep(route),s=game.state;
    const stops=STAR_GARDEN.species.map(id=>{
      const sp=SPECIES[id],met=s.met.includes(id)&&s.visited.includes(sp.planet);
      return `<span class="${met?'found':planet===sp.planet?'current':''}">${planetName(sp.planet)}
        <small>${met?'✓ '+sp.name:s.discovered.includes(id)?'인사 전':'미발견'}</small></span>`;
    }).join('');
    showModal(STAR_GARDEN.name,'별빛 신호 4/4 · 희귀 친구 '+count+' / '+required,`
      <canvas class="garden-sky" width="720" height="240" aria-hidden="true"></canvas>
      <div class="garden-stops">${stops}</div>
      <div class="echo-lead"><strong>${done?'별비의 정원 완성':planetName(planet)+' · 희귀 친구 찾기'}</strong><p>${hint}</p></div>
      <div class="echo-actions"><button class="primary-button" id="garden-go">${label}</button>
        <button class="subtle-button" id="garden-back">나중에</button></div>
      <div class="echo-gift">${done?'집마다 전시를 자유롭게 바꿀 수 있어요.':'행성마다 희귀 친구 한 마리에게 인사하면 집에 다섯 친구를 함께 전시할 수 있어요.'}<br>
      별비 동행 · 산소 소모 −${game.oxygenSaving()}%</div>${log}`);
    modal.dataset.panel='echo-garden';
    window.Orbit2D.exhibitScene(modal.querySelector('.garden-sky').getContext('2d'),STAR_GARDEN,s.met);
    $('garden-back').onclick=closeModal;
    $('garden-go').onclick=()=>{
      if(action==='exhibit'){showExhibits(null,STAR_GARDEN.id);return;}
      if(action==='map'){showMap(planet);return;}
      if(['track','scan','meet'].includes(action)){traceRare(true);return;}
      closeModal();renderer.pan={x:0,y:0};
      if(action==='land')game.land(planet);else game.launch();
      processEvents();hud(true);
    };
  }
  function updateSignalHud(){
    const s=game.state,next=nextSignal(),count=s.signals.length;
    if(!next)return updateGardenHud(game.gardenRoute());
    const signature=['signals',s.planet,count,next.id,s.progression.shipTier,s.relics.length,game.oxygenSaving(),!!game.flight].join('/');
    if(missionSignature===signature)return;
    missionSignature=signature;
    const access=game.planetAccess(next.planet);
    const solar=!access.ok&&game.solarBlueprint();
    const goal=solar?(solar.ready?'태양유리 도면 완성 · 선체 강화하기':'태양유리 도면 · 유적 '+solar.count+'/3'):!access.ok?access.reason:
      next.planet===s.planet?'빛나는 유적으로 이동하기':planetName(next.planet)+' 궤도로 이동하기';
    setText('mission-title','별빛의 메아리 · '+count+'/4');
    setText('mission-description',planetName(next.planet)+' · '+next.title);
    $('mission-list').innerHTML='<li>'+goal+'</li>';
    $('mission-progress-bar').style.width=count*25+'%';
    setText('mission-note',count?'별비 동행 · 총 산소 소모 −'+game.oxygenSaving()+'%':'첫 복원 보상 · 탐사 드론 별비');
    setText('probe-mission-open',solar?'닉스 항로 · 강화 방법 →':planetName(next.planet)+' 신호 추적 · '+count+'/4 →');
  }
  function showSignals({solarBuilt=false}={}){
    if(buildOpen)toggleBuild(false);
    const s=game.state,next=nextSignal(),count=s.signals.length,local=game.signalTarget();
    const stories=SIGNALS.filter(v=>s.signals.includes(v.id)).map(v=>
      `<details><summary>${planetName(v.planet)} · ${v.title}</summary><p>${v.story}</p></details>`).join('');
    const log=`<div class="echo-log">${stories}<details><summary>자유 탐험 목표</summary>
      <ul>${game.goals().map(v=>'<li>'+(v.done?'✓ ':'○ ')+v.text+'</li>').join('')}</ul></details></div>`;
    if(!next)return showGarden(game.gardenRoute(),log);
    const locked=!game.planetAccess(next.planet).ok;
    const alternative=locked?solarOffer():'';
    const near=local&&game.rangeTo(local)<150;
    const action=local?(near?'신호 해독하기':'유적까지 자동 이동'):
      locked?'우주선 강화 보기':s.mode==='space'?'성계 지도 열기':game.rangeTo({x:0,y:0})>190?'우주선으로 돌아가기':'이륙하기';
    const text=local?'유적에 다가가서 빛나는 숫자를 순서대로 눌러 주세요. 틀려도 자원은 줄지 않아요.':
      locked?planetName(next.planet)+' 항로 · '+game.planetAccess(next.planet).reason:
      '다음 목적지는 '+planetName(next.planet)+'예요. 이륙 후 성계 지도에서 궤도로 이동하고 착륙하세요.';
    const chart=SIGNALS.map(v=>{
      const done=s.signals.includes(v.id),access=game.planetAccess(v.planet);
      return `<div class="echo-stop ${done?'found':v===next?'current':''}">
        <canvas id="orbit-${v.planet}" width="120" height="120" aria-hidden="true"></canvas>
        <strong>${planetName(v.planet)}</strong><small>${done?'✓ 복원':access.ok?v.tones.length+'음':'강화 필요'}</small></div>`;
    }).join('');
    showModal(solarBuilt?'MK II 강화 완료 · 닉스 항로 개방':'별빛의 메아리','LUMI / 신호 복원 '+count+' / 4',`
      <div class="echo-map">${chart}</div>
      <div class="echo-lead"><strong>${next.title}</strong><p>${text}</p></div>
      ${alternative||`<div class="echo-gift">${count?'별비 동행 · 총 산소 소모 −'+game.oxygenSaving()+'%':'첫 번째 신호를 복원하면 탐사 드론 별비가 깨어나요.'}
      <br>신호마다 최대 ${XP_REWARDS.signal} XP · 산소 소모 15%p 추가 감소</div>`}
      <div class="echo-actions"><button class="primary-button" id="echo-go">${action}</button>
        <button class="subtle-button" id="echo-back">나중에</button></div>
      ${log}`);
    modal.dataset.panel='echo-map';
    for(const v of SIGNALS){
      const c=$('orbit-'+v.planet).getContext('2d');
      drawPlanet(c,PLANETS.find(p=>p.id===v.planet),60,60,43);
    }
    if(alternative)$('solar-open').onclick=showSolarGlass;
    $('echo-back').onclick=closeModal;
    $('echo-go').onclick=()=>{
      if(locked){showShipUpgrade();return;}
      if(!local&&s.mode==='space'){showMap();return;}
      if(near&&s.relics.includes(local.id)){showSignalPuzzle(local.id);return;}
      closeModal();renderer.pan={x:0,y:0};
      if(local){
        game.markSignal();
        if(near&&game.cooldown<=0)game.interact(local.id);
        else if(game.approach(local.id))toast('유적으로 이동 중 · 직접 움직이면 멈춰요.');
      }else game.launch();
      processEvents();hud(true);
    };
  }
  function playTone(n){
    if(!soundEnabled)return;
    ensureAudio();
    if(!audioContext||!audioBus)return;
    const ctx=audioContext,t=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type='sine';osc.frequency.value=[329.63,440,554.37,659.25][n-1];
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(.36,t+.025);
    gain.gain.exponentialRampToValueAtTime(.001,t+.45);
    osc.connect(gain);gain.connect(audioBus);osc.start(t);osc.stop(t+.46);
  }
  function stopSignal(){
    if(!signalPad)return;
    clearTimeout(signalPad.timer);
    signalPad=null;
  }
  function showSignalPuzzle(id,discovered=false){
    const v=game.signalFor(),planet=game.planet();
    if(!v||game.signalTarget()?.id!==id||!game.state.relics.includes(id))return;
    const tones=v.tones;
    const pads=['◆','●','▲','✦'].map((symbol,i)=>
      `<button class="tone-key" id="tone-${i+1}" aria-label="음 ${i+1}"><span aria-hidden="true">${symbol}</span>${i+1}</button>`).join('');
    showModal(v.title,planet.name+' / 별빛의 메아리',`
      <div class="echo-instrument">
        <div class="echo-receiver"><canvas id="tone-planet" width="154" height="154" aria-hidden="true"></canvas>
        <div><strong id="tone-line" aria-live="polite"></strong><p>빛나는 순서대로 숫자를 눌러요.</p></div></div>
        <div id="tone-slots" class="tone-slots">${tones.map((_,i)=>`<span id="slot-${i}">·</span>`).join('')}</div>
        <div class="tone-keys">${pads}</div>
        <div class="echo-actions"><button class="subtle-button" id="tone-replay">다시 듣기</button>
        <button class="subtle-button" id="tone-hint" aria-pressed="false">힌트 보기</button></div>
        <small>${discovered?'유적 조사 완료 · 수정 +5 · 철광석 +4':'키보드 1~4 또는 화면 버튼으로 연주할 수 있어요.'}</small>
      </div>`);
    modal.dataset.panel='echo-puzzle';
    drawPlanet($('tone-planet').getContext('2d'),planet,77,77,55);
    const pad=signalPad={timer:null,press};
    let entered=[],playing=false,hint=false;
    function paint(active=0,reveal=-1){
      for(let i=1;i<=4;i++)$('tone-'+i).classList.toggle('lit',active===i);
      tones.forEach((n,i)=>{
        const slot=$('slot-'+i);
        slot.textContent=i<entered.length||hint||i<=reveal?String(n):'·';
        slot.classList.toggle('hit',i<entered.length);
        slot.classList.toggle('pulse',reveal===i||(!playing&&hint&&i===entered.length));
      });
    }
    function replay(){
      clearTimeout(pad.timer);entered=[];playing=true;
      setText('tone-line','신호 수신 중 · '+tones.length+'음');
      function step(i){
        if(signalPad!==pad||!modal.open)return;
        if(i===tones.length){
          playing=false;paint();setText('tone-line','이제 네 차례야!');return;
        }
        paint(tones[i],i);playTone(tones[i]);
        pad.timer=setTimeout(()=>step(i+1),760);
      }
      step(0);
    }
    function press(n){
      if(playing||signalPad!==pad||!modal.open)return;
      clearTimeout(pad.timer);playTone(n);
      if(tones[entered.length]!==n){
        entered=[];setText('tone-line','다른 음이야. 처음부터 다시!');
      }else{
        entered.push(n);setText('tone-line','신호 일치 · '+entered.length+' / '+tones.length);
      }
      paint(n);
      if(entered.length===tones.length){
        closeModal();
        const result=game.restoreSignal(id,entered);processEvents();hud(true);
        if(result.ok)showSignalReward(v,result);else toast(result.reason,true);
        return;
      }
      pad.timer=setTimeout(()=>{if(signalPad===pad)paint();},230);
    }
    for(let i=1;i<=4;i++)$('tone-'+i).onclick=()=>press(i);
    $('tone-replay').onclick=replay;
    $('tone-hint').onclick=()=>{
      clearTimeout(pad.timer);playing=false;hint=!hint;
      $('tone-hint').setAttribute('aria-pressed',String(hint));
      setText('tone-hint',hint?'힌트 감추기':'힌트 보기');
      setText('tone-line',hint?'왼쪽부터 하나씩 눌러 봐!':'기억한 순서대로 연주해 봐!');
      paint();
    };
    replay();
  }
  function followBeacon(){
    const target=game.waypoint;
    if(!target?.beacon)return;
    renderer.pan={x:0,y:0};
    if(!game.approach(target.id))toast('탐험을 재개한 뒤 비콘을 이용하세요.',true);
  }
  function beaconLink(guided){
    if(!guided)return '';
    const target=game.waypoint;
    if(!target?.beacon)return '<p class="reward">✓ 이 행성의 유적 조사 완료</p>';
    return '<button class="primary-button" id="beacon-next">다음 유적으로 이동 · '+target.label+' ('+Math.round(game.rangeTo(target))+' m)</button>';
  }
  function bindBeaconLink(){
    const button=modal.querySelector('#beacon-next');
    if(button)button.onclick=()=>{closeModal();followBeacon();};
  }
  function showSignalReward(v,result){
    const {count,complete,xp}=result;
    const title=complete?'네 개의 별, 하나의 노래':count===1?'별비가 깨어났어요!':'신호가 이어졌어요!';
    showModal(title,'별빛 복원 · '+count+' / 4',`
      <div class="echo-finale"><canvas width="440" height="178" id="echo-star" aria-label="탐사 드론 별비"></canvas>
      <p>${v.story}</p><strong>${complete?'네 행성의 노래를 품은 별비가 황금빛으로 물들었어요.':count===1?'이제 작은 탐사 드론이 곁에서 산소를 아껴 줘요.':'별비의 산소 회수 기능이 더 강해졌어요.'}</strong></div>
      <div class="echo-gift">${xp?'+'+xp+' XP':'최고 레벨'} · 산소 소모 −${game.oxygenSaving()}%</div>
      ${beaconLink(result.guided)}
      <div class="echo-actions"><button class="primary-button" id="echo-next">${complete?'별비의 정원 보기':'다음 신호 확인'}</button>
      <button class="subtle-button" id="echo-close">탐험 계속</button></div>`);
    modal.dataset.panel='echo-reward';
    bindBeaconLink();
    const c=$('echo-star').getContext('2d');
    c.translate(220,84);c.scale(4,4);window.Orbit2D.starDrone(c,.4,count);
    $('echo-next').onclick=showSignals;$('echo-close').onclick=closeModal;
  }
  function probeMaterialsReady(s){
    return Object.entries(PROBE.cost).every(([r,n])=>s.inventory[r]>=n);
  }
  function showProbeQuest(){
    if(session.active||game.probeCinematic)return;
    const s=game.state,q=s.probeQuest,home=s.mode==='surface'&&s.planet==='verdant',ready=probeMaterialsReady(s),near=home&&game.rangeTo(PROBE)<160;
    if(q.stage==='complete'){showSignals();return;}
    const available=q.stage==='available';
    const node=game.probeGatherTarget(),tool=node&&RESOURCE_TOOLS[node.type];
    const needsTools=Object.keys(PROBE.cost).some(r=>s.inventory[r]<PROBE.cost[r]&&!s.tools.includes(RESOURCE_TOOLS[r]));
    const action=available?(home?'루미와 탐사기 가동하기':'베르단트로 돌아가기'):
      !home?'베르단트로 돌아가기':ready?(near?'재료를 사용해 수리하기':'탐사기 위치로 이동'):
      node?TOOLS[tool].name+' 장착 · '+RESOURCE_NAMES[node.type]+' 찾기':
      needsTools?'탐사 도구 받기':'주변에 부족한 재료가 없어요';
    const guide=node?'가까운 채집 지점으로 이동해 한 번 칩니다. E나 채집 버튼을 길게 눌러 마저 채집하세요.':
      home&&!ready&&!available&&!needsTools?'스캐너 범위 밖도 탐색해 보세요. 자원은 채집하고 150초 후에 다시 생겨요.':'';
    const line=available?'새 탐사기로 솔라라의 미확인 신호를 찾아보려고 해요. 같이 첫 가동을 지켜봐 주실래요?':'신호를 잡는 순간 회로가 타 버렸어요. 철광석으로 외장을 고치고, 식물로 배선을 절연하고, 수정으로 전력을 공급하면 다시 켤 수 있어요.';
    const materials=Object.entries(PROBE.cost).map(([r,n])=>'<li class="'+(s.inventory[r]>=n?'ready':'')+'"><span>'+RESOURCE_NAMES[r]+'</span><strong>'+s.inventory[r]+' / '+n+'</strong><small>'+TOOLS[RESOURCE_TOOLS[r]].name+'로 수집</small></li>').join('');
    showModal('루미의 탐사기 복구','LUMI / 첫 번째 탐험 임무',
      '<div class="instructor-chat"><canvas class="guide-portrait" width="256" height="256" role="img" aria-label="루미"></canvas><blockquote>'+line+'</blockquote></div>'+
      '<div class="probe-task-intro"><span class="academy-tag">'+(available?'01 / 탐사기 첫 가동':'02 / 재료 수집 · 탐사기 수리')+'</span><h3>'+(available?'꺼진 별빛을 다시 연결해 주세요':'베르단트의 탐사기를 수리해 주세요')+'</h3><p>'+(available?'가동 장면이 끝나면 복구 임무가 시작됩니다. 필요한 재료와 목표는 탐험 일지에서 언제든 확인할 수 있어요.':'식물은 베르단트에서만 채집할 수 있어요. 수리를 시작할 때 아래 재료를 한 번 사용합니다. 우주선이나 루미에게 탐사 도구를 받을 수 있어요.')+'</p></div>'+
      '<ul class="probe-materials">'+materials+'</ul><div class="reward">복구 보상 · 솔라라 미확인 신호 위치 해금</div>'+
      (guide?'<p class="modal-intro">'+guide+'</p>':'')+
      '<div class="probe-actions"><button id="'+(available?'probe-accept':node?'probe-gather':'probe-repair')+'" class="primary-button" '+
      (home&&!available&&!ready&&!node&&!needsTools?'disabled':'')+'>'+action+'</button><button id="probe-close" class="subtle-button">탐험 계속하기</button></div>');
    const primary=$('probe-accept')||$('probe-gather')||$('probe-repair');
    primary.onclick=()=>{
      closeModal();
      if(!home){showMap();return;}
      if(available||(ready&&near)){
        const result=available?game.startProbeQuest():game.repairProbe();
        if(!result.ok)toast(result.reason,true);
      }else if(node||ready){
        toggleBuild(false);
        if(node)startGather(node);
        else{
          renderer.pan={x:0,y:0};
          if(!game.approach(PROBE.id))toast('이동할 수 없어요. 임무를 다시 확인해 주세요.',true);
        }
      }else game.collectStarterTools();
      processEvents();hud(true);
    };
    $('probe-close').onclick=closeModal;
  }
  function updateProbeHud(){
    const q=game.state.probeQuest,cinema=game.probeCinematic;
    $('game-area').classList.toggle('probe-cinematic',cinema&&!startOpen);$('probe-scene').hidden=!cinema||startOpen;
    if(cinema){const pose=probePose(q.stage,q.age);setText('probe-scene-title',pose.phase);setText('probe-scene-line',q.stage==='repairing'?'루미: 회로가 안정됐어요. 이제 안테나를 다시 연결할게요.':q.age<1.7?'루미: 탐사기를 켤게요. 저 멀리서 신호가 잡히고 있어요!':q.age<4.7?'루미: 잠깐, 출력이 너무 높아요! 전원을 차단할게요!':'루미: 탐사기가 멈췄어요. 재료를 모아 함께 고쳐요.');$('probe-scene-progress').style.width=pose.progress*100+'%';setText('probe-scene-pause',game.paused?'장면 이어보기':'장면 일시 정지');}
    if(session.active)return;
    if(q.stage==='complete'){
      if(game.state.mode==='surface')updateSignalHud();
      return;
    }
    const available=q.stage==='available';
    const rows=available?[{text:'루미와 탐사기 첫 가동 지켜보기',done:false}]:Object.entries(PROBE.cost).map(([r,n])=>({text:RESOURCE_NAMES[r]+' '+Math.min(n,game.state.inventory[r])+' / '+n,done:game.state.inventory[r]>=n}));
    const signature=q.stage+rows.map(v=>v.text+v.done).join('|');if(signature!==missionSignature){missionSignature=signature;setText('mission-title','루미의 탐사기 복구');setText('mission-description',available?'루미가 탐사기의 첫 가동을 기다리고 있어요.':'철광석·식물·수정으로 탐사기를 수리하세요.');$('mission-list').innerHTML=rows.map(v=>'<li class="'+(v.done?'done':'')+'">'+v.text+'</li>').join('');$('mission-progress-bar').style.width=(available?0:15+rows.filter(v=>v.done).length/3*65)+'%';setText('mission-note','보상 · 솔라라의 미확인 신호 위치');setText('probe-mission-open',available?'루미의 임무 받기 →':'복구 임무 확인 →');}
  }
  $('probe-mission-open').onclick=showProbeQuest;
  $('garden-orbit').onclick=showProbeQuest;
  $('probe-scene-skip').onclick=()=>{game.finishProbeScene();processEvents();hud(true);};
  $('probe-scene-pause').onclick=()=>{game.paused=!game.paused;lastFrame=performance.now();updateProbeHud();};
  function planetName(id){return PLANETS.find(p=>p.id===id)?.name||id;}
  // Surface environment values are worldbuilding data; g is relative to Earth.
  function environmentText(p){return '기온 '+p.temp+' · 중력 '+p.gravity.toFixed(2)+' g · 이동 '+surfaceSpeedMultiplier(p).toFixed(2)+'배';}
  function rareMapNote(planet){
    if(session.active||!game.state.visited.includes(planet.id))return '';
    const rare=planet.species.find(id=>SPECIES[id].home);
    const met=game.state.met.includes(rare),known=game.state.discovered.includes(rare);
    return '<br><span class="rare-join">✦ '+(met?SPECIES[rare].name+' · 친구':known?SPECIES[rare].name+' · 발견':'희귀 친구 미발견')+'</span>';
  }
  function outpostMapNote(id){
    const route=game.productionRoute(id);
    if(!route?.job)return '';
    return '<br><strong class="outpost-note">⌂ '+(route.ready>1?'수령 가능한 집 '+route.ready+'곳':productionLabel(route.job))+'</strong>';
  }
  function showMap(recommended){
    const s=game.state,space=s.mode==='space',warpCost=game.shipInfo().warpCost;
    const first=PLANETS.find(p=>p.id===recommended);
    const destinations=first?[first,...PLANETS.filter(p=>p!==first)]:PLANETS;
    showModal('다음엔, 어떤 세계로 갈까요?','SIGMA SYSTEM / 성계 지도',
      '<p class="modal-intro">'+(space?'행성을 선택해 궤도로 이동한 뒤 착륙하세요. 자유 비행 중에는 드래그로 시점을 돌리고 행성을 눌러 접근할 수 있어요.':'지금은 '+planetName(s.planet)+'의 지표면에 있어요. 우주선 가까이에서 <kbd>F</kbd>로 이륙하면 다른 행성으로 떠날 수 있어요.')+'</p><p class="environment-note">1 g = 지구 중력 · 이동 속도 = 베르단트 중력 ÷ 현재 중력</p><div class="planet-list">'+
      destinations.map(p=>'<article class="planet-card'+(s.planet===p.id?' current':'')+'"><canvas class="planet-thumb" id="planet-thumb-'+p.id+'" width="132" height="132" aria-label="'+p.name+' 행성"></canvas><div><h3>'+p.name+(p===first?' · 별비 추천':'')+'</h3><p>'+p.kind+'<br>'+p.resource+rareMapNote(p)+outpostMapNote(p.id)+(game.signalFor(p.id)?'<br><strong class="probe-signal-badge">'+(s.signals.includes(game.signalFor(p.id).id)?'✓ 신호 복원 완료':'⌁ 별빛 신호 감지')+'</strong>':'')+'</p></div><dl class="planet-environment"><div><dt>기온</dt><dd>'+p.temp+'</dd></div><div><dt>표면 중력</dt><dd>'+p.gravity.toFixed(2)+' <small>g</small></dd></div><div><dt>이동 속도</dt><dd>'+surfaceSpeedMultiplier(p).toFixed(2)+' <small>배</small></dd></div></dl><div class="planet-bottom"><span>'+(s.visited.includes(p.id)?'✓ 탐험 완료':game.planetAccess(p.id).ok?'미탐사':game.planetAccess(p.id).reason)+'</span><button class="small-button" data-warp="'+p.id+'" '+(!space||s.fuel<warpCost||game.travel||!game.planetAccess(p.id).ok?'disabled':'')+'>'+(!game.planetAccess(p.id).ok?'강화 후 이동':space?'궤도로 이동 · 연료 '+warpCost:s.planet===p.id?'현재 행성':'이륙 후 이동')+'</button></div></article>').join('')+'</div><div class="map-note"><span>탐험한 행성 '+s.visited.length+' / '+PLANETS.length+'</span><span>남은 연료 '+Math.floor(s.fuel)+' / 100</span></div>'+(space&&s.fuel<warpCost?'<button class="primary-button" id="map-refuel" style="margin-top:18px">연료 합성 / 비상 충전</button>':'')+(!space?'<button class="primary-button" id="map-return-ship" style="margin-top:18px">우주선으로 돌아가기</button>':''));
    $('explore-tab').classList.remove('active');$('map-tab').classList.add('active');
    for(const p of PLANETS){const c=$('planet-thumb-'+p.id).getContext('2d');drawPlanet(c,p,66,66,44);}
    modal.querySelectorAll('[data-warp]').forEach(b=>b.onclick=()=>{const id=b.dataset.warp;closeModal();game.warp(id);processEvents();});
    if($('map-return-ship'))$('map-return-ship').onclick=()=>{closeModal();game.launch();processEvents();};
    if($('map-refuel'))$('map-refuel').onclick=()=>{closeModal();game.refuel();processEvents();};
  }
  function exhibitLink(id,label){
    if(session.active)return '';
    const count=PLANETS.filter(p=>exhibitStatus(game.state,p.id).ready).length;
    return `<button class="eco-link" id="${id}"><strong>행성 생태 전시 · ${count}/${PLANETS.length}</strong><span>${label} →</span></button>`;
  }
  function showExhibits(houseId=null,choice=null){
    if(session.active)return;
    if(buildOpen)toggleBuild(false);
    const s=game.state,surface=s.mode==='surface',w=surface?game.world():null;
    const nearest=items=>items.sort((a,b)=>game.rangeTo(a)-game.rangeTo(b))[0];
    const house=w?.buildings.find(b=>b.id===houseId&&b.type==='habitat');
    const statuses=PLANETS.map(p=>exhibitStatus(s,p.id));
    const bonus=exhibitStatus(s,STAR_GARDEN.id)?.ready;
    const current=choice||house?.exhibit||(bonus&&STAR_GARDEN.id)||(house&&statuses.find(v=>v.ready)?.planet.id)||s.planet;
    const garden=current===STAR_GARDEN.id,base=garden&&game.gardenRoute().planet;
    const {planet:p,ready,count,required,rare,rareMet}=exhibitStatus(s,current);
    const active=house?.exhibit===current;
    const tabs=statuses.map(({planet:v,ready,count,required})=>
      `<button data-eco="${v.id}" aria-pressed="${v.id===current}" style="--tint:${v.accent}">${v.name}<small>${house?.exhibit===v.id?'전시 중':ready?'✓ 완성':count+' / '+required}</small></button>`).join('');
    const special=bonus?`<button class="garden-tab" data-eco="${STAR_GARDEN.id}" aria-pressed="${garden}" style="--tint:${STAR_GARDEN.accent}">✦ ${STAR_GARDEN.name} · ${house?.exhibit===STAR_GARDEN.id?'전시 중':'희귀 친구 5/5'}</button>`:'';
    const friends=p.species.filter(id=>id!==rare).map(id=>s.met.includes(id)?'♥ '+SPECIES[id].name:s.discovered.includes(id)?SPECIES[id].name+' · 인사 전':'미발견').join('　');
    let hint,action,label;
    const walk=id=>{closeModal();if(!game.approach(id))toast('잠시 후 다시 시도해 주세요.',true);};
    if(ready&&house){
      hint=active?'집 위에 친구들이 떠 있어요. 조명을 꺼도 전시는 유지돼요.':'지붕에 작은 친구들을 띄워요. 언제든 무료로 바꿀 수 있어요.';
      label=active?'전시 끄기':p.name+(house.exhibit?' 전시로 교체':' 전시 켜기');
      action=()=>{
        closeModal();const result=game.useBuilding(house.id,'exhibit',active?null:current);
        if(!result.ok)toast(result.reason,true);
        processEvents();hud(true);
      };
    }else if(base){
      hint=planetName(base)+'에 지어 둔 집에서 다섯 친구를 전시할 수 있어요.';
      label='기지로 가는 길 보기';action=showSignals;
    }else if(ready&&surface){
      const home=nearest(w.buildings.filter(b=>b.type==='habitat'));
      const near=home&&game.rangeTo(home)<=180;
      hint=home?'집마다 다른 행성의 친구들을 전시할 수 있어요.':'집을 지으면 만난 친구들을 지붕 위에 전시할 수 있어요.';
      label=home?(near?'이 집에서 전시 보기':'가까운 집으로 이동'):'집 짓기 · 철광석 12 / 식물 8';
      action=()=>{if(home)return near?showExhibits(home.id,current):walk(home.id);closeModal();game.selectedBuild='habitat';toggleBuild(true);};
    }else if(!surface||current!==s.planet){
      hint=ready?'집이 있는 행성에 착륙해서 전시해 보세요.':p.name+'에 착륙한 뒤 모든 생명체에게 인사해 보세요.';
      label='성계 지도 보기';action=()=>showMap();
    }else{
      const next=nearest(w.creatures.filter(c=>c.species!==rare&&s.discovered.includes(c.species)&&!s.met.includes(c.species)));
      hint=next?'발견한 친구에게 다가가 인사하면 도감에 하트가 생겨요.':'주변을 스캔하고 친구에게 인사해 보세요. 모두 만나면 집에 전시할 수 있어요.';
      label=next?SPECIES[next.species].name+' 만나러 가기':'주변 스캔하기';
      action=()=>{if(next)return walk(next.id);closeModal();game.scan();processEvents();hud(true);};
    }
    showModal('행성 생태 전시','FIELD NOTES / '+statuses.filter(v=>v.ready).length+'개 행성 완성',`
      <div class="eco-tabs">${tabs}${special}</div>
      <canvas id="eco-landscape" width="720" height="240" aria-label="${p.name} · ${friends}"></canvas>
      <div class="eco-copy" aria-live="polite"><strong>${p.name} · 인사한 친구 ${count}/${required}</strong>
        <p>${friends}</p><p>${hint}</p>
        <p class="rare-join">✦ ${garden?'별빛 신호 4개와 다섯 행성의 희귀 친구가 모였어요.':rareMet?'희귀 친구 '+SPECIES[rare].name+'도 함께 등장해요.':'희귀 친구는 도감에서 따로 추적할 수 있어요.'}</p></div>
      <div class="echo-actions"><button class="primary-button" id="eco-go">${label}</button>
      <button class="subtle-button" id="eco-back">${house?'집으로':'도감으로'}</button></div>`);
    modal.dataset.panel='exhibit';
    window.Orbit2D.exhibitScene($('eco-landscape').getContext('2d'),p,s.met);
    modal.querySelectorAll('[data-eco]').forEach(b=>b.onclick=()=>{
      showExhibits(houseId,b.dataset.eco);
      modal.querySelector('[data-eco="'+b.dataset.eco+'"]').focus({preventScroll:true});
    });
    $('eco-go').onclick=action;
    $('eco-back').onclick=()=>house?showBuilding(house.id):showJournal();
  }
  function rareJournal(){
    if(session.active)return '';
    const s=game.state,c=game.rareTarget(),found=s.met.filter(id=>SPECIES[id].home).length;
    if(!c)return `<div class="rare-note"><span>희귀 친구 ${found} / 5</span><p>행성에 착륙하면 희귀 생명체의 서식지를 추적할 수 있어요.</p></div>`;
    const sp=SPECIES[c.species],known=s.discovered.includes(c.species),met=s.met.includes(c.species);
    const inRange=game.rareAction(c)==='scan';
    const action=known?(met?'다시 만나기':sp.name+' 만나러 가기'):inRange?'지금 스캔하기':'서식지 추적';
    return `<section class="rare-note"><div><span>✦ 희귀 친구 ${found} / 5 · ${game.planet().name}</span>
      <p>${known?sp.name+' · '+sp.kind:sp.hint}</p>
      <small>${met?'이 행성의 전시를 켜면 함께 등장해요.':known?'인사하면 이 행성의 전시에 합류해요.':inRange?'스캔 범위에 들어왔어요.':'신호를 따라 이동한 뒤 멈추면 스캔하세요.'}</small></div>
      <button id="track-rare">${action} →</button></section>`;
  }
  function traceRare(fromGarden=false){
    closeModal();renderer.pan={x:0,y:0};
    const result=game.seekRare();
    processEvents();hud(true);
    if(result.ok&&result.action==='scan'){if(fromGarden)showSignals();else showJournal();}
    else if(!result.ok&&result.action!=='scan')toast(result.reason||'잠시 후 다시 시도해 주세요.',true);
  }
  function showJournal(){
    if(buildOpen)toggleBuild(false);
    const s=game.state;showModal('우리가 만난 작은 우주','FIELD NOTES / 생명체 도감','<p class="modal-intro">발견한 생명체 '+s.discovered.length+' / '+Object.keys(SPECIES).length+' · 친구가 된 생명체 '+s.met.length+'종<br>가까이에서 <kbd>Q</kbd>로 스캔하고 <kbd>E</kbd>로 인사해 보세요.</p>'+rareJournal()+exhibitLink('journal-exhibit','행성별 친구를 만나 집에 전시하기')+'<div class="species-grid">'+Object.entries(SPECIES).map(([id,sp])=>{const known=s.discovered.includes(id),met=s.met.includes(id);return'<article class="species-card'+(known?'':' unknown')+'"><canvas id="species-'+id+'" width="140" height="160" aria-label="'+(known?sp.name:'아직 발견하지 못한 생명체')+'"></canvas><div><h3>'+(sp.home?'✦ ':'')+(known?sp.name:'???')+'</h3><p>'+(known?sp.lore:planetName(sp.planet)+(sp.home?'의 희귀 생명체예요. 착륙 후 도감에서 추적하세요.':'에서 발견할 수 있어요.'))+'</p><span class="tag">'+(met?'♥ 친구가 되었어요':known?'발견 완료 · 다가가서 인사해 보세요':'미발견')+'</span></div></article>';}).join('')+'</div>');
    $('explore-tab').classList.remove('active');$('journal-tab').classList.add('active');
    if($('track-rare'))$('track-rare').onclick=()=>traceRare();
    if(!session.active)$('journal-exhibit').onclick=()=>showExhibits();
    for(const id of Object.keys(SPECIES)){
      const canvas=$('species-'+id);
      if(s.discovered.includes(id))window.OrbitPortraits.portrait(canvas,id,false,s.met.includes(id));
      else{
        const c=canvas.getContext('2d');c.fillStyle='#9eb2aa';c.font='44px system-ui';
        c.textAlign='center';c.fillText('?',canvas.width/2,canvas.height*.61);
      }
    }
  }
  function showMobileMenu(){
    if(startOpen||game.flight||game.travel||game.probeCinematic)return;
    const s=game.state;
    const items=[
      ['upgrade-button','우주선 강화'],['journal-tab','생명체 도감'],['settings-button',fileOnly?'파일 저장':'저장 관리'],
      ['sound-button',soundEnabled?'소리 끄기':'소리 켜기'],['view-button','시점 전환'],['fullscreen-button','전체 화면'],
      ['immersion-button','화면 효과'],['motion-button','모션 편집'],['help-button','조작 안내']
    ];
    showModal('탐험 메뉴','JUSTGAME / 일시 정지',
      '<div class="pocket-status"><strong>'+game.planet().name+' · Lv.'+game.levelInfo().level+' · '+game.shipInfo().name+'</strong>'+
      '<p>'+environmentText(game.planet())+'</p><p>철광석 '+s.inventory.iron+' · 수정 '+s.inventory.crystal+' · 식물 '+s.inventory.biomass+'</p></div>'+
      '<div class="pocket-grid">'+items.map(([id,label])=>'<button data-shortcut="'+id+'">'+label+'</button>').join('')+'</div>'+
      '<p class="pocket-help">왼쪽 원을 밀면 이동하고 끝까지 밀면 가속해요. 점프로 장애물을 넘고 공중에서 한 번 더 누르면 급강하해요. 채집 버튼을 길게 눌러 자원을 모으세요. 화면을 끌어 주변을 살펴보거나 대상을 톡 눌러 다가가세요.</p>'+
      '<button class="primary-button" id="pocket-back">이어서 탐험하기</button>');
    modal.dataset.panel='mobile';
    $('pocket-back').onclick=closeModal;
    modal.querySelectorAll('[data-shortcut]').forEach(b=>b.onclick=()=>{
      const control=$(b.dataset.shortcut);closeModal();control.click();
    });
  }
  $('pocket-menu').onclick=showMobileMenu;
  $('pocket-map').onclick=showMap;
  $('pocket-bag').onclick=showInventory;
  $('pocket-file').onclick=showSettings;
  function showHelp(){
    showModal('탐험가를 위한 작은 안내서','FLIGHT MANUAL / 조작 방법','<p class="modal-intro"><kbd>I</kbd> 인벤토리 · <kbd>U</kbd> 우주선 강화<br>지상 · <kbd>Space</kbd> 점프 · 공중에서 한 번 더 눌러 급강하 · 중력이 약하면 더 높이 뛰어요.<br>3D 비행 · 드래그로 시점 회전 · Space로 상승 · C로 하강 · 화면의 행성을 누르면 자동 접근 · 직접 조종하면 해제<br>본게임의 우주에서 Q로 조난 신호 탐색 · 소행성에 접근해 곡괭이로 E 길게 누르기 · 새벽호에 E로 승선<br>채집·발견·건축으로 레벨을 올려 새 항로를 여세요. 서두르지 않아도 괜찮아요. 자원을 모으고 작은 집을 지으며 나만의 속도로 우주를 탐험하세요.</p><div class="help-grid"><div class="help-item"><strong>걷기 · 달리기</strong><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 또는 방향키<br><kbd>Shift</kbd>를 누르면 더 빠르게 이동해요.<br>빈 땅 클릭으로 이동, 좌우 드래그로 회전, 위아래로 기울이기<br>휠로 확대·축소, V로 정면 복귀 및 확대 전환</div><div class="help-item"><strong>채굴 · 생명체와 교류</strong>가까이 다가가 <kbd>E</kbd>를 누르세요.<br>철광석은 <kbd>1</kbd> 곡괭이, 식물은 <kbd>2</kbd> 도끼, 수정은 <kbd>3</kbd> 칼을 장착해야 해요.<br>도구는 루미나 우주선에서 받아요.<br>계속 누르면 연속 채굴해요. 터치 화면에서는 ‘채굴 / 교류’를 누르세요.</div><div class="help-item"><strong>나만의 집 짓기</strong><kbd>B</kbd> → 건물 선택 → 빈 땅 클릭<br>또는 이동 후 ‘여기에 건설’을 누르세요.<br>집은 철광석 12개와 식물 8개가 필요해요.<br>제작대 근처에서 <kbd>E</kbd>로 합금(Lv.2)·공명(Lv.5) 도구를 만들어요.</div><div class="help-item"><strong>새로운 행성으로 떠나기</strong>우주선 근처에서 <kbd>F</kbd>로 이륙<br><kbd>M</kbd> → 행성 선택 → <kbd>E</kbd> 착륙<br>방향키로 비행, Shift로 가속<br>행성 가까이에서 E 또는 F로 착륙하세요.</div><div class="help-item"><strong>스캔 · 도감</strong><kbd>Q</kbd>로 주변 자원과 생명체 탐지<br>발견한 생명체는 도감에 기록됩니다.<br>교류하면 첫 만남 선물을 받아요.</div><div class="help-item"><strong>산소 · 연료</strong>우주선과 집 근처에서는 산소 충전<br><kbd>R</kbd>로 바이오 연료 합성<br>재료가 없으면 6초 비상 충전이 가능해요.</div></div><p class="help-tips">진행 상황은 '+(fileOnly?'자동 저장이 꺼져 있어요. 종료 전에 ‘파일 저장’으로 내보내세요.':'이 기기의 브라우저에 자동 저장돼요. 다른 기기로 옮기려면 ‘저장 관리’에서 저장 파일을 내보내세요.')+' 산소가 떨어지면 자원을 보존한 채 우주선으로 돌아옵니다. 채굴한 자원은 150초 후 다시 자랍니다.</p><button class="primary-button" id="help-resume" style="margin-top:22px">탐험으로 돌아가기</button>');$('help-resume').onclick=closeModal;
    if(fileOnly)return;
    const replay=document.createElement('button');replay.id='tutorial-replay';replay.className='subtle-button';replay.textContent='튜토리얼 다시 시작';replay.onclick=restartTutorial;$('modal-content').append(replay);
  }
  function toggleBuild(force){
    if(game.flight&&force!==false)return;
    if(game.state.mode!=='surface'){toast('행성에 착륙한 뒤 건설할 수 있어요.');return;}
    if(session.active&&tutorial.step<3){toast('루미의 채굴·스캔 실습을 마치면 건설장이 열려요.');return;}
    buildOpen=typeof force==='boolean'?force:!buildOpen;$('build-panel').hidden=!buildOpen;$('build-button').classList.toggle('selected',buildOpen);$('interact-button').classList.toggle('selected',!buildOpen);
    if(!buildOpen)game.selectedBuild=null;
    renderBuildOptions();
  }
  function renderBuildOptions(){
    if(!buildOpen)return;
    $('build-options').innerHTML=Object.entries(BUILDINGS).filter(([id])=>!session.active||id==='habitat').map(([id,b])=>'<button class="build-option'+(game.selectedBuild===id?' active':'')+'" data-building="'+id+'" aria-pressed="'+(game.selectedBuild===id)+'"><span class="building-icon">'+b.icon+'</span><span><strong>'+b.name+'</strong><small>'+(!session.active&&id==='habitat'?'산소를 충전하고 재료를 생산해요.':b.description)+'</small><small class="cost">'+Object.entries(b.cost).map(([r,n])=>RESOURCE_NAMES[r]+' '+n).join(' · ')+'</small></span></button>').join('');
    $('build-options').querySelectorAll('[data-building]').forEach(b=>b.onclick=()=>{game.selectedBuild=b.dataset.building;renderBuildOptions();if(!game.canAfford(game.selectedBuild))toast('자원이 부족해요. 비용을 확인하고 조금 더 모아주세요.',true);else toast('빈 땅을 클릭하거나, 이동 후 ‘여기에 건설’을 누르세요.');});
    const chosen=game.selectedBuild;$('place-building').disabled=!chosen||!game.canAfford(chosen);setText('place-building',chosen?'여기에 건설':'건물을 먼저 선택하세요');
  }
  function placeBuilding(){
    if(!game.selectedBuild)return;
    if(game.placeSelected().ok)toggleBuild(false);
    processEvents();
  }
  function restoreControls(){
    return '<button id="import-save" class="subtle-button">본게임 저장 파일 가져오기</button>'+
      '<input id="save-file" type="file" accept="application/json,.json" hidden>'+
      '<p class="save-error" role="alert" id="save-error"></p>';
  }
  function bindRestore(back){
    const input=$('save-file');
    $('import-save').onclick=()=>input.click();
    input.onchange=async()=>{
      const file=input.files?.[0];if(!file)return;
      input.value='';
      const active=()=>modal.open&&input===$('save-file');
      let valid;
      try{
        if(file.size>1500000)throw Error('File too large');
        valid=parseMain(await file.text());
      }catch{
        if(active())setText('save-error','이 파일은 불러올 수 없어요. 1.5 MB 이하의 본게임 저장 JSON인지 확인해 주세요.');
        return;
      }
      if(!active())return;
      const warning=(slot.raw!==null?'현재 브라우저의 본게임 기록을 교체합니다. ':'')+
        (session.active?'진행 중인 훈련을 종료하고 이 탐험으로 이동합니다.':'');
      showModal('이 탐험을 이어갈까요?','RESTORE / 저장 기록 확인',
        '<p class="modal-intro">'+planetName(valid.planet)+' · '+(valid.mode==='space'?'우주 비행 중':'지표 탐험')+
        '<br>방문 행성 '+valid.visited.length+'개 · 건물 '+valid.stats.buildings+'개 · 생명체 '+valid.discovered.length+'종'+
        '<br>별빛 신호 '+valid.signals.length+' / 4 · 우주선 '+SHIP_TIERS[valid.progression.shipTier].name+' · 부품 강화 '+Object.values(valid.shipParts).reduce((a,b)=>a+b,0)+'/12</p>'+
        '<p class="modal-intro">'+warning+'</p><div class="settings-actions">'+
        '<button id="confirm-import">이 기록으로 이어서 탐험</button><button id="cancel-import">취소</button></div>'+
        '<p class="save-error" id="save-error" role="alert"></p>');
      $('cancel-import').onclick=back;
      $('confirm-import').onclick=()=>{
        if(activateExpedition(new Game(valid),session.active))toast('저장 기록을 가져왔어요. 탐험을 이어가세요!');
      };
    };
  }
  function showRecovery(){
    const complete=tutorial.complete;
    showModal('원래 기록을 보호하고 있어요','SAVE / 기록 확인',
      '<p class="modal-intro">이 브라우저의 본게임 기록을 읽지 못했어요. 먼저 원본 파일을 보관하세요. 다른 본게임 파일을 선택하거나 별도로 훈련을 진행할 수 있어요.</p>'+
      '<button class="primary-button" id="download-original">원본 그대로 내보내기</button>'+restoreControls()+
      (complete?'<button class="subtle-button" id="replace-original">원본을 교체하고 새 탐험 시작…</button>':
        '<button class="subtle-button" id="keep-original">기록을 보존하고 훈련하기</button>'));
    $('download-original').onclick=()=>downloadRecord(slot.raw,'orbit-original-');
    bindRestore(showRecovery);
    if(!complete){$('keep-original').onclick=showTrainingIntro;return;}
    $('replace-original').onclick=()=>showResetConfirmation(showRecovery,()=>enterMainGame(true),true);
  }
  function showResetConfirmation(back,confirm,protectedSave=false){
    showModal('새로운 우주에서 시작할까요?','NEW EXPEDITION',
      '<p class="modal-intro">지금 시작하면 이전 본게임 기록을 덮어씁니다. 보관할 기록이 있다면 먼저 파일을 내보내세요.</p>'+
      '<div class="settings-actions"><button id="backup-before-reset">현재 기록 내보내기</button>'+
      '<button id="confirm-new-game" class="danger">기록을 지우고 새로 시작</button><button id="cancel-new-game">돌아가기</button></div>'+
      '<p class="save-error" id="save-error" role="alert"></p>');
    $('backup-before-reset').onclick=protectedSave?()=>downloadRecord(slot.raw,'orbit-original-'):exportSave;
    $('cancel-new-game').onclick=back;$('confirm-new-game').onclick=confirm;
  }
  function showSettings(){
    if(fileOnly){
      showModal('파일로 탐험 기록 보관하기','파일 모드 · 자동 저장 꺼짐',
        '<p class="modal-intro">이 탭을 닫으면 내보내지 않은 진행 내용은 사라져요. 저장한 JSON 파일은 첫 훈련 안내나 저장 관리에서 ‘본게임 저장 파일 가져오기’로 불러올 수 있어요.</p>'+
        '<button class="primary-button" id="export-save">현재 탐험 파일 내보내기</button>'+
        '<p id="file-status" class="modal-intro" role="status"></p>');
      $('export-save').onclick=()=>{
        try{
          exportSave();fileDirty=false;
          setText('file-status','다운로드한 JSON 파일이 있는지 확인하세요. 더 진행하면 다시 내보내세요.');
        }catch{setText('file-status','파일을 만들지 못했어요. 창을 닫지 말고 다운로드 설정을 확인해 주세요.');}
      };
      return;
    }
    if(slot.locked){showRecovery();return;}
    if(session.active){
      showModal('튜토리얼 진행 기록','TRAINING SAVE',
        '<p class="modal-intro">훈련은 별도로 자동 저장됩니다. 이전 기기의 본게임 파일이 있으면 여기서 이어갈 수 있어요.</p>'+
        '<button id="training-save" class="primary-button">훈련 저장하고 계속하기</button>'+restoreControls());
      $('training-save').onclick=()=>{if(save(false))closeModal();};
      bindRestore(showSettings);return;
    }
    showModal('소중한 탐험 기록','SAVE DATA / 저장 관리',
      '<p class="modal-intro">행성 '+game.state.visited.length+'개 탐험 · 건물 '+game.state.stats.buildings+'개 · 생명체 '+game.state.discovered.length+'종 발견<br>진행 상황은 <strong>현재 기기의 이 브라우저</strong>에 저장됩니다. 사이트 주소나 기기가 바뀌면 저장 파일을 가져와 이어서 할 수 있어요.</p>'+
      '<div class="settings-actions"><button id="save-now">지금 저장</button><button id="export-save">저장 파일 내보내기</button>'+
      '<button id="new-game" class="danger">새 탐험 시작</button></div>'+restoreControls()+
      '<p class="modal-content-note">자동 저장은 탐험 중 8초마다, 그리고 채굴·건설·착륙 직후 실행됩니다. 브라우저 데이터를 삭제하기 전에 저장 파일을 내보내 두세요.</p>'+
      (!storageAvailable?'<p class="inline-warning">저장할 수 없어요. 파일을 내보내서 진행 상황을 보관하세요.</p>':''));
    $('save-now').onclick=()=>save(false);$('export-save').onclick=exportSave;
    bindRestore(showSettings);
    $('new-game').onclick=()=>showResetConfirmation(showSettings,()=>{
      if(activateExpedition(new Game(),false))toast('새로운 탐험이 시작됐어요. 우주에 나만의 집을 지어보세요.');
    });
  }
  function downloadRecord(text,prefix){
    const blob=new Blob([text],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=prefix+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function exportSave(){downloadRecord(JSON.stringify(game.snapshot(),null,2),'orbit-save-');}
  function replaceGame(next){clearTutorialWaypoint();tutorialStep=tutorial.step;tutorialCollapsed=false;game=next;game.setMotion(motionSettings);tutorial.sync(game);renderer.game=next;renderer.reset();buildOpen=false;$('build-panel').hidden=true;$('build-button').classList.remove('selected');$('interact-button').classList.add('selected');missionSignature='';locationSignature='';clearInput();hud(true);}
  function showDialogue(e){
    const sp=SPECIES[e.species],bond=game.state.friendship[e.species]||0;
    const garden=e.first&&sp.home&&exhibitStatus(game.state,STAR_GARDEN.id)?.ready;
    const unlocked=garden||e.first&&exhibitStatus(game.state,game.state.planet)?.ready;
    const reward=garden?'별비의 정원 완성!':sp.home?sp.name+' 전시 합류!':game.planet().name+' 전시 완성!';
    showModal(sp.name+' 만나기',(sp.home?'✦ 희귀 친구 / ':'FIRST CONTACT / ')+sp.kind,'<div class="dialogue"><div class="contact"><canvas id="friend-portrait" width="256" height="256" aria-hidden="true"></canvas><div><p class="speaker">'+sp.name+' <span class="bond">'+('♥'.repeat(bond)+'♡'.repeat(3-bond))+'</span></p><blockquote>'+sp.line.replace(/\n/g,'<br>')+'</blockquote></div></div>'+(e.first?'<div class="reward">첫 만남 선물 · '+Object.entries(sp.gift).map(([r,n])=>RESOURCE_NAMES[r]+' +'+n).join(' · ')+'</div>':'<p class="modal-intro">친밀도 '+bond+' / 3 · 친밀도 2부터 동행과 길 안내가 열려요.</p>')+(unlocked?exhibitLink('new-exhibit',reward):'')+'<div class="interaction-grid"><button data-care="pet">♡ 쓰다듬기<small>친밀도 +1 · 10초 간격</small></button><button data-care="feed">❋ 먹이 나누기<small>식물 2 · 친밀도 +1</small></button><button data-care="follow" '+(bond<2?'disabled':'')+'>'+(game.state.companion===e.id?'동행 마치기':'함께 탐험하기')+'<small>내 뒤를 따라오는 친구</small></button><button data-care="guide" '+(bond<2?'disabled':'')+'>유적 길 물어보기<small>미탐사 유적의 위치 표시</small></button></div><button class="primary-button" id="dialogue-close">탐험으로 돌아가기</button></div>');
    window.OrbitPortraits.portrait($('friend-portrait'),e.species);
    if(unlocked)$('new-exhibit').onclick=()=>garden?showSignals():showExhibits(null,game.state.planet);
    $('dialogue-close').onclick=closeModal;
    modal.querySelectorAll('[data-care]').forEach(button=>button.onclick=()=>{const action=button.dataset.care;closeModal();const result=game.careForCreature(e.id,action);if(!result.ok)toast(result.reason,true);processEvents();hud(true);});sound('discovery');
  }
  function productionPanel(b){
    if(session.active||b.type!=='habitat')return '';
    const job=productionStatus(b,game.state.time),options=game.productionOptions();
    const helper=job?job.helper:options[0]?.helper;
    const bonus=helper?`<span class="helper">♥ ${SPECIES[helper].name} 도움 · +${HELPER_BONUS}개 포함</span>`:'';
    let status,controls;
    if(job){
      status=job.ready?'다음 생산은 수령 후 시작할 수 있어요.':'창을 닫고 탐험하면 생산이 계속돼요.';
      controls=job.ready?`<button class="primary-button" id="production-claim">${RESOURCE_NAMES[job.resource]} ${job.amount}개 수령하기</button>`:
        `<progress value="${job.progress}" max="1" aria-label="기지 생산 진행률"></progress>
         <button class="subtle-button" id="production-resume">탐험 계속하기</button>`;
    }else{
      status=`한 가지를 골라 시작하세요. 다른 행성에 가도 탐험 시간 ${PRODUCTION_SECONDS}초 후 이 집에 보관돼요.`;
      if(game.state.planet!=='verdant')status+=' 식물은 베르단트의 집에서만 생산할 수 있어요.';
      if(!helper)status+=` 친밀도 2 이상인 현지 친구와 동행하면 ${HELPER_BONUS}개 더 받아요.`;
      controls='<div class="production-choices">'+options.map(o=>{
        const tool=TOOLS[o.tool].name,action=!o.owned?tool+' 필요':game.state.equippedTool===o.tool?'생산 시작':tool+' 장착 후 시작';
        return `<button data-produce="${o.resource}" ${o.owned?'':'disabled'}><strong><span class="${o.resource}">${resourceSymbols[o.resource]}</span> ${RESOURCE_NAMES[o.resource]} ${o.amount}개</strong><small>${action}</small></button>`;
      }).join('')+'</div>';
      if(options.some(o=>!o.owned))status+=' 없는 도구는 우주선에서 받으세요.';
    }
    return `<section class="production-panel"><div><h3>기지 생산${job?' · '+productionLabel(job):''}</h3>${bonus}</div><p>${status}</p>${controls}</section>`;
  }
  function bindProduction(b){
    function submit(resource){
      if(!modal.open)return;
      closeModal();
      const tool=RESOURCE_TOOLS[resource];
      if(tool&&game.state.equippedTool!==tool)game.equipTool(tool);
      const result=game.useBuilding(b.id,resource?'produce':'claim',resource);
      processEvents();hud(true);
      if(!result.ok)toast(result.reason,true);
    }
    modal.querySelectorAll('[data-produce]').forEach(button=>button.onclick=()=>submit(button.dataset.produce));
    if($('production-claim'))$('production-claim').onclick=()=>submit();
    if($('production-resume'))$('production-resume').onclick=closeModal;
  }
  function surveyTitle(q){
    if(q.phase==='orbit')return '자철 소행성 표본';
    if(q.phase==='analysis')return '표본 분석';
    return q.planet.name+' '+RESOURCE_NAMES[q.resource];
  }
  function surveyLink(id){
    const q=game.surveyStatus();
    return q?`<button id="${id}" class="survey-link">광맥 조사 · ${surveyTitle(q)} →</button>`:'';
  }
  function specimen(node){
    const canvas=$('specimen'),c=canvas.getContext('2d');
    let angle=0;
    function turn(delta){
      angle+=delta;
      c.clearRect(0,0,canvas.width,canvas.height);
      c.save();c.translate(210,157);
      const color=node.type==='iron'?'#72ffdd':'#afbaff';
      for(let i=0;i<3;i++){
        c.beginPath();c.ellipse(0,0,119+i*15,37+i*6,0,0,Math.PI*2);
        c.strokeStyle=color+(i===1?'90':'40');c.lineWidth=2;c.stroke();
      }
      c.setLineDash([3,11]);c.lineWidth=8;c.beginPath();c.ellipse(0,0,161,55,0,0,Math.PI*2);c.stroke();
      c.setLineDash([]);c.scale(1.9,1.9);
      window.OrbitMinerals.draw(c,node,{angle});c.restore();
    }
    turn(0);
    $('turn-left').onclick=()=>turn(-Math.PI/6);
    $('turn-right').onclick=()=>turn(Math.PI/6);
    let drag=null;
    canvas.addEventListener('pointerdown',e=>{
      drag={id:e.pointerId,x:e.clientX};canvas.setPointerCapture?.(drag.id);
    });
    canvas.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      turn((e.clientX-drag.x)*.025);drag.x=e.clientX;
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
      if(e.pointerId===drag?.id)drag=null;
    });
  }
  function showSurvey(){
    const q=game.surveyStatus(),owner=game,s=game.state;
    if(!q||startOpen||game.flight||game.travel||game.probeCinematic)return;
    if(buildOpen)toggleBuild(false);
    const {planet,phase,resource,tool,completed,homeReward,shipReward}=q;
    const ground=s.mode==='surface',atShip=ground&&game.rangeTo({x:0,y:0})<=190;
    const ore=RESOURCE_NAMES[resource],node=game.surveyNode();
    const index=['orbit','surface','analysis'].indexOf(phase);
    const actions=[];
    const add=(title,run)=>actions.push({title,run});
    const report=id=>{
      const result=game.analyseSurvey(completed,id);
      if(!result.ok){toast(result.reason,true);return;}
      discovery('광맥 조사 '+(completed+1)+'회 완료','수정 +'+result.crystals+(result.xp?' · +'+result.xp+' XP':'')+' · 자철 소행성에 새 광맥이 열렸어요.');
    };
    let note;
    if(ground&&phase==='analysis'){
      note='두 표본을 비교하면 소행성의 다음 광맥이 열려요. 집에서 분석하면 수정이 두 배예요.';
      const house=game.world().buildings.filter(b=>b.type==='habitat').sort((a,b)=>game.rangeTo(a)-game.rangeTo(b))[0];
      if(house){
        if(game.rangeTo(house)<=160)add('집에서 분석 · 수정 +'+homeReward,()=>report(house.id));
        else add('집으로 이동 · 수정 +'+homeReward,()=>game.approach(house.id));
      }
      if(atShip)add('우주선에서 분석 · 수정 +'+shipReward,()=>report(null));
      else add('우주선으로 이동 · 수정 +'+shipReward,()=>game.returnToShip());
    }else if(ground&&phase==='surface'&&planet.id===s.planet){
      note=(completed?'소행성에서 가져온 표본':'보호막에 남은 첫 표본')+'과 비교할 '+ore+' 광맥 한 곳을 끝까지 채집하세요. 금색 표시로 이동한 뒤 E나 채집 버튼을 길게 누르세요.';
      if(!s.tools.includes(tool))add('우주선에서 도구 받기',()=>game.collectStarterTools());
      else if(node)add(TOOLS[tool].name+' 장착 · '+ore+' 찾기',()=>{
        if(game.equipTool(tool).ok&&game.approach(node.id))toast('도착하면 채집 버튼이나 E를 길게 누르세요.');
      });
      else note='이 행성의 '+ore+'을 모두 캤어요. 탐험을 계속하면 광맥이 다시 생겨요.';
    }else{
      const target=phase==='orbit'?ORE:planet;
      note=phase==='orbit'?'자철 소행성에 접근해 곡괭이로 채굴하세요. 다음 조사에 쓸 표본을 얻어요.':
        phase==='surface'?planet.name+'에 착륙해서 '+TOOLS[tool].name+'로 '+ore+' 광맥을 한 곳 채집하세요.':
        '가까운 행성에 착륙하세요. 어느 행성에서든 집 또는 우주선 곁에서 분석할 수 있어요.';
      if(ground)add(atShip?'이륙 · '+target.name:'우주선으로 이동',()=>game.launch());
      else if(game.nearest()?.entity===target&&target!==ORE)add(target.name+'에 착륙',()=>game.land(target.id));
      else if(game.nearest()?.entity===ORE&&target===ORE)add(s.equippedTool==='pickaxe'?'곡괭이로 채굴 시작':'곡괭이 장착',()=>useSalvage(ORE));
      else add(target.name+' 자동 접근',()=>useSalvage(target));
    }
    const steps=['소행성 표본',planet.name+' '+ore,'표본 분석'];
    showModal('쌍둥이 광맥','광맥 대조 조사　/　'+completed+'회 완료',`
      <section class="survey-lab">
        <div class="specimen-view">
          <button id="turn-left" aria-label="표본 왼쪽으로 회전">↶</button>
          <canvas id="specimen" width="420" height="240" role="img" aria-label="${planet.name} ${ore} 3D 표본"></canvas>
          <button id="turn-right" aria-label="표본 오른쪽으로 회전">↷</button>
        </div>
        <ol>${steps.map((step,i)=>`<li class="${i<index?'done':i===index?'now':''}">${i<index?'✓':i+1} ${step}</li>`).join('')}</ol>
        <p>${note}</p>
        <small>집에서 분석 시 수정 ${homeReward}개 · 우주선에서 분석 시 수정 ${shipReward}개${game.levelInfo().needed?' · +'+XP_REWARDS.survey+' XP':''}</small>
        ${actions.map((a,i)=>`<button id="survey-go-${i}" class="${i?'subtle':'primary'}-button">${a.title}</button>`).join('')}
      </section>`);
    specimen(node||{type:resource,seed:planet.seed});
    actions.forEach((a,i)=>{
      const button=$('survey-go-'+i);
      button.onclick=()=>{
        if(owner!==game||!modal.open||button!==$(button.id))return;
        closeModal();renderer.pan={x:0,y:0};a.run();processEvents();hud(true);
      };
    });
  }
  $('survey-open').onclick=showSurvey;
  function showBuilding(id,recipe){
    const b=game.world().buildings.find(v=>v.id===id);if(!b)return;
    const definition=BUILDINGS[b.type],level=b.level===2?2:1;
    if(b.type==='workbench'){showWorkbench(id,recipe);return;}
    const description=b.type==='solar'
      ? '이 충전기는 초당 '+solarRate(b)+'%를 채워요. 범위가 겹치면 가장 빠른 한 대만 작동해요. 메뉴를 닫으면 자동으로 충전돼요.'
      : definition.description;
    const target=b.type==='beacon'&&game.beaconTarget(b);
    const primary=b.type==='habitat'?['rest','집에서 쉬기','산소를 가득 채워요']:
      b.type==='solar'?['charge','충전 상태 확인',game.solarReadout()]:
      target?['scan','스캔 후 이동',target.label+' · '+Math.round(game.rangeTo(target))+' m']:
      ['scan','주변 스캔','이 행성의 유적 조사 완료'];
    showModal(definition.name,'MY OUTPOST / Lv.'+level,'<p class="modal-intro">'+description+'</p>'+(b.type==='habitat'?surveyLink('house-survey'):'')+productionPanel(b)+(b.type==='habitat'?exhibitLink('house-exhibit',b.exhibit?(b.exhibit===STAR_GARDEN.id?STAR_GARDEN.name:planetName(b.exhibit))+' 전시 중':'전시 선택'):'')+'<div class="interaction-grid"><button data-building-action="'+primary[0]+'">'+primary[1]+'<small>'+primary[2]+'</small></button>'+(b.type==='habitat'?'<button data-building-action="lights">조명 '+(b.lit===false?'켜기':'끄기')+'<small>집 창문의 불빛을 바꿔요</small></button>':'')+'<button data-building-action="upgrade" '+(level===2?'disabled':'')+'>설비 업그레이드<small>'+(level===2?'업그레이드 완료':'철광석 6 · 수정 4')+'</small></button></div><p class="modal-intro">Lv.2: 집은 휴식 시 연료 10%도 보충하고, 충전기는 더 빠르게 충전하며, 비콘은 행성의 모든 생명체를 탐지합니다.</p><button class="primary-button" id="building-close">탐험으로 돌아가기</button>');
    if(!session.active&&b.type==='habitat'){
      bindProduction(b);
      if($('house-survey'))$('house-survey').onclick=showSurvey;
      $('house-exhibit').onclick=()=>showExhibits(id);
    }
    $('building-close').onclick=closeModal;
    modal.querySelectorAll('[data-building-action]').forEach(button=>button.onclick=()=>{
      const action=button.dataset.buildingAction;
      closeModal();
      const result=game.useBuilding(id,action);
      if(!result.ok)toast(result.reason,true);
      else if(action==='scan'&&target)followBeacon();
      processEvents();hud(true);
    });
  }
  const cabins=[
    {id:'engine',name:'기관실',action:'전원 복구',log:'끊어진 전선을 이어 붙이자 복도에 등이 하나씩 켜졌다. 태양 전지에서 모은 전력이 함교로 흐른다.'},
    {id:'radio',name:'통신실',action:'기록 재생',log:'“승무원 전원 탈출 완료. 혹시 이 신호를 듣는다면 함교에 남겨 둔 충전 회로를 가져가세요.” 마지막 교신에서 함교 인증 신호를 받았다.'},
    {id:'bridge',name:'함교',action:'회로 회수',log:'창 너머로 구조선의 긴 궤적이 남아 있다. 새벽호의 태양광 회로를 내 우주선에 연결했다.'}
  ];
  function showWreck(selected){
    const owner=game,rooms=owner.state.salvage.rooms,complete=rooms.includes('bridge');
    const current=cabins.find(c=>c.id===(selected||(complete?'bridge':rooms.at(-1))));
    const prompt=complete?'비상 태양광 충전 +22 → +30 · 영구 적용':rooms.length===2?'함교 잠금 해제 · 태양광 회로를 회수하세요.':
      rooms.length?'이제 '+cabins.find(c=>!rooms.includes(c.id)).name+'을 조사하세요.':'기관실과 통신실을 조사하면 함교가 열려요.';
    showModal('표류선 새벽호','SOS  /  선내 조사 '+rooms.length+' / 3',`
      <section class="wreck-room">
        <canvas id="wreck-deck" width="1280" height="304" aria-hidden="true"></canvas>
        <div class="wreck-controls">${cabins.map(c=>{
          const done=rooms.includes(c.id),locked=c.id==='bridge'&&rooms.length<2;
          return `<button data-room="${c.id}" aria-pressed="${c===current}" ${locked?'disabled':''}>
            ${c.name}<small>${done?'✓ 기록 보기':locked?'잠김':c.action}</small></button>`;
        }).join('')}</div>
        <p>${current?current.log:'소행성에서 건진 발신기가 가리킨 곳에는 동력이 꺼진 배 한 척이 떠 있다. 깜빡이는 구조등 옆에 낡은 승선용 해치가 보인다.'}</p>
        <strong>${prompt}${complete&&rareVein(game.state)&&game.state.salvage.hp?'<br>자철 소행성의 푸른 광맥이 드러났어요. 성운석으로 보호막을 만드세요.':''}</strong>
        <button class="subtle-button" id="wreck-leave">내 우주선으로 돌아가기</button>
      </section>`);
    window.OrbitSalvage.deck($('wreck-deck'),rooms,current?.id);
    $('wreck-leave').onclick=closeModal;
    modal.querySelectorAll('[data-room]').forEach(button=>button.onclick=()=>{
      if(owner!==game||!modal.open)return;
      closeModal();
      const result=game.exploreWreck(button.dataset.room);
      processEvents();hud(true);
      if(result.ok)showWreck(button.dataset.room);
      else toast(result.reason,true);
    });
    if(selected)modal.querySelector('[data-room="'+selected+'"]').focus({preventScroll:true});
  }
  function salvageTarget(near){
    const next=game.orbitObjective();
    if(game.moveTarget?.site)return game.orbitSites().find(site=>site.id===game.moveTarget.site);
    if(game.moveTarget?.dock)return PLANETS.find(p=>p.id===game.moveTarget.planet);
    if(PLANETS.includes(next))return next;
    // A pilot can still open the recovered log with E while the route points back to fresh ore.
    if(near?.kind==='wreck'&&game.state.salvage.rooms.includes('bridge')&&next===ORE)return ORE;
    return near?.kind==='ore'||near?.kind==='wreck'?near.entity:game.shieldDock()||next;
  }
  function useSalvage(site=salvageTarget(game.nearest())){
    const s=game.state;
    if(s.mode!=='space'||game.paused||game.travel||game.flight||s.training)return;
    if(!site)game.scan();
    else if(game.moveTarget?.site===site.id||game.moveTarget?.dock&&game.moveTarget.planet===site.id){
      game.moveTarget=null;clearInput();
    }else if(PLANETS.includes(site)){
      const result=game.flyToPlanet(site.id);
      if(result.ok)game.moveTarget.dock=true;
      else toast(result.reason,true);
    }else if(game.nearest()?.entity===site)game.interact();
    else{
      const result=game.flyToSite(site.id);
      if(result.ok){
        renderer.yaw=0;renderer.pitch=.84;
        toast(site.name+' 자동 접근 · 직접 조종하면 해제돼요.');
      }else toast(result.reason,true);
    }
    processEvents();hud(true);
  }
  function salvageLabel(near,site){
    const s=game.state,d=s.salvage;
    if(!site)return '조난 신호 스캔 · Q';
    if(game.moveTarget?.site||game.moveTarget?.dock)return site.name+' 접근 중 · 취소';
    if(PLANETS.includes(site))return (game.surveyStatus()?'광맥 조사':'보호막 정비')+' · '+site.name+' 접근';
    const name=site===ORE&&rareVein(s)?'성운석 광맥':site===ORE&&s.survey?'소행성 표본':site.name;
    if(site===WRECK&&d.rooms.includes('bridge')&&near?.entity!==site)return '새벽호 기록 · '+Math.round(siteDistance(s.ship,site))+' m';
    if(near?.entity!==site)return name+' · '+Math.round(siteDistance(s.ship,site))+' m 접근';
    if(site===WRECK)return d.rooms.includes('bridge')?'새벽호 · 기록 보기':'새벽호 승선 · '+d.rooms.length+'/3';
    if(!s.tools.includes('pickaxe'))return '착륙 후 곡괭이 받기';
    if(s.equippedTool!=='pickaxe')return '채굴용 곡괭이 장착';
    return name+' 채굴 · '+(ORE_HP-d.hp)+'/'+ORE_HP;
  }
  function discovery(title,detail){clearTimeout(bannerTimer);$('discovery-title').textContent=title;$('discovery-detail').textContent=detail;$('discovery-banner').hidden=false;bannerTimer=setTimeout(()=>$('discovery-banner').hidden=true,4300);sound('discovery');}
  function processEvents(){
    while(game.events.length){const e=game.events.shift();if(e.type==='launch'||e.type==='land')clearTutorialWaypoint();tutorial.event(e,game);
      if(e.type==='message')toast(e.text,e.error);
      else if(e.type==='xp'){toast('+'+e.amount+' XP · '+e.reason);}
      else if(e.type==='level-up'){renderer.celebrateLevel(e.level);const unlock=TOOL_TIERS.find(t=>t.level===e.level);toast('탐험가 Lv.'+e.level+' · '+(unlock?'제작대에서 '+unlock.name+' 도구 제작 가능':'U 키로 우주선 강화 확인'));sound('discovery');}
      else if(e.type==='effect'){renderer.effect(e);sound(e.kind,e);}
      else if(e.type==='save'){if(fileOnly)fileDirty=true;save();if(buildOpen)renderBuildOptions();}
      else if(e.type==='dialogue')showDialogue(e);
      else if(e.type==='instructor')showInstructor();
      else if(e.type==='wreck')showWreck();
      else if(e.type==='probe-menu'||e.type==='probe-update'){showProbeQuest();}
      else if(e.type==='probe-scene'){clearInput();renderer.pan={x:0,y:0};if(buildOpen)toggleBuild(false);hud(true);}
      else if(e.type==='building-menu')showBuilding(e.id,e.recipe);
      else if(e.type==='signal-puzzle'){showSignalPuzzle(e.id);}
      else if(e.type==='relic-story'&&game.signalTarget()?.id===e.id){showSignalPuzzle(e.id,true);}
      else if(e.type==='relic-story'){
        const alternative=solarOffer();
        const reward=e.revisit?'✓ 조사 완료 · 보상 수령함':'수정 +5 · 철광석 +4';
        showModal(e.name,'ANCIENT SIGNAL / 별빛 기록','<p class="relic-story">'+e.text+'</p><div class="reward">'+reward+'</div>'+
          alternative+beaconLink(e.guided)+'<button id="relic-close" class="subtle-button">탐험 계속하기</button>');
        bindBeaconLink();
        if(alternative)$('solar-open').onclick=showSolarGlass;
        $('relic-close').onclick=closeModal;
      }
      else if(e.type==='discovery'){discovery(SPECIES[e.species].name,SPECIES[e.species].kind+' · 도감에 기록했어요');}
      else if(e.type==='planet-discovery'){const p=PLANETS.find(p=>p.id===e.planet);discovery(p.name,p.kind+' · 새로운 세계에 온 걸 환영해요');}
      else if(e.type==='flight-start'){clearInput();clearTutorialWaypoint();renderer.pan={x:0,y:0};if(buildOpen)toggleBuild(false);sound('launch');hud(true);}
      else if(e.type==='launch'||e.type==='land'){clearInput();if(buildOpen){buildOpen=false;$('build-panel').hidden=true;game.selectedBuild=null;$('build-button').classList.remove('selected');$('interact-button').classList.add('selected');}locationSignature='';renderer.effect({kind:e.type});sound(e.type);}
    }
  }
  let lastProductionState=null,productionCheck=0,readyHouses=0;
  function updateProductionNotice(force){
    const s=game.state;
    if(!force&&s===lastProductionState&&s.time<productionCheck)return;
    let count=0,location='';
    if(!s.training)for(const p of PLANETS){
      for(const b of s.worlds[p.id]?.buildings||[]){
        if(b.production&&productionStatus(b,s.time).ready){count++;location=p.name;}
      }
    }
    if(count>readyHouses&&lastProductionState===s)toast((count===1?location+' 기지':'기지 '+count+'곳')+' 생산 완료 · 가방에서 확인하세요.');
    if(count!==readyHouses||lastProductionState!==s){
      for(const id of ['pocket-bag','inventory-button']){
        $(id).classList.toggle('production-ready',count>0);
        $(id).setAttribute('aria-label',(id==='pocket-bag'?'가방':'인벤토리 I')+(count?' · 기지 생산품 수령 가능':''));
      }
    }
    lastProductionState=s;productionCheck=s.time+1;readyHouses=count;
  }
  function probeActionLabel(s){
    if(s.probeQuest.stage==='complete')return s.signals.length===SIGNALS.length?'별비의 정원':'신호 확인';
    if(s.probeQuest.stage==='collecting')
      return probeMaterialsReady(s)?'수리 확인':'재료 확인';
    return '첫 가동 안내';
  }
  function hud(force=false){
    updateProductionNotice(force);
    const s=game.state,p=game.planet(),space=s.mode==='space',nearest=game.nearest(),flight=game.flight;
    const probeLabel=nearest?.kind==='probe'?probeActionLabel(s):null;
    const relicAction=nearest?.kind==='relic'?game.relicAction(nearest.entity.id):null;
    const orbitTarget=space&&!s.training&&!game.travel?salvageTarget(nearest):null;
    const docking=PLANETS.includes(orbitTarget),survey=game.surveyStatus();
    $('survey-open').hidden=!survey||space||!!flight||game.probeCinematic;
    if(survey&&!space)setText('survey-open','광맥 조사 · '+surveyTitle(survey)+' →');
    const nearSite=nearest?.kind==='ore'||nearest?.kind==='wreck'?nearest.entity:null;
    const growth=game.levelInfo(),nextShip=SHIP_TIERS[s.progression.shipTier+1];
    setText('player-level','Lv.'+growth.level);setText('player-xp',s.training?'훈련 중':growth.needed?growth.current+' / '+growth.needed+' XP':'MAX LEVEL');
    $('player-xp-fill').style.width=growth.percent+'%';$('player-xp-meter').setAttribute('aria-valuenow',String(Math.floor(growth.percent)));
    setText('next-unlock',s.training?'훈련 수료 후 성장 시작':nextShip?'다음 강화 · Lv.'+nextShip.level+' / '+nextShip.name:'최고 단계 우주선 · 모든 항로 해금');
    setText('pocket-level','Lv.'+game.levelInfo().level);
    $('game-area').classList.toggle('in-orbit',space);
    for(const id of ['inventory-button','upgrade-button','pocket-menu','pocket-map','pocket-bag','probe-mission-open'])$(id).disabled=startOpen||!!flight||!!game.travel||game.probeCinematic;
    $('tool-rack').hidden=space||!!flight;
    $('build-button').hidden=$('ship-button').hidden=space;
    $('jump-button').hidden=space||!!flight;
    $('jump-button').disabled=game.probeCinematic||!!s.air?.dive;
    setText('jump-label',s.air?(s.air.dive?'하강 중':'급강하'):'점프');
    setText('jump-icon',s.air?'⇣':'↟');
    $('ascend-button').hidden=$('descend-button').hidden=$('flight-height').hidden=!space;
    $('ascend-button').disabled=$('descend-button').disabled=!!game.travel;
    if(space)setText('flight-height','궤도 높이  '+(Math.round(s.ship.z)>0?'+':'')+Math.round(s.ship.z)+' m');
    $('starter-tools').hidden=s.tools.length===Object.keys(TOOLS).length;
    document.querySelectorAll('[data-tool]').forEach(button=>{
      const id=button.dataset.tool,tier=s.toolTiers[id],owned=s.tools.includes(id),selected=s.equippedTool===id;
      button.disabled=!owned||!!flight;button.setAttribute('aria-pressed',String(selected));button.dataset.grade=tier;
      button.querySelector('strong').textContent=TOOLS[id].name+(tier===2?' Ⅲ':tier===1?' Ⅱ':'');
      button.setAttribute('aria-label',toolStats(id,tier).name+' · '+(owned?selected?'장착 중':'장착하기':'미보유')+' · '+RESOURCE_NAMES[TOOLS[id].resource]+' 전용');button.querySelector('small').textContent=owned?(selected?'장착 중 · ':'')+RESOURCE_NAMES[TOOLS[id].resource]:'미보유';});
    $('game-area').classList.toggle('in-flight',!!flight);$('flight-status').hidden=!flight||startOpen;
    for(const id of ['interact-button','scan-button','build-button','ship-button','map-tab','radar-button'])$(id).disabled=!!flight||game.probeCinematic;
    if(flight){const t=flight.age/flight.duration,launch=flight.kind==='launch';setText('flight-phase',launch?'TAKEOFF / 이륙 중':'LANDING / 착륙 중');setText('flight-title',Motion.flightPose(flight.kind,flight.motion||Motion.DEFAULTS[flight.kind],t).phase);$('flight-progress').style.width=Math.min(100,t*100)+'%';}
    for(const r of ['iron','crystal','biomass'])setText(r+'-count',s.inventory[r]);
    const solar=game.solarSource(),rate=!game.paused&&s.fuel<100?solarRate(solar):0;
    setText('fuel-name',rate?'충전 +'+rate+'%/초':'우주선 연료');
    const indicator=$('fuel-indicator'),short=rate?'+'+rate+'/초':'연료';
    if(indicator.dataset.label!==short)indicator.dataset.label=short;
    setText('oxygen-text',Math.ceil(s.oxygen)+'%');$('oxygen-bar').style.width=s.oxygen+'%';$('oxygen-bar').style.background=s.oxygen<25?'#ffb196':'';setText('fuel-text',Math.floor(s.fuel)+'%');$('fuel-bar').style.width=s.fuel+'%';setText('journal-count',s.discovered.length);
    const loc=space?'space':p.id;if(locationSignature!==loc||force){locationSignature=loc;setText('location-code',space?'SIGMA SYSTEM / 3D FLIGHT':'시그마 성계 / '+String(PLANETS.indexOf(p)+1).padStart(2,'0'));$('location-name').innerHTML=(space?'시그마 성계':p.name)+'<span class="planet-tag">'+(space?'비행 중':'탐험 중')+'</span>';$('location-description').textContent=space?'새로운 행성으로 향하는 중':environmentText(p);$('location-description').title=space?'':p.kind+' · 탐험 지역 기온 / 표면 중력 (1 g = 지구 중력)';setText('ship-label',space?'착륙':'우주선');$('scan-button').title=space&&!s.training?'행성과 조난 신호 스캔':space?'주변 행성 스캔':'주변 자원과 생명체 스캔';}
    if(s.training){setText('location-code','TRAINING SIMULATION / 전용 공간');$('location-name').innerHTML=(space?'비행 시뮬레이터':s.planet==='verdant'?'시그마 훈련 기지':'모의 착륙 구역')+'<span class="planet-tag">훈련 중</span>';$('location-description').textContent=space?'모의 항로 · 다른 행성에 착륙해 보세요':s.planet==='verdant'?'실내 22°C · 인공 중력 1.00 g · 이동 1.00배':environmentText(p);$('location-description').title=space?'비행 시뮬레이터':s.planet==='verdant'?'시그마 훈련 기지의 실내 환경 · 1 g = 지구 중력':'모의 착륙 구역 · '+p.kind+' · 1 g = 지구 중력';}
    updateTutorial();$('space-action').hidden=!space||!$('tutorial-card').hidden;$('mission-card').hidden=space||session.active||!$('tutorial-card').hidden;
    if(space){
      const target=nearest?.kind==='planet'?nearest.entity:null;
      const route=game.gardenRoute();
      $('garden-orbit').hidden=!route?.planet;
      $('garden-orbit').disabled=!!game.travel;
      $('space-target-name').hidden=!!route?.planet;
      if(route?.planet)setText('garden-orbit',planetName(route.planet)+(route.species?' 희귀 친구':' 기지')+' · '+route.count+'/'+route.required+' →');
      const d=s.salvage;
      const canDock=target&&d.nebula>0&&game.planetAccess(target.id).ok;
      const surveyLanding=survey&&docking&&target===orbitTarget;
      $('salvage-button').hidden=s.training||!!game.travel||!!(canDock&&docking)||!!surveyLanding;
      if(!s.training&&!game.travel)setText('salvage-button',salvageLabel(nearest,orbitTarget));
      setText('space-target-name',nearSite?nearSite.name:target?target.name+' 궤도':game.moveTarget?.planet?planetName(game.moveTarget.planet)+' 자동 접근 중':'3D 자유 비행');
      const cooldown=d.hp===0?Math.max(0,Math.ceil(d.minedAt+ORE_RETURN-s.time)):0;
      setText('space-target-help',survey&&docking?(survey.phase==='analysis'?'착륙 후 집이나 우주선에서 표본 분석':survey.planet.name+' · '+TOOLS[survey.tool].name+'로 '+RESOURCE_NAMES[survey.resource]+' 채집'):
        nearSite===ORE?(!s.tools.includes('pickaxe')?'착륙 후 우주선에서 도구를 받으세요.':'E 또는 채굴 버튼 길게 누르기'):
        canDock?'착륙 후 우주선 강화(U)에서 보호막 장착':target?environmentText(target)+' · 지표 환경':
        docking?'성운석 '+d.nebula+'개 · 착륙 후 우주선 강화(U)':cooldown?(rareVein(s)?'성운석':'소행성')+' 광맥 재생까지 '+cooldown+'초':nearSite?'승선해 기록을 확인하세요.':'드래그로 시점 회전 · 행성을 누르면 자동 접근');
      $('land-button').hidden=!target&&!s.training;
      $('land-button').disabled=!target||!!game.travel||(target&&!game.planetAccess(target.id).ok);
      setText('land-button',target?(game.planetAccess(target.id).ok?target.name+'에 착륙':game.planetAccess(target.id).reason):'행성 가까이에서 착륙');
      setText('refuel-button',game.solarCharge>0?'태양광 비상 충전 · '+Math.ceil(game.solarCharge)+'초':s.inventory.biomass>=3?'연료 합성 · 식물 3개':'비상 태양광 충전 +'+game.emergencyFuel()+' · 6초');
    }
    let hint='자원 가까이에서 E를 누르세요',key='E';
    if(game.selectedBuild)hint='미리 본 위치에 건설 · 빈 땅 터치로 바로 배치';
    else if(nearSite===ORE)hint=!s.tools.includes('pickaxe')?'착륙 후 도구 받기':s.equippedTool==='pickaxe'?'길게 눌러 소행성 채굴':'곡괭이 장착';
    else if(nearSite===WRECK)hint='새벽호 승선';
    else if(space&&!s.training&&!nearest&&!game.travel)hint=game.moveTarget?.site||game.moveTarget?.dock?'자동 접근 취소':docking?(survey?'조사 행성에 접근':'정비할 행성에 접근'):s.salvage.scanned?'신호에 자동 접근':'조난 신호 스캔';
    else if(space){hint=game.travel?'워프 항로를 따라 이동하고 있어요':nearest?nearest.entity.name+'에 착륙':'성계 지도 · 드래그로 시점 회전';key=nearest?'E':'M';}
    else if(relicAction){
      hint=relicAction==='signal'?'별빛 신호 · 유적을 눌러 해독하기':relicAction==='read'?'조사 완료 · 별빛 기록 다시 읽기':nearest.entity.name+' · 별빛 기록 조사';
    }
    else if(nearest){if(nearest.kind==='node'){const id=RESOURCE_TOOLS[nearest.entity.type],tool=TOOLS[id];hint=RESOURCE_NAMES[nearest.entity.type]+' · '+(!s.tools.includes(id)?tool.name+' 필요 · 도구 받기':s.equippedTool!==id?tool.key+'번 '+tool.name+' 장착 필요':tool.name+'로 채굴 · E 길게 누르기');}else if(nearest.kind==='creature')hint=SPECIES[nearest.entity.species].name+'에게 인사하기';else if(nearest.kind==='ship')hint='우주선 탑승 · 이륙';else if(nearest.kind==='npc')hint='루미 · 대화하기';else if(probeLabel)hint='루미의 탐사기 · '+probeLabel;else hint=BUILDINGS[nearest.entity.type].name+' · 사용하기';}
    if(s.air){key='Space';hint=s.air.dive?'착지 준비':'한 번 더 눌러 급강하';}
    $('interaction-hint').querySelector('kbd').textContent=key;$('interaction-hint').querySelector('span').textContent=hint;
    const gathering=nearest?.kind==='node'&&s.equippedTool===RESOURCE_TOOLS[nearest.entity.type];
    const relicLabel=relicAction==='signal'?'신호 해독':relicAction==='read'?'기록 읽기':'조사하기';
    setText('interact-label',game.selectedBuild?'건설 확정':probeLabel||(gathering?RESOURCE_NAMES[nearest.entity.type]+' 채집':nearest?.kind==='building'&&nearest.entity.type==='workbench'?'제작대 열기':nearSite===ORE?(s.equippedTool==='pickaxe'?'채굴':'곡괭이'):nearSite===WRECK?'승선':space&&!s.training&&!nearest?'신호':space?'착륙':nearest?.kind==='npc'?'루미와 대화':nearest?.kind==='creature'?'인사하기':nearest?.kind==='ship'?'탑승하기':relicAction?relicLabel:nearest?.kind==='building'?'사용하기':'채굴 / 교류'));
    setText('north-label','N '+'↑↖←↙↓↘→↗'[(Math.round(renderer.yaw*4/Math.PI)+8)%8]);
    setText('field-status',s.training?'TRAINING / 안전한 실습 공간':'유적 '+s.relics.length+' / 15'+(s.companion?' · 동행 중':'')+' · '+Math.round(1000/renderer.frameMs)+' FPS');const actor=space?s.ship:s.player;setText('coordinate-label','X '+String(Math.round(actor.x)).padStart(4,'0')+' / Y '+String(Math.round(actor.y)).padStart(4,'0'));setText('day-label','탐험 '+(Math.floor(s.time/600)+1)+'일째');
    const nearHome=!space&&(game.rangeTo({x:0,y:0})<180||game.world().buildings.some(b=>b.type==='habitat'&&game.rangeTo(b)<150));
    setText('status-label',game.paused?'탐험 일시 정지':s.training?'훈련 기지 · 산소 안전 공급':nearHome?'안전 구역 · 산소 충전 중':s.oxygen<25?'산소 부족 · 집이나 우주선으로 돌아가세요':space?game.boosting&&s.salvage.shield?'성운 보호막 작동 · 가속 연료 '+SHIELD.savings[s.salvage.shield]+'% 절약':'항법 장치 정상':'3D 탐사 · 드래그로 시점 회전');
    if(s.oxygen<25&&!lowOxygenWarned){toast('산소가 얼마 남지 않았어요. 집이나 우주선 근처에서 충전하세요.',true);lowOxygenWarned=true;}if(s.oxygen>50)lowOxygenWarned=false;
    updateProbeHud();
    if(nearest&&!space&&!game.selectedBuild&&!['ship','npc'].includes(nearest.kind)){
      const e=nearest.entity,pt=renderer.labelPoint(e);
      $('world-label').hidden=pt.x<40||pt.x>renderer.width-40||pt.y<100||pt.y>renderer.height-100;$('world-label').style.left=pt.x+'px';$('world-label').style.top=(pt.y-12)+'px';setText('world-label',nearest.kind==='node'?RESOURCE_NAMES[e.type]:nearest.kind==='creature'?SPECIES[e.species].name:(['relic','npc','probe'].includes(nearest.kind))?e.name:e.production?productionLabel(productionStatus(e,s.time)):BUILDINGS[e.type].name);
    }else $('world-label').hidden=true;
  }
  function interact(){
    if(game.state.mode==='space'&&!game.state.training&&!game.nearest())return useSalvage();
    sound('click');const wasBuilding=!!game.selectedBuild;
    const result=game.interact();
    if(wasBuilding&&result.ok)toggleBuild(false);
    processEvents();
  }
  $('inventory-button').onclick=showInventory;$('upgrade-button').onclick=()=>showShipUpgrade();
  $('explore-tab').onclick=()=>{if(modal.open)closeModal();};$('map-tab').onclick=showMap;$('radar-button').onclick=showMap;$('journal-tab').onclick=showJournal;$('help-button').onclick=showHelp;$('motion-button').onclick=showMotionEditor;$('settings-button').onclick=showSettings;
  $('view-button').onclick=toggleCamera;$('immersion-button').onclick=showImmersion;
  $('fullscreen-button').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.querySelector('.app-shell').requestFullscreen)await document.querySelector('.app-shell').requestFullscreen();else toast('이 브라우저에서는 전체 화면 버튼을 사용할 수 없어요.');}catch(e){toast('전체 화면을 열지 못했어요. 브라우저 설정을 확인해주세요.');}};
  $('pause-button').onclick=()=>{showModal('잠시, 별을 바라보세요','EXPEDITION PAUSED','<div class="pause-content"><p>탐험을 잠시 멈췄어요.<br>준비가 되면 언제든 다시 떠나세요.</p><button id="resume-button" class="primary-button">이어서 탐험하기</button></div>');$('resume-button').onclick=closeModal;save();};
  $('sound-button').onclick=()=>{soundEnabled=!soundEnabled;try{localStorage.setItem(SOUND_KEY,soundEnabled?'on':'off');}catch(e){}updateSoundButton();sound('click');updateEngineAudio();};
  // Holding the large ore button works like holding E. Consume the trailing click even
  // if the last hit changes this button into the next destination under the finger.
  const salvageButton=$('salvage-button');
  let miningPointer=null;
  salvageButton.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    miningPointer=null;
    if(game.paused||game.state.training||game.state.equippedTool!=='pickaxe'||
        game.nearest()?.entity!==ORE||salvageTarget(game.nearest())!==ORE||game.moveTarget?.site)return;
    e.preventDefault();miningPointer=e.pointerId;
    salvageButton.setPointerCapture?.(e.pointerId);
    keys.interact=true;interact();
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])salvageButton.addEventListener(ev,e=>{
    if(e.pointerId===miningPointer)keys.interact=false;
  });
  salvageButton.onclick=e=>{
    if(miningPointer!==null&&e.detail!==0&&(e.pointerId===undefined||e.pointerId===miningPointer)){
      miningPointer=null;return;
    }
    useSalvage();
  };
  $('scan-button').onclick=()=>{game.scan();processEvents();};$('build-button').onclick=()=>toggleBuild();$('build-close').onclick=()=>toggleBuild(false);$('place-building').onclick=placeBuilding;
  document.querySelectorAll('[data-tool]').forEach(button=>button.onclick=()=>{game.equipTool(button.dataset.tool);processEvents();hud(true);$('world').focus({preventScroll:true});});
  $('starter-tools').onclick=()=>{game.collectStarterTools();processEvents();hud(true);};
  $('ship-button').onclick=()=>{game.launch();processEvents();};$('land-button').onclick=()=>{game.land();processEvents();};$('refuel-button').onclick=()=>{game.refuel();processEvents();};
  let touchInteracted=false;
  $('interact-button').addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();touchInteracted=true;keys.interact=true;interact();$('interact-button').setPointerCapture?.(e.pointerId);});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('interact-button').addEventListener(ev,()=>{keys.interact=false;});
  $('interact-button').onclick=()=>{if(touchInteracted){touchInteracted=false;return;}interact();};
  $('mission-toggle').onclick=()=>{missionOpen=!missionOpen;$('mission-body').hidden=!missionOpen;$('mission-card').classList.toggle('collapsed',!missionOpen);setText('mission-toggle',missionOpen?'−':'+');$('mission-toggle').setAttribute('aria-label',missionOpen?'탐험 목표 접기':'탐험 목표 펼치기');};
  function jump(){
    if(game.jump()){processEvents();hud(true);}
  }
  $('jump-button').onclick=jump;
  for(const axis of ['ascend','descend']){
    const button=$(axis+'-button');
    let owner=null;
    button.addEventListener('pointerdown',e=>{
      if(e.button!==0||game.paused||game.travel||game.state.mode!=='space')return;
      e.preventDefault();owner=e.pointerId;keys[axis]=true;button.setPointerCapture?.(owner);
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      button.addEventListener(event,e=>{if(e.pointerId===owner){owner=null;delete keys[axis];}});
    }
    button.addEventListener('contextmenu',e=>e.preventDefault());
  }
  const moveMap={Space:'ascend',KeyC:'descend',KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ShiftLeft:'run',ShiftRight:'run',KeyE:'interact'};
  window.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
    if(signalPad&&modal.open&&/^(Digit|Numpad)[1-4]$/.test(e.code)){
      e.preventDefault();if(!e.repeat)signalPad.press(Number(e.code.slice(-1)));return;
    }
    if((e.code==='KeyI'||e.code==='KeyU')&&!e.repeat&&!startOpen&&!game.probeCinematic&&!game.flight&&!game.travel){e.preventDefault();const panel=e.code==='KeyI'?'inventory':'upgrade';if(modal.open&&modal.dataset.panel===panel)closeModal();else if(!modal.open||['inventory','upgrade','workbench'].includes(modal.dataset.panel)){if(panel==='inventory')showInventory();else showShipUpgrade();}return;}
    if(modal.open||game.probeCinematic||startOpen)return;
    ensureAudio();
    if(e.code==='Space'&&game.state.mode==='surface'){
      e.preventDefault();if(!e.repeat)jump();return;
    }
    if(moveMap[e.code]&&(game.state.mode==='space'||!['Space','KeyC'].includes(e.code))){e.preventDefault();keys[moveMap[e.code]]=true;}
    if(e.repeat)return;
    if(game.flight&&e.code!=='Escape')return;
    if(['Digit1','Digit2','Digit3','Numpad1','Numpad2','Numpad3'].includes(e.code)){e.preventDefault();game.equipTool(['pickaxe','axe','sword'][Number(e.code.slice(-1))-1]);processEvents();hud(true);}
    else if(e.code==='KeyE'){e.preventDefault();interact();}
    else if(e.code==='KeyQ'){e.preventDefault();game.scan();processEvents();}
    else if(e.code==='KeyV'){e.preventDefault();toggleCamera();}
    else if(e.code==='KeyP'){e.preventDefault();showMotionEditor();}
    else if(e.code==='KeyX'){e.preventDefault();showImmersion();}
    else if(e.code==='KeyB'){e.preventDefault();toggleBuild();}
    else if(e.code==='KeyF'){e.preventDefault();game.launch();processEvents();}
    else if(e.code==='KeyM'){e.preventDefault();showMap();}
    else if(e.code==='KeyJ'){e.preventDefault();showJournal();}
    else if(e.code==='KeyR'){e.preventDefault();game.refuel();processEvents();}
    else if(e.code==='Escape'){e.preventDefault();if(buildOpen)toggleBuild(false);else $('pause-button').click();}
  });
  window.addEventListener('keyup',e=>{if(moveMap[e.code])delete keys[moveMap[e.code]];});
  window.addEventListener('blur',()=>{clearInput();game.paused=true;renderer.stopHaptics();updateEngineAudio();save();});window.addEventListener('focus',()=>{lastFrame=performance.now();game.paused=startOpen||modal.open||document.hidden;});
  document.addEventListener('visibilitychange',()=>{lastFrame=performance.now();clearInput();game.paused=startOpen||document.hidden||modal.open;if(document.hidden){renderer.stopHaptics();updateEngineAudio();save();}});window.addEventListener('pagehide',()=>{renderer.stopHaptics();save();});
  let viewDrag=null;
  function clickWorld(event,pressed){
    if(game.paused||game.travel||game.flight||game.probeCinematic)return;
    $('world').focus({preventScroll:true});
    if(game.selectedBuild){
      // Confirm the world point previewed under the finger, even if the camera moved.
      if(game.buildAim)placeBuilding();
      return;
    }
    const r=$('world').getBoundingClientRect(),p=renderer.unproject(event.clientX-r.left,event.clientY-r.top);
    if(game.state.mode==='space'){
      const site=renderer.siteAt(event.clientX-r.left,event.clientY-r.top);
      if(site){useSalvage(site);return;}
      const target=renderer.planetAt(event.clientX-r.left,event.clientY-r.top);
      if(target){
        const result=game.flyToPlanet(target.id);
        toast(result.ok?target.name+' 자동 접근 · 직접 조종하면 해제돼요.':result.reason,!result.ok);
        return;
      }
      if(!p){toast('시점을 아래로 돌리거나 행성을 선택하세요.');return;}
    }

    if(game.state.mode==='surface'){
      const hit=renderer.pickSurface(event.clientX-r.left,event.clientY-r.top,pressed);
      const target=hit?.entity;
      if(target&&game.rangeTo(target)<145){game.pendingInteraction=null;game.moveTarget=null;game.interact(target.id,hit?.recipe);processEvents();return;}
      if(target){if(!game.approach(target.id,hit?.recipe))return;toast('대상에게 다가가 상호작용합니다.');return;}
    }
    if(!p)return;
    if(game.state.mode==='surface'){game.walkTo(p);return;}
    game.pendingInteraction=null;const limit=2250;game.moveTarget={x:clamp(p.x,-limit,limit),y:clamp(p.y,-limit,limit)};
  }
  function aimBuilding(e){
    const r=$('world').getBoundingClientRect();
    game.buildAim=renderer.unproject(e.clientX-r.left,e.clientY-r.top);
  }
  $('world').addEventListener('pointerdown',e=>{
    if(e.button!==0||game.paused||game.flight||game.probeCinematic)return;
    ensureAudio();
    viewDrag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,dragged:false,time:e.timeStamp};
    if(game.selectedBuild)aimBuilding(e);
    else if(game.state.mode==='surface'){
      const r=$('world').getBoundingClientRect();
      viewDrag.pressed=renderer.surfaceAt(e.clientX-r.left,e.clientY-r.top);
    }
    $('world').setPointerCapture?.(e.pointerId);
  });
  $('world').addEventListener('pointermove',e=>{
    if(viewDrag&&viewDrag.id===e.pointerId){const dx=e.clientX-viewDrag.x,dy=e.clientY-viewDrag.y;if(Math.hypot(e.clientX-viewDrag.startX,e.clientY-viewDrag.startY)>6)viewDrag.dragged=true;if(viewDrag.dragged){renderer.orbit(dx,dy);game.buildAim=null;}viewDrag.x=e.clientX;viewDrag.y=e.clientY;}
    if(game.selectedBuild&&(!viewDrag||viewDrag.id===e.pointerId&&!viewDrag.dragged))aimBuilding(e);
  });
  $('world').addEventListener('pointerup',e=>{
    if(viewDrag?.id!==e.pointerId)return;
    const {dragged,pressed,time}=viewDrag;
    viewDrag=null;
    if(!dragged)clickWorld(e,e.timeStamp-time<=350?pressed:null);
  });
  $('world').addEventListener('pointercancel',()=>{viewDrag=null;game.buildAim=null;});$('world').addEventListener('lostpointercapture',()=>{viewDrag=null;});
  $('world').addEventListener('pointerleave',e=>{
    if(!viewDrag&&!e.relatedTarget?.closest?.('#build-panel'))game.buildAim=null;
  });
  $('world').addEventListener('wheel',e=>{e.preventDefault();if(!game.paused)renderer.zoomBy(e.deltaY);},{passive:false});
  document.addEventListener('pointerdown',()=>ensureAudio(),{capture:true});
  // Measure the dock only when the controls or viewport resize, never on every frame.
  function measureControls(){
    const world=$('world').getBoundingClientRect(),dock=$('flight-height').parentElement.getBoundingClientRect();
    const center=world.left+world.width/2;
    renderer.flightInset=dock.left>center+world.height*.26?0:Math.max(0,world.bottom-dock.top+10);
    const rack=$('tool-rack').getBoundingClientRect();
    renderer.surfaceFloor=rack.height&&rack.left<center+185&&rack.right>center-185
      ?rack.top-world.top:world.height;
  }
  if(typeof ResizeObserver!=='undefined'){
    new ResizeObserver(()=>{renderer.resize();measureControls();}).observe($('game-area'));
    const controlsObserver=new ResizeObserver(measureControls);
    controlsObserver.observe($('flight-height').parentElement);
    controlsObserver.observe($('tool-rack'));
  }else window.addEventListener('resize',()=>{renderer.resize();measureControls();});
  let accumulator=0,previousDraw=0;
  function frame(now){
    const delta=Math.max(0,(now-lastFrame)/1000);lastFrame=now;
    if(document.hidden){accumulator=0;requestAnimationFrame(frame);return;}
    const elapsed=game.paused?Math.min(.1,delta):game.frameTime(delta);
    if(game.paused)accumulator=0;else accumulator+=elapsed;
    let steps=0;while(accumulator>=1/60&&steps++<6){game.tick(1/60,stick.read(renderer.input(keys)));tutorial.tick(game);processEvents();accumulator-=1/60;if(game.paused){accumulator=0;break;}}
    if(!game.paused||now-previousDraw>66){renderer.draw(elapsed);previousDraw=now;}
    if(motionEditor)motionEditor.draw(elapsed);
    updateEngineAudio();if(now-lastHud>110){hud();lastHud=now;}
    if(now-lastSave>8000){if(!game.paused)save();lastSave=now;}requestAnimationFrame(frame);
  }
  updateSoundButton();updateImmersionButton();hud(true);processEvents();
  if(session.active)toast('시그마 훈련 기지에 도착했어요. 루미와 함께 첫 탐험을 준비하세요.');else if(saved)toast('다시 오신 걸 환영해요. 지난 탐험에서 이어서 시작합니다.');else toast('베르단트에 착륙했어요! WASD 또는 빈 땅 클릭으로 이동하세요. E는 채굴이에요.');
  if(!storageAvailable)toast(session.active?'훈련을 자동 저장할 수 없어요. 수료 후 파일 모드를 선택할 수 있어요.':'자동 저장을 사용할 수 없어요. 저장 관리에서 파일을 내보내 주세요.',true);
  requestAnimationFrame(frame);
  // Optional browser-native agent tools share exactly the same game actions as the interface.
  const context=document.modelContext;
  if(context?.registerTool){
    const lifecycle=new AbortController();window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
    const register=tool=>{try{Promise.resolve(context.registerTool(tool,{signal:lifecycle.signal})).catch(()=>{});}catch(e){}};
    register({name:'read_exploration_state',title:'탐험 상태 읽기',description:'현재 행성, 위치, 자원, 목표와 가까운 생명체를 읽습니다.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:false},execute(){return game.nearbyState();}});
    register({name:'start_explorer_movement',title:'탐험가 이동 시작',description:'현재 지역 안의 좌표로 이동을 시작합니다. 도착 완료를 의미하지 않습니다.',inputSchema:{type:'object',properties:{x:{type:'number'},y:{type:'number'}},required:['x','y'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute(input){if(!input||typeof input.x!=='number'||typeof input.y!=='number'||!Number.isFinite(input.x)||!Number.isFinite(input.y))return{ok:false,reason:'유한한 x, y 좌표가 필요합니다.'};if(game.paused||game.travel||game.flight||game.probeCinematic)return{ok:false,reason:'일시 정지 또는 항해 중입니다.'};const limit=game.state.mode==='surface'?WORLD_LIMIT-40:2250;if(Math.abs(input.x)>limit||Math.abs(input.y)>limit)return{ok:false,reason:'이동 가능 범위 밖입니다.'};if(game.state.mode==='surface')game.walkTo(input);else game.moveTarget={x:input.x,y:input.y};hud();return{ok:true,status:'이동 시작',destination:{x:game.moveTarget.x,y:game.moveTarget.y}};}});
    register({name:'perform_exploration_action',title:'탐험 행동 실행',description:'주변 대상과 한 번 상호작용하거나 스캔, 이륙, 착륙, 연료 충전을 실행합니다. 자원·연료 등은 화면과 같은 규칙으로 바뀝니다.',inputSchema:{type:'object',properties:{action:{type:'string',enum:['interact','scan','launch','land','refuel']}},required:['action'],additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute(input){if(!input||!['interact','scan','launch','land','refuel'].includes(input.action))return{ok:false,reason:'지원하지 않는 행동입니다.'};const result=game[input.action]();processEvents();hud();return result;}});
  }
})();
