// Interior da Arena Carioca 1, a partir de foto: quadra com borda azul, arquibancada em azul-claro e marinho, anel superior com verde, paredes marinho,
// cobertura em treliça branca e telão. A corrida entra e sai por túneis sob a arquibancada.
import {T,std,mesh,hash,clamp,cfg,scene,pessoaGeo,genteMat,TORCE,POSES,ROUPA} from './motor.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import GENTE from './gente.js';
export function fazArena({cx,cz,a,b,perto,alt,letreiro,folha}){
  const G=new T.Group();G.position.set(cx,0,cz);scene.add(G);const piso=alt(cx,cz),M=new T.Matrix4(),Q=new T.Quaternion(),UP=new T.Vector3(0,1,0),V=new T.Vector3(),E=new T.Vector3(),C=new T.Color();
  const EX=2.9,pt=(an,k)=>{const c=Math.cos(an),s=Math.sin(an),r=k/Math.pow(Math.pow(Math.abs(c)/a,EX)+Math.pow(Math.abs(s)/b,EX),1/EX);return[c*r,s*r]};
  const camada=o=>{o.traverse(q=>q.layers.set(1));return o};
  const q4=(l,p,c)=>{l.p.push(...p[0],...p[1],...p[2],...p[0],...p[2],...p[3]);for(let i=0;i<6;i++)l.c.push(c.r,c.g,c.b)},geo=l=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(l.p,3));g.setAttribute('color',new T.Float32BufferAttribute(l.c,3));g.computeVertexNormals();return g};
  /* arquibancadas: degraus em anel. Onde a pista passa, o degrau vira túnel: só fica o que está acima da cabeça do corredor */
  const NA=150,conc=new T.Color('#4a4d50'),esc=new T.Color('#34373a'),cla=new T.Color('#d9dad6'),tun=new T.Color('#5a5f64'),S={p:[],c:[]},cad=[[],[]],LIVRE=4.4;
  const anel=(k0,k1,y0,y1,n,qual)=>{for(let r=0;r<n;r++){const ka=k0+(k1-k0)*r/n,kb=k0+(k1-k0)*(r+1)/n,y=y0+(y1-y0)*r/(n-1),yb=y0+(y1-y0)*Math.max(0,r-1)/(n-1);
      for(let i=0;i<NA;i++){const t0=i/NA*6.28319,t1=(i+1)/NA*6.28319,A=pt(t0,ka),B=pt(t1,ka),D=pt(t0,kb),F=pt(t1,kb),mx=(A[0]+F[0])/2,mz=(A[1]+F[1])/2,d=perto(cx+mx,cz+mz),escada=i%15===0,Y=piso+y;
        const passa=d<4.3;if(passa&&y<LIVRE)continue;const cor=escada?cla:conc;
        q4(S,[[A[0],Y,A[1]],[D[0],Y,D[1]],[F[0],Y,F[1]],[B[0],Y,B[1]]],cor);                                            // piso do degrau
        const base=passa||d<6.5?Math.max(y-.5,y<LIVRE?0:LIVRE-.1):Math.min(yb-.05,y-.1);
        q4(S,[[A[0],piso+(r?base:qual?y-.9:0),A[1]],[A[0],Y,A[1]],[B[0],Y,B[1]],[B[0],piso+(r?base:qual?y-.9:0),B[1]]],escada?cla:esc);   // espelho
        if(d<9.5){const yb_=passa?LIVRE:0;for(const[p,q]of[[A,D],[B,F]])q4(S,[[p[0],piso+yb_,p[1]],[p[0],Y,p[1]],[q[0],Y,q[1]],[q[0],piso+yb_,q[1]]],tun);if(passa)q4(S,[[A[0],piso+LIVRE,A[1]],[B[0],piso+LIVRE,B[1]],[F[0],piso+LIVRE,F[1]],[D[0],piso+LIVRE,D[1]]],tun)}
        if(!escada){const lg=Math.hypot(B[0]-A[0],B[1]-A[1]),m=Math.max(1,Math.floor(lg/.56));for(let s=0;s<m;s++){const f=(s+.5)/m,x=A[0]+(B[0]-A[0])*f,z=A[1]+(B[1]-A[1])*f,kx=(D[0]-A[0])*.45,kz=(D[1]-A[1])*.45;cad[qual].push([x+kx,Y,z+kz,Math.atan2(-x/(a*a),-z/(b*b))])}}}}};
  anel(.60,.80,.9,7.2,15,0);anel(.855,.965,9.4,14.6,9,1);
  // laje e mureta clara do anel intermediário, com faixa colorida
  const faixa=(k,y0,y1,cor,lado=1)=>{for(let i=0;i<NA;i++){const A=pt(i/NA*6.28319,k),B=pt((i+1)/NA*6.28319,k);if(y0<LIVRE&&perto(cx+A[0],cz+A[1])<5)continue;q4(S,[[A[0],piso+y0,A[1]],[A[0],piso+y1,A[1]],[B[0],piso+y1,B[1]],[B[0],piso+y0,B[1]]],cor(i))}},
   laje=(k0,k1,y,cor)=>{for(let i=0;i<NA;i++){const t0=i/NA*6.28319,t1=(i+1)/NA*6.28319,A=pt(t0,k0),B=pt(t1,k0),D=pt(t0,k1),F=pt(t1,k1);q4(S,[[A[0],piso+y,A[1]],[D[0],piso+y,D[1]],[F[0],piso+y,F[1]],[B[0],piso+y,B[1]]],cor)}};
  const fx=['#f2c230','#2f9bd6','#2f9e5f','#ef7d2d','#e9ecec'].map(c=>new T.Color(c)),par=new T.Color('#e4e4e0'),mar=new T.Color('#16335c'),mar2=new T.Color('#12294a');
  laje(.80,.86,7.3,conc);laje(.835,.86,8.9,par);faixa(.86,7.3,8.9,()=>par);faixa(.835,8.3,8.9,i=>i%3?fx[i%5]:par);faixa(.835,8.9,9.5,()=>par);
  faixa(.968,-.5,25,i=>i%10===0?mar2:mar);
  {const m=mesh(geo(S),std('#fff',.85,0,{vertexColors:true,side:T.DoubleSide}),G);m.castShadow=false}
  // portas de saída acesas no fundo do anel
  {const l=[];for(let i=0;i<30;i++){if(i%3)continue;const t=(i+.5)/30*6.28319,A=pt(t,.858);l.push(new T.BoxGeometry(2,2.1,.1).applyMatrix4(M.makeRotationY(Math.atan2(A[0]/(a*a),A[1]/(b*b)))).translate(A[0]*.998,piso+8.35-1.05+.1,A[1]*.998))}mesh(mergeGeometries(l),std('#9aa3a8',.5,0,{emissive:'#cfd8dc',emissiveIntensity:.25}),G)}
  /* cadeiras */
  const gc=mergeGeometries([new T.BoxGeometry(.46,.07,.42).translate(0,.42,.0),new T.BoxGeometry(.46,.42,.06).rotateX(-.16).translate(0,.66,-.22)]);
  const TON=[['#39a7e0','#39a7e0','#39a7e0','#1c3f78','#1c3f78'],['#39a7e0','#39a7e0','#8cc63c','#8cc63c','#2f86c4']],leve=matchMedia('(pointer:coarse)').matches;
  cad.forEach((l0,k)=>{const l=leve?l0.filter((_,i)=>i%2===0):l0,m=new T.InstancedMesh(gc,std('#fff',.5),l.length);l.forEach(([x,y,z,r],i)=>{m.setMatrixAt(i,M.compose(V.set(x,y,z),Q.setFromAxisAngle(UP,r),E.set(leve?1.9:1,1,1)));m.setColorAt(i,C.set(TON[k][Math.floor(hash(i,k+3)*5)]))});m.receiveShadow=true;m.frustumCulled=false;G.add(m)});
  // torcida espalhada nos lugares da parte de baixo
  {const l=cad[0].filter((_,i)=>hash(i,77)<.085);GENTE.sentado.forEach((c,q)=>{const k=l.filter((_,i)=>i%6===q),m=new T.InstancedMesh(pessoaGeo(c),genteMat(TORCE(true,POSES.sentado[q])),k.length);k.forEach(([x,y,z,r],i)=>{m.setMatrixAt(i,M.compose(V.set(x,y+.02,z),Q.setFromAxisAngle(UP,r+Math.PI),E.set(1,1,1)));m.setColorAt(i,C.set(ROUPA[Math.floor(hash(i,q+50)*8)]))});m.frustumCulled=false;G.add(m)})}
  /* quadra: ao lado da pista, no maior vão livre do piso */
  let mq=null,mn=1e9;for(let x=-26;x<=26;x+=1)for(let z=-30;z<=30;z+=1.5){let ok=true,d=1e9;for(const ox of[-9.6,0,9.6])for(const oz of[-16.5,-8,0,8,16.5]){if(Math.pow(Math.abs(x+ox)/(a*.585),EX)+Math.pow(Math.abs(z+oz)/(b*.585),EX)>1){ok=false;break}d=Math.min(d,perto(cx+x+ox,cz+z+oz))}if(ok&&d>3.7){const k=Math.hypot(x,z);if(k<mn){mn=k;mq=[x,z]}}}
  const Y0=piso+.07;
  if(mq){const g=new T.Group();g.position.set(mq[0],Y0,mq[1]);G.add(g);
    const tx=folha(1216,2112,x=>{const k=64,W=1216,H=2112;x.fillStyle='#1d4fa3';x.fillRect(0,0,W,H);x.fillStyle='#8cc63c';x.beginPath();x.moveTo(0,H*.52);x.quadraticCurveTo(150,H*.62,0,H*.76);x.fill();x.beginPath();x.moveTo(W,H*.24);x.quadraticCurveTo(W-150,H*.36,W,H*.48);x.fill();x.fillStyle='#f2c230';x.beginPath();x.moveTo(0,H*.60);x.quadraticCurveTo(110,H*.66,0,H*.72);x.fill();
      const ox=2*k,oy=2.5*k,w=15*k,h=28*k;x.save();x.beginPath();x.rect(ox,oy,w,h);x.clip();for(let i=0;i<w/16;i++)for(let j=0;j<14;j++){const v=hash(i,j);x.fillStyle=`rgb(${214+v*18|0},${168+v*16|0},${104+v*18|0})`;x.fillRect(ox+i*16,oy+((j+hash(i,9))*h/14)%h,16,h/14+2)}
      x.restore();x.fillStyle='rgba(60,30,10,.10)';for(let i=0;i<w/16;i++)x.fillRect(ox+i*16,oy,1,h);
      for(const s of[0,1]){x.save();if(s){x.translate(W,H);x.rotate(Math.PI)}x.fillStyle='#1d4fa3';x.fillRect(W/2-2.45*k,oy,4.9*k,5.8*k);x.strokeStyle='#fff';x.lineWidth=5;x.strokeRect(W/2-2.45*k,oy,4.9*k,5.8*k);x.beginPath();x.arc(W/2,oy+5.8*k,1.8*k,0,Math.PI);x.stroke();x.beginPath();x.moveTo(W/2-6.6*k,oy);x.lineTo(W/2-6.6*k,oy+3*k);x.arc(W/2,oy+1.575*k,6.75*k,Math.PI-.212,.212,true);x.lineTo(W/2+6.6*k,oy);x.stroke();x.beginPath();x.arc(W/2,oy+1.575*k,1.25*k,0,Math.PI);x.stroke();
        x.fillStyle='#fff';x.font='700 100px "Barlow Condensed","Arial Narrow",sans-serif';x.textAlign='center';x.fillText('PARQUE OLÍMPICO',W/2,118);x.restore()}
      x.strokeStyle='#fff';x.lineWidth=5;x.strokeRect(ox,oy,w,h);x.beginPath();x.moveTo(ox,H/2);x.lineTo(ox+w,H/2);x.stroke();x.beginPath();x.arc(W/2,H/2,1.8*k,0,7);x.stroke();
      ['#f2c230','#2f9bd6','#8cc63c'].forEach((c,i)=>{x.strokeStyle=c;x.lineWidth=20;x.beginPath();x.arc(W/2,H/2,1.45*k-i*25,i*.9,i*.9+4.2);x.stroke()})});
    const q=mesh(new T.PlaneGeometry(19,33).rotateX(-Math.PI/2),std('#fff',.28,0,{map:tx}),g);q.castShadow=false;
    const pr=std('#1b2024',.5),vd=std('#a6c928',.6),vi=new T.MeshPhysicalMaterial({color:'#e9f2f5',roughness:.1,transparent:true,opacity:.5,side:T.DoubleSide});
    for(const s of[-1,1]){const h=new T.Group();h.position.z=s*14;h.rotation.y=s>0?0:Math.PI;g.add(h);   // +z aponta para fora da quadra
      mesh(new T.BoxGeometry(1.3,.9,2),vd,h,0,.45,2.6);const br=mesh(new T.BoxGeometry(.22,.26,3.6),pr,h,0,2.0,1.1);br.rotation.x=.62;mesh(new T.BoxGeometry(.18,.2,1.6),pr,h,0,3.2,-.3);mesh(new T.BoxGeometry(1.8,1.05,.04),vi,h,0,3.45,-1.2);for(const[x,y,w,t]of[[0,2.93,1.8,.05],[0,3.97,1.8,.05],[0,3.1,.6,.04],[0,3.55,.6,.04]])mesh(new T.BoxGeometry(w,t,.06),std('#fff',.5),h,x,y,-1.2);
      mesh(new T.TorusGeometry(.225,.018,8,24).rotateX(Math.PI/2),std('#e2511f',.5),h,0,3.05,-1.5);mesh(new T.CylinderGeometry(.225,.14,.42,14,4,true),new T.MeshBasicMaterial({color:'#fff',wireframe:true,transparent:true,opacity:.6}),h,0,2.83,-1.5)}
    // placas de LED do lado oposto ao da pista e nos fundos
    const dE=perto(cx+mq[0]+9.5,cz+mq[1]),dO=perto(cx+mq[0]-9.5,cz+mq[1]),lo=dE>dO?1:-1,led=std('#000',.4,0,{emissive:'#fff',emissiveIntensity:1.05,emissiveMap:folha(2048,128,x=>{const c=['#00794f','#1d4fa3','#c3b422','#0a0f0d'];c.forEach((v,i)=>{x.fillStyle=v;x.fillRect(i*512,0,512,128);x.fillStyle=i===2?'#0a0f0d':'#fff';x.font='700 84px "Barlow Condensed","Arial Narrow",sans-serif';x.textAlign='center';x.fillText(['CORRIDA VIRTUAL','ARENA CARIOCA 1','PARQUE OLÍMPICO','RIO DE JANEIRO'][i],i*512+256,94,480)})})});
    const pl=mesh(new T.BoxGeometry(.18,1,28),[led,led,std('#111'),std('#111'),std('#111'),std('#111')],g,lo*10.6,.5,0);}
  /* cobertura: treliças brancas, passarelas e refletores */
  const br=std('#eceee9',.55,.05),pe=[],P0=new T.Vector3(),P1=new T.Vector3(),barra=(x0,y0,z0,x1,y1,z1,r)=>{P0.set(x0,y0,z0);P1.set(x1,y1,z1);V.subVectors(P1,P0);const l=V.length();M.compose(P0.add(P1).multiplyScalar(.5),Q.setFromUnitVectors(UP,V.normalize()),E.set(r,l,r));pe.push(M.clone())},YA=piso+18.5,YB=piso+22.5,meio=z=>a*.98*Math.pow(Math.max(0,1-Math.pow(Math.abs(z)/(b*.985),EX)),1/EX),larg=x=>b*.98*Math.pow(Math.max(0,1-Math.pow(Math.abs(x)/(a*.985),EX)),1/EX);
  for(let z=-60;z<=60;z+=10){const w=meio(z),n=Math.max(4,Math.round(w*2/5));for(let i=0;i<n;i++){const x0=-w+2*w*i/n,x1=-w+2*w*(i+1)/n,xm=(x0+x1)/2;barra(x0,YA,z,x1,YA,z,.16);barra(x0,YB,z,x1,YB,z,.16);barra(x0,YB,z,xm,YA,z,.09);barra(xm,YA,z,x1,YB,z,.09)}}
  for(let x=-50;x<=50;x+=10){const w=larg(x),n=Math.round(w*2/10);for(let i=0;i<n;i++){const z0=-w+2*w*i/n,z1=-w+2*w*(i+1)/n;barra(x,YA,z0,x,YA,z1,.10);barra(x,YB,z0,x,YA,(z0+z1)/2,.06);barra(x,YA,(z0+z1)/2,x,YB,z1,.06)}}
  {const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1),br,pe.length);pe.forEach((k,i)=>m.setMatrixAt(i,k));m.frustumCulled=false;G.add(m)}
  {const l=[];for(let x=-45;x<=45;x+=10)for(let z=-55;z<=55;z+=10)if(Math.abs(x)<meio(z)-3)l.push([x,z]);const m=new T.InstancedMesh(new T.CylinderGeometry(.42,.42,.1,14),new T.MeshBasicMaterial({color:new T.Color(4,3.9,3.6)}),l.length);l.forEach(([x,z],i)=>m.setMatrixAt(i,M.makeTranslation(x,YA-.3,z)));m.frustumCulled=false;G.add(m)}
  const teto=mesh(new T.ShapeGeometry(new T.Shape(Array.from({length:96},(_,i)=>{const[x,z]=pt(i/96*6.28319,.985);return new T.Vector2(x,-z)}))).rotateX(-Math.PI/2),std('#3b3f41',.95,0,{side:T.DoubleSide}),G,0,piso+23.6,0);teto.castShadow=true;
  /* telão de quatro lados, com os dados da corrida */
  const cv=document.createElement('canvas');cv.width=768;cv.height=432;const tc=new T.CanvasTexture(cv);tc.colorSpace=T.SRGBColorSpace;
  {const g=new T.Group();g.position.set(mq?mq[0]:0,piso+14,mq?mq[1]:0);G.add(g);const f=new T.MeshBasicMaterial({map:tc,color:new T.Color(1.15,1.15,1.15)}),pr=std('#14181b',.6);mesh(new T.BoxGeometry(7.4,4.3,7.4),[f,f,pr,pr,f,f],g);for(const x of[-3,3])for(const z of[-3,3])mesh(new T.CylinderGeometry(.04,.04,3,6),pr,g,x,3.4,z)}
  // caixas de som penduradas
  for(const[x,z]of[[-26,-24],[26,-24],[-26,24],[26,24]])for(let k=0;k<8;k++){const o=mesh(new T.BoxGeometry(1.3,.42,.8),std('#15181a',.7),G,x,piso+15.6-k*.43,z-Math.sign(z)*k*k*.012);o.rotation.x=Math.sign(z)*k*.03}
  camada(G);
  let ult='';const marca=(t,v,nome)=>{const k=t+v+nome;if(k===ult)return;ult=k;const x=cv.getContext('2d');x.fillStyle='#071a12';x.fillRect(0,0,768,432);x.fillStyle='#009e69';x.fillRect(0,0,768,82);x.textAlign='center';x.fillStyle='#fff';const f=(p,s)=>x.font=`700 ${p}px "Barlow Condensed","Arial Narrow",sans-serif`;f(58);x.fillText('CORRIDA VIRTUAL',384,62);f(60);x.fillStyle='#d8ca3a';x.fillText(nome,384,160,720);f(170);x.fillStyle='#fff';x.fillText(t,384,310);f(64);x.fillText(v,384,396);tc.needsUpdate=true};marca('00:00','ARENA CARIOCA 1','PARQUE OLÍMPICO');
  return{G,marca,dentro:(x,z,f=1)=>Math.pow(Math.abs(x-cx)/a,EX)+Math.pow(Math.abs(z-cz)/b,EX)<f,topo:piso+24.5,pt,piso};
}
