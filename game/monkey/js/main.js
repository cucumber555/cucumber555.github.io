import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const canvas = $("game-canvas");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91c7a2);
scene.fog = new THREE.Fog(0x91c7a2, 20, 75);

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 120);
camera.position.set(0, 2.1, 7);
camera.rotation.order = "YXZ";

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

scene.add(new THREE.HemisphereLight(0xd9f5e2, 0x34543a, 2.0));
const sun = new THREE.DirectionalLight(0xfff0cf, 2.3);
sun.position.set(-8, 16, 9); sun.castShadow = true; scene.add(sun);

const mat = (color, roughness=0.85) => new THREE.MeshStandardMaterial({ color, roughness });
const groundMat = mat(0x527c48), trunkMat = mat(0x67452c), leafMats = [mat(0x245c3c),mat(0x34734a),mat(0x4b8751)];
const ground = new THREE.Mesh(new THREE.PlaneGeometry(150,150), groundMat);
ground.rotation.x = -Math.PI/2; ground.position.y = -0.05; ground.receiveShadow = true; scene.add(ground);

// A simple stylized jungle arena
const arena = new THREE.Group(); scene.add(arena);
for (let i=0;i<42;i++){
  const a = Math.random()*Math.PI*2, r = 13 + Math.random()*23;
  const x=Math.cos(a)*r, z=Math.sin(a)*r-5;
  const h=3+Math.random()*4;
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.22,.38,h,7),trunkMat);
  trunk.position.set(x,h/2-.05,z); trunk.castShadow=true; arena.add(trunk);
  for(let j=0;j<3;j++){
    const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.5+Math.random(),1),leafMats[Math.floor(Math.random()*leafMats.length)]);
    crown.position.set(x+(Math.random()-.5)*1.6,h+0.6+j*.65,z+(Math.random()-.5)*1.5);
    crown.scale.y=.75; crown.castShadow=true; arena.add(crown);
  }
}
for(let i=0;i<26;i++){
  const x=(Math.random()-.5)*34,z=-5-Math.random()*28;
  const bush=new THREE.Mesh(new THREE.IcosahedronGeometry(.65+Math.random()*.65,1),leafMats[i%3]);
  bush.position.set(x,.45,z); bush.scale.set(1,.75,1); bush.castShadow=true; arena.add(bush);
}

// Distant hills
for(let i=0;i<14;i++){
  const hill=new THREE.Mesh(new THREE.SphereGeometry(1,10,8),mat(i%2?0x4f8a5a:0x3f754e));
  const a=i/14*Math.PI*2; hill.position.set(Math.cos(a)*39,4,Math.sin(a)*39-7);
  hill.scale.set(8,7,8); scene.add(hill);
}

