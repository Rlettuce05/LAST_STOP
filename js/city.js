
'use strict';const BUILD_VERSION='0.9.2', FUEL_DISTANCE=520, SHIFT_NOTICE=60, SHIFT_LATE=90, SHIFT_ABSENCE=240, WAGE_TRADE_BASE=72;const $=id=>document.getElementById(id),canvas=$('game'),g=canvas.getContext('2d'),mini=$('mini'),mg=mini.getContext('2d'),map=$('map'),mapg=map.getContext('2d');document.title='v'+BUILD_VERSION+' | LAST STOP — HARBOR CITY';$('buildVersion').textContent='HARBOR CITY / '+BUILD_VERSION;const WW=3000,WH=2400,S=600,R=80,TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),ang=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),rand=(a,b)=>a+Math.random()*(b-a),choose=a=>a[Math.floor(Math.random()*a.length)],wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));let Vw=innerWidth,Vh=innerHeight,dpr=1,zoom=1,cam={x:0,y:0},keys=new Set(),mouse={x:0,y:0,down:false,active:false},mode='title',p,people=[],cars=[],bullets=[],fx=[],drops=[],wanted=0,heat=0,lastCrime=-100,spawnTimer=0,time=0,cash=250,mission=null,scene=null,notice=[],waypoint=null,stats={},last=0,audio=null,uiTimer=0,shake=0,missionIndex=0;const blocks=[],buildings=[],parks=[],parking=[],trees=[],streetProps=[],facilities=[];const palette=['#a0a59a','#a2a090','#858f90','#a38f84','#909b91','#aaa89a'],carColors=['#a6b4b2','#914e4b','#b0a477','#486d84','#506a60','#bbb7ae','#716b84'];const names=['NORTH YARDS','MIDTOWN','EAST MARKET','OLD HARBOR','SOUTH DOCKS'];let seed=7731;function sr(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}const rr=(a,b)=>a+sr()*(b-a);function rect(x,y,w,h,c,ctx=g){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}function line(x,y,X,Y,c,w=1,ctx=g){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}function circ(x,y,r,c,ctx=g){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}function txt(s,x,y,c='#e7e9df',size=11,align='left',weight=600,ctx=g){ctx.fillStyle=c;ctx.font=`${weight} ${size}px system-ui,sans-serif`;ctx.textAlign=align;ctx.fillText(s,x,y)}function outline(x,y,w,h,c='#172327',width=1){g.strokeStyle=c;g.lineWidth=width;g.strokeRect(x,y,w,h)}function poly(points,c){g.fillStyle=c;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
const facilityData={ '0,0,0':['MART','24H MART','shop'], '1,0,1':['CLINIC','CLINIC','clinic'], '3,0,0':['GARAGE','AUTO WORKS','garage'], '2,1,0':['ARMS','SURPLUS','arms'], '0,2,1':['HOME','SAFE HOUSE','home'], '3,2,1':['JOB','DISPATCH','job'], '4,3,0':['MART','DOCK MART','shop'], '1,3,0':['BANK','HARBOR BANK','bank'], '4,1,1':['CAFE','NIGHT CAFE','cafe'], '1,1,0':['TAXI','CITY TAXI','taxi'], '3,1,1':['BUS','BUS DEPOT','bus'], '2,2,0':['POLICE','CITY POLICE','police']};
function generateCity(){for(let j=0;j<4;j++)for(let i=0;i<5;i++){let x=i*S,y=j*S,b={x:x+R,y:y+R,w:S-2*R,h:S-2*R,i,j};blocks.push(b);let isPark=(i===2&&j===0)||(i===1&&j===2)||(i===4&&j===0);let isLot=(i===2&&j===3)||(i===0&&j===1);if(isPark){parks.push({x:x+108,y:y+108,w:384,h:384});for(let k=0;k<24;k++){let tx=x+125+sr()*350,ty=y+125+sr()*350;if(Math.abs(tx-(x+300))>32&&Math.abs(ty-(y+300))>32)trees.push({x:tx,y:ty,r:rr(12,23)});}continue;}if(isLot){parking.push({x:x+115,y:y+115,w:370,h:370});continue;}for(let k=0;k<2;k++){let bx=x+120+k*190,by=y+130,w=170,h=325;let d=facilityData[`${i},${j},${k}`],a={x:bx,y:by,w,h,color:chooseSeed(palette),name:d?d[1]:chooseSeed(['OFFICE','RESIDENCE','WAREHOUSE','STUDIOS','APARTMENTS']),type:d?d[2]:null,roof:Math.floor(sr()*3),door:{x:bx+w/2,y:by+h+15}};buildings.push(a);if(d){a.code=d[0];facilities.push(a);}}for(let k=0;k<3;k++){trees.push({x:x+140+k*155,y:y+490,r:rr(12,17)});} }for(let x=600;x<WW;x+=600)for(let y=600;y<WH;y+=600){streetProps.push({x:x+91,y:y+91});streetProps.push({x:x-91,y:y-91});}}function chooseSeed(a){return a[Math.floor(sr()*a.length)]}generateCity();
function resize(){Vw=innerWidth;Vh=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(Vw*dpr);canvas.height=Math.round(Vh*dpr);zoom=clamp(Math.min(Vw/1050,Vh/680),.55,1.35);if(scene)zoom=Math.min(zoom,Vw/800,Vh/570);}addEventListener('resize',resize);resize();
function actor(x,y,role='civil'){return {x,y,r:11,hp:role==='cop'?100:65,role,color:role==='cop'?'#456a90':role==='clerk'?'#619b79':choose(['#c69a73','#8b9eaa','#c1b7a0','#a47f8e','#748d7c','#c3a66f']),dir:rand(0,TAU),state:'walk',target:null,route:null,idx:0,wait:rand(0,2),cool:rand(0,1),dead:false,path:[],pathT:rand(0,1),panic:0,step:0};}
function vehicle(x,y,dir,color,traffic=false){return {x,y,dir,color,traffic,driver:traffic?'npc':null,speed:traffic?rand(70,100):0,hp:100,r:23,route:[],idx:0,dead:false,stolen:false,hit:0,kind:'sedan'};}
function blockRoute(b){let x=b.i*S,y=b.j*S;return [{x:x+94,y:y+94},{x:x+506,y:y+94},{x:x+506,y:y+506},{x:x+94,y:y+506}];}
function trafficRoute(){let y=choose([600,1200,1800]),x=choose([600,1200,1800,2400]),y2=y===1800?600:y+600,x2=x===2400?600:x+600;let left=Math.min(x,x2),right=Math.max(x,x2),top=Math.min(y,y2),bottom=Math.max(y,y2);return [{x:left+25,y:top+25},{x:right-25,y:top+25},{x:right-25,y:bottom-25},{x:left+25,y:bottom-25}];}
// Lifecycle hooks run in the order listed. Input handlers stop at the first match.
const onInit = [initWorld, cityInit, careerInit, lifeInit, empInit, progress];
const onLoad = [restoreWorld, empLoad, restoreProgress];
const onUpdate = [tickImpact, advanceClock, careerTick, checkArrest, gangTick, cityUpdate, tickEventQueue, updateWorld];
const onRender = [renderWorld, renderImpact];
const onKey = [handleEnterpriseKey, handleLifeKey, handleGameKey];
const onActionNear = [careerOptions, worldOptions];
const onInteract = [handleLifeAction, handleWorldAction];
const onCareerHire = [recordHire, syncOwnerStaff];
const onCareerEnd = [adjustDistrictPay, recordShift];
const onCareerMenu = [addSupervisorAction, showCareerProgress];
const onCityEventEnd = [applyDistrictEffects, applyEnterpriseEffects];

function init() {
  for (const hook of onInit) hook();
}

function update(dt) {
  for (const hook of onUpdate) {
    if (mode !== 'play') break;
    hook(dt);
  }
}

function render() {
  for (const hook of onRender) hook();
}

function keyAction(key) {
  for (const handle of onKey) {
    if (handle(key)) return;
  }
}

function initWorld() {
  interiors.clear();
  scene = null;
  resize();
  p = {
    x: 565,
    y: 675,
    r: 12,
    hp: 100,
    dir: 0,
    weapon: 1,
    ammo: 12,
    reserve: 60,
    shotAmmo: 6,
    shotReserve: 18,
    cool: 0,
    reload: 0,
    car: null,
    step: 0,
    hurt: 0
  };
  people = [];
  cars = [];
  bullets = [];
  fx = [];
  drops = [];
  wanted = heat = 0;
  lastCrime = -100;
  spawnTimer = 0;
  time = 0;
  cash = 250;
  mission = null;
  missionIndex = 0;
  notice = [];
  waypoint = null;
  stats = { kills: 0, stolen: 0, jobs: 0, earned: 0 };
  for (let b of blocks) {
    let route = blockRoute(b);
    for (let j = 0; j < 4; j++) {
      let i = j % 4,
        a = route[i],
        z = route[(i + 1) % 4],
        f = rand(0.05, 0.85),
        n = actor(a.x + (z.x - a.x) * f, a.y + (z.y - a.y) * f);
      n.route = route;
      n.idx = (i + 1) % 4;
      people.push(n);
    }
  }
  for (let i = 0; i < 21; i++) {
    let r = trafficRoute(),
      j = i % 4,
      a = r[j],
      b = r[(j + 1) % 4],
      f = rand(0.05, 0.9),
      v = vehicle(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, ang(a, b), choose(carColors), true);
    v.route = r;
    v.idx = (j + 1) % 4;
    cars.push(v);
  }
  for (let b of blocks) {
    let x = b.i * S,
      y = b.j * S;
    for (let j = 0; j < 2; j++) {
      let v = vehicle(x + 170 + j * 145, y + 533, 0, choose(carColors));
      cars.push(v);
    }
  }
  for (let l of parking)
    for (let j = 0; j < 6; j++)
      cars.push(
        vehicle(l.x + 45 + (j % 3) * 103, l.y + 70 + Math.floor(j / 3) * 160, Math.PI / 2, choose(carColors))
      );
  let own = vehicle(520, 675, -Math.PI / 2, '#a4b6ac');
  own.owned = true;
  cars.push(own);
  cam.x = p.x;
  cam.y = p.y;
  mouse.active = false;
  feed('近くに自分の車があります [F]');
  impactFlash = 0;
}
function walls(){return scene?scene.solids:buildings}function bounds(){return scene?{w:800,h:570}:{w:WW,h:WH}}function blocked(x,y,r){let b=bounds();if(x-r<0||y-r<0||x+r>b.w||y+r>b.h)return true;return walls().some(a=>{let dx=x-clamp(x,a.x,a.x+a.w),dy=y-clamp(y,a.y,a.y+a.h);return dx*dx+dy*dy<r*r;});}function move(a,dx,dy){let hit=false;if(!blocked(a.x+dx,a.y,a.r))a.x+=dx;else hit=true;if(!blocked(a.x,a.y+dy,a.r))a.y+=dy;else hit=true;return hit;}function worldPeople(){return scene?scene.people:people}function worldDrops(){return scene?scene.drops:drops}function nearest(list,limit=Infinity,from=p){let a=null,d=limit;for(let v of list){let n=dist(v,from);if(n<d){d=n;a=v}}return a;}function los(a,b){let d=dist(a,b),n=Math.ceil(d/14);for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,2))return false;return true;}
function feed(s,bad=false){notice.unshift({s,bad,t:time});notice=notice.slice(0,5);renderFeed()}function renderFeed(){$('feed').replaceChildren(...notice.filter(n=>time-n.t<8).map(n=>{let el=document.createElement('div');el.textContent=n.s;el.className=n.bad?'bad':'';return el}));}
function tone(type) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime, o = audio.createOscillator(), v = audio.createGain();
    const noticeTone = type === 'notice';
    o.type = type === 'shot' ? 'sawtooth' : type === 'hit' ? 'triangle' : 'sine';
    if (noticeTone) {
      o.frequency.setValueAtTime(660, t);
      o.frequency.setValueAtTime(880, t + 0.09);
    } else {
      o.frequency.setValueAtTime(type === 'shot' ? 125 : type === 'hit' ? 80 : 520, t);
      o.frequency.exponentialRampToValueAtTime(type === 'shot' ? 35 : 160, t + 0.12);
    }
    v.gain.setValueAtTime(type === 'shot' ? 0.045 : 0.035, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + (noticeTone ? 0.24 : 0.15));
    o.connect(v).connect(audio.destination);
    o.start();
    o.stop(t + (noticeTone ? 0.25 : 0.16));
  } catch {
    // Keep the game playable when Web Audio is unavailable.
  }
}
function crime(level, s) {
  if (accident) {
    life.lastCrimeDay = Math.floor(careerNow() / 1440);
    life.accidents++;
    life.casePoints += level >= 2 ? 3 : 1;
    journal('交通事故：' + (level >= 2 ? '重大事故' : '人身事故'));
    if (wanted === 0) career.record++; // collision is distinct from deliberate crime
    let old = wanted;
    heat = Math.max(heat, level >= 2 ? 2 : 1);
    wanted = Math.ceil(heat);
    lastCrime = time;
    if (old < wanted) spawnTimer = Math.min(spawnTimer, 1.5);
    feed('交通事故：警察の対応が必要', true);
    return;
  }
  let newIncident = time - (life.lastOffense ?? -100) > 2 || !!s;
  let old = wanted;
  if (old === 0) careerCrime();
  heat = Math.min(5, Math.max(level, heat + 0.22));
  wanted = Math.ceil(heat);
  lastCrime = time;
  if (s) feed(s, true);
  if (old < wanted) spawnTimer = Math.min(spawnTimer, 1.5);
  for (let a of worldPeople())
    if (!a.dead && !a.cityKind && a.role !== 'cop' && dist(a, p) < 300) {
      a.panic = rand(5, 11);
      a.state = 'flee';
      a.fearPoint = { x: p.x, y: p.y };
      a.target = null;
    }
  if (newIncident) {
    life.lastOffense = time;
    life.lastCrimeDay = Math.floor(careerNow() / 1440);
    life.casePoints += s?.includes('殺害') ? 5 : s?.includes('強奪') ? 3 : 1;
    districtImpact(blockId(position()), -2, -1);
    for (let a of worldPeople())
      if (a.residentId && !a.dead && dist(a, p) < 170) remember(a.residentId, '犯罪を目撃した', -12);
    if (s) journal(s);
  }
}
function spark(x,y,c,n=8){for(let i=0;i<n;i++){let a=rand(0,TAU),v=rand(30,140);fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:rand(.15,.45),max:.45,c});}}
function applyActorDamage(a,n,byPlayer=false){if(a.dead)return;if(a===p){if(p.car&&p.car.hp>0)n*=.35;p.hp=Math.max(0,p.hp-n);p.hurt=.2;shake=4;if(p.hp<=0)death();return;}if(byPlayer)cityPlayerHit(a,n);a.hp-=n;a.panic=9;a.state='flee';spark(a.x,a.y,'#c3b5a1',4);if(a.hp<=0){a.dead=true;a.state='dead';if(byPlayer){stats.kills++;crime(a.role==='cop'?3:2,a.role==='cop'?'警察官を殺害':'NPCを殺害');}if(a.role!=='cop'&&Math.random()<.7)worldDrops().push({x:a.x,y:a.y,n:Math.floor(rand(12,80)),kind:'money',illicit:byPlayer});}else if(byPlayer)crime(a.role==='cop'?3:1);}
function fire(a,dir,owner,damage=28,spread=0){let a2=dir+rand(-spread,spread),x=a.x+Math.cos(a2)*17,y=a.y+Math.sin(a2)*17;bullets.push({x,y,px:x,py:y,vx:Math.cos(a2)*870,vy:Math.sin(a2)*870,life:.65,owner,damage});spark(x,y,'#f5d28a',4);}
function attack(){if(mode!=='play'||p.car||p.cool>0||p.reload>0)return;if(p.weapon===1){p.cool=.37;let a=nearest(worldPeople().filter(a=>!a.dead&&Math.abs(wrap(ang(p,a)-p.dir))<1.15&&los(p,a)),45);if(a){hurt(a,24,true);tone('hit')}return;}let shotgun=p.weapon===3,k=shotgun?'shotAmmo':'ammo';if(!p[k]){reload();return;}p[k]--;p.cool=shotgun?.7:.23;for(let i=0;i<(shotgun?6:1);i++)fire(p,p.dir,'p',shotgun?15:34,shotgun?.22:.022);crime(1,wanted?'':'銃声が響いた');tone('shot');shake=shotgun?6:2;}
function reload(){if(p.weapon===1||p.reload>0||p.car)return;let shot=p.weapon===3;if(p[shot?'shotAmmo':'ammo']<(shot?6:12)&&p[shot?'shotReserve':'reserve']>0)p.reload=shot?1.5:1;}
function equip(n){if(n===3&&!p.hasShot){feed('散弾銃は武器店で購入できます。');return;}p.weapon=n;p.reload=0;}
function nearCar(){return !scene?nearest(cars.filter(v=>!v.dead&&!v.eventLocked),52):null;}function enterExit(){if(mode!=='play'||scene)return;if(p.car){let v=p.car;for(let s of [1,-1]){let x=v.x+Math.cos(v.dir+Math.PI/2)*36*s,y=v.y+Math.sin(v.dir+Math.PI/2)*36*s;if(!blocked(x,y,12)){p.x=x;p.y=y;p.car=null;v.driver=null;v.traffic=false;v.speed=0;return;}}feed('降りるスペースがない');return;}let v=nearCar();if(!v)return;if(v.driver==='npc'){let a=actor(v.x+Math.cos(v.dir+Math.PI/2)*30,v.y+Math.sin(v.dir+Math.PI/2)*30);if(!blocked(a.x,a.y,a.r)){a.panic=10;people.push(a);}crime(2,'車両強奪');}else if(!v.stolen&&!v.owned)crime(1,'車両窃盗');if(!v.stolen&&!v.owned)stats.stolen++;if(!v.owned)v.stolen=true;v.driver='player';v.traffic=false;v.police=false;p.car=v;p.reload=0;}
function addSolid(s,x,y,w,h,type='wall'){let a={x,y,w,h,type};s.solids.push(a);return a;}function interior(b){let s={b,solids:[],people:[],drops:[],actions:[],exit:{x:400,y:525},type:b.type};addSolid(s,0,0,800,16);addSolid(s,0,0,16,570);addSolid(s,784,0,16,570);addSolid(s,0,554,365,16);addSolid(s,435,554,365,16);const solid=(x,y,w,h,t)=>addSolid(s,x,y,w,h,t),action=(x,y,label,kind)=>s.actions.push({x,y,label,kind});if(['shop','arms','cafe','bank'].includes(b.type)){solid(540,100,195,55,'counter');let clerk=actor(650,75,'clerk');clerk.state='work';s.people.push(clerk);action(635,190,b.type==='shop'?'商品を購入 $20':b.type==='arms'?'弾薬を購入 $80':b.type==='bank'?'口座から現金を引き出す':'食事 $35',b.type==='bank'?'bank':b.type==='arms'?'ammo':'food');action(550,180,'レジを強奪','rob');if(b.type==='arms')action(720,195,'散弾銃を購入 $300','shot');if(b.type==='shop'){for(let i=0;i<3;i++)solid(95+i*115,195,64,200,'shelf');solid(30,35,480,58,'cooler');action(180,165,'商品を盗む','steal');}else if(b.type==='cafe'){for(let i=0;i<4;i++)solid(95+i%2*210,200+Math.floor(i/2)*145,90,65,'table');}else if(b.type==='bank'){solid(40,80,150,90,'counter');solid(290,80,160,70,'counter');}else {solid(50,45,420,42,'rack');solid(100,210,130,75,'rack');solid(100,350,130,75,'rack');}for(let i=0;i<4;i++){let x=rand(40,750),y=rand(180,500);if(!s.solids.some(a=>x>a.x-12&&x<a.x+a.w+12&&y>a.y-12&&y<a.y+a.h+12))s.people.push(actor(x,y));}}else if(b.type==='clinic'){solid(60,70,210,55,'counter');for(let i=0;i<3;i++)solid(520,65+i*130,160,72,'bed');let n=actor(190,45,'clerk');n.state='work';s.people.push(n);action(190,165,'治療 $80','heal');}else if(b.type==='garage'){solid(55,70,200,60,'counter');solid(555,70,160,70,'rack');action(180,160,'車両を修理 $100','repair');action(180,265,'近くの車に給油 $25','refuel');action(550,350,'新車を購入 $500','buycar');}else if(b.type==='home'){solid(55,60,180,95,'bed');solid(530,65,180,85,'table');action(180,195,'休息・回復（手配なし）','rest');action(600,190,'ゲームを保存','save');}else if(['job','taxi','bus','police'].includes(b.type)){solid(545,90,190,60,'counter');let n=actor(640,65,'clerk');n.state='work';s.people.push(n);if(b.type==='job')action(630,195,'仕事を受ける','job');}
  s.people.forEach((a,i)=>bindResident(a,'site-'+facilities.indexOf(b)+'-'+i,blockId(b.door),a.role==='clerk'?'店員・職員':'常連客'));
  return s;
}
const interiors=new Map();function enterBuilding(b){if(p.car)return;scene=interiors.get(b)||interior(b);interiors.set(b,scene);p.x=400;p.y=500;bullets=[];fx=[];cam.x=400;cam.y=285;resize();feed(b.name+' に入った');placeStaff(b);}
function exitBuilding(){let b=scene.b;scene=null;p.x=b.door.x;p.y=b.door.y+23;bullets=[];fx=[];cam.x=p.x;cam.y=p.y;resize();}
function worldOptions() {
  let opts = [];
  let d = nearest(worldDrops(), 35);
  if (d) opts.push({ x: d.x, y: d.y, kind: 'drop', ref: d, label: '現金 $' + d.n + ' を拾う' });
  if (scene) {
    opts.push({ ...scene.exit, kind: 'exit', label: '外へ出る' });
    opts.push(...scene.actions);
  } else {
    for (let b of facilities) opts.push({ ...b.door, kind: 'enter', ref: b, label: b.name + ' に入る' });
    if (mission?.stage === 'pickup' || mission?.stage === 'drop')
      opts.push({
        ...mission.target,
        kind: 'mission',
        label: mission.stage === 'pickup' ? '荷物を回収' : '荷物を届ける'
      });
  }
  opts.push(...cityOptions(), ...gangOptions());
  return opts;
}

