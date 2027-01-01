// Parque Olímpico em 3D, sobre o motor gráfico do Raia Virtual (motor.js): mesma luz, céu, água, folhagem, fachadas, público e acabamento de imagem.
import {T,cfg,hq,canvas,R,scene as S,cam,sun,SUN,sky,water,clima,NOISE,b64,std,mesh,hash,leafTex,crownGeo,REL,ROUPA,pessoaGeo,genteMat,TORCE,POSES,leafMat,palmGeo,predioMat,montaComp,poePr,lePr,leComp,leCompK,clamp,ceuLuz} from './motor.js';
import {ik,FM,sub,ZAX,BI,makeBody} from './base.js';
import {fazArena} from './arena.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import GENTE from './gente.js';
import P from '../parque.js';

const [X0,X1,Y0,Y1]=P.cx,RELV=b64(P.rel),TP=5,N=P.q.length,VOLTA=5000,PS=VOLTA/N;
const alt=(x,z)=>{const a=clamp((x-X0)/TP,0,P.tw-1.001),b=clamp((Y1+z)/TP,0,P.th-1.001),i=a|0,j=b|0,f=a-i,g=b-j,h=(i,j)=>RELV[j*P.tw+i]/12-2;return(h(i,j)*(1-f)+h(i+1,j)*f)*(1-g)+(h(i,j+1)*(1-f)+h(i+1,j+1)*f)*g};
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