// First-person energy weapons. Each weapon has its own silhouette and materials.
const blaster = new THREE.Group();
camera.add(blaster);
scene.add(camera);
let muzzleLight = null;
let muzzleTimer = null;
const weaponMaterials = {
  dark: mat(0x202c31,.32), steel: mat(0x81959a,.28),
  grip: mat(0x344b43,.7), pulse: new THREE.MeshStandardMaterial({color:0x9cff77,emissive:0x3d9f2c,emissiveIntensity:1.8,metalness:.25,roughness:.28}),
  cyan: new THREE.MeshStandardMaterial({color:0x62eaff,emissive:0x087dba,emissiveIntensity:2.2,metalness:.3,roughness:.25}),
  violet: new THREE.MeshStandardMaterial({color:0xc28aff,emissive:0x7029c7,emissiveIntensity:2.4,metalness:.3,roughness:.22}),
  orange: new THREE.MeshStandardMaterial({color:0xffb45e,emissive:0xc95712,emissiveIntensity:2,metalness:.25,roughness:.3})
};
function weaponPart(geometry, material, position, rotation) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  blaster.add(mesh);
  return mesh;
}
function buildWeaponModel(id) {
  while (blaster.children.length) blaster.remove(blaster.children[0]);
  const dark=weaponMaterials.dark, steel=weaponMaterials.steel, grip=weaponMaterials.grip;
  const accent=id==="rapid"?weaponMaterials.cyan:id==="twin"?weaponMaterials.violet:id==="plasma"?weaponMaterials.orange:weaponMaterials.pulse;
  const baseX=.48, baseY=-.36, baseZ=-.72;
  // Shared handgrip and rear receiver; the barrel assemblies below are unique.
  weaponPart(new THREE.BoxGeometry(.25,.24,.48),dark,[baseX,baseY,baseZ]);
  weaponPart(new THREE.BoxGeometry(.14,.29,.2),grip,[baseX,-.55,-.58],[.12,0,-.08]);
  if(id==="pulse") {
    weaponPart(new THREE.BoxGeometry(.29,.17,.42),steel,[baseX,-.30,-.88]);
    weaponPart(new THREE.CylinderGeometry(.075,.09,.43,12),accent,[baseX,-.30,-1.20],[Math.PI/2,0,0]);
    weaponPart(new THREE.TorusGeometry(.105,.025,8,16),accent,[baseX,-.30,-1.42],[Math.PI/2,0,0]);
    weaponPart(new THREE.BoxGeometry(.09,.06,.23),accent,[baseX,-.18,-.78]);
  } else if(id==="rapid") {
    weaponPart(new THREE.BoxGeometry(.34,.22,.63),steel,[baseX,-.30,-.92]);
    for(const x of [-.075,.075]) {
      weaponPart(new THREE.CylinderGeometry(.052,.06,.57,10),accent,[baseX+x,-.30,-1.28],[Math.PI/2,0,0]);
      weaponPart(new THREE.TorusGeometry(.071,.018,7,12),accent,[baseX+x,-.30,-1.57],[Math.PI/2,0,0]);
    }
    weaponPart(new THREE.BoxGeometry(.34,.09,.24),dark,[baseX,-.15,-.79]);
    weaponPart(new THREE.BoxGeometry(.12,.13,.18),accent,[baseX,-.12,-.98]);
  } else if(id==="twin") {
    weaponPart(new THREE.BoxGeometry(.35,.18,.42),steel,[baseX,-.30,-.86]);
    for(const x of [-.115,.115]) {
      weaponPart(new THREE.CylinderGeometry(.072,.085,.55,12),accent,[baseX+x,-.30,-1.25],[Math.PI/2,0,0]);
      weaponPart(new THREE.TorusGeometry(.095,.025,8,14),accent,[baseX+x,-.30,-1.54],[Math.PI/2,0,0]);
    }
    weaponPart(new THREE.BoxGeometry(.12,.12,.35),dark,[baseX,-.17,-1.04]);
    weaponPart(new THREE.SphereGeometry(.09,12,10),accent,[baseX,-.22,-.73]);
  } else {
    weaponPart(new THREE.CylinderGeometry(.19,.25,.72,12),dark,[baseX,-.30,-1.00],[Math.PI/2,0,0]);
    weaponPart(new THREE.CylinderGeometry(.125,.15,.55,12),accent,[baseX,-.30,-1.38],[Math.PI/2,0,0]);
    weaponPart(new THREE.TorusGeometry(.21,.045,10,18),steel,[baseX,-.30,-1.28],[Math.PI/2,0,0]);
    weaponPart(new THREE.TorusGeometry(.17,.035,10,18),accent,[baseX,-.30,-1.56],[Math.PI/2,0,0]);
    weaponPart(new THREE.SphereGeometry(.13,12,10),accent,[baseX,-.30,-.72]);
    weaponPart(new THREE.BoxGeometry(.42,.12,.22),steel,[baseX,-.16,-.83]);
  }
  muzzleLight = new THREE.PointLight(id==="rapid"?0x62eaff:id==="twin"?0xc28aff:id==="plasma"?0xffb45e:0x9cff77,0,4);
  muzzleLight.position.set(baseX,-.30,-1.65);
  blaster.add(muzzleLight);
}