function actionNear() {
  if (p.car) return null;
  // A nearby shift task takes priority even when a shop action is closer.
  for (const options of onActionNear) {
    const a = nearest(options(), 56);
    if (!a) continue;
    if (shift && ['steal', 'rob'].includes(a.kind)) return null;
    if (
      scene &&
      ['food', 'ammo', 'shot', 'bank', 'heal', 'job'].includes(a.kind) &&
      scene.people.some(n => n.role === 'clerk') &&
      !scene.people.some(n => n.role === 'clerk' && !n.dead)
    )
      return null;
    return a;
  }
  return null;
}
function garageFuelTarget(){let b=facilities.find(b=>b.type==='garage');if(!b)return null;if(p.car)return !scene&&dist(p.car,b.door)<=130&&Math.abs(p.car.speed)<22?p.car:null;if(scene?.b!==b)return null;return nearest(cars.filter(v=>!v.dead&&(v.owned||v.stolen)&&Math.abs(v.speed)<22),260,b.door);}
function refuelVehicle(v){if(!v){feed('整備工場の近くに車を停めてください',true);return false;}if((v.fuel??100)>=99.99){feed('燃料は満タンです');return false;}if(!pay(25))return false;v.fuel=100;feed('給油完了：燃料100% / $25');tone('pickup');return true;}
function pay(n){if(cash<n){feed('所持金が不足しています');return false;}cash-=n;return true;}
function interact() {
  if (mode !== 'play') return;
  if (p.car && garageFuelTarget()) {
    refuelVehicle(p.car);
    return;
  }
  const action = actionNear();
  if (!action) return;
  for (const handle of onInteract) {
    if (handle(action)) return;
  }
}

function handleWorldAction(a) {
  switch (a.kind) {
    case 'careerTask':
      careerAct();
      break;
    case 'ganghq':
      gangOpen(a.ref);
      break;
    case 'gangtask':
      gangInteract();
      break;
    case 'cityevent':
      cityInteract(a.ref);
      break;
    case 'enter':
      enterBuilding(a.ref);
      break;
    case 'exit':
      exitBuilding();
      break;
    case 'drop':
      cash += a.ref.n;
      if (a.ref.illicit) progress().illicit += a.ref.n;
      worldDrops().splice(worldDrops().indexOf(a.ref), 1);
      tone('pickup');
      break;
    case 'food':
      if (pay(scene.type === 'cafe' ? 35 : 20)) {
        p.hp = Math.min(100, p.hp + 25);
        career.hunger = Math.min(100, career.hunger + 45);
        feed('食事をとり体力が回復した');
      }
      break;
    case 'ammo':
      if (pay(80)) {
        p.reserve += 48;
        p.shotReserve += 12;
        feed('弾薬を購入');
      }
      break;
    case 'shot':
      if (!p.hasShot && pay(300)) {
        p.hasShot = true;
        p.weapon = 3;
        feed('散弾銃を購入');
      } else if (p.hasShot) feed('散弾銃は所持済み');
      break;
    case 'heal':
      if (pay(80)) {
        p.hp = 100;
        feed('治療完了');
      }
      break;
    case 'rest':
      if (wanted) {
        feed('手配中は休息できません');
      } else {
        if (progress().homeless && !life.home) {
          feed('住居契約を再開するまで休息できません');
          break;
        }
        if (progress().restDay === dayNow()) {
          feed('本日の休息は終了しています');
          break;
        }
        if (career.hunger < 15) {
          feed('空腹のため十分に休めません');
          break;
        }
        progress().restDay = dayNow();
        p.hp = Math.min(100, p.hp + 35);
        time += 15;
        careerTick(15);
        feed('休息した');
      }
      break;
    case 'save':
      if (shift) {
        feed('勤務を終えてから保存してください');
        break;
      }
      saveGame();
      break;
    case 'refuel':
      refuelVehicle(garageFuelTarget());
      break;
    case 'repair': {
      let v = nearest(
        cars.filter(v => (v.stolen || v.owned) && !v.dead),
        250,
        scene.b.door
      );
      if (!v) {
        feed('店の近くに車を停めてください');
        break;
      }
      if (pay(100)) {
        v.hp = 100;
        feed('修理完了');
      }
      break;
    }
    case 'buycar':
      if (pay(500)) {
        let b = scene.b.door,
          v = vehicle(b.x, b.y + 65, 0, '#a2b8a9');
        v.owned = true;
        cars.push(v);
        feed('新車は店舗の外にあります');
      }
      break;
    case 'bank':
      openLife();
      break;
    case 'job':
      startMission();
      break;
    case 'mission':
      missionAdvance();
      break;
    default:
      return false;
  }
  return true;
}
const jobs=[{name:'COURIER / 夜間配送',type:'delivery',reward:220,pick:{x:1300,y:695},drop:{x:2470,y:1900}},{name:'HOT WHEELS / 車両回収',type:'car',reward:480,pick:{x:1560,y:1733},drop:{x:2020,y:533}},{name:'CROSS TOWN / 特急便',type:'delivery',reward:340,pick:{x:520,y:1300},drop:{x:2500,y:100}}];
function cancelMission() {
  const vehicle = mission?.vehicle;
  if (vehicle) {
    if (p.car === vehicle) {
      vehicle.driver = null;
      vehicle.speed = 0;
      p.car = null;
    }
    cars = cars.filter(car => car !== vehicle);
  }
  mission = null;
}

function startMission() {
  if (mission) {
    if (confirm('進行中の仕事を中止しますか？ 報酬はありません。')) {
      cancelMission();
      feed('仕事を中止しました');
    }
    return;
  }
  const job = jobs[missionIndex++ % jobs.length];
  mission = { ...job, stage: 'pickup', target: job.pick, vehicle: null };
  if (job.type === 'car') {
    mission.vehicle = vehicle(job.pick.x, job.pick.y, 0, '#d0a264');
    cars.push(mission.vehicle);
  }
  feed('仕事開始：' + job.name);
}
function missionAdvance(){if(!mission||scene)return;if(mission.type==='car')return;if(mission.stage==='pickup'){mission.stage='drop';mission.target=mission.drop;feed('荷物を回収した');}else finishMission();}function finishMission(){cash+=mission.reward;stats.jobs++;stats.earned+=mission.reward;feed('仕事完了 +$'+mission.reward);mission=null;tone('pickup');}
function saveGame(){if(shift||mission||gangTask){feed('勤務・依頼を完了または中止してから保存してください',true);return false;}try{localStorage.setItem('laststop-city-v2',JSON.stringify({cash,hp:p.hp,reserve:p.reserve,ammo:p.ammo,shotReserve:p.shotReserve,shotAmmo:p.shotAmmo,hasShot:p.hasShot,stats,missionIndex,territory,reputation,eventStats,member,gangXP,gangJobs,gangCompleted,career,time,life,wanted,heat,lastCrime,ownedCars:cars.filter(v=>v.owned&&!v.workVehicle&&!v.dead).map(v=>({x:v.x,y:v.y,dir:v.dir,color:v.color,hp:v.hp,fuel:v.fuel??100}))}));feed('セーブしました');return true;}catch{feed('保存できませんでした');return false;}}
function loadGame() {
  try {
    const raw = localStorage.getItem('laststop-city-v2');
    if (!raw) return false;
    const data = JSON.parse(raw);
    for (const hook of onLoad) hook(data);
    return true;
  } catch {
    return false;
  }
}

