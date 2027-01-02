// O corredor: passada de captura de movimento real (CMU), pé que acompanha o chão, roupa solta sobre o corpo, cabelo, relógio e tênis.
import {T,NOISE,std,mesh,clamp,scene} from './motor.js';
import {CORPO,ik,FM,sub,ZAX,BI,KIND,b64} from './base.js';
import PAS from './passada.js';
import CAL from './calibra.js';
import MC from './pele-m-clara.jpg';import ME from './pele-m-escura.jpg';import FC from './pele-f-clara.jpg';import FE from './pele-f-escura.jpg';
const PELES={m:[MC,ME],f:[FC,FE]},TOM={m0:'#d9b59b',m1:'#5d3a27',f0:'#dfb797',f1:'#6d402b'};
export const TONS=['#eec3a2','#cf9468','#94603f','#553322'],ESC=[0,0,1,1];

/* ---------- passada ---------- */
const H=PAS.H,NC=87,NL=1+2*H,G=Object.fromEntries(Object.entries(PAS.g).map(([k,g])=>{const q=new Int16Array(b64(g.c).buffer),c=new Float32Array(q.length);for(let i=0;i<q.length;i++)c[i]=q[i]/32767*PAS.esc;return[k,{...g,c,passo:g.v*g.T}]}));
// nós de velocidade, em comprimentos de perna por segundo, e cadência (ciclos por segundo) de quem corre de verdade em cada ritmo
const NOS=[[0,'anda'],[1.5,'anda'],[3.0,'trota'],[3.95,'corre'],[4.9,'rapido'],[9,'rapido']],CAD=[[0,.55],[.8,.78],[1.5,.92],[2.1,1.10],[2.45,1.27],[3.2,1.33],[4,1.38],[5,1.48],[6.5,1.60],[9,1.70]];
const curva=(t,x)=>{let i=1;while(i<t.length-1&&t[i][0]<x)i++;const[a,b]=[t[i-1],t[i]];return a[1]+(b[1]-a[1])*clamp((x-a[0])/(b[0]-a[0]))};
/* mistura os ciclos médios; amp abre ou fecha a passada em torno da pose média */
const _w=new Float32Array(NL),MED=u=>curva([[0,1.10],[1.5,G.anda.c[1]],[3,G.trota.c[1]],[3.95,G.corre.c[1]],[4.9,G.rapido.c[1]]],u);
function amostra(out,u,f,amp,ampB){
  let i=1;while(i<NOS.length-1&&NOS[i][0]<u)i++;let k=clamp((u-NOS[i-1][0])/(NOS[i][0]-NOS[i-1][0]));if(NOS[i-1][1]==='anda'&&NOS[i][1]==='trota')k=clamp((u-2.0)/.55);k=k*k*(3-2*k);   // entre andar e correr a troca é curta, como na vida real
  const A=G[NOS[i-1][1]].c,B=G[NOS[i][1]].c;_w[0]=1;for(let h=1;h<=H;h++){_w[2*h-1]=Math.cos(6.283185*h*f);_w[2*h]=Math.sin(6.283185*h*f)}
  for(let c=0;c<NC;c++){let m=A[c]*(1-k)+B[c]*k,s=0;for(let l=1;l<NL;l++)s+=_w[l]*(A[l*NC+c]*(1-k)+B[l*NC+c]*k);const perna=(c>=54&&c<63)||(c>=78),braco=(c>=39&&c<54)||(c>=63&&c<78);out[c]=m+s*(braco?ampB:perna||c<3?amp:1)}
  return out}
/* canais: 0 quadril; 3 rotações (6 ossos x 2 eixos); 39 lado esquerdo: cla ua fa mão coxa canela pé e lado da palma; 63 lado direito */
const O={cla:0,ua:3,fa:6,hand:9,th:12,sh:15,foot:18,k:21};