// Targets are friendly training drones with monkey-like faces.
const targets=[];
const monkeyMaterials={fur:mat(0x9b633d),face:mat(0xf0c28d),dark:mat(0x40291f),eye:new THREE.MeshBasicMaterial({color:0x15241c}),badge:mat(0xb9f36b,.4)};
function makeMonkey(){
  const g=new THREE.Group();
  const torso=new THREE.Mesh(new THREE.SphereGeometry(.48,14,12),monkeyMaterials.fur); torso.scale.set(.85,1.05,.7); torso.position.y=.68; g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.42,16,12),monkeyMaterials.fur); head.position.y=1.38; g.add(head);
  const muzzle=new THREE.Mesh(new THREE.SphereGeometry(.23,12,10),monkeyMaterials.face); muzzle.scale.set(1.15,.7,.65); muzzle.position.set(0,1.27,.34); g.add(muzzle);
  for(const s of [-1,1]){
    const ear=new THREE.Mesh(new THREE.SphereGeometry(.17,10,8),monkeyMaterials.fur); ear.position.set(s*.39,1.42,0); g.add(ear);
    const inner=new THREE.Mesh(new THREE.SphereGeometry(.085,10,8),monkeyMaterials.face); inner.position.set(s*.42,1.42,.11); g.add(inner);
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.045,8,8),monkeyMaterials.eye); eye.position.set(s*.13,1.43,.69); g.add(eye);
    const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.42,4,8),monkeyMaterials.fur); arm.position.set(s*.46,.72,.02); arm.rotation.z=s*.65; g.add(arm);
  }
  const nose=new THREE.Mesh(new THREE.SphereGeometry(.055,8,8),monkeyMaterials.dark); nose.position.set(0,1.31,.49); g.add(nose);
  const badge=new THREE.Mesh(new THREE.TorusGeometry(.18,.045,6,14),monkeyMaterials.badge); badge.position.set(0,.67,.37); g.add(badge);
  const tail=new THREE.Mesh(new THREE.TorusGeometry(.24,.065,7,14,Math.PI*1.55),monkeyMaterials.fur); tail.position.set(0,.38,-.38); tail.rotation.x=.4; g.add(tail);
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.userData.targetRoot=g;}});
  return g;
}
function spawnTarget(){
  const g=makeMonkey();
  const x=(Math.random()-.5)*17, z=-5-Math.random()*18;
  g.position.set(x,0,z);
  const difficulty=1+(stage-1)*0.045;
  const size=Math.max(.72,1-(stage-1)*0.008);
  g.scale.setScalar(size);
  g.userData={baseX:x,baseZ:z,phase:Math.random()*6.28,speed:(.7+Math.random()*.7)*difficulty,alive:true,amplitude:1.1+Math.min(1.5,stage*.035)};
  scene.add(g); targets.push(g);
}
function clearTargets(){for(const t of targets)scene.remove(t);targets.length=0;}

const raycaster=new THREE.Raycaster();
const pointer=new THREE.Vector2(0,0);
let running=false,paused=false,stage=1,timeLeft=60,hits=0,goal=6,score=0,lastShot=0;
const WEAPONS=[
  {id:"pulse",name:"펄스 블래스터",desc:"정확도와 연사 속도가 균형 잡힌 단발형",cost:0,cooldown:390,icon:"✦",rays:[0],color:0x9cff77,stats:"공격력 1 · 연사 보통 · 범위 좁음"},
  {id:"rapid",name:"퀵샷 블래스터",desc:"쌍총열 고속 연사형. 빠르게 연속 명중시켜요.",cost:180,cooldown:145,icon:"≫",rays:[0],color:0x62eaff,stats:"공격력 1 · 연사 매우 빠름 · 범위 좁음"},
  {id:"twin",name:"트윈 펄서",desc:"좌우 두 총열에서 에너지 펄스를 동시에 발사해요.",cost:420,cooldown:330,icon:"Ⅱ",rays:[-.045,.045],color:0xc28aff,stats:"공격력 2회 판정 · 연사 빠름 · 범위 중간"},
  {id:"plasma",name:"플라즈마 캐논",desc:"충전된 플라즈마를 넓게 퍼뜨리는 강력한 중화기형.",cost:850,cooldown:680,icon:"◉",rays:[-.13,-.065,0,.065,.13],color:0xffb45e,stats:"최대 5방향 · 연사 느림 · 범위 넓음"}
];
let ownedWeapons=JSON.parse(localStorage.getItem("mh_ownedWeapons")||'["pulse"]');
let equippedWeapon=localStorage.getItem("mh_equippedWeapon")||"pulse";
if(!ownedWeapons.includes("pulse"))ownedWeapons.unshift("pulse");
if(!WEAPONS.some(w=>w.id===equippedWeapon)||!ownedWeapons.includes(equippedWeapon))equippedWeapon="pulse";
const currentWeapon=()=>WEAPONS.find(w=>w.id===equippedWeapon)||WEAPONS[0];
buildWeaponModel(equippedWeapon);
let yaw=0,pitch=0,keys={},joy={x:0,y:0},joyActive=false,lookPointer=null;
let totalHits=Number(localStorage.getItem("mh_totalHits")||0);
let bestStage=Number(localStorage.getItem("mh_bestStage")||0);
let bestScore=Number(localStorage.getItem("mh_bestScore")||0);
let coins=Number(localStorage.getItem("mh_coins")||0);
let clock=new THREE.Clock();
let elapsed=0;