function restoreWorld(a) {
  cash = a.cash;
  if (a.life?.districts?.length === blocks.length) {
    life = { ...life, ...a.life };
    for (let n of people)
      if (n.residentId && life.residents[n.residentId]?.dead) {
        n.dead = true;
        n.hp = 0;
      }
  }
  if (Array.isArray(a.ownedCars)) {
    cars = cars.filter(v => !v.owned);
    for (let c of a.ownedCars) {
      if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
      let v = vehicle(c.x, c.y, c.dir, c.color);
      Object.assign(v, { owned: true, hp: c.hp, fuel: c.fuel });
      cars.push(v);
    }
  }
  if (a.career && typeof a.career === 'object') {
    career = { ...career, ...a.career };
    if (!careerDef() || !careerSite()) {
      career.id = null;
      career.site = -1;
    }
    if (Number.isFinite(a.time) && a.time >= 0) time = a.time;
  }
  for (let k of ['hp', 'reserve', 'ammo', 'shotReserve', 'shotAmmo', 'hasShot'])
    if (a[k] !== undefined) p[k] = a[k];
  wanted = clamp(a.wanted || 0, 0, 5);
  heat = clamp(a.heat || 0, 0, 5);
  lastCrime = Number.isFinite(a.lastCrime) ? a.lastCrime : time;
  stats = a.stats || stats;
  missionIndex = a.missionIndex || 0;
  if (
    Array.isArray(a.territory) &&
    a.territory.length === blocks.length &&
    a.territory.every(x => Number.isInteger(x) && x >= 0 && x < 3)
  )
    territory = a.territory;
  if (Array.isArray(a.reputation) && a.reputation.length === 3) reputation = a.reputation;
  if (a.eventStats) eventStats = { ...eventStats, ...a.eventStats };
  if (Number.isInteger(a.member) && a.member >= -1 && a.member < 3) member = a.member;
  for (let k of ['gangXP', 'gangJobs'])
    if (Array.isArray(a[k]) && a[k].length === 3 && a[k].every(v => Number.isFinite(v) && v >= 0)) {
      if (k === 'gangXP') gangXP = a[k];
      else gangJobs = a[k];
    }
  if (Number.isFinite(a.gangCompleted)) gangCompleted = a.gangCompleted;
  for (let n of people)
    if (n.cityKind === 'patrol') {
      n.faction = territory[n.blockIndex];
      n.color = gangs[n.faction].color;
    }
  let b = facilities.find(b => b.type === 'home');
  p.x = b.door.x;
  p.y = b.door.y + 20;
  cam.x = p.x;
  cam.y = p.y;
}
const CELL=32;let navCache=new WeakMap();function nav(){let key=scene||buildings;if(navCache.has(key))return navCache.get(key);let b=bounds(),w=Math.ceil(b.w/CELL),h=Math.ceil(b.h/CELL),grid=new Uint8Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)grid[j*w+i]=blocked((i+.5)*CELL,(j+.5)*CELL,14)?1:0;let n={w,h,grid};navCache.set(key,n);return n;}
function findPath(a,b){let {w,h,grid}=nav();const near=q=>{let x=clamp(Math.floor(q.x/CELL),0,w-1),y=clamp(Math.floor(q.y/CELL),0,h-1),id=y*w+x;if(!grid[id])return id;for(let r=1;r<=3;r++)for(let j=Math.max(0,y-r);j<=Math.min(h-1,y+r);j++)for(let i=Math.max(0,x-r);i<=Math.min(w-1,x+r);i++)if(!grid[j*w+i])return j*w+i;return -1;};let s=near(a),t=near(b);if(s<0||t<0||s===t)return [];let tx=t%w,ty=Math.floor(t/w),cost=new Float32Array(w*h),prev=new Int32Array(w*h),closed=new Uint8Array(w*h);cost.fill(Infinity);prev.fill(-1);cost[s]=0;let open=[s],score=i=>cost[i]+Math.abs(i%w-tx)+Math.abs(Math.floor(i/w)-ty),steps=0;while(open.length&&steps++<3500){let bi=0;for(let k=1;k<open.length;k++)if(score(open[k])<score(open[bi]))bi=k;let id=open[bi];open[bi]=open.at(-1);open.pop();if(closed[id])continue;closed[id]=1;if(id===t){let path=[];for(let z=t;z!==s&&z>=0;z=prev[z])path.unshift({x:(z%w+.5)*CELL,y:(Math.floor(z/w)+.5)*CELL});return path;}let x=id%w,y=Math.floor(id/w);for(let [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){let X=x+dx,Y=y+dy;if(X<0||Y<0||X>=w||Y>=h)continue;let z=Y*w+X;if(grid[z]||closed[z])continue;if(cost[id]+1<cost[z]){cost[z]=cost[id]+1;prev[z]=id;open.push(z);}}}return [];}
function steer(a,b,s,dt,smart=false){if(!b)return;let q=b;if(smart){a.pathT-=dt;if(los(a,b)){a.path=[];}else{if(a.pathT<=0||!a.path.length){a.path=findPath(a,b);a.pathT=rand(.8,1.5);}while(a.path.length&&dist(a,a.path[0])<14)a.path.shift();q=a.path[0]||b;}}let d=dist(a,q);if(d<3)return;a.dir=ang(a,q);move(a,Math.cos(a.dir)*Math.min(d,s*dt),Math.sin(a.dir)*Math.min(d,s*dt));a.step+=s*dt;}
function freePoint(){let b=bounds();for(let k=0;k<40;k++){let x=rand(25,b.w-25),y=rand(25,b.h-25);if(!blocked(x,y,15))return {x,y};}return {x:p.x,y:p.y};}
function spawnCop(){let list=worldPeople(),count=list.filter(a=>a.role==='cop'&&!a.dead).length;if(count>=Math.min(11,wanted*2+1))return;let spots=[];if(scene){spots=[{x:400,y:530},{x:380,y:520},{x:425,y:520}];}else{for(let x=0;x<=WW;x+=600)for(let y=0;y<=WH;y+=600){for(let z of [[25,25],[-25,-25],[25,-25],[-25,25]]){let q={x:x+z[0],y:y+z[1]};if(dist(q,p)>300&&dist(q,p)<950&&!blocked(q.x,q.y,18))spots.push(q);}}}if(!spots.length)return;let q=spots.sort((a,b)=>dist(a,p)-dist(b,p))[Math.floor(rand(0,Math.min(4,spots.length)))],a=actor(q.x,q.y,'cop');a.state='pursue';if(!scene&&wanted>=2&&p.car&&cars.filter(v=>v.police&&!v.dead).length<Math.min(3,wanted-1)&&!cars.some(v=>dist(v,q)<48)){let v=vehicle(q.x,q.y,ang(q,p),'#d6dcd5');v.police=true;v.driver='cop';v.speed=75;v.path=[];v.pathT=0;cars.push(v);feed('パトカーが追跡を開始',true);}else{list.push(a);feed('警察の増援が到着',true);}}
function death(){if(mode!=='play')return;mode='dead';keys.clear();mouse.down=false;stats.deaths=(stats.deaths||0)+1;showOverlay('WASTED / HARBOR CITY','WASTED.','今回の記録：NPC死亡 '+stats.kills+' 人、車両取得 '+stats.stolen+' 台、仕事完了 '+stats.jobs+' 件。病院で復帰すると所持金の一部を失います。','病院で復帰');}
function respawn() {
  if (shift) careerEnd('入院により勤務終了', true);
  if (gangTask) gangFinish(false, '組織の依頼：入院により失敗');
  if (p.car) {
    p.car.driver = null;
    p.car.speed = 0;
    p.car = null;
  }
  scene = null;
  resize();
  let b = facilities.find(b => b.type === 'clinic');
  p.x = b.door.x;
  p.y = b.door.y + 25;
  p.hp = 100;
  p.hurt = 0;
  cash = Math.max(0, cash - Math.min(150, Math.floor(cash * 0.25)));
  wanted = heat = 0;
  lastCrime = -100;
  people = people.filter(a => a.role !== 'cop');
  for (let v of cars)
    if (v.police) {
      v.police = false;
      v.driver = null;
      v.speed = 0;
    }
  for (let s of interiors.values()) s.people = s.people.filter(a => a.role !== 'cop');
  bullets = [];
  cancelMission();
  cam.x = p.x;
  cam.y = p.y;
  feed('病院から退院した');
}
function carUpdate(v,dt){if(v.dead)return;let player=v===p.car;if(v.police&&!player){if(!wanted){v.police=false;v.driver=null;v.speed=0;return;}if(!p.car&&dist(p,v)<140){let a=actor(v.x+Math.cos(v.dir+Math.PI/2)*30,v.y+Math.sin(v.dir+Math.PI/2)*30,'cop');if(blocked(a.x,a.y,a.r)){a.x=v.x;a.y=v.y;}people.push(a);v.police=false;v.driver=null;v.speed=0;return;}}if(player){v.fuel??=100;v.fuel=Math.max(0,v.fuel-Math.abs(v.speed)*dt/FUEL_DISTANCE);let gas=v.fuel>0&&(keys.has('w')||keys.has('arrowup')),back=v.fuel>0&&(keys.has('s')||keys.has('arrowdown')),turn=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);if(gas)v.speed+=300*dt;if(back)v.speed-=v.speed>0?440*dt:175*dt;v.speed*=Math.pow(keys.has('space')?.009:gas||back?.85:.24,dt);v.speed=clamp(v.speed,-100,keys.has('shift')?55:350);v.dir+=turn*2.9*dt*clamp(Math.abs(v.speed)/55,.28,1)*Math.sign(v.speed||1);}else if(v.police){v.pathT-=dt;let direct=los(v,p);if(v.pathT<=0){v.path=direct?[]:findPath(v,p);v.pathT=.7;}while(v.path.length&&dist(v,v.path[0])<45)v.path.shift();let q=direct?p:(v.path[0]||p),d=wrap(ang(v,q)-v.dir);v.dir+=clamp(d,-3.4*dt,3.4*dt);let target=Math.abs(d)>.7?55:Math.min(280,145+25*wanted);if(dist(v,p)<65)target=45;v.speed+=(target-v.speed)*Math.min(1,dt*3.5);}else if(v.traffic){let q=v.route[v.idx];if(dist(v,q)<20){v.idx=(v.idx+1)%v.route.length;q=v.route[v.idx];}let d=wrap(ang(v,q)-v.dir);v.dir+=clamp(d,-3*dt,3*dt);let ahead=cars.some(o=>o!==v&&!o.dead&&dist(o,v)<72&&Math.abs(wrap(ang(v,o)-v.dir))<.6);let target=ahead?0:Math.abs(d)>.6?55:105;v.speed+=(target-v.speed)*Math.min(1,dt*3);}else{v.speed*=Math.pow(.06,dt);if(Math.abs(v.speed)<1)v.speed=0;}if(Math.abs(v.speed)<.1)return;let vx=Math.cos(v.dir)*v.speed*dt,vy=Math.sin(v.dir)*v.speed*dt;let old=Math.abs(v.speed),nx=v.x+vx,ny=v.y+vy;let collision=blocked(nx,ny,v.r)||cars.some(o=>o!==v&&!o.dead&&dist(o,{x:nx,y:ny})<39&&dist(o,v)>=dist(o,{x:nx,y:ny}));if(collision){if(player&&old>45){v.hp-=old*.035;shake=Math.min(9,old/35);spark(v.x+Math.cos(v.dir)*23,v.y+Math.sin(v.dir)*23,'#e9c78b',8);tone('hit');}if(v.police&&p.car&&dist(v,p.car)<60&&old>40){p.car.hp-=old*.025;shake=3;}v.speed*=player?-.25:v.police?-.12:0;}else{v.x=nx;v.y=ny;}if(player){p.x=v.x;p.y=v.y;p.dir=v.dir;if(old>75)for(let a of people){if(!a.dead&&dist(a,v)<31&&time-(a.lastVehicleHit??-100)>1.2){a.lastVehicleHit=time;accident=true;try{hurt(a,old*.42,true);}finally{accident=false;}v.speed*=.82;}}if(v.hp<=0){v.dead=true;v.driver=null;v.speed=0;p.car=null;p.x=clamp(v.x+35,15,WW-15);p.y=v.y;if(blocked(p.x,p.y,p.r)){p.x=v.x;p.y=v.y;}spark(v.x,v.y,'#f1a261',30);hurt(p,40);feed('車両が大破した',true);}}}
function advanceClock(dt) {
  time += dt;
}
function checkArrest(dt) {
  if (
    wanted &&
    !p.car &&
    p.weapon === 1 &&
    !mouse.down &&
    !keys.has('fire') &&
    worldPeople().some(a => a.role === 'cop' && !a.dead && dist(a, p) < 26)
  ) {
    life.arrestHold = (life.arrestHold || 0) + dt;
    if (life.arrestHold > 1.5) {
      life.arrestHold = 0;
      lifeSurrender();
      return;
    }
  } else life.arrestHold = 0;
}
function updateWorld(dt) {
  p.cool = Math.max(0, p.cool - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  shake = Math.max(0, shake - dt * 22);
  if (p.reload > 0) {
    p.reload -= dt;
    if (p.reload <= 0) {
      let shot = p.weapon === 3,
        k = shot ? 'shotAmmo' : 'ammo',
        r = shot ? 'shotReserve' : 'reserve',
        n = Math.min((shot ? 6 : 12) - p[k], p[r]);
      p[k] += n;
      p[r] -= n;
      tone('pickup');
    }
  }
  if (!p.car) {
    let dx =
        (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0),
      dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0),
      d = Math.hypot(dx, dy);
    if (d) {
      let s = (keys.has('shift') ? 230 : 150) * (career.hunger < 15 ? 0.63 : career.hunger < 35 ? 0.82 : 1);
      move(p, (dx / d) * s * dt, (dy / d) * s * dt);
      p.step += s * dt;
      if (!mouse.active) p.dir = Math.atan2(dy, dx);
    }
    if (mouse.active)
      p.dir = Math.atan2(cam.y + (mouse.y - Vh / 2) / zoom - p.y, cam.x + (mouse.x - Vw / 2) / zoom - p.x);
    if (mouse.down || keys.has('fire')) attack();
  }
  if (!scene) for (let v of cars) carUpdate(v, dt);
  let list = worldPeople();
  for (let a of list) {
    if (a.dead || a.cityKind) continue;
    a.cool -= dt;
    a.panic = Math.max(0, a.panic - dt);
    if (a.role === 'cop') {
      if (!wanted) {
        a.state = 'leave';
        continue;
      }
      let d = dist(a, p);
      if (d > 165 || !los(a, p)) steer(a, p, 140 + 10 * wanted, dt, true);
      else {
        a.dir = ang(a, p);
        if (a.cool < 0) {
          a.cool = rand(0.8, 1.4);
          fire(a, a.dir, 'cop', 12 + wanted, 0.12);
          tone('shot');
        }
      }
      continue;
    }
    if (a.panic > 0) {
      if (!a.target || dist(a, a.target) < 20 || a.pathT < -0.8) {
        let dir = ang(a.fearPoint || p, a) + rand(-0.7, 0.7),
          q = {
            x: clamp(a.x + Math.cos(dir) * 190, 20, bounds().w - 20),
            y: clamp(a.y + Math.sin(dir) * 190, 20, bounds().h - 20)
          };
        a.target = blocked(q.x, q.y, 15) ? freePoint() : q;
      }
      steer(a, a.target, 175, dt, true);
      continue;
    }
    if (a.state === 'flee') {
      a.state = 'walk';
      a.target = null;
      a.fearPoint = null;
    }
    if (a.role === 'clerk') continue;
    if (
      !scene &&
      p.car &&
      Math.abs(p.car.speed) > 40 &&
      dist(a, p.car) < 115 &&
      Math.abs(wrap(ang(p.car, a) - p.car.dir)) < 0.65
    ) {
      let dir = ang(p.car, a),
        q = { x: a.x + Math.cos(dir + Math.PI / 2) * 55, y: a.y + Math.sin(dir + Math.PI / 2) * 55 };
      if (!blocked(q.x, q.y, a.r)) steer(a, q, 105, dt);
      continue;
    }
    if (a.route) {
      let q = a.route[a.idx];
      if (dist(a, q) < 12) {
        a.idx = (a.idx + 1) % a.route.length;
        q = a.route[a.idx];
      }
      steer(a, q, 54, dt);
    } else {
      a.wait -= dt;
      if (!a.target || dist(a, a.target) < 15 || a.wait < 0) {
        a.target = freePoint();
        a.wait = rand(3, 8);
      }
      steer(a, a.target, 42, dt, true);
    }
  }
  for (let b of bullets) {
    b.life -= dt;
    if (b.life <= 0) continue;
    b.px = b.x;
    b.py = b.y;
    let n = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 7));
    for (let i = 0; i < n; i++) {
      b.x += (b.vx * dt) / n;
      b.y += (b.vy * dt) / n;
      if (blocked(b.x, b.y, 1)) {
        b.life = 0;
        spark(b.x, b.y, '#c5c4b2', 3);
        break;
      }
      if (b.owner === 'p') {
        let a = list.find(a => !a.dead && dist(a, b) < a.r + 2);
        if (a) {
          hurt(a, b.damage, true);
          b.life = 0;
          break;
        }
        if (!scene) {
          let v = cars.find(v => !v.dead && dist(v, b) < 21);
          if (v) {
            v.hp -= b.damage * 0.4;
            if (v.hp <= 0) {
              v.dead = true;
              v.speed = 0;
              v.driver = null;
              spark(v.x, v.y, '#e5a16a', 20);
            }
            b.life = 0;
            break;
          }
        }
      } else if (dist(p, b) < (p.car ? 23 : p.r)) {
        hurt(p, b.damage);
        b.life = 0;
        break;
      }
    }
  }
  bullets = bullets.filter(b => b.life > 0);
  for (let f of fx) {
    f.life -= dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
  }
  fx = fx.filter(f => f.life > 0);
  if (wanted) {
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnCop();
      spawnTimer = clamp(8 - wanted, 2.5, 7);
    }
    let visible =
      (!scene && cars.some(v => v.police && !v.dead && dist(v, p) < 280 && los(v, p))) ||
      list.some(a => a.role === 'cop' && !a.dead && dist(a, p) < 290 && los(a, p));
    if (visible) lastCrime = Math.max(lastCrime, time - 9);
    if (time - lastCrime > 15) {
      heat = Math.max(0, heat - dt * 0.12);
      let w = Math.ceil(heat);
      if (w !== wanted) {
        wanted = w;
        if (!wanted) {
          feed('手配解除');
          people = people.filter(a => a.role !== 'cop' || a.dead);
          for (let s of interiors.values()) s.people = s.people.filter(a => a.role !== 'cop' || a.dead);
        }
      }
    }
  }
  if (!scene && mission?.type === 'car') {
    if (mission.vehicle.dead) {
      feed('仕事失敗：車両が大破', true);
      cancelMission();
    } else if (p.car === mission.vehicle && mission.stage === 'pickup') {
      mission.stage = 'drop';
      mission.target = mission.drop;
      feed('指定車両を回収');
    } else if (
      mission.stage === 'drop' &&
      p.car === mission.vehicle &&
      dist(p, mission.drop) < 65 &&
      Math.abs(p.car.speed) < 35
    )
      finishMission();
  }
  if (waypoint && !scene && dist(p, waypoint) < 35) waypoint = null;
  let b = bounds(),
    cw = Vw / (2 * zoom),
    ch = Vh / (2 * zoom),
    cx = b.w <= cw * 2 ? b.w / 2 : clamp(p.x, cw, b.w - cw),
    cy = b.h <= ch * 2 ? b.h / 2 : clamp(p.y, ch, b.h - ch);
  cam.x += (cx - cam.x) * Math.min(1, dt * 9);
  cam.y += (cy - cam.y) * Math.min(1, dt * 9);
  uiTimer -= dt;
  if (uiTimer <= 0) {
    uiTimer = 0.15;
    updateUI();
  }
}
function updateBaseHUD(){cityUI();gangUI();careerUI(); $('cash').textContent='$'+cash.toLocaleString();$('stars').innerHTML=Array.from({length:5},(_,i)=>i<wanted?'<b>★</b>':'☆').join('');$('hp').textContent=Math.ceil(p.hp);$('hpbar').style.width=p.hp+'%';$('hpbar').style.background=p.hp<30?'#e78070':'#86c4a6';$('weapon').textContent=p.car?'車両 HP '+Math.max(0,Math.round(p.car.hp)):p.reload>0?'RELOADING':p.weapon===1?'素手':p.weapon===2?'PISTOL '+p.ammo+'/'+p.reserve:'SHOTGUN '+p.shotAmmo+'/'+p.shotReserve;let minute=(1060+Math.floor(time*3))%1440;$('clock').textContent=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');$('speed').textContent=p.car?Math.round(Math.abs(p.car.speed)*.36)+' km/h':'ON FOOT';$('mission').querySelector('strong').textContent=mission?mission.name:'FREE ROAM';$('objective').textContent=mission?(mission.type==='car'?(mission.stage==='pickup'?'黄色のマーカーにある車両を回収せよ。':'指定地点に車両を届け、停止せよ。'):(mission.stage==='pickup'?'指定地点で荷物を回収 [E]':'届け先へ移動 [E]')):'街を探索する。DISPATCHで仕事を受けられます。';if(mission&&!scene)$('objective').textContent+=' （'+Math.round(dist(p,mission.target)/3)+' m）';let a=actionNear(),v=nearCar();$('prompt').textContent=p.car?(garageFuelTarget()?'[E] 給油 $25 / [F] 降車':'[F] 車両から降りる'):a?'[E] '+a.label:v?'[F] '+(v.driver==='npc'?'車両を奪う':v.owned?'自分の車に乗る':'車両に乗る'):'';$('district').textContent=scene?scene.b.name:names[clamp(Math.floor(p.x/600),0,4)]+' / '+['NORTH','CENTRAL','SOUTH','DOCK'][clamp(Math.floor(p.y/600),0,3)];renderFeed();drawMap(mg,250,200,false);}
const cityLayer=document.createElement('canvas');cityLayer.width=WW;cityLayer.height=WH;const cg=cityLayer.getContext('2d');function bakeCity(){const r=(x,y,w,h,c)=>rect(x,y,w,h,c,cg),l=(x,y,X,Y,c,w)=>line(x,y,X,Y,c,w,cg);r(0,0,WW,WH,'#3b4547');for(let x=0;x<=WW;x+=S){r(x-2,0,4,WH,'#b4a66b');for(let y=0;y<WH;y+=38)r(x-32,y,2,16,'#7c8580');}for(let y=0;y<=WH;y+=S){r(0,y-2,WW,4,'#b4a66b');for(let x=0;x<WW;x+=38)r(x,y-32,16,2,'#7c8580');}for(let b of blocks){r(b.x,b.y,b.w,b.h,'#76817c');r(b.x+9,b.y+9,b.w-18,b.h-18,'#a0a49a');r(b.x+31,b.y+31,b.w-62,b.h-62,'#858c83');for(let i=0;i<b.w;i+=31){l(b.x+i,b.y,b.x+i,b.y+29,'#8b9690',.8);l(b.x+i,b.y+b.h-29,b.x+i,b.y+b.h,'#8b9690',.8);}for(let i=0;i<b.h;i+=31){l(b.x,b.y+i,b.x+29,b.y+i,'#8b9690',.8);l(b.x+b.w-29,b.y+i,b.x+b.w,b.y+i,'#8b9690',.8);}r(b.x+1,b.y+1,b.w-2,3,'#bac0b4');}for(let x=600;x<WW;x+=600)for(let y=600;y<WH;y+=600){r(x-80,y-80,160,160,'#414c4d');for(let k=-50;k<55;k+=14){r(x+k,y-73,8,19,'#b2b6a9');r(x+k,y+54,8,19,'#b2b6a9');r(x-73,y+k,19,8,'#b2b6a9');r(x+54,y+k,19,8,'#b2b6a9');}}for(let park of parks){let {x,y,w,h}=park;r(x,y,w,h,'#647e65');r(x+w/2-15,y,30,h,'#b7b29c');r(x,y+h/2-15,w,30,'#b7b29c');circ(x+w/2,y+h/2,37,'#b9b6a3',cg);circ(x+w/2,y+h/2,25,'#527f86',cg);circ(x+w/2,y+h/2,5,'#c2d5cd',cg);for(let i=0;i<5;i++)r(x+35+i*70,y+h-35,27,9,'#786a4d');}for(let a of parking){r(a.x,a.y,a.w,a.h,'#535c5b');for(let j=0;j<2;j++)for(let i=0;i<6;i++){r(a.x+10+i*58,a.y+20+j*160,2,95,'#c1bda4');}txt('PARKING',a.x+185,a.y+352,'#aeb9b1',19,'center',800,cg);}for(let b of buildings){let {x,y,w,h}=b;r(x+11,y+14,w,h,'#263a3a66');r(x,y,w,h,'#4a5855');r(x+5,y+5,w-10,h-10,b.color);r(x+12,y+12,w-24,h-24,b.roof===1?'#777f79':'#929991');for(let i=0;i<h-30;i+=26)r(x+8,y+18+i,w-16,1,'#626e6a45');if(b.roof===1){r(x+30,y+30,w-60,h-60,'#858f89');r(x+35,y+35,w-70,12,'#aab4a6');}for(let i=0;i<2;i++){let xx=x+28+i*65,yy=y+36+i*110;r(xx+5,yy+5,36,44,'#34444255');r(xx,yy,36,44,'#c4c7b7');r(xx+5,yy+5,26,26,'#515f5e');for(let k=0;k<5;k++)l(xx+6,yy+7+k*5,xx+29,yy+7+k*5,'#86948c',1);}r(x,y+h-16,w,16,'#526661');for(let i=0;i<5;i++)r(x+8+i*31,y+h-12,22,7,'#b8c4b6');if(b.type){r(x+9,y+h-40,w-18,25,b.type==='job'?'#8d7048':'#405b5b');txt(b.name,x+w/2,y+h-23,'#f0e7cb',12,'center',800,cg);r(b.door.x-15,y+h-3,30,16,'#304746');}else txt(b.name,x+w/2,y+h/2+25,'#495653',10,'center',700,cg);}for(let t of trees){circ(t.x+7,t.y+8,t.r,'#263d3855',cg);circ(t.x,t.y,t.r,'#3c6152',cg);circ(t.x-4,t.y-5,t.r*.68,'#78917a',cg);circ(t.x+6,t.y+4,t.r*.53,'#567966',cg);}for(let t of streetProps){r(t.x+3,t.y+3,8,19,'#273a3955');r(t.x,t.y,5,17,'#29383b');circ(t.x+2,t.y,6,'#d9d2a8',cg);}seed=353;for(let i=0;i<12000;i++){let x=sr()*WW,y=sr()*WH;r(x,y,1,1,'#cbd3c212');}}
bakeCity();function marker(q,color,label){let pulse=1+.15*Math.sin(time*5);circ(q.x,q.y,20*pulse,color+'30');g.strokeStyle=color;g.lineWidth=2;g.beginPath();g.arc(q.x,q.y,14*pulse,0,TAU);g.stroke();if(label)txt(label,q.x,q.y-25,color,10,'center',800);}
function drawInterior(){rect(0,0,800,570,'#adb4a3');for(let y=16;y<554;y+=32)for(let x=16;x<784;x+=32){rect(x,y,31,31,(x+y)%64===32?'#b8bdab':'#b0b6a5');}rect(16,16,768,35,'#687d77');txt(scene.b.name,400,39,'#eee8d2',17,'center',900);for(let a of scene.solids){let {x,y,w,h,type}=a;rect(x+4,y+6,w,h,'#3c4c4655');rect(x,y,w,h,type==='wall'?'#304645':'#62756e');if(type!=='wall'){rect(x+3,y+3,w-6,h-6,type==='cooler'?'#9dbbb6':type==='bed'?'#d6ddcb':type==='table'?'#a58f73':'#919e91');if(type==='shelf'||type==='cooler'||type==='rack'){for(let yy=y+8;yy<y+h-7;yy+=24)for(let xx=x+7;xx<x+w-10;xx+=13)rect(xx,yy,9,16,['#c9ab71','#a57565','#c1c4a4','#71958d'][Math.floor((xx+yy)/13)%4]);}if(type==='counter'){rect(x+w-39,y+7,27,23,'#354d4e');rect(x+w-35,y+9,19,8,'#bbcdba');}if(type==='bed')rect(x+8,y+7,34,h-14,'#e8ebde');}outline(x,y,w,h,'#334744',1);}for(let a of scene.actions)marker(a,a.kind==='rob'||a.kind==='steal'?'#b96c5d':'#437a62','');marker(scene.exit,'#e3be70','EXIT');}
function drawCar(v){g.save();g.translate(v.x,v.y);g.rotate(v.dir);rect(-24,-12,53,28,'#182b2b60');for(let x of [-16,13])for(let y of [-14,10])rect(x,y,10,5,'#18272b');let c=v.dead?'#414c4b':v.color;rect(-25,-12,50,24,c);rect(-22,-10,44,20,c);outline(-25,-12,50,24,'#27383c',1.5);rect(-12,-9,7,18,'#394e55');rect(9,-9,7,18,'#354d54');rect(-4,-9,13,18,c);rect(-4,-10,13,2,'#c6ccc04a');rect(20,-10,5,5,v.dead?'#7f8580':'#e9e2b4');rect(20,5,5,5,v.dead?'#7f8580':'#e9e2b4');rect(-25,-10,4,5,'#ba685e');rect(-25,5,4,5,'#ba685e');if(v.hp<40){circ(-18,0,8,'#38413db0');circ(-24+Math.sin(time*6)*4,-3,7,'#777e7866');}if(v.police){rect(-3,-11,6,22,'#2c414e');rect(-3,-10,6,7,Math.floor(time*8)%2?'#ed7770':'#7e514d');rect(-3,3,6,7,Math.floor(time*8)%2?'#526d87':'#7fbaff');}if(v.owned&&!v.driver){circ(0,0,3,'#d1edaa');}if(v.workVehicle){rect(-9,-8,18,16,'#34575c');txt(v.kind==='救急車'?'+':v.kind==='バス'?'BUS':v.kind==='タクシー'?'T':'D',0,4,'#f7e4ac',9,'center',900);}if(v===p.car){outline(-27,-14,54,28,'#e7d7a0',1.5);}g.restore();}
function drawActor(a,player=false){g.save();g.translate(a.x,a.y);g.rotate(a.dir||0);let c=player?(member>=0?gangs[member].color:'#e5c484'):a.color;if(a.dead){g.rotate(.5);rect(-15,-7,27,14,'#213a3a55');rect(-15,-5,17,4,'#4b5350');rect(-15,1,17,4,'#4b5350');rect(-5,-7,16,14,c);circ(12,0,5,'#bdad98');g.restore();return;}let step=Math.sin(a.step*.13)*3;circ(3,4,13,'#1c30304f');rect(-9+step,-6,10,5,'#374745');rect(-9-step,1,10,5,'#374745');circ(0,0,10,c);rect(-4,-10,13,5,c);rect(-4,5,13,5,c);circ(4,0,5.5,player?'#d0b19a':'#c3a58b');if(a.role==='cop'||a.cityKind==='fighter'||a.cityKind==='officer'||a.cityKind==='patrol'){rect(1,-6,7,12,'#293f57');rect(7,-4,12,4,'#29353a');}if(player&&p.weapon!==1){rect(8,-2,p.weapon===3?20:13,4,'#243437');}if(player){g.strokeStyle='#fff2c8';g.lineWidth=1;g.beginPath();g.arc(0,0,13,0,TAU);g.stroke();}g.restore();if(!player&&a.cityKind==='injured')txt('+',a.x,a.y-18,'#a5e3f0',15,'center',900);if(!player&&a.panic>0&&!a.cityKind)txt('!',a.x,a.y-18,'#f3df9a',13,'center',900);
  if(!player&&!a.dead&&a.residentId&&!p.car&&dist(a,p)<95){let r=life.residents[a.residentId];if(r)txt(r.name,a.x,a.y-23,'#f5e8c7',10,'center',700);}
}
function drawMap(ctx,w,h,large){let sx=w/WW,sy=h/WH;rect(0,0,w,h,'#38484b',ctx);for(let b of blocks)rect(b.x*sx,b.y*sy,b.w*sx,b.h*sy,'#7b887f',ctx);for(let b of parks)rect(b.x*sx,b.y*sy,b.w*sx,b.h*sy,'#58735e',ctx);for(let b of buildings)rect(b.x*sx,b.y*sy,b.w*sx,b.h*sy,'#56645e',ctx);for(let b of facilities){let x=b.door.x*sx,y=b.door.y*sy;circ(x,y,large?5:3,b.type==='job'?'#f1ca76':'#a1d5ad',ctx);if(large)txt(b.name,x,y-9,'#e4ebd9',10,'center',700,ctx);}cityMap(ctx,w,h,large);gangMap(ctx,w,h,large);careerMap(ctx,w,h,large);let target=mission?.target;if(target)circ(target.x*sx,target.y*sy,large?7:5,'#ffcf73',ctx);if(waypoint)circ(waypoint.x*sx,waypoint.y*sy,large?6:4,'#d6a1df',ctx);for(let v of cars)if(v.police&&!v.dead)circ(v.x*sx,v.y*sy,large?4:2.5,'#87baff',ctx);for(let a of people)if(a.role==='cop'&&!a.dead)circ(a.x*sx,a.y*sy,large?3:2,'#87baff',ctx);let pos=scene?scene.b.door:p;circ(pos.x*sx,pos.y*sy,large?6:4,'#fff9e8',ctx);if(!large&&!scene){ctx.strokeStyle='#e9e7ca77';ctx.lineWidth=.8;ctx.strokeRect((cam.x-Vw/(2*zoom))*sx,(cam.y-Vh/(2*zoom))*sy,Vw/zoom*sx,Vh/zoom*sy);}
  drawBusinessMap(ctx, w, h, large);
}
function renderWorld() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  rect(0, 0, Vw, Vh, '#182427');
  g.save();
  g.translate(Vw / 2 + (shake ? rand(-shake, shake) : 0), Vh / 2 + (shake ? rand(-shake, shake) : 0));
  g.scale(zoom, zoom);
  g.translate(-cam.x, -cam.y);
  if (scene) drawInterior();
  else {
    g.drawImage(cityLayer, 0, 0);
    for (let b of facilities)
      marker(
        b.door,
        b.type === 'job' ? '#f2cf79' : '#b9dfb4',
        b.type === 'garage' ? 'GARAGE / FUEL [E]' : b.code
      );
    if (mission) marker(mission.target, '#ffd37a', 'OBJECTIVE');
    if (waypoint) marker(waypoint, '#d5a8e8', 'WAYPOINT');
    cityDraw();
    gangDraw();
  }
  careerDraw();
  let b = worldPeople();
  for (let a of b) if (a.dead) drawActor(a);
  for (let d of worldDrops()) {
    rect(d.x - 7, d.y - 4, 14, 8, '#a4ce91');
    outline(d.x - 7, d.y - 4, 14, 8, '#456f4d');
  }
  if (!scene)
    for (let v of cars)
      if (Math.abs(v.x - cam.x) < Vw / (2 * zoom) + 70 && Math.abs(v.y - cam.y) < Vh / (2 * zoom) + 70)
        drawCar(v);
  for (let a of b)
    if (
      !a.dead &&
      Math.abs(a.x - cam.x) < Vw / (2 * zoom) + 30 &&
      Math.abs(a.y - cam.y) < Vh / (2 * zoom) + 30
    )
      drawActor(a);
  if (!p.car) drawActor(p, true);
  for (let q of bullets) line(q.px, q.py, q.x, q.y, '#f6db9d', 1.8);
  for (let f of fx) {
    g.globalAlpha = clamp(f.life / f.max, 0, 1);
    circ(f.x, f.y, 2, f.c);
  }
  g.globalAlpha = 1;
  g.restore();
  if (!scene) {
    let hour = ((1060 + time * 3) % 1440) / 60,
      night =
        hour > 19 ? Math.min(0.25, (hour - 19) * 0.05) : hour < 6 ? Math.min(0.25, (6 - hour) * 0.05) : 0;
    if (night) rect(0, 0, Vw, Vh, `rgba(16,35,65,${night})`);
  }
  if (p.hurt > 0) {
    g.strokeStyle = `rgba(213,76,65,${p.hurt * 2})`;
    g.lineWidth = 20;
    g.strokeRect(0, 0, Vw, Vh);
  }
  if (mode === 'play' && !p.car && mouse.active) {
    line(mouse.x - 8, mouse.y, mouse.x - 3, mouse.y, '#f1ead7');
    line(mouse.x + 3, mouse.y, mouse.x + 8, mouse.y, '#f1ead7');
    line(mouse.x, mouse.y - 8, mouse.x, mouse.y - 3, '#f1ead7');
    line(mouse.x, mouse.y + 3, mouse.x, mouse.y + 8, '#f1ead7');
  }
}
// City simulation: independently scheduled incidents, faction reputation and territorial control.
const gangs=[{name:'IRON JACKALS',short:'JACKALS',color:'#df9660'},{name:'VIOLET CREW',short:'VIOLET',color:'#bca2ee'},{name:'DOCK UNION',short:'UNION',color:'#76cbbf'}];
const eventTypes=[{id:'clash',name:'ギャング抗争',duration:95},{id:'raid',name:'縄張り争い',duration:105},{id:'robbery',name:'ひったくり',duration:75},{id:'breakdown',name:'故障車の救援',duration:100},{id:'aid',name:'負傷者の救護',duration:80},{id:'cargo',name:'落とし物の返却',duration:110}];
let cityEvents=[],eventShots=[],territory=[],reputation=[],eventLog=[],eventNext=0,eventSerial=0,eventDeck=[],eventStats={},eventClock=0;
const gangHQ=[{x:300,y:506},{x:1500,y:506},{x:2700,y:1706}];const gangRanks=[{name:'新人',xp:0},{name:'構成員',xp:60},{name:'幹部',xp:180},{name:'副頭目',xp:360},{name:'頭目',xp:540}];let member=-1,gangXP=[0,0,0],gangJobs=[0,0,0],gangTask=null,gangMenu=-1,gangCompleted=0;
function gangRank(f=member){return f<0?null:gangRanks[gangLevel(f)];}
function gangInit(){member=-1;gangXP=[0,0,0];gangJobs=[0,0,0];gangTask=null;gangMenu=-1;gangCompleted=0;$('gangOverlay').classList.add('hidden');}
function gangEarn(f,xp){if(f!==member)return;let old=gangRank()?.name,r=gangRecord(f);if(r.xpDay!==dayNow()){r.xpDay=dayNow();r.dailyXP=0;}let gain=Math.min(xp,Math.max(0,75-r.dailyXP));r.dailyXP+=gain;gangXP[f]+=gain;let rank=gangRank().name;if(old!==rank)cityLog(gangs[f].short+' / '+rank+' に昇格');}
function gangLeave(expelled=false){if(member<0)return;let f=member;member=-1;gangTask=null;changeRep(f,expelled?-25:-15);cityLog(gangs[f].short+(expelled?' から除名された':' から脱退した'),true);}
function gangJoin(f) {
  if (life.contacts[f] < 2 && reputation[f] < 15) {
    feed('紹介が必要です。構成員と話すか、組織から信頼を得てください。');
    return false;
  }
  if (member !== -1 || reputation[f] < 0 || wanted) return false;
  member = f;
  changeRep(f, 15);
  for (let i = 0; i < gangs.length; i++) if (i !== f) changeRep(i, -15);
  cityLog(gangs[f].name + ' に加入 / ' + gangRank().name);
  journal(gangs[f].short + ' に加入');
  return true;
}
function gangOpen(f){if(mode!=='play')return;gangMenu=f;mode='gang';keys.clear();mouse.down=false;$('gangOverlay').classList.remove('hidden');gangMenuRender();}
function gangClose(){if(mode!=='gang')return;$('gangOverlay').classList.add('hidden');gangMenu=-1;mode='play';keys.clear();updateUI();}
function gangMenuRender(){let f=gangMenu;if(f<0)return;let own=member===f,el=$('gangTitle');el.textContent=gangs[f].name;el.style.color=gangs[f].color;let desc=$('gangDescription'),buttons=$('gangButtons');buttons.replaceChildren();function add(label,fn,disabled=false){let b=document.createElement('button');b.textContent=label;b.disabled=!!disabled;b.onclick=()=>{fn();if(mode==='gang')gangMenuRender();};buttons.append(b);return b;}if(!own){desc.textContent='評判 '+reputation[f]+' / 紹介 '+life.contacts[f]+'/2（会話または評判15以上）';add('拠点の構成員と話す',()=>{if(life.lastContact!==undefined&&time-life.lastContact<20){feed('別の機会に話しましょう');return;}life.lastContact=time;life.contacts[f]=Math.min(2,life.contacts[f]+1);journal(gangs[f].short+' の構成員と面識を得た');});add(member>=0?'他組織に所属中':'加入する',()=>{if(gangJoin(f))gangClose();},member>=0||reputation[f]<0||wanted>0||(life.contacts[f]<2&&reputation[f]<15));return;}let r=gangRecord(f),rank=gangLevel(f);desc.textContent='所属：'+gangRank().name+' / XP '+gangXP[f]+' / 組織資金 $'+emp.gangFunds[f]+' / 支配 '+territory.filter(x=>x===f).length+'地区 / 貢献日 '+r.days.length+' / 依頼種別 '+Object.keys(r.types).length+'/3 / 信頼 '+reputation[f];if(gangTask){desc.textContent+=' / 進行中：'+gangTask.name;add('依頼を取り消す（報酬なし）',()=>{gangTask=null;cityLog('組織の依頼を取り消した');});}else{let done=r.jobDay===dayNow();if(done)desc.textContent+=' / 本日の依頼は完了済み';for(let [kind,label] of [[0,'連絡便を選ぶ'],[1,'巡回を選ぶ'],[2,'抗争支援を選ぶ']])add(label,()=>{if(gangStartTask(kind))gangClose();},done);}if(rank>=1){let i=territory[blockId(position())]===f?blockId(position()):territory.findIndex(x=>x===f);let org=emp.gangFunds[f]>=60;add('仲間に巡回を委任（'+(org?'組織資金 $60':'自費 $40')+'）',()=>{if(i<0)return;if(org){if(emp.gangFunds[f]<60)return;emp.gangFunds[f]-=60;}else if(!pay(40))return;let a=cityActor(cityPoint(blocks[i]),f,'patrol',null);a.route=blockRoute(blocks[i]);a.idx=1;a.blockIndex=i;a.retireAt=time+60;districtImpact(i,3,0);empLog('巡回を委任した');},i<0||(!org&&cash<40));}if(rank>=2)add('地区の復旧に組織資金 $140 を投入',()=>{let i=life.districts.map((d,i)=>({d,i})).filter(x=>territory[x.i]===f).sort((a,b)=>a.d.safety-b.d.safety)[0]?.i;if(i==null||emp.gangFunds[f]<140)return;emp.gangFunds[f]-=140;districtImpact(i,12,8);empLog('組織が地区の復旧を支援した');},emp.gangFunds[f]<140||!territory.includes(f));if(rank>=3)add('副頭目：地区の安定を優先する（$180）',()=>{let day=dayNow();if(emp.policyDay[f]===day||emp.gangFunds[f]<180)return;emp.gangFunds[f]-=180;emp.policyDay[f]=day;for(let i=0;i<territory.length;i++)if(territory[i]===f)districtImpact(i,4,3);empLog('組織方針：支配地区の安定を優先');},emp.gangFunds[f]<180||emp.policyDay[f]===dayNow());if(rank>=4)add('頭目：組織報酬 $120（1日1回）',()=>{let day=dayNow();emp.salaryDay??=[-1,-1,-1];if(emp.salaryDay[f]===day||emp.gangFunds[f]<120)return;emp.salaryDay[f]=day;emp.gangFunds[f]-=120;cash+=120;empLog('頭目として組織報酬を受け取った');},emp.gangFunds[f]<120||emp.salaryDay?.[f]===dayNow());add('組織から脱退する',()=>{gangLeave();gangClose();});}
function gangStartTask(preferred=null){if(member<0||gangTask)return false;let f=member,r=gangRecord(f);if(r.jobDay===dayNow()){cityLog('本日の組織依頼は完了済み');return false;}let kind=preferred===null?gangJobs[f]%3:preferred,own=blocks.map((b,i)=>({b,i})).filter(o=>territory[o.i]===f),spots=own.length?own:blocks.map((b,i)=>({b,i}));if(kind===2){let e=cityEvents.find(e=>(e.type==='clash'||e.type==='raid')&&(e.attacker===f||e.defender===f));if(!e){let available=own.filter(o=>!cityEvents.some(e=>e.block===o.i));if(!available.length||cityEvents.length>=3){cityLog('現在は抗争の依頼を受けられません。少し時間を置いてください');return false;}e=spawnCityEvent('clash',choose(available).i);if(!e){cityLog('緊張が低い時期は抗争依頼が発生しません');return false;}}if(!e)return false;gangTask={f,kind:'war',name:'抗争支援',eventId:e.id,target:{x:e.x,y:e.y},remaining:e.remaining,reward:260,xp:70,arrived:false};}else{let q=choose(spots.filter(o=>dist(cityPoint(o.b),gangHQ[f])>350).length?spots.filter(o=>dist(cityPoint(o.b),gangHQ[f])>350):spots);let target=cityPoint(q.b);gangTask={f,kind:kind===0?'courier':'patrol',name:kind===0?'組織の連絡便':'縄張り巡回',target,remaining:180,reward:kind===0?160:210,xp:kind===0?35:45,stage:0,visited:[],points:kind===1?[target,...spots.filter(o=>o.i!==q.i).sort((a,b)=>dist(cityPoint(a.b),target)-dist(cityPoint(b.b),target)).slice(0,2).map(o=>cityPoint(o.b))]:[]};}cityLog('組織の依頼：'+gangTask.name);return true;}
function gangFinish(ok,reason){let t=gangTask;if(!t)return;gangTask=null;if(ok&&member===t.f){let r=gangRecord(t.f);r.jobDay=dayNow();r.days=[...new Set([...r.days,dayNow()])];r.types[t.kind]=(r.types[t.kind]||0)+1;cash+=t.reward;stats.earned+=t.reward;gangJobs[t.f]++;gangCompleted++;changeRep(t.f,8);gangEarn(t.f,t.xp);emp.gangFunds[t.f]=Math.min(2000,emp.gangFunds[t.f]+Math.round(t.reward*.35));cityLog(reason+' / +$'+t.reward+' / XP +'+t.xp);tone('pickup');}else cityLog(reason,true);}
function gangInteract(){let t=gangTask;if(!t||t.f!==member||t.kind==='war'||dist(p,t.target)>56)return;if(t.kind==='courier'){if(t.stage===0){t.stage=1;t.target=gangHQ[t.f];cityLog('連絡便を回収。拠点へ戻る');}else gangFinish(true,'連絡便を届けた');}else{t.stage++;if(t.stage>=t.points.length)gangFinish(true,'縄張り巡回を完了');else{t.target=t.points[t.stage];cityLog('巡回地点 '+t.stage+'/'+t.points.length+' を確認');}}}
function gangTick(dt){if(member>=0&&reputation[member]<=-30)gangLeave(true);let t=gangTask;if(!t)return;t.remaining-=dt;if(t.kind==='war'){let e=cityEvents.find(e=>e.id===t.eventId);if(e){t.remaining=e.remaining;if(!scene&&dist(p,t.target)<180)t.arrived=true;}else gangFinish(false,'抗争支援：現場は解散した');}else if(t.remaining<=0)gangFinish(false,'組織の依頼：時間切れ');}
function gangWarResult(e,winner){let t=gangTask;if(t?.kind==='war'&&t.eventId===e.id){let ok=winner===t.f&&t.arrived&&e.contribution[t.f]>0;gangFinish(ok,ok?'抗争支援完了':'抗争支援失敗：勝利と実際の貢献が必要');}}
function gangOptions(){if(scene||p.car)return [];let out=gangHQ.map((q,f)=>({...q,kind:'ganghq',ref:f,label:gangs[f].short+' の拠点'}));let t=gangTask;if(t&&t.kind!=='war'){out.unshift({...t.target,kind:'gangtask',label:t.kind==='patrol'?'巡回地点を確認':t.stage===0?'連絡便を受け取る':'連絡便を届ける'});if(t.kind==='courier'&&t.stage===1)out=out.filter(o=>o.kind!=='ganghq'||o.ref!==t.f);}return out;}
function gangDraw(){for(let f=0;f<3;f++)marker(gangHQ[f],gangs[f].color,gangs[f].short+' HQ');if(gangTask)marker(gangTask.target,'#f4d38e','◆ '+gangTask.name);}
function gangMap(ctx,w,h,large){let sx=w/WW,sy=h/WH;for(let f=0;f<3;f++){let q=gangHQ[f],x=q.x*sx,y=q.y*sy,n=large?7:4;rect(x-n,y-n,n*2,n*2,gangs[f].color,ctx);if(large)txt(gangs[f].short+' HQ',x,y-12,gangs[f].color,10,'center',800,ctx);}if(gangTask){let q=gangTask.target,x=q.x*sx,y=q.y*sy;txt('◆',x,y+4,'#ffe3a0',large?22:13,'center',900,ctx);}}
function gangUI(){let el=$('memberLine');el.textContent=member<0?'所属なし / 地図のHQで加入':gangs[member].short+' / '+gangRank().name+' / XP '+gangXP[member];el.style.color=member<0?'#b9c9c9':gangs[member].color;let t=gangTask;let pos=scene?scene.b.door:p;$('gangTaskLine').textContent=t?'◆ '+t.name+' / '+Math.round(dist(pos,t.target)/3)+'m / '+Math.ceil(t.remaining)+'秒'+(t.kind==='war'?(t.arrived?' / 現場到着済':' / 現場へ移動'):t.kind==='patrol'?' / '+t.stage+'/'+t.points.length:t.stage===0?' / 回収':' / 拠点へ帰還'):'';}
function cityInit(){gangInit();cityEvents=[];eventShots=[];territory=blocks.map(b=>b.i<=1?0:b.i>=3?2:1);reputation=[0,0,0];eventLog=[];eventNext=25;eventSerial=0;eventDeck=['breakdown','robbery','aid','cargo'];eventStats={resolved:0,helped:0,wars:0};eventClock=0;for(let i=0;i<blocks.length;i+=2){let b=blocks[i],route=blockRoute(b),q=route[0],a=cityActor(q,territory[i],'patrol',null);a.route=route;a.idx=1;a.blockIndex=i;}}
function cityActor(q,faction,kind,e){let a=actor(q.x,q.y,kind==='patrol'||kind==='fighter'?'gang':'event');a.cityKind=kind;a.faction=faction;a.eventId=e?.id??null;a.hp=kind==='fighter'?85:kind==='patrol'?75:65;a.color=faction>=0?gangs[faction].color:kind==='thief'?'#c17b69':kind==='officer'?'#79a8d5':'#d8cba4';a.panic=0;people.push(a);if(e)e.actors.push(a);return a;}
function cityPoint(b){return {x:b.i*S+300,y:b.j*S+96};}
function cityOutdoorFree(x,y,r=15){return x>r&&y>r&&x<WW-r&&y<WH-r&&!buildings.some(a=>{let dx=x-clamp(x,a.x,a.x+a.w),dy=y-clamp(y,a.y,a.y+a.h);return dx*dx+dy*dy<r*r;});}
function cityLog(s,bad=false){eventLog.unshift({s,t:time});eventLog=eventLog.slice(0,6);feed(s,bad);}
function nextEventType(){if(!eventDeck.length){eventDeck=eventTypes.map(t=>t.id);for(let i=eventDeck.length-1;i>0;i--){let j=Math.floor(rand(0,i+1));[eventDeck[i],eventDeck[j]]=[eventDeck[j],eventDeck[i]];}}return eventDeck.shift();}
function spawnCityEvent(type=nextEventType(),blockIndex=null){let q8=progress();let war8=['clash','raid'].includes(type);if(war8&&(time-q8.lastWar<190||q8.warDay===dayNow()&&q8.warCount>=1))return null;let t=eventTypes.find(t=>t.id===type);if(!t||cityEvents.length>=3)return null;let pos=scene?scene.b.door:p;let candidates=blocks.map((b,i)=>({b,i,q:cityPoint(b)})).filter(o=>!cityEvents.some(e=>e.block===o.i)&&dist(o.q,pos)>190&&dist(o.q,pos)<1400);if(!candidates.length)candidates=blocks.map((b,i)=>({b,i,q:cityPoint(b)})).filter(o=>!cityEvents.some(e=>e.block===o.i));candidates.sort((a,b)=>dist(a.q,pos)-dist(b.q,pos));let loc=blockIndex===null?choose(candidates.slice(0,Math.min(5,candidates.length))):{b:blocks[blockIndex],i:blockIndex,q:cityPoint(blocks[blockIndex])};if(!loc||cityEvents.some(e=>e.block===loc.i))return null;let e={id:++eventSerial,type,name:t.name,block:loc.i,x:loc.q.x,y:loc.q.y,remaining:t.duration,duration:t.duration,actors:[],contribution:[0,0,0],stage:'active',reward:0,vehicle:null,officers:false};cityEvents.push(e);if(war8){q8.lastWar=time;if(q8.warDay!==dayNow()){q8.warDay=dayNow();q8.warCount=0;}q8.warCount++;}let q=(dx,dy=0)=>({x:e.x+dx,y:e.y+dy});if(type==='clash'||type==='raid'){e.defender=territory[e.block];let adjacent=blocks.map((b,i)=>({b,i})).filter(o=>Math.abs(o.b.i-loc.b.i)+Math.abs(o.b.j-loc.b.j)===1&&territory[o.i]!==e.defender);e.attacker=adjacent.length?territory[choose(adjacent).i]:choose([0,1,2].filter(i=>i!==e.defender));for(let i=0;i<4;i++){cityActor(q(-130+i*15,-24+(i%2)*40),e.attacker,'fighter',e);cityActor(q(130-i*15,-24+(i%2)*40),e.defender,'fighter',e);}e.reward=180;e.warmup=18;cityLog(t.name+'：'+gangs[e.attacker].short+' vs '+gangs[e.defender].short,true);}else if(type==='robbery'){e.victim=cityActor(q(-25),-1,'victim',e);e.thief=cityActor(q(45),-1,'thief',e);e.thief.route=blockRoute(loc.b);e.thief.idx=1;e.stage='chase';e.reward=100;cityLog('ひったくり発生：被害者を助けられます');}else if(type==='breakdown'){e.vehicle=vehicle(e.x+20,e.y-37,0,'#bdb18f');e.vehicle.hp=28;e.vehicle.eventLocked=true;cars.push(e.vehicle);e.victim=cityActor(q(-18),-1,'victim',e);e.reward=75;cityLog('故障車：立ち往生している運転手がいます');}else if(type==='aid'){e.victim=cityActor(q(0),-1,'injured',e);e.victim.hp=18;e.reward=90;cityLog('救護要請：負傷者がいます');}else{e.victim=cityActor(q(165),-1,'victim',e);e.stage='pickup';e.reward=65;cityLog('落とし物：持ち主に届けられます');}return e;}
function changeRep(f,delta){if(f>=0)reputation[f]=clamp(reputation[f]+delta,-100,100);}
function finishCityEvent(e,success,reason,winner=null){if(!cityEvents.includes(e))return;let paid=0;if(success){eventStats.resolved++;if(winner===null){eventStats.helped++;paid=e.reward;}else{eventStats.wars++;if(e.type==='raid'&&winner===e.attacker){territory[e.block]=winner;for(let a of people)if(a.cityKind==='patrol'&&a.blockIndex===e.block){a.faction=winner;a.color=gangs[winner].color;a.angryUntil=0;}}if(e.contribution[winner]>0){paid=e.reward+Math.min(120,Math.round(e.contribution[winner]*.35));changeRep(winner,12);}}}gangWarResult(e,winner);if(winner===member&&member>=0&&e.contribution[winner]>0)gangEarn(winner,25);if(paid){cash+=paid;stats.earned+=paid;cityLog(reason+' / +$'+paid);tone('pickup');}else cityLog(reason,!success);for(let a of e.actors){a.retireAt=time+(a.dead?16:5);a.cityKind='retiring';}if(e.vehicle){e.vehicle.eventLocked=false;if(success)e.vehicle.hp=100;}cityEvents=cityEvents.filter(x=>x!==e);
  for (const hook of onCityEventEnd) hook(e, success, reason, winner);
}
function eventPosition(e){if(e.type==='robbery')return e.stage==='chase'?e.thief:e.victim;if(e.type==='cargo'&&e.stage==='return')return e.victim;return e;}
function cityOptions(){if(scene||p.car)return [];let opts=[];for(let e of cityEvents){if(e.type==='clash'||e.type==='raid')continue;if(e.type==='robbery'){if(e.stage==='chase')opts.push({x:e.thief.x,y:e.thief.y,kind:'cityevent',ref:e,label:'ひったくり犯から荷物を取り戻す'});else opts.push({...e.victim,kind:'cityevent',ref:e,label:'被害者に荷物を返す'});}else if(e.type==='breakdown')opts.push({...e.victim,kind:'cityevent',ref:e,label:'故障車を応急修理する'});else if(e.type==='aid')opts.push({...e.victim,kind:'cityevent',ref:e,label:'負傷者を救護する'});else opts.push({...eventPosition(e),kind:'cityevent',ref:e,label:e.stage==='pickup'?'落とし物を拾う':'持ち主に返す'});}return opts;}
function cityInteract(e){if(!cityEvents.includes(e)||e.victim?.dead||e.vehicle?.dead)return;if(e.type==='robbery'&&e.stage==='chase'){e.stage='return';e.thief.cityKind='retiring';e.thief.retireAt=time+4;cityLog('荷物を回収。被害者の元へ戻ろう');return;}if(e.type==='cargo'&&e.stage==='pickup'){e.stage='return';cityLog('落とし物を回収。持ち主の元へ');return;}if(e.type==='aid')e.victim.hp=65;finishCityEvent(e,true,e.name+'：解決');}
function cityPlayerHit(a,n){if(!a.cityKind||a.dead)return;n=Math.min(a.hp,n);if(a.faction>=0){let e=cityEvents.find(e=>e.id===a.eventId);changeRep(a.faction,-Math.max(2,Math.round(n*(a.faction===member?.35:.1))));if(a.faction===member){cityLog("味方を攻撃：組織からの信頼が低下",true);}a.angryUntil=time+25;if(e&&(e.type==='clash'||e.type==='raid')){let other=a.faction===e.attacker?e.defender:e.attacker;e.contribution[other]+=Math.min(a.hp,n);changeRep(other,Math.max(1,Math.round(n*.04)));}}if(a.cityKind==='thief'&&a.hp<=n){let e=cityEvents.find(e=>e.id===a.eventId);if(e&&e.stage==='chase'){e.stage='return';cityLog('荷物を回収。被害者の元へ戻ろう');}}}
function cityShoot(a,target,indoors=false){let dir=ang(a,target)+rand(-.07,.07);eventShots.push({x:a.x+Math.cos(dir)*16,y:a.y+Math.sin(dir)*16,px:a.x,py:a.y,vx:Math.cos(dir)*720,vy:Math.sin(dir)*720,life:.65,source:a,damage:a.cityKind==='officer'?17:13});for(let n of people)if(!n.dead&&!n.cityKind&&n.role==='civil'&&dist(n,a)<160){n.panic=Math.max(n.panic,5);n.state='flee';n.fearPoint={x:a.x,y:a.y};if(n.fearRefresh===undefined||n.fearRefresh<time){n.target=null;n.fearRefresh=time+1.5;}}if(!indoors&&dist(a,p)<550){spark(a.x+Math.cos(dir)*17,a.y+Math.sin(dir)*17,'#f5d28a',3);if(dist(a,p)<360)tone('shot');}}
function citySteer(a,q,s,dt,smart=false){let d=dist(a,q);if(d<3)return;if(smart){steer(a,q,s,dt,true);return;}a.dir=ang(a,q);let dx=Math.cos(a.dir)*Math.min(d,s*dt),dy=Math.sin(a.dir)*Math.min(d,s*dt);if(cityOutdoorFree(a.x+dx,a.y,a.r))a.x+=dx;if(cityOutdoorFree(a.x,a.y+dy,a.r))a.y+=dy;a.step+=s*dt;}
function cityUpdate(dt){eventClock+=dt;eventNext-=dt;if(eventNext<=0&&cityEvents.length<3){spawnCityEvent();eventNext=rand(55,90);}let inside=scene;scene=null;try{for(let a of people){if(!a.cityKind||a.dead)continue;a.cool-=dt;if(a.cityKind==='retiring'){if(a.retireAt-time>0){a.retireTarget ||= {x:clamp(a.x+90,20,WW-20),y:clamp(a.y-120,20,WH-20)};citySteer(a,a.retireTarget,65,dt);}continue;}if(a.cityKind==='injured'||a.cityKind==='victim')continue;let e=cityEvents.find(e=>e.id===a.eventId);if(a.cityKind==='thief'){if(a.route){let q=a.route[a.idx];if(dist(a,q)<15){a.idx=(a.idx+1)%a.route.length;q=a.route[a.idx];}citySteer(a,q,108,dt,true);}continue;}let target=null;if(a.cityKind==='fighter'||a.cityKind==='officer'){let foes=(e?.actors||[]).filter(b=>!b.dead&&b!==a&&(a.cityKind==='officer'?b.cityKind==='fighter':b.cityKind==='officer'||(b.cityKind==='fighter'&&b.faction!==a.faction)));target=e?.warmup>0?null:nearest(foes,650,a);}let hostile=!inside&&a.faction>=0&&(a.angryUntil>time||a.faction!==member&&(reputation[a.faction]<=-30||member>=0&&a.cityKind==='fighter'&&e&&(e.attacker===member||e.defender===member)))&&dist(a,p)<340;if(hostile&&(!target||dist(a,p)<dist(a,target)))target=p;if(target){let d=dist(a,target);if(d>155||!los(a,target))citySteer(a,target,87,dt,true);else{a.dir=ang(a,target);if(a.cool<=0){a.cool=rand(.65,1.35);cityShoot(a,target,!!inside);}}}else if(a.route){let q=a.route[a.idx];if(dist(a,q)<15){a.idx=(a.idx+1)%a.route.length;q=a.route[a.idx];}citySteer(a,q,50,dt,true);}}
for(let b of eventShots){b.life-=dt;if(b.life<=0)continue;b.px=b.x;b.py=b.y;let n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy)*dt/6));for(let i=0;i<n;i++){b.x+=b.vx*dt/n;b.y+=b.vy*dt/n;if(!cityOutdoorFree(b.x,b.y,1)){b.life=0;break;}let a=people.find(a=>!a.dead&&a!==b.source&&dist(a,b)<a.r+1&&!(a.faction>=0&&a.faction===b.source.faction)&&!(a.cityKind==='officer'&&b.source.cityKind==='officer'));if(a){if(inside){a.hp-=b.damage;if(a.hp<=0){a.dead=true;a.state='dead';}else if(!a.cityKind){a.panic=8;a.state='flee';}}else hurt(a,b.damage,false);b.life=0;break;}if(!inside&&!(member>=0&&b.source.faction===member&&!(b.source.angryUntil>time))&&dist(p,b)<(p.car?23:p.r)){hurt(p,b.damage);b.life=0;break;}}}eventShots=eventShots.filter(b=>b.life>0);
for(let e of [...cityEvents]){e.remaining-=dt;if(e.warmup>0)e.warmup=Math.max(0,e.warmup-dt);if(e.type==='raid'||e.type==='clash'){let a=e.actors.filter(x=>!x.dead&&x.cityKind==='fighter'&&x.faction===e.attacker).length,d=e.actors.filter(x=>!x.dead&&x.cityKind==='fighter'&&x.faction===e.defender).length;if(!a||!d||e.remaining<=0){let win=a>d?e.attacker:d>a?e.defender:null;if(win===null)finishCityEvent(e,false,e.name+'：両勢力が撤退');else finishCityEvent(e,true,gangs[win].short+' が'+(e.type==='raid'&&win===e.attacker?'縄張りを奪取':'抗争に勝利'),win);continue;}if(e.type==='clash'&&!e.officers&&e.remaining<e.duration-24){e.officers=true;for(let i=0;i<2;i++)cityActor({x:e.x-30+i*60,y:e.y-75},-1,'officer',e);cityLog('抗争現場に警察が到着');}}else if(e.victim?.dead||e.vehicle?.dead){finishCityEvent(e,false,e.name+'：救援できなかった');}else if(e.type==='robbery'&&e.stage==='chase'&&e.thief.dead){e.stage='return';}else if(e.remaining<=0){finishCityEvent(e,false,e.name+'：現場は解散した');}}
people=people.filter(a=>!a.retireAt||time<a.retireAt);if(eventClock>12){eventClock=0;for(let i=0;i<blocks.length;i+=2){if(!people.some(a=>a.cityKind==='patrol'&&a.blockIndex===i&&!a.dead)){let q=blockRoute(blocks[i])[0];if(dist(q,inside?inside.b.door:p)>350){people=people.filter(a=>!(a.cityKind==='patrol'&&a.blockIndex===i&&a.dead));let a=cityActor(q,territory[i],'patrol',null);a.blockIndex=i;a.route=blockRoute(blocks[i]);a.idx=1;}}}}}finally{scene=inside;}}
function cityDraw(){for(let e of cityEvents){let q=eventPosition(e);marker(q,e.type==='clash'||e.type==='raid'?'#ff987e':'#a5e3f0',e.name);if(e.type==='raid'||e.type==='clash'){g.strokeStyle='#e3b9a240';g.lineWidth=2;g.beginPath();g.arc(e.x,e.y,155,0,TAU);g.stroke();}}for(let b of eventShots)line(b.px,b.py,b.x,b.y,'#f0c284',1.6);
  drawBusinesses();
}
function cityMap(ctx,w,h,large){let sx=w/WW,sy=h/WH;for(let i=0;i<blocks.length;i++){let b=blocks[i],f=gangs[territory[i]];rect(b.x*sx,b.y*sy,b.w*sx,b.h*sy,f.color+'32',ctx);ctx.strokeStyle=f.color+'aa';ctx.lineWidth=large?1.5:.7;ctx.strokeRect(b.x*sx,b.y*sy,b.w*sx,b.h*sy);}for(let e of cityEvents){let q=eventPosition(e),x=q.x*sx,y=q.y*sy,c=e.type==='clash'||e.type==='raid'?'#ff927e':'#a5e3f0';circ(x,y,large?7:4,c,ctx);if(large)txt(e.name,x,y+17,'#fff5e8',10,'center',800,ctx);}}
function cityUI(){let pos=scene?scene.b.door:p;let i=clamp(Math.floor(pos.y/S),0,3)*5+clamp(Math.floor(pos.x/S),0,4),f=gangs[territory[i]];$('factionLine').textContent=f.short+' の縄張り';$('factionLine').style.color=f.color;let rep=$('repLine');rep.replaceChildren(...gangs.map((a,i)=>{let el=document.createElement('span');el.style.color=a.color;el.textContent=a.short+' '+(reputation[i]>0?'+':'')+reputation[i];return el;}));let list=$('eventList');list.replaceChildren(...cityEvents.map(e=>{let el=document.createElement('div'),q=eventPosition(e);el.className='eventItem';let text=document.createElement('span');text.textContent=e.name+(e.type==='clash'||e.type==='raid'?' / '+gangs[e.attacker].short+'×'+gangs[e.defender].short+(e.warmup>0?' / 集結中':''):'');let meta=document.createElement('small');meta.textContent=Math.round(dist(pos,q)/3)+'m · '+Math.ceil(e.remaining)+'秒';el.append(text,meta);return el;}));if(!cityEvents.length){let el=document.createElement('div');el.className='muted';el.textContent='現在、事件の報告はありません';list.append(el);}let status=$('eventSummary');status.textContent='救援 '+eventStats.helped+' / 抗争決着 '+eventStats.wars;}