/* ---------- materiais ---------- */
const RELEVO=`vec3 amassa(vec3 n,float h){vec3 p=-vViewPosition,sx=dFdx(p),sy=dFdy(p),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}`;
const tx={};const pele=(k,e)=>tx[k+e]??=(()=>{const t=new T.TextureLoader().load(PELES[k][e]);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t})();
function matPele(k){const m=std('#fff',.5,0,{envMapIntensity:.8,map:pele(k,0)}),U=m.userData.u={sc:{value:new T.Color()},hc:{value:new T.Color('#1d120c')},tm:{value:new T.Color()},kc:{value:new T.Color('#11161c')},pov:{value:9}};
  m.onBeforeCompile=h=>{Object.assign(h.uniforms,U);h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 fld;attribute vec2 ex;attribute float cav;varying vec4 vf;varying vec2 ve;varying vec3 rp;varying float vc;').replace('#include <begin_vertex>','#include <begin_vertex>\nvf=fld;ve=ex;rp=position;vc=cav;{float d_=max(step(.12,fld.x),0.);transformed-=objectNormal*.004*d_;}');
   h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vf;varying vec2 ve;varying vec3 rp;varying float vc;uniform vec3 kc,sc,hc,tm;uniform float pov;float fr=.5;\n'+NOISE+RELEVO+'\nfloat st(float v){float w=fwidth(v)+1e-4;return smoothstep(-w,w,v);}')
   .replace('#include <color_fragment>',`if(rp.y>pov&&abs(rp.z)<.14)discard;
    float K=st(vf.x),Hh=st(vf.z+(fbm(rp.xz*90.+rp.y*60.)-.45)*.12);vec3 c=diffuseColor.rgb*sc/tm;float po=vn(rp.yz*140.)*.6+vn(rp.xy*310.)*.4;
    c*=(1.-.50*clamp(vc,0.,1.)+.08*clamp(-vc,0.,1.))*(.93+.14*po);c=mix(c,c*vec3(1.08,.88,.84),smoothstep(.45,.8,vn(rp.yz*9.+3.))*.35);fr=mix(.58,.36,smoothstep(.4,.9,vn(rp.yz*14.)));   // suor: partes mais lisas
    c=mix(c,hc*(.45+.55*vn(vec2(rp.z*420.,rp.x*60.+rp.y*50.))),Hh*.9);fr=mix(fr,.65,Hh);c=mix(c,kc,K);fr=mix(fr,.8,K);
    if(ve.x>.5){c=mix(vec3(.8),vec3(.05,.03,.02),st(ve.y));fr=.12;}diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>','float roughnessFactor=fr;')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=amassa(normal,(vn(rp.yz*160.)+vn(rp.xy*160.))*.00022);')
   .replace('#include <emissivemap_fragment>',`{float b_=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.5);totalEmissiveRadiance+=sc*vec3(.10,.035,.02)*(.35+b_)*(1.-K)*(1.-Hh);}`)};m.customProgramCacheKey=()=>'pele2';return m}
/* tecido: afasta do corpo, abre na barra, balança com a passada e amassa */
function matRoupa(tipo,U,map){const m=std('#fff',.72,0,{side:T.DoubleSide,envMapIntensity:.7});m.onBeforeCompile=h=>{Object.assign(h.uniforms,U,{arte:{value:map}});
  h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 fld;varying vec4 vf;varying vec3 rp;varying vec3 rn;uniform float rel,ritmo,fas,cint,barra;uniform vec2 inerc;')
   .replace('#include <begin_vertex>',tipo==='camisa'?`#include <begin_vertex>
    vf=fld;rp=position;rn=normal;{float q=smoothstep(cint+.30,cint-.08,position.y),costa=smoothstep(.0,.9,normal.x);float o=.007+.020*q+.008*costa*q;
     o+=q*ritmo*(.007*sin(rel*17.+position.z*26.+position.y*13.)+.006*sin(rel*23.-position.z*17.));transformed+=objectNormal*o;transformed.x+=q*(.010*ritmo*costa+inerc.x);transformed.y+=q*inerc.y;transformed.z+=q*.007*ritmo*sin(fas);}`
   :`#include <begin_vertex>
    vf=fld;rp=position;rn=normal;{float q=smoothstep(cint-.16,barra,position.y),l=sign(position.z);float o=.009+.026*q;o+=q*ritmo*(.008*sin(rel*19.+position.x*30.+l*1.6)+.006*sin(rel*27.+position.z*40.));
     float dentro=smoothstep(.03,.0,abs(position.z));transformed+=objectNormal*o*(1.-.75*dentro);transformed.x+=q*.014*ritmo*sin(fas+l*1.5708);transformed.y+=q*inerc.y*.8;}`);
  h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vf;varying vec3 rp;varying vec3 rn;uniform float cint,barra,lar,fas;uniform vec3 c1,c2,c3;uniform sampler2D arte;float fr=.75;\n'+NOISE+RELEVO+'\nfloat st(float v){float w=fwidth(v)+1e-4;return smoothstep(-w,w,v);}')
   .replace('#include <color_fragment>',tipo==='camisa'?`
    if(vf.x<.10||rp.y<cint-.085)discard;
    float lado=smoothstep(lar-.045,lar-.035,abs(rp.z)+max(0.,rp.y-cint-.22)*-.25);vec3 c=mix(c1,c2,st(abs(rp.z)-(lar-.040)-max(0.,rp.y-cint-.20)*.25));
    c=mix(c,c3,st(.0022-abs(abs(rp.z)-(lar-.043)-max(0.,rp.y-cint-.20)*.25)));
    float cos_=step(0.,rn.x);vec2 a=vec2(mix(rp.z,-rp.z,cos_)/.44+.5,(rp.y-cint+.085)/.50);if(a.x>0.&&a.x<1.&&a.y>0.&&a.y<1.){vec4 t=texture2D(arte,vec2(a.x*.5+.5*(1.-cos_),a.y));c=mix(c,t.rgb,t.a);}
    c=mix(c,c3*.9,st(.010-(vf.x-.10)*.05)*.0);float vies=st(.20-vf.x);c=mix(c,c2,vies*step(cint+.1,rp.y));
    vec2 w=rp.yz*900.;float tr=mix(1.,.86+.14*sin(w.x)*sin(w.y),smoothstep(2.6,.8,length(vViewPosition)));c*=tr*(.94+.10*fbm(rp.zy*18.));if(!gl_FrontFacing)c*=.45;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.84)*.90;{float h_=(rp.y-cint)/.45,su=smoothstep(.52,.78,fbm(rp.zy*vec2(9.,6.)+7.)*.55+.55*exp(-pow(rp.z/.07,2.))*smoothstep(-.1,.5,h_)*smoothstep(1.1,.7,h_));c*=1.-.15*su;fr=mix(.78,.52,su);}diffuseColor.rgb=c;`
   :`if(rp.y>cint+.012||rp.y<barra+.05*smoothstep(.72,.99,abs(rn.z))||abs(rp.z)>.30)discard;
    vec3 c=c2;c=mix(c,c1,st(abs(rn.z)-.80)*step(rp.y,cint-.05));c=mix(c,c3,st(.0030-abs(rp.y-barra-.012-.05*smoothstep(.72,.99,abs(rn.z)))));c*=(.92+.14*fbm(rp.zy*16.));if(!gl_FrontFacing)c*=.4;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.84)*.90+.010;diffuseColor.rgb=c;fr=.70;`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=fr;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {float q=smoothstep(cint+.34,cint-.05,rp.y);vec2 d=vec2(rp.y*(${tipo==='camisa'?'7.':'10.'})+abs(rp.z)*6.,rp.z*16.+rp.x*13.);float fo=fbm(d+fas*.05)*.7+vn(d*2.3+vec2(0.,fas*.12))*.3;fo+=.5*(1.-abs(2.*vn(vec2(rp.y*13.-abs(rp.z)*22.+fas*.16,rp.x*9.+rp.z*4.))-1.))*(.35+.65*q);normal=amassa(normal,fo*(${tipo==='camisa'?'.006+.016*q':'.016'}));}`)};
  m.customProgramCacheKey=()=>'roupa-'+tipo;return m}