// Original procedural jungle-arcade soundtrack and energy-shot sound.
// Audio starts only after the player's first interaction (browser autoplay policy).
let audioContext=null, masterGain=null, musicGain=null, sfxGain=null;
let musicTimer=null, musicStep=0, audioEnabled=true;
const melody=[392,440,523.25,659.25,523.25,440,349.23,392,440,523.25,587.33,523.25,440,392,329.63,349.23];
const bass=[98,98,130.81,130.81,87.31,87.31,110,110];
function initAudio(){
  if(audioContext)return;
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return;
  audioContext=new AC();
  masterGain=audioContext.createGain();masterGain.gain.value=.72;masterGain.connect(audioContext.destination);
  musicGain=audioContext.createGain();musicGain.gain.value=.17;musicGain.connect(masterGain);
  sfxGain=audioContext.createGain();sfxGain.gain.value=.55;sfxGain.connect(masterGain);
}
function tone(freq,start,duration,type,gain,destination){
  if(!audioContext)return;
  const osc=audioContext.createOscillator(),amp=audioContext.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,start);
  amp.gain.setValueAtTime(.0001,start);
  amp.gain.exponentialRampToValueAtTime(Math.max(.0002,gain),start+.012);
  amp.gain.exponentialRampToValueAtTime(.0001,start+duration);
  osc.connect(amp);amp.connect(destination);osc.start(start);osc.stop(start+duration+.025);
}
function musicTick(){
  if(!audioContext||!audioEnabled||!musicGain)return;
  const t=audioContext.currentTime+.025;
  const note=melody[musicStep%melody.length];
  tone(note,t,.22,"triangle",.10,musicGain);
  if(musicStep%2===0)tone(bass[(musicStep/2)%bass.length],t,.36,"sine",.10,musicGain);
  if(musicStep%4===0)tone(1100,t,.035,"square",.018,musicGain);
  musicStep++;
}
function startMusic(){
  initAudio();if(!audioContext)return;
  if(audioContext.state==="suspended")audioContext.resume();
  if(musicTimer)clearInterval(musicTimer);
  musicTick();musicTimer=setInterval(musicTick,260);
}
function stopMusic(){
  if(musicTimer){clearInterval(musicTimer);musicTimer=null;}
}
function playShot(){
  if(!audioEnabled)return;
  initAudio();if(!audioContext)return;
  if(audioContext.state==="suspended")audioContext.resume();
  const t=audioContext.currentTime;
  // Short synthesized laser zap with a descending pitch sweep.
  const osc=audioContext.createOscillator(),amp=audioContext.createGain();
  osc.type="sawtooth";
  osc.frequency.setValueAtTime(760,t);
  osc.frequency.exponentialRampToValueAtTime(145,t+.13);
  amp.gain.setValueAtTime(.0001,t);
  amp.gain.exponentialRampToValueAtTime(.22,t+.008);
  amp.gain.exponentialRampToValueAtTime(.0001,t+.16);
  osc.connect(amp);amp.connect(sfxGain);osc.start(t);osc.stop(t+.18);
  tone(95,t,.07,"sine",.12,sfxGain);
}
function setAudioEnabled(enabled){
  audioEnabled=enabled;
  $("sound-toggle").textContent=enabled?"SOUND ON":"SOUND OFF";
  $("sound-toggle").setAttribute("aria-pressed",String(enabled));
  // Music only plays during active gameplay, never on menus or result screens.
  if(enabled && running && !paused){startMusic();}else{stopMusic();}
}

