import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,ORE,ORE_HP,PLANETS,XP_REWARDS,RESOURCE_TOOLS,dist}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
const reload=g=>new Game(parseMain(JSON.stringify(g.snapshot())));
function step(g,frames,input={}){
  for(let i=0;i<frames;i++)g.tick(1/60,input);
}
function pilot(){
  const g=new Game();
  g.collectStarterTools();
  const save=g.snapshot();
  delete save.survey; // v45, second fitting completed seconds ago
  save.time=15;
  save.salvage={scanned:true,hp:0,minedAt:10,rooms:['engine','radio','bridge'],shield:2,nebula:0};
  return save;
}
function gather(g,node){
  assert.ok(g.equipTool(RESOURCE_TOOLS[node.type]).ok);
  assert.ok(g.approach(node.id));
  for(let i=0;i<800&&g.pendingInteraction;i++)g.tick(1/60);
  assert.equal(g.beam?.nodeId,node.id);
  step(g,230,{interact:true});
  assert.equal(node.hp,0);
}
function arrive(g){
  for(let i=0;i<1900&&g.moveTarget;i++)g.tick(1/60);
  assert.equal(g.moveTarget,null);
}

test('second shield starts the same first survey as v45 saves without granting a reward',()=>{
  const old=pilot(),migrated=new Game(old);
  const fitting=new Game({...old,inventory:{iron:6},salvage:{...old.salvage,shield:1,nebula:1}});
  assert.equal(fitting.surveyStatus(),null);
  assert.ok(fitting.installShield(1).ok);
  assert.deepEqual(fitting.state.survey,{planet:'verdant',phase:'surface',completed:0});
  assert.deepEqual(reload(fitting).state.survey,migrated.state.survey);
  assert.deepEqual(migrated.state.inventory,old.inventory);
  assert.equal(migrated.state.progression.xp,0);
  assert.equal(migrated.state.salvage.hp,0);
  assert.equal(migrated.surveyNode().type,'iron');
  const bad={completed:1,planet:'prisma',phase:'analysis'};
  for(const survey of [bad,{...bad,planet:'constructor'},{...bad,planet:'verdant',completed:-1},
    {...bad,planet:'verdant',completed:1.5},{...bad,planet:'verdant',phase:'reward'}]){
    assert.deepEqual(new Game({...old,survey}).state.survey,migrated.state.survey);
  }
  for(const data of [{...old,training:true},{...old,salvage:{...old.salvage,shield:1}},
      {...old,salvage:{...old.salvage,rooms:['bridge']}}]){
    const g=new Game({...data,survey:{phase:'analysis',planet:'verdant',completed:0}});
    assert.equal(g.surveyStatus(),null);
    assert.equal(g.analyseSurvey(0).ok,false);
  }
});

test('a real final strike on the designated planet is required, even after a reload',()=>{
  const g=new Game(pilot());
  g.addResource('iron',60);
  gather(g,g.world().nodes[4]); // wrong mineral
  assert.equal(g.state.survey.phase,'surface');
  g.state.planet='solara';g.state.visited.push('solara');
  assert.equal(g.surveyNode(),null);
  gather(g,g.world().nodes[0]); // right mineral on the wrong planet
  assert.equal(g.state.survey.phase,'surface');
  g.state.planet='verdant';g.state.player={x:90,y:100,angle:0};
  const node=g.surveyNode();assert.ok(g.interact(node.id).ok);
  step(g,65);
  assert.equal(node.hp,node.maxHp-1);
  assert.equal(g.analyseSurvey(0).ok,false);
  const h=reload(g);assert.equal(h.surveyNode().hp,node.hp);
  gather(h,h.surveyNode());
  assert.equal(reload(h).state.survey.phase,'analysis');
  assert.equal(h.surveyNode(),null);
});

