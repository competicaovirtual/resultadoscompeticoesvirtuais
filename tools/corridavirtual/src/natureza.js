// Céu de nuvens volumétricas, árvores com galhos e folhas (EZ-Tree, MIT), palmeiras e capim em 3D com vento.
import {T,cfg,scene,sky,REL,NOISE,std,hash,clamp,HAZE} from './motor.js';
import {Tree} from './ez/tree.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const carga=new T.TextureLoader();
export const tex=(n,cor=true,rep=true)=>{const t=carga.load('./tex/'+n+'.webp');t.colorSpace=cor?T.SRGBColorSpace:T.NoColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t};

/* o céu é calculado antes (ceu/): nuvens iluminadas pelo sol na posição exata da cena */
export function ceuNovo(pronto){
  const U=sky.material.uniforms,um={m:{value:null},o:U.o,hz:U.hz,t:U.t,g:U.g,tar:U.tar,sol:U.sol};
  sky.material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:um,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 d;uniform sampler2D m;uniform vec3 hz,sol;uniform float tar,g;void main(){vec3 n=normalize(d);float el=asin(clamp(n.y,0.,1.));vec2 u=vec2(atan(n.z,n.x)/6.2831853+.5,sqrt(el/1.5707963));
    vec3 c=pow(textureLod(m,u,0.).rgb,vec3(2.2))*3.;float a=max(dot(n,normalize(sol)),0.);c+=mix(vec3(1.,.95,.86),vec3(1.4,.8,.42),tar)*(pow(a,900.)*3.+smoothstep(.99990,.99996,a)*22.+pow(a,20.)*.05);
    c=mix(hz,c,smoothstep(.0,.10,n.y));c=mix(c,mix(vec3(.34,.30,.24),vec3(.30,.20,.13),tar),smoothstep(-.04,-.22,n.y));gl_FragColor=vec4(c*g,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`});
  const C={};return h=>{const k=h==='tarde'?1:0,usa=()=>{if((cfg.hora==='tarde'?1:0)===k){um.m.value=C[k];pronto()}};if(C[k]?.image)usa();else C[k]=carga.load(`./tex/ceu${k}.webp`,t=>{t.colorSpace=T.NoColorSpace;t.wrapS=T.RepeatWrapping;t.generateMipmaps=false;t.minFilter=T.LinearFilter;usa()})}}

const VENTO='uniform float rel;',solta=(m,ini,extra='')=>{const o=m.onBeforeCompile;m.onBeforeCompile=h=>{o?.call(m,h);h.uniforms.rel=REL;h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\n'+VENTO).replace('#include <begin_vertex>','#include <begin_vertex>\n'+ini);if(extra)h.fragmentShader=h.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;').replace('#include <emissivemap_fragment>',extra).replace('#include <alphatest_fragment>','{vec2 du_=dFdx(vMapUv)*512.,dv_=dFdy(vMapUv)*512.;diffuseColor.a*=1.+max(0.,.5*log2(max(dot(du_,du_),dot(dv_,dv_))))*.34;}\n#include <alphatest_fragment>')};m.customProgramCacheKey=()=>ini+extra;return m};
// luz do sol atravessando a folha quando se olha contra ele
const TRANS=`#if NUM_DIR_LIGHTS>0
 {vec3 L_=directionalLights[0].direction;float a_=max(dot(-normalize(vViewPosition),L_),0.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.05,1.15,.45)*(.10+1.15*pow(a_,3.))*.55;}
 #endif`;

/* ---------- árvores: três moldes, três níveis de detalhe, escolhidos pela distância da câmera ---------- */
export function arvores(lista,leve){
  const folha=tex('folha',true,false),mF=solta(std('#fff',.72,0,{map:folha,alphaTest:.38,side:T.DoubleSide,envMapIntensity:.6,vertexColors:true}),
   '{float f_=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17,a_=length(position.xz)+position.y*.3;transformed+=vec3(sin(rel*1.1+f_+position.y*6.),.5*sin(rel*2.3+f_+position.x*14.),cos(rel*.9+f_+position.x*6.))*.0065*a_+vec3(sin(rel*4.3+position.x*60.+f_),cos(rel*5.1+position.z*55.),sin(rel*4.7+position.y*50.))*.0011;}',TRANS);mF.alphaToCoverage=true;
  const mB=std('#cfc4b4',.95,0,{map:tex('casca'),normalMap:tex('casca_n',false)}),D=[{},{sectionStride:3,segmentFactor:.6,leafStride:2,leafScale:1.38,billboard:'single'},{sectionStride:6,segmentFactor:.4,leafStride:5,leafScale:2.1,billboard:'single'}];
  const MOL=[['Ash Medium',11,t=>{t.options.leaves.count=13;t.options.leaves.size=3.1}],['Oak Medium',5,t=>{t.options.leaves.size*=1.05}],['Ash Small',23,t=>{}]],G=[];
  for(const[nome,seed,f]of MOL){const t=new Tree();t.loadPreset(nome);t.options.seed=seed;f(t);const ls=D.map(d=>t.createGeometry(d)),bb=new T.Box3();ls[0].leaves.computeBoundingBox();bb.copy(ls[0].leaves.boundingBox);const h=bb.max.y,c=bb.getCenter(new T.Vector3()),r=bb.getSize(new T.Vector3()).multiplyScalar(.5);
    for(const l of ls){const p=l.leaves.attributes.position,n=l.leaves.attributes.normal,cl=new Float32Array(p.count*3),v=new T.Vector3();
      for(let i=0;i<p.count;i++){v.set((p.getX(i)-c.x)/r.x,(p.getY(i)-c.y+r.y*.35)/(r.y*1.2),(p.getZ(i)-c.z)/r.z);const d=clamp(v.length()),a=.34+.66*Math.pow(d,1.5)*(.72+.28*clamp(v.y*.5+.6)),q=i>>2,k=.86+hash(q,3)*.28,y=hash(q,8);cl.set([a*k*(.92+y*.22),a*k,a*k*(.80+.2*y)],i*3);v.normalize();v.x=v.x*.75+n.getX(i)*.35;v.y=v.y*.75+n.getY(i)*.35+.25;v.z=v.z*.75+n.getZ(i)*.35;v.normalize();n.setXYZ(i,v.x,v.y,v.z)}
      l.leaves.setAttribute('color',new T.BufferAttribute(cl,3));for(const g of[l.leaves,l.branches])g.scale(1/h,1/h,1/h)}
    G.push(ls)}
  const CAP=leve?[9,60,lista.length]:[70,260,lista.length],IM=G.map(ls=>ls.map((l,k)=>{const q=[l.leaves,l.branches].map((g,i)=>{const m=new T.InstancedMesh(g,i?mB:mF,Math.min(CAP[k],lista.length));m.count=0;m.frustumCulled=false;m.castShadow=k<2;m.receiveShadow=true;if(!i)m.setColorAt(0,new T.Color(1,1,1));scene.add(m);return m});return q}));
  const M=new T.Matrix4(),Q=new T.Quaternion(),Y=new T.Vector3(0,1,0),P=new T.Vector3(),E=new T.Vector3(),C=new T.Color(),LS=lista.map(([x,y,z,q],i)=>{const v=hash(i,71)<.45?0:hash(i,72)<.55?1:2,h=(v===2?5:7)+hash(i,73)*4.2;return{x,z,v,d:0,m:new T.Matrix4().compose(P.set(x,y-.12,z),Q.setFromAxisAngle(Y,hash(i,74)*6.28),E.set(h*(.92+hash(i,75)*.25),h,h*(.92+hash(i,76)*.25))),c:new T.Color().setHSL(.20+hash(i,77)*.07,.32,.60+hash(i,78)*.22)}});
  let ux=1e9,uz=1e9,nivel=0;const RAIO=()=>nivel===2?[46,150]:nivel===1?[26,85]:[13,55];
  return{tri:G.map(l=>l.map(g=>(g.leaves.index.count+g.branches.index.count)/3)),nivel(n){nivel=n;ux=1e9},
    segue(x,z){if(Math.hypot(x-ux,z-uz)<4)return;ux=x;uz=z;for(const a of LS)a.d=Math.hypot(a.x-x,a.z-z);const o=[...LS].sort((a,b)=>a.d-b.d),[r0,r1]=RAIO();for(const l of IM)for(const q of l)q[0].count=q[1].count=0;
      for(const a of o){let k=a.d<r0?0:a.d<r1?1:2;while(k<2&&IM[a.v][k][0].count>=IM[a.v][k][0].instanceMatrix.count)k++;const[f,b]=IM[a.v][k];if(f.count>=f.instanceMatrix.count)continue;f.setMatrixAt(f.count,a.m);f.setColorAt(f.count,a.c);b.setMatrixAt(b.count,a.m);f.count++;b.count++}
      for(const l of IM)for(const q of l)for(const m of q){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}}}

/* ---------- palmeiras: folhas em arco, com folíolos dos dois lados da nervura ---------- */
export function palmeiras(lista){
  const c=document.createElement('canvas');c.width=256;c.height=1024;const x=c.getContext('2d');x.lineCap='round';
  for(let k=0;k<2;k++)for(let y=1000;y>14;y-=k?9:7)for(const s of[-1,1]){const v=(1000-y)/986,l=118*Math.pow(Math.sin(Math.min(1,v*1.12+.06)*Math.PI*.93),.55)*(.86+hash(y,s+k*5)*.18),g=70+hash(y,s+3+k)*70;x.strokeStyle=`rgb(${g*.60|0},${g|0},${g*.28|0})`;x.lineWidth=k?4.6:6.5;x.beginPath();x.moveTo(128,y);x.quadraticCurveTo(128+s*l*.55,y-26-k*6,128+s*l,y-60+hash(y,s+9)*22);x.stroke()}
  x.strokeStyle='#a79a55';x.lineWidth=7;x.beginPath();x.moveTo(128,1024);x.lineTo(128,12);x.stroke();const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
  const l=[],V=new T.Vector3();for(let i=0;i<24;i++){const a=i*2.39996,f=i/24,el=1.35-f*1.75,L=.30+.05*hash(i,5),g=new T.PlaneGeometry(1,1,2,10),p=g.attributes.position,n=g.attributes.normal;let px=0,py=0,ang=el;const cv=[];for(let k=0;k<=10;k++){cv.push([px,py,ang]);px+=Math.cos(ang)*L/10;py+=Math.sin(ang)*L/10;ang-=.10+.018*k+.06*f}
    for(let k=0;k<p.count;k++){const w=p.getX(k),v=Math.round((p.getY(k)+.5)*10),[r,h,an]=cv[v],lw=w*.125,dr=Math.abs(w)*.055*(.6+f);p.setXYZ(k,Math.cos(a)*r-Math.sin(a)*lw,.955+h-dr,Math.sin(a)*r+Math.cos(a)*lw);V.set(-Math.sin(an)*Math.cos(a)-Math.sin(a)*w*.8,Math.cos(an)+.3,-Math.sin(an)*Math.sin(a)+Math.cos(a)*w*.8).normalize();n.setXYZ(k,V.x,V.y,V.z)}l.push(g)}
  const mF=solta(std('#fff',.55,0,{map:t,alphaTest:.35,side:T.DoubleSide,envMapIntensity:.7}),'{float f_=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2,q_=max(0.,length(position.xz)*3.5);transformed+=vec3(sin(rel*1.2+f_),.8*sin(rel*1.9+f_+position.x*9.),cos(rel*1.05+f_+position.z*7.))*.016*q_*q_;}',TRANS);mF.alphaToCoverage=true;
  const tr=new T.CylinderGeometry(.0135,.021,.965,14,24).translate(0,.4825,0);{const p=tr.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),k=1+.28*Math.exp(-(((y-.02)/.05)**2))+.10*Math.sin(y*9);p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*k)}tr.computeVertexNormals()}
  const mT=std('#fff',.9);mT.onBeforeCompile=h=>{h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 rp;').replace('#include <begin_vertex>','#include <begin_vertex>\nrp=position;');h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 rp;\n'+NOISE).replace('#include <color_fragment>','{float a=fract(rp.y*62.),n=fbm(vec2(atan(rp.z,rp.x)*3.,rp.y*60.));vec3 c=mix(vec3(.25,.225,.19),vec3(.40,.37,.32),n);c*=.62+.38*smoothstep(.0,.16,a);c=mix(c,vec3(.13,.24,.06),smoothstep(.885,.895,rp.y));diffuseColor.rgb=c;}')};
  const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Vector3(),P=new T.Vector3(),eu=new T.Euler(),gf=mergeGeometries(l);for(const[g,m]of[[gf,mF],[tr,mT]]){const o=new T.InstancedMesh(g,m,lista.length);lista.forEach(([x,y,z],i)=>{const h=9+hash(i,33)*5.5;eu.set((hash(i,34)-.5)*.06,hash(i,35)*6.28,(hash(i,36)-.5)*.06);o.setMatrixAt(i,M.compose(P.set(x,y-.1,z),Q.setFromEuler(eu),E.set(h*1.02,h,h*1.02)))});o.castShadow=o.receiveShadow=true;o.frustumCulled=false;scene.add(o)}}

/* ---------- capim: tufos em volta da câmera, só onde o mapa tem gramado ---------- */
export function capim({leve,m1,m2,m4,cx,RELV,tw,th}){
  const at=new T.DataTexture(RELV,tw,th,T.RedFormat,T.UnsignedByteType);at.magFilter=at.minFilter=T.LinearFilter;at.unpackAlignment=1;at.needsUpdate=true;
  const p=[],cv=[],id=[];for(let b=0;b<5;b++){const a=hash(b,1)*6.28,ox=(hash(b,2)-.5)*.16,oz=(hash(b,3)-.5)*.16,h=.65+hash(b,4)*.5,cu=.25+hash(b,5)*.5,w=.0055+hash(b,6)*.004,o=p.length/3;for(let k=0;k<4;k++){const t=k/3,ww=w*(1-t*t*.95),q=cu*t*t*.55,cx_=ox+Math.cos(a)*q*.12,cz=oz+Math.sin(a)*q*.12;for(const s of[-1,1]){p.push(cx_-Math.sin(a)*ww*s,t*h*.1,cz+Math.cos(a)*ww*s);cv.push(t,hash(b,7))}if(k<3)id.push(o+k*2,o+k*2+1,o+k*2+2,o+k*2+1,o+k*2+3,o+k*2+2)}}
  const MAX=46000,R0=24,g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('cv',new T.Float32BufferAttribute(cv,2));g.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3===1?1:0),3));g.setIndex(id);const b=new Float32Array(MAX*4);for(let i=0;i<MAX;i++)b.set([hash(i,91),hash(i,92),hash(i,93),hash(i,94)],i*4);g.setAttribute('b',new T.InstancedBufferAttribute(b,4));
  const U={rel:REL,cam:{value:new T.Vector2()},R:{value:R0},m1,m2,m4,at:{value:at},cx,tt:{value:new T.Vector2(tw,th)}},m=std('#fff',.8,0,{side:T.DoubleSide,envMapIntensity:.5});
  m.onBeforeCompile=h=>{Object.assign(h.uniforms,U);h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 b;attribute vec2 cv;uniform float rel,R;uniform vec2 cam,tt;uniform vec4 cx;uniform sampler2D m1,m2,m4,at;varying vec3 gc;\n'+NOISE)
   .replace('#include <begin_vertex>',`vec3 transformed=vec3(0.);{vec2 q=b.xy*2.*R,w=q+floor((cam-q)/(2.*R)+.5)*2.*R,mp=vec2(w.x,-w.y),u=(mp-cx.xz)/(cx.yw-cx.xz);float d=distance(w,cam),gr=0.,sd=0.;
     if(min(min(u.x,u.y),min(1.-u.x,1.-u.y))>.01){vec3 a=textureLod(m1,u,0.).rgb;gr=smoothstep(.45,.75,a.r)*(1.-smoothstep(.2,.4,a.b))*(1.-smoothstep(.2,.4,textureLod(m4,u,0.).r));sd=textureLod(m2,u,0.).r*8.;gr*=smoothstep(3.25,3.6,sd);}
     float alto=vn(w*.35)*.9+vn(w*1.7)*.6,e=gr*smoothstep(R,R*.70,d)*(.55+b.z*.6)*(.45+alto);if(e<.12)e=0.;
     vec2 gu=vec2((mp.x-cx.x)/(cx.y-cx.x)*(tt.x-1.)+.5,(cx.w-mp.y)/(cx.w-cx.z)*(tt.y-1.)+.5)/tt;float y=textureLod(at,gu,0.).r*255./12.-2.;
     float an=b.w*6.283,cs=cos(an),sn=sin(an);vec3 v=position*vec3(1.25,1.,1.25)*e;v.xz=mat2(cs,sn,-sn,cs)*v.xz;float vt=sin(rel*1.7+w.x*.55+w.y*.35)+.5*sin(rel*3.9+w.x*1.9);v.xz+=vec2(.022,.014)*vt*cv.x*cv.x*e;transformed=vec3(w.x,y-.005,w.y)+v;
     float s=fbm(w*.2);gc=mix(vec3(.075,.125,.022),vec3(.215,.255,.075),s*.6+b.z*.4)*mix(.38,1.25,cv.x);gc=mix(gc,vec3(.36,.30,.14)*mix(.5,1.1,cv.x),step(.86,cv.y*.5+b.w*.5));}`);
   h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 gc;').replace('#include <color_fragment>','diffuseColor.rgb=gc;').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;').replace('#include <emissivemap_fragment>',TRANS)};
  const o=new T.Mesh(g,m);o.frustumCulled=false;o.receiveShadow=true;o.layers.set(1);scene.add(o);
  return{nivel(n){o.visible=n>0;g.instanceCount=n===2&&!leve?MAX:leve?9000:17000;U.R.value=n===2&&!leve?24:leve?11:15},segue(x,z){U.cam.value.set(x,z)},mostra(v){o.visible=v&&g.instanceCount>0},o}}