function showOverlay(tag,title,body,label){$('otag').textContent=tag;$('otitle').textContent=title;$('otext').textContent=body;$('start').textContent=label;$('overlay').classList.remove('hidden');}
function play() {
  if (progress().detention > 0) {
    beginDetention();
    return;
  }
  if (mode === 'dead') respawn();
  mode = 'play';
  $('overlay').classList.add('hidden');
  updateUI();
}
function pause() {
  if (mode === 'play') {
    mode = 'pause';
    keys.clear();
    mouse.down = false;
    showOverlay('PAUSED', 'PAUSED.', '街の時間を停止しています。', '再開');
  } else if (mode === 'pause') play();
}
function toggleMap() {
  if (mode === 'map') {
    mode = 'play';
    $('mapOverlay').classList.add('hidden');
    return;
  }
  if (mode !== 'play') return;
  mode = 'map';
  keys.clear();
  mouse.down = false;
  drawMap(mapg, 1000, 800, true);
  $('mapOverlay').classList.remove('hidden');
}
function handleGameKey(k) {
  if (mode === 'career') {
    if (k === 'escape' || k === 'j') careerClose();
    return true;
  }
  if (k === 'j' && mode === 'play') {
    careerOpen();
    return true;
  }
  if (mode === 'gang') {
    if (k === 'escape') gangClose();
    return true;
  }
  if (k === 'escape') {
    if (mode === 'map') toggleMap();
    else pause();
    return true;
  }
  if (k === 'm') {
    toggleMap();
    return true;
  }
  if (mode !== 'play') return false;
  if (k === 'e') interact();
  else if (k === 'f') enterExit();
  else if (k === 'r') reload();
  else if (k === 'weapon') equip(p.weapon === 1 ? 2 : p.weapon === 2 && p.hasShot ? 3 : 1);
  else if (['1', '2', '3'].includes(k)) equip(+k);
  else return false;
  return true;
}
// Career simulation. All shift times use the same accelerated city clock.
const careers=[
 {id:'retail',name:'コンビニ店員',site:'shop',rate:17,bonus:12,kind:'inside',tasks:[['レジ対応',635,235],['品出し',180,165],['床の清掃',440,445]]},
 {id:'cafe',name:'飲食店員',site:'cafe',rate:18,bonus:12,kind:'inside',tasks:[['注文を受ける',635,235],['料理を提供',200,290],['テーブルを片付ける',400,435]]},
 {id:'mechanic',name:'自動車整備士',site:'garage',rate:24,bonus:18,kind:'inside',tasks:[['車両を点検',180,190],['工具を準備',530,180],['整備結果を記録',550,350]]},
 {id:'taxi',name:'タクシー運転手',site:'taxi',rate:16,bonus:35,kind:'drive',vehicle:'タクシー',color:'#d9b968'},
 {id:'truck',name:'トラック運転手',site:'job',rate:21,bonus:40,kind:'drive',vehicle:'配送車',color:'#a9c6b5'},
 {id:'bus',name:'バス運転手',site:'bus',rate:22,bonus:20,kind:'drive',vehicle:'バス',color:'#79b4bb'},
 {id:'guard',name:'警備員',site:'bank',rate:22,bonus:22,kind:'out'},
 {id:'police',name:'警察官',site:'police',rate:28,bonus:28,kind:'out',clean:true},
 {id:'medic',name:'救急隊員',site:'clinic',rate:26,bonus:28,kind:'drive',vehicle:'救急車',color:'#e2ded2',clean:true},
 {id:'owner',name:'小規模店舗経営者',site:'shop',rate:0,bonus:0,kind:'inside',investment:600,tasks:[['在庫を仕入れる',180,165],['売場を整える',440,445],['売上を精算する',635,235]]}
];
const careerRanks=['見習い','正規スタッフ','主任','管理職'];let career,shift,careerMenuOpen=false;
function careerInit(){career={id:null,site:-1,xp:{},shifts:0,tasks:0,income:0,record:0,strikes:0,next:0,lastDay:0,debt:0,hunger:100,missed:0,owner:false,employees:0};shift=null;careerMenuOpen=false;$('careerOverlay').classList.add('hidden');}
function careerNow(){return Math.floor(1060+time*3);}
function careerTime(n){let m=((n%1440)+1440)%1440;return 'D'+(Math.floor(n/1440)+1)+' '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
function careerDef(){return careers.find(c=>c.id===career.id);}
function careerSite(){return facilities[career.site];}
function careerRank(c=careerDef()){if(!c)return 0;let r=workRecord(c.id),xp=career.xp[c.id]||0;return xp>=210&&r.good>=12&&r.rating>=75&&r.leadDays>=3?3:xp>=100&&r.good>=6&&r.rating>=65?2:xp>=35&&r.good>=3&&r.rating>=55?1:0;}
function careerAt(b){return !!b&&(scene?scene.b===b:!p.car&&dist(p,b.door)<90);}
function careerLocal(){return facilities.find(b=>careerAt(b));}
function careerEligible(c){return !wanted&&(!c.clean||(!career.record&&member<0));}
function careerHire(c, b) {
  if (career.id || !careerAt(b) || c.site !== b.type || !careerEligible(c)) return false;
  const site = facilities.indexOf(b);
  if (c.id === 'owner' && !prepareStore(site)) return false;
  career.id = c.id;
  career.site = site;
  career.next = Math.max(careerNow(), progress().nextWork || 0);
  career.strikes = progress().discipline[c.id] || 0;
  feed(c.name + ' として登録しました');
  for (const hook of onCareerHire) hook(c, site);
  return true;
}
function careerOpen(){if(mode!=='play')return;mode='career';careerMenuOpen=true;keys.clear();mouse.down=false;$('careerOverlay').classList.remove('hidden');careerMenuRender();}
function careerClose(){if(mode!=='career')return;mode='play';careerMenuOpen=false;keys.clear();$('careerOverlay').classList.add('hidden');updateUI();}
function careerMenuRender() {
  let c = careerDef(),
    b = careerLocal(),
    panel = $('careerButtons');
  panel.replaceChildren();
  $('careerDescription').textContent = c
    ? c.name +
      ' / ' +
      careerRanks[careerRank(c)] +
      ' / 勤務 ' +
      career.shifts +
      ' 回' +
      (c.id === 'owner' ? ' / 従業員 ' + career.employees + '人' : '') +
      ' / 次回 ' +
      careerTime(career.next)
    : '未就職。職場に行って [J] を押すと応募できます。';
  $('careerAccount').textContent =
    '給与・利益 $' +
    career.income +
    ' / 犯罪歴 ' +
    career.record +
    ' / 欠勤 ' +
    career.missed +
    ' / 未払生活費 $' +
    career.debt +
    ' / 空腹 ' +
    Math.round(100 - career.hunger) +
    '%';
  function btn(label, fn, disabled = false) {
    let el = document.createElement('button');
    el.textContent = label;
    el.disabled = disabled;
    el.onclick = () => {
      fn();
      if (mode === 'career') careerMenuRender();
    };
    panel.append(el);
  }
  if (c) {
    if (shift) {
      btn(
        '退勤（実働分を精算）',
        () => {
          careerEnd('退勤', false);
          careerClose();
        },
        !careerAt(careerSite())
      );
      btn('勤務を中断（評価低下）', () => {
        careerEnd('早退', true);
        careerClose();
      });
    } else {
      btn(
        '出勤 / ' + careerTime(career.next),
        () => {
          if (careerStart()) careerClose();
        },
        !careerAt(careerSite()) ||
          careerNow() < Math.max(career.next, progress().nextWork || 0) ||
          !!wanted ||
          !!(c.clean && member >= 0)
      );
      btn('退職する', () => {
        career.id = null;
        career.site = -1;
        feed('退職しました');
      });
    }
    if (!careerAt(careerSite()))
      btn('職場を地図の目的地に設定', () => {
        waypoint = { ...careerSite().door };
        careerClose();
      });
  } else {
    for (let item of careers) {
      let site = b?.type === item.site ? b : facilities.find(x => x.type === item.site);
      if (!site) continue;
      let here = careerAt(site);
      btn(
        item.name +
          ' / ' +
          (item.investment
            ? career.owner
              ? '店舗所有済'
              : '開業 $' + item.investment
            : '$' + item.rate + '/時') +
          (here ? ' / 応募' : ' / 職場へ'),
        () => {
          if (here) {
            careerHire(item, site);
          } else {
            waypoint = { ...site.door };
            careerClose();
          }
        },
        here && !careerEligible(item)
      );
    }
  }
  if (c?.id === 'owner' && careerAt(careerSite()) && !shift) {
    const asset = empAt(career.site);
    btn(
      '従業員を雇用（準備費 $120） / ' + career.employees + '人',
      () => empHire(asset),
      !asset || asset.staff >= 3
    );
    btn(
      '従業員を1人解雇',
      () => {
        asset.staff = Math.max(0, asset.staff - 1);
        career.employees = asset.staff;
      },
      !asset?.staff
    );
  }
  if (career.debt)
    btn('未払生活費を支払う $' + career.debt, () => {
      if (pay(career.debt)) career.debt = 0;
    });
  if (b?.type === 'garage') {
    $('careerAccount').textContent += ' / 給油は店内 [E] または車で入口付近に停車して [E]';
  }
  for (const hook of onCareerMenu) hook(btn);
}
function careerStart(){let c=careerDef(),b=careerSite();if(!c||shift||!careerAt(b)||wanted||careerNow()<Math.max(career.next,progress().nextWork||0)||c.clean&&member>=0)return false;let n=careerNow();if(progress().homeless&&!life.home&&career.hunger<15){feed("食事をとってから出勤してください",true);return false;}if(n>career.next+SHIFT_LATE)feed('遅刻扱いで出勤');shift={id:c.id,start:n,end:n+360,count:0,stage:0,target:null,vehicle:null,passenger:null,late:n>career.next+SHIFT_LATE};if(c.id==='bus'){let x=Math.floor(b.door.x/S)*S,y=Math.floor(b.door.y/S)*S;shift.route=[{x:x+94,y:y+506},{x:x+506,y:y+506},{x:x+506,y:y+94},{x:x+94,y:y+94}];}if(c.kind==='drive'){let q={x:b.door.x,y:b.door.y+80};let prev=scene;scene=null;let spots=[q,...[[-100,60],[100,60],[0,110],[-160,95],[160,95]].map(([x,y])=>({x:b.door.x+x,y:b.door.y+y}))];q=spots.find(q=>!blocked(q.x,q.y,25)&&!cars.some(v=>!v.dead&&dist(v,q)<52));scene=prev;if(!q){shift=null;feed('業務車両の駐車場所がありません',true);return false;}let v=vehicle(q.x,q.y,0,c.color);v.owned=true;v.workVehicle=true;v.fuel=100;v.kind=c.vehicle;cars.push(v);shift.vehicle=v;}
 careerNextTask();feed(c.name+' / 6時間勤務を開始');return true;}
function careerRoadPoints(b){let x=Math.floor(b.door.x/S)*S,y=Math.floor(b.door.y/S)*S;let points=[];for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){let X=x+i*S,Y=y+j*S;for(let [dx,dy] of [[94,506],[506,506],[506,94],[94,94]]){let q={x:X+dx,y:Y+dy};if(q.x>35&&q.x<WW-35&&q.y>35&&q.y<WH-35&&!buildings.some(z=>q.x>z.x-30&&q.x<z.x+z.w+30&&q.y>z.y-30&&q.y<z.y+z.h+30))points.push(q);}}return points;}
function careerNextTask(){if(!shift)return;let c=careerDef(),b=careerSite(),s=shift;let pts=careerRoadPoints(b);let pos=scene?scene.b.door:p;let near=pts.filter(q=>dist(q,pos)>110&&dist(q,pos)<850);if(!near.length)near=pts;let pick=()=>choose(near);if(c.kind==='inside'){let t=c.tasks[s.count%c.tasks.length];s.target={x:t[1],y:t[2],inside:true};s.label=t[0];}else if(c.kind==='out'){s.target=pick();s.label=c.id==='guard'?'巡回地点の安全確認':'パトロール・安全確認';if(c.id==='police'){let e=cityEvents.find(e=>e.type==='robbery'&&e.stage==='chase'&&!e.thief.dead);if(e){s.eventId=e.id;s.target=eventPosition(e);s.label='事件対応：ひったくり';}else s.eventId=null;}}else {s.stage=0;s.target=pick();s.destination=c.id==='medic'?{...b.door,y:b.door.y+68}:choose(pts.filter(q=>dist(q,s.target)>260&&dist(q,s.target)<1100));if(!s.destination)s.destination={...b.door,y:b.door.y+68};if(c.id==='bus'){s.target=s.route[s.count%s.route.length];s.due=s.start+(s.count+1)*45;}s.label=c.id==='bus'?'停留所 '+(s.count%s.route.length+1)+' / 予定 '+careerTime(s.due):c.id==='taxi'?'乗客を迎えに行く':c.id==='medic'?'患者を迎えに行く':'荷物を積み込む';if(c.id==='medic'){let e=cityEvents.find(e=>e.type==='aid'&&!e.victim.dead);if(e){s.eventId=e.id;s.target={x:e.victim.x,y:e.victim.y};}else s.eventId=null;}if(c.id==='taxi'||c.id==='medic'){let a=actor(s.target.x+22,s.target.y,'event');a.cityKind='victim';a.faction=-1;a.workPassenger=true;a.hp=c.id==='medic'?25:65;people.push(a);s.passenger=a;}}}
function careerTaskDone(){let s=shift,c=careerDef();if(!s)return;s.count++;career.tasks++;if(s.count===(c.kind==='drive'?4:c.kind==='out'?5:6))feed("本日の業務報酬上限に到達。退勤できます");feed(s.label+'：完了 ('+s.count+')');tone('pickup');careerNextTask();}
function careerAct() {
  let s = shift,
    c = careerDef();
  if (!s || !c) return;
  if (c.kind === 'inside') {
    if (scene?.b !== careerSite() || dist(p, s.target) > 56) return;
    startWorkChallenge(c, s);
  } else if (c.kind === 'out') {
    if (scene || p.car || dist(p, s.target) > 56) return;
    if (!s.eventId) {
      startWorkChallenge(c, s);
      return;
    } else {
      let e = cityEvents.find(e => e.id === s.eventId);
      if (e && e.type === 'robbery') {
        if (e.stage === 'chase') {
          cityInteract(e);
          s.target = { ...e.victim };
          s.label = '被害者に荷物を返す';
          return;
        }
        cityInteract(e);
      }
      s.eventId = null;
    }
    careerTaskDone();
  }
}
function careerEnd(reason, bad = false) {
  let s = shift,
    c = careerDef();
  if (!s || !c) return;
  const site = career.site;
  let worked = clamp(careerNow() - s.start, 0, 360),
    rank = careerRank(c),
    q = progress(),
    r = workRecord(c.id),
    day = dayNow(),
    cap = c.kind === 'drive' ? 4 : c.kind === 'out' ? 5 : 6,
    credited = Math.min(s.count, cap),
    quality = Math.max(0.35, 1 - (s.delays || 0) * 0.12);
  let payAmount = credited
    ? Math.round(
        (c.id === 'owner'
          ? credited * 9
          : (Math.min(worked, credited * 75) / 60) * c.rate * (1 + rank * 0.15) + credited * c.bonus * 0.65) *
          quality
      )
    : 0;
  if (bad) payAmount = Math.floor(payAmount * 0.7);
  cash += payAmount;
  career.income += payAmount;
  stats.earned += payAmount;
  career.shifts++;
  let before = careerRank(c);
  if (credited > 0) {
    r.tasks += credited;
    r.paid += payAmount;
    career.xp[c.id] = (career.xp[c.id] || 0) + Math.round(credited * 4 * quality);
    if (
      !bad &&
      credited >= (c.kind === 'drive' ? 1 : 2) &&
      worked >= 45 &&
      quality >= 0.7 &&
      !r.days.includes(day)
    ) {
      r.days.push(day);
      r.good++;
      r.rating = Math.min(100, r.rating + 3);
      q.goodDays = [...new Set([...q.goodDays, day])];
      if (c.id !== 'owner') q.legalIncome += payAmount;
    } else if (bad || quality < 0.7) r.rating = Math.max(0, r.rating - 8);
  }
  if (careerRank(c) > before) feed('昇進：' + careerRanks[careerRank(c)]);
  if (s.passenger) people = people.filter(a => a !== s.passenger);
  if (s.vehicle) {
    s.vehicle.workVehicle = false;
    if (p.car === s.vehicle) {
      s.vehicle.driver = null;
      s.vehicle.speed = 0;
      p.car = null;
      let v = s.vehicle;
      for (let sign of [1, -1]) {
        let q = {
          x: v.x + Math.cos(v.dir + Math.PI / 2) * 36 * sign,
          y: v.y + Math.sin(v.dir + Math.PI / 2) * 36 * sign
        };
        if (!blocked(q.x, q.y, p.r)) {
          p.x = q.x;
          p.y = q.y;
          break;
        }
      }
    }
    cars = cars.filter(v => v !== s.vehicle);
  }
  shift = null;
  q.nextWork = Math.max(q.nextWork, (Math.floor(s.start / 1440) + 1) * 1440 + (s.start % 1440));
  career.next = q.nextWork;
  if (bad || s.late || (s.delays || 0) >= 3) career.strikes++;
  else if (credited >= 2) career.strikes = Math.max(0, career.strikes - 1);
  q.discipline[c.id] = career.strikes;
  feed(reason + ' / ' + (c.id === 'owner' ? '営業利益' : '給与') + ' +$' + payAmount, bad);
  if (career.strikes >= 3) {
    feed('勤務評価低下により解雇', true);
    career.id = null;
    career.site = -1;
  }
  // Dismissal clears career.site before the district and resident records are updated.
  const result = { site, reason, bad, count: s.count, pay: payAmount };
  for (const hook of onCareerEnd) hook(result);
}
function careerCrime(){if(!career)return;career.record++;if(shift)careerEnd('勤務中の犯罪により勤務終了',true);let c=careerDef();if(c?.clean){career.id=null;career.site=-1;feed('犯罪歴により公的職務を失いました',true);}}
function tickCareerCore(dt){let n=careerNow(),d=Math.floor(n/1440);if(d>career.lastDay){let cost=(d-career.lastDay)*(life.home?20:45);let paid=Math.min(cash,cost);cash-=paid;career.debt+=cost-paid;career.lastDay=d;feed('生活費（家賃・基本費） -$'+paid+(cost>paid?' / 未払 $'+(cost-paid):''));}career.hunger=Math.max(0,career.hunger-dt*.095);if(career.hunger<=0&&p.hp>15)p.hp=Math.max(15,p.hp-dt*.25);let c=careerDef();if(!c)return;if(c.clean&&member>=0){if(shift)careerEnd('公的職務と組織所属の両立不可',true);career.id=null;career.site=-1;feed('組織所属により公的職務を失いました',true);return;}if(!shift){if(n>career.next+SHIFT_ABSENCE){career.next+=1440;career.missed++;career.strikes++;progress().discipline[c.id]=career.strikes;feed('欠勤として記録されました',true);if(career.strikes>=3){career.id=null;career.site=-1;feed('欠勤により解雇',true);}}return;}let s=shift;if(n>=s.end){careerEnd('勤務時間終了',s.count===0);return;}if(s.vehicle?.dead){careerEnd('業務車両が大破',true);return;}if(s.passenger?.dead){careerEnd('乗客を失った',true);return;}if(c.id==='police'&&s.eventId){let e=cityEvents.find(e=>e.id===s.eventId);if(e)s.target=eventPosition(e);else {s.eventId=null;careerNextTask();}}if(c.kind==='drive'&&!scene&&p.car===s.vehicle&&dist(p,s.target)<60&&Math.abs(p.car.speed)<22){s.stop=(s.stop||0)+dt;if(s.stop>1.25){s.stop=0;if(c.id==='bus'){if(careerNow()<s.due-10){s.stop=0;return;}if(careerNow()>s.due+20){s.delays=(s.delays||0)+1;feed('バス：予定時刻より遅延',true);}careerTaskDone();}else if(s.stage===0){if(s.passenger){people=people.filter(a=>a!==s.passenger);s.passenger=null;}s.stage=1;s.target=s.destination;s.label=c.id==='taxi'?'乗客を目的地へ送る':c.id==='medic'?'患者を病院へ搬送':'荷物を納品する';feed('乗車・積込完了');}else{if(c.id==='medic'&&s.eventId){let e=cityEvents.find(e=>e.id===s.eventId);if(e&&!e.victim.dead)finishCityEvent(e,true,'患者を病院へ搬送');s.eventId=null;}careerTaskDone();}}}else s.stop=0;}
function careerOptions(){let s=shift,c=careerDef();if(!s||p.car||!c)return [];if(c.kind==='inside'&&scene?.b===careerSite()||c.kind==='out'&&!scene)return [{...s.target,kind:'careerTask',label:s.label}];return [];}
function careerDraw(){let c=careerDef(),s=shift;if(scene){if(s?.target.inside&&scene.b===careerSite())marker(s.target,'#efdc80',s.label);return;}if(s){let q=s.target.inside?careerSite().door:s.target;marker(q,'#efdc80','WORK / '+s.label);if(s.vehicle&&p.car!==s.vehicle)marker(s.vehicle,'#82d6cb','業務車両');}else if(c)marker(careerSite().door,'#efdc80','勤務先 [J]');}
function careerMap(ctx,w,h,large){if(!career.id)return;let q=shift&&!shift.target.inside?shift.target:careerSite().door;circ(q.x*w/WW,q.y*h/WH,large?8:4,'#efdc80',ctx);if(large)txt('WORK',q.x*w/WW,q.y*h/WH+16,'#ffeb9a',11,'center',900,ctx);}
function updateShiftNotice(){let el=$('shiftNotice');if(!careerDef()||shift){el.textContent='';return;}let delta=career.next-careerNow();el.textContent=delta>SHIFT_NOTICE?'':delta>0?'出勤まで '+Math.ceil(delta/3)+'秒':delta>=-SHIFT_LATE?'出勤可能 / 遅刻まで '+Math.ceil((SHIFT_LATE+delta)/3)+'秒':'遅刻中 / 欠勤まで '+Math.max(0,Math.ceil((SHIFT_ABSENCE+delta)/3))+'秒';}
function tickShiftReminder(){if(!careerDef()||shift)return;let delta=career.next-careerNow();if(delta<=SHIFT_NOTICE&&delta>=-SHIFT_ABSENCE&&career.remindedNext!==career.next){career.remindedNext=career.next;feed(delta>0?'まもなく出勤時刻です / '+careerTime(career.next):'出勤時刻です / 職場へ向かってください');tone('notice');}}
function careerTick(dt){tickDistrictRecovery();tickCareerCore(dt);empTick();tickHousing();tickShiftReminder();}
function careerUI(){updateShiftNotice();let c=careerDef(),s=shift;let pos=scene?scene.b.door:p;let text=c?(c.name+' / '+careerRanks[careerRank(c)]+' / '+(s?'勤務中 '+Math.ceil((s.end-careerNow())/3)+'秒・'+s.count+'件':'次回 '+careerTime(career.next))):'未就職 / [J] 職業メニュー';$('careerLine').textContent=text;$('lifeLine').textContent='D'+(Math.floor(careerNow()/1440)+1)+' / 満腹 '+Math.round(career.hunger)+'%'+(p.car?' / 燃料 '+Math.round(p.car.fuel??100)+'%':'')+(career.debt?' / 未払 $'+career.debt:'');if(s){let q=s.target.inside?careerSite().door:s.target;$('careerTaskLine').textContent=s.label+(s.target.inside&&scene?.b===careerSite()?' [E]':s.target.inside?' / 職場内':' / '+Math.round(dist(pos,q)/3)+'m')+(s.vehicle?' / 業務車両で停車':'');}else $('careerTaskLine').textContent=careerLocal()?'[J] 職場・雇用メニュー':'';}

