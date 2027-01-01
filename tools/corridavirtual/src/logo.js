// Marca da Corrida Virtual no mesmo estilo da Raia Virtual: peças extrudadas em branco, verde e amarelo
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import opentype from 'opentype.js';
import F from './fonte.ttf';
const W=1100,H=1120,R=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});R.setSize(W,H);document.body.append(R.domElement);R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.15;
const S=new T.Scene(),cam=new T.PerspectiveCamera(24,W/H,1,200);cam.position.set(-3.6,1.2,31);cam.lookAt(0,-.15,0);
const sol=new T.DirectionalLight('#fff',3.2);sol.position.set(-6,9,12);S.add(sol,new T.HemisphereLight('#eef6ff','#5c7a70',2.1));
const mat=(c,r=.32)=>new T.MeshPhysicalMaterial({color:c,roughness:r,clearcoat:.5,clearcoatRoughness:.2}),br=mat('#eef3fb'),vd=mat('#0f9f6a'),am=mat('#d6b91c'),esc=mat('#33423d'),lado=mat('#35564c',.6);
const G=new T.Group();S.add(G);
const ext=(sh,d,m,z=0,b=.07)=>{const g=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:d,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:5,curveSegments:18}),[m,m===br?lado:m]);g.position.z=z;G.add(g);return g};
// gomo: membro que afina de ra para rb
const gomo=(a,b,ra,rb,m,d=.8,z=0)=>{const dx=b[0]-a[0],dy=b[1]-a[1],an=Math.atan2(dy,dx),s=new T.Shape();s.absarc(a[0],a[1],ra,an+Math.PI/2,an+Math.PI*1.5,false);s.absarc(b[0],b[1],rb,an-Math.PI/2,an+Math.PI/2,false);s.closePath();return ext(s,d,m,z)};
// corredor em plena passada
const q=[.25,1.2],o=[1.05,3.55];
gomo([.9,3.2],[-.55,2.55],.34,.27,br,.55,-.75);gomo([-.55,2.55],[-1.05,3.55],.27,.19,br,.55,-.75);      // braço de trás
gomo(q,[-.55,-.35],.52,.40,br,.6,-.75);gomo([-.55,-.35],[-2.15,-.15],.38,.22,br,.6,-.75);gomo([-2.2,-.05],[-2.35,.62],.24,.17,am,.6,-.75);  // perna de trás
gomo(q,o,.62,.72,vd,.95);                                                                                  // tronco
gomo([q[0]+.12,q[1]+.55],[q[0]+.2,q[1]+.78],.66,.67,am,1.0,-.02);
gomo(q,[1.75,.55],.56,.42,br,.75,.28);gomo([1.75,.55],[1.35,-1.05],.40,.24,br,.75,.28);gomo([1.3,-1.2],[1.98,-1.08],.25,.17,am,.75,.28);
gomo([1.05,3.35],[.95,2.0],.34,.27,br,.6,.62);gomo([.95,2.0],[2.15,2.3],.27,.19,br,.6,.62);
{const s=new T.Shape();s.absarc(1.62,4.95,.66,0,Math.PI*2);ext(s,.9,br,.02);const v=new T.Shape();v.moveTo(1.0,5.13);v.absarc(1.62,5.03,.70,Math.PI*.95,Math.PI*.03,true);v.lineTo(2.95,4.98);v.quadraticCurveTo(2.9,5.2,2.3,5.24);v.lineTo(1.0,5.13);ext(v,1.0,vd,-.03)}
// esteira inclinada
{const g=new T.Group();g.rotation.z=.17;g.position.set(.1,-2.02,0);G.add(g);const pl=(w,h,d,m,x,y,z)=>{const k=new T.Mesh(new RoundedBoxGeometry(w,h,d,5,.12),m);k.position.set(x,y,z);g.add(k)};pl(7.6,.62,2.3,vd,0,0,.3);pl(7.0,.3,1.7,esc,-.1,.27,.3);pl(.75,.66,2.36,am,2.55,0,.3);pl(.75,.66,2.36,am,-2.55,0,.3)}
// nome
const f=opentype.parse(F.buffer.slice(F.byteOffset,F.byteOffset+F.byteLength));
function texto(t,x0,y0,tam){const p=f.getPath(t,0,0,tam,{letterSpacing:.02}),sp=new T.ShapePath();for(const c of p.commands){if(c.type==='M')sp.moveTo(c.x,-c.y);else if(c.type==='L')sp.lineTo(c.x,-c.y);else if(c.type==='C')sp.bezierCurveTo(c.x1,-c.y1,c.x2,-c.y2,c.x,-c.y);else if(c.type==='Q')sp.quadraticCurveTo(c.x1,-c.y1,c.x,-c.y)}
 const shs=sp.toShapes(false);const g=new T.Group();for(const s of shs){const m=new T.Mesh(new T.ExtrudeGeometry(s,{depth:.55,bevelThickness:.04,bevelSize:.035,bevelSegments:3,curveSegments:12}),[br,lado]);g.add(m)}const b=new T.Box3().setFromObject(g);g.position.set(x0-(b.min.x+b.max.x)/2,y0,0);S.add(g);return g}
const t=texto('CORRIDA VIRTUAL',0,-4.75,1.86);t.rotation.z=-.045;t.position.y+=.25;
G.position.y=.35;
window.foto=(marca)=>{t.visible=marca;if(!marca){cam.position.set(-3.6,1.6,25);cam.lookAt(.1,1.75,0);cam.aspect=1;R.setSize(1024,1024)}cam.updateProjectionMatrix();R.render(S,cam);return R.domElement.toDataURL('image/png')};