function updateHUD(){
  $("coin-count").textContent=coins;
  $("stage-count").textContent=String(stage).padStart(2,"0")+" / 30";
  $("timer").textContent=Math.max(0,Math.ceil(timeLeft));
  $("hits").textContent=hits; $("goal").textContent=goal;
  $("progress-fill").style.width=Math.min(100,hits/goal*100)+"%";
}
function save(){
  localStorage.setItem("mh_coins",coins);
  localStorage.setItem("mh_totalHits",totalHits);
  localStorage.setItem("mh_bestStage",bestStage);
  localStorage.setItem("mh_bestScore",bestScore);
  localStorage.setItem("mh_ownedWeapons",JSON.stringify(ownedWeapons));
  localStorage.setItem("mh_equippedWeapon",equippedWeapon);
}
function show(id){$(id).classList.remove("hidden")}
function hide(id){$(id).classList.add("hidden")}
function setMenu(){
  running=false;paused=false;stopMusic();clearTargets();hide("hud");hide("mobile-controls");hide("result-screen");hide("pause-screen");hide("shop-screen");hide("ranking-screen");show("menu-screen");updateHUD();
}
function startStage(n){
  stage=n;hits=0;
  // Goals rise steadily, while targets become faster, slightly smaller and more numerous.
  goal=Math.round(6+(n-1)*2.6);timeLeft=60;elapsed=0;running=true;paused=false;
  clearTargets();
  const count=Math.min(18,5+Math.floor(n/2));
  for(let i=0;i<count;i++)spawnTarget();
  hide("menu-screen");hide("result-screen");hide("pause-screen");show("hud");
  if(matchMedia("(pointer:coarse)").matches)show("mobile-controls");else hide("mobile-controls");
  $("control-hint").textContent=matchMedia("(pointer:coarse)").matches?"왼쪽 패드 이동 · 화면을 터치해 조준 · FIRE 발사":"WASD 이동 · 마우스 조준 · 클릭 발사";
  updateHUD();
}
function finishStage(success){
  running=false;stopMusic();clearTargets();hide("hud");hide("mobile-controls");show("result-screen");
  let reward=hits*2;
  if(success){
    reward+=25+stage*3;
    if(stage===30)reward+=500;
    $("result-eyebrow").textContent=stage===30?"ALL STAGES COMPLETE":"MISSION COMPLETE";
    $("result-title").textContent=stage===30?"JUNGLE MASTER!":"STAGE CLEAR!";
    $("result-message").textContent=stage===30?"30개 스테이지를 모두 정복했습니다!":"목표를 달성했습니다. 다음 훈련에 도전하세요.";
    $("next-button").classList.toggle("hidden",stage===30);
    $("retry-button").classList.add("hidden");
  }else{
    $("result-eyebrow").textContent="MISSION FAILED";
    $("result-title").textContent="TIME UP!";
    $("result-message").textContent=`목표 ${goal}마리 중 ${hits}마리를 맞혔습니다.`;
    $("next-button").classList.add("hidden");$("retry-button").classList.remove("hidden");
  }
  coins+=reward;score+=hits*100+(success?stage*250:0);
  bestStage=Math.max(bestStage,success?stage:stage-1);bestScore=Math.max(bestScore,score);
  $("result-coins").textContent="+"+reward;
  save();updateHUD();
}
function shoot(){
  if(!running||paused)return;
  const weapon=currentWeapon(),now=performance.now();
  if(now-lastShot<weapon.cooldown)return;lastShot=now;
  playShot();
  if(muzzleLight){muzzleLight.intensity=3.8;if(muzzleTimer)clearTimeout(muzzleTimer);muzzleTimer=setTimeout(()=>{if(muzzleLight)muzzleLight.intensity=0;},85);}
  const meshes=[];
  for(const t of targets)if(t.userData.alive)t.traverse(o=>{if(o.isMesh)meshes.push(o);});
  const hitRoots=new Set();
  const beamMaterial=new THREE.LineBasicMaterial({color:weapon.color,transparent:true,opacity:.95});
  for(const offset of weapon.rays){
    const aim=new THREE.Vector2(pointer.x+offset,pointer.y);
    raycaster.setFromCamera(aim,camera);
    const hit=raycaster.intersectObjects(meshes,false)[0];
    const endPoint=hit?hit.point:raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(32));
    const beamGeometry=new THREE.BufferGeometry().setFromPoints([camera.position.clone(),endPoint]);
    const beam=new THREE.Line(beamGeometry,beamMaterial.clone());
    scene.add(beam);
    setTimeout(()=>{scene.remove(beam);beam.geometry.dispose();beam.material.dispose();},95);
    if(hit){
      const root=hit.object.userData.targetRoot;
      if(root&&root.userData.alive)hitRoots.add(root);
    }
  }
  for(const root of hitRoots){
    if(!root.userData.alive)continue;
    root.userData.alive=false;scene.remove(root);hits++;totalHits++;coins+=2;score+=100;
    if(hits>=goal)break;
  }
  if(hitRoots.size){
    if(targets.filter(t=>t.userData.alive).length<Math.min(18,5+Math.floor(stage/2)))spawnTarget();
    updateHUD();save();
    if(hits>=goal)finishStage(true);
  }
}
function updateMovement(dt){
  const forward=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y;
  const side=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x;
  const dir=new THREE.Vector3(side,0,-forward);
  if(dir.lengthSq()>0){dir.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw);camera.position.addScaledVector(dir,dt*5.5);}
  camera.position.x=THREE.MathUtils.clamp(camera.position.x,-10,10);
  camera.position.z=THREE.MathUtils.clamp(camera.position.z,2,10);
  camera.position.y=2.1;
}
function animateTargets(dt){
  for(const t of targets){
    if(!t.userData.alive)continue;
    const d=t.userData;
    t.position.x=d.baseX+Math.sin(elapsed*d.speed+d.phase)*d.amplitude;
    t.position.y=.12+Math.abs(Math.sin(elapsed*2+d.phase))*.22;
    t.position.z=d.baseZ+Math.sin(elapsed*.8+d.phase)*.5;
    t.rotation.y=Math.sin(elapsed+d.phase)*.25;
  }
}
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);
  if(running&&!paused){
    elapsed+=dt;timeLeft-=dt;updateMovement(dt);animateTargets(dt);
    if(timeLeft<=0)finishStage(false);
    if(Math.floor(timeLeft)!==Math.floor(timeLeft+dt))updateHUD();
  }
  renderer.render(scene,camera);
}
animate();