// v0.6: persistent residents, neighborhood economy and life choices.
const firstNames=['Mika','Alex','Rin','Noah','Sara','Kai','Maya','Leo','Nina','Sam','Emi','Jules','Ari','Luca','June','Robin'];
const lastNames=['Park','Mori','Reed','Chen','Vale','Sato','Bell','Lee','Rivera','Stone','Kim','West'];
let life, workChallenge=null, lifeTab='overview', accident=false;
const blockId=q=>clamp(Math.floor(q.y/S),0,3)*5+clamp(Math.floor(q.x/S),0,4);
const position=()=>scene?scene.b.door:p;
function lifeInit(){life={residents:{},districts:blocks.map((b,i)=>({safety: i%5===4?63:78,trade:i%5===2?86:72,stock:80})),journal:[],queue:[],bank:0,home:0,casePoints:0,convictions:0,accidents:0,contacts:[0,0,0],lastDay:0,store:-1,propertyDay:0,relationsVersion:1};workChallenge=null;$('lifeOverlay').classList.add('hidden');$('workOverlay').classList.add('hidden');people.filter(a=>!a.cityKind).forEach((a,i)=>bindResident(a,'street-'+i,blockId(a)));let own=cars.find(v=>v.owned);if(own){own.x=530;own.y=650;own.dir=0;} }
function bindResident(a,id,block,job){if(!life.residents[id]){let hash=[...id].reduce((n,c)=>(Math.imul(n,31)+c.charCodeAt(0))>>>0,7);life.residents[id]={name:firstNames[hash%16]+' '+lastNames[Math.floor(hash/16)%12],job:job||['配達員','会社員','整備士','学生','住民'][hash%5],block,friend:0,met:0,dead:false,memories:[]};}a.residentId=id;if(life.residents[id].dead){a.dead=true;a.hp=0;}return life.residents[id];}
function remember(id,text,delta=0){let r=life.residents[id];if(!r||r.dead)return;r.friend=clamp(r.friend+delta,-100,100);r.memories.unshift({text,day:Math.floor(careerNow()/1440)+1});r.memories=r.memories.slice(0,5);}
function journal(text){life.journal.unshift({text,day:Math.floor(careerNow()/1440)+1});life.journal=life.journal.slice(0,30);}
function districtImpact(i,s,t){let d=life.districts[i];d.safety=clamp(d.safety+s,0,100);d.trade=clamp(d.trade+t,10,100);}
function nearResident(){return !p.car&&nearest(worldPeople().filter(a=>a.residentId&&!a.dead&&a.panic<=0),65);}