export function criaCena(){
  const TEMPO={value:0};clima(true);water.position.y=-.55;water.material.uniforms.mg.value=0;
  const folha=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
  /* chão: uma malha de perto com relevo e outra plana ao longe, com o mesmo material */
  const carrega=(u,f)=>{const t=new T.TextureLoader().load(u);t.colorSpace=T.NoColorSpace;t.anisotropy=8;if(f){t.generateMipmaps=false;t.minFilter=T.LinearFilter}return t};
  const chaoU={m1:{value:carrega(P.m1)},m2:{value:carrega(P.m2,1)},m3:{value:carrega(P.m3)},m4:{value:carrega(P.m4)},cx:{value:new T.Vector4(...P.cx)},lg:{value:new T.Vector4(...P.longe)},tp:TEMPO};
  const chao=pinta({r:.95,},`
   vec2 w=vec2(wp.x,-wp.z);dC=distance(wp,cameraPosition);float f1=1.-smoothstep(12.,70.,dC),f2=1.-smoothstep(60.,420.,dC);
   vec2 u=(w-cx.xz)/(cx.yw-cx.xz),v=(w-lg.xz)/(lg.yw-lg.xz);vec2 dd=min(u,1.-u);float gr,pc,ag,ru=0.,qd=0.,sd=30.;
   if(min(dd.x,dd.y)>.001){vec3 a=texture2D(m1,u).rgb,c=texture2D(m4,u).rgb;gr=a.r;pc=a.g;ag=a.b;ru=c.r;qd=c.g;sd=texture2D(m2,u).r*8.;}
   else{vec2 e=min(v,1.-v);if(min(e.x,e.y)>.0){vec3 a=texture2D(m3,v).rgb;gr=a.r;pc=0.;ag=a.b;}else{gr=.8;pc=0.;ag=step(v.y,.0);}}
   float n1=fbm(w*.045),n2=vn(w*2.3),n3=vn(w*9.),n4=vn(w*31.);
   float big=fbm(w*.006);vec3 gra=mix(vec3(.10,.17,.035),vec3(.20,.25,.07),fbm(w*.2))*(.7+.6*mix(.5,fbm(w*2.7),f2));gra*=mix(1.,.62+.76*n4*(.5+n3),f1);
   vec3 sol_=mix(vec3(.36,.33,.28),vec3(.15,.20,.05),smoothstep(.36,.60,n1+.12*(n2-.5)))*(.7+.6*big);sol_*=mix(1.,.75+.5*n3,f2)*mix(1.,.8+.4*n4,f1);
   vec2 j=abs(fract(w/vec2(3.,3.))-.5)*3.;float jt=(1.-smoothstep(.0,.035,1.5-max(j.x,j.y)))*f2;vec3 pra=vec3(.43,.415,.385)*(.86+.28*n1)*(1.-.4*jt)*mix(1.,.9+.2*n4,f1);
   {vec2 ar=abs(w-vec2(${P.loc.ar1[0].toFixed(1)},${P.loc.ar1[1].toFixed(1)}))/vec2(${(49*P.u).toFixed(1)},${(60*P.u).toFixed(1)});float de=1.-smoothstep(.97,1.,pow(ar.x,2.9)+pow(ar.y,2.9));gr*=1.-de;ru*=1.-de;pc=max(pc,de);pra=mix(pra,vec3(.045,.048,.052)*(.9+.2*n1),de);}
   vec3 asf=vec3(.085,.088,.092)*(.8+.4*n1)*mix(1.,.7+.6*n4,f1);
   vec3 c=mix(sol_,gra,smoothstep(.35,.65,gr));c=mix(c,pra,smoothstep(.35,.65,pc));c=mix(c,asf,smoothstep(.35,.6,ru));c=mix(c,vec3(.035,.17,.15),smoothstep(.4,.6,qd));
   float aa=max(fwidth(sd),.01),pista=1.-smoothstep(3.-aa,3.+aa,sd);vec3 pi_=vec3(.105,.11,.118)*(.88+.24*n1)*mix(1.,.72+.56*n4,f1);
   c=mix(c,c*.72,(1.-smoothstep(3.,3.9,sd))*.6);c=mix(c,pi_,pista);float li=smoothstep(2.62-aa,2.62+aa,sd)*(1.-smoothstep(2.8-aa,2.8+aa,sd));c=mix(c,vec3(.72)*(.85+.3*n3),li*min(1.,.18/aa));
   fr=mix(.95,.82,pista);agK=ag;if(ag>.55)discard;c=mix(c,vec3(.11,.105,.09)*(.7+.6*vn(w*1.9)),smoothstep(.12,.5,ag));diffuseColor.rgb=c;`,chaoU,'uniform sampler2D m1,m2,m3,m4;uniform vec4 cx,lg;uniform float tp;float agK=0.,dC=0.;');
  {const g=new T.PlaneGeometry(X1-X0,Y1-Y0,P.tw-1,P.th-1).rotateX(-Math.PI/2).translate((X0+X1)/2,0,-(Y0+Y1)/2),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=i%P.tw,b=i/P.tw|0,e=clamp(Math.min(a,b,P.tw-1-a,P.th-1-b)/8);p.setY(i,-.3*(1-e)+(RELV[i]/12-2)*e)}g.computeVertexNormals();const m=mesh(g,chao,S);m.castShadow=false;
   const B=13000,ps=[[-B,X0,-B,B],[X1,B,-B,B],[X0,X1,-B,Y0],[X0,X1,Y1,B]].map(([a,b,c,d])=>new T.PlaneGeometry(b-a,d-c).rotateX(-Math.PI/2).translate((a+b)/2,-.3,-(c+d)/2));mesh(mergeGeometries(ps),chao,S).castShadow=false}

  /* maciços da Tijuca e da Pedra Branca, em silhueta aproximada */
  {const na=260,nr=14,pos=[],id=[],ru=(a,b)=>{let s=0,q=1;for(let k=0;k<5;k++){const x=a*q,y=b*q,i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(i,j)=>hash(i*3.1+k*17,j*1.7+k*5);s+=(1-Math.abs(2*((h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v)-1))/q;q*=2}return s/1.94},
    amp=g=>{const b=(c,w)=>Math.exp(-((((g-c+540)%360-180)/w)**2));return 820*b(145,38)+560*b(185,22)+900*b(28,26)+620*b(70,24)+760*b(-16,5)+300*b(-2,10)};
   for(let i=0;i<=na;i++)for(let j=0;j<=nr;j++){const g=i/na*360,a=g*Math.PI/180,r=3900+j/nr*5200,e=Math.sin(Math.min(1,j/nr*1.25)*Math.PI/2)*(j===nr?.3:1),x=Math.cos(a)*r,z=-Math.sin(a)*r,h=amp(g)*e*(.32+.85*ru(x/1500+40,z/1500+40)**1.5);pos.push(x,h-14,z)}
   for(let i=0;i<na;i++)for(let j=0;j<nr;j++){const a=i*(nr+1)+j,b=a+nr+1;id.push(a,a+1,b,b,a+1,b+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(id);g.computeVertexNormals();
   const m=mesh(g,pinta({r:1,p:{side:T.DoubleSide}},`vec2 q=wp.xz;float dist=distance(wp,cameraPosition),ny=abs(normalize(cross(dFdx(wp),dFdy(wp))).y),big=fbm(q*.006),cp=pow(vn(q*.16),1.2)*1.2+vn(q*.41)*.6;
    vec3 mata=mix(vec3(.022,.055,.018),vec3(.075,.125,.036),mix(.45,cp*.6,smoothstep(3500.,500.,dist)))*(.72+.6*big);
    vec3 pedra=mix(vec3(.13,.125,.12),vec3(.30,.285,.265),fbm(vec2((q.x+q.y)*.018,wp.y*.006)))*(.75+.5*vn(vec2((q.x-q.y)*.06,wp.y*.008)));
    diffuseColor.rgb=mix(mata,pedra,smoothstep(.30,.52,1.-ny+.10*(fbm(q*.02)-.5))*smoothstep(90.,260.,wp.y));`),S);m.castShadow=m.receiveShadow=false}

  /* construções */
  const cores=['#e8e2d6','#d9d3c8','#f0ece4','#cdbfa9','#dfe3e4','#c9b9a6'],M=new T.Matrix4(),Q=new T.Quaternion(),UPV=new T.Vector3(0,1,0),V=new T.Vector3(),E=new T.Vector3(),C=new T.Color();
  {const l=[];P.pred.forEach(([x,y,w,h,a],i)=>{const d=perto(x,-y);if(d<Math.max(w,h)*.62+5)return;const vila=x>330&&y<860;l.push([x,y,w,h,a,vila?13:h*w>1400?16:24+hash(i,3)*26,alt(x,-y)-.5])});
   P.lon.forEach(([x,y],i)=>{const t=hash(i,5);l.push([x,y,13+hash(i,1)*16,13+hash(i,2)*14,hash(i,4)*.5,t>.72?34+hash(i,6)*38:t>.4?14+hash(i,6)*12:6+hash(i,6)*5,-.7])});
   const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1).translate(0,.5,0),predioMat(),l.length);l.forEach(([x,y,w,h,a,hh,b],i)=>{m.setMatrixAt(i,M.compose(V.set(x,b,-y),Q.setFromAxisAngle(UPV,a),E.set(w,hh,h)));m.setColorAt(i,C.set(cores[Math.floor(hash(i,9)*6)]))});m.geometry.setAttribute('sem',new T.InstancedBufferAttribute(new Float32Array(l.map((_,i)=>hash(i,12))),1));m.receiveShadow=true;m.frustumCulled=false;S.add(m)}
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
  const ALTV=12.5;let arena=null;
  [['ar1',49,60,31,'ARENA CARIOCA 1','.74,.76,.77','.56,.61,.64'],['ar2',42,51,26,'ARENA CARIOCA 2','.76,.75,.73','.60,.58,.53'],['ar3',41,54,26,'GINÁSIO ISABEL SALGADO','.73,.76,.77','.53,.60,.64']].forEach(([k,a,b,h,n,A,B],i)=>{const g=lugar(k),e=sup(a*u,b*u,2.9),y0=i?-1:ALTV;mesh(prisma(e,y0,h-y0,.03),ripas(A,B,1.6,1),g);mesh(tampa(e,h-.4,1.03),teto,g);nomeia(k,n,h+2.5);
    if(!i){ // a corrida passa por dentro da Arena 1: portas na parede externa
      const par=ripas(A,B,1.6,1),E2=sup(a*u,b*u,2.9,360),vao=E2.map(([x,z])=>perto(g.position.x+x,g.position.z+z)<4.3),ge=[];
      for(let q=0;q<360;q++){const[p0,p1]=[E2[q],E2[(q+1)%360]],y=vao[q]||vao[(q+1)%360]?4.6:-1,t=new T.BufferGeometry(),l=q*.95;t.setAttribute('position',new T.Float32BufferAttribute([p0[0],y,p0[1],p0[0],ALTV,p0[1],p1[0],y,p1[1],p1[0],ALTV,p1[1]],3));t.setAttribute('uv',new T.Float32BufferAttribute([l,y+1,l,ALTV+1,l+.95,y+1,l+.95,ALTV+1],2));t.setIndex([0,1,2,2,1,3]);t.computeVertexNormals();ge.push(t)}
      mesh(mergeGeometries(ge),par,g);
      for(let q=0;q<360;q++)if(vao[q]!==vao[(q+359)%360]){mesh(new T.BoxGeometry(.5,6.2,.5),std('#009e69',.45),g,E2[q][0],2.0,E2[q][1]);
        if(vao[q]){let e=q;while(vao[(e+1)%360])e++;const[x,z]=E2[((q+e)>>1)%360],an=Math.atan2(x/(a*u)**2,z/(b*u)**2);for(const s of[1,-1]){const o=mesh(new T.PlaneGeometry(7.4,1.15),std('#fff',.5,0,{map:letreiro([s>0?'ARENA CARIOCA 1':'ARENA CARIOCA 1 · SAÍDA'],1024,160,s>0?'#009e69':'#14315f','#fff',.74)}),g,x+Math.sin(an)*1.1*s,5.6,z+Math.cos(an)*1.1*s);o.rotation.y=an+(s<0?Math.PI:0);o.castShadow=false;o.layers.set(1)}}}
      arena=fazArena({cx:g.position.x,cz:g.position.z,a:a*u,b:b*u,perto,alt,letreiro,folha});
    }});
  {const g=lugar('farma'),a=60*u,b0=-72*u,b1=76*u,c=26*u,e=[[-a+c,b0],[-a,b0+c],[-a,b1-c],[-a+c,b1],[a-c,b1],[a,b1-c],[a,b0+c],[a-c,b0]];mesh(prisma(e,-1,20),ripas('.52,.55,.57','.33,.37,.40',3.2),g);mesh(prisma(e.map(p=>[p[0]*1.06,p[1]*1.06]),19,3),std('#e9ecec',.5,0,{side:T.DoubleSide}),g);const t=mesh(new T.CylinderGeometry(a*.55,a*1.1,8,8,1).rotateY(Math.PI/8),teto,g,0,25,0);t.scale.z=1.2;mesh(new T.BoxGeometry(40*u,16,34*u),vidro,g,0,7,90*u);nomeia('farma','FARMASI ARENA',31)}
  {const g=lugar('lenk'),e=sup(50*u,55*u,4),f=[[-20*u,-40*u],[20*u,-40*u],[20*u,40*u],[-20*u,40*u]];mesh(prisma(e,-1,15,.04),ripas('.60,.60,.58','.36,.38,.38',2.4),g);mesh(tampa(e,14,1.04,f),teto,g);mesh(prisma(f,0,14),concreto,g).material.side=T.DoubleSide;nomeia('lenk','PARQUE AQUÁTICO MARIA LENK',17)}
  for(const[k,w,h,a]of[['ibc',118,220,21],['mpc',56,100,42],['sub',24,70,8]]){const g=lugar(k);mesh(prisma([[-w/2,-h/2],[-w/2,h/2],[w/2,h/2],[w/2,-h/2]].map(p=>[p[0]*u,p[1]*u]),-1,a+1),k==='mpc'?vidro:ripas('.62,.62,.60','.42,.43,.43',4),g);mesh(tampa([[-w/2,-h/2],[-w/2,h/2],[w/2,h/2],[w/2,-h/2]].map(p=>[p[0]*u,p[1]*u]),a),teto,g)}

  /* guarda-corpo da passarela da Via Olímpica, onde o piso sobe */
  {const gs=[];for(const l of[-3.35,3.35]){let ant=null;for(let s=0;s<=700;s+=4){const p=ponto(s,l,new T.Vector3());if(p.y<4.6||perto(p.x,p.z)<3.1){ant=null;continue}if(ant){const d=ant.distanceTo(p),g=new T.BoxGeometry(d+.05,1.15,.14);g.applyMatrix4(M.makeBasis(V.subVectors(p,ant).normalize().clone(),UPV,new T.Vector3().crossVectors(V,UPV).normalize()));g.translate((p.x+ant.x)/2,(p.y+ant.y)/2+.5,(p.z+ant.z)/2);gs.push(g)}ant=p.clone()}}if(gs.length)mesh(mergeGeometries(gs),concreto,S)}

  /* vegetação do Raia Virtual: copas em tufos, amendoeiras, palmeiras e arbustos */
  {const na=(x,y)=>Math.abs(x-P.loc.ar1[0])<62&&Math.abs(y-P.loc.ar1[1])<74,todas=P.arv.filter(([x,y])=>!na(x,y)).map(([x,y],i)=>[x,alt(x,-y),-y,3.4+hash(i,21)*2.6,perto(x,-y)]),PL=todas.filter((_,i)=>hash(i,31)<.30),A=todas.filter((_,i)=>hash(i,31)>=.30);
   const add=(geo,mat,n,f,som=true)=>{const m=new T.InstancedMesh(geo,mat,n);for(let i=0;i<n;i++)f(i,m);m.frustumCulled=false;m.receiveShadow=true;m.castShadow=som;S.add(m);return m},lt=leafTex('folha'),pt=A.filter(e=>e[4]<70),lg=A.filter(e=>e[4]>=70),am=pt.filter((_,i)=>i%5<2),co=pt.filter((_,i)=>i%5>1),I=new T.Quaternion();
   for(const[li,ge,al]of[[co,crownGeo(84),1],[am,crownGeo(84,true),.8],[lg,crownGeo(20),1]])add(ge,leafMat(lt,{vertexColors:true}),li.length,(i,m)=>{const[x,y,z,q]=li[i],e=.82+hash(i,4)*.5;m.setMatrixAt(i,M.compose(V.set(x,y+q*(1.25+.25*al)*e,z),Q.setFromAxisAngle(UPV,i*2.4),E.set(q*1.15*e,q*(1.0+hash(i,1)*.3)*al*e,q*1.15*e)));m.setColorAt(i,C.setHSL(.205+hash(i,2)*.085,.26+hash(i,7)*.20,.34+hash(i,5)*.20))});
   add(new T.CylinderGeometry(.07,.12,1,7),std('#7d6a52',1),A.length,(i,m)=>{const[x,y,z,q]=A[i];m.setMatrixAt(i,M.compose(V.set(x,y+q*.6,z),I,E.set(q*.55,q*1.5,q*.55)))});
   add(crownGeo(22),leafMat(lt,{vertexColors:true}),pt.length*2,(i,m)=>{let[x,y,z]=pt[i>>1],a=hash(i,11)*6.28,r=1.5+hash(i,12)*3.5,e=.35+hash(i,13)*.5;x+=Math.cos(a)*r;z+=Math.sin(a)*r;if(perto(x,z)<5.4)e=0;m.setMatrixAt(i,M.compose(V.set(x,alt(x,z)+e*.35,z),Q.setFromAxisAngle(UPV,i),E.set(e*1.7,e,e*1.7)));m.setColorAt(i,C.setHSL(.20+hash(i,8)*.09,.30,.28+hash(i,9)*.20))},false).layers.set(2);
   add(palmGeo(),std('#55873a',.75,0,{side:T.DoubleSide}),PL.length,(i,m)=>{const[x,y,z]=PL[i],h=8+hash(i,3)*6;m.setMatrixAt(i,M.compose(V.set(x,y+h,z),Q.setFromAxisAngle(UPV,i),E.set(.8,.8,.8)))});
   add(new T.CylinderGeometry(.13,.22,1,8),std('#93806a',1),PL.length,(i,m)=>{const[x,y,z]=PL[i],h=8+hash(i,3)*6;m.setMatrixAt(i,M.compose(V.set(x,y+h/2,z),I,E.set(1,h,1)))});
   // gente caminhando perto da pista
   const and1='float w_=and.z+rel*.16,ps_=rel*5.2+and.z*9.;vec2 di_=normalize(and.xy+.001)*(cos(w_)<0.?-1.:1.);objectNormal=vec3(-objectNormal.z*di_.x-objectNormal.x*di_.y,objectNormal.y,-objectNormal.z*di_.y+objectNormal.x*di_.x);',and2='{float la_=position.x<0.?-1.:1.,s_=sin(ps_)*la_;if(position.y<.86)transformed.z+=s_*.27*(1.-position.y/.86);else if(abs(position.x)>.20)transformed.z-=s_*.10;if(abs(position.x)>.20&&position.y<1.36&&position.y>.62)transformed.z-=s_*.16*(1.36-position.y);vec3 q_=transformed;transformed=vec3(-q_.z*di_.x-q_.x*di_.y,q_.y+abs(cos(ps_))*.025,-q_.z*di_.y+q_.x*di_.x)+vec3(and.x*sin(w_),0.,and.y*sin(w_));}';
   const ru=[];for(let i=0;i<700&&ru.length<240;i++){const d=new T.Vector3(),p=ponto(hash(i,61)*VOLTA,(i%2?1:-1)*(9+hash(i,62)*22),new T.Vector3(),d),l=3+hash(i,63)*5,x0=d.x*l,z0=d.z*l;if(na(p.x,-p.z)||p.y<1||[-1,0,1].some(k=>perto(p.x+x0*k,p.z+z0*k)<5||Math.abs(alt(p.x+x0*k,p.z+z0*k)-p.y)>.12))continue;ru.push([p,x0,z0])}
   for(let k=0;k<4;k++){const l=ru.filter((_,i)=>i%4===k),ds=new Float32Array(l.length*3),g=pessoaGeo(GENTE.anda[k]);const m=add(g,genteMat(and2,'attribute vec3 and;',and1),l.length,(i,m)=>{const[p,x0,z0]=l[i];m.setMatrixAt(i,M.makeTranslation(p.x,p.y,p.z));m.setColorAt(i,C.set(ROUPA[Math.floor(hash(i,k+40)*8)]));ds.set([x0,z0,hash(i,k+70)*6.28],i*3)},false);g.setAttribute('and',new T.InstancedBufferAttribute(ds,3));m.layers.set(2)}}

  /* postes, placas de quilômetro, pórtico e público */
  {const l=[];for(let s=18;s<VOLTA;s+=42){const d=new T.Vector3(),p=ponto(s,(s/42|0)%2?4.7:-4.7,new T.Vector3(),d);if(perto(p.x,p.z)>4.1&&!(Math.abs(p.x-P.loc.ar1[0])<58&&Math.abs(p.z+P.loc.ar1[1])<72))l.push([p,Math.atan2(-d.z,d.x)+((s/42|0)%2?Math.PI/2:-Math.PI/2)])}
   const g=mergeGeometries([new T.CylinderGeometry(.05,.09,7,8).translate(0,3.5,0),new T.BoxGeometry(1.5,.07,.10).translate(.7,7,0),new T.BoxGeometry(.6,.09,.26).translate(1.3,6.95,0)]),m=new T.InstancedMesh(g,std('#59636a',.5,.5),l.length);l.forEach(([p,a],i)=>m.setMatrixAt(i,M.compose(p,Q.setFromAxisAngle(UPV,a),E.set(1,1,1))));m.castShadow=true;m.frustumCulled=false;S.add(m)}
  const olha=(o,s,l)=>{const d=new T.Vector3();ponto(s,l,o.position,d);o.rotation.y=Math.atan2(-d.x,-d.z);return o};   // +z do objeto fica virado para quem chega
  for(let k=1;k<5;k++){const g=olha(new T.Group(),k*1000,4.2);S.add(g);mesh(new T.BoxGeometry(1.3,2.6,.12),std('#0b3d2b',.5),g,0,1.3,0);for(const s of[1,-1]){const q=mesh(new T.PlaneGeometry(1.2,2.4),std('#fff',.5,0,{map:letreiro([String(k),'KM'],256,512,'#009e69','#fff',.8)}),g,0,1.3,s*.07);q.rotation.y=s>0?0:Math.PI}}
  {const g=olha(new T.Group(),0,0);S.add(g);const v=std('#009e69',.45);for(const s of[-1,1]){mesh(new T.BoxGeometry(.7,5.4,.7),v,g,s*3.9,2.7,0)}mesh(new T.BoxGeometry(8.5,1.3,.72),v,g,0,5.6,0);
   for(const s of[1,-1]){const q=mesh(new T.PlaneGeometry(8.3,1.2),std('#fff',.5,0,{map:letreiro(s>0?['CHEGADA','PARQUE OLÍMPICO · RIO DE JANEIRO/RJ']:['LARGADA','PARQUE OLÍMPICO · RIO DE JANEIRO/RJ'],1400,202,'#009e69','#fff',.8)}),g,0,5.6,s*.37);q.rotation.y=s>0?0:Math.PI}
   const l=mesh(new T.PlaneGeometry(5.6,.5).rotateX(-Math.PI/2),std('#fff',.7,0,{map:folha(224,20,x=>{for(let i=0;i<28;i++)for(let j=0;j<2;j++){x.fillStyle=(i+j)%2?'#111':'#fff';x.fillRect(i*8,j*10,8,10)}}),polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}),g,0,.05,0);l.castShadow=false}
  {const l=[];for(let i=0;i<90;i++)l.push([(hash(i,41)-.5)*90,(i%2?1:-1)*(4.5+hash(i,42)*3)]);for(const c of[1000,2000,4000,620,2620,3350,4600])for(let i=0;i<14;i++)l.push([c+(hash(i+c,43)-.5)*34,(i%2?1:-1)*(4.4+hash(i+c,44)*2.4)]);
   GENTE.pe.forEach((c,q)=>{const k=l.filter((_,i)=>i%4===q).map(([s,a])=>{const p=ponto(s,a,new T.Vector3()),o=ponto(s,0,new T.Vector3());return[p,Math.atan2(-(o.x-p.x),-(o.z-p.z))]}).filter(([p])=>perto(p.x,p.z)>3.6),m=new T.InstancedMesh(pessoaGeo(c),genteMat(TORCE(false,POSES.pe[q])),k.length);k.forEach(([p,a],i)=>{const s=.92+hash(i,q)*.13;m.setMatrixAt(i,M.compose(p,Q.setFromAxisAngle(UPV,a+(hash(i,q+5)-.5)*.7),E.set(s,s,s)));m.setColorAt(i,C.set(ROUPA[Math.floor(hash(i,q+7)*8)]))});m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.layers.set(1);S.add(m)})}
  /* corredor */
  const gr=new T.Group();S.add(gr);const corpos={};let gen='m';for(const k of['m','f']){const q=new T.Group();gr.add(q);corpos[k]=makeBody(0,q,k);q.visible=k==='m'}
  const pose=corre(corpos),luzA=new T.HemisphereLight('#f4f7ff','#8a8f96',0);S.add(luzA);
  const pos=new T.Vector3(),dir=new T.Vector3(),cp=new T.Vector3(),ca=new T.Vector3(),des=new T.Vector3(),mira=new T.Vector3();let fase=0,novo=true,modo='atras',rumo=null,area=null,lento=0,nq=0,dentroK=0,somb=0;
  const CAMS={atras:[-5.4,.5,2.35,5,1.15],lado:[-.7,3.1,1.35,.9,1.05],frente:[5.2,-1.1,1.7,-1,1.15],drone:[-15,6,16,14,0],olhos:[.16,0,1.60,9,1.35],menu:[12,-2.4,2.6,-9,1.7]};
  const larg=()=>canvas.clientWidth||innerWidth,alta=()=>canvas.clientHeight||innerHeight;
  function size(a){if(a)area=a;const w=larg(),h=alta(),pr=lePr();R.setPixelRatio(pr);R.setSize(w,h,false);water.material.uniforms.ul.value=hq()==='ultra'?1:0;hq()?cam.layers.enable(2):cam.layers.disable(2);
    if(hq()){if(!leComp()||leCompK()!==String(hq()))montaComp(w,h);const c=leComp();c.cor.uniforms.px.value.set(1/(w*pr),1/(h*pr));c.setPixelRatio(pr);c.setSize(w,h)}
    cam.aspect=w/h;const[t,b]=area||[0,h],l=Math.max(60,b-t);cam.fov=clamp(2*Math.atan(Math.tan(.36)*h/l)*180/Math.PI,w<h?58:46,84);area?cam.setViewOffset(w,h,0,h/2-(t+b)/2-l*.02,w,h):cam.clearViewOffset();cam.updateProjectionMatrix()}
  return{
    volta:VOLTA,tam:size,
    genero(g){gen=g==='f'?'f':'m';for(const k in corpos)corpos[k].g.visible=k===gen},
    camera(k){modo=k;novo=true},
    graficos(h){cfg.hi=h;size()},hora(h){cfg.hora=h;clima(true)},leGraf:()=>cfg.hi,
    zera(){novo=true;rumo=null},telao:(...a)=>arena.marca(...a),
    quadro(s,v,dt,real=dt){
      TEMPO.value+=real;REL.value=TEMPO.value;water.material.uniforms.time.value=TEMPO.value*.55;sky.material.uniforms.t.value=TEMPO.value;
      ponto(s,.9,pos,dir);const a=Math.atan2(-dir.z,dir.x);if(rumo===null)rumo=a;let da=((a-rumo+Math.PI*3)%(2*Math.PI))-Math.PI;rumo+=novo?da:da*Math.min(1,dt*4);
      const ms=v/3.6,cad=v<.3?0:v<7?1.55+ms*.15:2.45+ms*.11;fase=(fase+Math.min(dt,.2)*cad/2)%1;gr.position.copy(pos);gr.rotation.y=rumo+Math.PI;pose(gen,fase,v);corpos[gen].hg.visible=modo!=='olhos';
      const fx=Math.cos(rumo),fz=-Math.sin(rumo),rx=-fz,rz=fx,[tr,la,al0,fr,am]=CAMS[modo],la_=modo==='olhos'?0:la,al=al0;
      const so=arena.dentro(pos.x,pos.z,1.05);des.set(pos.x+fx*tr+rx*la_,0,pos.z+fz*tr+rz*la_);des.y=Math.max(alt(des.x,des.z)+.9,pos.y+al);if(modo==='drone'&&arena.dentro(des.x,des.z,1.5))des.y=pos.y+(arena.dentro(des.x,des.z,.5)&&arena.dentro(pos.x,pos.z,.5)?8:3.2);if(modo==='olhos'){des.y=pos.y+1.60+Math.abs(Math.sin(fase*6.283))*.035*Math.min(1,v/6)}
      mira.set(pos.x+fx*fr,pos.y+am,pos.z+fz*fr);const k=novo?1:1-Math.exp(-dt*(modo==='drone'?2.2:modo==='olhos'?40:7));cp.lerp(des,k);ca.lerp(mira,novo?1:1-Math.exp(-dt*9));
      cam.position.copy(cp);cam.lookAt(ca);sky.position.set(cp.x,0,cp.z);
      const den=arena.dentro(cp.x,cp.z,.97)?1:0;dentroK+=(den-dentroK)*(novo?1:1-Math.exp(-dt*2.5));novo=false;luzA.intensity=dentroK*1.55;S.environmentIntensity=.8-.45*dentroK;arena.G.visible=Math.hypot(cp.x-arena.G.position.x,cp.z-arena.G.position.z)<150;water.visible=!den;S.fog.near=160+dentroK*200;
      const d=cp.distanceTo(pos),q=clamp(d*1.15+12,24,62);if(Math.abs(q-somb)>somb*.18){somb=q;const c=sun.shadow.camera;c.left=c.bottom=-q;c.right=c.top=q;c.updateProjectionMatrix();sun.shadow.normalBias=.012+q*.0006}
      sun.target.position.copy(pos).addScaledVector(dir,modo==='frente'||modo==='menu'?-6:10);sun.position.copy(sun.target.position).addScaledVector(SUN,150);sun.target.updateMatrixWorld();
      for(const p of placas){const d=p.position.distanceTo(cp);p.material.opacity=clamp((620-d)/200)*clamp((d-60)/30)*(1-dentroK);p.visible=p.material.opacity>.01}
      const c=leComp();if(c?.cena){const u=c.cena.f.material.uniforms;u.foco.value=Math.max(8,d);u.am.value=modo==='frente'||modo==='lado'?.35*alta()*lePr()/900:0}
      if(c)c.cor.uniforms.tar.value=cfg.hora==='tarde'?1:0;if(c&&hq())c.render();else R.render(S,cam);
      if(document.visibilityState==='visible'&&real<.5){lento+=real;if(++nq===60){let r=null;if(lento/60>1/30){if(hq()){cfg.hi=cfg.hi==='ultra'?true:false;r=cfg.hi}else if(lePr()>.8)poePr(Math.max(.8,lePr()*.82));size()}nq=lento=0;if(r!==null)this.aoBaixar?.(r)}}
    },
    info:()=>({tri:R.info.render.triangles,ch:R.info.render.calls,pr:lePr(),hi:cfg.hi})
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
