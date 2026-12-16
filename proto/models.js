// SKYWAKE models — the player's machine (straight lines, faceted) and the rival 〈ノクス〉 (organic curves).
// Axes: -Z is forward, +Y is up, +X is right. Each model has a jet form (m=0) and a hover form (m=1): pose(m).
import * as THREE from 'three';
import {mergeVertices,mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const {PI,sin,cos,abs,min,max,sign}=Math;
const Z=new THREE.Vector3(0,0,1),QI=new THREE.Quaternion();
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
// surface detail: procedural panel lines and rivet rows in each part's own space, faded out when they get too dense to draw
function panelize(mat,scale=3,depth=.38,rivet=.14){const S=scale.toFixed(3),D=depth.toFixed(3),R=rivet.toFixed(3);
 mat.onBeforeCompile=sh=>{
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;varying vec3 vON;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;vON=normal;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vOP;varying vec3 vON;
float pH(float n){return fract(sin(n*91.7)*4375.85);}
float pLine(float x){float w=fwidth(x);float d=abs(fract(x+.5)-.5);return (1.-smoothstep(w*.5,w*1.5,d))*smoothstep(.35,.1,w);}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
{vec3 an=abs(vON);vec2 uv=(an.x>an.y&&an.x>an.z?vOP.zy:(an.y>an.z?vOP.xz:vOP.xy))*${S};
 float row=floor(uv.y*.5);uv.x+=pH(row)*.7;
 float l=max(pLine(uv.x*.5),pLine(uv.y*.5));
 float ry=(abs(fract(uv.y*.5+.5)-.5)-.07)*7.;float rx=fract(uv.x*3.)-.5;
 float rv=(1.-smoothstep(.12,.2,length(vec2(rx,ry))))*smoothstep(.25,.06,fwidth(uv.x*3.));
 diffuseColor.rgb*=1.-l*${D}-rv*${R};}`)};
 mat.customProgramCacheKey=()=>'pz'+S+D+R;return mat}
// fresnel rim light: an inner glow at grazing angles (organic, alive)
function rimGlow(mat,color,power=3,strength=1){const c=new THREE.Color(color);
 mat.onBeforeCompile=sh=>{sh.uniforms.uRim={value:c.multiplyScalar(strength)};
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uRim;').replace('#include <emissivemap_fragment>',
   '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uRim*pow(1.-abs(dot(normal,normalize(vViewPosition))),'+power.toFixed(1)+');')};
 mat.customProgramCacheKey=()=>'rim'+power;return mat}
// printed markings on a transparent plane
function decalTex(draw,w=512,h=256){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
function decal(par,tex,w,h,x,y,z,ry=0){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex,transparent:true,metalness:.2,roughness:.45,polygonOffset:true,polygonOffsetFactor:-4,depthWrite:false}));m.position.set(x,y,z);m.rotation.y=ry;par.add(m);return m}
// bevelled plate (wings): same frame as plate()
function plateB(pts,t,b=.025){const g=new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x,z])=>new THREE.Vector2(x,z))),{depth:t,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:1});g.rotateX(PI/2);g.translate(0,t/2,0);return g}
// a strut between two points of the same parent (hydraulics); call set(a,b) every pose
function strut(par,r,mat){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,1,8).rotateX(PI/2).translate(0,0,.5),mat);m.castShadow=true;m.userData.keep=true;par.add(m);
 const d=new THREE.Vector3();return {m,set(a,b){d.subVectors(b,a);m.position.copy(a);m.scale.set(1,1,max(.001,d.length()));m.quaternion.setFromUnitVectors(Z,d.normalize())}}}
// merge the static parts that share a material and a joint into one mesh (fewer draw calls on phones)
function bake(root){root.traverse(o=>{if(o.isMesh)return;const by=new Map();
 for(const c of o.children){if(!c.isMesh||c.userData.keep||c.children.length)continue;const k=c.material.uuid;if(!by.has(k))by.set(k,[]);by.get(k).push(c)}
 for(const list of by.values()){if(list.length<2)continue;
  const geos=list.map(c=>{c.updateMatrix();const g=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();
   for(const a of Object.keys(g.attributes))if(a!=='position'&&a!=='normal')g.deleteAttribute(a);if(!g.attributes.normal)g.computeVertexNormals();g.applyMatrix4(c.matrix);return g});
  const mg=mergeGeometries(geos,false);if(!mg)continue;const m=new THREE.Mesh(mg,list[0].material);m.castShadow=list.some(c=>c.castShadow);o.add(m);for(const c of list)o.remove(c)}})}
// layered joint hub facing ±x: outer disc, dark ring, gold ring, cap and a ring of bolts
function hub(par,M,x,y,z,r,sd){const H=grp(par,x,y,z),cy=(rr,w,mat,d)=>put(H,new THREE.CylinderGeometry(rr,rr,w,24).rotateZ(PI/2),mat,sd*d,0,0);
 cy(r,.06*r+.02,M.steel,0);cy(r*.82,.06,M.dark,.03);cy(r*.66,.035,M.gold,.06);cy(r*.42,.05,M.steel,.075);cy(r*.2,.04,M.dark,.1);
 for(let k=0;k<8;k++){const a=k/8*PI*2;put(H,new THREE.CylinderGeometry(r*.07,r*.07,.05,6).rotateZ(PI/2),M.dark,sd*.05,sin(a)*r*.74,cos(a)*r*.74)}return H}
// slatted vent on a face whose normal is n ('x','y'), centred at p, size u×v, n slats
function vent(par,M,ax,sg,x,y,z,u,v,n){const H=grp(par,x,y,z);
 if(ax==='x'){put(H,new THREE.BoxGeometry(.02,v,u),M.dark);for(let k=0;k<n;k++)put(H,new THREE.BoxGeometry(.03,v/(n*2.2),u*.92),M.steel,sg*.012,-v/2+v*(k+.5)/n,0)}
 else{put(H,new THREE.BoxGeometry(u,.02,v),M.dark);for(let k=0;k<n;k++)put(H,new THREE.BoxGeometry(u*.92,.03,v/(n*2.2)),M.steel,0,sg*.012,-v/2+v*(k+.5)/n)}return H}
const flameMat=c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false});

// joints: everything a limb is made of is already part of the airframe — nothing grows, parts only hinge, slide and unfold
const qAim=(x,y,z)=>new THREE.Quaternion().setFromUnitVectors(Z,new THREE.Vector3(x,y,z).normalize());
const stage=(m,a,b)=>smooth((m-a)/(b-a));
// chamfered box section (for the faceted nacelle legs)
const ns=(w,t,b,c=.08)=>[[w,t-c],[w-c,t],[-w+c,t],[-w,t-c],[-w,b+c],[-w+c,b],[w-c,b],[w,b+c]];
const _m=new THREE.Matrix4(),_p=new THREE.Vector3(),_q=new THREE.Quaternion(),_s=new THREE.Vector3();
// pose of `obj` in `root` space
// hinge: a named pivot group at (x,y,z) plus an inner group shifted back, so parts keep the parent's coordinates
function pivot(par,name,x,y,z){const p=grp(par,x,y,z);p.name=name;return [p,grp(p,-x,-y,-z)]}
function relPose(root,obj,pos,quat){_m.copy(root.matrixWorld).invert().multiply(obj.matrixWorld);_m.decompose(pos,quat,_s)}

// ============================== player: SKYWAKE ==============================
// Fighter → hover (GERWALK-style):
//  1 the engine nacelles unlock and swing down at the hip: they ARE the legs (thigh + shin), the nozzles are the feet
//  2 the knees fold backwards (reverse joint), the nozzle petals open into toe and heel plates
//  3 the arms, stowed flat under the belly, drop out of the fuselage, swing aft-and-out to clear the legs, then forward
//  4 the hands slide out of the forearms, fingers open, and the right hand takes the gun pod from the belly
export function makeHero(){
 const F={flatShading:true},M={
  white:panelize(new THREE.MeshStandardMaterial({color:0xe3e7ee,metalness:.32,roughness:.4,...F}),3.2,.42),
  blue:panelize(new THREE.MeshStandardMaterial({color:0x2d44b4,metalness:.4,roughness:.36,...F}),3.2,.3,.1),
  orange:new THREE.MeshStandardMaterial({color:0xff6418,metalness:.25,roughness:.4,emissive:0x501500,...F}),
  dark:new THREE.MeshStandardMaterial({color:0x272b33,metalness:.7,roughness:.45,...F}),
  steel:new THREE.MeshStandardMaterial({color:0x6c7480,metalness:.8,roughness:.35,...F}),
  glass:new THREE.MeshPhysicalMaterial({color:0x37b6c0,metalness:.1,roughness:.03,transparent:true,opacity:.5,clearcoat:1,envMapIntensity:1.6,emissive:0x052a2e,...F}),
  lamp:new THREE.MeshBasicMaterial({color:0xa8fbff}),red:new THREE.MeshBasicMaterial({color:0xff3b30}),
  gold:new THREE.MeshStandardMaterial({color:0xcaa055,metalness:.85,roughness:.3,...F})};
 const TAILTEX=decalTex((x,w,h)=>{x.fillStyle='#1f2a5a';x.font='900 150px Arial';x.textBaseline='middle';x.fillText('07',20,h*.55);
   x.font='700 44px Arial';x.fillText('SW-07',230,h*.3);x.fillStyle='#ff6418';x.beginPath();x.moveTo(240,170);x.lineTo(470,110);x.lineTo(470,140);x.lineTo(300,200);x.closePath();x.fill()});
 const SIDETEX=decalTex((x,w,h)=>{x.fillStyle='#f2f4f8';x.font='900 120px Arial';x.textBaseline='middle';x.fillText('SKYWAKE',14,h*.52)},1024,256);
 const WARNTEX=decalTex((x,w,h)=>{for(let i=-2;i<12;i++){x.fillStyle=i%2?'#111':'#ffcc00';x.beginPath();x.moveTo(i*40,0);x.lineTo(i*40+40,0);x.lineTo(i*40+40-60,h);x.lineTo(i*40-60,h);x.fill()}
   x.fillStyle='#111';x.fillRect(0,h*.3,w,h*.4);x.fillStyle='#ffcc00';x.font='700 70px Arial';x.textBaseline='middle';x.fillText('DANGER',60,h*.52)},512,256);
 const g=new THREE.Group(),body=grp(g);g.name='Root';body.name='Body_Core';
 // hinge A: the nose folds under the belly (chest plate); backpack (keel + tails) flips onto the back
 const [nose,N]=pivot(body,'Nose_Base',0,-.45,-.95),[back,B]=pivot(body,'Backpack_Base',0,.45,.6);
 const tails=[],wings=[],rig=[body,nose,back];
 // ---- fixed airframe: nose, cockpit, intakes, dorsal keel with the tails, wings
 put(N,loft([[-2.32,hexs(.49,.37,.29)],[-.95,hexs(.6,.44,.36)]]),M.white);
 // the nose cone telescopes back into the nose before it folds, so the chest plate stays short
 const NT=grp(N);NT.name='Cockpit_Tip';
 put(NT,loft([[-4.25,hexs(.05,.03,.03)],[-3.4,hexs(.3,.2,.16)],[-2.3,hexs(.48,.36,.28)],[-1.9,hexs(.5,.37,.29)]]),M.white);
 put(NT,new THREE.BoxGeometry(.98,.03,.03),M.dark,0,0,-2.3);
 put(body,loft([[-.95,hexs(.6,.44,.36)],[.2,hexs(.62,.44,.38)],[.95,hexs(.58,.42,.3)]]),M.white);
 put(N,new THREE.BoxGeometry(.9,.06,.06),M.dark,0,-.36,-.98);                                              // nose hinge knuckle
 for(const f of[-1,1])hub(N,M,f*.46,-.4,-1.0,.1,f);
 const low=(w,b)=>[[w*1.03,.07],[-w*1.03,.07],[-w*.58,-b*1.04],[w*.58,-b*1.04]];
 put(NT,loft([[-3.5,low(.27,.15)],[-2.3,low(.48,.28)]]),M.blue);put(N,loft([[-2.32,low(.485,.285)],[-1.15,low(.6,.36)]]),M.blue);
 const cs=(w,h)=>[[w,0],[w*.5,h],[-w*.5,h],[-w,0],[0,-.1]];
 put(N,loft([[-2.75,cs(.06,.03)],[-2.2,cs(.26,.2)],[-1.6,cs(.32,.3)],[-1.0,cs(.3,.27)]]),M.glass,0,.34,0);
 put(body,loft([[-.95,cs(.29,.25)],[-.4,cs(.24,.2)],[.1,cs(.13,.1)]]),M.white,0,.34,0);                        // spine fairing behind the canopy
 put(N,new THREE.BoxGeometry(.5,.05,.07),M.dark,0,.62,-1.6);
 put(N,new THREE.BoxGeometry(.52,.05,.07),M.dark,0,.6,-1.02);
 for(const sd of[-1,1])put(N,new THREE.BoxGeometry(.035,.035,1.75),M.dark,sd*.29,.35,-1.88);              // canopy rails
 put(N,new THREE.BoxGeometry(.3,.3,.42),M.dark,0,.42,-1.55);                                            // seat
 put(N,new THREE.SphereGeometry(.12,10,8),M.white,0,.6,-1.72);                                          // pilot helmet
 put(N,new THREE.SphereGeometry(.105,10,8,-.9,1.8,1.0,1.0),M.gold,0,.6,-1.74);                          // visor
 put(NT,new THREE.CylinderGeometry(.012,.012,.7,5).rotateX(PI/2),M.steel,0,0,-4.55);                     // pitot
 put(NT,new THREE.SphereGeometry(.075,10,8),M.glass,0,-.13,-2.85);                                       // sensor ball
 put(body,new THREE.BoxGeometry(.03,.22,.3).translate(0,.11,0),M.dark,0,.5,.5).rotation.x=-.5;              // antenna blade
 put(B,new THREE.SphereGeometry(.045,8,6),M.red,0,.52,1.7,false);                                       // anti-collision light
 for(let k=0;k<2;k++)put(B,new THREE.BoxGeometry(.18,.03,.22),M.dark,0,.53-.03*k,1.0+k*.35);           // dorsal vents
 put(B,loft([[.6,hexs(.56,.42,.05)],[2.2,hexs(.5,.36,.05)],[3.05,hexs(.32,.28,.05)]]),M.white);       // dorsal keel
 put(body,loft([[-.3,cs(.16,.05)],[.6,cs(.28,.17)]]),M.white,0,.36,0);
 put(B,loft([[.6,cs(.28,.17)],[2.4,cs(.26,.14)],[3.0,cs(.12,.05)]]),M.white,0,.36,0);
 put(B,new THREE.BoxGeometry(.7,.07,.07),M.dark,0,.47,.62);for(const f of[-1,1])hub(B,M,f*.36,.45,.6,.09,f);   // backpack hinge
 put(B,new THREE.BoxGeometry(1.1,.05,2.2),M.dark,0,-.06,1.95);                                          // leg bay ceiling
 put(body,new THREE.BoxGeometry(.7,.05,1.9),M.dark,0,-.36,-.15);                                           // arm bay
 const flames=[],legs=[];let grip=null;const arms=[];
 for(const sd of[-1,1]){const S=g=>sd<0?mirrored(g):g;
  put(body,new THREE.BoxGeometry(.5,.62,1.95),M.blue,sd*.88,0,-.05);
  put(body,new THREE.BoxGeometry(.38,.46,.06),M.dark,sd*.88,0,-1.03);
  {const fan=grp(body,sd*.88,0,-.99);put(fan,new THREE.CylinderGeometry(.19,.19,.03,24).rotateX(PI/2),M.steel);
   for(let k=0;k<14;k++){const b=put(fan,new THREE.BoxGeometry(.035,.17,.012),M.dark,0,0,-.03,false);b.rotation.z=k/14*PI*2;b.translateY(.095);b.rotation.y=.5}
   put(fan,new THREE.ConeGeometry(.06,.1,12).rotateX(-PI/2),M.steel,0,0,-.08)}
  put(body,new THREE.BoxGeometry(.54,.06,1.7),M.white,sd*.88,.33,.1);
  decal(body,SIDETEX,.9,.22,sd*1.136,-.12,.1,sd*PI/2);decal(body,WARNTEX,.3,.15,sd*1.136,.16,-.7,sd*PI/2);
  for(let k=0;k<3;k++)put(body,new THREE.BoxGeometry(.02,.38,.06),M.dark,sd*1.14,0,-.4+k*.22);
  vent(body,M,'y',1,sd*.88,.36,.45,.34,.5,6);vent(body,M,'y',1,sd*.88,.36,-.4,.3,.22,3);
  for(let k=0;k<5;k++)put(body,new THREE.CylinderGeometry(.018,.018,.02,6),M.steel,sd*(.88+.22),.365,-.6+k*.3);
  put(body,new THREE.BoxGeometry(.03,.66,.6),M.steel,sd*.61,0,-.8);                                         // splitter plate
  for(const [w,h,x,y] of[[.5,.04,0,.29],[.5,.04,0,-.29],[.04,.62,.23,0],[.04,.62,-.23,0]])put(body,new THREE.BoxGeometry(w,h,.06),M.steel,sd*.88+x,y,-1.05);
  put(body,new THREE.BoxGeometry(.3,.4,.05),M.steel,sd*.88,0,-.86).rotation.x=.5;                         // intake ramp
  put(N,S(plate([[.3,-3.3],[.6,-1.6],[.68,-1.0],[.6,-1.0]],.02)),M.white);                           // nose strake
  put(N,new THREE.BoxGeometry(.02,.03,.35),M.lamp,sd*.64,.06,-2.1,false);                               // formation lights
  put(body,new THREE.BoxGeometry(.02,.03,.35),M.lamp,sd*1.14,.24,.3,false);
  const wp=grp(body,sd*1.15,.0,.3);wp.name='Wing_'+(sd<0?'L':'R');wings.push({wp,sd});rig.push(wp);
  const [wt,W]=pivot(wp,'Wing_Tip_'+(sd<0?'L':'R'),sd*1.3,0,0);wings[wings.length-1].wt=wt;rig.push(wt);
  put(wp,S(plateB([[0,-.9],[.5,-.1],[1.3,.411],[1.3,1.707],[.9,1.75],[0,2.0]],.06)),M.white);
  put(W,S(plateB([[1.3,.411],[2.3,1.05],[2.3,1.6],[1.3,1.707]],.06)),M.white);
  put(wp,new THREE.CylinderGeometry(.045,.045,1.25,8).rotateX(PI/2),M.steel,sd*1.3,0,1.06);                 // wing-fold hinge line
  put(wp,S(plate([[.9,1.7],[1.25,1.672],[1.25,1.452],[.9,1.48]],.1)),M.white).position.y=-.005;            // flaps
  put(W,S(plate([[1.35,1.666],[1.9,1.62],[1.9,1.4],[1.35,1.444]],.1)),M.white).position.y=-.005;
  put(wp,S(fin([[0,0],[.35,.12],[.8,.12],[.8,0]],.02)),M.white,sd*1.0,.03,.55);                           // wing fence
  const py=grp(W,sd*1.55,-.06,.85);put(py,new THREE.BoxGeometry(.06,.12,.6),M.dark,0,-.06,0);              // pylon + missile
  put(py,new THREE.CylinderGeometry(.065,.065,1.3,10).rotateX(PI/2),M.white,0,-.2,.05);
  put(py,new THREE.ConeGeometry(.065,.25,10).rotateX(-PI/2),M.orange,0,-.2,-.72);
  for(let k=0;k<4;k++){const fn=put(py,new THREE.BoxGeometry(.2,.012,.18),M.dark,0,-.2,.6);fn.rotation.z=k*PI/4+PI/4}
  put(W,new THREE.BoxGeometry(.04,.04,.5),M.white,sd*2.3,0,1.3);                                         // tip rail
  put(W,S(plate([[1.85,.76],[2.3,1.05],[2.3,1.6],[1.85,1.65]],.11)),M.orange);
  put(wp,S(plate([[.75,.25],[1.25,.57],[1.25,.754],[.75,.44]],.1)),M.blue);put(W,S(plate([[1.35,.634],[1.8,.92],[1.8,1.1],[1.35,.817]],.1)),M.blue);
  put(wp,new THREE.SphereGeometry(.07,6,4),new THREE.MeshBasicMaterial({color:sd<0?0xff3030:0x30ff70}),sd*2.3,0,1.3,false);W.children[W.children.length-1].removeFromParent();put(W,new THREE.SphereGeometry(.07,6,4),new THREE.MeshBasicMaterial({color:sd<0?0xff3030:0x30ff70}),sd*2.3,0,1.3,false);
  const tl=grp(B,sd*.42,.3,1.2);tl.rotation.z=-sd*.28;tl.name='Tail_Fin_'+(sd<0?'L':'R');tails.push({tl,sd});
  put(tl,fin([[0,0],[.85,1.55],[1.25,1.55],[1.55,0]],.07),M.white);
  put(tl,fin([[.35,.45],[.7,1.1],[.95,1.1],[.65,.45]],.09),M.blue);
  put(tl,fin([[.77,1.4],[.85,1.55],[1.25,1.55],[1.28,1.4]],.09),M.orange);
  decal(tl,TAILTEX,.62,.31,sd*.047,.3,1.02,sd*PI/2);
  put(tl,new THREE.SphereGeometry(.035,6,4),M.lamp,0,1.56,1.25,false);
  // ---- LEG = the engine nacelle behind the intake. Hip pivot at its lower front corner.
  // hinge B: the hip rides a rail that slides the whole leg out of the airframe for the humanoid stance
  const rail=grp(body,sd*.87,-.42,.92);rail.name='Hip_Rail_'+(sd<0?'L':'R');
  for(const f of[-1,1])put(body,new THREE.BoxGeometry(.05,.05,1.05),M.steel,sd*.87+f*.12,-.3,1.45);
  put(body,new THREE.BoxGeometry(.32,.03,1.05),M.dark,sd*.87,-.33,1.45);
  const hip=grp(rail);hip.rotation.order='ZYX';hip.name='Thigh_'+(sd<0?'L':'R');
  put(rail,new THREE.BoxGeometry(.36,.14,.3),M.dark,0,-.06,0);                                             // rail carriage
  put(hip,loft([[0,ns(.3,.64,-.02)],[1.1,ns(.3,.62,0)]]),M.white);                                       // thigh (front half of nacelle)
  put(hip,new THREE.BoxGeometry(.03,.3,.8),M.blue,sd*.27,.35,.55);
  put(hip,new THREE.CylinderGeometry(.16,.16,.56,16).rotateZ(PI/2),M.steel,0,.1,.08);                    // hip joint
  for(const f of[-1,1])hub(hip,M,f*.32,.1,.08,.19,f);
  vent(hip,M,'x',sd,sd*.315,.12,.55,.6,.16,4);
  for(let k=0;k<3;k++)put(hip,new THREE.CylinderGeometry(.02,.02,.02,6).rotateZ(PI/2),M.steel,sd*.27,.52,.25+k*.3);
  const knee=grp(hip,0,.31,1.1);
  put(knee,new THREE.CylinderGeometry(.21,.21,.48,16).rotateZ(PI/2),M.steel);                             // knee joint
  for(const f of[-1,1])hub(knee,M,f*.3,0,0,.27,f);
  vent(knee,M,'y',-1,0,-.36,.25,.32,.2,4);
  put(knee,loft([[-.25,ns(.27,.28,-.28)],[0,ns(.29,.32,-.32)],[1.0,ns(.28,.3,-.3)]]),M.white);                                    // shin (rear half of nacelle)
  put(knee,new THREE.BoxGeometry(.5,.1,.75),M.blue,0,-.3,.55);                                            // shin armour (faces forward in hover)
  put(knee,new THREE.BoxGeometry(.04,.22,.6),M.blue,sd*.25,.05,.5);
  put(knee,new THREE.ConeGeometry(.06,.9,4).rotateX(PI/2),M.gold,sd*.16,.3,.7);                           // heel spike
  put(hip,new THREE.BoxGeometry(.1,.4,.7),M.blue,-sd*.27,.3,.5);put(hip,new THREE.BoxGeometry(.4,.06,.5),M.steel,0,.64,.5);
  put(knee,new THREE.BoxGeometry(.08,.3,.4),M.dark,-sd*.25,.05,.75);
  const sA=strut(hip,.05,M.steel),sB=strut(hip,.03,M.gold),a1=new THREE.Vector3(sd*.3,.5,.45),a2=new THREE.Vector3(sd*.29,.08,.45);
  const ank=grp(knee,0,0,1.0);
  put(ank,new THREE.CylinderGeometry(.3,.27,.5,16,1,true).rotateX(PI/2),M.dark,0,0,.25);                // nozzle = foot
  for(let k=0;k<14;k++){const a=k/14*PI*2,pt=put(ank,new THREE.BoxGeometry(.13,.03,.5).translate(0,0,.25),M.steel,cos(a)*.32,sin(a)*.32,.02);pt.rotation.z=a+PI/2;pt.rotateX(-.12)}
  put(ank,new THREE.CylinderGeometry(.3,.3,.06,16).rotateX(PI/2),M.steel,0,0,.08);
  for(const f of[-1,1])hub(ank,M,f*.25,0,.05,.13,f);
  put(ank,new THREE.CircleGeometry(.26,24),new THREE.MeshBasicMaterial({color:0x7fd8ff}),0,0,.3,false);
  for(let k=0;k<10;k++){const bl=put(ank,new THREE.BoxGeometry(.03,.17,.01),M.steel,0,0,.31,false);bl.rotation.z=k/10*PI*2;bl.translateY(.09);bl.rotation.y=.4}
  put(ank,new THREE.CircleGeometry(.06,12),new THREE.MeshBasicMaterial({color:0xffffff}),0,0,.32,false);
  for(const [r,c,o] of[[.26,0x2fa8ff,.7],[.12,0xffffff,.9]]){const f=put(ank,new THREE.ConeGeometry(r,2.6,12,1,true).translate(0,1.3,0).rotateX(PI/2),flameMat(c),0,0,.44,false);f.material.opacity=o;flames.push(f)}
  const toe=grp(ank,0,-.33,.5),heel=grp(ank,0,.33,.5);                                                  // nozzle petals → toe / heel plates
  put(toe,new THREE.BoxGeometry(.64,.07,.66).translate(0,0,-.33),M.blue);put(toe,new THREE.BoxGeometry(.5,.08,.12),M.dark,0,-.01,-.62);put(heel,new THREE.BoxGeometry(.56,.07,.52).translate(0,0,-.26),M.blue);
  knee.name='Shin_'+(sd<0?'L':'R');ank.name='Foot_Nozzle_'+(sd<0?'L':'R');rig.push(rail,hip,knee,ank);
  legs.push({rail,hip,knee,ank,toe,heel,sd,sA,sB,a1,a2});
  // ---- ARM: stowed flat in the belly bay, pointing aft; the hand hides inside the forearm
  const sh=grp(body,sd*.3,-.42,-1.05);
  const cowl=grp(sh);cowl.name='Shoulder_Cowl_'+(sd<0?'L':'R');
  put(cowl,new THREE.BoxGeometry(.46,.5,.07),M.white,sd*.08,0,-.21);put(cowl,new THREE.BoxGeometry(.07,.5,.4),M.white,sd*.31,0,-.03);
  put(cowl,new THREE.BoxGeometry(.075,.16,.32),M.blue,sd*.32,-.12,-.02);put(cowl,new THREE.BoxGeometry(.06,.5,.08),M.orange,sd*.3,0,-.23);
  vent(cowl,M,'x',sd,sd*.35,.1,-.02,.25,.14,3);
  put(sh,new THREE.BoxGeometry(.28,.26,.3),M.steel);hub(sh,M,sd*.15,0,0,.15,sd);
  const up=grp(sh);put(up,new THREE.BoxGeometry(.24,.22,.95).translate(0,0,.5),M.white);
  const el=grp(up,0,0,.97);put(el,new THREE.CylinderGeometry(.13,.13,.3,16).rotateZ(PI/2),M.steel);for(const f of[-1,1])hub(el,M,f*.15,0,0,.14,f);
  vent(el,M,'x',sd,sd*.145,.02,.3,.3,.14,3);
  put(el,new THREE.BoxGeometry(.26,.24,1.0).translate(0,0,.52),M.white);put(el,new THREE.BoxGeometry(.3,.27,.5),M.blue,0,.01,.62);
  const hd=grp(el,0,0,.7);
  put(hd,new THREE.BoxGeometry(.2,.08,.22).translate(0,0,.11),M.dark);put(hd,new THREE.BoxGeometry(.22,.05,.16).translate(0,0,.13),M.blue,0,.06,0);
  put(el,new THREE.BoxGeometry(.05,.12,.4),M.dark,sd*.14,0,.3);
  const fingers=[];for(let k=0;k<4;k++){const fg=grp(hd,-.075+k*.05,0,.22);put(fg,new THREE.BoxGeometry(.035,.04,.1).translate(0,0,.05),M.steel);put(fg,new THREE.BoxGeometry(.04,.03,.03),M.dark,0,.02,.1);
   const f2=grp(fg,0,0,.1);put(f2,new THREE.BoxGeometry(.032,.036,.09).translate(0,0,.045),M.steel);put(f2,new THREE.BoxGeometry(.028,.02,.03),M.blue,0,.02,.075);fg.userData.f2=f2;fingers.push(fg)}
  const th=grp(hd,sd*.11,0,.06);th.rotation.y=sd*.6;put(th,new THREE.BoxGeometry(.04,.04,.14).translate(0,0,.07),M.steel);fingers.push(th);
  if(sd>0){grip=new THREE.Object3D();grip.position.set(0,-.12,.16);grip.rotation.y=PI;hd.add(grip)}
  sh.userData.cowl=cowl;rig.push(cowl);sh.name='Shoulder_Slide_'+(sd<0?'L':'R');up.name='Arm_Upper_'+(sd<0?'L':'R');el.name='Arm_Lower_'+(sd<0?'L':'R');hd.name='Hand_'+(sd<0?'L':'R');rig.push(sh,up,el,hd);
  arms.push({sh,up,el,hd,fingers,sd,qU:qAim(sd*.8,-.5,-.35),qF:qAim(sd*.22,-.12,-1),
   qUh:qAim(sd*.14,-.06,1),qFh:sd>0?qAim(sd*.04,-1,.12):qAim(sd*.1,-.4,1)});
 }
 for(const a of arms){a.qE=a.qU.clone().invert().multiply(a.qF);a.qEh=a.qUh.clone().invert().multiply(a.qFh)}
 // head: stowed lying inside the core behind the cockpit, slides out of the opening left by the folded nose
 const head=grp(body,0,0,.05);head.name='Head_PopUp';head.rotation.x=-PI/2;head.scale.setScalar(1.45);rig.push(head);
 put(head,new THREE.CylinderGeometry(.09,.11,.16,10),M.steel,0,.08,0);
 put(head,loft([[-.17,ns(.14,.36,.12,.05)],[-.02,ns(.17,.41,.12,.06)],[.16,ns(.15,.37,.14,.05)]]),M.white);
 put(head,new THREE.BoxGeometry(.25,.05,.03),new THREE.MeshBasicMaterial({color:0xff8a30}),0,.28,-.175,false);   // visor slit
 put(head,new THREE.BoxGeometry(.2,.09,.04),M.blue,0,.18,-.165);put(head,new THREE.BoxGeometry(.05,.06,.34),M.blue,0,.43,-.01);
 for(const f of[-1,1]){hub(head,M,f*.17,.25,0,.07,f);
  const an=grp(head,f*.15,.38,-.04);an.rotation.set(.75,0,-f*.3);put(an,new THREE.BoxGeometry(.025,.26,.06).translate(0,.13,0),M.white);put(an,new THREE.BoxGeometry(.026,.06,.062),M.orange,0,.25,0)}
 // waist: a pelvis block rides out with the hip rails on a pair of telescoping pistons
 const pelvis=grp(body,0,-.25,.95);pelvis.name='Pelvis';rig.push(pelvis);
 put(pelvis,new THREE.BoxGeometry(.8,.42,.5),M.white);put(pelvis,new THREE.BoxGeometry(.84,.1,.54),M.dark,0,-.12,0);
 put(pelvis,new THREE.BoxGeometry(.34,.2,.06),M.blue,0,-.05,.27);put(pelvis,new THREE.BoxGeometry(.3,.26,.06),M.blue,0,-.02,-.27);
 const wst=[-1,1].map(f=>({a:new THREE.Vector3(f*.22,-.2,.55),o:strut(body,.07,M.steel),i:strut(body,.045,M.gold)}));
 // nose-hinge hydraulics (damped-track pair, fixed end on the core, rod end on the nose)
 const nst=[-1,1].map(f=>({a:new THREE.Vector3(f*.3,-.25,-.55),b:new THREE.Vector3(f*.3,.15,-.55),o:strut(body,.045,M.steel),i:strut(body,.028,M.gold)}));
 // gun pod: belly mount in fighter form, right hand in hover form
 const gp=grp(body,0,-.55,-.45);
 put(gp,new THREE.BoxGeometry(.22,.26,1.9),M.dark);put(gp,new THREE.BoxGeometry(.08,.2,.3),M.steel,0,-.2,.1);put(gp,new THREE.CylinderGeometry(.06,.06,.9,6).rotateX(PI/2),M.steel,0,0,-1.35);put(gp,new THREE.CylinderGeometry(.09,.09,.5,10).rotateX(PI/2),M.dark,0,0,-1.05);put(gp,new THREE.BoxGeometry(.3,.3,.5),M.steel,0,.02,.55);put(gp,new THREE.BoxGeometry(.05,.08,.3),M.dark,0,.17,-.4);
 const muzzle=new THREE.Mesh(new THREE.SphereGeometry(.22,8,6),new THREE.MeshBasicMaterial({color:0xfff0a0,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));muzzle.position.set(0,0,-1.9);muzzle.visible=false;gp.add(muzzle);
 const GP0=gp.position.clone(),gpP=new THREE.Vector3(),gpQ=new THREE.Quaternion();
 function pose(m){
  // one slider drives every joint: m 0 = cruise, 1 = hover, 2 = humanoid; each joint has its own window on the slider
  const u=max(0,m-1);m=min(m,1);
  const sL=stage(m,0,.45),sK=stage(m,.2,.6),sF=stage(m,.4,.75),sA=stage(m,.25,.65),sE=stage(m,.45,.8),sH=stage(m,.65,.95),sG=stage(m,.72,1);
  const hA=stage(u,0,.45),hX=stage(u,0,.25),hY=stage(u,.15,.4),hN=stage(u,.2,.52),hC=stage(u,.05,.24),hWt=stage(u,.5,.8),hT=stage(u,.2,.45),hB=stage(u,.3,.7),hW=stage(u,.35,.65),
   hP=stage(u,.2,.8),hR=stage(u,.3,.65),hL=stage(u,.3,.8),hF=stage(u,.6,.9),hH=stage(u,.6,.95);
  body.rotation.x=lerp(.06*sL,PI/2,hP);
  nose.rotation.x=-PI*hN;back.rotation.x=-2.79*hB;
  for(const t of tails)t.tl.rotation.z=-t.sd*(.28+1.2*hT);
  for(const w of wings){w.wp.rotation.y=w.sd*1.25*hW;w.wp.position.y=.45*hW}
  head.position.set(0,-.05*hH,lerp(.05,-1.1,hH));NT.position.z=1.25*hC;
  for(const w of wings)w.wt.rotation.z=w.sd*2.75*hWt;
  pelvis.position.set(0,-.25,.95+.85*hR);
  for(const s of wst){_p.set(s.a.x,-.2,pelvis.position.z-.15);s.o.set(s.a,_s.lerpVectors(s.a,_p,.6).clone());s.i.set(_p.clone(),_s.lerpVectors(_p,s.a,.6).clone())}
  for(const s of nst){_p.copy(s.b).applyQuaternion(nose.quaternion).add(nose.position);_s.lerpVectors(s.a,_p,.6);const mid=_s.clone();s.o.set(s.a,mid);s.i.set(_p.clone(),_s.lerpVectors(_p,s.a,.55).clone())}
  for(const l of legs){l.rail.position.set(l.sd*(.87-.07*hR),-.42,.92+.95*hR);l.knee.position.z=1.1+.28*sK+.22*hL;
   l.hip.rotation.set(lerp(1.85*sL,.12,hL),0,lerp(l.sd*.1*sL,l.sd*.04,hL));l.knee.rotation.x=lerp(-.38*sK,-.14,hL);l.ank.rotation.x=lerp(.08*sF,.02,hL);
   l.toe.rotation.x=lerp(-1.35*sF,-1.57,hF);l.heel.rotation.x=lerp(1.1*sF,1.5,hF);
   _p.copy(l.a2).applyQuaternion(l.knee.quaternion).add(l.knee.position);const mid=_s.lerpVectors(l.a1,_p,.55).clone();l.sA.set(l.a1,mid);l.sB.set(_p,_s.lerpVectors(_p,l.a1,.6).clone())}
  for(const a of arms){a.sh.position.set(a.sd*lerp(lerp(.3,.6,sA),1.32,hX),lerp(lerp(-.42,-.52,sA),-.15,hY),lerp(lerp(-1.05,-.95,sA),-.72,hY));
   a.sh.userData.cowl.rotation.x=PI/2*(1-hA);
   a.up.quaternion.slerpQuaternions(QI,a.qU,sA).slerp(a.qUh,hA);a.el.quaternion.slerpQuaternions(QI,a.qE,sE).slerp(a.qEh,hA);
   a.hd.position.z=lerp(.7,1.08,sH);a.fingers.forEach((f,i)=>{f.rotation.x=i<4?lerp(lerp(1.3,.2,sH),a.sd>0?.9:.45,hA):0;if(f.userData.f2)f.userData.f2.rotation.x=lerp(lerp(1.4,.35,sH),a.sd>0?1.0:.5,hA)})}
  if(sG>0){g.updateMatrixWorld(true);relPose(body,grip,gpP,gpQ);gp.position.lerpVectors(GP0,gpP,sG);gp.quaternion.slerpQuaternions(QI,gpQ,sG)}
  else{gp.position.copy(GP0);gp.quaternion.identity()}}
 bake(g);pose(0);
 return {g,body,flames,gp,muzzle,pose,rig,modes:3,tick(t){}}}

// ============================== rival: 〈ノクス〉 ==============================
// Jet → hover: the two pearl engine pods on the back ARE the legs. They unlock at the rear, roll up and over the
// tail (the hip is the pod's exhaust end), fold at the middle into a reverse knee, and the intake nose becomes the
// foot: its three golden petals open into talons. The arms lie under the wing roots, swing out, and their claws open.
export function makeRival(){
 const M={
  hull:rimGlow(new THREE.MeshPhysicalMaterial({color:0x3b2c7c,metalness:.55,roughness:.3,clearcoat:1,clearcoatRoughness:.18,iridescence:.55,iridescenceIOR:1.5}),0x7a4dff,3,.55),
  vein:new THREE.MeshBasicMaterial({color:0x4dffd6,transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false}),
  gold:new THREE.MeshStandardMaterial({color:0xdcaa4c,metalness:1,roughness:.22,emissive:0x2c1a00}),
  pearl:rimGlow(new THREE.MeshPhysicalMaterial({color:0xd8dbe8,metalness:.35,roughness:.25,clearcoat:1,clearcoatRoughness:.1,iridescence:.3}),0x58ffe0,4,.35),
  dark:new THREE.MeshStandardMaterial({color:0x1d1a26,metalness:.7,roughness:.4}),
  canopy:new THREE.MeshPhysicalMaterial({color:0xffb22a,metalness:1,roughness:.1,clearcoat:1,emissive:0x4a2a00}),
  glow:new THREE.MeshBasicMaterial({color:0x4dffd6})};
 const g=new THREE.Group(),body=grp(g);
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
 const veins=[];
 const wy=x=>.035*x*x,thick=x=>1-.72*min(1,abs(x)/5);
 let wg=new THREE.ExtrudeGeometry(sh,{depth:.2,bevelEnabled:true,bevelThickness:.09,bevelSize:.08,bevelSegments:3,curveSegments:36});
 wg.rotateX(PI/2);wg.translate(0,.1,0);
 {const p=wg.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i);p.setY(i,p.getY(i)*thick(x)+wy(x))}}
 wg.deleteAttribute('uv');wg.deleteAttribute('normal');wg=mergeVertices(wg,1e-4);wg.computeVertexNormals();
 put(body,wg,M.hull);
 const rim=sh.getSpacedPoints(220).map(p=>new THREE.Vector3(p.x,wy(p.x)+.02,p.y));rim.pop();
 put(body,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim,true),440,.05,6,true),M.gold);
 for(const sd of[-1,1]){
  const vein=[[.7,-1.6],[1.9,-.4],[3.2,.75],[4.5,2.3]].map(([x,z])=>new THREE.Vector3(sd*x,wy(x)+.11*thick(x)+.01,z));
  put(body,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vein),40,.028,5),M.gold);
  const vein2=[[1.0,.2],[1.9,.75],[2.4,1.1]].map(([x,z])=>new THREE.Vector3(sd*x,wy(x)+.11*thick(x)+.01,z));
  put(body,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vein2),20,.022,5),M.gold);
  for(let k=0;k<3;k++){const x=2.35+k*.22,v=put(body,new THREE.BoxGeometry(.45,.03,.06),M.glow,sd*x,wy(x)+.1*thick(x)+.02,.05+k*.2,false);v.rotation.y=sd*.55}
  const gv=[[.45,-1.9],[1.4,-.9],[2.6,.25],[3.7,1.45],[4.55,2.5]].map(([x,z])=>new THREE.Vector3(sd*x,wy(x)+.11*thick(x)+.012,z+.18));
  veins.push(put(body,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gv),60,.016,5),M.vein,0,0,0,false));
  const gv2=[[.6,-.2],[1.3,.5],[1.8,1.15],[1.6,2.2]].map(([x,z])=>new THREE.Vector3(sd*x,wy(x)+.11*thick(x)+.012,z));
  veins.push(put(body,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gv2),30,.014,5),M.vein,0,0,0,false));
  const le=sd>0?sh.curves[0]:sh.curves[sh.curves.length-1];
  for(let k=0;k<9;k++){const t=sd>0?.42+k*.06:.58-k*.06,p=le.getPoint(t),tn=le.getTangent(t),n=new THREE.Vector3(tn.y,0,-tn.x).normalize();
   const th=put(body,horn(.16+k*.025,.03,.5,6,6),M.gold,p.x,wy(p.x)+.01,p.y);th.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),n.add(new THREE.Vector3(0,0,.5)).normalize())}
 }
 put(body,loft([[-3.95,ell(.04,.03,.03)],[-3.0,ell(.33,.22,.14)],[-1.8,ell(.6,.42,.24)],[-.4,ell(.7,.5,.3)],[1.2,ell(.62,.45,.3)],[2.6,ell(.45,.3,.22)],[3.65,ell(.08,.06,.05)]]),M.hull);
 put(body,new THREE.ConeGeometry(.1,1.0,12).rotateX(-PI/2),M.dark,0,0,-4.3);
 put(body,new THREE.SphereGeometry(.32,32,18).scale(1,.72,3.4),M.canopy,0,.36,-1.75);
 put(body,new THREE.CapsuleGeometry(.025,.55,4,8).rotateX(PI/2),M.glow,0,.58,-2.0,false);                     // the eye
 for(let k=0;k<7;k++){const z=-.35+k*.42,sc=1-k*.09,pl=put(body,horn(.62*sc,.24*sc,1.1,10,12),M.hull,0,.56-k*.035,z);pl.scale.set(.9,1,.55);pl.rotation.x=1.05;
  const rimp=put(body,horn(.64*sc,.245*sc,1.1,10,12),M.gold,0,.55-k*.035,z+.01);rimp.scale.set(.93,1,.4);rimp.rotation.x=1.05}
 for(const sd of[-1,1]){const ck=put(body,horn(.7,.07,.7,10,8),M.gold,sd*.42,.22,-2.6);ck.rotation.set(1.3,0,-sd*.5)}
 // pod cradles left behind on the wing when the legs leave
 for(const sd of[-1,1])put(body,new THREE.SphereGeometry(.34,18,10).scale(1,.35,3.6),M.dark,sd*.78,.12,.7);
 const flames=[],legs=[],arms=[];
 const lathe=(pts,seg=36)=>new THREE.LatheGeometry(pts.map(([r,y])=>new THREE.Vector2(r,y)),seg);
 // talons: petals around an axis pointing -z, closed into a point (jet) or splayed (hover)
 function talons(par,n,r,z,len,rad,mat){const out=[];for(let k=0;k<n;k++){const a=k/n*PI*2+PI/2,cg=grp(par,0,0,z);cg.rotation.z=a;
   const hn=grp(cg,r,0,0);put(hn,horn(len,rad,-.9,10,6).rotateX(-PI/2),mat);out.push(hn)}return out}
 for(const sd of[-1,1]){
  // swept dorsal horns, inboard on the spine
  const hg=horn(1.8,.26,1.15,14,14);
  const h1=put(body,hg,M.hull,sd*.36,.42,.1);h1.scale.set(.28,1,1);h1.rotation.z=-sd*.3;
  const h2=put(body,hg,M.gold,sd*.36,.42,.12);h2.scale.set(.14,1.04,1.04);h2.rotation.z=-sd*.3;
  const ts=put(body,horn(1.3,.08,-.5,10,8).rotateX(PI/2),M.gold,sd*.22,.05,2.5);ts.rotation.y=sd*.1;
  // ---- LEG = the pearl engine pod. Hip at its exhaust end, pod pointing forward along the back.
  const hip=grp(body,sd*.78,.36,1.95);hip.rotation.order='ZYX';
  put(hip,lathe([[0,0],[.28,0],[.33,.35],[.37,1.15],[.36,1.25],[0,1.25]]).rotateX(-PI/2),M.pearl);          // thigh: rear half of the pod
  put(hip,new THREE.CylinderGeometry(.3,.26,.3,20,1,true).rotateX(PI/2),M.dark,0,0,.12);
  put(hip,new THREE.CircleGeometry(.22,20),M.glow,0,0,.06,false);
  for(const [r,c,o] of[[.25,0x2fffd0,.65],[.12,0xffffff,.85]]){const f=put(hip,new THREE.ConeGeometry(r,2.4,12,1,true).translate(0,1.2,0).rotateX(PI/2),flameMat(c),0,0,.25,false);f.material.opacity=o;flames.push(f)}
  const kn=grp(hip,0,0,-1.25);
  put(kn,new THREE.SphereGeometry(.3,18,12),M.dark);
  put(kn,new THREE.TorusGeometry(.31,.04,8,24).rotateY(PI/2),M.glow,0,0,0,false);                           // knee glow ring
  put(kn,lathe([[0,0],[.37,0],[.36,.6],[.33,.78],[.24,1.08],[.2,1.18],[0,1.18]]).rotateX(-PI/2),M.pearl);     // shin: front half
  const sg=put(kn,horn(.95,.22,.5,8,12).rotateX(-PI/2),M.hull,0,.28,-.1);sg.scale.set(.9,.4,1);              // purple shin blade
  const ft=grp(kn,0,0,-1.18);
  put(ft,new THREE.CircleGeometry(.19,20).rotateY(PI),M.glow,0,0,.01,false);                                // intake = foot thruster
  const tf=put(ft,new THREE.ConeGeometry(.19,1.1,14,1,true).translate(0,.55,0).rotateX(-PI/2),flameMat(0x3dffd0),0,0,-.02,false);
  const tal=talons(ft,3,.2,.12,.62,.065,M.gold);
  legs.push({hip,kn,ft,tal,tf,sd});
  // ---- ARM: folded aft under the wing root; claws closed into a point inside the reach of the wing
  const shd=grp(body,sd*.55,-.3,-1.55);
  put(shd,new THREE.SphereGeometry(.2,14,10),M.dark);
  const up=grp(shd);put(up,new THREE.CapsuleGeometry(.14,.7,4,12).rotateX(PI/2),M.pearl,0,0,.48);
  const el=grp(up,0,0,.95);put(el,new THREE.SphereGeometry(.16,12,8),M.dark);
  put(el,new THREE.CapsuleGeometry(.13,.72,4,12).rotateX(PI/2),M.pearl,0,0,.5);
  const gd=put(el,horn(.9,.2,.5,8,12).rotateX(PI/2),M.hull,0,.1,.1);gd.scale.set(1.1,.45,1);
  const hd=grp(el,0,0,.98);put(hd,new THREE.SphereGeometry(.15,12,8).scale(1.2,.7,1),M.dark);
  const hg2=grp(hd);hg2.rotation.y=PI;                                   // claws point along the arm (+z)
  const cl=talons(hg2,4,.11,-.05,.5,.05,M.gold);
  arms.push({shd,up,el,cl,sd,qU:qAim(sd*.85,-.3,-.45),qF:qAim(sd*.3,-.12,-1)});
 }
 for(const a of arms)a.qE=a.qU.clone().invert().multiply(a.qF);
 function pose(m){
  const sL=stage(m,0,.55),sK=stage(m,.3,.75),sF=stage(m,.55,.9),sA=stage(m,.25,.7),sE=stage(m,.45,.85),sC=stage(m,.65,1);
  body.rotation.x=.2*sL;
  for(const l of legs){l.hip.rotation.set(4.0*sL,0,l.sd*.25*sL);l.kn.rotation.x=1.0*sK;l.ft.rotation.x=-.3*sF;
   for(const t of l.tal)t.rotation.y=lerp(.32,-1.15,sF);l.tf.visible=sF>.6}
  for(const a of arms){a.shd.position.set(a.sd*lerp(.55,1.0,sA),lerp(-.3,-.4,sA),lerp(-1.55,-1.45,sA));
   a.up.quaternion.slerpQuaternions(QI,a.qU,sA);a.el.quaternion.slerpQuaternions(QI,a.qE,sE);for(const c of a.cl)c.rotation.y=lerp(.3,-1.0,sC)}}
 bake(g);pose(0);
 return {g,body,flames,pose,tick(t){M.vein.opacity=.45+.4*(.5+.5*sin(t*2.6))}}}
