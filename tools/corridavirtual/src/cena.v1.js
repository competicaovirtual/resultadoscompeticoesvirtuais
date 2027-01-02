// Parque Olímpico em 3D: relevo, piso, lagoa, construções, árvores, público, corredor e câmeras.
import {T,CORPO,NOISE,b64,std,mesh,clamp,ik,FM,sub,ZAX,BI,KIND,makeBody,pessoaGeo,between,cyl} from './base.js';
import {EXRLoader} from 'three/examples/jsm/loaders/EXRLoader.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import CEU from './ceu.js';
import GENTE from './gente.js';
import P from '../parque.js';

const hash=(i,k=0)=>{const s=Math.sin(i*127.1+k*311.7+13.7)*43758.5453;return s-Math.floor(s)};
const [X0,X1,Y0,Y1]=P.cx,REL=b64(P.rel),TP=5,N=P.q.length,VOLTA=5000,PS=VOLTA/N;
const alt=(x,z)=>{const a=clamp((x-X0)/TP,0,P.tw-1.001),b=clamp((Y1+z)/TP,0,P.th-1.001),i=a|0,j=b|0,f=a-i,g=b-j,h=(i,j)=>REL[j*P.tw+i]/12-2;return(h(i,j)*(1-f)+h(i+1,j)*f)*(1-g)+(h(i,j+1)*(1-f)+h(i+1,j+1)*f)*g};
/* ponto do percurso: s em metros; lado>0 é à direita de quem corre */
const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
function crua(s,o){const u=((s/PS)%N+N)%N,i=u|0,t=u-i,q=k=>P.q[(i+k+N)%N];return o.set(cr(q(-1)[0],q(0)[0],q(1)[0],q(2)[0],t),0,-cr(q(-1)[1],q(0)[1],q(1)[1],q(2)[1],t))}
const _a=new T.Vector3(),_b=new T.Vector3();
function ponto(s,lado,o,dir){crua(s+1.5,_b);crua(s-1.5,_a);const d=(dir||new T.Vector3()).subVectors(_b,_a);d.y=0;d.normalize();crua(s,o);o.x+=-d.z*lado;o.z+=d.x*lado;o.y=alt(o.x,o.z);return o}
const PT=P.q.map(q=>[q[0],-q[1]]),perto=(x,z)=>{let m=1e9;for(const q of PT){const d=(q[0]-x)**2+(q[1]-z)**2;if(d<m)m=d}return Math.sqrt(m)};

const TX='varying vec3 wp;',WV=`#include <begin_vertex>
 {vec4 w_=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 w_=instanceMatrix*w_;
 #endif
 wp=(modelMatrix*w_).xyz;}`;
