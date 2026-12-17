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
export function makeHero(){
 // SKYWAKE — fixed-wing fighter after the concept sheet: long chined nose, framed green canopy, boxy grilled intakes,
 // twin round engines, canted twin tails, cranked wings with orange tips, two tail stingers. No transformation:
 // pose(m) only opens the air brake, drops the flaps and vectors the nozzles down for hover / hard braking.
 const F={flatShading:true},M={
  white:panelize(new THREE.MeshStandardMaterial({color:0xe6e9ef,metalness:.3,roughness:.42,...F}),3.4,.45),
  blue:panelize(new THREE.MeshStandardMaterial({color:0x3346b8,metalness:.38,roughness:.36,...F}),3.4,.32,.1),
  orange:new THREE.MeshStandardMaterial({color:0xff6a1a,metalness:.25,roughness:.4,emissive:0x4a1400,...F}),
  dark:new THREE.MeshStandardMaterial({color:0x262a31,metalness:.7,roughness:.45,...F}),
  steel:new THREE.MeshStandardMaterial({color:0x737b87,metalness:.85,roughness:.32,...F}),
  gun:new THREE.MeshStandardMaterial({color:0x3b4048,metalness:.8,roughness:.38,...F}),
  glass:new THREE.MeshPhysicalMaterial({color:0x2f8f86,metalness:.1,roughness:.04,transparent:true,opacity:.62,clearcoat:1,envMapIntensity:1.8,emissive:0x04201c,...F}),
  lamp:new THREE.MeshBasicMaterial({color:0xa8fbff}),red:new THREE.MeshBasicMaterial({color:0xff3b30}),
  gold:new THREE.MeshStandardMaterial({color:0xcaa055,metalness:.85,roughness:.3,...F})};
 const TAILTEX=decalTex((x,w,h)=>{x.fillStyle='#1f2a6a';x.font='900 150px Arial';x.textBaseline='middle';x.fillText('07',20,h*.55);
   x.font='700 44px Arial';x.fillText('SW-07',230,h*.3);x.fillStyle='#ff6a1a';x.beginPath();x.moveTo(240,170);x.lineTo(470,110);x.lineTo(470,140);x.lineTo(300,200);x.closePath();x.fill()});
 const SIDETEX=decalTex((x,w,h)=>{x.fillStyle='#f2f4f8';x.font='900 120px Arial';x.textBaseline='middle';x.fillText('SKYWAKE',14,h*.52)},1024,256);
 const TIPTEX=decalTex((x,w,h)=>{x.fillStyle='#fff';for(let i=0;i<3;i++)x.fillRect(40+i*150,h*.3,90,h*.4);x.fillRect(40,h*.3,40,h*.55)},512,128);
 const g=new THREE.Group(),body=grp(g);g.name='Root';
 // chined fuselage section: flat flanks, sharp chine at y=0, narrow keel
 const ch=(w,t,b)=>[[w,0],[w*.74,t*.72],[w*.36,t],[-w*.36,t],[-w*.74,t*.72],[-w,0],[-w*.62,-b],[w*.62,-b]];
 put(body,loft([[-4.7,ch(.05,.04,.03)],[-4.25,ch(.2,.13,.11)],[-3.2,ch(.4,.28,.22)],[-2.0,ch(.55,.38,.3)],[-.7,ch(.62,.42,.35)],
  [1.0,ch(.6,.42,.36)],[2.6,ch(.5,.36,.32)],[3.45,ch(.38,.3,.26)]]),M.white);
 const low=(w,b)=>[[w*1.02,.02],[-w*1.02,.02],[-w*.64,-b*1.03],[w*.64,-b*1.03]];
 put(body,loft([[-4.0,low(.26,.15)],[-3.2,low(.41,.23)],[-2.0,low(.56,.31)],[-1.0,low(.62,.35)]]),M.blue);        // blue chin below the cockpit
 for(const sd of[-1,1])put(body,new THREE.BoxGeometry(.02,.04,2.6),M.dark,sd*.5,.0,-2.6).rotation.y=-sd*.09;     // chine line
 // canopy: framed two-piece glass
 const cs=(w,h)=>[[w,0],[w*.62,h*.82],[w*.25,h],[-w*.25,h],[-w*.62,h*.82],[-w,0]];
 put(body,loft([[-3.25,cs(.07,.03)],[-2.7,cs(.27,.2)],[-2.0,cs(.36,.3)],[-1.3,cs(.36,.3)],[-.75,cs(.26,.2)],[-.35,cs(.1,.06)]]),M.glass,0,.36,0);
 for(const [z,w,h] of[[-2.7,.28,.21],[-2.05,.37,.31],[-1.35,.37,.31],[-.78,.27,.21]])put(body,loft([[z-.03,cs(w,h)],[z+.03,cs(w,h)]]),M.dark,0,.355,0);
 for(const sd of[-1,1])put(body,new THREE.BoxGeometry(.035,.035,2.5),M.dark,sd*.3,.36,-1.8);
 put(body,new THREE.BoxGeometry(.3,.3,.45),M.dark,0,.45,-1.95);put(body,new THREE.SphereGeometry(.12,10,8),M.white,0,.64,-2.15);
 put(body,new THREE.SphereGeometry(.105,10,8,-.9,1.8,1.0,1.0),M.gold,0,.64,-2.17);
 put(body,new THREE.CylinderGeometry(.012,.012,.7,5).rotateX(PI/2),M.steel,0,0,-5.0);                            // pitot
 put(body,new THREE.SphereGeometry(.07,10,8),M.glass,0,-.18,-3.4);                                              // sensor ball
 // dorsal spine + air brake
 put(body,loft([[-.4,cs(.22,.08)],[.6,cs(.34,.2)],[2.4,cs(.3,.16)],[3.2,cs(.14,.05)]]),M.white,0,.38,0);
 const brake=grp(body,0,.58,.3);put(brake,new THREE.BoxGeometry(.56,.04,.9).translate(0,0,.45),M.blue);
 put(brake,new THREE.BoxGeometry(.42,.03,.6).translate(0,-.03,.45),M.dark);
 put(body,new THREE.BoxGeometry(.03,.22,.3).translate(0,.11,0),M.dark,0,.6,1.6).rotation.x=-.5;                 // antenna
 put(body,new THREE.SphereGeometry(.045,8,6),M.red,0,.62,2.3,false);                                            // anti-collision light
 // gun: muzzle in a port on the right of the nose
 put(body,new THREE.BoxGeometry(.06,.1,.5),M.dark,.52,.08,-2.6);put(body,new THREE.CylinderGeometry(.03,.03,.3,8).rotateX(PI/2),M.gun,.55,.08,-2.95);
 const gp=grp(body,.55,.08,-3.1);
 const muzzle=new THREE.Mesh(new THREE.SphereGeometry(.2,8,6),new THREE.MeshBasicMaterial({color:0xfff0a0,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));muzzle.visible=false;gp.add(muzzle);
 const flames=[],noz=[],flaps=[];
 for(const sd of[-1,1]){const S=g=>sd<0?mirrored(g):g;
  // ---- boxy intake with grille, blue cowl on top
  const ib=(w,t,b,c=.06)=>[[w,t-c],[w-c,t],[-w+c,t],[-w,t-c],[-w,b+c],[-w+c,b],[w-c,b],[w,b+c]];
  put(body,loft([[-1.75,ib(.28,.3,-.34)],[-1.0,ib(.3,.33,-.36)],[.4,ib(.3,.33,-.36)],[1.0,ib(.27,.3,-.33)]]),M.white,sd*.88,0,0);
  put(body,loft([[-1.78,ib(.3,.08,-.02)],[-.2,ib(.31,.1,-.02)]]),M.blue,sd*.88,.27,0);                           // blue cowl
  put(body,new THREE.BoxGeometry(.46,.5,.05),M.dark,sd*.88,-.02,-1.7);                                          // mouth
  for(let k=0;k<6;k++)put(body,new THREE.BoxGeometry(.44,.035,.06),M.steel,sd*.88,-.24+k*.09,-1.78);              // grille slats
  for(const [w,h,x,y] of[[.56,.05,0,.3],[.56,.05,0,-.35],[.05,.68,.28,-.02],[.05,.68,-.28,-.02]])put(body,new THREE.BoxGeometry(w,h,.08),M.gun,sd*.88+x,y,-1.79);
  put(body,new THREE.BoxGeometry(.03,.66,.55),M.steel,sd*.57,0,-1.5);                                            // splitter
  decal(body,SIDETEX,.85,.21,sd*1.185,-.08,-.35,sd*PI/2);
  vent(body,M,'y',1,sd*.88,.36,.15,.34,.5,6);
  for(let k=0;k<4;k++)put(body,new THREE.CylinderGeometry(.018,.018,.02,6),M.steel,sd*1.1,.37,-1.4+k*.35);
  put(body,new THREE.BoxGeometry(.02,.03,.35),M.lamp,sd*.6,.05,-3.0,false);                                      // formation lights
  // ---- engine nacelle: round, white with a blue top panel, ringed nozzle
  put(body,new THREE.CylinderGeometry(.4,.42,2.5,16).rotateX(PI/2),M.white,sd*.62,-.02,2.05);
  put(body,new THREE.CylinderGeometry(.41,.41,1.6,16,1,true,-.7,1.4).rotateX(PI/2),M.blue,sd*.62,-.01,2.0);
  for(const z of[1.0,2.0,3.0])put(body,new THREE.CylinderGeometry(.425,.425,.04,16).rotateX(PI/2),M.dark,sd*.62,-.02,z);
  const nz=grp(body,sd*.62,-.02,3.3);noz.push(nz);
  put(nz,new THREE.CylinderGeometry(.4,.36,.7,18,1,true).rotateX(PI/2),M.gun,0,0,.35);
  for(let k=0;k<4;k++)put(nz,new THREE.CylinderGeometry(.405-k*.012,.405-k*.012,.05,18).rotateX(PI/2),M.steel,0,0,.1+k*.17);
  put(nz,new THREE.CylinderGeometry(.33,.33,.04,18).rotateX(PI/2),M.dark,0,0,.62);
  put(nz,new THREE.CircleGeometry(.3,24),new THREE.MeshBasicMaterial({color:0x7fd8ff}),0,0,.6,false).rotation.y=PI;
  for(let k=0;k<12;k++){const bl=put(nz,new THREE.BoxGeometry(.04,.24,.01),M.steel,0,0,.62,false);bl.rotation.z=k/12*PI*2;bl.translateY(.14);bl.rotation.y=.4}
  put(nz,new THREE.CircleGeometry(.08,12),new THREE.MeshBasicMaterial({color:0xffffff}),0,0,.63,false).rotation.y=PI;
  for(const [r,c,o] of[[.34,0x2fa8ff,.7],[.16,0xffffff,.9]]){const f=put(nz,new THREE.ConeGeometry(r,3.2,14,1,true).translate(0,1.6,0).rotateX(PI/2),flameMat(c),0,0,.7,false);f.material.opacity=o;flames.push(f)}
  // ---- wing: swept leading edge, orange tip with white hash marks, blue band behind the leading edge
  const wp=grp(body,sd*1.0,.06,0);
  put(wp,S(plateB([[0,-.9],[2.75,1.25],[2.85,1.95],[1.3,2.2],[0,2.45]],.07)),M.white);
  put(wp,S(plate([[.1,-.55],[2.3,1.12],[2.3,1.36],[.1,-.2]],.135)),M.blue);
  put(wp,S(plate([[2.25,.86],[2.78,1.27],[2.88,1.97],[2.25,2.02]],.14)),M.orange);
  const tp=decal(wp,TIPTEX,.55,.14,sd*2.55,.075,1.55);tp.rotation.set(-PI/2,0,sd*PI/2);
  const fl=grp(wp,0,0,2.2);flaps.push(fl);put(fl,S(plate([[.3,0],[1.6,-.05],[1.6,.25],[.3,.3]],.06)),M.white);
  for(let k=0;k<6;k++)put(wp,new THREE.CylinderGeometry(.016,.016,.09,6),M.steel,sd*(.3+k*.38),0,.1+k*.32);
  put(wp,new THREE.SphereGeometry(.07,6,4),new THREE.MeshBasicMaterial({color:sd<0?0xff3030:0x30ff70}),sd*2.82,0,1.6,false);
  for(const [x,z] of[[1.2,.9],[2.0,1.4]]){const py=grp(wp,sd*x,-.06,z);put(py,new THREE.BoxGeometry(.06,.12,.6),M.dark,0,-.06,0);    // pylons + missiles
   put(py,new THREE.CylinderGeometry(.065,.065,1.3,10).rotateX(PI/2),M.white,0,-.2,.05);put(py,new THREE.ConeGeometry(.065,.25,10).rotateX(-PI/2),M.orange,0,-.2,-.72);
   for(let k=0;k<4;k++){const fn=put(py,new THREE.BoxGeometry(.2,.012,.18),M.dark,0,-.2,.6);fn.rotation.z=k*PI/4+PI/4}}
  // ---- canted twin tails
  const tl=grp(body,sd*.5,.38,1.75);tl.rotation.z=-sd*.3;
  put(tl,fin([[0,0],[1.05,1.75],[1.55,1.75],[1.75,0]],.08),M.white);
  put(tl,fin([[.45,.55],[.82,1.15],[1.15,1.15],[.85,.55]],.1),M.blue);
  put(tl,fin([[.98,1.62],[1.05,1.75],[1.55,1.75],[1.58,1.62]],.1),M.blue);
  decal(tl,TAILTEX,.66,.33,sd*.052,.32,1.15,sd*PI/2);
  put(tl,new THREE.SphereGeometry(.035,6,4),M.lamp,0,1.76,1.5,false);
  // ---- tail stingers
  put(body,new THREE.CylinderGeometry(.07,.1,2.4,8).rotateX(PI/2),M.white,sd*1.25,.04,3.3);
  put(body,new THREE.ConeGeometry(.07,.5,8).rotateX(PI/2),M.orange,sd*1.25,.04,4.75);
  put(body,S(plate([[1.0,1.9],[1.25,2.1],[1.25,3.2],[1.0,2.6]],.06)),M.white,0,.04,0);                       // stinger fairing
  // ventral fin
  const vf=grp(body,sd*.95,-.3,2.6);vf.rotation.z=sd*.5;put(vf,fin([[0,0],[.5,-.45],[.85,-.45],[.9,0]],.05),M.white);
 }
 bake(g);
 const nozQ0=noz.map(n=>n.rotation.x);
 function pose(m){const s=smooth(min(1,max(0,m)));
  brake.rotation.x=-.9*smooth(m/.5);                                   // dorsal air brake
  for(const f of flaps)f.rotation.x=.55*s;                             // flaps down
  for(const n of noz)n.rotation.x=1.15*s;                              // nozzles vector down for hover
  body.rotation.x=.05*s}
 pose(0);
 return {g,body,flames,gp,muzzle,pose,rig:[],tick(t){}}}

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
