// SKYWAKE models — the player's machine (straight lines, faceted) and the rival 〈ノクス〉 (organic curves).
// Axes: -Z is forward, +Y is up, +X is right. Each model has a jet form (m=0) and a hover form (m=1): pose(m).
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
const {PI,sin,cos,abs,min,max,sign}=Math;
const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;

function put(par,geo,mat,x=0,y=0,z=0,cast=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=cast;par.add(m);return m}
function grp(par,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);par.add(g);return g}

// loft: closed rings [[z,[[x,y],...]],...] (same point count, counter-clockwise seen from +z), capped at both ends
function loft(secs){const n=secs[0][1].length,pos=[],idx=[];
 for(const [z,pts] of secs)for(const [x,y] of pts)pos.push(x,y,z);
 for(let i=0;i<secs.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;idx.push(a,b,c,b,d,c)}
 for(const [i,front] of[[0,true],[secs.length-1,false]]){const c=pos.length/3;let cx=0,cy=0;for(const [x,y] of secs[i][1]){cx+=x/n;cy+=y/n}pos.push(cx,cy,secs[i][0]);
  for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;front?idx.push(c,b,a):idx.push(c,a,b)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g}
// faceted fuselage section: side chines at y=0
const hexs=(w,top,bot)=>[[w,0],[w*.62,top],[-w*.62,top],[-w,0],[-w*.55,-bot],[w*.55,-bot]];
// smooth elliptic section
const ell=(w,top,bot,n=20)=>{const p=[];for(let j=0;j<n;j++){const a=j/n*PI*2,s=sin(a);p.push([w*cos(a),s*(s>0?top:bot)])}return p};
// flat plate from an outline in the x/z plane, thickness t (centred on y=0)
function plate(pts,t){const g=new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x,z])=>new THREE.Vector2(x,z))),{depth:t,bevelEnabled:false});g.rotateX(PI/2);g.translate(0,t/2,0);return g}
// fin from an outline in the z/y plane, thickness t (centred on x=0)
function fin(pts,t){const g=new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z,y])=>new THREE.Vector2(z,y))),{depth:t,bevelEnabled:false});g.rotateY(-PI/2);g.translate(t/2,0,0);return g}
// a cone along +y that curves toward +z (horns, claws, spikes)
function horn(len,r,bend,seg=12,rs=10){const g=new THREE.ConeGeometry(r,len,rs,seg).translate(0,len/2,0);if(abs(bend)<1e-3)return g;
 const p=g.attributes.position,R=len/bend;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=y/len*bend;p.setXYZ(i,x,R*sin(a)-z*sin(a),R*(1-cos(a))+z*cos(a))}
 g.computeVertexNormals();return g}
function mirrored(geo){const g=geo.clone();g.scale(-1,1,1);const ix=g.index;if(ix){const a=ix.array;for(let i=0;i<a.length;i+=3){const t=a[i+1];a[i+1]=a[i+2];a[i+2]=t}}else{
  for(const k in g.attributes){const at=g.attributes[k],s=at.itemSize,arr=at.array;for(let i=0;i<at.count;i+=3)for(let c=0;c<s;c++){const t=arr[(i+1)*s+c];arr[(i+1)*s+c]=arr[(i+2)*s+c];arr[(i+2)*s+c]=t}}}
 g.computeVertexNormals();return g}
const flameMat=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false});