/* recorta do corpo só os triângulos cobertos pela peça */
function casca(g,usa){const ix=g.index.array,o=[];for(let i=0;i<ix.length;i+=3)if(usa(ix[i])||usa(ix[i+1])||usa(ix[i+2]))o.push(ix[i],ix[i+1],ix[i+2]);const n=new T.BufferGeometry();for(const a of['position','normal','skinIndex','skinWeight','fld'])n.setAttribute(a,g.attributes[a]);n.setIndex(o);return n}
function matTenis(U,dy){const m=std('#fff',.55);m.onBeforeCompile=h=>{h.uniforms.cT=U.cT;h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 tp;varying vec3 tn;').replace('#include <begin_vertex>',`#include <begin_vertex>\ntp=position+vec3(0.,${dy.toFixed(4)},0.);tn=normal;`);
  h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 tp;varying vec3 tn;uniform vec3 cT;\n'+NOISE).replace('#include <color_fragment>',`
   float x=tp.x,y=tp.y,sub_=-.858+.012*smoothstep(-.02,.05,x);vec3 up=cT*(.86+.2*sin(x*700.)*sin(y*700.+tp.z*700.));float la=abs(x*.55+(y+.84)*1.2+.055-.9*x*x);up=mix(up,vec3(.95),(1.-smoothstep(.0095,.0115,la))*step(.5,abs(tn.z)));up=mix(up,vec3(.95),smoothstep(.030,.033,x));
   up=mix(up,vec3(.07),smoothstep(.55,.75,tn.y)*step(-.16,x)*step(x,-.04)*step(.5,fract(x*62.)));
   vec3 c=mix(vec3(.88,.89,.90),up,smoothstep(sub_-.001,sub_+.001,y));c=mix(vec3(.05),c,smoothstep(-.9045,-.9025,y));c=mix(c,vec3(.90,.91,.92)*(.9+.1*sin(y*900.)),smoothstep(-.795,-.790,y));diffuseColor.rgb=c;`)};m.customProgramCacheKey=()=>'tenis2'+dy;return m}

function arteCamisa(){const c=document.createElement('canvas');c.width=1024;c.height=512;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
  t.pinta=({nome,num,uf,fg})=>{const x=c.getContext('2d');x.clearRect(0,0,1024,512);x.textAlign='center';x.textBaseline='middle';const F=(p,w=700)=>x.font=`${w} ${p}px "Barlow Condensed","Arial Narrow",sans-serif`,cabe=(s,p,l,y)=>{F(p);while(x.measureText(s).width>l&&p>16){p-=2;F(p)}x.fillText(s,0,y)};
   x.save();x.translate(256,0);x.fillStyle=fg;cabe(nome,92,330,132);F(210);x.fillText(num,0,272);cabe('CORRIDA VIRTUAL',46,290,408);x.restore();
   x.save();x.translate(768,0);x.fillStyle='#fdfdfb';x.beginPath();x.roundRect(-104,186,208,152,8);x.fill();x.fillStyle='#009e69';x.fillRect(-104,194,208,30);x.fillStyle='#fff';F(24);x.fillText('PARQUE OLÍMPICO',0,210);x.fillStyle='#0a0f0d';F(88);x.fillText(num,0,274);F(22,600);x.fillText(uf,0,322);x.restore();t.needsUpdate=true};return t}

/* ---------- corpo ---------- */
function monta(k,g,U,arte){
  const kd=KIND[k],j=kd.j,bones=CORPO.bones.map(()=>{const b=new T.Bone();b.matrixAutoUpdate=false;return b}),sk=new T.Skeleton(bones,bones.map(()=>new T.Matrix4())),I4=new T.Matrix4(),pelM=matPele(k);
  const pelo=(ge,m)=>{const q=new T.SkinnedMesh(ge,m);q.bindMode=T.DetachedBindMode;q.bind(sk,I4);q.frustumCulled=false;q.castShadow=q.receiveShadow=true;g.add(q);return q};
  const cint=k==='m'?.288:.168,barra=k==='m'?-.16:-.215,lar=k==='m'?.185:.155,u2={...U,cint:{value:cint},barra:{value:barra},lar:{value:lar}},f=kd.g.attributes.fld,p=kd.g.attributes.position;
  pelo(kd.g,pelM);
  pelo(casca(kd.g,i=>f.getX(i)>0&&p.getY(i)>cint-.12&&Math.abs(p.getZ(i))<.30),matRoupa('camisa',u2,arte));
  pelo(casca(kd.g,i=>p.getY(i)>barra-.04&&p.getY(i)<cint+.04&&Math.abs(p.getZ(i))<.30),matRoupa('calcao',u2,arte));
  const inv={};for(const s of'LR'){const h=sub(j['elb'+s],j['sho'+s]).cross(sub(j['wri'+s],j['elb'+s])),q=sub(j['k5'+s],j['k2'+s]),fa=sub(j['wri'+s],j['elb'+s]),put=(n,o,y,r)=>inv[n+s]=FM(j[o+s],y,r,new T.Matrix4()).invert();
    put('ua','sho',sub(j['elb'+s],j['sho'+s]),h);put('fa','elb',fa,h);put('fb','wri',fa,q);put('hand','grip',sub(j['grip'+s],j['wri'+s]),q);put('th','hip',sub(j['kne'+s],j['hip'+s]),ZAX);put('sh','kne',sub(j['ank'+s],j['kne'+s]),ZAX);put('foot','ank',sub(j['toe'+s],j['ank'+s]),ZAX)}
  // cabeça: óculos, cabelo e boné
  const hg=new T.Group();hg.matrixAutoUpdate=false;g.add(hg);const e=j.eyeL.clone().add(j.eyeR).multiplyScalar(.5),cM=std('#fff',.75,0,{side:T.DoubleSide}),cE=std('#14181c',.35,.3);cM.color=U.c1.value;
  mesh(kd.lente,new T.MeshPhysicalMaterial({color:'#0b0d12',roughness:.06,metalness:.6,clearcoat:1,side:T.DoubleSide}),hg);
  for(const q of[-1,1]){const a=new T.Vector3(e.x+.052,e.y+.004,q*j.headw.z*.93),b=new T.Vector3(j.head.x+.022,e.y+.002,q*(j.headw.z+.002)),h=mesh(new T.CylinderGeometry(.0028,.0028,a.distanceTo(b),6),cE,hg);h.position.copy(a).add(b).multiplyScalar(.5);h.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())}
  const bo=new T.Group();hg.add(bo);{const l=CORPO[k].bone;mesh(kd.bone,cM,bo);const pa=[],id=[];for(const[u,y]of[[0,0],[.45,.002],[1,-.014]])for(let a=-6;a<=6;a++){const q=l[(a+32)%32],w=Math.cos(a/6*1.45);pa.push(q[0]-u*.078*w,q[1]+.002+y-u*.014*(1-w),q[2]*(1+u*.02))}for(let b=0;b<2;b++)for(let a=0;a<12;a++){const c=b*13+a;id.push(c,c+1,c+13,c+1,c+14,c+13)}const ge=new T.BufferGeometry();ge.setAttribute('position',new T.Float32BufferAttribute(pa,3));ge.setIndex(id);ge.computeVertexNormals();mesh(ge,cM,bo)}
  const nc=k==='m'?'short02':'ponytail01',corte=Math.min(...CORPO[k].bone.map(q=>q[1])),UC={hc:pelM.userData.u.hc,pend:U.pend,corte:{value:corte+.012},topo:{value:k==='m'?0:1}},mc=std('#fff',.6,0,{side:T.DoubleSide,alphaTest:.42,envMapIntensity:.6});
  new T.TextureLoader().load(`../raiavirtual/cabelo-${nc}.webp`,t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;mc.map=t;mc.needsUpdate=true;cab.visible=true});
  mc.onBeforeCompile=h=>{Object.assign(h.uniforms,UC);h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 pend;uniform float topo;varying vec3 rp;').replace('#include <begin_vertex>',`#include <begin_vertex>\nrp=position;if(topo>.5){float q=smoothstep(.045,.13,position.x)*smoothstep(.83,.55,position.y)+smoothstep(.06,.12,position.x)*.25;transformed+=pend*q;}`);
   h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 rp;uniform vec3 hc;uniform float corte;').replace('#include <color_fragment>','if(rp.y>corte&&rp.x<.075)discard;{float l=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=hc*(.35+l*2.6);}')};
  const cab=mesh(kd.cabelo[nc],mc,hg);cab.visible=false;
  // tênis e relógio
  const tM=matTenis(U,-.914-CORPO[k].tenis.L.lo[1]);for(const l of'LR'){const q=mesh(kd.tenis[l],tM,g);q.matrixAutoUpdate=false;q.matrix=bones[BI['foot'+l]].matrixWorld}
  {const q=new T.Group();q.matrixAutoUpdate=false;q.matrix=bones[BI.fbL].matrixWorld;g.add(q);const w=new T.Group(),d=sub(j.wriL,j.elbL).normalize(),s=sub(j.k5L,j.k2L).normalize();w.position.copy(j.wriL).addScaledVector(d,-.028);const n=new T.Vector3().crossVectors(s,d).normalize();if(n.y<0)n.negate();w.matrix.makeBasis(new T.Vector3().crossVectors(d,n),d,n);w.quaternion.setFromRotationMatrix(w.matrix);q.add(w);
   const a=mesh(new T.TorusGeometry(.0275,.006,8,28).rotateX(Math.PI/2),std('#14181b',.6),w);a.scale.set(1.12,1.6,.92);const cx=mesh(new T.CylinderGeometry(.019,.019,.010,24).rotateX(Math.PI/2),std('#23292e',.3,.6),w,0,0,.029);mesh(new T.CircleGeometry(.0155,24),std('#06251a',.15,0,{emissive:'#39d99a',emissiveIntensity:.5}),w,0,0,.0345)}
  return{k,kd,g,bones,inv,hg,bo,corte:UC.corte,corte0:corte+.012,pelM,u:u2,L:kd.th+kd.sh}}

export function criaCorredor(){
  const grupo=new T.Group(),U={rel:{value:0},ritmo:{value:0},fas:{value:0},inerc:{value:new T.Vector2()},pend:{value:new T.Vector3()},c1:{value:new T.Color('#009e69')},c2:{value:new T.Color('#10201b')},c3:{value:new T.Color('#f2c230')},cT:{value:new T.Color('#ff5a2e')}},arte=arteCamisa();scene.add(grupo);
  const C={};for(const k of['m','f']){const g=new T.Group();grupo.add(g);C[k]=monta(k,g,U,arte);g.visible=k==='m'}let gen='m';
  const s=new Float32Array(NC),s0=new Float32Array(NC),A=new T.Vector3(),B=new T.Vector3(),Ex=new T.Vector3(),Ey=new T.Vector3(),Ez=new T.Vector3(),fm=new T.Matrix4(),kn=new T.Vector3(),ank=new T.Vector3(),el=new T.Vector3(),wr=new T.Vector3(),hp=new T.Vector3(),sh=new T.Vector3(),d1=new T.Vector3(),d2=new T.Vector3(),kv=new T.Vector3(),dica=new T.Vector3();
  const PAR={};   // parado: pose de descanso, com os pés no ângulo de cada corpo
  const ler=(i,o)=>o.set(s[i],s[i+1],s[i+2]).normalize();
  const PTS=[[.035,0],[-.10,0],[-.19,.012]];   // calcanhar, apoio e ponta, no tênis em repouso
  const TAB={m:null,f:null};let girF={m:0,f:0};
  /* monta a pose. dy: ajuste de altura; firma: impede o pé de entrar no chão. Devolve a altura da sola mais baixa */
  function pose(c,u,f,amp,o={}){
    const kd=c.kd,j=kd.j,BM=c.bones,L=c.L,mv=clamp(u/.55);amostra(s,u,f,amp,o.ampB??1);
    const set=(n,p,y,r)=>BM[BI[n]].matrixWorld.multiplyMatrices(FM(p,y,r,fm),c.inv[n]);
    // entre parado e andando, mistura com a pose de descanso
    const P=PAR[c.k];if(mv<1)for(let i=0;i<NC;i++)s[i]=P[i]*(1-mv)+s[i]*mv;
    const hy=(s[1]-(s[1]-MED(u))*.18+(o.dy??0))*L,inc=o.inc??0;let prev=null;
    const seg=(n,r,pv,i,kk,extra=0,gy=0)=>{const q=3+i*6,P0=3+i*6;Ex.set(s[q]*kk+(1-kk),s[q+1]*kk,s[q+2]*kk).normalize();Ey.set(s[q+3]*kk,s[q+4]*kk+(1-kk),s[q+5]*kk);Ez.crossVectors(Ex,Ey).normalize();Ey.crossVectors(Ez,Ex);const m=BM[BI[n]].matrixWorld;m.makeBasis(Ex,Ey,Ez);if(extra)m.premultiply(fm.makeRotationZ(extra));if(gy)m.premultiply(fm.makeRotationY(gy));
      if(prev)A.copy(pv).applyMatrix4(prev);else A.set(s[0]*L*.8,hy,s[2]*L);B.copy(pv).applyMatrix4(m);m.setPosition(A.x-B.x,A.y-B.y,A.z-B.z);prev=m;return m};
    const res=o.resp??0;
    const pe=seg('pel',0,kd.mid,0,1,inc*.3);seg('sp1',0,j.s1,1,.9,inc*.6);seg('sp2',0,j.s2,2,.9,inc*.9);const che=seg('che',0,j.s3,3,.95,inc+res*.3);seg('neck',0,j.neck,4,.45,inc*.5+.06*mv,(o.olha??0)*.4);c.hg.matrix.copy(seg('head',0,j.head,5,.35,inc*.25+.03*mv+(o.queixo??0),o.olha??0));
    let baixo=9;
    for(const[q,b]of[['L',39],['R',63]]){
      // perna
      hp.copy(j['hip'+q]).applyMatrix4(pe);ler(b+O.th,d1);kn.copy(hp).addScaledVector(d1,kd.th);ler(b+O.sh,d2);ank.copy(kn).addScaledVector(d2,kd.sh);ler(b+O.foot,kv);const gi=girF[c.k]*1;kv.applyAxisAngle(ZAX,gi);
      const pisa=()=>{const M=set('foot'+q,ank,kv,ZAX);let m=9;const t=kd.solo;for(const[x,y]of PTS){A.set(x,t+y,j['ank'+q].z).applyMatrix4(M);if(A.y<m)m=A.y}return m};let m=pisa();
      if(o.firma&&m<0){ank.y-=m;dica.copy(kn).sub(hp).addScaledVector(d2,-.2);W.subVectors(ank,hp);const mx=L*.998;if(W.length()>mx)ank.copy(hp).addScaledVector(W.normalize(),mx);ik(hp,ank,kd.th,kd.sh,dica,kn);m=pisa()}
      if(m<baixo)baixo=m;c['ank'+q]??=new T.Vector3();c['ank'+q].copy(ank);c['m'+q]=m;if(!o.firma){A.set(-.13,kd.solo,j['ank'+q].z).applyMatrix4(BM[BI['foot'+q]].matrixWorld);c['bx'+q]=A.x}
      set('th'+q,hp,sub(kn,hp),ZAX);set('sh'+q,kn,sub(ank,kn),ZAX);
      // braço
      const cla=BM[BI['cla'+q]].matrixWorld.copy(che);sh.copy(j['sho'+q]).applyMatrix4(cla);ler(b+O.cla,d1);const du=(d1.y-.0)*.02;cla.elements[13]+=du;sh.y+=du;
      ler(b+O.ua,d1);d1.z+=(q==='L'?1:-1)*(c.k==='m'?.10:.06);d1.normalize();el.copy(sh).addScaledVector(d1,kd.ua);ler(b+O.fa,d2);wr.copy(el).addScaledVector(d2,kd.fa);const h=d1.clone().cross(d2);if(h.lengthSq()<.004)h.set(0,0,q==='L'?-1:1).cross(d1).cross(d1).negate();
      set('ua'+q,sh,d1,h);set('fa'+q,el,d2,h);ler(b+O.k,kv);set('fb'+q,wr,d2,kv);ler(b+O.hand,d1).lerp(d2,.55).normalize();A.copy(wr).addScaledVector(d1,kd.hd);set('hand'+q,A,d1,kv)}
    return baixo}
  const W=new T.Vector3();
  /* calibração: para cada velocidade, acha a abertura de passada em que o pé de apoio anda junto com o chão, e a altura do quadril */
  for(const k of['m','f']){const c=C[k],kd=c.kd,j=kd.j;kd.solo=Math.min(...CORPO[k].tenis.L.lo.slice(1,2));
    const P=PAR[k]=new Float32Array(NC),poe=(i,...v)=>P.set(v,i);poe(0,0,1.10,0);for(let i=0;i<6;i++)poe(3+i*6,1,0,0,0,1,0);const fo=sub(j.toeL,j.ankL).normalize();for(const[b,z]of[[39,1],[63,-1]]){poe(b+O.cla,0,.05,z);poe(b+O.ua,.06,-.99,.13*z);poe(b+O.fa,-.16,-.98,.02*z);poe(b+O.hand,-.1,-.99,-.02*z);poe(b+O.k,.95,0,-.2*z);poe(b+O.th,-.01,-1,.03*z);poe(b+O.sh,.03,-1,.01*z);poe(b+O.foot,fo.x,fo.y,.16*z)}
    // ângulo do pé chapado no chão: a captura e o corpo medem de pontos diferentes
    amostra(s,1.5,.27,1,1);const a=ler(39+O.foot,d1).clone();girF[k]=Math.atan2(-fo.y,-fo.x)-Math.atan2(-a.y,-a.x);if(Math.abs(girF[k])>.6)girF[k]=0;globalThis.__gir={...girF};
    if(CAL?.[k]){TAB[k]=CAL[k];continue}   // já calculado (calibra.js)
    const t=[];for(let v=0;v<=8;v+=.25){const u=Math.max(v,.3),anda=u<2.2;let cad=curva(CAD,u),apoio=0,lo=.35,hi=anda?1.12:1.5,amp=1;
      const mede=amp=>{const N=60,zs=[];let mi=9;for(let i=0;i<N;i++){pose(c,u,i/N,amp);zs.push([c.bxL,c.mL,c.ankL.x]);mi=Math.min(mi,c.mL,c.mR)}const vs=[];for(let i=0;i<N;i++){const q=(i+1)%N,w=(zs[q][0]-zs[i][0])*N;if(zs[i][1]<mi+.055&&zs[q][1]<mi+.055&&w>0)vs.push(w)}vs.sort((a,b)=>a-b);const n=vs.length,sv=n?vs[n>>1]*n:0;{let b=9;for(let i=0;i<N;i++){const q=(i+1)%N;if(zs[q][2]>zs[i][2]&&zs[i][1]<mi+.12&&Math.abs(zs[i][2]-.02)<b){b=Math.abs(zs[i][2]-.02);apoio=zs[i][1]}}}return[n?sv/n*cad/c.L:0,mi]};
      for(let i=0;i<10;i++){amp=(lo+hi)/2;const[r]=mede(amp);r<u?lo=amp:hi=amp}const[r0,mi]=mede(amp);cad*=clamp(u/Math.max(r0,.01),.8,1.5);t.push([v,+amp.toFixed(3),+(-apoio/c.L-.003).toFixed(4),+cad.toFixed(3)])}TAB[k]=t}
  const tab=(k,u,i)=>{const t=TAB[k],x=clamp(u/.25,0,t.length-1.001),a=x|0,f=x-a;return t[a][i]*(1-f)+t[a+1][i]*f};
  const ru=t=>Math.sin(t*1.3)*.5+Math.sin(t*2.17+1.3)*.3+Math.sin(t*.53+4.)*.2;let fase=0,t=0,uS=0,inc=0,hyA=0,vy=0,pz=0,vz=0,py=0,vpy=0;
  return{grupo,cor:C,
    genero(g){gen=g==='f'?'f':'m';for(const k in C)C[k].g.visible=k===gen},
    aparencia({tom=1,kit='#009e69',kit2='#10201b',det='#f2c230',fg='#ffffff',nome='',num='1',uf='',bone=true,cabelo='#1d120c'}){for(const k in C){const u=C[k].pelM.userData.u,e=ESC[tom];u.sc.value.set(TONS[tom]);u.tm.value.set(TOM[k+e]);u.hc.value.set(cabelo);C[k].pelM.map=pele(k,e);C[k].bo.visible=bone;C[k].corte.value=bone?C[k].corte0:9}
      U.c1.value.set(kit);U.c2.value.set(kit2);U.c3.value.set(det);U.cT.value.set(det===kit?'#ff5a2e':'#ff5a2e');arte.pinta({nome:(nome||'CORRIDA VIRTUAL').toUpperCase(),num,uf,fg})},
    fase:()=>fase,poeFase(f){fase=f},tabela:()=>TAB,
    atualiza(vkmh,dt,sobe=0){
      const c=C[gen];t+=dt;const alvo=vkmh/3.6/c.L;uS+=(alvo-uS)*(dt?1-Math.exp(-dt*3):1);const u=Math.min(8,uS);
      const cad=tab(gen,u,3)*clamp(u/.3)*(1+.012*ru(t*.7));fase=(fase+Math.min(dt,.25)*cad)%1;inc+=(clamp(sobe,-12,15)/100-inc)*(dt?1-Math.exp(-dt*2):1);
      const amp=tab(gen,u,1)*(1+.012*ru(t*.9+3)),ab=(.92+.05*ru(t*.6+8))*clamp(.75+u*.08,.8,1.12),resp=Math.sin(t*(1.5+u*.5))*.02*(1.2-clamp(u/3)*.6);
      pose(c,u,fase,amp,{dy:tab(gen,u,2),firma:true,ampB:ab,inc:inc*.75+clamp((u-4.2)/4)*.05,resp,olha:ru(t*.35)*.10*clamp(1.4-u/6,.3,1),queixo:-inc*.3+ru(t*.28+5)*.025});
      grupo.rotation.z=-inc*0;   // a pista já sobe; o corpo se inclina acima
      // roupa e cabelo respondem ao sobe e desce do corpo
      const q=c.bones[BI.che].matrixWorld.elements,y=q[13];if(dt>0){const d=Math.min(dt,.05),v=(y-hyA)/d,ac=clamp((v-vy)/d,-30,30);vy=v;hyA=y;vpy+=(-ac*.012-py*160-vpy*13)*d*1;py+=vpy*d;py=clamp(py,-.02,.02);const la=Math.sin(fase*6.2832+.6)*.9*clamp(u/2.5);vz+=((la*.055-pz)*120-vz*9)*d;pz+=vz*d}
      U.rel.value=t;U.ritmo.value=clamp(u/3.5,0,1.3);U.fas.value=fase*6.2832;U.inerc.value.set(0,py);U.pend.value.set(.02*clamp(u/3),py*1.6+.015*Math.sin(fase*12.566)*clamp(u/2.5),pz);
      if(globalThis.__mede)globalThis.__mede.push([fase,c.mL,c.mR,c.ankL.x]);return c},
    olhos(liga){for(const k in C){C[k].hg.visible=!liga;C[k].pelM.userData.u.pov.value=liga?C[k].kd.j.neck.y-.02:9}}
  }}