function applyDistrictEffects(e, success, reason) {
  let war = ['raid', 'clash'].includes(e.type),
    i = e.block;
  if (war) {
    districtImpact(i, -12, -14);
    journal(reason + '：周辺店舗の売上が低下');
    life.queue.push({ type: 'aid', block: i, at: time + 8, reason: '抗争後の救護要請' });
    life.queue = life.queue.slice(-8);
  } else if (success) {
    districtImpact(i, 4, 3);
    journal(reason);
    for (let [id, r] of Object.entries(life.residents))
      if (r.block === i && !r.dead && r.met) remember(id, '地区の救援活動を知った', 5);
  } else {
    districtImpact(i, -2, -2);
  }
}
function tickEventQueue() {
  let q = life.queue.find(q => q.at <= time && !cityEvents.some(e => e.block === q.block));
  if (q && cityEvents.length < 3) {
    let e = spawnCityEvent(q.type, q.block);
    if (e) {
      life.queue = life.queue.filter(x => x !== q);
      cityLog(q.reason);
    }
  }
}
function recordHire(c) {
  journal(c.name + ' に就職');
}
function adjustDistrictPay(result) {
  const district = life.districts[blockId(facilities[result.site].door)];
  const adjustment = Math.round(result.pay * (district.trade - WAGE_TRADE_BASE) / 220);
  if (!adjustment) return;
  cash = Math.max(0, cash + adjustment);
  career.income += adjustment;
  stats.earned += adjustment;
  result.pay += adjustment;
  feed('地区の景気による給与・利益調整 ' + (adjustment > 0 ? '+' : '') + '$' + adjustment);
}

function recordShift({ site, bad, count, reason, pay }) {
  const id = 'site-' + site + '-0';
  if (life.residents[id]) remember(id, bad ? '勤務を中断した' : '一緒に勤務した', bad ? -8 : Math.min(12, count * 2));
  journal(reason + ' / ' + pay + 'ドル');
}
function tickDistrictRecovery(){let d=Math.floor(careerNow()/1440);if(d>life.lastDay){let days=d-life.lastDay;life.lastDay=d;for(let a of life.districts){a.safety=clamp(a.safety+days*3,0,100);a.trade=clamp(a.trade+days*2,10,100);}let poor=life.districts.map((a,i)=>({a,i})).filter(o=>o.a.safety<60).sort((a,b)=>a.a.safety-b.a.safety)[0];if(poor&&!life.queue.some(q=>q.block===poor.i)){life.queue.push({type:'robbery',block:poor.i,at:time+12,reason:'治安悪化による新たな事件'});}if(life.home)journal('持ち家により住居費を軽減');}}