// ============================== player: SKYWAKE ==============================
export function makeHero(){
 const F={flatShading:true},M={
  white:new THREE.MeshStandardMaterial({color:0xe3e7ee,metalness:.32,roughness:.4,...F}),
  blue:new THREE.MeshStandardMaterial({color:0x2d44b4,metalness:.4,roughness:.36,...F}),
  orange:new THREE.MeshStandardMaterial({color:0xff6418,metalness:.25,roughness:.4,emissive:0x501500,...F}),
  dark:new THREE.MeshStandardMaterial({color:0x272b33,metalness:.7,roughness:.45,...F}),
  steel:new THREE.MeshStandardMaterial({color:0x6c7480,metalness:.8,roughness:.35,...F}),
  glass:new THREE.MeshStandardMaterial({color:0x1d8f98,metalness:.9,roughness:.06,emissive:0x07393e,...F}),
  gold:new THREE.MeshStandardMaterial({color:0xcaa055,metalness:.85,roughness:.3,...F})};
 const g=new THREE.Group(),body=grp(g);
 // fuselage: long chined nose, faceted all the way back
 put(body,loft([[-4.25,hexs(.05,.03,.03)],[-3.4,hexs(.3,.2,.16)],[-2.3,hexs(.48,.36,.28)],[-1.1,hexs(.6,.44,.36)],[.5,hexs(.68,.42,.4)],[2.1,hexs(.62,.34,.38)],[3.0,hexs(.5,.28,.32)]]),M.white);
 const low=(w,b)=>[[w*1.03,.07],[-w*1.03,.07],[-w*.58,-b*1.04],[w*.58,-b*1.04]];
 put(body,loft([[-3.5,low(.27,.15)],[-2.3,low(.48,.28)],[-1.15,low(.6,.36)]]),M.blue);              // blue chin panels
 const cs=(w,h)=>[[w,0],[w*.5,h],[-w*.5,h],[-w,0],[0,-.1]];
 put(body,loft([[-2.75,cs(.06,.03)],[-2.2,cs(.26,.2)],[-1.4,cs(.32,.3)],[-.6,cs(.28,.26)],[-.1,cs(.14,.12)]]),M.glass,0,.34,0);   // canopy
 put(body,new THREE.BoxGeometry(.5,.05,.07),M.dark,0,.62,-1.45);                                          // canopy frame
 put(body,loft([[-.3,cs(.16,.05)],[.6,cs(.28,.17)],[2.4,cs(.26,.14)],[3.0,cs(.12,.05)]]),M.white,0,.36,0);  // spine
 const wings=[],legs=[],knees=[],feet=[],flames=[],arms=[],elbows=[],glows=[];
 for(const sd of[-1,1]){const S=g=>sd<0?mirrored(g):g;
  // box intakes beside the cockpit
  put(body,new THREE.BoxGeometry(.5,.62,2.7),M.blue,sd*.9,0,.35);
  put(body,new THREE.BoxGeometry(.38,.46,.06),M.dark,sd*.9,0,-1.0);
  put(body,new THREE.BoxGeometry(.54,.06,2.3),M.white,sd*.9,.33,.55);
  for(let k=0;k<3;k++)put(body,new THREE.BoxGeometry(.02,.38,.06),M.dark,sd*1.16,0,.15+k*.22);
  // cranked delta wing: white, blue stripe, orange tip
  const wp=grp(body,sd*1.1,-.02,.3);wings.push(wp);
  put(wp,S(plate([[0,-.9],[.5,-.1],[2.3,1.05],[2.3,1.6],[.9,1.75],[0,2.0]],.08)),M.white);
  put(wp,S(plate([[1.85,.76],[2.3,1.05],[2.3,1.6],[1.85,1.65]],.11)),M.orange);
  put(wp,S(plate([[.75,.25],[1.8,.92],[1.8,1.1],[.75,.44]],.1)),M.blue);
  put(wp,new THREE.SphereGeometry(.07,6,4),new THREE.MeshBasicMaterial({color:sd<0?0xff3030:0x30ff70}),sd*2.3,0,1.3,false);
  // twin tails canted outward
  const tl=grp(body,sd*.62,.26,1.15);tl.rotation.z=-sd*.28;
  put(tl,fin([[0,0],[.85,1.55],[1.25,1.55],[1.55,0]],.07),M.white);
  put(tl,fin([[.35,.45],[.7,1.1],[.95,1.1],[.65,.45]],.09),M.blue);
  put(tl,fin([[.77,1.4],[.85,1.55],[1.25,1.55],[1.28,1.4]],.09),M.orange);
  // tail spikes
  put(body,new THREE.ConeGeometry(.07,1.3,4).rotateX(PI/2),M.gold,sd*1.1,-.22,2.3);
  // leg = engine nacelle; swings down in hover form
  const lg=grp(body,sd*.42,-.12,2.2);legs.push(lg);
  put(lg,new THREE.CylinderGeometry(.3,.33,1.2,8).rotateX(PI/2),M.steel,0,0,.6);
  put(lg,new THREE.CylinderGeometry(.36,.3,.36,8,1,true).rotateX(PI/2),M.dark,0,0,1.3);
  put(lg,new THREE.CircleGeometry(.26,8),new THREE.MeshBasicMaterial({color:0xbff4ff}),0,0,1.25,false);
  for(const [r,c,o] of[[.27,0x2fa8ff,.7],[.13,0xffffff,.9]]){const f=put(lg,new THREE.ConeGeometry(r,2.6,12,1,true).translate(0,1.3,0).rotateX(PI/2),flameMat(c),0,0,1.32,false);f.material.opacity=o;flames.push(f)}
  const kn=grp(lg,sd*.34,-.05,.6);knees.push(kn);
  put(kn,new THREE.BoxGeometry(.32,.34,1.7).translate(0,0,.85),M.white);
  put(kn,new THREE.BoxGeometry(.38,.4,.8),M.blue,0,.02,1.2);
  put(kn,new THREE.BoxGeometry(.28,.3,.3),M.steel,0,0,.05);
  const ft=grp(kn,0,0,1.7);feet.push(ft);
  put(ft,new THREE.BoxGeometry(.52,.36,.75),M.blue,0,-.02,-.25);
  put(ft,new THREE.BoxGeometry(.4,.1,.5),M.dark,0,-.22,-.2);
  const gl=put(ft,new THREE.ConeGeometry(.16,.9,8,1,true).translate(0,-.45,0),flameMat(0x6fb6ff),0,-.25,-.1,false);glows.push(gl);
  // arm folded under the intake; reaches out in hover form
  const am=grp(body,sd*.92,-.42,-.5);arms.push(am);
  put(am,new THREE.BoxGeometry(.24,.26,.9).translate(0,0,-.45),M.white);
  put(am,new THREE.BoxGeometry(.3,.3,.3),M.steel);
  const el=grp(am,0,0,-.9);elbows.push(el);
  put(el,new THREE.BoxGeometry(.26,.28,1.0).translate(0,0,-.5),M.white);
  put(el,new THREE.BoxGeometry(.32,.32,.45),M.blue,0,.01,-.55);
  const hd=grp(el,0,0,-1.05);
  put(hd,new THREE.BoxGeometry(.28,.09,.3).translate(0,0,-.15),M.dark);
  for(let k=0;k<4;k++){const f=put(hd,new THREE.BoxGeometry(.05,.05,.28).translate(0,0,-.14),M.steel,-.105+k*.07,0,-.3);f.rotation.x=.25}
  const th=put(hd,new THREE.BoxGeometry(.05,.05,.22).translate(0,0,-.11),M.steel,sd*.15,0,-.08);th.rotation.y=-sd*.7;
 }
 // gun pod under the fuselage
 const gp=grp(body,0,-.52,-.6);
 put(gp,new THREE.BoxGeometry(.24,.26,1.9),M.dark);put(gp,new THREE.CylinderGeometry(.06,.06,.9,6).rotateX(PI/2),M.steel,0,0,-1.35);
 const muzzle=new THREE.Mesh(new THREE.SphereGeometry(.22,8,6),new THREE.MeshBasicMaterial({color:0xfff0a0,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));muzzle.position.set(0,0,-1.9);muzzle.visible=false;gp.add(muzzle);
 function pose(m){const e=smooth(m),down=PI/2*.92;body.rotation.x=.5*e;
  for(let i=0;i<2;i++){const sd=i?1:-1;
   legs[i].rotation.x=down*e;legs[i].position.x=sd*(.42+.5*e);legs[i].rotation.z=-sd*.22*e;
   knees[i].scale.setScalar(max(.001,e));knees[i].rotation.x=-.6*e;feet[i].rotation.x=-(.5+down-.6)*e;glows[i].visible=e>.6;
   wings[i].rotation.y=-sd*.15*e;
   arms[i].scale.setScalar(max(.001,e));arms[i].rotation.set(-.55*e,-sd*1.0*e,0);elbows[i].rotation.y=sd*.55*e}
  gp.position.y=-.52-.35*e;gp.rotation.x=-.5*e}
 pose(0);
 return {g,body,wings,legs,knees,feet,flames,gp,muzzle,pose}}

// ============================== rival: 〈ノクス〉 ==============================
export function makeRival(){
 const M={
  hull:new THREE.MeshPhysicalMaterial({color:0x3b2c7c,metalness:.55,roughness:.3,clearcoat:1,clearcoatRoughness:.18,iridescence:.55,iridescenceIOR:1.5}),
  gold:new THREE.MeshStandardMaterial({color:0xdcaa4c,metalness:1,roughness:.22,emissive:0x2c1a00}),
  pearl:new THREE.MeshPhysicalMaterial({color:0xd8dbe8,metalness:.35,roughness:.25,clearcoat:1,clearcoatRoughness:.1}),
  dark:new THREE.MeshStandardMaterial({color:0x1d1a26,metalness:.7,roughness:.4}),
  canopy:new THREE.MeshPhysicalMaterial({color:0xffb22a,metalness:1,roughness:.1,clearcoat:1,emissive:0x4a2a00}),
  glow:new THREE.MeshBasicMaterial({color:0x4dffd6})};
 const g=new THREE.Group(),body=grp(g);
 // manta wing: one smooth surface, crescent tips curving back, scalloped trailing edge
 const sh=new THREE.Shape();sh.moveTo(0,-3.7);
 sh.bezierCurveTo(.9,-1.7,3.0,-.5,4.95,2.75);
 sh.bezierCurveTo(4.0,1.6,3.0,1.2,2.2,1.45);
 sh.bezierCurveTo(1.9,1.7,1.7,2.1,1.55,2.65);
 sh.bezierCurveTo(1.3,2.2,.8,2.1,.45,2.35);
 sh.lineTo(0,3.7);sh.lineTo(-.45,2.35);
 sh.bezierCurveTo(-.8,2.1,-1.3,2.2,-1.55,2.65);
 sh.bezierCurveTo(-1.7,2.1,-1.9,1.7,-2.2,1.45);
 sh.bezierCurveTo(-3.0,1.2,-4.0,1.6,-4.95,2.75);
 sh.bezierCurveTo(-3.0,-.5,-.9,-1.7,0,-3.7);
 const wy=x=>.035*x*x,thick=x=>1-.72*min(1,abs(x)/5);   // tips curl up, wing thins toward the tips
 let wg=new THREE.ExtrudeGeometry(sh,{depth:.2,bevelEnabled:true,bevelThickness:.09,bevelSize:.08,bevelSegments:3,curveSegments:22});
 wg.rotateX(PI/2);wg.translate(0,.1,0);
 {const p=wg.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setY(i,p.getY(i)*thick(x)+wy(x))}}
 wg.deleteAttribute('uv');wg.deleteAttribute('normal');wg=mergeVertices(wg,1e-4);wg.computeVertexNormals();
 put(body,wg,M.hull);
 // gold rim along the whole outline, and gold veins on the upper surface
 const rim=sh.getSpacedPoints(220).map(p=>new THREE.Vector3(p.x,wy(p.x)+.02,p.y));rim.pop();
 put(body,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim,true),440,.05,6,true),M.gold);
 for(const sd of[-1,1]){
  const vein=[[.7,-1.6],[1.9,-.4],[3.2,.75],[4.5,2.3]].map(([x,z])=>new THREE.Vector3(sd*x,wy(x)+.11*thick(x)+.01,z));
  put(body,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vein),40,.028,5),M.gold);
  const vein2=[[1.0,.2],[1.9,.75],[2.4,1.1]].map(([x,z])=>new THREE.Vector3(sd*x,wy(x)+.11*thick(x)+.01,z));
  put(body,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vein2),20,.022,5),M.gold);
  // glowing vents
  for(let k=0;k<3;k++){const x=2.35+k*.22,v=put(body,new THREE.BoxGeometry(.45,.03,.06),M.glow,sd*x,wy(x)+.1*thick(x)+.02,.05+k*.2,false);v.rotation.y=sd*.55}
 }
 // body: a smooth raised spine, beak, golden canopy
 put(body,loft([[-3.95,ell(.04,.03,.03)],[-3.0,ell(.33,.22,.14)],[-1.8,ell(.6,.42,.24)],[-.4,ell(.78,.55,.3)],[1.2,ell(.8,.5,.3)],[2.6,ell(.55,.34,.22)],[3.65,ell(.08,.06,.05)]]),M.hull);
 put(body,new THREE.ConeGeometry(.1,1.0,12).rotateX(-PI/2),M.dark,0,0,-4.3);
 put(body,new THREE.SphereGeometry(.32,24,14).scale(1,.72,3.4),M.canopy,0,.36,-1.75);
 const flames=[],arms=[],elbows=[],legs=[],knees=[],tglow=[];
 const lathe=new THREE.LatheGeometry([[0,0],[.22,.12],[.34,.5],[.37,1.3],[.33,2.15],[.28,2.5]].map(([r,y])=>new THREE.Vector2(r,y)),24).rotateX(PI/2);
 for(const sd of[-1,1]){
  // pearl engine pods on the back
  put(body,lathe,M.pearl,sd*.78,.3,-.55);
  put(body,new THREE.CylinderGeometry(.3,.25,.32,20,1,true).rotateX(PI/2),M.dark,sd*.78,.3,2.1);
  put(body,new THREE.CircleGeometry(.22,20),M.glow,sd*.78,.3,2.05,false);
  for(const [r,c,o] of[[.25,0x2fffd0,.65],[.12,0xffffff,.85]]){const f=put(body,new THREE.ConeGeometry(r,2.4,12,1,true).translate(0,1.2,0).rotateX(PI/2),flameMat(c),sd*.78,.3,2.2,false);f.material.opacity=o;flames.push(f)}
  // swept dorsal horns: purple blade with a gold rim
  const hg=horn(1.8,.26,1.15,14,14);
  const h1=put(body,hg,M.hull,sd*.78,.55,.05);h1.scale.set(.28,1,1);h1.rotation.z=-sd*.22;
  const h2=put(body,hg,M.gold,sd*.78,.55,.07);h2.scale.set(.14,1.04,1.04);h2.rotation.z=-sd*.22;
  // rear claws
  const ts=put(body,horn(1.3,.08,-.5,10,8).rotateX(PI/2),M.gold,sd*.42,.05,2.4);ts.rotation.y=sd*.12;
  // hover limbs: clawed arms under the wing roots, legs with thrusters under the tail
  const am=grp(body,sd*1.15,-.18,-1.1);arms.push(am);
  put(am,new THREE.SphereGeometry(.2,14,10),M.dark);
  put(am,new THREE.CapsuleGeometry(.14,.7,4,12).rotateX(PI/2),M.pearl,0,0,-.5);
  const el=grp(am,0,0,-.98);elbows.push(el);
  put(el,new THREE.SphereGeometry(.16,12,8),M.dark);
  put(el,new THREE.CapsuleGeometry(.13,.75,4,12).rotateX(PI/2),M.pearl,0,0,-.5);
  const guard=put(el,horn(.9,.2,.5,8,12).rotateX(-PI/2),M.hull,0,.1,-.15);guard.scale.set(1.1,.45,1);
  const hd=grp(el,0,0,-1.0);put(hd,new THREE.SphereGeometry(.15,12,8).scale(1.2,.7,1),M.dark);
  for(let k=0;k<4;k++){const a=(k-1.5)*.38,c=put(hd,horn(.5,.05,-1.3,10,6).rotateX(-PI/2),M.gold,sin(a)*.14,0,-.08);c.rotation.y=-a*.9}
  const lg=grp(body,sd*.75,-.22,1.45);legs.push(lg);
  put(lg,new THREE.SphereGeometry(.24,14,10),M.dark);
  put(lg,new THREE.CapsuleGeometry(.18,.75,4,12),M.pearl,0,-.55,0);
  const kn=grp(lg,0,-1.05,0);knees.push(kn);
  put(kn,new THREE.SphereGeometry(.19,12,8),M.dark);
  put(kn,new THREE.CapsuleGeometry(.16,.8,4,12),M.pearl,0,-.55,0);
  const sg=put(kn,horn(.95,.22,-.5,8,12).rotateX(PI),M.hull,0,-.05,-.12);sg.scale.set(1,1,.5);
  const ft=grp(kn,0,-1.1,0);
  put(ft,new THREE.CylinderGeometry(.24,.28,.4,16),M.dark);
  put(ft,new THREE.CircleGeometry(.2,16).rotateX(PI/2),M.glow,0,-.21,0,false);
  const tg=put(ft,new THREE.ConeGeometry(.2,1.1,12,1,true).translate(0,-.55,0),flameMat(0x3dffd0),0,-.22,0,false);tglow.push(tg);
  for(let k=0;k<3;k++){const a=(k-1)*.6,c=put(ft,horn(.55,.06,1.2,10,6).rotateX(-PI/2),M.gold,sin(a)*.2,-.15,-.15);c.rotation.y=-a}
  put(ft,horn(.4,.05,1.2,8,6).rotateX(PI/2),M.gold,0,-.15,.2);
 }
 function pose(m){const e=smooth(m);body.rotation.x=.3*e;
  for(let i=0;i<2;i++){const sd=i?1:-1;
   arms[i].scale.setScalar(max(.001,e*1.35));arms[i].rotation.set(-.3*e,-sd*1.15*e,0);elbows[i].rotation.y=sd*.6*e;
   legs[i].scale.setScalar(max(.001,e*1.35));legs[i].rotation.set(lerp(-PI/2,.25,e),0,sd*.35*e);knees[i].rotation.x=-.45*e;tglow[i].visible=e>.6}}
 pose(0);
 return {g,body,flames,pose}}
