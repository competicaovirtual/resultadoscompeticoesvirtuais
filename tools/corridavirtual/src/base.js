// Corpo, público e ruído: mesmos do Raia Virtual (modelos MakeHuman, CC0)
import * as T from 'three';
import CORPO from './corpo.js';
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const KIT='#009e69',PELE='#b87a55',CABELO='#1d120c';
const b64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
const std=(c,r=.7,m=0,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
const mesh=(g,m,p,x=0,y=0,z=0)=>{const k=new T.Mesh(g,m);k.position.set(x,y,z);k.castShadow=true;k.receiveShadow=true;p.add(k);return k};
const NOISE=`float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const UP=new T.Vector3(0,1,0),A=new T.Vector3(),B=new T.Vector3(),K=new T.Vector3(),W=new T.Vector3();
const cyl=new T.CylinderGeometry(1,1,1,9),joint=new T.SphereGeometry(1,10,8);
const between=(m,a,b,r)=>{W.subVectors(b,a);const l=W.length();m.position.addVectors(a,b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(UP,W.divideScalar(l||1));m.scale.set(r,l,r)};
function ik(a,b,l1,l2,hint,out){W.subVectors(b,a);const d=clamp(W.length(),.05,l1+l2-.001),n=W.clone().normalize();const x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-x*x));const p=hint.clone().addScaledVector(n,-hint.dot(n)).normalize();return out.copy(a).addScaledVector(n,x).addScaledVector(p,h)}
const carbon=std('#1a1f24',.35,.3);
const u16b=t=>new Uint16Array(b64(t).buffer);
function malhaDe(c){const p=u16b(c.pos),P=new Float32Array(c.n*3);for(let i=0;i<P.length;i++)P[i]=c.lo[i%3]+p[i]/65535*(c.hi[i%3]-c.lo[i%3]);const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setIndex(new T.BufferAttribute(u16b(c.idx),1));if(c.uv)g.setAttribute('uv',new T.BufferAttribute(u16b(c.uv),2,true));g.computeVertexNormals();
  // a emenda da textura repete vértices no mesmo lugar: a normal deles tem que ser uma só, senão aparece um risco
  const N=g.attributes.normal,em=new Map();for(let i=0;i<c.n;i++){const k=p[i*3]+','+p[i*3+1]+','+p[i*3+2];em.has(k)?em.get(k).push(i):em.set(k,[i])}for(const l of em.values())if(l.length>1){let x=0,y=0,z=0;for(const i of l){x+=N.getX(i);y+=N.getY(i);z+=N.getZ(i)}const q=Math.hypot(x,y,z)||1;for(const i of l)N.setXYZ(i,x/q,y/q,z/q)}return g}
const grade=(l,na,nb,fecha)=>{const g=new T.BufferGeometry(),id=[];g.setAttribute('position',new T.Float32BufferAttribute(l.flat(),3));for(let b=0;b<nb-1;b++)for(let a=0;a<(fecha?na:na-1);a++){const c=b*na+a,d=b*na+(a+1)%na;id.push(c,d,c+na,d,d+na,c+na)}g.setIndex(id);g.computeVertexNormals();return g};
const KIND={};for(const k of ['m','f']){const c=CORPO[k],g=malhaDe(c);
  g.setAttribute('skinIndex',new T.Uint8BufferAttribute(b64(c.si),4));g.setAttribute('skinWeight',new T.Uint8BufferAttribute(b64(c.sw),4,true));g.setAttribute('fld',new T.Int8BufferAttribute(b64(c.fld),4,true));g.setAttribute('ex',new T.Int8BufferAttribute(b64(c.ex),2,true));g.setAttribute('cav',new T.Int8BufferAttribute(b64(c.cav),1,true));
  const j={};for(const n in c.j)j[n]=new T.Vector3(...c.j[n]);const L=(a,b)=>j[a].distanceTo(j[b]);
  KIND[k]={g,j,ua:L('shoL','elbL'),fa:L('elbL','wriL'),th:L('hipL','kneL'),sh:L('kneL','ankL'),hd:L('wriL','gripL'),mid:j.hipL.clone().add(j.hipR).multiplyScalar(.5),lente:grade(c.oculos,7,45),bone:grade(c.bone,32,13,true),tenis:{L:malhaDe(c.tenis.L),R:malhaDe(c.tenis.R)},cabelo:Object.fromEntries(Object.entries(c.cabelo).map(([n,x])=>[n,malhaDe(x)]))};{const q=KIND[k],l=(q.th+q.sh)*.985;q.fx=.26-Math.sqrt(l*l-.13*.13)}}
const BI=Object.fromEntries(CORPO.bones.map((b,i)=>[b,i]));
/* texturas de pele e cabelo: MakeHuman (CC0). A pele clara ou escura é ajustada para o tom de cada atleta */
const FM=(o,y,ref,out)=>{const Y=y.clone().normalize(),Z=ref.clone().addScaledVector(Y,-ref.dot(Y)).normalize(),X=new T.Vector3().crossVectors(Y,Z);return out.makeBasis(X,Y,Z).setPosition(o)};
const sub=(a,b)=>new T.Vector3().subVectors(a,b),ZAX=new T.Vector3(0,0,1);
const pessoaGeo=c=>{const u=t=>new Uint16Array(b64(t).buffer),p=u(c.pos),P=new Float32Array(c.n*3),q=b64(c.cor),cl=new Float32Array(c.n*3),tg=new Float32Array(c.n),C=new T.Color();for(let i=0;i<P.length;i++)P[i]=c.lo[i%3]+p[i]/65535*(c.hi[i%3]-c.lo[i%3]);
  for(let i=0;i<c.n;i++){C.setRGB(q[i*4]/255,q[i*4+1]/255,q[i*4+2]/255,T.SRGBColorSpace);cl.set([C.r,C.g,C.b],i*3);tg[i]=q[i*4+3]?1:0}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('color',new T.BufferAttribute(cl,3));g.setAttribute('tg',new T.BufferAttribute(tg,1));g.setIndex(new T.BufferAttribute(u(c.idx),1));g.computeVertexNormals();return g};
export{CORPO,NOISE,b64,std,mesh,clamp,ik,FM,sub,ZAX,BI,KIND,pessoaGeo,between,cyl};