// Context-sensitive actions: work has priority; unlawful interaction is deliberate.
function handleLifeAction(action) {
  if (action.kind !== 'rob' && action.kind !== 'steal') return false;
  openLife('crime', action);
  return true;
}
function commitCrime(a){if(mode!=='play'||!scene||shift)return;let q=progress(),i=facilities.indexOf(scene.b),site=q.sites[i]||={rob:-1,steal:-1};if(!['rob','steal'].includes(a.kind)||dist(p,a)>56)return;if(site[a.kind]>dayNow()){feed('まだ営業在庫が回復していません',true);return;}let n=a.kind==='rob'?(scene.type==='bank'?650:180):35;site[a.kind]=dayNow()+(a.kind==='rob'?4:2);cash+=n;q.illicit+=n;crime(a.kind==='rob'?2:1,a.kind==='rob'?'現金を強奪':'商品窃盗');districtImpact(blockId(scene.b.door),a.kind==='rob'?-8:-2,a.kind==='rob'?-12:-4);}
function closeLife(){if(mode!=='life')return;mode='play';$('lifeOverlay').classList.add('hidden');keys.clear();updateUI();}
function openLife(tab='overview',target=null){if(mode!=='play')return;mode='life';keys.clear();mouse.down=false;lifeTab=tab;$('lifeOverlay').classList.remove('hidden');renderLife(tab,target);}
function renderLife(tab,target){let body=$('lifeBody');body.replaceChildren();$('lifeTitle').textContent=({overview:'生活と資産',social:'住民との会話',crime:'行動の確認',law:'刑事手続き'})[tab];let add=(t,cls='')=>{let e=document.createElement('p');e.textContent=t;e.className=cls;body.append(e);};let button=(t,fn,off=false)=>{let e=document.createElement('button');e.textContent=t;e.disabled=off;e.onclick=fn;body.append(e);};let d=life.districts[blockId(position())];if(tab==='crime'){add('この行動は犯罪として記録されます。勤務・住民との関係・周辺店舗にも影響します。');button(target.label+'（実行）',()=>{closeLife();commitCrime(target);});return;}if(tab==='law'){add('未処理の事件 '+life.casePoints+' / 交通事故 '+life.accidents+' / 有罪歴 '+life.convictions);add('出頭すると犯罪収益の没収、累犯加算の罰金と拘禁が発生します。これは架空都市の簡略化した制度です。');button('出頭して処分を受ける',()=>{closeLife();lifeSurrender();},!life.casePoints&&!wanted);return;}if(tab==='social'){let a=nearResident(),r=a&&life.residents[a.residentId];if(!r){let g=nearest(worldPeople().filter(a=>a.faction>=0&&!a.dead&&a.cityKind==='patrol'),65);if(g){add(gangs[g.faction].name+' の構成員');button('挨拶する',()=>{if(time-(life.lastContact??-100)<20){add('今は話すことがない。');return;}life.lastContact=time;life.contacts[g.faction]=Math.min(2,life.contacts[g.faction]+1);add('組織との面識が増えた。');});}else add('近くに会話できる住民がいません。');return;}add(r.name+' / '+r.job+' / 関係 '+r.friend);for(let m of r.memories)add('D'+m.day+'：'+m.text,'muted');button('挨拶・近況を話す',()=>{if(time-(r.lastTalk??-100)<30){add('今日はもう話しました。');return;}r.lastTalk=time;r.met++;remember(a.residentId,'近況を話した',7);if(d.trade<65)add('「最近、店の客足が減ってね。」');else if(d.safety<60)add('「この辺、夜は物騒だよ。」');else add('「仕事は順調？」');add('関係 '+r.friend);});button('仕事について相談する',()=>{add(r.friend>=14?'「困ったら職場に来なよ。街で仕事を続ければ昇進できる。」':'「まだよく知らないからね。」');if(r.friend>=14&&d.trade<65){let f=territory[r.block];if(!r.introduced){r.introduced=true;life.contacts[f]=Math.min(2,life.contacts[f]+1);journal(r.name+' から組織の知人を紹介された');add('「別の仕事を紹介できる人も知ってる。」');}}});return;}
add('現金 $'+cash+' / 預金 $'+life.bank+' / 住居 '+(life.home?'持ち家':'賃貸')+' / 店舗 '+(life.store<0?'なし':facilities[life.store].name));add('地区の治安 '+Math.round(d.safety)+' / 景気 '+Math.round(d.trade)+' / 未処理事件 '+life.casePoints+' / 有罪歴 '+life.convictions);let at=facilities.find(b=>careerAt(b));if(at?.type==='bank'){button('$100 預金',()=>{if(pay(100))life.bank+=100;renderLife(tab);},cash<100);button('$100 引き出す',()=>{life.bank-=100;cash+=100;renderLife(tab);},life.bank<100);}if(at?.type==='home'){button('持ち家を購入 $1200（住居費軽減）',()=>{if(pay(1200)){life.home=1;journal('持ち家を購入');}renderLife(tab);},!!life.home||cash<1200);}if(at?.type==='police'||wanted)button('刑事手続き',()=>renderLife('law'));if(at?.type==='police'&&career.record&&!life.casePoints&&!wanted){let cleanDays=Math.floor(careerNow()/1440)-(life.lastCrimeDay??0);button('社会復帰審査（無事件3日、未払なし）',()=>{career.record=0;journal('社会復帰審査を通過。過去の有罪歴は記録に残る');renderLife(tab);},cleanDays<3||career.debt>0);}let known=Object.values(life.residents).filter(r=>r.met||r.friend||r.dead);add('知人・記録 '+known.length+'人');for(let r of known.slice(0,8))add(r.name+' / '+r.job+' / '+(r.dead?'死亡':r.friend),'muted');add('生活記録');for(let j of life.journal.slice(0,10))add('D'+j.day+' '+j.text,'muted');
  if (tab === "overview") renderLivingCosts(body, button);
}
function lifeSurrender() {
  if (!life.casePoints && !wanted) return;
  let points = Math.max(1, life.casePoints),
    q = progress(),
    fine = points * 65 + life.convictions * 45 + q.illicit,
    paid = Math.min(cash + life.bank, fine);
  q.illicit = 0;
  if (shift) careerEnd('拘禁により勤務終了', true);
  if (gangTask) gangFinish(false, '拘禁により依頼失敗');
  if (mission) {
    cancelMission();
    feed('拘禁により仕事は中止されました', true);
  }
  if (p.car) {
    p.car.driver = null;
    p.car.speed = 0;
    p.car = null;
  }
  let fromCash = Math.min(cash, paid);
  cash -= fromCash;
  life.bank -= paid - fromCash;
  career.debt += fine - paid;
  life.convictions++;
  life.lastCrimeDay = Math.floor(careerNow() / 1440);
  life.casePoints = 0;
  wanted = heat = 0;
  people = people.filter(a => a.role !== 'cop');
  for (let s of interiors.values()) s.people = s.people.filter(a => a.role !== 'cop');
  for (let v of cars)
    if (v.police) {
      v.police = false;
      v.driver = null;
      v.speed = 0;
    }
  bullets = [];
  scene = null;
  let b = facilities.find(b => b.type === 'police');
  p.x = b.door.x;
  p.y = b.door.y + 24;
  p.hp = Math.max(p.hp, 60);
  q.detention = Math.min(45, 8 + points * 3 + life.convictions * 2);
  resize();
  cam.x = p.x;
  cam.y = p.y;
  journal('処分決定 / 没収・罰金 $' + fine);
  feed('拘禁開始：没収・罰金 $' + fine, true);
  beginDetention();
  saveGame();
}
// Job-specific interactions, with mistakes and time costs.
function startWorkChallenge(c,s){if(mode!=='play')return;mode='work';keys.clear();mouse.down=false;let index=s.count%3,task={title:s.label,detail:'',choices:[],remaining:[],errors:0,start:performance.now(),shift:s};let select=(detail,choices,correct)=>{task.detail=detail;task.choices=choices.map((label,i)=>({label,correct:i===correct}));};let sequence=(detail,labels,order)=>{task.detail=detail;task.choices=labels.map(label=>({label}));task.remaining=order;};
if(c.id==='retail'){if(index===0){let prices=[3,5,7,9],a=choose(prices),b=choose(prices),sum=a+b;let options=[sum-2,sum,sum+3].sort(()=>Math.random()-.5);select('会計：商品 $'+a+' と $'+b+'。正しい合計を選ぶ。',options.map(x=>'$'+x),options.indexOf(sum));}else if(index===1){let items=['飲料','パン','缶詰','洗剤'],need=choose(items);select('棚の欠品：'+need+'。補充する商品を選ぶ。',items,items.indexOf(need));}else{let dirty=[1,4,7].sort(()=>Math.random()-.5);task.detail='汚れのあるマスをすべて清掃する。';task.choices=Array.from({length:9},(_,i)=>({label:dirty.includes(i)?'■ 汚れ':'□ 清潔',correct:dirty.includes(i)}));task.multi=true;}}
else if(c.id==='cafe'){if(index===0){let items=['コーヒー','紅茶','トースト','スープ'],n=choose(items);select('客の注文「'+n+'をお願いします」',items,items.indexOf(n));}else if(index===1){sequence('注文票：スープ → トースト → コーヒーの順に提供。',['コーヒー','スープ','トースト'],[1,2,0]);}else sequence('食器を下げ、テーブルを拭き、次の客の準備をする。',['テーブルを拭く','食器を下げる','カトラリーを置く'],[1,0,2]);}
else if(c.id==='mechanic'){if(index===0){let pairs=[['タイヤの空気圧不足','空気圧を調整'],['バッテリー残量不足','バッテリーを点検'],['ライトが点灯しない','照明系統を点検']],pair=choose(pairs);select('点検結果：'+pair[0],pairs.map(x=>x[1]),pairs.indexOf(pair));}else if(index===1)sequence('安全な作業順：固定 → 点検 → 作業。',['作業','車両を固定','点検'],[1,2,0]);else select('点検で異常を確認。報告書にどう記録する？',['異常なし','異常あり・要整備','記録不要'],1);}
else if(c.id==='owner'){let d=life.districts[blockId(careerSite().door)];if(index===0){let demand=d.trade>70?'高い':'低い';select('需要が'+demand+'。適切な仕入れ量を選ぶ。',['少量仕入れ','大量仕入れ'],d.trade>70?1:0);}else if(index===1)select('売場で在庫不足の商品がある。',['欠品を優先補充','過剰在庫を追加','何もしない'],0);else select('売上 $90、仕入 $40、経費 $10。利益は？',['$50','$40','$60'],1);}
else {let suspicious=choose(['放置された荷物','故障した街灯','破損した柵']);select('巡回で '+suspicious+' を確認。適切な対応は？',['状況を記録し担当に連絡','無視して移動','無関係の市民を攻撃'],0);}
workChallenge=task;$('workOverlay').classList.remove('hidden');renderWork();}
function renderWork(){let t=workChallenge;if(!t)return;$('workTitle').textContent=t.title;$('workDetail').textContent=t.detail+(t.remaining.length?' / 残り '+t.remaining.length+' 工程':'');$('workErrors').textContent='ミス '+t.errors+' / 3回で失敗';let grid=$('workChoices');grid.replaceChildren();for(let [i,c] of t.choices.entries()){let b=document.createElement('button');b.textContent=c.label;b.disabled=!!c.done;b.onclick=()=>{if(t!==workChallenge)return;let good=t.remaining.length?t.remaining[0]===i:c.correct;if(!good){t.errors++;if(t.errors>=3){endWork(false);return;}renderWork();return;}if(t.remaining.length){t.remaining.shift();c.done=true;if(!t.remaining.length){endWork(true);return;}}else if(t.multi){c.done=true;if(t.choices.every(c=>!c.correct||c.done)){endWork(true);return;}}else{endWork(true);return;}renderWork();};grid.append(b);}}
function endWork(ok){let t=workChallenge;if(!t)return;workChallenge=null;mode='play';keys.clear();$('workOverlay').classList.add('hidden');let elapsed=clamp((performance.now()-t.start)/1000,2,20);time+=elapsed;career.hunger=Math.max(0,career.hunger-elapsed*.095);if(shift!==t.shift)return;if(ok){careerTaskDone();if(t.errors)shift.delays=(shift.delays||0)+1;let id='site-'+career.site+'-0';if(life.residents[id])remember(id,'業務を手伝った',2);}else{shift.delays=(shift.delays||0)+1;feed('業務ミス：やり直し',true);}updateUI();}
function handleLifeKey(key) {
  if (mode === 'work') {
    if (key === 'escape') endWork(false);
    return true;
  }
  if (mode === 'life') {
    if (['escape', 'l', 't', 'h'].includes(key)) closeLife();
    return true;
  }
  if (mode !== 'play') return false;
  if (key === 'l') openLife();
  else if (key === 't') openLife('social');
  else if (key === 'h') {
    if (wanted || careerAt(facilities.find(b => b.type === 'police'))) openLife('law');
    else feed('警察署で出頭できます');
  } else return false;
  return true;
}
function updateLifeHUD(){let d=life.districts[blockId(position())];$('districtLife').textContent='治安 '+Math.round(d.safety)+' / 景気 '+Math.round(d.trade)+' / 未処理事件 '+life.casePoints;let a=nearResident();if(a&&!actionNear()&&!p.car)$('prompt').textContent='[T] '+life.residents[a.residentId].name+' と話す';}
$('lifeClose').onclick=closeLife;$('workCancel').onclick=()=>endWork(false);$('lifeButton').onclick=()=>openLife();$('talkButton').onclick=()=>openLife('social');

// v0.7: goals, capital, business delegation, rival growth and leadership.
const enterpriseTypes={shop:{price:600,base:125},cafe:{price:850,base:155},garage:{price:1100,base:200},job:{price:1450,base:245},taxi:{price:1250,base:210}};
const goalDefs=[{name:'最初の足場',text:'現金を用意し、最初の事業を取得する',ok:()=>emp.assets.length>0},{name:'自分で働かなくても稼ぐ',text:'従業員を雇い、黒字の日次収支を得る',ok:()=>emp.assets.some(a=>a.staff&&a.last>0)},{name:'街に名前を残す',text:'2施設を所有し、合計3人以上を雇う',ok:()=>emp.assets.length>=2&&emp.assets.reduce((n,a)=>n+a.staff,0)>=3},{name:'都市の有力者',text:'3施設かつ純資産$5000、または組織頭目になる',ok:()=>emp.assets.length>=3&&empNet()>=5000||member>=0&&gangLevel(member)>=4}];
let emp;
const empSites=()=>facilities.map((b,i)=>({b,i})).filter(o=>enterpriseTypes[o.b.type]);
function empInit(){emp={assets:[],loan:0,arrears:0,defaults:0,lastDay:Math.floor(careerNow()/1440),rivals:[{name:'NORTHSTAR',color:'#a8b9ef',capital:950,sites:[]},{name:'MERIDIAN',color:'#d5a3cb',capital:1100,sites:[]}],milestones:[],gangFunds:[160,160,160],gangOrders:[],history:[],lastNotice:0,policyDay:[-1,-1,-1],network:'',losses:0};life.emp=emp;}
function empLoad(){if(life.emp&&Array.isArray(life.emp.assets)){emp=life.emp;emp.assets=emp.assets.filter(a=>enterpriseTypes[facilities[a.i]?.type]);}else empInit();if(life.store>=0&&!emp.assets.some(a=>a.i===life.store)&&enterpriseTypes[facilities[life.store]?.type])emp.assets.push({i:life.store,staff:career.employees||0,level:1,reserve:0,last:0,damage:0});emp.lastDay=Math.floor(careerNow()/1440);life.emp=emp;}
const empAt=i=>emp.assets.find(a=>a.i===i),empRival=i=>emp.rivals.find(r=>r.sites.includes(i));
function empPrice(i){return Math.round(enterpriseTypes[facilities[i].type].price*(empRival(i)?1.25:1));}
function empNet(){return cash+life.bank+emp.assets.reduce((n,a)=>n+Math.max(0,Math.round(enterpriseTypes[facilities[a.i].type].price*(.7+.3*a.level)-a.damage*2))+a.reserve,0)+(life.home?1200:0)-emp.loan-career.debt;}
function empLog(s){emp.history.unshift('D'+(Math.floor(careerNow()/1440)+1)+' '+s);emp.history=emp.history.slice(0,12);journal(s);feed(s);}
function empBuy(i){let b=facilities[i];if(!b||!enterpriseTypes[b.type]||empAt(i)||!careerAt(b)||wanted||life.casePoints)return false;if(emp.assets.length&&(!emp.assets.some(a=>(a.profitableDays||0)>=3)||cash<empPrice(i)+100)){feed('拡張には3日分の黒字実績と運転資金$100が必要です',true);return false;}if(!pay(empPrice(i)))return false;let r=empRival(i);if(r){let sale=empPrice(i);r.sites=r.sites.filter(x=>x!==i);r.capital+=sale;}emp.assets.push({i,staff:0,level:1,reserve:0,last:0,damage:0,plan:"steady",planUntil:dayNow()+2,morale:80,profitableDays:0});if(life.store<0)life.store=i;empLog(b.name+' を取得。施設管理が解放された');return true;}
function empRemove(a,forced=false){let b=facilities[a.i];if(career.id==='owner'&&career.site===a.i){if(shift)careerEnd('店舗所有権喪失',true);career.id=null;career.site=-1;career.owner=false;career.employees=0;}emp.assets=emp.assets.filter(x=>x!==a);if(life.store===a.i)life.store=emp.assets[0]?.i??-1;if(forced){emp.losses++;empLog(b.name+' が差し押さえられた');}else{cash+=Math.max(0,Math.round(enterpriseTypes[b.type].price*.55-a.damage*2))+a.reserve;empLog(b.name+' を売却した');}}
function empLoan(n){if(n<=0||emp.loan+n>creditLimit()||emp.defaults||wanted||life.casePoints||career.debt||!careerAt(facilities.find(b=>b.type==='bank')))return false;cash+=n;emp.loan+=n;empLog('事業融資 $'+n+' / 日次利息2%');return true;}
function empRepay(n){let v=Math.min(cash,emp.loan,n);if(v<=0)return;cash-=v;emp.loan-=v;if(!emp.loan){emp.arrears=0;emp.defaults=0;}empLog('融資返済 $'+v);}
function empForecast(a){let b=facilities[a.i],d=life.districts[blockId(b.door)],near=emp.rivals.reduce((n,r)=>n+r.sites.filter(i=>blockId(facilities[i].door)===blockId(b.door)||facilities[i].type===b.type).length,0);let sales=Math.round(enterpriseTypes[b.type].base*1.30*(.35+.65*d.trade/100)*(.55+.45*d.safety/100)*(1+.40*(a.level-1))*Math.min(1.2,a.staff*.58)/(1+near*.16)*(1-a.damage/120)*businessFactor(a));let wages=a.staff*28;return {sales,wages,net:sales-wages-12,near};}
function empDaily(day){for(let r of emp.rivals){r.capital+=r.sites.reduce((n,i)=>n+Math.round(enterpriseTypes[facilities[i].type].base*life.districts[blockId(facilities[i].door)].trade/100*.48),45);let target=empSites().filter(o=>!empAt(o.i)&&!empRival(o.i)).sort((a,b)=>life.districts[blockId(b.b.door)].trade-life.districts[blockId(a.b.door)].trade)[0];if(target&&day%3===0&&r.capital>=enterpriseTypes[target.b.type].price&&r.sites.length<2){r.capital-=enterpriseTypes[target.b.type].price;r.sites.push(target.i);empLog(r.name+' が '+target.b.name+' を買収');}}
for(let a of [...emp.assets]){let f=empForecast(a);a.last=f.net;a.profitableDays=(a.profitableDays||0)+(f.net>0?1:0);a.morale=clamp((a.morale??80)+(f.net>0?1:-4),25,100);if(f.net>=0){cash+=f.net;stats.earned+=f.net;}else{let cost=-f.net,paid=Math.min(cash,cost);cash-=paid;career.debt+=cost-paid;}empLog(facilities[a.i].name+' 営業収支 '+(f.net>=0?'+':'')+'$'+f.net);if(a.staff&&life.districts[blockId(facilities[a.i].door)].safety<48&&a.damage<60){a.damage=Math.min(60,a.damage+(a.securityUntil>=day?2:6));}}
if(emp.loan){emp.loan+=Math.ceil(emp.loan*.02);let due=Math.min(emp.loan,Math.max(45,Math.ceil(emp.loan*.12)));if(cash>=due){cash-=due;emp.loan-=due;emp.arrears=0;empLog('融資の定期返済 $'+due);}else{emp.arrears++;empLog('返済遅延 '+emp.arrears+'/3');if(emp.arrears>=3){let a=emp.assets.at(-1);if(a){emp.loan=Math.max(0,emp.loan-Math.round(enterpriseTypes[facilities[a.i].type].price*.5));empRemove(a,true);}emp.defaults++;emp.arrears=0;if(!emp.loan)emp.defaults=0;}}}
for(let f=0;f<3;f++)emp.gangFunds[f]=Math.min(2000,emp.gangFunds[f]+territory.filter(x=>x===f).length*12);}
function empTick(){let day=Math.floor(careerNow()/1440);while(emp.lastDay<day){emp.lastDay++;empDaily(emp.lastDay);}for(let i=0;i<goalDefs.length;i++)if(!emp.milestones.includes(i)&&goalDefs[i].ok()){emp.milestones.push(i);empLog('達成：'+goalDefs[i].name);} }
function prepareStore(site) {
  if (!empAt(site)) {
    if (life.store >= 0 && life.store !== site) {
      feed('追加店舗は経営メニュー [B] から取得できます');
      return false;
    }
    if (!empBuy(site)) return false;
  }
  career.owner = true;
  life.store = site;
  return true;
}