$("play-button").addEventListener("click",()=>{startStage(1);if(audioEnabled)startMusic();});
$("sound-toggle").addEventListener("click",()=>setAudioEnabled(!audioEnabled));
$("next-button").addEventListener("click",()=>{startStage(Math.min(30,stage+1));if(audioEnabled)startMusic();});
$("retry-button").addEventListener("click",()=>{startStage(stage);if(audioEnabled)startMusic();});
$("menu-button").addEventListener("click",setMenu);
$("pause-button").addEventListener("click",()=>{if(!running)return;paused=true;stopMusic();show("pause-screen");});
$("resume-button").addEventListener("click",()=>{paused=false;hide("pause-screen");if(audioEnabled)startMusic();});
$("quit-button").addEventListener("click",setMenu);
$("shop-open").addEventListener("click",()=>{refreshShop();stopMusic();show("shop-screen");});
$("shop-close").addEventListener("click",()=>{hide("shop-screen");if(audioEnabled&&running&&!paused)startMusic();});
$("ranking-open").addEventListener("click",()=>{refreshRecords();stopMusic();show("ranking-screen");});
$("ranking-close").addEventListener("click",()=>{hide("ranking-screen");if(audioEnabled&&running&&!paused)startMusic();});
function refreshShop(){
  coins=Number(localStorage.getItem("mh_coins")||0);
  $("shop-coins").textContent=coins;
  const list=$("weapon-list");list.innerHTML="";
  for(const w of WEAPONS){
    const owned=ownedWeapons.includes(w.id),equipped=equippedWeapon===w.id;
    const row=document.createElement("div");row.className="weapon-row"+(equipped?" equipped":"");
    const icon=document.createElement("div");icon.className="weapon-icon";icon.textContent=w.icon;
    const info=document.createElement("div");info.className="weapon-info";
    const name=document.createElement("b");name.textContent=w.name;
    const desc=document.createElement("small");desc.textContent=w.desc;
    const stats=document.createElement("small");stats.className="weapon-stats";stats.textContent=w.stats;
    info.append(name,desc,stats);
    const action=document.createElement("button");action.className="buy-button";
    if(equipped){action.textContent="장착 중";action.disabled=true;}
    else if(owned){action.textContent="장착";action.addEventListener("click",()=>{equippedWeapon=w.id;buildWeaponModel(equippedWeapon);save();refreshShop();});}
    else{action.textContent=`구매 ${w.cost} C`;action.disabled=coins<w.cost;action.addEventListener("click",()=>{if(coins<w.cost)return;coins-=w.cost;ownedWeapons.push(w.id);equippedWeapon=w.id;buildWeaponModel(equippedWeapon);save();refreshShop();updateHUD();});}
    row.append(icon,info,action);list.append(row);
  }
}
function refreshRecords(){
  $("best-stage").textContent=bestStage;$("total-hits").textContent=totalHits;$("best-score").textContent=bestScore;
}
window.addEventListener("keydown",e=>{keys[e.code]=true;if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))e.preventDefault();if(e.code==="Space")shoot();});
window.addEventListener("keyup",e=>keys[e.code]=false);
window.addEventListener("blur",()=>{keys={};if(running&&!paused){paused=true;show("pause-screen");}});
canvas.addEventListener("click",e=>{if(!running||paused)return;if(matchMedia("(pointer:fine)").matches)shoot();});
canvas.addEventListener("pointerdown",e=>{
  if(!running||paused||e.pointerType==="mouse")return;
  lookPointer={id:e.pointerId,x:e.clientX,y:e.clientY};
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove",e=>{
  if(!lookPointer||lookPointer.id!==e.pointerId)return;
  const dx=e.clientX-lookPointer.x,dy=e.clientY-lookPointer.y;
  yaw-=dx*.004;pitch=THREE.MathUtils.clamp(pitch-dy*.004,-.8,.8);
  camera.rotation.set(pitch,yaw,0);lookPointer.x=e.clientX;lookPointer.y=e.clientY;
});
canvas.addEventListener("pointerup",e=>{if(lookPointer&&lookPointer.id===e.pointerId){lookPointer=null;shoot();}});
canvas.addEventListener("pointercancel",()=>lookPointer=null);
window.addEventListener("mousemove",e=>{
  if(!running||paused||!matchMedia("(pointer:fine)").matches)return;
  if(document.pointerLockElement===canvas){yaw-=e.movementX*.0025;pitch=THREE.MathUtils.clamp(pitch-e.movementY*.0025,-.8,.8);camera.rotation.set(pitch,yaw,0);}
});
canvas.addEventListener("dblclick",()=>{if(running&&matchMedia("(pointer:fine)").matches)canvas.requestPointerLock?.();});
document.addEventListener("pointerlockchange",()=>{});
$("fire-button").addEventListener("pointerdown",e=>{e.preventDefault();shoot();});
const joyEl=$("joystick"),knob=$("stick-knob");
function joyMove(e){
  const r=joyEl.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  let dx=e.clientX-cx,dy=e.clientY-cy;const max=35,len=Math.hypot(dx,dy);
  if(len>max){dx=dx/len*max;dy=dy/len*max;}
  joy.x=dx/max;joy.y=dy/max;knob.style.left=`calc(50% + ${dx}px)`;knob.style.top=`calc(50% + ${dy}px)`;
}
joyEl.addEventListener("pointerdown",e=>{joyActive=true;joyEl.setPointerCapture(e.pointerId);joyMove(e);});
joyEl.addEventListener("pointermove",e=>{if(joyActive)joyMove(e);});
function joyEnd(){joyActive=false;joy.x=0;joy.y=0;knob.style.left="50%";knob.style.top="50%";}
joyEl.addEventListener("pointerup",joyEnd);joyEl.addEventListener("pointercancel",joyEnd);
window.addEventListener("resize",()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
});
updateHUD();refreshShop();setMenu();
$("sound-toggle").textContent="SOUND ON";
$("sound-toggle").setAttribute("aria-pressed","true");
