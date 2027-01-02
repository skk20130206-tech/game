(function(root){
  'use strict';
  const Motion=root.OrbitMotion||(typeof require==='function'?require('./motion.js'):null);
  const Physics=root.OrbitPhysics||require('./surface-physics.js');
  const VERSION=1, SURFACE_MAP_SCALE=1.5, WORLD_LIMIT=Math.round(1320*SURFACE_MAP_SCALE), TERRAIN_LIMIT=Math.round(1750*SURFACE_MAP_SCALE), TAU=Math.PI*2;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const SPACE_CEILING=650;
  const orbitDistance=(ship,p)=>Math.hypot(ship.x-p.x,ship.y-p.y,ship.z||0)-p.r;
  function rand(seed){let s=seed>>>0;return()=>{s+=0x6D2B79F5;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
  const PLANETS=[
    {id:'verdant',name:'베르단트',code:'VERDANT–01',kind:'온화한 숲 행성',temp:'21°C',gravity:1.0,seed:4201,x:-480,y:70,r:130,color:'#73bc91',light:'#b2ddb3',dark:'#245c57',ground:['#315f53','#356658','#3d7060','#497d63','#558668'],water:'#1e5055',flora:'#73b18c',accent:'#c3f379',species:['mossling','lumi','mistmoth','leafspine'],resource:'식물 · 베르단트 전용',description:'별빛을 머금은 숲, 느릿하게 걷는 작은 생명들과 안개 날개 요정이 머무는 곳. 당신의 첫 보금자리로 완벽한 행성입니다.',oxygen:.11},
    {id:'solara',name:'솔라라',code:'SOLARA–02',kind:'황금빛 사막 행성',temp:'38°C',gravity:.8,seed:7129,x:470,y:-480,r:107,color:'#dbab6d',light:'#ffe1a2',dark:'#966344',ground:['#92724f','#a58257','#af8f60','#b69767','#bfa16e'],water:'#526968',flora:'#af9270',accent:'#fbd681',species:['dunecrab','sunwhorl','sailray'],resource:'철광석 풍부',description:'오래된 바람이 모래 언덕을 가로지르는 곳. 모래게와 황금빛 소용돌이 정령이 유적 주위를 맴돕니다.',oxygen:.19},
    {id:'nix',name:'닉스',code:'NIX–03',kind:'푸른 빙하 행성',temp:'−42°C',gravity:.7,seed:9703,x:920,y:330,r:101,color:'#a2cfe2',light:'#e1f2ec',dark:'#497e98',ground:['#637f96','#7897aa','#8da9b9','#97b6c5','#a1bfcd'],water:'#315b7b',flora:'#becedb',accent:'#abedff',species:['snowpuff','aurorayne','floefin'],resource:'수정 풍부',description:'얼음 아래로 푸른 수정맥이 흐릅니다. 보송이와 오로라 뿔을 가진 신비한 존재가 차가운 밤을 밝힙니다.',oxygen:.2},
    {id:'ember',name:'엠버',code:'EMBER–04',kind:'붉은 화산 행성',temp:'67°C',gravity:1.3,seed:5183,x:250,y:1030,r:120,color:'#c47761',light:'#f7b290',dark:'#603f48',ground:['#53464c','#624b50','#73545a','#845c60','#926768'],water:'#ca674b',flora:'#b37b65',accent:'#ffa685',species:['emberling','cinderwisp','lavaback'],resource:'철광석 · 수정',description:'붉은 균열 사이로 생명이 움틉니다. 불꽃이와 잿빛 정령이 용암빛 숨결로 어둠을 밀어냅니다.',oxygen:.26},
    {id:'prisma',name:'프리즈마',code:'PRISMA–05',kind:'보랏빛 수정 행성',temp:'12°C',gravity:.6,seed:2207,x:-1010,y:880,r:106,color:'#aa97d5',light:'#e0c6f1',dark:'#594879',ground:['#514963','#5b526f','#695d7d','#73668a','#807196'],water:'#393f64',flora:'#a994c3',accent:'#e7b6fd',species:['prismite','veilfox','bellnova'],resource:'수정 풍부',description:'땅과 하늘이 함께 빛나는 수정의 정원. 수정 수호자와 환영 여우가 빛의 길을 만들며 노닙니다.',oxygen:.14}
  ];
  // Game movement rule: Verdant is 1x; lighter gravity increases ground speed.
  const surfaceSpeedMultiplier=p=>PLANETS[0].gravity/p.gravity;
  const SPECIES={
    mossling:{name:'모스링',kind:'숲의 작은 정원사',color:'#bbe490',dark:'#66936f',planet:'verdant',shape:'sprout',gift:{biomass:5},lore:'등에서 자라는 새싹으로 햇빛을 모아요. 낯선 탐험가에게도 나뭇잎을 나누어 줍니다.',line:'안녕, 별에서 온 친구!\n이 작은 새싹이 네 집에서도 자랐으면 좋겠어.'},
    lumi:{name:'루미',kind:'별빛을 모으는 친구',color:'#a3e4e9',dark:'#549daf',planet:'verdant',shape:'float',gift:{crystal:4},lore:'해가 지면 은은하게 빛나는 생명체. 반짝이는 것을 선물하는 건 루미의 인사예요.',line:'반짝이는 걸 좋아해? 나도!\n우리가 만난 기념으로 이 별 조각을 가져가.'},
    mistmoth:{name:'미스트모스',kind:'안개 날개의 숲 요정',color:'#d7f5e8',dark:'#7fa8a2',planet:'verdant',shape:'moth',gift:{biomass:4,crystal:3},lore:'이른 새벽의 안개 속에서만 또렷하게 보이는 나비형 생명체예요. 날개에 묻은 빛가루가 숲길을 조용히 밝혀 줍니다.',line:'쉿, 숲이 너를 기억하도록 빛가루를 남겨 둘게.\n길을 잃더라도 별빛이 다시 널 이끌 거야.'},
    dunecrab:{name:'듄크랩',kind:'사막의 길잡이',color:'#f0be80',dark:'#aa7455',planet:'solara',shape:'crab',gift:{iron:8},lore:'여섯 개의 발로 뜨거운 모래를 성큼성큼 걸어요. 모래 속 금속을 모으는 취미가 있어요.',line:'사각사각! 모래 아래에는 보물이 많지.\n이 단단한 돌로 멋진 집을 지어봐!'},
    sunwhorl:{name:'선월',kind:'사막의 황금 소용돌이 정령',color:'#ffd98a',dark:'#d39a57',planet:'solara',shape:'sunwhorl',gift:{iron:5,crystal:3},lore:'유적 위를 맴도는 모래 정령. 몸을 둘러싼 고리가 바람의 방향과 비밀스러운 유적의 길을 알려 줍니다.',line:'바람은 늘 같은 길을 그리는 법이야.\n이 반짝임을 따라가면 너도 길을 찾을 수 있어.'},
    snowpuff:{name:'보송이',kind:'빙하의 솜뭉치',color:'#e4f0fa',dark:'#93b6d0',planet:'nix',shape:'fluff',gift:{crystal:6},lore:'폭신한 털에 공기를 가둬 추위를 견뎌요. 친구를 발견하면 귀를 쫑긋 세운답니다.',line:'후우, 오늘도 조금 쌀쌀하네!\n따뜻한 집을 짓는다면 나도 놀러 가도 될까?'},
    aurorayne:{name:'오로레인',kind:'오로라 뿔의 설원 정령',color:'#d8f8ff',dark:'#79a8c8',planet:'nix',shape:'aurorayne',gift:{crystal:10},lore:'머리 위의 유리 같은 뿔이 오로라를 머금으면 눈밭에 잔잔한 색빛이 번져요. 고요한 밤일수록 더 가까이 다가옵니다.',line:'차가운 별빛은 아프지 않아. 아주 조용할 뿐이야.\n이 작은 얼음결정이 너의 주머니에서도 노래할 거야.'},
    emberling:{name:'불꽃이',kind:'화산의 온기',color:'#ffa479',dark:'#be6460',planet:'ember',shape:'flame',gift:{iron:10},lore:'등의 작은 불꽃은 기분에 따라 달라져요. 반가운 친구를 만나면 불꽃이 춤을 춥니다.',line:'우와, 손님이다! 뜨거우니까 조심해.\n이 철은 용암이 나한테 준 선물이야.'},
    cinderwisp:{name:'신더위습',kind:'재와 불씨의 유영자',color:'#ffc48c',dark:'#b86057',planet:'ember',shape:'cinderwisp',gift:{iron:4,crystal:5},lore:'몸체보다 후광과 불씨가 먼저 보이는 작은 정령. 화산 틈의 속삭임을 따라 유영하며 잿빛 밤을 물들입니다.',line:'너의 심장도 작은 별처럼 타오르고 있구나.\n받아, 이 불씨는 길이 어두울 때 가장 환하게 빛나.'},
    prismite:{name:'프리즘',kind:'수정 정원의 수호자',color:'#d4b6f5',dark:'#8a70ac',planet:'prisma',shape:'prism',gift:{crystal:10},lore:'수정과 함께 자라는 신비한 생명체. 빛을 굴절시켜 무지개로 마음을 전합니다.',line:'멀리서 온 너의 빛이 느껴져.\n네가 머무는 곳도 이 수정처럼 빛나기를.'},
    veilfox:{name:'베일폭스',kind:'환영 꼬리의 수정 여우',color:'#efe2ff',dark:'#9077c2',planet:'prisma',shape:'veilfox',gift:{crystal:10},lore:'반투명한 꼬리가 여러 갈래로 번지며 공중에 빛의 흔적을 남겨요. 모습을 드러냈다가도 금세 유리 안개처럼 사라집니다.',line:'내 꼬리에 남은 잔광을 따라와 봐.\n너의 집에도 꿈처럼 빛나는 길이 이어질 거야.'},
    leafspine:{name:'이슬밤',kind:'잎사귀 고슴도치',planet:'verdant',home:[166,783],color:'#b3ed85',dark:'#346956',gift:{iron:4,crystal:3},
      hint:'착륙장 남쪽 풀숲에서 이슬이 구르는 소리가 들려요.',lore:'밤새 잎가시에 모은 이슬을 어린 새싹에 나눠 줍니다. 반가우면 등에 달린 봉오리가 활짝 피어요.',line:'앗, 내 이슬 방울! 한 방울만 남겨 줘.\n이 작은 씨앗이 내일 눈을 뜰 거야.'},
    sailray:{name:'사르랑',kind:'모래돛 가오리',planet:'solara',home:[-62,-882],color:'#ffcb74',dark:'#93465a',gift:{iron:9,crystal:2},
      hint:'착륙장 북쪽 모래언덕 위로 긴 꼬리 그림자가 지나가요.',lore:'햇빛을 머금은 날개를 부채처럼 날갯짓해 모래 위를 날아요. 꼬리 끝의 고리는 모래 폭풍이 오기 전에 울립니다.',line:'바람이 부는 쪽으로 돛을 기울여 봐.\n모래가 파도처럼 출렁일 때가 가장 재밌어!'},
    floefin:{name:'빙글핀',kind:'빙하 잠수새',planet:'nix',home:[884,394],color:'#74dbf8',dark:'#284f82',gift:{crystal:8,iron:3},
      hint:'착륙장 동남쪽 빙판 위에 작은 물갈퀴 자국이 이어져요.',lore:'빙하 틈새로 잠수해 푸른 수정을 모아요. 배를 대고 미끄러지다가 빙글 도는 게 특기예요.',line:'한 바퀴, 두 바퀴… 앗, 손님이네!\n여기서 가장 맑은 얼음을 보여 줄게.'},
    lavaback:{name:'화르북',kind:'화산등 거북',planet:'ember',home:[-806,-676],color:'#ff9960',dark:'#542e47',gift:{iron:12,crystal:4},
      hint:'착륙장 서북쪽에 천천히 움직이는 작은 화산이 있어요.',lore:'등에 난 작은 분화구로 남는 열을 뿜습니다. 멈춰 서면 검은 바위와 구분하기 어려워요.',line:'등에 올라타고 싶다고? 조금만 기다려 줘.\n아직은 발바닥이 뜨거울 거야.'},
    bellnova:{name:'종별이',kind:'유리종 해파리',planet:'prisma',home:[-870,730],color:'#e7baff',dark:'#7946a0',gift:{crystal:12,iron:4},
      hint:'착륙장 서남쪽 수정 숲에서 맑은 종소리가 울려요.',lore:'여섯 가닥의 빛을 늘어뜨리고 공중을 헤엄쳐요. 수정과 같은 음으로 노래하면 작은 무지개가 번집니다.',line:'딩, 동, 댕! 넌 어떤 음이 좋아?\n네 우주선 소리도 내 노래에 넣어 볼게.'}
  };
  const BUILDINGS={
    habitat:{name:'탐험가의 집',icon:'⌂',cost:{iron:12,biomass:8},description:'머무르면 산소를 충전해요.',radius:67},
    solar:{name:'태양광 충전기',icon:'▦',cost:{iron:8,crystal:6},description:'근처에서 우주선 연료를 충전해요.',radius:52},
    beacon:{name:'탐사 비콘',icon:'⌁',cost:{iron:6,crystal:4},description:'주변을 스캔하고 이 행성의 유적을 차례로 안내해요.',radius:32},
    workbench:{name:'제작대',icon:'⚒',cost:{iron:16,crystal:4,biomass:8},description:'Lv.2 합금 도구와 Lv.5 공명 도구를 만들어요.',radius:56}
  };
  const RESOURCE_NAMES={iron:'철광석',crystal:'수정',biomass:'식물'};
  const solarRate=b=>b?.type==='solar'?(b.level===2?7:3):0;
  const TOOLS={pickaxe:{name:'곡괭이',resource:'iron',key:'1'},axe:{name:'도끼',resource:'biomass',key:'2'},sword:{name:'칼',resource:'crystal',key:'3'}};
  const RESOURCE_TOOLS={iron:'pickaxe',biomass:'axe',crystal:'sword'},FLIGHT_DURATION=2.8;
  const RESOURCE_STATS={iron:{hp:4,yield:6},biomass:{hp:2,yield:5},crystal:{hp:3,yield:4}};
  const ORE={id:'ore',name:'자철 소행성',x:-826,y:-241,z:-104};
  const WRECK={id:'wreck',name:'새벽호',x:-1160,y:-522,z:128};
  const SITE_REACH=200,ORE_RETURN=150,ORE_HP=RESOURCE_STATS.iron.hp,WRECK_ROOMS=['engine','radio','bridge'];
  const SHIELD={iron:6,savings:[0,25,50]};
  const maxShield=SHIELD.savings.length-1;
  const rareVein=s=>!s.training&&s.salvage.rooms.includes('bridge')&&s.salvage.nebula+s.salvage.shield<maxShield;
  const siteDistance=(ship,site)=>Math.hypot(ship.x-site.x,ship.y-site.y,(ship.z||0)-site.z);
  function flightRoute(ship,approach){
    const dx=approach.x-ship.x,dy=approach.y-ship.y,dz=approach.z-ship.z;
    const blocked=PLANETS.some(p=>{
      if(p.id===approach.planet)return false;
      const t=clamp(((p.x-ship.x)*dx+(p.y-ship.y)*dy-ship.z*dz)/(dx*dx+dy*dy+dz*dz||1),0,1);
      return Math.hypot(ship.x+dx*t-p.x,ship.y+dy*t-p.y,ship.z+dz*t)<p.r+36;
    });
    if(blocked){
      // Use the same side of the orbital plane as the pilot to clear the departure planet.
      const z=ship.z<0?-280:280;
      approach.via=[{x:approach.x,y:approach.y,z},{x:ship.x,y:ship.y,z}];
    }
    return approach;
  }
  function salvageState(saved,time){
    const state={scanned:saved?.scanned===true,hp:ORE_HP,minedAt:null,rooms:[],nebula:0,shield:0};
    if(!state.scanned)return state;
    if(Number.isFinite(saved.minedAt)&&saved.minedAt>=0&&saved.minedAt<=time){
      state.minedAt=saved.minedAt;
      if(Array.isArray(saved.rooms)){
        state.rooms=WRECK_ROOMS.slice(0,2).filter(id=>saved.rooms.includes(id));
        if(state.rooms.length===2&&saved.rooms.includes('bridge'))state.rooms.push('bridge');
      }
    }
    const recovered=state.rooms.includes('bridge');
    if(recovered){
      if(Number.isInteger(saved.shield)&&saved.shield>0&&saved.shield<=maxShield)state.shield=saved.shield;
      if(Number.isInteger(saved.nebula)&&saved.nebula>0&&saved.nebula<=maxShield-state.shield)state.nebula=saved.nebula;
    }
    // The bridge exposes the first seam even on a v44 save during cooldown.
    // Installing a shield transfers a stone into a rank, so the sum never decreases.
    const firstSeam=recovered&&!state.nebula&&!state.shield;
    if(!firstSeam&&state.minedAt!==null&&time-state.minedAt<ORE_RETURN)state.hp=0;
    else if(Number.isInteger(saved.hp)&&saved.hp>0&&saved.hp<=ORE_HP)state.hp=saved.hp;
    return state;
  }
  const PRODUCTION_SECONDS=60,HELPER_BONUS=2;
  function localResource(planet,resource){
    return resource==='iron'||resource==='crystal'||(resource==='biomass'&&planet.id==='verdant');
  }
  function localHelper(s,planet,species){
    return planet.species.includes(species)&&s.met.includes(species)&&s.friendship[species]>=2?species:null;
  }
  function productionAmount(resource,helper){
    return RESOURCE_STATS[resource].yield+(helper?HELPER_BONUS:0);
  }
  // One batch per house. The expedition clock also runs in orbit and on other planets.
  function productionStatus(house,time){
    if(!house.production)return null;
    const {resource,helper,startedAt}=house.production;
    const left=Math.max(0,PRODUCTION_SECONDS-(time-startedAt)-1e-7);
    return {resource,helper,amount:productionAmount(resource,helper),remaining:Math.ceil(left),ready:left===0,progress:1-left/PRODUCTION_SECONDS};
  }
  // A tool keeps its original slot, resource, shortcut and animation at every grade.
  const TOOL_TIERS=[
    {name:'기본',level:1,power:1,bonus:0,cost:{}},
    {name:'합금',level:2,power:2,bonus:0,cost:{iron:8,crystal:2,biomass:3}},
    {name:'공명',level:5,power:2,bonus:2,cost:{iron:18,crystal:8,biomass:6}}
  ];
  function toolStats(id,tier){
    const tool=TOOLS[id],grade=TOOL_TIERS[tier],node=RESOURCE_STATS[tool.resource];
    return {name:grade.name+' '+tool.name,hits:Math.ceil(node.hp/grade.power),amount:node.yield+grade.bonus};
  }
  const PROBE={id:'lumi-probe',x:320,y:-175,name:'루미의 탐사기',cost:{iron:18,biomass:10,crystal:4},failureDuration:7,repairDuration:4.5};
  const MAX_LEVEL=20;
  const XP_REWARDS={mine:12,discover:25,befriend:15,build:35,relic:60,planet:80,probe:120,signal:120,survey:30};
  const SHIP_TIERS=[
    {name:'MK I',title:'개척선',level:1,cost:{},speed:1,warpCost:18,planet:'solara'},
    {name:'MK II',title:'장거리 탐사선',level:3,cost:{iron:24,crystal:8,biomass:10},speed:1.15,warpCost:16,planet:'nix'},
    {name:'MK III',title:'극한 환경 탐사선',level:6,cost:{iron:48,crystal:16,biomass:16},speed:1.3,warpCost:14,planet:'ember'},
    {name:'MK IV',title:'심우주 탐사선',level:10,cost:{iron:84,crystal:32,biomass:24},speed:1.5,warpCost:12,planet:'prisma'}
  ];
  // An alternative MK II hull made at Solara. Survey progress uses the existing relic IDs.
  const SOLAR_GLASS={
    cost:{iron:24,crystal:16},
    records:{
      'solara-relic-0':'기록석 속 유리 조각에 오래된 탐사선의 윤곽이 비쳤다. 선체를 감싼 육각형 무늬 사이로 햇빛이 흘렀다.',
      'solara-relic-1':'모래에 닳은 표식 뒤에 작은 거울들이 숨어 있었다. 거울이 모은 햇빛으로 수정을 녹여 얇은 유리판을 만들던 곳이다.',
      'solara-relic-2':'수정에 손을 얹자 유리판이 비늘처럼 포개지는 모습이 떠올랐다. 틈새에 열을 가두는 구조라 식물 섬유 없이도 닉스의 추위를 견딜 수 있다.'
    }
  };
  // Independent of flight clearance. MK I/II/III enable ranks 1/2/3.
  const SHIP_PARTS={
    engine:{name:'추진 엔진',tint:'#7ce7ff',benefit:'비행 속도',step:'우주 비행과 가속 속도가 단계마다 10%씩 빨라져요.',
      costs:[{iron:9,crystal:2},{iron:18,crystal:6},{iron:32,crystal:12}]},
    recycler:{name:'연료 회수기',tint:'#ffd17d',benefit:'워프 연료',step:'워프 연료가 단계마다 1씩 줄고 일반 비행 연료 소모도 같은 비율로 줄어요.',
      costs:[{iron:7,crystal:1,biomass:4},{iron:14,crystal:4,biomass:8},{iron:26,crystal:9,biomass:14}]},
    scanner:{name:'스캐너',tint:'#cea5ff',benefit:'탐지 반경',step:'지표 스캔 반경이 200씩 넓어지고 재충전은 1초씩 짧아져요. 희귀종을 찾을 때 유용해요.',
      costs:[{iron:6,crystal:3},{iron:12,crystal:8},{iron:20,crystal:16}]},
    support:{name:'산소 순환기',tint:'#96f2ac',benefit:'산소 절약',step:'행성 탐험 중 산소 소모를 단계마다 10%씩 줄여요. 별비가 아껴 준 뒤 남은 소모량에 적용해요.',
      costs:[{iron:5,crystal:2,biomass:5},{iron:10,crystal:5,biomass:10},{iron:19,crystal:10,biomass:16}]}
  };
  const emptyParts=()=>({engine:0,recycler:0,scanner:0,support:0});
  const speedFor=(tier,rank)=>Math.round(SHIP_TIERS[tier].speed*(100+10*rank)*10)/1000;
  const warpFor=(tier,rank)=>SHIP_TIERS[tier].warpCost-rank;
  const oxygenFor=(signals,rank)=>100-(100-signals*15)*(10-rank)/10;
  function shipStats(tier,parts,signals){
    return {speed:speedFor(tier,parts.engine),warpCost:warpFor(tier,parts.recycler),
      radius:650+200*parts.scanner,recharge:5-parts.scanner,oxygenSaving:oxygenFor(signals,parts.support)};
  }
  const PLANET_TIERS={verdant:0,solara:0,nix:1,ember:2,prisma:3};
  // The second shield supplies the first sample, including for v45 pilots.
  // Store the destination so an upgrade mid-trip cannot change a contract.
  function surveyState(s,saved){
    if(s.training||s.salvage.shield!==maxShield)return null;
    const first={completed:0,phase:'surface',planet:'verdant'};
    if(!Number.isSafeInteger(saved?.completed)||saved.completed<0||saved.completed>1e9||
       !['orbit','surface','analysis'].includes(saved.phase))return first;
    const {completed,phase,planet}=saved;
    if(!PLANETS.some(p=>p.id===planet)||(!s.visited.includes(planet)&&PLANET_TIERS[planet]>s.progression.shipTier)||
       (!completed&&(phase==='orbit'||planet!==first.planet))||(phase==='analysis'&&!s.visited.includes(planet)))return first;
    return {completed,phase,planet};
  }
  const xpForLevel=level=>{const n=clamp(Math.floor(level),1,MAX_LEVEL)-1;return 100*n+25*n*(n-1);};
  function levelProgress(xp){
    xp=clamp(Number.isFinite(xp)?Math.floor(xp):0,0,xpForLevel(MAX_LEVEL));
    let level=1;while(level<MAX_LEVEL&&xp>=xpForLevel(level+1))level++;
    const current=xp-xpForLevel(level),needed=level===MAX_LEVEL?0:xpForLevel(level+1)-xpForLevel(level);
    return{level,xp,current,needed,remaining:needed-current,percent:needed?current/needed*100:100};
  }
  const SIGNALS=[
    {planet:'solara',id:'solara-relic-0',title:'모래 속 노랫소리',tones:[1,3,2],story:'모래를 걷어 내자 유리 조각 속에서 작은 불빛이 깨어났다. 누군가 길을 잃지 않도록 남겨 둔 첫 음이다.'},
    {planet:'nix',id:'nix-relic-1',title:'얼음 밑의 박동',tones:[2,4,1,2],story:'빙하 아래에서 같은 박동이 돌아왔다. 별빛은 얼음 속에서도 꺼지지 않고 다음 탐험가를 기다렸다.'},
    {planet:'ember',id:'ember-relic-2',title:'불씨의 대답',tones:[4,2,3,1,3],story:'뜨거운 바위틈에서 오래된 목소리가 들린다. “돌아오는 길이 보이지 않으면 우리 노래를 따라와.”'},
    {planet:'prisma',id:'prisma-relic-0',title:'보랏빛 화음',tones:[3,1,4,2,1,4],story:'수정에 울린 목소리가 네 갈래로 갈라진다. 멀리 떨어진 행성들은 같은 하늘을 노래하고 있었다.'}
  ];

  // Find a route for a point-and-click command once, never in the frame loop.
  // Reserve clearance around the same solid objects that stop the player.
  function surfaceRoute(field,from,to,reach){
    const step=32,limit=Math.floor(WORLD_LIMIT/step),size=limit*2+1,total=size*size;
    const cell=(x,y)=>(Math.round(y/step)+limit)*size+Math.round(x/step)+limit;
    const pos=i=>({x:(i%size-limit)*step,y:(Math.floor(i/size)-limit)*step});
    const blocked=new Uint8Array(total);
    function disk(x,y,r){
      const cx=Math.round(x/step),cy=Math.round(y/step),d=Math.ceil(r/step);
      for(let j=Math.max(-limit,cy-d);j<=Math.min(limit,cy+d);j++)
        for(let i=Math.max(-limit,cx-d);i<=Math.min(limit,cx+d);i++)
          if((i*step-x)**2+(j*step-y)**2<r*r)blocked[cell(i*step,j*step)]=1;
    }
    for(const o of field.solids){
      if(!Physics.active(o))continue;
      // A character on a roof must be allowed to walk off it.
      if(from.z>=o.top-.001&&dist(from,o)<o.r+12)continue;
      disk(o.x,o.y,o.r+25);
    }
    const queue=new Int32Array(total),prev=new Int32Array(total).fill(-1);
    const start=cell(clamp(from.x,-limit*step,limit*step),clamp(from.y,-limit*step,limit*step));
    let end=start,best=dist(pos(start),to),tail=1;
    prev[start]=start;queue[0]=start;
    for(let head=0;head<tail;head++){
      const i=queue[head],d=dist(pos(i),to);
      if(d<best){end=i;best=d;}
      if(d<=reach)break;
      for(const k of [1,-1,size,-size,size+1,size-1,-size+1,-size-1]){
        const j=i+k;
        if(j<0||j>=total||blocked[j]||prev[j]!==-1||Math.abs(j%size-i%size)>1)continue;
        if(Math.abs(k)>1&&Math.abs(k)!==size){
          const v=Math.sign(k)*size;
          if(blocked[i+v]||blocked[j-v])continue;
        }
        prev[j]=i;queue[tail++]=j;
      }
    }
    const via=[];
    for(let i=end;i!==start;i=prev[i]){
      if(i===end||i-prev[i]!==prev[i]-prev[prev[i]])via.push(pos(i));
    }
    return via;
  }
  function probePose(stage,age=0){
    const t=stage==='malfunction'?clamp(age/PROBE.failureDuration,0,1):stage==='repairing'?clamp(age/PROBE.repairDuration,0,1):0;
    const broken=stage==='collecting'||stage==='repairing';
    const damage=stage==='malfunction'?clamp((t-.42)/.25,0,1):broken?1-(stage==='repairing'?t:0):0;
    return{progress:t,damage,tilt:damage*.62,smoke:stage==='malfunction'?clamp((t-.5)*3,0,1):stage==='collecting'?.55:stage==='repairing'?(1-t)*.55:0,
      sparks:stage==='malfunction'&&t>.25&&t<.7,online:stage==='complete'||stage==='available'||stage==='malfunction'&&t<.3,
      phase:stage==='repairing'?(t<.35?'배선 연결 · 외장 수리':t<.75?'안테나 복원 · 전력 주입':'신호 수신 · 좌표 해독'):t<.23?'탐사기 가동 · 신호 탐색':t<.43?'미확인 신호 · 전력 과부하':t<.68?'회로 파손 · 안테나 붕괴':'탐사기 정지 · 복구 필요'};
  }
  // Exhibits are derived from existing expedition discoveries, never a second
  // unlock ledger. Old expeditions can display every family already greeted.
  const STAR_GARDEN={
    id:'star-garden',name:'별비의 정원',color:'#bc8aee',dark:'#241d4c',light:'#ffe9b6',accent:'#ffda80',
    species:PLANETS.map(p=>p.species.find(id=>SPECIES[id].home))
  };
  function exhibitStatus(state,id){
    if(state.training)return null;
    if(id===STAR_GARDEN.id){
      if(state.probeQuest.stage!=='complete'||!SIGNALS.every(v=>state.signals.includes(v.id)))return null;
      const missing=STAR_GARDEN.species.filter(key=>!state.visited.includes(SPECIES[key].planet)||!state.met.includes(key));
      const required=STAR_GARDEN.species.length;
      return {planet:STAR_GARDEN,required,count:required-missing.length,ready:!missing.length,missing};
    }
    const planet=PLANETS.find(p=>p.id===id);
    if(!planet)return null;
    // The original family still unlocks an exhibit. A rare friend joins on first contact.
    const residents=planet.species.filter(key=>!SPECIES[key].home),rare=planet.species.find(key=>SPECIES[key].home);
    const count=residents.filter(key=>state.met.includes(key)).length;
    return {planet,count,required:residents.length,rare,rareMet:state.met.includes(rare),ready:state.visited.includes(id)&&count===residents.length};
  }
  class Game{
    constructor(saved,motion){
      this.motion=Motion.normalize(motion);
      this.events=[];this.keys={};this.paused=false;this.moveTarget=null;this.selectedBuild=null;this.miningTarget=null;this.waitForRelease=false;this.cooldown=0;this.scanCooldown=0;this.scanRing=null;this.beam=null;this.solarCharge=0;this.travel=null;this.pulse=0;
      this.state=this.fresh();
      if(saved){try{this.state=this.validate(saved);}catch(e){this.emit('message',{text:'저장 파일을 읽지 못했어요. 새 탐험을 시작합니다.',error:true});}}
      this.state.ship.altitude=clamp(Number.isFinite(this.state.ship.altitude)?this.state.ship.altitude:0,0,650);this.ensureWorld(this.state.planet);this.lastSave=0;this.boosting=false;
      this.velocity={x:0,y:0,z:0};this.motionMode=this.state.mode;this.pendingInteraction=null;this.waypoint=null;
      Physics.reset(this);
      this.travel=this.state.travel||null;delete this.state.travel;
      this.markSignal();
    }
    fresh(){return{version:VERSION,mode:'surface',planet:'verdant',player:{x:90,y:100,z:0,angle:0},ship:{x:-480,y:245,z:0,angle:-Math.PI/2},oxygen:100,fuel:100,inventory:{iron:0,crystal:0,biomass:0},tools:[],toolTiers:{pickaxe:0,axe:0,sword:0},equippedTool:null,flight:null,signals:[],worlds:{},visited:['verdant'],discovered:[],met:[],friendship:{},creatureCare:{},companion:null,relics:[],time:0,stats:{mined:0,buildings:0,travel:0,collected:{iron:0,crystal:0,biomass:0}},rewarded:false,progression:{xp:0,shipTier:0},shipParts:emptyParts(),salvage:salvageState(),survey:null,probeQuest:{stage:'available',age:0}};}
    validate(input){
      if(!input||input.version!==VERSION||!['surface','space'].includes(input.mode)||!PLANETS.some(p=>p.id===input.planet))throw Error('Invalid save');
      const s=this.fresh();s.training=input.training===true;if(s.training)s.trainingLayout=2;
      for(const key of ['player','ship']){
        if(!input[key]||!Number.isFinite(input[key].x)||!Number.isFinite(input[key].y))throw Error('Invalid position');
        const limit=key==='player'?WORLD_LIMIT:2600;
        s[key]={x:clamp(input[key].x,-limit,limit),y:clamp(input[key].y,-limit,limit),angle:Number.isFinite(input[key].angle)?input[key].angle:0};
      }
      // Earlier versions used a different altitude datum. Their ships start in the orbital plane.
      s.ship.z=input.mode==='space'&&Number.isFinite(input.ship.z)?clamp(input.ship.z,-SPACE_CEILING,SPACE_CEILING):0;
      s.ship.altitude=0;s.mode=input.mode;s.planet=input.planet;s.oxygen=clamp(Number(input.oxygen)||100,1,100);s.fuel=clamp(Number(input.fuel)||0,0,100);s.time=clamp(Number(input.time)||0,0,1e9);
      for(const r of Object.keys(s.inventory))s.inventory[r]=clamp(Math.floor(Number(input.inventory?.[r])||0),0,99999);
      // Older expeditions receive their starter equipment once; explicit empty bags stay empty.
      s.tools=input.tools===undefined?Object.keys(TOOLS):[...new Set((Array.isArray(input.tools)?input.tools:[]).filter(id=>typeof id==='string'&&Object.hasOwn(TOOLS,id)))];
      s.equippedTool=s.tools.includes(input.equippedTool)?input.equippedTool:input.tools===undefined?'pickaxe':null;
      if(s.mode==='surface'&&['launch','land'].includes(input.flight?.kind)&&input.flight.planet===s.planet&&Number.isFinite(input.flight.age)){
        const motion=Motion.normalizeGroup(input.flight.kind,input.flight.motion||{duration:input.flight.duration});
        s.flight={kind:input.flight.kind,planet:s.planet,age:clamp(input.flight.age,0,motion.duration),duration:motion.duration,motion};
      }
      for(const key of ['discovered','met'])s[key]=[...new Set((Array.isArray(input[key])?input[key]:[]).filter(id=>typeof id==='string'&&Object.hasOwn(SPECIES,id)))];
      s.visited=[...new Set((Array.isArray(input.visited)?input.visited:[]).filter(id=>PLANETS.some(p=>p.id===id)))];if(!s.visited.includes(s.planet)&&s.flight?.kind!=='land')s.visited.push(s.planet);
      s.stats.mined=clamp(Number(input.stats?.mined)||0,0,1e9);s.stats.travel=clamp(Number(input.stats?.travel)||0,0,1e9);
      for(const r of Object.keys(s.inventory))s.stats.collected[r]=clamp(Number(input.stats?.collected?.[r])||0,0,1e9);
      s.rewarded=!!input.rewarded;
      if(!s.training&&['available','malfunction','collecting','repairing','complete'].includes(input.probeQuest?.stage)){
        const q=input.probeQuest;s.probeQuest={stage:q.stage,age:clamp(Number(q.age)||0,0,q.stage==='repairing'?PROBE.repairDuration:PROBE.failureDuration)};
        if(['malfunction','repairing'].includes(q.stage)&&(s.mode!=='surface'||s.planet!=='verdant'||s.flight))s.probeQuest.stage=q.stage==='malfunction'?'collecting':'complete';
      }
      for(const id of Object.keys(SPECIES)){
        s.friendship[id]=clamp(Math.floor(Number(input.friendship?.[id])||0),0,3);
        if(Number.isFinite(input.creatureCare?.[id]))s.creatureCare[id]=clamp(input.creatureCare[id],0,s.time);
      }
      s.relics=[...new Set((Array.isArray(input.relics)?input.relics:[]).filter(id=>PLANETS.some(p=>[0,1,2].some(i=>id===p.id+'-relic-'+i))))];
      // Restored signals must be validated before loading roof projections.
      if(!s.training&&s.probeQuest.stage==='complete'&&Array.isArray(input.signals)){
        s.signals=SIGNALS.filter(v=>s.visited.includes(v.planet)&&s.relics.includes(v.id)&&input.signals.includes(v.id)).map(v=>v.id);
      }
      s.companion=typeof input.companion==='string'&&input.companion.length<80?input.companion:null;
      if(input.worlds&&typeof input.worlds==='object')for(const p of PLANETS){
        const old=input.worlds[p.id];if(!old)continue;
        const w=this.makeWorld(p,s.training);
        if(Array.isArray(old.nodes))for(const n of w.nodes){const prior=old.nodes.find(v=>v.id===n.id);if(prior){n.hp=clamp(Number(prior.hp)||0,0,n.maxHp);n.respawnAt=clamp(Number(prior.respawnAt)||0,0,s.time+180);}}
        if(Array.isArray(old.buildings))w.buildings=old.buildings.slice(0,80).filter(b=>b&&typeof b.type==='string'&&Object.hasOwn(BUILDINGS,b.type)&&Number.isFinite(b.x)&&Number.isFinite(b.y)&&Math.abs(b.x)<WORLD_LIMIT&&Math.abs(b.y)<WORLD_LIMIT).map((b,i)=>{
          const building={id:'building-'+i,type:b.type,x:b.x,y:b.y,level:b.level===2?2:1,lit:b.lit!==false};
          if(b.type==='habitat'&&exhibitStatus(s,b.exhibit)?.ready)building.exhibit=b.exhibit;
          const job=b.production;
          if(!s.training&&b.type==='habitat'&&job&&localResource(p,job.resource)&&s.tools.includes(RESOURCE_TOOLS[job.resource])
            &&Number.isFinite(job.startedAt)&&job.startedAt>=0&&job.startedAt<=s.time){
            building.production={resource:job.resource,startedAt:job.startedAt,helper:localHelper(s,p,job.helper)};
          }
          return building;
        });
        s.worlds[p.id]=w;s.stats.buildings+=w.buildings.length;
      }
      const legacyXp=s.stats.mined*XP_REWARDS.mine+s.stats.buildings*XP_REWARDS.build+s.discovered.length*XP_REWARDS.discover+s.met.length*XP_REWARDS.befriend+s.relics.length*XP_REWARDS.relic+Math.max(0,s.visited.length-1)*XP_REWARDS.planet+(s.probeQuest.stage==='complete'?XP_REWARDS.probe:0);
      const legacyTier=Math.max(0,...s.visited.map(id=>PLANET_TIERS[id]),s.flight?.kind==='land'?PLANET_TIERS[s.planet]:0);
      s.progression=s.training?{xp:0,shipTier:0}:{xp:levelProgress(input.progression===undefined?legacyXp:input.progression?.xp).xp,shipTier:clamp(Math.floor(Number.isFinite(input.progression?.shipTier)?input.progression.shipTier:0),0,SHIP_TIERS.length-1)};
      if(!s.training&&input.progression===undefined)s.progression.shipTier=legacyTier;
      if(!s.training){
        for(const key of Object.keys(SHIP_PARTS)){
          const rank=input.shipParts?.[key];
          if(Number.isInteger(rank)&&rank>0&&rank<=Math.min(s.progression.shipTier+1,SHIP_PARTS[key].costs.length))s.shipParts[key]=rank;
        }
        const level=levelProgress(s.progression.xp).level;
        for(const id of s.tools){
          const tier=input.toolTiers?.[id];
          if(Number.isInteger(tier)&&tier>0&&tier<TOOL_TIERS.length&&level>=TOOL_TIERS[tier].level)s.toolTiers[id]=tier;
        }
      }
      if(!s.training)s.salvage=salvageState(input.salvage,s.time);
      s.survey=surveyState(s,input.survey);
      // Completing an analysis reveals another seam immediately, even during the
      // previous cooldown. A partially mined seam must not heal on load.
      if(s.survey?.phase==='orbit'){
        const hp=input.salvage.hp;
        s.salvage.hp=Number.isInteger(hp)&&hp>0&&hp<=ORE_HP?hp:ORE_HP;
      }
      const warp=input.travel;
      if(s.mode==='space'&&warp&&Number.isFinite(warp.age)&&typeof warp.planet==='string'
        &&Object.hasOwn(PLANET_TIERS,warp.planet)&&(s.training||s.visited.includes(warp.planet)||s.progression.shipTier>=PLANET_TIERS[warp.planet])){
        s.travel={planet:warp.planet,age:clamp(warp.age,0,2.4)};
      }
      Physics.restore(s,input,PLANETS.find(p=>p.id===s.planet));
      return s;
    }
    emit(type,data={}){this.events.push({type,...data});}
    setMotion(config){this.motion=Motion.normalize(config);}
    planet(){return PLANETS.find(p=>p.id===this.state.planet);}
    surface(){
      const world=this.world();
      if(!this.field?.matches(this,world))this.field=new Physics.Field(this,rand,WORLD_LIMIT);
      return this.field;
    }
    jump(){return Physics.jump(this);}
    // A target's anchor is relative to its local terrain, never the orbital plane.
    rangeTo(target){
      const s=this.state,p=s.player,f=this.surface();
      const feet=s.air||this.groundContact!=null?p.z:f.height(p.x,p.y);
      const z=target.z??f.height(target.x,target.y);
      return Math.hypot(p.x-target.x,p.y-target.y,feet-z);
    }
    levelInfo(){return levelProgress(this.state.progression.xp);}
    shipInfo(tier=this.state.progression.shipTier){
      if(this.state.training)tier=0;
      return {...SHIP_TIERS[tier],...shipStats(tier,this.state.training?emptyParts():this.state.shipParts,this.state.training?0:this.state.signals.length)};
    }
    shieldStatus(){
      const s=this.state,{shield:rank,nebula}=s.salvage;
      const status={ok:false,rank,nebula,saving:SHIELD.savings[rank],next:SHIELD.savings[rank+1]};
      if(s.training||!s.salvage.rooms.includes('bridge'))return {...status,locked:true,reason:'새벽호 함교를 조사하세요.'};
      if(rank===maxShield)return {...status,max:true,reason:'강화를 마쳤어요. 가속하면 보호막이 자동으로 켜져요.'};
      if(!nebula)return {...status,reason:s.salvage.hp?'자철 소행성에서 푸른 광맥을 채굴하세요.':
        '다음 성운석 광맥까지 '+Math.ceil(s.salvage.minedAt+ORE_RETURN-s.time)+'초 · 탐험 중에만 시간이 흘러요.'};
      if(s.inventory.iron<SHIELD.iron)return {...status,reason:'철광석 '+(SHIELD.iron-s.inventory.iron)+'개가 더 필요해요.'};
      if(this.flight||this.travel||this.probeCinematic||this.selectedBuild||this.beam)return {...status,reason:'다른 작업이 끝나면 장착할 수 있어요.'};
      if(s.mode!=='surface')return {...status,reason:'행성에 착륙한 뒤 우주선 곁에서 장착하세요.'};
      if(this.rangeTo({x:0,y:0})>190)return {...status,needsShip:true,reason:'우주선 곁에서 장착할 수 있어요.'};
      return {...status,ok:true};
    }
    installShield(expectedRank){
      if(this.paused)return {ok:false,reason:'탐험을 재개한 뒤 장착하세요.'};
      const status=this.shieldStatus();
      if(!status.ok)return status;
      if(expectedRank!==status.rank)return {ok:false,reason:'현재 보호막 단계를 다시 확인하세요.'};
      const s=this.state;
      s.salvage.nebula--;
      s.inventory.iron-=SHIELD.iron;
      s.salvage.shield++;
      if(s.salvage.shield===maxShield)s.survey=surveyState(s);
      this.emit('effect',{kind:'build',x:0,y:0,color:'#82eaff'});
      this.emit('save');
      return {ok:true,rank:s.salvage.shield,saving:status.next};
    }
    shieldDock(){
      const s=this.state;
      if(s.training||s.mode!=='space'||this.travel||!s.salvage.nebula||(s.salvage.hp&&rareVein(s)))return null;
      let nearest=null,best=Infinity;
      for(const p of PLANETS){
        const distance=orbitDistance(s.ship,p);
        if(distance<best&&this.planetAccess(p.id).ok){nearest=p;best=distance;}
      }
      return nearest;
    }
    surveyStatus(){
      const s=this.state,q=s.survey;
      if(!q||s.training||s.salvage.shield!==maxShield)return null;
      const resource=q.completed%2?'crystal':'iron';
      return {...q,planet:PLANETS.find(p=>p.id===q.planet),resource,tool:RESOURCE_TOOLS[resource],homeReward:4,shipReward:2};
    }
    surveyNode(){
      const q=this.surveyStatus(),s=this.state;
      if(q?.phase!=='surface'||s.mode!=='surface'||q.planet.id!==s.planet)return null;
      let nearest=null,best=Infinity;
      for(const node of this.world().nodes){
        if(node.type!==q.resource||node.hp<=0)continue;
        if(node===this.miningTarget||node.id===this.pendingInteraction)return node;
        const distance=this.rangeTo(node);
        if(distance<best){best=distance;nearest=node;}
      }
      return nearest;
    }
    analyseSurvey(expected,houseId=null){
      const s=this.state,q=this.surveyStatus();
      if(q?.phase!=='analysis'||q.completed!==expected)return {ok:false,reason:'조사 표본을 다시 확인하세요.'};
      if(s.mode!=='surface'||this.paused||this.travel||this.flight||this.probeCinematic||this.selectedBuild)
        return {ok:false,reason:'착륙 후 탐험 중에 분석하세요.'};
      const home=houseId!==null;
      const station=home?this.world().buildings.find(b=>b.type==='habitat'&&b.id===houseId):{x:0,y:0};
      if(!station||this.rangeTo(station)>(home?160:190))return {ok:false,reason:'분석 장소에 더 가까이 가세요.'};
      const crystals=home?q.homeReward:q.shipReward;
      if(s.inventory.crystal+crystals>99999)return {ok:false,reason:'가방에 수정 '+crystals+'개가 들어갈 자리를 비워 주세요.'};
      const options=PLANETS.filter(p=>this.planetAccess(p.id).ok);
      const next=options[(options.indexOf(q.planet)+1)%options.length];
      s.survey={completed:q.completed+1,phase:'orbit',planet:next.id};
      if(!s.salvage.hp)s.salvage.hp=ORE_HP;
      this.addResource('crystal',crystals);
      const before=s.progression.xp;
      this.awardXp(XP_REWARDS.survey,'광맥 대조 조사');
      this.emit('effect',{kind:'collect',x:station.x,y:station.y,color:'#8deaff',label:'수정 +'+crystals});
      this.emit('save');
      return {ok:true,crystals,xp:s.progression.xp-before};
    }
    partStatus(id){
      if(typeof id!=='string'||!Object.hasOwn(SHIP_PARTS,id))return{ok:false,reason:'알 수 없는 부품이에요.'};
      const s=this.state,part=SHIP_PARTS[id],rank=s.shipParts[id],cost=part.costs[rank];
      if(!cost)return{ok:false,max:true,rank,reason:'최고 단계까지 강화했어요.'};
      const tier=s.progression.shipTier,after=shipStats(tier,{...s.shipParts,[id]:rank+1},s.signals.length);
      const missing=Object.entries(cost).filter(([k,n])=>s.inventory[k]<n).map(([k,n])=>RESOURCE_NAMES[k]+' '+(n-s.inventory[k])+'개');
      const info={ok:false,rank,cost,after,missing};
      if(s.training)return{...info,reason:'훈련을 마친 뒤 본게임에서 강화할 수 있어요.'};
      if(this.flight||this.travel||this.probeCinematic||this.selectedBuild||this.beam)return{...info,reason:'다른 작업이 끝난 뒤 강화하세요.'};
      if(s.mode!=='surface')return{...info,reason:'행성에 착륙한 뒤 우주선에서 강화하세요.'};
      if(this.rangeTo({x:0,y:0})>190)return{...info,needsShip:true,reason:'우주선 가까이로 이동하세요.'};
      if(rank>tier)return{...info,needsHull:true,reason:'선체를 '+SHIP_TIERS[rank].name+'로 강화하면 열려요.'};
      if(missing.length)return{...info,reason:'부족한 재료 · '+missing.join(' · ')};
      return{...info,ok:true};
    }
    upgradePart(id,expectedRank){
      if(this.paused)return{ok:false,reason:'탐험을 재개한 뒤 강화하세요.'};
      const status=this.partStatus(id);
      if(!status.ok)return status;
      if(status.rank!==expectedRank)return{ok:false,reason:'강화 단계가 바뀌었어요. 다시 확인해 주세요.'};
      const s=this.state;
      for(const [k,n] of Object.entries(status.cost))s.inventory[k]-=n;
      s.shipParts[id]++;
      if(id==='scanner')this.scanCooldown=Math.min(this.scanCooldown,status.after.recharge);
      this.emit('effect',{kind:'build',x:0,y:0,color:SHIP_PARTS[id].tint});
      this.emit('save');
      return{ok:true,rank:s.shipParts[id]};
    }
    awardXp(amount,reason){
      if(this.state.training||!Number.isFinite(amount)||amount<=0)return;
      const before=this.levelInfo();this.state.progression.xp=levelProgress(before.xp+amount).xp;
      const after=this.levelInfo(),earned=after.xp-before.xp;
      if(earned)this.emit('xp',{amount:earned,reason});
      for(let level=before.level+1;level<=after.level;level++)this.emit('level-up',{level});
      if(earned)this.emit('save');
    }
    planetAccess(id){
      if(!Object.hasOwn(PLANET_TIERS,id))return{ok:false,reason:'알 수 없는 행성이에요.'};
      const required=PLANET_TIERS[id];
      if(this.state.training||this.state.visited.includes(id)||this.state.progression.shipTier>=required)return{ok:true};
      return{ok:false,reason:SHIP_TIERS[required].name+' 강화 필요 · Lv.'+SHIP_TIERS[required].level,required};
    }
    solarBlueprint(){
      const s=this.state;
      if(s.training||s.mode!=='surface'||s.planet!=='solara'||s.progression.shipTier!==0||
        this.flight||this.travel||s.probeQuest.stage!=='complete'||!s.signals.includes('solara-relic-0'))return null;
      const sites=this.world().relics.map(r=>({...r,found:s.relics.includes(r.id),record:SOLAR_GLASS.records[r.id]}));
      const count=sites.filter(r=>r.found).length;
      return {sites,count,ready:count===3};
    }
    shipUpgradeStatus(recipe='standard'){
      const s=this.state,hull=SHIP_TIERS[s.progression.shipTier+1];
      if(recipe!=='standard'&&recipe!=='solar')return{ok:false,reason:'알 수 없는 선체 제작법이에요.'};
      const plan=recipe==='solar'?this.solarBlueprint():null;
      if(recipe==='solar'&&!plan)return{ok:false,reason:'솔라라 신호를 복원한 뒤 현지에서 MK II를 제작할 수 있어요.'};
      const next=plan?{...hull,cost:SOLAR_GLASS.cost}:hull;
      if(!next)return{ok:false,reason:'최고 단계의 우주선이에요.',max:true};
      const missing=Object.entries(next.cost).filter(([r,n])=>s.inventory[r]<n).map(([r,n])=>RESOURCE_NAMES[r]+' '+(n-s.inventory[r])+'개');
      const base={next,tier:s.progression.shipTier+1,missing};
      if(plan)base.plan=plan;
      if(s.training)return{...base,ok:false,reason:'훈련을 마친 뒤 본게임에서 강화할 수 있어요.'};
      if(this.flight||this.travel||this.probeCinematic)return{...base,ok:false,reason:'이동이나 이야기 장면을 마친 뒤 강화하세요.'};
      if(s.mode!=='surface')return{...base,ok:false,reason:'행성에 착륙한 뒤 우주선 가까이에서 강화하세요.'};
      if(plan&&!plan.ready)return{...base,ok:false,reason:'솔라라 유적 세 곳을 모두 조사하세요.'};
      if(plan&&(this.selectedBuild||this.beam))return{...base,ok:false,reason:'채집이나 건설을 마친 뒤 강화하세요.'};
      if(this.rangeTo({x:0,y:0})>190)return{...base,ok:false,reason:'우주선 가까이로 이동하세요.',needsShip:true};
      if(this.levelInfo().level<next.level)return{...base,ok:false,reason:'탐험가 Lv.'+next.level+'에 강화가 열려요.'};
      if(missing.length)return{...base,ok:false,reason:'부족한 재료 · '+missing.join(' · ')};
      return{...base,ok:true};
    }
    upgradeShip(expectedTier,recipe='standard'){
      if(this.paused)return{ok:false,reason:'강화 화면에서 강화를 실행하세요.'};
      const status=this.shipUpgradeStatus(recipe);if(!status.ok)return status;
      if(expectedTier!==status.tier)return{ok:false,reason:'강화 단계가 바뀌었어요. 다시 확인해 주세요.'};
      for(const [r,n]of Object.entries(status.next.cost))this.state.inventory[r]-=n;
      this.state.progression.shipTier=status.tier;
      this.emit('effect',{kind:'build',x:0,y:0,color:'#a3e4e9'});
      this.emit('message',{text:status.next.name+' 강화 완료! '+PLANETS.find(p=>p.id===status.next.planet).name+' 항로가 열렸어요.'});this.emit('save');
      return{ok:true,tier:status.tier};
    }
    trainingNpc(){return this.state.training&&this.state.mode==='surface'?{id:'training-instructor',x:-350,y:140,name:'교관 루미'}:null;}
    questNpc(){return !this.state.training&&this.state.mode==='surface'&&this.state.planet==='verdant'?{id:'lumi-field',x:170,y:-150,name:'탐사 담당 루미'}:null;}
    probeEntity(){return this.questNpc()?{...PROBE}:null;}
    questEntities(){return this.questNpc()?[this.questNpc(),this.probeEntity()]:[];}
    get probeCinematic(){return !this.state.training&&['malfunction','repairing'].includes(this.state.probeQuest.stage);}
    startProbeQuest(){
      if(this.paused||this.flight||this.travel||!this.questNpc()||this.state.probeQuest.stage!=='available')return{ok:false,reason:'본게임의 베르단트에서 루미의 임무를 시작하세요.'};
      this.state.probeQuest={stage:'malfunction',age:0};this.beginProbeScene();return{ok:true};
    }
    beginProbeScene(){
      this.moveTarget=null;this.pendingInteraction=null;this.miningTarget=null;this.selectedBuild=null;this.beam=null;
      // A cutscene pauses an airborne trajectory just like a dialog.
      if(!this.state.air)this.velocity={x:0,y:0,z:0};
      this.moving=false;this.boosting=false;
      this.emit('probe-scene');this.emit('save');
    }
    finishProbeScene(){
      if(!this.probeCinematic)return{ok:false};
      const repaired=this.state.probeQuest.stage==='repairing';this.state.probeQuest={stage:repaired?'complete':'collecting',age:0};
      this.emit('probe-update',{complete:repaired});this.emit('save');
      if(repaired)this.awardXp(XP_REWARDS.probe,'탐사기 복구');
      if(repaired)this.emit('message',{text:'탐사기 복구 완료! 솔라라의 미확인 신호 좌표가 성계 지도에 등록됐어요.'});
      return{ok:true};
    }
    repairProbe(){
      const q=this.state.probeQuest;
      if(this.paused||this.flight||this.travel||!this.probeEntity()||q.stage!=='collecting')return{ok:false,reason:'탐사기 복구 임무를 먼저 시작하세요.'};
      if(this.rangeTo(PROBE)>=160)return{ok:false,reason:'베르단트의 탐사기 가까이로 이동하세요.'};
      if(!Object.entries(PROBE.cost).every(([r,n])=>this.state.inventory[r]>=n))return{ok:false,reason:'수리에 필요한 재료가 부족해요.'};
      for(const [r,n]of Object.entries(PROBE.cost))this.state.inventory[r]-=n;
      this.state.probeQuest={stage:'repairing',age:0};this.beginProbeScene();return{ok:true};
    }
    probeGatherTarget(){
      const s=this.state;
      if(!this.questNpc()||s.probeQuest.stage!=='collecting'||this.flight||this.travel)return null;
      return this.missingDeposit(PROBE.cost);
    }
    // Look for missing materials within scanner range. Tool and impact checks still apply.
    missingDeposit(cost){
      const s=this.state;
      if(s.training||s.mode!=='surface'||this.flight||this.travel||this.probeCinematic)return null;
      let best=null,limit=this.shipInfo().radius;
      for(const n of this.world().nodes){
        if(n.hp<=0||s.inventory[n.type]>=(cost[n.type]||0)||!s.tools.includes(RESOURCE_TOOLS[n.type]))continue;
        const d=this.rangeTo(n);
        if(d<limit){best=n;limit=d;}
      }
      return best;
    }
    probeSignal(){return this.state.probeQuest.stage==='complete'?this.ensureWorld('solara').relics[0]:null;}
    signalFor(planet=this.state.planet){
      if(this.state.training||this.state.probeQuest.stage!=='complete')return null;
      return SIGNALS.find(v=>v.planet===planet)||null;
    }
    signalTarget(){
      const signal=this.signalFor();
      if(!signal||this.state.signals.includes(signal.id)||this.state.mode!=='surface')return null;
      return this.world().relics.find(r=>r.id===signal.id);
    }
    relicAction(id){
      if(this.signalTarget()?.id===id)return 'signal';
      return this.state.relics.includes(id)?'read':'study';
    }
    markSignal(){
      const target=this.signalTarget();
      if(target&&!this.flight)this.waypoint={...target,label:'별빛 신호'};
    }
    beaconTarget(origin){
      // A studied record can still be waiting for its signal puzzle.
      const signal=this.signalTarget();
      if(signal)return {...signal,label:'별빛 신호',beacon:true};
      let next=null;
      for(const r of this.world().relics){
        if(this.state.relics.includes(r.id))continue;
        if(!next||dist(origin,r)<dist(origin,next))next=r;
      }
      return next?{...next,label:next.name,beacon:true}:null;
    }
    finishRelicWaypoint(r){
      if(!this.waypoint||dist(this.waypoint,r)>=2||this.signalTarget()?.id===r.id)return false;
      const guided=!!this.waypoint.beacon;
      this.waypoint=guided?this.beaconTarget(r):null;
      return guided;
    }
    oxygenSaving(){return this.state.training?0:oxygenFor(this.state.signals.length,this.state.shipParts.support);}
    restoreSignal(id,tones){
      const target=this.signalTarget(),s=this.state,signal=this.signalFor();
      if(this.paused||this.travel||this.flight||this.probeCinematic||this.beam||this.selectedBuild)
        return{ok:false,reason:'탐험 중에 신호를 복원하세요.'};
      if(!target||target.id!==id||this.rangeTo(target)>=160||!s.relics.includes(id))
        return{ok:false,reason:'해당 유적 가까이에서 신호를 확인하세요.'};
      if(!Array.isArray(tones)||tones.length!==signal.tones.length||!signal.tones.every((n,i)=>n===tones[i]))
        return{ok:false,reason:'신호의 순서가 달라요. 다시 들어 보세요.'};
      s.signals.push(id);
      const guided=this.finishRelicWaypoint(target);
      const before=this.levelInfo().xp;
      this.awardXp(XP_REWARDS.signal,'별빛 신호 복원');
      this.emit('effect',{kind:'relic',x:target.x,y:target.y,color:'#b6f9fe'});
      this.emit('save');
      return{ok:true,count:s.signals.length,complete:s.signals.length===SIGNALS.length,xp:this.levelInfo().xp-before,...(guided?{guided}:{})};
    }
    // Only queue a real object in the current scene. Movement keys cancel the route.
    approach(id,recipe){
      if(this.state.mode!=='surface'||this.paused||this.flight||this.travel||this.probeCinematic||this.selectedBuild)return false;
      const w=this.world(),s=this.state;
      const target=[...w.nodes.filter(n=>n.hp>0),...w.buildings,...w.creatures,...w.relics,...this.questEntities(),...(s.training?[this.trainingNpc()]:[])].find(t=>t.id===id);
      if(!target||!id)return false;
      this.miningTarget=null;
      this.pendingInteraction=id;
      this.moveTarget={x:target.x,y:target.y,via:surfaceRoute(this.surface(),s.player,target,93)};
      // A rack tap only preselects a recipe. It expires with this walk.
      if(target.type==='workbench'&&recipe)this.moveTarget.recipe=recipe;
      return true;
    }
    walkTo(point){
      const s=this.state;
      if(s.mode!=='surface'||this.paused||this.flight||this.probeCinematic)return;
      const x=clamp(point.x,s.training?-720:40-WORLD_LIMIT,s.training?740:WORLD_LIMIT-40);
      const y=clamp(point.y,s.training?-270:40-WORLD_LIMIT,s.training?660:WORLD_LIMIT-40);
      this.miningTarget=null;this.pendingInteraction=null;
      const via=surfaceRoute(this.surface(),s.player,{x,y},35);
      this.moveTarget={x,y,via};
    }
    returnToShip(){
      this.miningTarget=null;this.pendingInteraction=null;
      this.moveTarget={x:80,y:60,via:surfaceRoute(this.surface(),this.state.player,{x:0,y:0},140)};
      // Stop in range, even when the ship is between us and the usual approach point.
      if(this.moveTarget.via.length)Object.assign(this.moveTarget,this.moveTarget.via[0]);
    }
    trainingGate(step,reason){
      if(!this.state.training||!(this.trainingStep<step))return null;
      this.emit('message',{text:reason});return{ok:false,reason};
    }
    makeWorld(p,training=this.state.training){
      const random=rand(p.seed),nodes=[],creatures=[];
      if(training){
        const samples=[['iron',330,15],['iron',535,45],['crystal',645,135],['biomass',335,195],['biomass',505,215]];
        return{nodes:samples.map(([type,x,y],i)=>({id:'training-v2-'+p.id+'-node-'+i,type,x,y,hp:RESOURCE_STATS[type].hp,maxHp:RESOURCE_STATS[type].hp,respawnAt:0,size:1,rotation:random()*TAU,seed:Math.floor(random()*10000)})).filter(n=>p.id==='verdant'||n.type!=='biomass'),creatures:[{id:'training-v2-'+p.id+'-friend',species:p.species[0],x:-465,y:515,homeX:-465,homeY:515,phase:0,angle:0}],buildings:[],relics:[]};
      }
      const resourceRadius=970*SURFACE_MAP_SCALE, creatureSpread=1900*SURFACE_MAP_SCALE;
      const fixed=[{x:190,y:115,type:'iron'},{x:285,y:65,type:'iron'},{x:185,y:230,type:'biomass'},{x:65,y:265,type:'biomass'},{x:-155,y:90,type:'crystal'},{x:-260,y:-70,type:'crystal'}];
      for(let i=0;i<(training?16:140);i++){
        const a=random()*TAU,d=330+Math.sqrt(random())*resourceRadius;
        const special=p.id==='solara'?'iron':(p.id==='nix'||p.id==='prisma')?'crystal':p.id==='verdant'?'biomass':'iron';
        fixed.push({x:Math.cos(a)*d,y:Math.sin(a)*d,type:random()<.36?special:['iron','crystal','biomass'][Math.floor(random()*3)]});
      }
      // Keep deterministic IDs and positions, then omit grass outside Verdant so old saves migrate safely.
      fixed.forEach((n,i)=>{const maxHp=RESOURCE_STATS[n.type].hp;nodes.push({...n,id:p.id+'-node-'+i,hp:maxHp,maxHp,respawnAt:0,size:.8+random()*.5,rotation:random()*TAU,seed:Math.floor(random()*10000)});});
      p.species.forEach((species,i)=>{
        const home=SPECIES[species].home;
        if(home){
          const [x,y]=home;
          creatures.push({id:p.id+'-rare-'+species,species,x,y,homeX:x,homeY:y,phase:random()*TAU,angle:random()*TAU});
          return;
        }
        for(let j=0;j<3;j++){
          const x=j===0?([365,-420,430][i%3]):(random()-.5)*creatureSpread;
          const y=j===0?([225,-280,-330][i%3]):(random()-.5)*creatureSpread;
          creatures.push({id:p.id+'-life-'+i+'-'+j,species,x,y,homeX:x,homeY:y,phase:random()*TAU,angle:random()*TAU});
        }
      });
      const relics=[[-245,405],[720,-490],[-810,-710]].map(([x,y],i)=>({id:p.id+'-relic-'+i,x:x*SURFACE_MAP_SCALE,y:y*SURFACE_MAP_SCALE,name:['별빛 기록석','잊힌 항로 표식','공명 수정 유적'][i]}));
      return{nodes:p.id==='verdant'?nodes.filter(n=>dist(n,PROBE)>95&&dist(n,{x:170,y:-150})>55):nodes.filter(n=>n.type!=='biomass'),creatures:training?creatures.slice(0,1):creatures,buildings:[],relics:training?[]:relics};
    }
    ensureWorld(id){if(!this.state.worlds[id])this.state.worlds[id]=this.makeWorld(PLANETS.find(p=>p.id===id));return this.state.worlds[id];}
    world(){return this.ensureWorld(this.state.planet);}
    snapshot(){return JSON.parse(JSON.stringify(this.travel?{...this.state,travel:this.travel}:this.state));}
    get flight(){return this.state.flight;}
    toolCraftStatus(benchId,id){
      const s=this.state;
      if(typeof id!=='string'||!Object.hasOwn(TOOLS,id))return{ok:false,reason:'도구를 선택하세요.'};
      const tier=s.toolTiers[id]+1,next=TOOL_TIERS[tier];
      if(!next)return{ok:false,max:true,reason:'최고 등급을 달성했어요.'};
      const missing=Object.entries(next.cost).filter(([r,n])=>s.inventory[r]<n).map(([r,n])=>RESOURCE_NAMES[r]+' '+(n-s.inventory[r])+'개');
      const base={ok:false,tier,next,missing};
      if(s.training)return{...base,reason:'본게임에서만 제작할 수 있어요.'};
      if(s.mode!=='surface'||this.flight||this.travel||this.probeCinematic||this.beam||this.selectedBuild)
        return{...base,reason:'착륙한 뒤 진행 중인 행동을 마치세요.'};
      const bench=this.world().buildings.find(b=>b.type==='workbench'&&b.id===benchId);
      if(!bench||this.rangeTo(bench)>=160)return{...base,reason:'제작대 가까이로 이동하세요.'};
      if(!s.tools.includes(id))return{...base,reason:'루미나 우주선에서 기본 도구를 먼저 받으세요.'};
      if(this.levelInfo().level<next.level)return{...base,reason:'탐험가 Lv.'+next.level+'에 제작법이 열려요.'};
      if(missing.length)return{...base,reason:'부족한 재료 · '+missing.join(' · ')};
      return{...base,ok:true};
    }
    craftTool(benchId,id,expectedTier){
      if(this.paused)return{ok:false,reason:'탐험을 재개하세요.'};
      const status=this.toolCraftStatus(benchId,id);
      if(!status.ok)return status;
      if(status.tier!==expectedTier)return{ok:false,reason:'도구 등급이 바뀌었어요. 재료를 다시 확인하세요.'};
      const s=this.state;
      for(const [r,n] of Object.entries(status.next.cost))s.inventory[r]-=n;
      s.toolTiers[id]=status.tier;
      s.equippedTool=id;
      this.emit('effect',{kind:'build',x:s.player.x,y:s.player.y,color:'#a7ece9'});
      this.emit('save');
      return{ok:true,tier:status.tier};
    }
    equipTool(id){
      if(this.paused||this.travel||this.flight||this.probeCinematic)return{ok:false,reason:'잠시 기다려주세요.'};
      if(!Object.hasOwn(TOOLS,id)||!this.state.tools.includes(id)){const reason='먼저 루미나 우주선에서 탐사 도구를 받으세요.';this.emit('message',{text:reason});return{ok:false,reason};}
      if(this.miningTarget&&!this.pendingInteraction&&RESOURCE_TOOLS[this.miningTarget.type]!==id)this.miningTarget=null;
      this.state.equippedTool=id;this.beam=null;this.emit('message',{text:toolStats(id,this.state.toolTiers[id]).name+' 장착 · '+RESOURCE_NAMES[TOOLS[id].resource]+' 채굴 가능'});this.emit('save');return{ok:true,tool:id};
    }
    collectStarterTools(){
      if(this.paused||this.travel||this.flight||this.probeCinematic||this.state.mode!=='surface')return{ok:false,reason:'착륙 후 도구를 받을 수 있어요.'};
      const npc=this.trainingNpc()||this.questNpc();
      if(this.rangeTo({x:0,y:0})>190&&(!npc||this.rangeTo(npc)>=160)){this.returnToShip();const reason='우주선으로 이동합니다. 도착하면 도구 받기를 눌러주세요.';this.emit('message',{text:reason});return{ok:false,reason};}
      const added=Object.keys(TOOLS).filter(id=>!this.state.tools.includes(id));this.state.tools.push(...added);
      if(!this.state.equippedTool)this.state.equippedTool='pickaxe';
      if(added.length){this.emit('message',{text:'탐사 도구 획득! 곡괭이 · 도끼 · 칼 — 1 / 2 / 3으로 교체하세요.'});this.emit('save');}
      return{ok:true,tools:[...this.state.tools],added};
    }
    // Academy guidance also sets pendingInteraction directly, before the first hit.
    gatherFocus(){
      if(!this.pendingInteraction)return this.miningTarget;
      if(this.state.mode!=='surface')return null;
      return this.world().nodes.find(n=>n.id===this.pendingInteraction&&n.hp>0);
    }
    // Every activity shares one three-dimensional reach check with the HUD and impact code.
    orbitSites(){
      const s=this.state,d=s.salvage;
      if(s.training||s.mode!=='space'||this.travel||!d.scanned)return [];
      const sites=[];
      if(d.hp>0)sites.push(ORE);
      if(d.minedAt!==null)sites.push(WRECK);
      return sites;
    }
    orbitObjective(){
      const sites=this.orbitSites();
      const q=this.surveyStatus();
      if(sites.length&&q&&q.phase!=='orbit')return q.planet;
      return sites.includes(WRECK)&&!this.state.salvage.rooms.includes('bridge')?WRECK:sites[0];
    }
    flyToSite(id){
      const site=this.orbitSites().find(a=>a.id===id);
      if(!site||this.paused||this.flight)return {ok:false,reason:'먼저 우주에서 조난 신호를 스캔하세요.'};
      // Rendezvous just south of the beacon at its height, facing it with the default camera.
      const approach={x:site.x,y:site.y+165,z:site.z,site:id};
      this.velocity={x:0,y:0,z:0};
      this.moveTarget=flightRoute(this.state.ship,approach);
      return {ok:true};
    }
    mineAsteroid(){
      const s=this.state;
      if(this.paused||this.cooldown>0||!this.orbitSites().includes(ORE)||siteDistance(s.ship,ORE)>SITE_REACH)
        return {ok:false,reason:'소행성에 더 가까이 다가가세요.'};
      if(!s.tools.includes('pickaxe')){
        const reason='먼저 행성에 착륙해 우주선에서 곡괭이를 받으세요.';
        this.emit('message',{text:reason,error:true});this.waitForRelease=true;
        return {ok:false,reason};
      }
      if(s.equippedTool!=='pickaxe'){
        this.waitForRelease=true;
        return this.equipTool('pickaxe');
      }
      if(s.inventory.iron+toolStats('pickaxe',s.toolTiers.pickaxe).amount>99999){
        const reason='가방에 철광석 자리를 비워 주세요.';
        this.waitForRelease=true;this.emit('message',{text:reason,error:true});return {ok:false,reason};
      }
      const motion={...this.motion.pickaxe};
      this.cooldown=motion.duration+.06;
      this.beam={site:ORE.id,tool:'pickaxe',life:motion.duration,duration:motion.duration,motion,hit:false};
      return {ok:true,type:'mine',phase:'windup',resource:'iron',remaining:s.salvage.hp};
    }
    hitAsteroid(action){
      const s=this.state,d=s.salvage;
      if(this.paused||this.beam!==action||!action.hit||action.resolved||!this.orbitSites().includes(ORE)||siteDistance(s.ship,ORE)>SITE_REACH||
          !s.tools.includes('pickaxe')||s.equippedTool!=='pickaxe')return;
      const amount=toolStats('pickaxe',s.toolTiers.pickaxe).amount;
      if(s.inventory.iron+amount>99999)return;
      action.resolved=true;
      d.hp=Math.max(0,d.hp-TOOL_TIERS[s.toolTiers.pickaxe].power);
      if(!d.hp){
        const first=d.minedAt===null;
        const rare=rareVein(s);
        if(rare)d.nebula++;
        d.minedAt=s.time;this.waitForRelease=true;
        this.addResource('iron',amount);s.stats.mined++;
        this.awardXp(XP_REWARDS.mine,'소행성 채굴');
        const sampled=s.survey?.phase==='orbit';
        if(sampled)s.survey.phase='surface';
        const q=this.surveyStatus();
        const hint=q?.phase==='surface'?(sampled?'표본 확보 · ':'조사 중 · ')+q.planet.name+'에서 '+RESOURCE_NAMES[q.resource]+' 채집':
          q?.phase==='analysis'?'집이나 우주선에서 표본을 분석하세요.':
          rare?'성운석 +1 · 착륙 후 우주선 강화에서 보호막을 장착하세요.':
          first?'광석 속 발신기에서 새벽호 좌표를 찾았어요!':ORE_RETURN+'초 뒤 새 광맥이 드러나요.';
        this.emit('message',{text:'철광석 +'+amount+' · '+hint});
      }
      this.emit('save');
    }
    exploreWreck(room){
      const s=this.state,rooms=s.salvage.rooms;
      if(this.paused||!this.orbitSites().includes(WRECK)||siteDistance(s.ship,WRECK)>SITE_REACH)
        return {ok:false,reason:'새벽호에 가까이 다가가세요.'};
      if(!WRECK_ROOMS.includes(room))return {ok:false,reason:'알 수 없는 구역이에요.'};
      if(rooms.includes(room))return {ok:true,revisit:true};
      if(room==='bridge'&&rooms.length<2)return {ok:false,reason:'기관실의 전원과 통신실의 인증 신호가 필요해요.'};
      rooms.push(room);
      if(room==='bridge'){
        // Preserve any partial progress if the original vein was already back.
        if(!s.salvage.hp)s.salvage.hp=ORE_HP;
        this.awardXp(XP_REWARDS.relic,'새벽호 탐사 완료');
      }
      this.emit('save');return {ok:true,revisit:false};
    }
    emergencyFuel(){return !this.state.training&&this.state.salvage.rooms.includes('bridge')?30:22;}
    // Keep the source available while the building menu pauses the simulation.
    // One charger supplies the ship. Equal outputs use the closest panel.
    solarSource(){
      const s=this.state;
      if(s.mode!=='surface'||s.training||this.flight||this.travel||this.probeCinematic)return null;
      let best=null,nearest=Infinity;
      for(const b of this.world().buildings){
        if(b.type!=='solar')continue;
        const d2=this.rangeTo(b)**2;
        if(d2>=200*200)continue;
        if(!best||solarRate(b)>solarRate(best)||(solarRate(b)===solarRate(best)&&d2<nearest)){
          best=b;nearest=d2;
        }
      }
      return best;
    }
    chargeFromSolar(seconds){
      const s=this.state;
      if(this.paused||s.fuel>=100||seconds<=0)return;
      const source=this.solarSource();
      if(!source)return;
      const next=s.fuel+seconds*solarRate(source);
      s.fuel=next>=100-1e-9?100:next;
    }
    solarReadout(){
      const source=this.solarSource();
      if(!source)return '충전 범위 밖';
      if(this.state.fuel>=100)return '연료 충전 완료 · 100%';
      const rate=solarRate(source),seconds=Math.max(1,Math.ceil((100-this.state.fuel)/rate-1e-9));
      return '초당 '+rate+'% · 완충까지 약 '+seconds+'초';
    }
    nearest(range){
      if(this.flight||this.probeCinematic)return null;
      if(this.state.mode==='space'){
        for(const entity of this.orbitSites()){
          const d=siteDistance(this.state.ship,entity);
          if(d<=SITE_REACH)return {kind:entity.id,entity,d};
        }
        const p=PLANETS.map(p=>({kind:'planet',entity:p,d:orbitDistance(this.state.ship,p)})).sort((a,b)=>a.d-b.d)[0];return p.d<=105?p:null;
      }
      const p=this.state.player,w=this.world(),items=[];
      // The ring, interaction prompt and next swing must all refer to the chosen node.
      const focus=this.gatherFocus();
      if(focus?.hp>0&&!this.selectedBuild&&w.nodes.includes(focus)){
        const d=this.rangeTo(focus);
        if(d<Math.min(range??160,160))return {kind:'node',entity:focus,d};
        if(this.pendingInteraction===focus.id)return null;
      }
      const npc=this.trainingNpc()||this.questNpc();if(npc)items.push({kind:'npc',entity:npc,d:this.rangeTo(npc)});
      const probe=this.probeEntity();if(probe)items.push({kind:'probe',entity:probe,d:this.rangeTo(probe)});
      for(const n of w.nodes)if(n.hp>0)items.push({kind:'node',entity:n,d:this.rangeTo(n)});
      for(const c of w.creatures)items.push({kind:'creature',entity:c,d:this.rangeTo(c)});
      for(const b of w.buildings)items.push({kind:'building',entity:b,d:this.rangeTo(b)-20});
      for(const r of w.relics)items.push({kind:'relic',entity:r,d:this.rangeTo(r)});
      items.push({kind:'ship',entity:{x:0,y:0},d:this.rangeTo({x:0,y:0})-30});
      return items.filter(i=>i.d<(range??140)).sort((a,b)=>a.d-b.d)[0]||null;
    }
    // Keep expedition timers on active play time while limiting physics catch-up to six ticks.
    frameTime(seconds){
      if(this.paused||!Number.isFinite(seconds)||seconds<=0)return 0;
      const physics=Math.min(.1,seconds);
      if(!this.state.training&&seconds>physics){
        // Only the excess is skipped by tick(). Charging uses expedition time.
        this.state.time+=seconds-physics;
        this.chargeFromSolar(seconds-physics);
      }
      return physics;
    }
    flyToPlanet(id){
      const p=PLANETS.find(q=>q.id===id);
      if(!p||this.paused||this.travel||this.flight||this.state.mode!=='space')return {ok:false,reason:'우주 비행 중 행성을 선택하세요.'};
      const access=this.planetAccess(id);
      if(!access.ok)return access;
      const approach={x:p.x,y:p.y,z:0,planet:id};
      if(!this.state.training)this.velocity={x:0,y:0,z:0};
      this.moveTarget=this.state.training?approach:flightRoute(this.state.ship,approach);
      return {ok:true};
    }
    tick(dt,input={}){
      if(this.paused)return;
      dt=clamp(dt,0,.05);const s=this.state;s.time+=dt;this.pulse+=dt;
      if(s.salvage.hp===0&&s.time-s.salvage.minedAt>=ORE_RETURN)s.salvage.hp=ORE_HP;
      if(this.probeCinematic){s.probeQuest.age+=dt;const limit=s.probeQuest.stage==='repairing'?PROBE.repairDuration:PROBE.failureDuration;if(s.probeQuest.age>=limit)this.finishProbeScene();return;}
      this.cooldown=Math.max(0,this.cooldown-dt);this.scanCooldown=Math.max(0,this.scanCooldown-dt);
      if(this.beam){const action=this.beam;action.life=Math.max(0,action.life-dt);if(!action.hit&&1-action.life/action.duration>=action.motion.impact){action.hit=true;this.applyToolImpact(action);}if(action.life<=0)this.beam=null;}
      if(this.assembly&&(this.assembly.age+=dt)>.55)this.assembly=null;
      if(this.scanRing){this.scanRing.age+=dt;if(this.scanRing.age>2)this.scanRing=null;}
      if(this.flight){this.flight.age+=dt;if(this.flight.age>=this.flight.duration)this.finishFlight();return;}
      if(this.travel){this.travel.age+=dt;if(this.travel.age>2.4)this.finishTravel();return;}
      if(this.solarCharge>0){this.solarCharge-=dt;if(this.solarCharge<=0){const charge=this.emergencyFuel();s.fuel=clamp(s.fuel+charge,0,100);this.emit('message',{text:'비상 태양광 충전 완료! 연료 +'+charge});this.emit('save');}}
      const actor=s.mode==='surface'?s.player:s.ship;
      const space=s.mode==='space';
      let dx=Number.isFinite(input.dx)?input.dx:(input.right?1:0)-(input.left?1:0),dy=Number.isFinite(input.dy)?input.dy:(input.down?1:0)-(input.up?1:0);
      let dz=space?Number(!!input.ascend)-Number(!!input.descend):0;
      if(Number.isFinite(input.yaw)){
        const c=Math.cos(input.yaw),sn=Math.sin(input.yaw);
        [dx,dy]=[dx*c-dy*sn,dx*sn+dy*c];
      }
      if(dx||dy||dz){this.moveTarget=null;this.pendingInteraction=null;this.miningTarget=null;}
      if(this.selectedBuild||(this.moveTarget&&!this.pendingInteraction))this.miningTarget=null;
      if(this.moveTarget&&!dx&&!dy){
        const via=this.moveTarget.via;
        const distance=space?siteDistance:dist;
        while(via?.length&&distance(actor,via.at(-1))<16){
          via.pop();
          if(space)this.velocity={x:0,y:0,z:0};
        }
        const aim=via?.length?via[via.length-1]:this.moveTarget;
        const destination=space&&PLANETS.find(p=>p.id===aim.planet);
        const lift=space&&Number.isFinite(aim.z)?aim.z-(actor.z||0):0;
        const d=Math.hypot(aim.x-actor.x,aim.y-actor.y,lift);
        if(d>(destination?destination.r+70:7)){dx=(aim.x-actor.x)/d;dy=(aim.y-actor.y)/d;dz=lift/d;}else{
          if(space){
            this.velocity={x:0,y:0,z:0};
            if(aim.site){
              const site=aim.site===ORE.id?ORE:WRECK;
              actor.angle=Math.atan2(site.y-actor.y,site.x-actor.x);
              this.emit('message',{text:site===ORE?'소행성 도착 · 곡괭이로 철광석을 채굴하세요.':'새벽호 도착 · 선내를 조사하세요.'});
            }
            if(destination)this.emit('message',{text:destination.name+' 궤도 도착 · 착륙을 선택하세요.'});
          }
          if(this.moveTarget.survey&&this.waypoint?.rare===this.moveTarget.survey){
            const c=this.rareTarget();
            this.emit('message',{text:c&&this.rangeTo(c)<this.shipInfo().radius?'희귀 신호 포착! 스캔한 뒤 도감을 열어 보세요.':'신호 쪽으로 조금 더 가까이 이동해 보세요.'});
          }
          this.moveTarget=null;
        }
      }
      const len=Math.hypot(dx,dy,dz),moving=len>.01;
      if(this.motionMode!==s.mode){this.motionMode=s.mode;this.velocity={x:0,y:0,z:0};this.pendingInteraction=null;this.waypoint=null;}
      if(!space&&input.jump&&!this.jumpHeld)this.jump();
      this.jumpHeld=!!input.jump;
      const tier=s.training?0:s.progression.shipTier;
      const speed=s.mode==='surface'?(input.run?218:144)*surfaceSpeedMultiplier(this.planet()):(s.fuel>0?(input.run?540:250)*speedFor(tier,s.training?0:s.shipParts.engine):95);
      const response=1-Math.exp(-dt*(space?6:s.air?(moving?6:1.8):15));
      this.velocity.x+=((moving?dx/len*speed:0)-this.velocity.x)*response;
      this.velocity.y+=((moving?dy/len*speed:0)-this.velocity.y)*response;
      if(space)this.velocity.z+=((moving?dz/len*speed:0)-this.velocity.z)*response;
      if(Math.hypot(this.velocity.x,this.velocity.y)<.2&&!moving){this.velocity.x=0;this.velocity.y=0;}
      if(space){
        actor.x=clamp(actor.x+this.velocity.x*dt,-2300,2300);
        actor.y=clamp(actor.y+this.velocity.y*dt,-2300,2300);
      }else Physics.move(this,dt,WORLD_LIMIT);
      if(dx||dy){const difference=Math.atan2(Math.sin(Math.atan2(dy,dx)-actor.angle),Math.cos(Math.atan2(dy,dx)-actor.angle));actor.angle+=difference*(1-Math.exp(-dt*13));}
      if(space){
        if(!moving&&Math.abs(this.velocity.z)<.2)this.velocity.z=0;
        actor.z=clamp((actor.z||0)+this.velocity.z*dt,-SPACE_CEILING,SPACE_CEILING);
        if(Math.abs(actor.z)===SPACE_CEILING)this.velocity.z=0;
        // Slide across the flight boundary instead of crossing a planet or auto-landing.
        for(const p of PLANETS){
          if(orbitDistance(actor,p)>=24)continue;
          const nx=actor.x-p.x,ny=actor.y-p.y,nz=actor.z,d=Math.hypot(nx,ny,nz);
          const normal=d?[nx/d,ny/d,nz/d]:[0,1,0],v=this.velocity;
          const inward=Math.min(0,v.x*normal[0]+v.y*normal[1]+v.z*normal[2]);
          for(const [i,axis] of ['x','y','z'].entries()){
            actor[axis]=(p[axis]||0)+normal[i]*(p.r+24);
            v[axis]-=normal[i]*inward;
          }
          if(this.moveTarget){this.moveTarget=null;this.emit('message',{text:p.name+' 궤도예요. 상승하거나 방향을 바꾸세요.'});}
        }
      }
      this.moving=Math.hypot(this.velocity.x,this.velocity.y,this.velocity.z)>2;this.boosting=this.moving&&!!input.run&&(!space||s.fuel>0);
      if(space){
        const saving=this.boosting&&!s.training?SHIELD.savings[s.salvage.shield]:0;
        const burn=this.boosting?.8*(1-saving/100):.28;
        if(this.moving)s.fuel=clamp(s.fuel-dt*burn*(warpFor(tier,s.training?0:s.shipParts.recycler)/18),0,100);
      }
      if(s.mode==='surface'){
        const w=this.world(),p=s.player;
        for(const c of w.creatures){
          const follow=s.companion===c.id,near=this.rangeTo(c)<160;
          const tx=follow?p.x-Math.cos(p.angle)*72:c.homeX+Math.sin(s.time*.18+c.phase)*35;
          const ty=follow?p.y-Math.sin(p.angle)*72:c.homeY+Math.cos(s.time*.14+c.phase)*25;
          const f=1-Math.exp(-dt*(follow?3:near?.7:1.8));
          this.field.animal(c,tx,ty,f,dt);
        }
        if(this.pendingInteraction){
          const target=[...w.nodes,...w.creatures,...w.buildings,...w.relics,...(this.trainingNpc()?[this.trainingNpc()]:[]),...this.questEntities()].find(n=>n.id===this.pendingInteraction);
          if(!target||(target.hp!==undefined&&target.hp<=0)){this.pendingInteraction=null;this.moveTarget=null;}
          else if(!s.air&&this.rangeTo(target)<110&&this.cooldown<=0){
            const recipe=this.moveTarget?.recipe;
            this.pendingInteraction=null;this.moveTarget=null;this.velocity.x=this.velocity.y=0;
            this.interact(target.id,recipe);
          }else if(!this.moveTarget?.via?.length){
            this.moveTarget??={};
            this.moveTarget.x=target.x;this.moveTarget.y=target.y;
          }
        }
        for(const n of w.nodes)if(n.hp<=0&&s.time>=n.respawnAt)n.hp=n.maxHp;
        const safe=this.rangeTo({x:0,y:0})<180||w.buildings.some(b=>b.type==='habitat'&&this.rangeTo(b)<150);
        s.oxygen=s.training?100:clamp(s.oxygen+dt*(safe?15:-this.planet().oxygen*(1-this.oxygenSaving()/100)*(input.run?1.6:1)),0,100);
        this.chargeFromSolar(dt);
        if(s.oxygen<=0){s.player.x=90;s.player.y=90;s.player.z=0;delete s.air;this.velocity={x:0,y:0,z:0};Physics.reset(this);s.oxygen=100;this.moveTarget=null;this.pendingInteraction=null;this.miningTarget=null;this.beam=null;this.emit('message',{text:'산소가 부족해 우주선으로 긴급 귀환했어요. 자원은 안전합니다.',error:true});this.emit('save');}
      }else{s.oxygen=100;}
      if(!input.interact)this.waitForRelease=false;
      else if(!this.waitForRelease&&!this.pendingInteraction&&!this.selectedBuild&&this.cooldown<=0){const n=this.nearest();if(n?.kind==='node'||n?.kind==='ore')this.interact();}
    }
    addResource(type,amount){this.state.inventory[type]+=amount;this.state.stats.collected[type]+=amount;}
    interact(targetId,recipe){
      if(this.paused||this.travel||this.flight||this.probeCinematic||this.cooldown>0)return{ok:false,reason:'잠시 기다려주세요.'};
      if(this.selectedBuild){
        if(targetId)return{ok:false,reason:'건설 위치를 먼저 확정하세요.'};
        return this.placeSelected();
      }
      if(!targetId&&this.pendingInteraction&&this.gatherFocus())return{ok:false,reason:'채집 지점으로 이동 중입니다.'};
      let n=this.nearest();
      if(['lumi-field','lumi-probe'].includes(targetId)){const entity=this.questEntities().find(e=>e.id===targetId);if(!entity||this.rangeTo(entity)>=160)return{ok:false,reason:'대상 가까이로 이동하세요.'};n={kind:targetId==='lumi-field'?'npc':'probe',entity};}
      if(targetId==='training-instructor'){
        const npc=this.trainingNpc();if(!npc||this.rangeTo(npc)>=160)return{ok:false,reason:'교관 가까이로 이동하세요.'};
        n={kind:'npc',entity:npc};
      }
      if(targetId&&!['training-instructor','lumi-field','lumi-probe'].includes(targetId)&&this.state.mode==='surface'){
        const w=this.world(),target=[...w.nodes.filter(n=>n.hp>0).map(entity=>({kind:'node',entity})),...w.creatures.map(entity=>({kind:'creature',entity})),...w.buildings.map(entity=>({kind:'building',entity})),...w.relics.map(entity=>({kind:'relic',entity}))].find(v=>v.entity.id===targetId);
        if(target&&this.rangeTo(target.entity)<160)n=target;else return{ok:false,reason:'더 가까이 이동하세요.'};
      }
      if(!n){this.emit('message',{text:this.state.mode==='surface'?'자원이나 생명체 가까이에서 E를 눌러주세요.':'행성 가까이로 비행하거나 M으로 항로를 설정하세요.'});return{ok:false,reason:'주변에 상호작용할 대상이 없습니다.'};}
      if(n.kind!=='node')this.miningTarget=null;
      if(n.kind==='npc'){this.collectStarterTools();this.emit(n.entity.id==='lumi-field'?'probe-menu':'instructor');return{ok:true,type:n.entity.id==='lumi-field'?'probe':'instructor'};}
      if(n.kind==='probe'){this.emit('probe-menu');return{ok:true,type:'probe'};}
      if(n.kind==='ore')return this.mineAsteroid();
      if(n.kind==='wreck'){
        this.emit('wreck');return {ok:true,type:'wreck'};
      }
      if(n.kind==='planet')return this.land(n.entity.id);
      if(n.kind==='node'){
        const locked=this.trainingGate(1,'루미에게 먼저 인사해 주세요. 목표 표시를 따라 접수대로 가세요.');if(locked)return locked;
        const node=n.entity,required=RESOURCE_TOOLS[node.type];
        this.miningTarget=node;this.waitForRelease=false;
        if(!this.state.tools.includes(required)||this.state.equippedTool!==required){const owned=this.state.tools.includes(required),reason=RESOURCE_NAMES[node.type]+'은 '+TOOLS[required].name+'로만 부술 수 있어요. '+(owned?TOOLS[required].key+' 키로 장착하세요.':'루미나 우주선에서 도구를 받으세요.');this.cooldown=.55;this.emit('message',{text:reason,error:true});return{ok:false,reason,requiredTool:required};}
        const blocked=this.harvestLimit(node,required);
        if(blocked)return blocked;
        const motion={...this.motion[required]};this.cooldown=motion.duration+.06;this.state.player.angle=Math.atan2(node.y-this.state.player.y,node.x-this.state.player.x);
        this.beam={x:node.x,y:node.y,nodeId:node.id,planet:this.state.planet,life:motion.duration,duration:motion.duration,tool:required,motion,hit:false};
        return{ok:true,type:'mine',phase:'windup',resource:node.type,remaining:node.hp};
      }
      if(n.kind==='creature')return this.befriend(n.entity);
      if(n.kind==='ship')return this.launch();
      if(n.kind==='building'){
        const menu={id:n.entity.id};
        if(n.entity.type==='workbench'&&typeof recipe==='string'&&Object.hasOwn(TOOLS,recipe))menu.recipe=recipe;
        this.emit('building-menu',menu);return{ok:true,type:'building'};
      }
      if(n.kind==='relic'){
        const r=n.entity;
        if(!this.state.relics.includes(r.id))return this.studyRelic(r.id);
        if(this.relicAction(r.id)==='signal'){
          this.emit('signal-puzzle',{id:r.id});return{ok:true,type:'signal'};
        }
        // Reading an archive must not advance the beacon or re-award the discovery.
        this.emit('relic-story',{...this.relicRecord(r),revisit:true});
        return{ok:true,type:'relic-record',id:r.id};
      }
      return{ok:false};
    }
    harvestLimit(node,tool){
      const s=this.state,amount=RESOURCE_STATS[node.type].yield+TOOL_TIERS[s.training?0:s.toolTiers[tool]].bonus;
      if(s.inventory[node.type]+amount<=99999)return null;
      const reason='가방에 '+RESOURCE_NAMES[node.type]+' '+amount+'개가 들어갈 자리를 비워 주세요.';
      this.waitForRelease=true;this.emit('message',{text:reason,error:true});
      return {ok:false,reason};
    }
    applyToolImpact(action){
        if(action.site===ORE.id)return this.hitAsteroid(action);
        if(this.paused||this.beam!==action||!action.hit||action.resolved)return;
        if(this.state.mode!=='surface'||this.flight||this.state.planet!==action.planet||!this.state.tools.includes(action.tool)||this.state.equippedTool!==action.tool)return;
        const node=this.world().nodes.find(n=>n.id===action.nodeId);
        if(!node||node.hp<=0||this.rangeTo(node)>=160||this.harvestLimit(node,action.tool))return;
        action.resolved=true;
        const grade=TOOL_TIERS[this.state.training?0:this.state.toolTiers[action.tool]];
        node.hp=Math.max(0,node.hp-grade.power);
        const nodeColor=node.type==='crystal'?'#bccfff':node.type==='biomass'?'#c3f379':'#cad9df',broken=node.hp<=0;
        this.emit('effect',{kind:'mine',x:node.x,y:node.y,color:nodeColor,nodeType:node.type,remaining:node.hp,maxHp:node.maxHp,broken});
        if(broken){
          if(this.miningTarget===node)this.miningTarget=null;
          this.waitForRelease=true;
          const amount=RESOURCE_STATS[node.type].yield+grade.bonus;
          this.addResource(node.type,amount);this.state.stats.mined++;
          this.awardXp(XP_REWARDS.mine,'자원 채집');node.respawnAt=this.state.time+150;
          const q=this.surveyStatus(),matched=q?.phase==='surface'&&q.planet.id===this.state.planet&&q.resource===node.type;
          if(matched)this.state.survey.phase='analysis';
          this.emit('message',{text:RESOURCE_NAMES[node.type]+' +'+amount+(matched?' · 대조 표본 확보! 집이나 우주선에서 분석하세요.':'')});
          this.emit('effect',{kind:'break',x:node.x,y:node.y,color:nodeColor,nodeType:node.type,maxHp:node.maxHp});
          this.emit('effect',{kind:'collect',x:node.x,y:node.y,color:this.planet().accent,label:'+'+amount+' '+RESOURCE_NAMES[node.type]});
          this.emit('save');
        }
    }
    discover(id,announce=true){
      if(this.waypoint?.rare===id){this.waypoint=null;this.markSignal();}
      if(this.state.discovered.includes(id))return false;this.state.discovered.push(id);this.awardXp(XP_REWARDS.discover,'새 생명체 발견');if(announce)this.emit('discovery',{species:id});this.emit('save');return true;}
    befriend(c){
      const first=!this.state.met.includes(c.species),sp=SPECIES[c.species];this.discover(c.species,false);
      if(first){this.state.met.push(c.species);this.awardXp(XP_REWARDS.befriend,'첫 교류');for(const [r,v]of Object.entries(sp.gift))this.addResource(r,v);}
      this.cooldown=.8;this.emit('dialogue',{species:c.species,id:c.id,first});this.emit('save');return{ok:true,type:'friend',species:c.species,first};
    }
    careForCreature(id,action){
      if(this.paused||this.travel||this.flight||this.probeCinematic||this.state.mode!=='surface')return{ok:false,reason:'탐험 중에 교류할 수 있어요.'};
      const s=this.state,c=this.world().creatures.find(v=>v.id===id);
      if(!c||this.rangeTo(c)>160)return{ok:false,reason:'친구에게 더 가까이 다가가세요.'};
      if(!s.met.includes(c.species))return{ok:false,reason:'먼저 친구에게 인사해 주세요.'};
      const sp=SPECIES[c.species],bond=s.friendship[c.species]||0;
      if(action==='follow'){
        if(bond<2)return{ok:false,reason:'쓰다듬거나 먹이를 나누어 친밀도 2를 만들어 주세요.'};
        s.companion=s.companion===id?null:id;
        this.emit('message',{text:s.companion?sp.name+'이 함께 탐험합니다.':sp.name+'이 주변을 자유롭게 돌아다닙니다.'});
      }else if(action==='guide'){
        if(bond<2)return{ok:false,reason:'친밀도 2부터 길을 물어볼 수 있어요.'};
        const targets=this.world().relics.filter(r=>!s.relics.includes(r.id));
        const target=targets.sort((a,b)=>this.rangeTo(a)-this.rangeTo(b))[0];
        if(!target)return{ok:false,reason:'이 행성의 유적을 모두 발견했어요!'};
        this.waypoint={x:target.x,y:target.y,label:target.name};
        this.emit('message',{text:sp.name+'이 '+target.name+'의 방향을 알려줬어요. 목표 표시를 따라가세요.'});
        this.emit('effect',{kind:'scan',x:c.x,y:c.y});
      }else if(action==='pet'||action==='feed'){
        if(action==='pet'&&s.creatureCare[c.species]!==undefined&&s.time-s.creatureCare[c.species]<10)return{ok:false,reason:'조금 뒤 다시 쓰다듬어 주세요 · '+Math.ceil(10-(s.time-s.creatureCare[c.species]))+'초'};
        if(bond>=3)return{ok:false,reason:'이미 가장 친한 친구예요. 함께 탐험해 보세요!'};
        if(action==='feed'&&s.inventory.biomass<2)return{ok:false,reason:'먹이를 나누려면 식물 2개가 필요해요.'};
        if(action==='feed')s.inventory.biomass-=2;
        s.friendship[c.species]=Math.min(3,bond+1);if(action==='pet')s.creatureCare[c.species]=s.time;
        this.emit('effect',{kind:'friend',x:c.x,y:c.y,color:sp.color});
        this.emit('message',{text:sp.name+(action==='feed'?'과 먹이를 나눴어요.':'을 쓰다듬었어요.')+' 친밀도 '+s.friendship[c.species]+' / 3'});
      }else return{ok:false,reason:'알 수 없는 교류예요.'};
      this.emit('save');return{ok:true,bond:s.friendship[c.species]||0,companion:s.companion};
    }
    productionOptions(){
      const s=this.state,p=this.planet();
      if(s.training||s.mode!=='surface')return [];
      const friend=this.world().creatures.find(c=>c.id===s.companion);
      const helper=localHelper(s,p,friend?.species);
      return Object.keys(RESOURCE_NAMES).filter(r=>localResource(p,r)).map(resource=>{
        const tool=RESOURCE_TOOLS[resource];
        return {resource,tool,owned:s.tools.includes(tool),helper,amount:productionAmount(resource,helper)};
      });
    }
    // Prefer a full crate, then the next batch due, then the nearest idle house.
    productionRoute(planetId){
      const s=this.state;
      if(s.training||!s.visited.includes(planetId))return null;
      let best=null,ready=0;
      for(const house of s.worlds[planetId]?.buildings||[]){
        if(house.type!=='habitat')continue;
        const job=productionStatus(house,s.time),wait=job?.remaining??Infinity;
        if(job?.ready)ready++;
        if(!best||wait<best.wait||(wait===best.wait&&this.rangeTo(house)<this.rangeTo(best.house)))best={house,job,wait};
      }
      return best&&{house:best.house,job:best.job,ready};
    }
    useBuilding(id,action,choice){
      if(this.paused||this.travel||this.flight||this.probeCinematic||this.state.mode!=='surface')return{ok:false,reason:'탐험 중에 사용할 수 있어요.'};
      const s=this.state,b=this.world().buildings.find(v=>v.id===id);
      if(!b||this.rangeTo(b)>180)return{ok:false,reason:'건물 가까이로 이동하세요.'};
      if(action==='produce'||action==='claim'){
        if(s.training||b.type!=='habitat'||this.selectedBuild||this.beam)return{ok:false,reason:'탐험 중 집에서 생산 설비를 사용하세요.'};
        const job=productionStatus(b,s.time);
        if(action==='produce'){
          if(job)return{ok:false,reason:'먼저 이 집의 생산품을 수령하세요.'};
          const plan=this.productionOptions().find(o=>o.resource===choice);
          if(!plan)return{ok:false,reason:'이 행성에서 생산할 수 없는 재료예요.'};
          if(!plan.owned||s.equippedTool!==plan.tool)return{ok:false,reason:TOOLS[plan.tool].name+' 장착이 필요해요.'};
          b.production={resource:choice,startedAt:s.time,helper:plan.helper};
          this.emit('message',{text:RESOURCE_NAMES[choice]+' '+plan.amount+'개 생산 시작 · '+PRODUCTION_SECONDS+'초 후 집에서 수령하세요.'});
        }else{
          if(!job?.ready)return{ok:false,reason:'아직 수령할 생산품이 없어요.'};
          if(s.inventory[job.resource]+job.amount>99999)return{ok:false,reason:'가방에 공간이 부족해요. 생산품은 집에 보관됩니다.'};
          delete b.production;
          this.addResource(job.resource,job.amount);
          const label=RESOURCE_NAMES[job.resource]+' +'+job.amount;
          this.emit('effect',{kind:'collect',x:b.x,y:b.y-45,color:this.planet().accent,label});
          this.emit('message',{text:'기지 생산품 수령 · '+label});
        }
      }else if(action==='exhibit'){
        const theme=choice;
        if(s.training||b.type!=='habitat'||this.selectedBuild||this.beam)return{ok:false,reason:'탐험 중 집에서 전시를 선택해 주세요.'};
        const status=exhibitStatus(s,theme);
        if(theme!==null&&!status?.ready)return{ok:false,reason:theme===STAR_GARDEN.id?'별빛 신호를 모두 복원하고 희귀 친구 다섯에게 인사하세요.':'행성의 기본 친구에게 모두 인사해 주세요.'};
        if((b.exhibit??null)===theme)return{ok:false,reason:'이미 선택한 전시예요.'};
        if(theme===null)delete b.exhibit;
        else{
          b.exhibit=theme;
          this.emit('effect',{kind:'friend',x:b.x,y:b.y-65,color:status.planet.accent});
        }
        this.emit('message',{text:status?status.planet.name+' 전시를 켰어요.':'생태 전시를 껐어요.'});
      }else if(action==='upgrade'){
        if(b.type==='workbench')return{ok:false,reason:'제작대 업그레이드는 아직 준비 중이에요.'};
        if(b.level===2)return{ok:false,reason:'이미 업그레이드한 건물이에요.'};
        if(s.inventory.iron<6||s.inventory.crystal<4)return{ok:false,reason:'철광석 6개와 수정 4개가 필요해요.'};
        s.inventory.iron-=6;s.inventory.crystal-=4;b.level=2;
        this.emit('effect',{kind:'build',x:b.x,y:b.y,color:'#c3f379'});
        this.emit('message',{text:BUILDINGS[b.type].name+' Lv.2 · 설비를 업그레이드했어요.'});
      }else if(action==='lights'&&b.type==='habitat'){
        b.lit=b.lit===false;this.emit('message',{text:b.lit?'집의 조명을 켰어요.':'집의 조명을 껐어요.'});
      }else if(action==='rest'&&b.type==='habitat'){
        s.oxygen=100;if(b.level===2)s.fuel=clamp(s.fuel+10,0,100);
        this.emit('effect',{kind:'rest',x:b.x,y:b.y,color:'#b2f6da'});
        this.emit('message',{text:'집에서 숨을 골랐어요. 산소 100%'+(b.level===2?' · 연료 +10':'')});
      }else if(action==='charge'&&b.type==='solar'){
        this.emit('message',{text:'태양광 · '+this.solarReadout()});
      }else if(action==='scan'&&b.type==='beacon'){
        this.scanCooldown=0;const result=this.scan();
        if(!result.ok)return result;
        if(b.level===2)for(const c of this.world().creatures)this.discover(c.species);
        const target=this.beaconTarget(b);
        if(target)this.waypoint=target;
        this.emit('message',{text:target?'비콘 · '+target.label+' 위치를 표시했어요.':'이 행성의 모든 유적을 조사했어요.'});
      }else return{ok:false,reason:'이 건물에서 사용할 수 없는 기능이에요.'};
      this.emit('save');return{ok:true};
    }
    relicRecord(r){
      return {id:r.id,name:r.name,text:SOLAR_GLASS.records[r.id]||this.planet().name+'의 오래된 탐험가들은 별빛을 모아 길을 남겼습니다. 이 행성의 생명체들도 그 길을 기억하고 있어요.'};
    }
    studyRelic(id){
      if(this.paused||this.travel||this.flight||this.probeCinematic||this.state.mode!=='surface')return{ok:false,reason:'착륙 후 조사하세요.'};
      const r=this.world().relics.find(v=>v.id===id),s=this.state;
      if(!r||this.rangeTo(r)>160)return{ok:false,reason:'유적 가까이로 이동하세요.'};
      if(s.relics.includes(id)){this.emit('message',{text:'이미 조사한 '+r.name+'입니다. 다음 별빛 기록을 찾아보세요.'});return{ok:false,reason:'조사 완료'};}
      s.relics.push(id);this.awardXp(XP_REWARDS.relic,'유적 조사');this.addResource('crystal',5);this.addResource('iron',4);this.cooldown=.8;
      const guided=this.finishRelicWaypoint(r);
      this.emit('effect',{kind:'relic',x:r.x,y:r.y,color:this.planet().accent});
      this.emit('message',{text:r.name+' 조사 완료 · 수정 +5 · 철광석 +4'});
      this.emit('relic-story',{...this.relicRecord(r),guided});
      this.emit('save');return{ok:true,type:'relic',id};
    }
    rareTarget(){
      if(this.state.training||this.state.mode!=='surface')return null;
      return this.world().creatures.find(c=>SPECIES[c.species].home);
    }
    rareAction(c){
      if(this.state.discovered.includes(c.species))return 'meet';
      return this.rangeTo(c)<this.shipInfo().radius?'scan':'track';
    }
    gardenRoute(){
      const s=this.state,status=exhibitStatus(s,STAR_GARDEN.id);
      if(!status)return null;
      const {count,required,missing}=status;
      // In orbit s.planet is still the last landing site, even after a warp.
      const surface=s.mode==='surface',here=surface?s.planet:this.nearest()?.entity.id;
      const species=missing.find(id=>SPECIES[id].planet===here)||missing[0];
      let planet=SPECIES[species]?.planet;
      if(!species){
        const homes=PLANETS.filter(p=>s.visited.includes(p.id)&&s.worlds[p.id]?.buildings.some(b=>b.type==='habitat'));
        const displayed=homes.some(p=>s.worlds[p.id].buildings.some(b=>b.exhibit===STAR_GARDEN.id));
        planet=(homes.find(p=>p.id===here)||homes[0])?.id;
        if(!planet||displayed||surface&&planet===here)return {count,required,action:'exhibit'};
      }
      let action;
      if(!surface)action=planet===here?'land':'map';
      else if(planet!==here)action=this.rangeTo({x:0,y:0})>190?'return':'launch';
      else action=this.rareAction(this.rareTarget());
      return {count,required,species,planet,action};
    }
    seekRare(){
      const s=this.state,c=this.rareTarget();
      if(!c||this.paused||this.flight||this.travel||this.probeCinematic||this.selectedBuild||this.beam)
        return{ok:false,reason:'지표 탐험 중에 사용할 수 있어요.'};
      const action=this.rareAction(c);
      if(action==='meet')return{ok:this.approach(c.id),action};
      if(action==='scan')return{...this.scan(),action};
      // Walk to the edge of sensor range. Only a scan or real encounter records a species.
      const via=surfaceRoute(this.surface(),s.player,c,this.shipInfo().radius-110);
      if(!via.length)return{ok:false,reason:'서식지 근처로 직접 이동해서 스캔해 보세요.'};
      this.pendingInteraction=null;this.moveTarget={...via[0],via,survey:c.species};
      this.waypoint={x:c.homeX,y:c.homeY,label:'희귀 생명체',rare:c.species};
      this.emit('message',{text:'생명체 신호를 따라가요. 멈추면 스캔해 보세요.'});
      return{ok:true,action:'track'};
    }
    scan(){
      if(this.paused||this.travel||this.flight||this.probeCinematic)return{ok:false,reason:'탐험 중에 스캔할 수 있어요.'};
      const locked=this.trainingGate(2,'먼저 루미를 만나고 철광석 하나를 끝까지 채굴하세요.');if(locked)return locked;
      if(this.scanCooldown>0){this.emit('message',{text:'스캐너 충전 중 · '+Math.ceil(this.scanCooldown)+'초'});return{ok:false,reason:'스캐너 충전 중'};}
      const {radius,recharge}=this.shipInfo();
      this.scanCooldown=recharge;const pos=this.state.mode==='surface'?this.state.player:this.state.ship;this.scanRing={x:pos.x,y:pos.y,z:pos.z||0,age:0,radius};this.emit('effect',{kind:'scan',scanAction:true});
      if(this.state.mode==='space'){
        if(this.state.training){
          this.emit('message',{text:'행성 5개 감지. M 키로 성계 지도를 열어보세요.'});
          return {ok:true,planets:PLANETS.length};
        }
        const d=this.state.salvage;
        if(!d.scanned){d.scanned=true;this.emit('save');}
        const dock=this.shieldDock();
        if(dock){
          this.emit('message',{text:'성운석 보유 · '+dock.name+'에 착륙한 뒤 U로 보호막을 장착하세요.'});
          return {ok:true,planets:PLANETS.length,planet:dock.id};
        }
        const site=this.orbitObjective();
        if(PLANETS.includes(site)){
          const q=this.surveyStatus();
          this.emit('message',{text:site.name+' · '+(q.phase==='analysis'?'착륙 후 표본 분석':'광맥 조사 · '+RESOURCE_NAMES[q.resource]+' 채집')});
          return {ok:true,planets:PLANETS.length,planet:site.id};
        }
        const prefix=d.minedAt===null?'조난 신호 포착! ':site===ORE&&rareVein(this.state)?'성운석 발견 · ':'';
        this.emit('message',{text:prefix+site.name+' · '+Math.round(siteDistance(pos,site))+' m · 표지를 누르면 접근해요.'});
        return {ok:true,planets:PLANETS.length,site:site.id};
      }
      const nearby=this.world().creatures.filter(c=>this.rangeTo(c)<radius);let found=0;for(const c of nearby)if(this.discover(c.species))found++;
      const nodes=this.world().nodes.filter(n=>n.hp>0&&this.rangeTo(n)<radius).length;
      this.emit('message',{text:'스캔 완료 · 자원 '+nodes+'곳 · 생명체 '+nearby.length+'마리'+(found?' · 새 도감 +'+found:'')});return{ok:true,radius,nodes,creatures:nearby.length,discovered:found};
    }
    canAfford(type){return!!BUILDINGS[type]&&Object.entries(BUILDINGS[type].cost).every(([r,n])=>this.state.inventory[r]>=n);}
    get selectedBuild(){return this._selectedBuild;}
    set selectedBuild(type){
      this._selectedBuild=type;
      this.buildAim=null;
      // A queued approach must never turn into a build confirmation on arrival.
      if(type&&this.pendingInteraction)this.pendingInteraction=this.moveTarget=null;
    }
    get buildSite(){
      if(this.buildAim)return this.buildAim;
      const a=this.state.player;
      return {x:a.x+Math.cos(a.angle)*105,y:a.y+Math.sin(a.angle)*105};
    }
    placeSelected(){
      const {x,y}=this.buildSite;
      return this.build(this.selectedBuild,x,y);
    }
    canPlace(type,x,y){
      if(this.state.air)return{ok:false,reason:'착지한 뒤에 건설하세요.'};
      if(this.flight||this.probeCinematic)return{ok:false,reason:'연출이 끝나면 건설할 수 있어요.'};
      if(this.state.mode!=='surface')return{ok:false,reason:'행성에 착륙한 뒤 건설하세요.'};
      if(this.state.training){
        if(this.trainingStep<3)return{ok:false,reason:'채굴과 스캔을 마치면 건설 연습이 열려요.'};
        if(type!=='habitat')return{ok:false,reason:'훈련에서는 탐험가의 집을 먼저 지어보세요.'};
        if(x<270||x>640||y<410||y>585)return{ok:false,reason:'금색 테두리 안의 건설 연습장에 지어주세요.'};
      }
      const def=BUILDINGS[type];if(!def||!Number.isFinite(x)||!Number.isFinite(y))return{ok:false,reason:'건물을 선택하세요.'};
      if(!this.canAfford(type))return{ok:false,reason:'자원이 부족해요. 비용을 확인하고 더 모아주세요.'};
      if(this.world().buildings.length>=80)return{ok:false,reason:'이 행성에는 건물을 80개까지 지을 수 있어요.'};
      if(Math.abs(x)>WORLD_LIMIT-100||Math.abs(y)>WORLD_LIMIT-100)return{ok:false,reason:'행성의 가장자리에는 건설할 수 없어요.'};
      if(this.rangeTo({x,y})>260)return{ok:false,reason:'조금 더 가까이 이동해서 건설하세요.'};
      if(!this.state.training&&this.state.planet==='verdant'&&this.questEntities().some(e=>dist({x,y},e)<110))return{ok:false,reason:'루미와 탐사기 주변 공간을 비워주세요.'};
      if(dist({x,y},{x:0,y:0})<165)return{ok:false,reason:'우주선 착륙 공간을 조금 비워주세요.'};
      if(this.world().buildings.some(b=>dist(b,{x,y})<def.radius+BUILDINGS[b.type].radius+30))return{ok:false,reason:'다른 건물과 조금 떨어진 곳을 선택하세요.'};
      if(this.world().nodes.some(n=>n.hp>0&&dist(n,{x,y})<def.radius+18))return{ok:false,reason:'이 자리를 먼저 채굴하거나 빈 땅을 선택하세요.'};
      return{ok:true};
    }
    build(type,x,y){
      if(this.paused||this.travel||this.flight||this.probeCinematic)return{ok:false,reason:'탐험 중에 건설할 수 있어요.'};
      const result=this.canPlace(type,x,y);if(!result.ok){this.emit('message',{text:result.reason,error:true});return result;}
      for(const[r,n]of Object.entries(BUILDINGS[type].cost))this.state.inventory[r]-=n;
      this.world().buildings.push({id:'building-'+Math.round(this.state.time*1000)+'-'+this.world().buildings.length,type,x,y});this.state.stats.buildings++;
      this.assembly={x,y,age:0};this.awardXp(XP_REWARDS.build,'기지 건설');
      this.emit('effect',{kind:'build',x,y,color:'#c3f379',buildingType:type});this.emit('message',{text:BUILDINGS[type].name+' 완성! 이곳이 당신의 새로운 보금자리예요.'});this.selectedBuild=null;this.emit('save');return{ok:true,type};
    }
    launch(){
      if(this.paused||this.travel||this.flight||this.probeCinematic)return{ok:false,reason:'잠시 기다려주세요.'};
      if(this.state.mode==='space')return this.land();
      if(this.state.air){
        const reason='착지한 뒤에 우주선에 탑승하세요.';
        this.emit('message',{text:reason});return{ok:false,reason};
      }
      const locked=this.trainingGate(5,'집을 짓고 생명체에게 인사하면 비행 훈련이 열려요.');if(locked)return locked;
      if(this.rangeTo({x:0,y:0})>190){this.returnToShip();this.emit('message',{text:'우주선으로 이동합니다. 도착하면 F를 눌러 이륙하세요.'});return{ok:false,reason:'우주선으로 이동 중'};}
      this.startFlight('launch');return{ok:true,phase:'launching'};
    }
    land(id){
      if(this.paused||this.travel||this.flight||this.probeCinematic)return{ok:false,reason:'잠시 기다려주세요.'};
      if(this.state.mode!=='space')return{ok:false,reason:'이미 행성에 착륙해 있어요.'};
      const target=id?PLANETS.find(p=>p.id===id):this.nearest()?.entity;
      if(!target||!PLANETS.includes(target)||orbitDistance(this.state.ship,target)>105){this.emit('message',{text:'행성에 더 가까이 다가가거나 M으로 항로를 설정하세요.'});return{ok:false,reason:'착륙 범위 밖입니다.'};}
      const access=this.planetAccess(target.id);if(!access.ok){this.emit('message',{text:access.reason,error:true});return access;}
      this.state.planet=target.id;this.state.mode='surface';this.state.player={x:90,y:100,z:0,angle:0};this.state.oxygen=100;this.ensureWorld(target.id);this.moveTarget=null;
      this.startFlight('land');return{ok:true,phase:'landing',planet:target.id};
    }
    startFlight(kind){
      const motion={...this.motion[kind]};this.state.flight={kind,planet:this.state.planet,age:0,duration:motion.duration,motion};this.moveTarget=null;this.pendingInteraction=null;this.miningTarget=null;this.selectedBuild=null;this.waypoint=null;this.beam=null;this.velocity={x:0,y:0,z:0};this.moving=false;this.boosting=false;
      Physics.reset(this);
      this.emit('flight-start',{kind});this.emit('save');
    }
    finishFlight(){
      if(!this.flight)return;const {kind}=this.flight,p=this.planet();this.state.flight=null;this.state.oxygen=100;
      if(kind==='launch'){this.state.mode='space';this.state.ship={x:p.x,y:p.y+p.r+155,angle:-Math.PI/2,z:0,altitude:0};this.emit('message',{text:'이륙 완료! 드래그로 둘러보고 행성을 눌러 접근하세요. 지도에서 워프할 수도 있어요.'});}
      else{if(!this.state.visited.includes(p.id)){this.state.visited.push(p.id);this.awardXp(XP_REWARDS.planet,'새 행성 착륙');this.emit('planet-discovery',{planet:p.id});}this.emit('message',{text:p.name+'에 착륙했어요. 새로운 탐험을 시작하세요!'});}
      this.motionMode=this.state.mode;
      if(kind==='land'){
        this.markSignal();
        if(!this.state.training&&this.state.salvage.nebula)this.emit('message',{text:'우주선 강화(U)에서 성운석으로 보호막을 장착할 수 있어요.'});
      }
      this.emit(kind);this.emit('save');
    }
    warp(id){
      if(this.paused||this.travel||this.flight||this.probeCinematic)return{ok:false,reason:'잠시 기다려주세요.'};
      const target=PLANETS.find(p=>p.id===id);if(!target)return{ok:false,reason:'알 수 없는 행성이에요.'};
      if(this.state.mode!=='space')return{ok:false,reason:'우주선에서 이륙한 뒤 항로를 설정하세요.'};
      const access=this.planetAccess(id);if(!access.ok){this.emit('message',{text:access.reason,error:true});return access;}
      const cost=this.shipInfo().warpCost;
      if(this.state.fuel<cost){this.emit('message',{text:'연료가 '+cost+' 필요해요. 연료 합성 또는 비상 충전을 이용하세요.',error:true});return{ok:false,reason:'연료 부족'};}
      this.beam=null;this.velocity={x:0,y:0,z:0};this.moving=this.boosting=false;this.state.fuel-=cost;this.state.stats.travel++;this.travel={planet:id,age:0};this.moveTarget=null;this.emit('save');this.emit('effect',{kind:'warp'});this.emit('message',{text:target.name+' 궤도로 이동 중…'});return{ok:true,planet:id,cost};
    }
    finishTravel(){if(!this.travel)return;const target=PLANETS.find(p=>p.id===this.travel.planet);this.state.ship={x:target.x,y:target.y+target.r+65,angle:-Math.PI/2,z:0,altitude:0};this.travel=null;this.emit('message',{text:target.name+' 궤도 도착. E 또는 착륙 버튼을 눌러주세요.'});this.emit('save');}
    refuel(){
      if(this.paused||this.travel||this.flight||this.probeCinematic)return{ok:false,reason:'잠시 기다려주세요.'};
      if(this.state.fuel>=99){this.emit('message',{text:'연료가 충분해요!'});return{ok:false,reason:'연료 가득'};}
      if(this.solarCharge>0)return{ok:false,reason:'비상 충전 중'};
      if(this.state.inventory.biomass>=3){this.state.inventory.biomass-=3;this.state.fuel=clamp(this.state.fuel+40,0,100);this.emit('message',{text:'바이오 연료 합성 완료 · 연료 +40'});this.emit('save');return{ok:true,amount:40};}
      this.solarCharge=6;this.emit('message',{text:'식물이 부족해요. 6초 동안 비상 태양광 충전을 진행합니다.'});return{ok:true,emergency:true};
    }
    goals(){const s=this.state;return[{text:'철광석 12개, 식물 8개 모으기',done:s.stats.collected.iron>=12&&s.stats.collected.biomass>=8},{text:'나만의 집 한 채 짓기',done:Object.values(s.worlds).some(w=>w.buildings.some(b=>b.type==='habitat'))},{text:'낯선 생명체와 친구 되기',done:s.met.length>0},{text:'우주선을 타고 두 번째 행성 탐험',done:s.visited.length>=2}];}
    nearbyState(){return{shipParts:{...this.state.shipParts},shipStats:this.shipInfo(),signals:[...this.state.signals],oxygenSaving:this.oxygenSaving(),level:this.levelInfo(),shipTier:this.state.progression.shipTier,shipUpgrade:this.shipUpgradeStatus(),mode:this.state.mode,planet:this.planet().name,player:{...this.state.player},ship:{...this.state.ship},inventory:{...this.state.inventory},tools:[...this.state.tools],toolTiers:{...this.state.toolTiers},equippedTool:this.state.equippedTool,flight:this.flight?{...this.flight}:null,oxygen:Math.round(this.state.oxygen),fuel:Math.round(this.state.fuel),visited:[...this.state.visited],discovered:[...this.state.discovered],met:[...this.state.met],goals:this.goals(),nearby:this.state.mode==='surface'?{resources:this.world().nodes.filter(n=>n.hp>0&&this.rangeTo(n)<350).map(n=>({id:n.id,type:n.type,x:n.x,y:n.y,hp:n.hp})),creatures:this.world().creatures.filter(c=>this.rangeTo(c)<500).map(c=>({id:c.id,species:c.species,x:c.x,y:c.y})),buildings:this.world().buildings}:null};}
  }
  const exports={Game,solarRate,SHIELD,rareVein,ORE,WRECK,SITE_REACH,ORE_RETURN,ORE_HP,siteDistance,SPACE_CEILING,orbitDistance,PRODUCTION_SECONDS,HELPER_BONUS,productionStatus,SHIP_PARTS,STAR_GARDEN,exhibitStatus,SIGNALS,TOOL_TIERS,toolStats,MAX_LEVEL,XP_REWARDS,SHIP_TIERS,PLANET_TIERS,xpForLevel,levelProgress,PROBE,probePose,PLANETS,surfaceSpeedMultiplier,SPECIES,BUILDINGS,RESOURCE_NAMES,TOOLS,RESOURCE_TOOLS,FLIGHT_DURATION,SURFACE_MAP_SCALE,WORLD_LIMIT,TERRAIN_LIMIT,rand,clamp,dist};
  if(typeof module!=='undefined'&&module.exports)module.exports=exports;
  root.OrbitCore=exports;
})(typeof globalThis!=='undefined'?globalThis:this);