function syncOwnerStaff(c, site) {
  if (c.id === 'owner') career.employees = empAt(site).staff;
}
function addSupervisorAction(btn) {
  if (!careerDef() || careerRank() < 2 || shift || !careerAt(careerSite())) return;
  btn('主任業務：同僚に業務を割り当てる', () => {
    const record = workRecord(career.id);
    if (careerNow() < (emp.supervisorNext || 0) || !record.days.includes(dayNow())) {
      feed('本日の勤務を完了するか、翌日まで待ってください');
      return;
    }
    emp.supervisorNext = careerNow() + 1440;
    cash += 55;
    record.leadDays++;
    career.xp[career.id] = (career.xp[career.id] || 0) + 6;
    empLog('業務割り当てを完了 / 管理手当 $55');
  });
}
function empHire(a){if(a.staff>=3||!pay(120))return false;a.staff++;if(career.site===a.i&&career.id==='owner')career.employees=a.staff;empLog(facilities[a.i].name+' にスタッフを雇用');return true;}
function applyEnterpriseEffects(e, success, reason, winner) {
  if (['clash', 'raid'].includes(e.type)) {
    for (let a of emp.assets.filter(a => blockId(facilities[a.i].door) === e.block)) {
      a.damage = Math.min(65, a.damage + (a.securityUntil >= dayNow() ? 3 : 10));
      empLog(facilities[a.i].name + ' が抗争の影響で営業損失・損傷');
    }
    if (winner !== null) emp.gangFunds[winner] = Math.min(2000, emp.gangFunds[winner] + 75);
  }
}
// Dedicated management interface; all actions have explicit prices and location requirements.
function empOpen(){if(mode!=='play')return;mode='emp';keys.clear();mouse.down=false;$('empOverlay').classList.remove('hidden');empRender();}
function empClose(){if(mode!=='emp')return;mode='play';$('empOverlay').classList.add('hidden');keys.clear();updateUI();}
function empRender(){let root=$('empBody');root.replaceChildren();const text=(s,cls='')=>{let e=document.createElement('p');e.textContent=s;e.className=cls;root.append(e);};const head=s=>{let e=document.createElement('h3');e.textContent=s;root.append(e);};const btn=(s,fn,off=false)=>{let b=document.createElement('button');b.textContent=s;b.disabled=off;b.onclick=()=>{fn();if(mode==='emp')empRender();};root.append(b);};text('現金 $'+cash+' / 純資産 $'+empNet()+' / 融資残高 $'+emp.loan+' / 生活費未払 $'+career.debt,'empLead');head('次の目標');for(let [i,d] of goalDefs.entries())text((emp.milestones.includes(i)?'達成済 ✓ ':'未達成 · ')+d.name+'：'+d.text);head('事業・資産');if(!emp.assets.length)text('最初の店舗を取得し、スタッフを雇うと毎日収支が発生します。');for(let a of emp.assets){let b=facilities[a.i],f=empForecast(a);text(b.name+' / Lv'+a.level+' / 従業員 '+a.staff+'/3 / 損傷 '+a.damage+'% / 前日 '+a.last+' / 予測 '+f.net+'ドル（日商 '+f.sales+'・人件費 '+f.wages+'・固定費12）');btn('雇用 $120',()=>empHire(a),a.staff>=3||cash<120);btn('解雇 1人',()=>{a.staff--;if(career.id==='owner'&&career.site===a.i)career.employees=a.staff;},!a.staff);btn('設備増強 $'+(a.level*280),()=>{if(pay(a.level*280))a.level++;},a.level>=3||cash<a.level*280);btn('修復 $'+a.damage*3,()=>{if(pay(a.damage*3))a.damage=0;},!a.damage||cash<a.damage*3);btn('売却（資産を手放す）',()=>{if(confirm(b.name+' を売却しますか？'))empRemove(a);});}
head('売却中の施設・競合');for(let {b,i} of empSites()){if(empAt(i))continue;let r=empRival(i);btn(b.name+' / $'+empPrice(i)+(r?' / '+r.name:' / 売却中')+(careerAt(b)?' / 購入':' / 現地へ'),()=>{if(careerAt(b))empBuy(i);else{waypoint={...b.door};empClose();}},careerAt(b)&&(wanted>0||cash<empPrice(i)));}for(let r of emp.rivals)text(r.name+' / 資本 $'+r.capital+' / '+r.sites.length+'施設');head('金融');text('融資は日次利息2%、残高の12%（最低$45）を自動返済。3回の遅延で資産が差し押さえられます。');let bank=facilities.find(b=>b.type==='bank'),at=careerAt(bank);if(!at)btn('銀行を目的地に設定',()=>{waypoint={...bank.door};empClose();});else{btn('融資 $'+Math.min(500,Math.max(0,creditLimit()-emp.loan)),()=>empLoan(Math.min(500,Math.max(0,creditLimit()-emp.loan))),!!emp.defaults||wanted>0||!!life.casePoints||!!career.debt||emp.loan>=creditLimit());btn('繰上返済 $100',()=>empRepay(100),!emp.loan||!cash);btn('全額返済',()=>empRepay(emp.loan),!emp.loan||cash<emp.loan);}if(emp.loan)text('遅延 '+emp.arrears+'/3 / 債務不履行 '+emp.defaults+'回');head('事業グループ');if(emp.network)text('グループ名：'+emp.network);else btn('事業グループを設立（2施設・$200）',()=>{if(pay(200)){emp.network='HARBOR HOLDINGS';empLog('事業グループを設立');}},emp.assets.length<2||cash<200);if(emp.network)btn('全施設を一括修復 $'+emp.assets.reduce((n,a)=>n+a.damage*3,0),()=>{let n=emp.assets.reduce((n,a)=>n+a.damage*3,0);if(pay(n))for(let a of emp.assets)a.damage=0;},!emp.assets.some(a=>a.damage));head('経営記録');for(let s of emp.history)text(s,'muted');
  renderBusinessPlans(head, text, btn);
}
$('empClose').onclick=empClose;$('empButton').onclick=empOpen;
function handleEnterpriseKey(key) {
  if (mode === 'emp') {
    if (key === 'escape' || key === 'b') empClose();
    return true;
  }
  if (mode !== 'play' || key !== 'b') return false;
  empOpen();
  return true;
}
function updateEnterpriseHUD(){if(!emp)return;let d=goalDefs.find((x,i)=>!emp.milestones.includes(i));$('empGoal').textContent=(d?'目標：'+d.name:'全成長目標達成')+' / 施設 '+emp.assets.length+' / 純資産 $'+empNet();}
function updateUI(){updateBaseHUD();updateLifeHUD();updateEnterpriseHUD();}
function drawBusinesses() {
  for (let a of emp.assets) {
    let b = facilities[a.i];
    rect(b.x + 8, b.y + 8, b.w - 16, 20, '#2d695c');
    txt(
      'YOUR ' + (emp.network ? 'GROUP' : 'BUSINESS') + ' · ' + a.staff + ' STAFF',
      b.x + b.w / 2,
      b.y + 22,
      '#e1f4d4',
      10,
      'center',
      800
    );
  }
  for (let r of emp.rivals)
    for (let i of r.sites) {
      let b = facilities[i];
      rect(b.x + 8, b.y + 8, b.w - 16, 18, r.color);
      txt(r.name, b.x + b.w / 2, b.y + 21, '#1b2930', 10, 'center', 800);
    }
}
function drawBusinessMap(ctx, w, h, large) {
  for (let a of emp.assets) {
    let b = facilities[a.i];
    ctx.save();
    ctx.strokeStyle = '#c8f6ab';
    ctx.lineWidth = large ? 2 : 1;
    ctx.strokeRect((b.x * w) / WW, (b.y * h) / WH, (b.w * w) / WW, (b.h * h) / WH);
    ctx.restore();
    if (large) txt('OWNED', (b.door.x * w) / WW, (b.door.y * h) / WH + 13, '#d3ffb2', 10, 'center', 800, ctx);
  }
}

// Employees are visible at the workplaces they operate; staffing is aggregated for the daily ledger.
function placeStaff(b) {
  scene.people = scene.people.filter(a => !a.enterpriseStaff);
  let a = empAt(facilities.indexOf(b));
  if (!a) return;
  let candidates = [
    { x: 500, y: 190 },
    { x: 700, y: 360 },
    { x: 420, y: 110 },
    { x: 65, y: 450 },
    { x: 700, y: 465 },
    { x: 460, y: 415 }
  ];
  for (let j = 0; j < a.staff; j++) {
    let q = candidates.find(q => !blocked(q.x, q.y, 14) && !scene.people.some(n => dist(n, q) < 45));
    if (!q) break;
    let n = actor(q.x, q.y, 'clerk');
    n.enterpriseStaff = true;
    n.state = 'work';
    n.color = '#77b6a0';
    scene.people.push(n);
  }
}

// Driving response and clearer combat feedback, without changing existing crime rules.
let impactFlash=0;
function hurt(a,n,byPlayer=false){let alive=!a.dead,record=a.residentId,staffScene=alive&&a.enterpriseStaff?scene:null;if(byPlayer&&record&&alive)remember(record,accident?'交通事故に遭った':'あなたから攻撃された',-35);applyActorDamage(a,n,byPlayer);if(alive&&a.dead&&record&&life.residents[record]){life.residents[record].dead=true;journal(life.residents[record].name+' が死亡');districtImpact(life.residents[record].block,-4,-2);}if(staffScene&&a.dead){let o=empAt(facilities.indexOf(staffScene.b));if(o){o.staff=Math.max(0,o.staff-1);if(career.id==='owner'&&career.site===o.i)career.employees=o.staff;empLog('従業員を失い、営業能力が低下した');}}if(byPlayer&&alive&&a!==p){impactFlash=.13;shake=Math.max(shake,a.dead?5:2);}}
function tickImpact(dt) {
  impactFlash = Math.max(0, impactFlash - dt);
}
function renderImpact() {
  if (mode === 'play' && impactFlash > 0 && mouse.active && !p.car) {
    let c = '#f0d9a4',
      x = mouse.x,
      y = mouse.y;
    for (let [dx, dy] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1]
    ])
      line(x + dx * 5, y + dy * 5, x + dx * 10, y + dy * 10, c, 2);
  }
}

// v0.8: progression, risk and persistent world state.
function dayNow(){return Math.floor(careerNow()/1440);}
function progress(){return life.progress??={nextWork:0,discipline:{},work:{},goodDays:[],legalIncome:0,illicit:0,sites:{},detention:0,homeless:false,lastWar:-500,warDay:-1,warCount:0,gang:[{},{},{}],lastDebtDay:-1};}
function workRecord(id){let q=progress();return q.work[id]??={tasks:0,paid:0,days:[],good:0,rating:55,leadDays:0};}
function gangRecord(f){let q=progress();return q.gang[f].days?q.gang[f]:Object.assign(q.gang[f],{days:[],types:{},jobDay:-1,xpDay:-1,dailyXP:0});}
function gangLevel(f){let r=gangRecord(f),xp=gangXP[f],days=r.days.length,rep=reputation[f],types=Object.keys(r.types).length;return xp>=540&&days>=12&&types>=3&&rep>=75?4:xp>=360&&days>=8&&types>=3&&rep>=55?3:xp>=180&&days>=5&&types>=2&&rep>=35?2:xp>=60&&days>=2&&rep>=15?1:0;}
function creditLimit(){let q=progress();if(q.goodDays.length<3||q.legalIncome<220)return 0;return Math.min(3000,Math.floor((q.legalIncome*.55+emp.assets.reduce((n,a)=>n+enterpriseTypes[facilities[a.i].type].price*.35,0))/50)*50);}
function businessFactor(a){let day=dayNow(),d=life.districts[blockId(facilities[a.i].door)],demand=businessDemand(a,day),fit=a.plan==='expand'?(demand>=75?1.23:.83):a.plan==='steady'?(demand>=50?1.08:.92):a.plan==='lean'?(demand<60?1.08:.76):.88;return fit*(.65+.35*(a.morale??80)/100)*(a.planUntil>=day?1:.55)*(demand/85);}
function businessDemand(a,day=dayNow()){let d=life.districts[blockId(facilities[a.i].door)];return clamp(Math.round(d.trade+Math.sin(day*1.7+a.i*2.3)*18),35,100);}
function businessPlan(a,plan){let cost={lean:8,steady:22,expand:48}[plan];if(a.planDay===dayNow()||!pay(cost))return false;a.plan=plan;a.planDay=dayNow();a.planUntil=dayNow()+3;empLog(facilities[a.i].name+' / 営業計画を更新 ($'+cost+')');return true;}
function restoreProgress(data) {
  const q = progress();
  if (!data.life?.progress) {
    q.nextWork = Math.max(career.next || 0, careerNow());
    if (career.id) q.discipline[career.id] = career.strikes || 0;
    for (const a of emp.assets) {
      a.plan = 'steady';
      a.planUntil = dayNow() + 1;
    }
    journal('v0.8へ移行：未記録の勤務実績は再評価が必要');
  }
  career.next = Math.max(career.next || 0, q.nextWork);
  if (q.detention > 0) journal('拘禁の残り時間を復元');
}
function showCareerProgress() {
  let c = careerDef();
  if (c) {
    let r = workRecord(c.id);
    $('careerDescription').textContent +=
      ' / 有効勤務 ' + r.good + '日 / 評価 ' + r.rating + ' / 主任業務 ' + r.leadDays + '日';
  } else if (progress().nextWork > careerNow())
    $('careerDescription').textContent +=
      ' / 再就職しても次回勤務 ' + careerTime(progress().nextWork) + ' は維持';
}
function tickHousing(){let q=progress(),day=dayNow();if(day>q.lastDebtDay){q.lastDebtDay=day;if(!life.home&&career.debt>=135&&!q.homeless){q.homeless=true;journal('家賃滞納により賃貸契約を失った');feed('住居喪失：生活メニューで再契約',true);}}}
function renderLivingCosts(root, button) {
  const q = progress();
  const line = document.createElement('p');
  line.textContent = '信用：有効勤務 ' + q.goodDays.length + '日 / 融資上限 $' + creditLimit() +
    ' / 住居 ' + (life.home ? '持ち家' : q.homeless ? '住居なし' : '賃貸') + ' / 未精算の犯罪収益 $' + q.illicit;
  root.append(line);
  if (q.homeless && !life.home && careerAt(facilities.find(b => b.type === 'home'))) {
    button('賃貸契約を再開（未払解消・$45）', () => {
      if (!career.debt && pay(45)) {
        q.homeless = false;
        renderLife('overview');
      }
    }, career.debt > 0 || cash < 45);
  }
  if (career.debt && cash) {
    button('未払金を部分返済 $' + Math.min(cash, career.debt, 50), () => {
      const amount = Math.min(cash, career.debt, 50);
      cash -= amount;
      career.debt -= amount;
      renderLife('overview');
    });
  }
  if (careerAt(facilities.find(b => b.type === 'clinic')) && career.hunger < 35 && cash < 35 && q.reliefDay !== dayNow()) {
    button('生活支援：無料の食事（1日1回）', () => {
      q.reliefDay = dayNow();
      career.hunger = Math.min(100, career.hunger + 45);
      renderLife('overview');
    });
  }
}
function renderBusinessPlans(head, text, btn) {
  head('営業計画・運営判断');
  for (let a of emp.assets) {
    text(
      facilities[a.i].name +
        ' / 本日の需要 ' +
        businessDemand(a) +
        ' / 明日の予測 ' +
        businessDemand(a, dayNow() + 1) +
        ' / 士気 ' +
        (a.morale ?? 80) +
        ' / 黒字 ' +
        (a.profitableDays || 0) +
        '日 / 計画 ' +
        (a.planUntil >= dayNow() ? 'D' + (a.planUntil + 1) + 'まで' : '期限切れ')
    );
    for (let [id, name, cost] of [
      ['lean', '節約営業', 8],
      ['steady', '標準営業', 22],
      ['expand', '需要に合わせて拡販', 48]
    ])
      btn(name + ' $' + cost, () => businessPlan(a, id), a.planDay === dayNow() || cash < cost);
    btn(
      '安全対策 $65（3日）',
      () => {
        if (pay(65)) {
          a.securityUntil = dayNow() + 3;
          empLog('安全対策を実施');
        }
      },
      a.securityUntil >= dayNow() || cash < 65
    );
    btn(
      '研修・待遇改善 $45',
      () => {
        if (pay(45)) {
          a.morale = Math.min(100, (a.morale ?? 80) + 20);
          a.trainingDay = dayNow();
        }
      },
      a.trainingDay === dayNow() || cash < 45
    );
  }
  text(
    '信用枠 $' +
      creditLimit() +
      ' / 3日以上の有効勤務・合法収入$220以上が必要。事業拡張には黒字実績3日が必要。'
  );
}

// Detention cannot be skipped with the pause button or by saving and reloading.
function beginDetention(){if(progress().detention<=0)return;mode='jail';keys.clear();mouse.down=false;showOverlay('DETENTION','拘禁中','残り '+Math.ceil(progress().detention)+' 秒。街の生活費・事業収支は進行します。','拘禁中');$('start').disabled=true;}
function jailTick(dt){let q=progress();q.detention=Math.max(0,q.detention-dt);time+=dt;careerTick(dt);$('otext').textContent='残り '+Math.ceil(q.detention)+' 秒。街の経済時間が進行しています。';if(q.detention<=0){$('start').disabled=false;mode='pause';showOverlay('RELEASED','釈放','処分が完了しました。生活を立て直せます。','街に戻る');saveGame();}}
addEventListener('keydown', e => {
  let k = e.key.toLowerCase();
  if (k === ' ') k = 'space';
  if (['space', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  keys.add(k);
  if (!e.repeat) keyAction(k);
});
addEventListener('keyup', e => keys.delete(e.key === ' ' ? 'space' : e.key.toLowerCase()));
addEventListener('blur', () => {
  keys.clear();
  mouse.down = false;
  if (mode === 'play') pause();
});
canvas.addEventListener('pointermove', e => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
});
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || mode !== 'play') return;
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
  mouse.down = true;
  canvas.setPointerCapture(e.pointerId);
});
addEventListener('pointerup', () => (mouse.down = false));
addEventListener('pointercancel', () => (mouse.down = false));
canvas.addEventListener('contextmenu', e => e.preventDefault());
for (let b of document.querySelectorAll('[data-key]')) {
  let k = b.dataset.key;
  // A tap handled on pointerdown must not also click a newly opened menu underneath it.
  b.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    keys.add(k);
    keyAction(k);
    if (k === 'fire' && !p.car) {
      let a = nearest(
        worldPeople().filter(a => !a.dead),
        240
      );
      if (a) {
        p.dir = ang(p, a);
        mouse.active = false;
      }
    }
  });
  for (let t of ['pointerup', 'pointercancel', 'lostpointercapture'])
    b.addEventListener(t, () => keys.delete(k));
}
$('careerClose').onclick = careerClose;
$('gangClose').onclick = gangClose;
$('mapClose').onclick = toggleMap;
map.onclick = e => {
  let r = map.getBoundingClientRect();
  waypoint = {
    x: clamp(((e.clientX - r.left) / r.width) * WW, 20, WW - 20),
    y: clamp(((e.clientY - r.top) / r.height) * WH, 20, WH - 20)
  };
  drawMap(mapg, 1000, 800, true);
};
$('start').onclick = play;
$('reset').onclick = () => {
  if (!confirm('新規ゲームを開始しますか？ 現在の進行は失われます。')) return;
  localStorage.removeItem('laststop-city-v2');
  $('start').disabled = false;
  interiors.clear();
  init();
  play();
};
init();
if (loadGame()) {
  $('start').textContent = 'セーブから再開';
  $('otext').textContent = 'セーブデータを読み込みました。セーフハウスから再開します。';
}
updateUI();
function frame(t) {
  let dt = Math.min(0.04, (t - last) / 1000 || 0);
  last = t;
  if (mode === 'play') update(dt);
  else if (mode === 'jail') jailTick(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Debug access is kept read-only at the top level for local PoC verification.
window.cityDebug={get player(){return p},get people(){return worldPeople()},get cars(){return cars},get facilities(){return facilities},get mode(){return mode},get scene(){return scene},get wanted(){return wanted},get mission(){return mission},get cash(){return cash},get stats(){return stats},get events(){return cityEvents},get territory(){return territory},get reputation(){return reputation},get eventStats(){return eventStats},get member(){return member},get gangXP(){return gangXP},get gangJobs(){return gangJobs},get gangTask(){return gangTask},get gangHQ(){return gangHQ}};