test('returning home doubles crystals, rejects stale or distant reports and preserves a full bag',()=>{
  let g=new Game(pilot());
  gather(g,g.surveyNode());
  g.world().buildings.push({type:'habitat',x:275,y:238},{type:'solar',x:54,y:260});
  g=reload(g);
  const s=g.state,[house,solar]=g.world().buildings,xp=s.progression.xp;
  assert.equal(g.analyseSurvey(0,house.id).ok,false);
  assert.equal(g.analyseSurvey(0,solar.id).ok,false);
  g.approach(house.id);arrive(g);
  assert.ok(dist(s.player,house)<160);
  assert.ok(g.events.some(e=>e.type==='building-menu'));
  assert.equal(g.analyseSurvey(0).ok,false);
  g.paused=true;assert.equal(g.analyseSurvey(0,house.id).ok,false);g.paused=false;
  assert.equal(g.analyseSurvey(1,house.id).ok,false);
  s.inventory.crystal=99996;
  assert.equal(g.analyseSurvey(0,house.id).ok,false);
  assert.equal(s.progression.xp,xp);
  assert.equal(reload(g).state.survey.phase,'analysis');
  s.inventory.crystal--;
  assert.deepEqual(g.analyseSurvey(0,house.id),{ok:true,crystals:4,xp:XP_REWARDS.survey});
  assert.equal(g.analyseSurvey(0,house.id).ok,false);
  const after=reload(g);
  assert.equal(after.state.inventory.crystal,99999);
  assert.equal(after.state.progression.xp,xp+XP_REWARDS.survey);
  assert.equal(after.state.survey.phase,'orbit');
  assert.equal(after.state.salvage.hp,ORE_HP);
  assert.equal(after.analyseSurvey(0,after.world().buildings[0].id).ok,false);
});

test('ship-only loop goes from Verdant to Solara and preserves a partly mined new seam through save',()=>{
  let g=new Game(pilot());
  gather(g,g.surveyNode());
  assert.equal(g.analyseSurvey(0).crystals,2);
  assert.equal(g.surveyStatus().planet.id,'solara');
  assert.equal(g.surveyStatus().tool,'sword');
  g=reload(g);assert.ok(g.launch().ok);step(g,180);
  assert.equal(g.orbitObjective(),ORE);
  assert.ok(g.flyToSite(ORE.id).ok);arrive(g);
  assert.ok(g.interact().ok);step(g,60);
  g=reload(g);assert.equal(g.state.salvage.hp,ORE_HP-1);
  step(g,180,{interact:true});
  assert.equal(g.state.inventory.iron,12);
  assert.equal(g.state.salvage.nebula,0);
  assert.equal(g.state.salvage.hp,0);
  g=reload(g);
  assert.equal(g.state.survey.phase,'surface');
  assert.equal(g.orbitObjective(),PLANETS[1]);
  assert.equal(g.scan().planet,'solara');
  assert.ok(g.flyToPlanet('solara').ok);arrive(g);
  assert.equal(g.land().planet,'solara');step(g,180);
  const node=g.surveyNode();
  assert.equal(node.type,'crystal');
  gather(g,node);
  assert.equal(g.analyseSurvey(0).ok,false);
  assert.equal(g.analyseSurvey(1).crystals,2);
  assert.deepEqual(reload(g).state.survey,{phase:'orbit',planet:'verdant',completed:2});
  assert.equal(g.state.inventory.crystal,8);
});

test('new routes include the next unlocked planet, without rerolling a saved assignment',()=>{
  for(const [index,current] of PLANETS.entries()){
    const old=pilot();old.visited=PLANETS.map(p=>p.id);old.progression.shipTier=3;
    old.survey={planet:current.id,phase:'analysis',completed:index};
    const g=new Game(old);assert.ok(g.analyseSurvey(index).ok);
    assert.equal(reload(g).surveyStatus().planet,PLANETS[(index+1)%5]);
  }
  const g=new Game(pilot());g.state.survey={completed:2,phase:'surface',planet:'verdant'};
  g.state.progression.shipTier=3;
  assert.equal(reload(g).surveyStatus().planet,PLANETS[0]);
});

test('surface bag and contact are checked at windup and impact, including a repeated hit',()=>{
  for(const [i,amount] of [[0,6],[2,5],[4,4]]){
    const g=new Game(pilot()),n=g.world().nodes[i],s=g.state;
    s.player.x=n.x+60;s.player.y=n.y;g.equipTool(RESOURCE_TOOLS[n.type]);
    s.inventory[n.type]=100000-amount;
    assert.equal(g.interact(n.id).ok,false);
    assert.equal(g.beam,null);
    s.inventory[n.type]--;assert.ok(g.interact(n.id).ok);s.inventory[n.type]++;
    step(g,60);
    assert.equal(n.hp,n.maxHp);
    assert.equal(reload(g).state.inventory[n.type],100000-amount);
    s.inventory[n.type]--;assert.ok(g.interact(n.id).ok);
    const action=g.beam;
    for(let j=0;j<60&&!action.hit;j++)g.tick(1/60);
    g.applyToolImpact(action);
    assert.equal(n.hp,n.maxHp-1);
    step(g,210,{interact:true});
    assert.equal(reload(g).state.inventory[n.type],99999);
    assert.equal(s.stats.mined,1);
  }
});