/* material padrão com cor calculada na placa de vídeo, a partir da posição no mundo */
function pinta(o,glsl,un={},extra=''){const m=std('#fff',o.r??.8,o.m??0,o.p||{});m.onBeforeCompile=h=>{Object.assign(h.uniforms,un);
  h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\n'+TX+(o.uv?'varying vec2 vu;':'')).replace('#include <begin_vertex>',WV+(o.uv?'\nvu=uv;':'')+(o.v||''));
  h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\n'+TX+(o.uv?'varying vec2 vu;':'')+NOISE+extra+'float fr;').replace('#include <color_fragment>','fr=roughness;{'+glsl+'}').replace('#include <roughnessmap_fragment>','float roughnessFactor=fr;')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(o.n||''))};m.customProgramCacheKey=()=>glsl+(o.n||'')+(o.v||'');return m}

function letreiro(linhas,w,h,bg,fg,fonte=.62){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');if(bg){x.fillStyle=bg;x.fillRect(0,0,w,h)}x.fillStyle=fg;x.textAlign='center';x.textBaseline='middle';const k=h/linhas.length;
  linhas.forEach((l,i)=>{let f=k*fonte;const ft=()=>x.font=`700 ${f}px "Barlow Condensed","Arial Narrow",sans-serif`;ft();while(x.measureText(l).width>w*.94){f*=.95;ft()}x.fillText(l,w/2,k*(i+.53))});const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}

export function criaCena(cv){
  const movel=matchMedia('(pointer:coarse)').matches,R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
  R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=.92;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;let pr=Math.min(devicePixelRatio||1,movel?1.5:2);
  const S=new T.Scene(),cam=new T.PerspectiveCamera(52,1,.3,16000),HAZE=new T.Color('#b4c8d6');S.fog=new T.Fog(HAZE,250,7800);
  const SUN=new T.Vector3(-.55,.62,-.50).normalize(),sol=new T.DirectionalLight('#fff0d6',3.3);sol.castShadow=true;sol.shadow.mapSize.set(2048,2048);Object.assign(sol.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:5,far:260});sol.shadow.bias=-.0006;sol.shadow.normalBias=.05;S.add(sol,sol.target,new T.HemisphereLight('#cfe3f2','#6b7050',.55));
  const TEMPO={value:0};

  /* céu */
  const exr=new EXRLoader().setDataType(T.HalfFloatType).parse(b64(CEU.slice(CEU.indexOf(',')+1)).buffer),ceu=new T.DataTexture(exr.data,exr.width,exr.height,exr.format,exr.type);
  ceu.colorSpace=T.LinearSRGBColorSpace;ceu.magFilter=ceu.minFilter=T.LinearFilter;ceu.wrapS=T.RepeatWrapping;ceu.needsUpdate=true;let mx=0,mk=0;for(let i=0;i<exr.data.length;i+=4){const v=T.DataUtils.fromHalfFloat(exr.data[i+1]);if(v>mx){mx=v;mk=i/4}}
  const off=((mk%exr.width)+.5)/exr.width-(Math.atan2(SUN.z,SUN.x)/(2*Math.PI)+.5);
  const ceuM=new T.Mesh(new T.SphereGeometry(12000,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{m:{value:ceu},o:{value:off},hz:{value:HAZE},t:TEMPO},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:NOISE+`varying vec3 d;uniform sampler2D m;uniform vec3 hz;uniform float o,t;
   void main(){vec3 n=normalize(d);n.y=max(n.y,.004);n=normalize(n);vec2 p=vec2(atan(n.z,n.x)*9.,n.y*26.);float a=fbm(p*1.7+t*.01),b=fbm(p*6.);
   vec3 c=min(texture2D(m,vec2(atan(n.z,n.x)/6.2831853+.5+o,asin(clamp(n.y,-1.,1.))/3.1415927+.5)+(vec2(a,b)-.45)*vec2(.007,.011)).rgb,vec3(30.));
   c=mix(hz*1.05,c,smoothstep(0.,.16,n.y));gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   }`}));ceuM.frustumCulled=false;ceuM.renderOrder=-1;S.add(ceuM);
  {const pm=new T.PMREMGenerator(R),e=new T.Scene(),g=ceuM.clone();e.add(g);S.environment=pm.fromScene(e,0,1,13000).texture;S.environmentIntensity=.55;pm.dispose()}

  /* chão: uma malha de perto com relevo e outra plana ao longe, com o mesmo material */
  const carrega=(u,f)=>{const t=new T.TextureLoader().load(u);t.colorSpace=T.NoColorSpace;t.anisotropy=8;if(f){t.generateMipmaps=false;t.minFilter=T.LinearFilter}return t};
  const chaoU={m1:{value:carrega(P.m1)},m2:{value:carrega(P.m2,1)},m3:{value:carrega(P.m3)},m4:{value:carrega(P.m4)},cx:{value:new T.Vector4(...P.cx)},lg:{value:new T.Vector4(...P.longe)},tp:TEMPO};
  const chao=pinta({r:.95,n:`if(agK>.01){float a=wp.x*.35+tp*.5,b=wp.z*.35-tp*.35,q=.05*agK*(1.-smoothstep(150.,1800.,dC)*.75);vec3 nw=vec3((vn(vec2(a,b)*1.7)-.5+(vn(vec2(a,b)*6.)-.5)*.5)*q*2.,1.,(vn(vec2(b,a)*1.7+9.)-.5+(vn(vec2(b,a)*6.+3.)-.5)*.5)*q*2.);normal=normalize(mix(normal,normalize((viewMatrix*vec4(nw,0.)).xyz),agK));}`},`
   vec2 w=vec2(wp.x,-wp.z);dC=distance(wp,cameraPosition);float f1=1.-smoothstep(12.,70.,dC),f2=1.-smoothstep(60.,420.,dC);
   vec2 u=(w-cx.xz)/(cx.yw-cx.xz),v=(w-lg.xz)/(lg.yw-lg.xz);vec2 dd=min(u,1.-u);float gr,pc,ag,ru=0.,qd=0.,sd=30.;
   if(min(dd.x,dd.y)>.001){vec3 a=texture2D(m1,u).rgb,c=texture2D(m4,u).rgb;gr=a.r;pc=a.g;ag=a.b;ru=c.r;qd=c.g;sd=texture2D(m2,u).r*8.;}
   else{vec2 e=min(v,1.-v);if(min(e.x,e.y)>.0){vec3 a=texture2D(m3,v).rgb;gr=a.r;pc=0.;ag=a.b;}else{gr=.8;pc=0.;ag=step(v.y,.0);}}
   float n1=fbm(w*.045),n2=vn(w*2.3),n3=vn(w*9.),n4=vn(w*31.);
   vec3 gra=mix(vec3(.045,.085,.018),vec3(.125,.165,.045),n1);gra*=.72+.5*mix(.5,n2,f2)*1.1;gra*=mix(1.,.55+.9*n4*(.5+n3),f1);
   vec3 sol_=mix(vec3(.25,.225,.165),vec3(.14,.155,.065),smoothstep(.38,.62,n1+.12*(n2-.5)));sol_*=mix(1.,.75+.5*n3,f2)*mix(1.,.8+.4*n4,f1);
   vec2 j=abs(fract(w/vec2(3.,3.))-.5)*3.;float jt=(1.-smoothstep(.0,.035,1.5-max(j.x,j.y)))*f2;vec3 pra=vec3(.43,.415,.385)*(.86+.28*n1)*(1.-.4*jt)*mix(1.,.9+.2*n4,f1);
   {vec2 ar=abs(w-vec2(${P.loc.ar1[0].toFixed(1)},${P.loc.ar1[1].toFixed(1)}))/vec2(${(49*P.u).toFixed(1)},${(60*P.u).toFixed(1)});float de=1.-smoothstep(.97,1.,pow(ar.x,2.9)+pow(ar.y,2.9));gr*=1.-de;ru*=1.-de;pc=max(pc,de);pra=mix(pra,vec3(.30,.33,.35)*(.94+.12*n1),de);}
   vec3 asf=vec3(.085,.088,.092)*(.8+.4*n1)*mix(1.,.7+.6*n4,f1);
   vec3 c=mix(sol_,gra,smoothstep(.35,.65,gr));c=mix(c,pra,smoothstep(.35,.65,pc));c=mix(c,asf,smoothstep(.35,.6,ru));c=mix(c,vec3(.035,.17,.15),smoothstep(.4,.6,qd));
   float aa=max(fwidth(sd),.01),pista=1.-smoothstep(3.-aa,3.+aa,sd);vec3 pi_=vec3(.105,.11,.118)*(.88+.24*n1)*mix(1.,.72+.56*n4,f1);
   c=mix(c,c*.72,(1.-smoothstep(3.,3.9,sd))*.6);c=mix(c,pi_,pista);float li=smoothstep(2.62-aa,2.62+aa,sd)*(1.-smoothstep(2.8-aa,2.8+aa,sd));c=mix(c,vec3(.72)*(.85+.3*n3),li*min(1.,.18/aa));
   fr=mix(.95,.82,pista);agK=smoothstep(.45,.62,ag);c=mix(c,vec3(.022,.05,.048),agK);fr=mix(fr,.07,agK);diffuseColor.rgb=c;`,chaoU,'uniform sampler2D m1,m2,m3,m4;uniform vec4 cx,lg;uniform float tp;float agK=0.,dC=0.;');
  {const g=new T.PlaneGeometry(X1-X0,Y1-Y0,P.tw-1,P.th-1).rotateX(-Math.PI/2).translate((X0+X1)/2,0,-(Y0+Y1)/2),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=i%P.tw,b=i/P.tw|0,e=clamp(Math.min(a,b,P.tw-1-a,P.th-1-b)/8);p.setY(i,-.6*(1-e)+(REL[i]/12-2)*e)}g.computeVertexNormals();const m=mesh(g,chao,S);m.castShadow=false;
   const B=9500,ps=[[-B,X0,-B,B],[X1,B,-B,B],[X0,X1,-B,Y0],[X0,X1,Y1,B]].map(([a,b,c,d])=>new T.PlaneGeometry(b-a,d-c).rotateX(-Math.PI/2).translate((a+b)/2,-.62,-(c+d)/2));mesh(mergeGeometries(ps),chao,S).castShadow=false}

  /* maciços da Tijuca e da Pedra Branca, em silhueta aproximada */
  {const na=260,nr=14,pos=[],id=[],ru=(a,b)=>{let s=0,q=1;for(let k=0;k<5;k++){const x=a*q,y=b*q,i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(i,j)=>hash(i*3.1+k*17,j*1.7+k*5);s+=(1-Math.abs(2*((h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v)-1))/q;q*=2}return s/1.94},
    amp=g=>{const b=(c,w)=>Math.exp(-((((g-c+540)%360-180)/w)**2));return 820*b(145,38)+560*b(185,22)+900*b(28,26)+620*b(70,24)+760*b(-16,5)+300*b(-2,10)};
   for(let i=0;i<=na;i++)for(let j=0;j<=nr;j++){const g=i/na*360,a=g*Math.PI/180,r=3900+j/nr*5200,e=Math.sin(Math.min(1,j/nr*1.25)*Math.PI/2)*(j===nr?.3:1),x=Math.cos(a)*r,z=-Math.sin(a)*r,h=amp(g)*e*(.32+.85*ru(x/1500+40,z/1500+40)**1.5);pos.push(x,h-14,z)}
   for(let i=0;i<na;i++)for(let j=0;j<nr;j++){const a=i*(nr+1)+j,b=a+nr+1;id.push(a,a+1,b,b,a+1,b+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(id);g.computeVertexNormals();
   const m=mesh(g,pinta({r:1,p:{side:T.DoubleSide}},`float n=fbm(wp.xz*.006+wp.y*.004),k=smoothstep(.62,.9,1.-abs(normalize(vNormal).y)*.0-n*.55);vec3 c=mix(vec3(.03,.06,.022),vec3(.075,.105,.04),n);c=mix(c,vec3(.2,.19,.175),smoothstep(.60,.68,fbm(wp.xz*.0022+3.))*smoothstep(150.,420.,wp.y));diffuseColor.rgb=c;`),S);m.castShadow=m.receiveShadow=false}

  const folha=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};

  /* construções */
  const fach=pinta({r:.75},`vec3 n_=normalize(cross(dFdx(wp),dFdy(wp)));float d=distance(wp,cameraPosition),t=abs(n_.x)>abs(n_.z)?wp.z:wp.x;vec3 c=diffuseColor.rgb;
    if(abs(n_.y)<.5){vec2 q=vec2(t/3.1,wp.y/3.05),f=fract(q);float j=step(.16,f.x)*step(f.x,.84)*step(.34,f.y)*step(f.y,.86),h=h2(floor(q));float k=1.-smoothstep(250.,1100.,d);vec3 v=mix(vec3(.03,.045,.06),vec3(.13,.17,.2),h);c=mix(mix(c,v,.34),mix(c*(.93+.07*step(.06,f.y)),v,j),k);fr=mix(.75,.2,j*k);}else c=vec3(.3,.29,.28);diffuseColor.rgb=c;`);
  fach.customProgramCacheKey=()=>'fach';{const a=fach.onBeforeCompile;fach.onBeforeCompile=h=>{a(h);h.fragmentShader=h.fragmentShader.replace('fr=roughness;{','fr=roughness;\n#if defined(USE_COLOR)||defined(USE_INSTANCING_COLOR)\ndiffuseColor.rgb*=vColor;\n#endif\n{')}}
  const cores=['#e8e2d6','#d9d3c8','#f0ece4','#cdbfa9','#dfe3e4','#c9b9a6'],M=new T.Matrix4(),Q=new T.Quaternion(),UPV=new T.Vector3(0,1,0),V=new T.Vector3(),E=new T.Vector3(),C=new T.Color();
  {const l=[];P.pred.forEach(([x,y,w,h,a],i)=>{const d=perto(x,-y);if(d<Math.max(w,h)*.62+5)return;const vila=x>330&&y<860;l.push([x,y,w,h,a,vila?13:h*w>1400?16:24+hash(i,3)*26,alt(x,-y)-.5])});
   P.lon.forEach(([x,y],i)=>{const t=hash(i,5);l.push([x,y,13+hash(i,1)*16,13+hash(i,2)*14,hash(i,4)*.5,t>.72?34+hash(i,6)*38:t>.4?14+hash(i,6)*12:6+hash(i,6)*5,-.7])});
   const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1).translate(0,.5,0),fach,l.length);l.forEach(([x,y,w,h,a,hh,b],i)=>{m.setMatrixAt(i,M.compose(V.set(x,b,-y),Q.setFromAxisAngle(UPV,a),E.set(w,hh,h)));m.setColorAt(i,C.set(cores[Math.floor(hash(i,9)*6)]))});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;S.add(m)}
  function prisma(pts,y0,h,abre=0){const p=[],uv=[],id=[];let L=0;const n=pts.length;for(let i=0;i<=n;i++){const a=pts[i%n],b=pts[(i+1)%n];p.push(a[0],y0,a[1],a[0]*(1+abre),y0+h,a[1]*(1+abre));uv.push(L,0,L,h);L+=Math.hypot(b[0]-a[0],b[1]-a[1]);if(i<n){const k=i*2;id.push(k,k+1,k+2,k+2,k+1,k+3)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(id);g.computeVertexNormals();
    const nn=g.attributes.normal;for(const k of[0,1]){const j=n*2+k,x=nn.getX(k)+nn.getX(j),y=nn.getY(k)+nn.getY(j),z=nn.getZ(k)+nn.getZ(j),q=Math.hypot(x,y,z);nn.setXYZ(k,x/q,y/q,z/q);nn.setXYZ(j,x/q,y/q,z/q)}return g}
  const tampa=(pts,y,k=1,furo)=>{const s=new T.Shape(pts.map(p=>new T.Vector2(p[0]*k,-p[1]*k)));if(furo)s.holes.push(new T.Path(furo.map(p=>new T.Vector2(p[0],-p[1]))));return new T.ShapeGeometry(s).rotateX(-Math.PI/2).translate(0,y,0)};
  const sup=(rx,rz,e,n=72)=>Array.from({length:n},(_,i)=>{const a=-i/n*2*Math.PI,c=Math.cos(a),s=Math.sin(a);return[Math.sign(c)*Math.abs(c)**(2/e)*rx,Math.sign(s)*Math.abs(s)**(2/e)*rz]});
  const ripas=(a,b,passo=.9,ond=0)=>pinta({r:.55,uv:1,p:{side:T.DoubleSide}},`float d=distance(wp,cameraPosition),x=vu.x${ond?'+sin(vu.y*.25+vu.x*.05)*2.2':''},f=abs(fract(x/${passo.toFixed(2)})-.5)*2.,k=1.-smoothstep(60.,320.,d);vec3 A=vec3(${a}),B=vec3(${b});float l=smoothstep(.34,.46,f);vec3 c=mix(mix(A,B,.62),mix(A,B,l),k);c*=.9+.14*fbm(vu*.12);c*=.72+.28*smoothstep(0.,3.,vu.y);diffuseColor.rgb=c;`);
  const teto=std('#d5d9da',.6),concreto=pinta({r:.85},'diffuseColor.rgb=vec3(.47,.455,.43)*(.82+.3*fbm(wp.xz*.4+wp.y*.5));'),vidro=new T.MeshStandardMaterial({color:'#7d919b',roughness:.3,metalness:.25});
  const u=P.u,lugar=k=>{const[x,y]=P.loc[k],g=new T.Group();g.position.set(x,2.5,-y);S.add(g);return g},placas=[];
  const nomeia=(k,t,h)=>{const[x,y]=P.loc[k],sp=new T.Sprite(new T.SpriteMaterial({map:letreiro([t],768,96,'#0a0f0dcc','#ffffff',.66),transparent:true,depthWrite:false,fog:false}));sp.scale.set(40,5,1);sp.position.set(x,h+14,-y);S.add(sp);placas.push(sp)};
  {const g=lugar('velo'),e=sup(47*u,57*u,2);mesh(prisma(e,-1,11,.05),ripas('.50,.36,.22','.20,.13,.075',1.3),g);const d=mesh(new T.SphereGeometry(1,64,20,0,6.2832,0,Math.PI/2),pinta({r:.45},`vec2 q=wp.xz;float f=abs(fract(length(q-vec2(${P.loc.velo[0].toFixed(1)},${(-P.loc.velo[1]).toFixed(1)}))/4.)-.5)*2.;diffuseColor.rgb=vec3(.68,.7,.7)*(.9+.1*step(.08,f));`),g,0,9.8,0);d.scale.set(50*u,10,60.5*u);nomeia('velo','VELÓDROMO',21)}
  {const g=lugar('tenis'),r=54*u,b=[[r*.94,-1],[r,16],[r*1.03,19],[r*.98,20.5],[r*.55,18],[r*.53,17],[r*.84,12],[r*.5,3],[r*.5,0]].map(p=>new T.Vector2(...p));mesh(new T.LatheGeometry(b,72),pinta({r:.7,uv:1,p:{side:T.DoubleSide}},'float f=abs(fract(vu.x*72.)-.5)*2.,d=distance(wp,cameraPosition);diffuseColor.rgb=vec3(.68,.68,.66)*(.84+.16*mix(.7,step(.12,f),1.-smoothstep(120.,400.,d)))*(.85+.2*fbm(wp.xz*.1));'),g);nomeia('tenis','CENTRO DE TÊNIS',22)}
  const ALTV=12.5;
  [['ar1',49,60,31,'ARENA CARIOCA 1','.72,.74,.75','.40,.45,.48'],['ar2',42,51,26,'ARENA CARIOCA 2','.74,.73,.70','.47,.44,.38'],['ar3',41,54,26,'GINÁSIO ISABEL SALGADO','.70,.73,.74','.36,.43,.47']].forEach(([k,a,b,h,n,A,B],i)=>{const g=lugar(k),e=sup(a*u,b*u,2.9),y0=i?-1:ALTV;mesh(prisma(e,y0,h-y0,.03),ripas(A,B,1.6,1),g);mesh(tampa(e,h-.4,1.03),teto,g);nomeia(k,n,h+2.5);
    if(!i){ // a corrida passa por baixo da Arena 1: piso térreo aberto, com pilares fora da pista
      const c=mesh(tampa(e,0),pinta({r:.9,p:{side:T.DoubleSide,emissive:'#fff4dc',emissiveIntensity:.42}},'vec2 f=abs(fract(wp.xz/4.)-.5)*4.;diffuseColor.rgb=vec3(.55)*(1.-.35*step(1.93,max(f.x,f.y)))+vec3(1.3,1.2,1.)*step(max(f.x*.25,f.y),.22);'),g,0,ALTV,0);c.castShadow=true;
      const ps=[];for(let x=-54;x<=54;x+=9)for(let z=-66;z<=66;z+=9){const e_=(Math.abs(x)/(a*u))**2.9+(Math.abs(z)/(b*u))**2.9;if(e_>.92||e_<.55)continue;if(perto(g.position.x+x,g.position.z+z)>4.1)ps.push([x,z])}
      const m=new T.InstancedMesh(new T.CylinderGeometry(.42,.42,ALTV+2,16),concreto,ps.length);ps.forEach(([x,z],q)=>m.setMatrixAt(q,M.makeTranslation(x,ALTV/2-1,z)));m.castShadow=m.receiveShadow=true;g.add(m);
      // paredes do térreo, abertas só onde a pista entra e sai; verga e letreiro sobre cada porta
      const par=ripas(A,B,1.6,1),E2=sup(a*u,b*u,2.9,360),vao=E2.map(([x,z])=>perto(g.position.x+x,g.position.z+z)<4.3),ge=[],gv=[];
      for(let q=0;q<360;q++){const[p0,p1]=[E2[q],E2[(q+1)%360]],y=vao[q]||vao[(q+1)%360]?4.3:-1,t=new T.BufferGeometry(),l=q*.95;t.setAttribute('position',new T.Float32BufferAttribute([p0[0],y,p0[1],p0[0],ALTV,p0[1],p1[0],y,p1[1],p1[0],ALTV,p1[1]],3));t.setAttribute('uv',new T.Float32BufferAttribute([l,y+1,l,ALTV+1,l+.95,y+1,l+.95,ALTV+1],2));t.setIndex([0,1,2,2,1,3]);t.computeVertexNormals();ge.push(t)}
      mesh(mergeGeometries(ge),par,g);
      for(let q=0;q<360;q++)if(vao[q]!==vao[(q+359)%360]){const k=mesh(new T.BoxGeometry(.5,5.6,.5),std('#009e69',.45),g,E2[q][0],1.6,E2[q][1]);
        if(vao[q]){let e=q;while(vao[(e+1)%360])e++;const[x,z]=E2[((q+e)>>1)%360],an=Math.atan2(x/(a*u)**2,z/(b*u)**2);for(const s of[1,-1]){const o=mesh(new T.PlaneGeometry(7.4,1.1),std('#fff',.5,0,{map:letreiro(['ARENA CARIOCA 1'],1024,152,'#009e69','#fff',.74),emissive:'#ffffff',emissiveIntensity:.12}),g,x+Math.sin(an)*1.1*s,5.2,z+Math.cos(an)*1.1*s);o.rotation.y=an+(s<0?Math.PI:0);o.castShadow=false}}}
      // quadra no maior espaço livre do interior
      let mq=[0,0,0],mn=1e9;for(let x=-36;x<=36;x+=3)for(let z=-50;z<=50;z+=3){let d=1e9;for(const ox of[-8.5,0,8.5])for(const oz of[-15,-7,0,7,15]){if((Math.abs(x+ox)/(a*u))**2.9+(Math.abs(z+oz)/(b*u))**2.9>.8)d=-1;else d=Math.min(d,perto(g.position.x+x+ox,g.position.z+z+oz))}if(d>4.6&&d<mn){mn=d;mq=[x,z,d]}}
      if(mq[2]>3.6){const q=mesh(new T.PlaneGeometry(15,28).rotateX(-Math.PI/2),std('#fff',.35,0,{map:folha(600,1120,x=>{x.fillStyle='#b9804a';x.fillRect(0,0,600,1120);for(let i=0;i<50;i++){x.fillStyle=`rgba(60,30,10,${.04+hash(i,3)*.08})`;x.fillRect(i*12,0,1.5,1120)}x.strokeStyle='#fff';x.lineWidth=5;x.strokeRect(12,12,576,1096);x.beginPath();x.moveTo(12,560);x.lineTo(588,560);x.stroke();x.beginPath();x.arc(300,560,72,0,7);x.stroke();for(const s of[0,1]){x.save();if(s){x.translate(600,1120);x.rotate(Math.PI)}x.strokeRect(202,12,196,232);x.beginPath();x.arc(300,244,72,0,7);x.stroke();x.beginPath();x.arc(300,64,268,.1,Math.PI-.1);x.stroke();x.restore()}})}),g,mq[0],alt(g.position.x+mq[0],g.position.z+mq[1])-2.5+.12,mq[1]);q.castShadow=false;
        for(const s of[-1,1]){const h=new T.Group();h.position.set(mq[0],q.position.y,mq[1]+s*13);g.add(h);mesh(new T.CylinderGeometry(.09,.12,3.2,10),std('#2b3338',.5),h,0,1.6,s*1.2);mesh(new T.BoxGeometry(.12,.12,1.3),std('#2b3338',.5),h,0,3.2,s*.6);mesh(new T.BoxGeometry(1.8,1.05,.05),std('#f4f6f6',.3),h,0,3.45,0);const ar=mesh(new T.TorusGeometry(.225,.02,8,24).rotateX(Math.PI/2),std('#e2511f',.5),h,0,3.05,-s*.27)}}
      }});
  {const g=lugar('farma'),a=60*u,b0=-72*u,b1=76*u,c=26*u,e=[[-a+c,b0],[-a,b0+c],[-a,b1-c],[-a+c,b1],[a-c,b1],[a,b1-c],[a,b0+c],[a-c,b0]];mesh(prisma(e,-1,20),ripas('.52,.55,.57','.33,.37,.40',3.2),g);mesh(prisma(e.map(p=>[p[0]*1.06,p[1]*1.06]),19,3),std('#e9ecec',.5,0,{side:T.DoubleSide}),g);const t=mesh(new T.CylinderGeometry(a*.55,a*1.1,8,8,1).rotateY(Math.PI/8),teto,g,0,25,0);t.scale.z=1.2;mesh(new T.BoxGeometry(40*u,16,34*u),vidro,g,0,7,90*u);nomeia('farma','FARMASI ARENA',31)}
  {const g=lugar('lenk'),e=sup(50*u,55*u,4),f=[[-20*u,-40*u],[20*u,-40*u],[20*u,40*u],[-20*u,40*u]];mesh(prisma(e,-1,15,.04),ripas('.60,.60,.58','.36,.38,.38',2.4),g);mesh(tampa(e,14,1.04,f),teto,g);mesh(prisma(f,0,14),concreto,g).material.side=T.DoubleSide;nomeia('lenk','PARQUE AQUÁTICO MARIA LENK',17)}
  for(const[k,w,h,a]of[['ibc',118,220,21],['mpc',56,100,42],['sub',24,70,8]]){const g=lugar(k);mesh(prisma([[-w/2,-h/2],[-w/2,h/2],[w/2,h/2],[w/2,-h/2]].map(p=>[p[0]*u,p[1]*u]),-1,a+1),k==='mpc'?fach:ripas('.62,.62,.60','.42,.43,.43',4),g);mesh(tampa([[-w/2,-h/2],[-w/2,h/2],[w/2,h/2],[w/2,-h/2]].map(p=>[p[0]*u,p[1]*u]),a),teto,g)}

  /* guarda-corpo da passarela da Via Olímpica, onde o piso sobe */
  {const gs=[];for(const l of[-3.35,3.35]){let ant=null;for(let s=0;s<=700;s+=4){const p=ponto(s,l,new T.Vector3());if(p.y<4.6||perto(p.x,p.z)<3.1){ant=null;continue}if(ant){const d=ant.distanceTo(p),g=new T.BoxGeometry(d+.05,1.15,.14);g.applyMatrix4(M.makeBasis(V.subVectors(p,ant).normalize().clone(),UPV,new T.Vector3().crossVectors(V,UPV).normalize()));g.translate((p.x+ant.x)/2,(p.y+ant.y)/2+.5,(p.z+ant.z)/2);gs.push(g)}ant=p.clone()}}if(gs.length)mesh(mergeGeometries(gs),concreto,S)}

  /* árvores e palmeiras */
  const tCopa=folha(256,256,x=>{for(let i=0;i<620;i++){const a=hash(i,1)*6.283,r=Math.sqrt(hash(i,2))*112,g=70+hash(i,3)*75;x.fillStyle=`rgb(${g*.62|0},${g|0},${g*.30|0})`;x.save();x.translate(128+Math.cos(a)*r,128+Math.sin(a)*r);x.rotate(hash(i,4)*6.28);x.beginPath();x.ellipse(0,0,11,4.6,0,0,7);x.fill();x.restore()}});
  const tPalma=folha(128,512,x=>{x.strokeStyle='#8a8a4a';x.lineWidth=5;x.beginPath();x.moveTo(64,512);x.lineTo(64,10);x.stroke();for(let y=500;y>8;y-=7)for(const s of[-1,1]){const l=58*Math.sin(Math.min(1,(y+20)/190)*1.57)*(y>430?(512-y)/82:1),g=86+hash(y,s+3)*60;x.strokeStyle=`rgb(${g*.62|0},${g|0},${g*.34|0})`;x.lineWidth=4.4;x.beginPath();x.moveTo(64,y);x.lineTo(64+s*l,y-26);x.stroke()}});
  const vento=m=>{m.onBeforeCompile=h=>{h.uniforms.tp=TEMPO;h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nuniform float tp;').replace('#include <begin_vertex>','#include <begin_vertex>\n{float q=instanceMatrix[3].x*.3+position.y*1.5;transformed.xz+=vec2(sin(tp*1.3+q),cos(tp*1.1+q*1.3))*.012*max(0.,position.y-.45)*(1.+position.x*.5);}')};return m};
  const mCopa=vento(std('#fff',.9,0,{map:tCopa,alphaTest:.45,side:T.DoubleSide})),mPalma=vento(std('#fff',.75,0,{map:tPalma,alphaTest:.35,side:T.DoubleSide})),mTr=std('#6e5b49',.95),mTp=std('#9a8f80',.95);
  const gCopa=()=>{const l=[];for(let i=0;i<17;i++){const a=hash(i,11)*6.28,b=Math.acos(1-1.55*hash(i,12)),r=.27*(.55+.5*hash(i,13)),c=new T.Vector3(Math.cos(a)*Math.sin(b)*r*1.25,.70+Math.cos(b)*r*.85,Math.sin(a)*Math.sin(b)*r*1.25),g=new T.PlaneGeometry(.44,.40).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(hash(i,14)*3-1.5,hash(i,15)*6.28,hash(i,16)*6.28))).translate(c.x,c.y,c.z);const p=g.attributes.position,n=g.attributes.normal;for(let k=0;k<4;k++){V.set(p.getX(k),(p.getY(k)-.58)*1.15,p.getZ(k)).normalize();n.setXYZ(k,V.x,V.y,V.z)}l.push(g)}return mergeGeometries(l)};
  const gPalma=()=>{const l=[];for(let i=0;i<15;i++){const a=i*2.4,el=.95-i*.095,g=new T.PlaneGeometry(.085,.46,1,7).translate(0,.23,0),p=g.attributes.position,n=g.attributes.normal;for(let k=0;k<p.count;k++){const y=p.getY(k)/.46,x=p.getX(k),r=.44*(y*Math.cos(el*.8)+.1*y),h=.44*(Math.sin(el)*y-.62*y*y)-Math.abs(x)*.35;p.setXYZ(k,Math.cos(a)*r-Math.sin(a)*x,.955+h,Math.sin(a)*r+Math.cos(a)*x);V.set(Math.cos(a)*.4*y,1,Math.sin(a)*.4*y).normalize();n.setXYZ(k,V.x,V.y,V.z)}l.push(g)}return mergeGeometries(l)};
  {const todas=P.arv.filter(([x,y])=>!(Math.abs(x-P.loc.ar1[0])<62&&Math.abs(y-P.loc.ar1[1])<74)).slice(0,movel?800:1150),pa=todas.filter((_,i)=>hash(i,31)<.38),ar=todas.filter((_,i)=>hash(i,31)>=.38);
   const planta=(l,gt,mt,gf,mf,h0,h1,ach)=>{const t=new T.InstancedMesh(gt,mt,l.length),f=new T.InstancedMesh(gf,mf,l.length);l.forEach(([x,y],i)=>{const h=h0+hash(i,21)*(h1-h0),w=h*ach*(.85+hash(i,22)*.3);M.compose(V.set(x,alt(x,-y)-.1,-y),Q.setFromAxisAngle(UPV,hash(i,23)*6.28),E.set(w,h,w));t.setMatrixAt(i,M);f.setMatrixAt(i,M);f.setColorAt(i,C.setHSL(.22+hash(i,24)*.06,.25,.72+hash(i,25)*.25))});for(const m of[t,f]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;S.add(m)}f.receiveShadow=false};
   planta(ar,new T.CylinderGeometry(.018,.034,.62,7).translate(0,.3,0),mTr,gCopa(),mCopa,5.5,9.5,1);planta(pa,new T.CylinderGeometry(.014,.023,.96,8).translate(0,.48,0),mTp,gPalma(),mPalma,8,13,.85)}

  /* postes, placas de quilômetro, pórtico e público */
  {const l=[];for(let s=18;s<VOLTA;s+=42){const d=new T.Vector3(),p=ponto(s,(s/42|0)%2?4.7:-4.7,new T.Vector3(),d);if(perto(p.x,p.z)>4.1&&!(Math.abs(p.x-P.loc.ar1[0])<58&&Math.abs(p.z+P.loc.ar1[1])<72))l.push([p,Math.atan2(-d.z,d.x)+((s/42|0)%2?Math.PI/2:-Math.PI/2)])}
   const g=mergeGeometries([new T.CylinderGeometry(.05,.09,7,8).translate(0,3.5,0),new T.BoxGeometry(1.5,.07,.10).translate(.7,7,0),new T.BoxGeometry(.6,.09,.26).translate(1.3,6.95,0)]),m=new T.InstancedMesh(g,std('#59636a',.5,.5),l.length);l.forEach(([p,a],i)=>m.setMatrixAt(i,M.compose(p,Q.setFromAxisAngle(UPV,a),E.set(1,1,1))));m.castShadow=true;m.frustumCulled=false;S.add(m)}
  const olha=(o,s,l)=>{const d=new T.Vector3();ponto(s,l,o.position,d);o.rotation.y=Math.atan2(-d.x,-d.z);return o};   // +z do objeto fica virado para quem chega
  for(let k=1;k<5;k++){const g=olha(new T.Group(),k*1000,4.2);S.add(g);mesh(new T.BoxGeometry(1.3,2.6,.12),std('#0b3d2b',.5),g,0,1.3,0);for(const s of[1,-1]){const q=mesh(new T.PlaneGeometry(1.2,2.4),std('#fff',.5,0,{map:letreiro([String(k),'KM'],256,512,'#009e69','#fff',.8)}),g,0,1.3,s*.07);q.rotation.y=s>0?0:Math.PI}}
  {const g=olha(new T.Group(),0,0);S.add(g);const v=std('#009e69',.45);for(const s of[-1,1]){mesh(new T.BoxGeometry(.7,5.4,.7),v,g,s*3.9,2.7,0)}mesh(new T.BoxGeometry(8.5,1.3,.72),v,g,0,5.6,0);
   for(const s of[1,-1]){const q=mesh(new T.PlaneGeometry(8.3,1.2),std('#fff',.5,0,{map:letreiro(s>0?['CHEGADA','PARQUE OLÍMPICO · RIO DE JANEIRO/RJ']:['LARGADA','PARQUE OLÍMPICO · RIO DE JANEIRO/RJ'],1400,202,'#009e69','#fff',.8)}),g,0,5.6,s*.37);q.rotation.y=s>0?0:Math.PI}
   const l=mesh(new T.PlaneGeometry(5.6,.5).rotateX(-Math.PI/2),std('#fff',.7,0,{map:folha(224,20,x=>{for(let i=0;i<28;i++)for(let j=0;j<2;j++){x.fillStyle=(i+j)%2?'#111':'#fff';x.fillRect(i*8,j*10,8,10)}}),polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}),g,0,.05,0);l.castShadow=false}
  {const ROUPA=['#d8402f','#f2c230','#1f6fb5','#ffffff','#1b2126','#2f9e5f','#ef7d2d','#8d4fa0'],mt=std('#fff',.85,0,{vertexColors:true,side:T.DoubleSide});mt.onBeforeCompile=h=>{h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nattribute float tg;').replace('#include <color_vertex>','vColor.rgb=color.rgb;\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb*=mix(vec3(1.),instanceColor.rgb,tg);\n#endif')};
   const l=[];for(let i=0;i<64;i++)l.push([(hash(i,41)-.5)*70,(i%2?1:-1)*(4.4+hash(i,42)*2.6)]);for(const c of[1000,2000,3000,4000,620,2620,3350])for(let i=0;i<9;i++)l.push([c+(hash(i+c,43)-.5)*26,(i%2?1:-1)*(4.3+hash(i+c,44)*2)]);
   GENTE.pe.forEach((c,q)=>{const k=l.filter((_,i)=>i%4===q).map(([s,a])=>{const p=ponto(s,a,new T.Vector3()),o=ponto(s,0,new T.Vector3());return[p,Math.atan2(-(o.x-p.x),-(o.z-p.z))]}).filter(([p])=>perto(p.x,p.z)>3.4),m=new T.InstancedMesh(pessoaGeo(c),mt,k.length);k.forEach(([p,a],i)=>{const s=.92+hash(i,q)*.13;m.setMatrixAt(i,M.compose(p,Q.setFromAxisAngle(UPV,a+(hash(i,q+5)-.5)*.7),E.set(s,s,s)));m.setColorAt(i,C.set(ROUPA[Math.floor(hash(i,q+7)*8)]))});m.castShadow=true;m.frustumCulled=false;S.add(m)})}

  /* corredor */
  const gr=new T.Group();S.add(gr);const corpos={};let gen='m';for(const k of['m','f']){const q=new T.Group();gr.add(q);corpos[k]=makeBody(0,q,k);q.visible=k==='m'}
  const pose=corre(corpos);
  const pos=new T.Vector3(),dir=new T.Vector3(),cp=new T.Vector3(),ca=new T.Vector3(),alvo=new T.Vector3(),des=new T.Vector3(),mira=new T.Vector3();let fase=0,novo=true,modo=0,rumo=null,lento=0,quadros=0;
  let area=null;function tam(a){if(a)area=a;const r=cv.getBoundingClientRect(),w=Math.max(2,r.width),h=Math.max(2,r.height);R.setPixelRatio(pr);R.setSize(w,h,false);cam.aspect=w/h;const[t,b]=area||[0,h],l=Math.max(60,b-t);cam.fov=clamp(2*Math.atan(Math.tan(.38)*h/l)*180/Math.PI,48,84);cam.setViewOffset(w,h,0,h/2-(t+b)/2-l*.02,w,h);cam.updateProjectionMatrix()}
  return{
    volta:VOLTA,ele:P.z,tam,traco:P.q,
    genero(g){gen=g==='f'?'f':'m';for(const k in corpos)corpos[k].g.visible=k===gen},
    camera(){modo=(modo+1)%4;novo=true;return['Atrás','Lado','Drone','Frente'][modo]},
    zera(){novo=true;rumo=null},
    quadro(s,v,dt,real=dt){
      TEMPO.value+=real;ponto(s,.9,pos,dir);const a=Math.atan2(-dir.z,dir.x);if(rumo===null)rumo=a;let da=((a-rumo+Math.PI*3)%(2*Math.PI))-Math.PI;rumo+=novo?da:da*Math.min(1,dt*4);
      const ms=v/3.6,cad=v<.3?0:v<7?1.55+ms*.15:2.45+ms*.11;fase=(fase+Math.min(dt,.2)*cad/2)%1;gr.position.copy(pos);gr.rotation.y=rumo+Math.PI;pose(gen,fase,v);
      const fx=Math.cos(rumo),fz=-Math.sin(rumo),rx=-fz,rz=fx,som=Math.hypot(pos.x-P.loc.ar1[0],pos.z+P.loc.ar1[1])<84,
        [tr,la,al,fr]=[[-5.4,.5,2.35,5],[-.7,2.9,1.35,.9],[-15,6,som?8.5:16,14],[5.2,-1.1,1.7,-1]][modo];
      des.set(pos.x+fx*tr+rx*la,0,pos.z+fz*tr+rz*la);des.y=Math.max(alt(des.x,des.z)+.9,pos.y+al);mira.set(pos.x+fx*fr,pos.y+(modo===2?0:1.15),pos.z+fz*fr);const k=novo?1:1-Math.exp(-dt*(modo===2?2.2:7));cp.lerp(des,k);ca.lerp(mira,novo?1:1-Math.exp(-dt*9));novo=false;
      cam.position.copy(cp);cam.lookAt(ca);ceuM.position.set(cp.x,0,cp.z);sol.target.position.copy(pos).addScaledVector(dir,14);sol.position.copy(sol.target.position).addScaledVector(SUN,130);
      for(const p of placas){const d=p.position.distanceTo(cp);p.material.opacity=clamp((620-d)/200)*clamp((d-45)/30);p.visible=p.material.opacity>.01}
      R.render(S,cam);
      if(++quadros>20&&real>0){lento+=((real>.042?1:-1)-lento)*.03;if(lento>.75&&pr>.7){pr=Math.max(.7,pr*.8);lento=0;tam()}}
    },
    info:()=>({tri:R.info.render.triangles,ch:R.info.render.calls,pr})
  };
}

/* corrida: pose calculada a cada quadro sobre o esqueleto. O corpo olha para -x; as pernas e os braços são resolvidos por cinemática inversa */
function corre(corpos){
  const A=new T.Vector3(),B=new T.Vector3(),fm=new T.Matrix4(),kn=new T.Vector3(),ank=new T.Vector3(),el=new T.Vector3(),wr=new T.Vector3(),KN=new T.Vector3(),TOE=new T.Vector3(),hd=new T.Vector3(),BAIXO=new T.Vector3(0,-1,0),W=new T.Vector3();
  const sm=x=>x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t,curva=(k,p)=>{p=((p%1)+1)%1;const n=k.length,u=p*n,i=u|0,t=u-i,g=j=>k[(i+j+n)%n];return cr(g(-1),g(0),g(1),g(2),t)};
  // uma passada em 10 tempos: 0 é o pé tocando o chão à frente. Pé à frente do quadril, altura do tornozelo e ângulo da ponta
  const PX=[.30,.10,-.14,-.36,-.50,-.50,-.30,.06,.36,.42],PY=[.0,0,0,.03,.16,.36,.44,.33,.16,.05],PA=[.18,0,-.05,-.55,-1.0,-1.05,-.65,-.15,.18,.28];
  return(gen,f,v)=>{
    const c=corpos[gen],kd=c.kd,j=kd.j,BM=c.bones,mv=clamp(v/3),am=mv*mix(.55,1.12,clamp((v-4)/12)),L=kd.th+kd.sh,tz=.085,bal=Math.cos(f*4*Math.PI+.6);
    const hy=tz+L*mix(.985,.925,mv)+mv*bal*-.022,inc=mix(.0,.10,mv)+.03*clamp((v-8)/10),gi=Math.sin(f*2*Math.PI+.5)*mv;
    let prev=null;const seg=(n,o,a,g)=>{const m=BM[BI[n]].matrixWorld;if(prev)A.copy(o).applyMatrix4(prev);else A.set(0,hy,0);m.makeRotationZ(a).multiply(fm.makeRotationY(g));B.copy(o).applyMatrix4(m);m.setPosition(A.x-B.x,A.y-B.y,A.z-B.z);prev=m;return m};
    const pe=seg('pel',kd.mid,inc*.5,gi*.13);seg('sp1',j.s1,inc*.8,gi*.03);seg('sp2',j.s2,inc,-gi*.08);const che=seg('che',j.s3,inc*1.05,-gi*.2);seg('neck',j.neck,inc*.5,-gi*.06);c.hg.matrix.copy(seg('head',j.head,inc*.1,0));
    const set=(n,o,y,r)=>BM[BI[n]].matrixWorld.multiplyMatrices(FM(o,y,r,fm),c.inv[n]);
    for(const[q,z,ph]of[['L',1,f],['R',-1,f+.5]]){
      const hp=j['hip'+q].clone().applyMatrix4(pe),fx=curva(PX,ph)*am*L*1.12,ly=Math.max(0,curva(PY,ph))*am*L*.95,an=curva(PA,ph)*mv;
      ank.set(-fx,tz+ly,z*mix(.085,.05,mv));W.subVectors(ank,hp);const mxl=L*.995;if(W.length()>mxl)ank.copy(hp).addScaledVector(W.normalize(),mxl);
      KN.set(-1,.25,z*.06);ik(hp,ank,kd.th,kd.sh,KN,kn);set('th'+q,hp,sub(kn,hp),ZAX);set('sh'+q,kn,sub(ank,kn),ZAX);TOE.set(-Math.cos(an),Math.sin(an)-.30,z*.10);set('foot'+q,ank,TOE,ZAX);
      const cla=BM[BI['cla'+q]].matrixWorld.copy(che),sh=j['sho'+q].clone().applyMatrix4(cla),sw=-Math.cos(f*2*Math.PI+(z>0?0:Math.PI)-.35)*mv,a=mix(.05,-.22,mv)+sw*.62*am,bd=mix(.25,1.62,mv)+sw*.28*mv;
      // a>0: braço para a frente (-x)
      el.set(-Math.sin(a),-Math.cos(a),z*mix(.10,.20,mv)).normalize().multiplyScalar(kd.ua).add(sh);const b=a+bd;wr.set(-Math.sin(b),-Math.cos(b),-z*mix(-.02,.20+.12*Math.max(0,sw),mv)).normalize().multiplyScalar(kd.fa).add(el);
      const uu=sub(el,sh),ff=sub(wr,el),h=uu.clone().cross(ff).normalize();set('ua'+q,sh,uu,h);set('fa'+q,el,ff,h);const k=BAIXO.clone();if(Math.abs(ff.clone().normalize().y)>.8)k.set(1,0,0);set('fb'+q,wr,ff,k);hd.copy(ff).normalize();A.copy(wr).addScaledVector(hd,kd.hd);set('hand'+q,A,hd,k);
    }
  }}
