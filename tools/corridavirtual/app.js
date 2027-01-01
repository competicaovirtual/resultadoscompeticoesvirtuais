'use strict';
const $=i=>document.getElementById(i),lim=(x,a,b)=>Math.min(b,Math.max(a,x));
const num=(x,c=1)=>{const s=x.toFixed(c);return(+s===0?(0).toFixed(c):s).replace('.',',')};
const pct=x=>x==null?'–':num(x)+'%';
const tempo=s=>{s=Math.floor(s);const h=s/3600|0,m=(s/60|0)%60,g=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${g}`:`${m}:${g}`};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const regs=[];
function log(s){regs.push(new Date().toTimeString().slice(0,8)+' '+s);if(regs.length>400)regs.splice(0,100);$('log').textContent=regs.slice(-120).join('\n')}
const hex=v=>Array.from(new Uint8Array(v.buffer,v.byteOffset,v.byteLength),b=>b.toString(16).padStart(2,'0')).join(' ');

/* ---------- Percurso: altitude a cada 10 m ---------- */
const DX=10;
const media=(a,r)=>a.map((_,i)=>{let s=0,n=0;for(let k=Math.max(0,i-r);k<=Math.min(a.length-1,i+r);k++){s+=a[k];n++}return s/n});
function monta(nome,D,ele,info){
  const incl=ele.map((_,i)=>{const a=Math.max(0,i-1),b=Math.min(ele.length-1,i+1);return(ele[b]-ele[a])/((b-a)*DX)*100});
  let sobe=0;for(let i=1;i<ele.length;i++)sobe+=Math.max(0,ele[i]-ele[i-1]);
  return{nome,D,ele,incl,sobe,info,max:Math.max(...incl),min:Math.min(...incl)};
}
function circuito(nome,info,ele,volta,tres){
  const n=ele.length,incl=ele.map((_,i)=>(ele[(i+1)%n]-ele[(i+n-1)%n])/(2*volta/n)*100);let sobe=0;for(let i=0;i<n;i++)sobe+=Math.max(0,ele[(i+1)%n]-ele[i]);
  return{nome,info,volta,voltas:0,D:Infinity,ele,incl,sobe,max:Math.max(...incl),min:Math.min(...incl),tres};
}
const idx=(p,d,n)=>p.volta?((d%p.volta)+p.volta)%p.volta/p.volta*n%n:lim(d/DX,0,n-1),prox=(p,a,i)=>p.volta?a[(i+1)%a.length]:a[i+1]??a[i];
function deTrechos(nome,tr,info){
  const g=[];for(const[m,i]of tr)for(let k=0;k<m/DX;k++)g.push(i);
  const s=media(g,3),e=[20];for(const i of s)e.push(e[e.length-1]+i/100*DX);
  return monta(nome,g.length*DX,e,info);
}
function deGPX(txt,arq){
  const x=new DOMParser().parseFromString(txt,'application/xml');
  if(x.querySelector('parsererror'))throw new Error('O arquivo não é um GPX válido.');
  const tag=n=>[...x.getElementsByTagNameNS('*',n)];
  let p=tag('trkpt');if(!p.length)p=tag('rtept');
  const pts=p.map(e=>{const a=e.getElementsByTagNameNS('*','ele')[0];return{la:+e.getAttribute('lat'),lo:+e.getAttribute('lon'),e:a?parseFloat(a.textContent):NaN}}).filter(q=>isFinite(q.la)&&isFinite(q.lo)&&isFinite(q.e));
  if(pts.length<2)throw new Error('Este GPX não tem altitude. Exporte de novo com a elevação incluída.');
  const R=6371000,k=Math.PI/180,d=[0];
  for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],h=Math.sin((b.la-a.la)*k/2)**2+Math.cos(a.la*k)*Math.cos(b.la*k)*Math.sin((b.lo-a.lo)*k/2)**2;d.push(d[i-1]+2*R*Math.asin(Math.min(1,Math.sqrt(h))))}
  const D=d[d.length-1];if(D<100)throw new Error('Percurso curto demais: o mínimo é 100 m.');
  if(D>100000)throw new Error('Percurso longo demais: o máximo é 100 km.');
  const e=[];let j=0;for(let i=0;i<=Math.floor(D/DX);i++){const q=i*DX;while(j<d.length-2&&d[j+1]<q)j++;const L=d[j+1]-d[j];e.push(L>0?pts[j].e+(pts[j+1].e-pts[j].e)*lim((q-d[j])/L,0,1):pts[j].e)}
  const nome=(tag('name')[0]?.textContent||arq.replace(/\.gpx$/i,'')).trim().slice(0,60)||'Percurso importado';
  const sai=pts[0],fim=pts[pts.length-1],vao=Math.hypot((fim.la-sai.la)*111000,(fim.lo-sai.lo)*111000*Math.cos(sai.la*k));
  // largada e chegada no mesmo lugar: é circuito e pode repetir. A pequena diferença de altitude do GPS é distribuída pela volta
  if(D>=300&&vao<=Math.min(60,D*.05)){const n=Math.round(D/DX),z=Array.from({length:n},(_,i)=>{const q=i/n*(e.length-1),a=Math.floor(q);return e[a]*(1-q+a)+(e[a+1]??e[a])*(q-a)}),df=e[e.length-1]-e[0];
    const m=a=>a.map((_,i)=>{let t=0;for(let j=-3;j<=3;j++)t+=a[(i+j+n)%n];return t/7});return circuito(nome,'GPX importado, percurso fechado',m(m(z.map((v,i)=>v-df*i/n))),D)}
  return monta(nome,D,media(media(e,3),3),'GPX importado, percurso aberto');   // duas médias de 70 m tiram o ruído do GPS
}
const inclEm=(p,d)=>{const q=idx(p,d,p.incl.length),i=Math.floor(q),f=q-i;return p.incl[i]*(1-f)+prox(p,p.incl,i)*f};
const eleEm=(p,d)=>{const q=idx(p,d,p.ele.length),i=Math.floor(q),f=q-i;return p.ele[i]*(1-f)+prox(p,p.ele,i)*f};
const percursos=[
  circuito('PARQUE OLÍMPICO','Rio de Janeiro/RJ, em 3D',Parque.z.filter((_,i)=>i%2===0),5000,true),
  deTrechos('Teste rápido',[[150,0],[200,3],[150,0],[200,6],[150,1],[150,0]],'Para conferir o controle'),
  deTrechos('Morros',[[500,0],[400,3],[300,-2],[400,5],[300,0],[300,-3],[500,2],[350,7],[450,-2],[500,1],[400,4],[600,0]],'Sobe e desce'),
  deTrechos('Subida da serra',[[300,1],[500,3],[600,5],[300,2],[500,7],[400,9],[200,4],[200,0]],'Quase só subida'),
];

/* ---------- Comando da inclinação ---------- */
/* olha alguns segundos à frente, porque o motor de inclinação é lento */
const ANTECIPA=4,INTERVALO=2;
function alvoIncl(p,d,v,aj,fx){
  const g=inclEm(p,Math.min(p.D,d+v/3.6*ANTECIPA))*aj.intens/100,t=lim(g,fx.min,Math.min(fx.max,aj.max)),q=fx.passo;
  return lim(+(Math.round(t/q)*q).toFixed(1),fx.min,Math.min(fx.max,aj.max));
}

/* ---------- Esteira por Bluetooth, padrão FTMS ---------- */
function lerEsteira(v){
  const f=v.getUint16(0,true),tem=b=>f>>b&1,r={};let o=2;
  const rit=[5,6].filter(tem).length,resto=(tem(7)?5:0)+(tem(8)?1:0)+(tem(9)?1:0)+(tem(10)?2:0)+(tem(11)?2:0)+(tem(12)?4:0);
  const u=(n)=>{if(o+n>v.byteLength)throw 0;const k=o;o+=n;return k};
  try{
    if(!tem(0))r.v=v.getUint16(u(2),true)/100;
    if(tem(1))u(2);
    if(tem(2)){const k=u(3);r.d=v.getUint16(k,true)|v.getUint8(k+2)<<16}
    if(tem(3)){const k=u(4),i=v.getInt16(k,true);if(i!==0x7fff)r.i=i/10}
    if(tem(4))u(4);
    if(rit)u(rit*(v.byteLength-o-resto===rit*2?2:1));   // há esteiras com ritmo em 1 byte e outras em 2
    if(tem(7))u(5);
    if(tem(8))r.fc=v.getUint8(u(1));
  }catch(e){if(e!==0)throw e}
  return r;
}
const RESP={1:'aceito',2:'não suportado',3:'valor inválido',4:'falhou',5:'controle não permitido'};
const prazo=(p,ms,m)=>{let t;return Promise.race([p,new Promise((_,e)=>t=setTimeout(()=>e(new Error(m)),ms))]).finally(()=>clearTimeout(t))};
class Esteira{
  constructor(){this.v=0;this.i=null;this.fc=0;this.faixa={min:0,max:15,passo:.5};this.controla=false;this.ligado=false;this.fila=Promise.resolve();this.em=0;this.juntos=false;this.aoParar=this.aoMudar=this.aoIncl=()=>{}}
  async escolhe(tudo){
    if(!navigator.bluetooth?.requestDevice)throw new Error('Este navegador não oferece Bluetooth. Use o Chrome no Android ou no Windows.');
    this.dev=await navigator.bluetooth.requestDevice(tudo?{acceptAllDevices:true,optionalServices:[0x1826]}:{filters:[{services:[0x1826]}]});
    this.nome=this.dev.name||'Esteira Bluetooth';
    this.dev.addEventListener('gattserverdisconnected',()=>this.caiu());
    await this.abre();
  }
  async abre(){
    const g=await prazo(this.dev.gatt.connect(),15000,'A esteira não respondeu. Veja se ela está ligada e sem outro app conectado.');
    let s;try{s=await g.getPrimaryService(0x1826)}catch{g.disconnect();throw new Error('Este aparelho não usa o padrão FTMS. Ele não funciona com o app.')}
    const pega=async c=>{try{return await s.getCharacteristic(c)}catch{return null}},le=async c=>{const k=await pega(c);if(!k)return null;try{return await k.readValue()}catch{return null}};
    log('Conectado: '+this.nome);
    const rec=await le(0x2acc),fi=await le(0x2ad5);
    let bit=null;if(rec&&rec.byteLength>=8){bit=!!(rec.getUint32(4,true)&2);log('Recursos: '+hex(rec)+' | inclinação '+(bit?'declarada':'não declarada'))}
    if(fi&&fi.byteLength>=6){const mi=fi.getInt16(0,true)/10,ma=fi.getInt16(2,true)/10,ps=fi.getUint16(4,true)/10;log('Faixa: '+hex(fi));if(ma>mi)this.faixa={min:mi,max:ma,passo:ps>=.1&&ps<=5?ps:.5}}
    else log('Faixa de inclinação não informada; usando 0 a 15%');
    const dados=await pega(0x2acd);if(!dados){g.disconnect();throw new Error('O aparelho não envia dados de esteira.')}
    let n=0;dados.addEventListener('characteristicvaluechanged',e=>{const v=e.target.value;if(n++%20===0)log('Dados: '+hex(v));this.recebe(lerEsteira(v))});
    await dados.startNotifications();
    const st=await pega(0x2ada);
    if(st){st.addEventListener('characteristicvaluechanged',e=>this.estado(e.target.value));try{await st.startNotifications()}catch{}}
    this.cp=await pega(0x2ad9);this.controla=false;
    if(this.cp){
      this.cp.addEventListener('characteristicvaluechanged',e=>{const v=e.target.value;log('Resposta: '+hex(v));if(v.byteLength>=3&&v.getUint8(0)===0x80&&this.esp&&v.getUint8(1)===this.esp.op)this.esp.ok(v.getUint8(2))});
      try{await this.cp.startNotifications();this.controla=await this.comando([0])===1}catch(e){log('Controle recusado: '+e.message)}
    }else log('A esteira não tem ponto de controle');
    this.declara=bit;this.ligado=true;this.em=performance.now();this.aoMudar();
  }
  recebe(r){
    this.em=performance.now();
    if(r.v!=null)this.v=r.v;if(r.fc)this.fc=r.fc;
    if(r.i!=null){if(r.v!=null)this.juntos=true;this.i=r.i;this.aoIncl(r.i)}
    else if(r.v!=null&&this.juntos){this.i=0;this.aoIncl(0)}   // há painéis que omitem o campo quando está em 0%
  }
  estado(v){
    const op=v.getUint8(0);log('Estado: '+hex(v));
    if(op===1||op===2||op===3)this.aoParar(op===3);
    if(op===0xff){this.controla=false;log('A esteira retirou o controle');this.aoMudar()}
  }
  comando(b){
    const faz=async()=>{
      const op=b[0];let ok;const r=new Promise(f=>ok=f);this.esp={op,ok};log('Envio: '+b.map(x=>x.toString(16).padStart(2,'0')).join(' '));
      try{const d=Uint8Array.from(b);await(this.cp.writeValueWithResponse?this.cp.writeValueWithResponse(d):this.cp.writeValue(d));return await prazo(r,4000,'a esteira não respondeu ao comando')}finally{this.esp=null}
    };
    const p=this.fila.then(faz);this.fila=p.catch(()=>{});return p;
  }
  async inclina(x){
    const n=Math.round(x*10),b=[3,n&255,n>>8&255];
    if(!this.controla)this.controla=await this.comando([0])===1;
    let r=await this.comando(b);
    if(r===5){this.controla=await this.comando([0])===1;if(this.controla)r=await this.comando(b)}
    if(r!==1)throw new Error(RESP[r]||'resposta '+r);
  }
  async caiu(){
    if(!this.ligado)return;this.ligado=false;this.controla=false;this.v=0;log('Conexão perdida');this.aoMudar();
    for(let k=0;k<5&&!this.solta&&!this.ligado;k++){await new Promise(r=>setTimeout(r,1500+k*1500));if(this.solta)return;try{await this.abre();log('Reconectado')}catch(e){log('Reconexão: '+e.message)}}
  }
  fecha(){this.solta=true;this.ligado=false;try{this.dev?.gatt.disconnect()}catch{}}
  passo(){if(this.ligado&&performance.now()-this.em>4000)this.v=0}
}
class Simulada extends Esteira{
  constructor(){super();this.nome='Simulador';this.faixa={min:-2,max:15,passo:.5};this.controla=this.ligado=true;this.sim=true;this.quer=0;this.i=0;this.vq=10;this.anda=false}
  async inclina(x){this.quer=x;log('Simulador: inclinação '+pct(x))}
  passo(dt){this.v+=lim((this.anda?this.vq:0)-this.v,-dt*2,dt*2);this.i+=lim(this.quer-this.i,-dt*.5,dt*.5);this.aoIncl(this.i)}
  fecha(){this.ligado=false}
}

/* ---------- Estado e preferências ---------- */
const KEY='corrida-virtual-1',UF=Parque.bandeiras.uf,UFN={ac:'Acre',al:'Alagoas',am:'Amazonas',ap:'Amapá',ba:'Bahia',ce:'Ceará',df:'Distrito Federal',es:'Espírito Santo',go:'Goiás',ma:'Maranhão',mg:'Minas Gerais',ms:'Mato Grosso do Sul',mt:'Mato Grosso',pa:'Pará',pb:'Paraíba',pe:'Pernambuco',pi:'Piauí',pr:'Paraná',rj:'Rio de Janeiro',rn:'Rio Grande do Norte',ro:'Rondônia',rr:'Roraima',rs:'Rio Grande do Sul',sc:'Santa Catarina',se:'Sergipe',sp:'São Paulo',to:'Tocantins'};
const aj={intens:100,max:10,gen:'m',nome:'',sobre:'',uf:'',hora:'dia',hi:null,tom:1,kit:0,num:'1',bone:true,cheio:false};
const KITS=[['Verde','#009e69','#10201b','#f2c230','#fff'],['Azul','#1c62d1','#0e1a30','#f2c230','#fff'],['Vermelho','#d22f27','#1a1214','#f4f4f0','#fff'],['Amarelo','#f2c230','#0d3b2a','#009e69','#10201b'],['Laranja','#f07a13','#1b1b1e','#f4f4f0','#fff'],['Roxo','#7a35c4','#1a1228','#f2c230','#fff'],['Branco','#eef1f0','#1d2b3a','#d22f27','#14202c'],['Preto','#1b2024','#0c0e10','#39d99a','#fff']],TONS=['#eec3a2','#cf9468','#94603f','#553322'];
try{const g=JSON.parse(localStorage[KEY]||'{}');if([50,75,100].includes(g.intens))aj.intens=g.intens;if(g.max>=1&&g.max<=20)aj.max=g.max;if(g.gen==='f')aj.gen='f';if(g.cheio===true)aj.cheio=true;for(const k of['nome','sobre'])if(typeof g[k]==='string')aj[k]=g[k].slice(0,24);if(g.uf in UFN)aj.uf=g.uf;if(g.tom>=0&&g.tom<4)aj.tom=g.tom|0;if(KITS[g.kit])aj.kit=g.kit;if(/^\d{1,4}$/.test(g.num))aj.num=g.num;if(g.bone===false)aj.bone=false;if(g.hora==='tarde')aj.hora='tarde';if([true,false,'ultra'].includes(g.hi))aj.hi=g.hi}catch{}
const guarda=()=>{try{localStorage[KEY]=JSON.stringify(aj)}catch{}};
const nomeA=()=>(aj.nome+' '+aj.sobre).trim()||(demo?'Demonstração':'Atleta');
const flag=w=>{const i=UF[aj.uf];return i===undefined?'':`<em class="fl" style="background-position:${-(i%17)*w}px ${-Math.floor(i/17)*w*.7}px"></em>`};
let est=null,perc=percursos[0],tudo=false,C=null,trava=null,testando=false,demo=false,cena=null;

const veste=()=>{const[,kit,kit2,det,fg]=KITS[aj.kit];cena.aparencia({tom:aj.tom,kit,kit2,det,fg,nome:(aj.sobre||aj.nome).trim(),num:aj.num||'1',uf:aj.uf.toUpperCase(),bone:aj.bone})};

/* ---------- Painel da corrida ---------- */
function pintaEst(av){
  let h=av?`<div class="avis erro">${esc(av)}</div>`:'';
  if(est){const f=est.faixa;
    h+=`<div class="avis ${est.ligado?'bom':'erro'}"><b>${esc(est.nome)}</b> ${est.sim?'ativo':est.ligado?'conectada':'sem conexão, tentando de novo'}${est.ligado?`<br>Inclinação de ${pct(f.min)} a ${pct(f.max)}, em passos de ${pct(f.passo)}`:''}</div>`;
    if(est.ligado&&!est.controla)h+='<div class="avis">Esta esteira não liberou o controle pelo app. Dá para correr, e o app mostra a inclinação para você ajustar no painel.</div>';
    else if(est.ligado&&est.declara===false)h+='<div class="avis">A esteira não informa que aceita comando de inclinação. Faça o teste abaixo antes de correr.</div>'}
  $('est').innerHTML=h;$('teste').hidden=!(est?.ligado&&est.controla&&!est.sim);
  $('b-larga').disabled=!est?.ligado||testando;$('b-larga').textContent=est?.ligado?'Largar':'Conecte a esteira para largar';$('b-con').textContent=tudo?'VER TODOS OS APARELHOS':est&&!est.sim?'TROCAR ESTEIRA':'CONECTAR';
}
function usa(e){if(est&&est!==e)est.fecha();est=e;est.aoMudar=()=>{pintaEst();if(C)C.env=null};est.aoParar=seg=>{if(C&&C.fase==='corre')pausa(true,seg?'Chave de segurança acionada.':'A esteira foi parada.')};est.aoIncl=i=>{if(C)vigia(i)};$('r-teste').innerHTML='';pintaEst()}
$('b-con').onclick=async()=>{
  const e=new Esteira();$('b-con').disabled=true;
  try{await e.escolhe(tudo);tudo=false;usa(e)}
  catch(x){e.fecha();if(x.name==='NotFoundError'){tudo=true;pintaEst('Nenhuma esteira escolhida. Se a sua não apareceu, feche outros apps conectados a ela e toque em "Ver todos os aparelhos".')}else{log('Erro: '+x.message);pintaEst(x.name==='SecurityError'?'O Bluetooth está bloqueado nesta página. Abra o app direto no Chrome.':x.message)}}
  $('b-con').disabled=false;
};
$('b-sim').onclick=()=>usa(new Simulada());
$('b-teste').onclick=async()=>{
  const e=est,r=$('r-teste'),diz=(c,t)=>r.innerHTML=`<div class="avis ${c}">${t}</div>`,dorme=ms=>new Promise(f=>setTimeout(f,ms));
  if(e.v>.3)return diz('erro','Pare a lona antes do teste.');
  testando=true;$('b-teste').disabled=true;pintaEst();
  try{
    const t=Math.min(2,e.faixa.max),antes=e.i;diz('','Pedindo '+pct(t)+'…');await e.inclina(t);
    let ok=false;for(let k=0;k<30&&!ok;k++){await dorme(1000);ok=e.i!=null&&Math.abs(e.i-t)<=e.faixa.passo/2+.05}
    const viu=e.i;await e.inclina(Math.max(0,e.faixa.min));
    if(ok&&!(antes!=null&&Math.abs(antes-t)<.1))diz('bom','Funcionou: a esteira chegou a '+pct(t)+'. Voltando para 0%.');
    else diz('','A esteira aceitou o comando, mas '+(viu==null?'não informa a inclinação. Você viu a esteira se mexer?':'o painel informou '+pct(viu)+'. Veja se ela se mexeu e copie o registro do diagnóstico.'));
  }catch(x){diz('erro','O comando não passou: '+esc(x.message)+'. Algumas esteiras só aceitam com a lona em movimento. Copie o registro do diagnóstico.')}
  testando=false;$('b-teste').disabled=false;pintaEst();
};
function pintaPerc(){
  $('lista').innerHTML='';
  percursos.forEach(p=>{const b=document.createElement('button');b.className='perc';b.setAttribute('aria-pressed',p===perc);
    b.innerHTML=`<b>${esc(p.nome)}</b><small>${esc(p.info)}. ${num((p.volta||p.D)/1000,2)} km${p.volta?' por volta':''}, sobe ${Math.round(p.sobe)} m, máx. ${pct(p.max)}.</small><canvas></canvas>`;
    b.onclick=()=>{perc=p;pintaPerc()};$('lista').append(b);mini(b.querySelector('canvas'),p)});
  $('q-voltas').hidden=!perc.volta;
  if(perc.volta){const L=!perc.voltas;$('q-vt').hidden=L;$('t-livre').hidden=!L;document.querySelectorAll('#modo button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.l==='1')===L));if(!L)$('vt').textContent=(perc.voltas===1?'1 volta':perc.voltas+' voltas')+' = '+num(perc.D/1000,perc.D%1000?2:0)+' km'}
  $('q-ind').textContent=perc.nome;
}
const poeVoltas=n=>{perc.voltas=Math.max(0,n);perc.D=n>0?n*perc.volta:Infinity;pintaPerc()};
$('modo').onclick=e=>{const l=e.target.dataset?.l;if(l)poeVoltas(l==='1'?0:perc.voltas||1)};$('vt-').onclick=()=>poeVoltas(Math.max(1,perc.voltas-1));$('vtm').onclick=()=>poeVoltas(perc.voltas+1);
$('gpx').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const p=deGPX(await f.text(),f.name);percursos.push(p);perc=p;pintaPerc();$('r-gpx').innerHTML=`<div class="avis bom">${esc(p.nome)} importado.${p.volta?' É um percurso fechado: pode repetir em voltas.':''} A corrida usa a altimetria em 2D.</div>`}catch(x){$('r-gpx').innerHTML=`<div class="avis erro">${esc(x.message)}</div>`}e.target.value=''};
const marcaSeg=(id,k,v)=>document.querySelectorAll(`#${id} button`).forEach(b=>b.setAttribute('aria-pressed',b.dataset[k]===String(v)));
function pintaAj(){marcaSeg('intens','v',aj.intens);marcaSeg('gen','g',aj.gen);marcaSeg('tom','i',aj.tom);marcaSeg('kit','i',aj.kit);if(cena)veste();marcaSeg('hora','h',aj.hora);if(cena)marcaSeg('graf','q',cena.leGraf());$('mx').textContent=pct(aj.max);guarda()}
const seg=(id,k,f)=>$(id).onclick=e=>{const v=e.target.dataset?.[k];if(v!==undefined){f(v);pintaAj()}};
seg('intens','v',v=>aj.intens=+v);seg('gen','g',v=>{aj.gen=v;cena.genero(v)});seg('hora','h',v=>{aj.hora=v;cena.hora(v)});seg('graf','q',v=>{aj.hi=v==='ultra'?v:v==='true';cena.graficos(aj.hi)});
$('tom').innerHTML=TONS.map((c,i)=>`<button data-i="${i}" style="--c:${c}" aria-label="Tom ${i+1}"></button>`).join('');$('kit').innerHTML=KITS.map((k,i)=>`<button data-i="${i}" style="--c:${k[1]}" aria-label="${k[0]}"></button>`).join('');seg('tom','i',v=>aj.tom=+v);seg('kit','i',v=>aj.kit=+v);
$('i-num').value=aj.num;$('i-num').oninput=()=>{aj.num=$('i-num').value.replace(/\D/g,'').slice(0,4);guarda();veste()};$('i-bone').value=aj.bone?'1':'0';$('i-bone').onchange=()=>{aj.bone=$('i-bone').value==='1';guarda();veste()};
$('mx-').onclick=()=>{aj.max=Math.max(1,aj.max-1);pintaAj()};$('mxm').onclick=()=>{aj.max=Math.min(20,aj.max+1);pintaAj()};
$('i-uf').innerHTML='<option value="">Sem bandeira</option>'+Object.entries(UFN).sort((a,b)=>a[1].localeCompare(b[1])).map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
for(const[i,k]of[['i-nome','nome'],['i-sobre','sobre'],['i-uf','uf']]){$(i).value=aj[k];$(i).oninput=()=>{aj[k]=$(i).value;guarda();veste()}}
$('b-copia').onclick=async()=>{const b=$('b-copia');try{await navigator.clipboard.writeText(regs.join('\n'));b.textContent='Copiado'}catch{const s=getSelection(),r=document.createRange();r.selectNodeContents($('log'));s.removeAllRanges();s.addRange(r);b.textContent='Texto selecionado: copie'}setTimeout(()=>b.textContent='Copiar registro',2500)};

/* ---------- Telas ---------- */
let telaA='menu';
function tela_(t){telaA=t;for(const i of['menu','ind','hud','final'])$(i).hidden=i!==t;if(t!=='hud'){$('dois').hidden=true;$('gl').hidden=false}if(cena&&t!=='hud'){cena.camera('menu');cena.genero(aj.gen);cena.tam([0,innerHeight])}if(t==='ind'){pintaEst();pintaPerc();pintaAj()}}
const abre=d=>{demo=d;$('t-ind').textContent=d?'DEMONSTRAÇÃO':'CORRER';$('q-est').hidden=d;if(d)usa(new Simulada());else if(est?.sim){est.fecha();est=null}tela_('ind');$('ind').scrollTop=0};
$('m-ind').onclick=()=>abre(false);$('m-demo').onclick=()=>abre(true);document.querySelector('#ind .volta').onclick=()=>tela_('menu');$('m-cred').onclick=()=>$('cred').showModal();$('again').onclick=()=>{C=null;tela_('ind')};$('inicio').onclick=()=>{C=null;tela_('menu')};
if(document.documentElement.requestFullscreen){$('b-fs').hidden=false;$('b-fs').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})}
const CAMS=[['atras','Atrás'],['lado','Lado'],['frente','Frente'],['drone','Drone'],['olhos','Olhos']];
$('cams').innerHTML=CAMS.map(([k,n],i)=>`<button data-c="${k}" aria-pressed="${!i}">${n}<kbd>${i+1}</kbd></button>`).join('');
const poeCam=k=>{cena.camera(k);marcaSeg('cams','c',k)};$('cams').onclick=e=>{const k=e.target.closest('button')?.dataset.c;if(k)poeCam(k)};
addEventListener('keydown',e=>{if(telaA==='hud'&&C?.tres&&CAMS[e.key-1])poeCam(CAMS[e.key-1][0])});

/* ---------- Corrida ---------- */
let msgAte=0;
function avisa(t,c='',s=0){const m=$('call');m.hidden=!t;if(t){const[a,b]=Array.isArray(t)?t:['',t];m.children[0].hidden=!a;m.children[0].textContent=a;m.children[0].className=c==='bom'?'on':'';m.children[1].hidden=!b;m.children[1].textContent=b||'';m.children[1].className=a?'':c}msgAte=s?performance.now()+s*1000:0;if(t&&telaA==='hud'&&(!s||s>=5))mexe(8)}
/* tela limpa (padrão): controles só aparecem ao tocar ou mexer o mouse, e somem sozinhos */
let tMexe=0;const mexe=(s=4)=>{document.body.classList.add('mexe');document.body.classList.remove('toca');clearTimeout(tMexe);tMexe=setTimeout(()=>{if(C?.fase==='pausa')return mexe();document.body.classList.remove('mexe');document.body.classList.toggle('toca',telaA==='hud'&&!aj.cheio)},s*1000)};
const poeTela=()=>{document.body.classList.toggle('limpo',!aj.cheio);$('b-tela').textContent=aj.cheio?'Tela limpa':'Mais dados'};poeTela();
$('b-tela').onclick=()=>{aj.cheio=!aj.cheio;guarda();poeTela();hud();enquadra();mexe()};
// toque na cena: mostra; outro toque na cena: esconde
addEventListener('pointerdown',e=>{if(telaA!=='hud')return;if(e.target.closest('button'))return mexe();if(e.pointerType!=='mouse'&&document.body.classList.contains('mexe')&&C?.fase!=='pausa'){clearTimeout(tMexe);document.body.classList.remove('mexe')}else mexe()});
addEventListener('pointermove',e=>{if(telaA==='hud'&&e.pointerType==='mouse')mexe(2.5)});addEventListener('keydown',e=>{if(telaA==='hud')mexe()});
const enquadra=()=>{if(C?.tres)cena.tam(!aj.cheio?[innerHeight*(innerWidth<innerHeight?.16:.05),innerHeight-(innerWidth<innerHeight?innerHeight*.13:30)]:[$('rel').getBoundingClientRect().bottom,$(innerWidth<760&&innerHeight>innerWidth?'pm':'alt').getBoundingClientRect().top])};
$('b-larga').onclick=()=>{
  const tres=!!perc.tres;
  C={tres,parc:[],tv:0,p:perc,d:0,t:0,clk:0,sobe:0,fase:'espera',auto:est.controla,env:null,tEnv:-99,tTroca:-99,ocup:false,assent:false,falhas:0,fator:1,ult:performance.now()};
  tela_('hud');hud();$('gl').hidden=!tres;$('dois').hidden=tres;$('mapa').hidden=$('cams').hidden=!tres;$('sim-v').hidden=!est.sim;$('x10').setAttribute('aria-pressed',false);$('b-pausa').textContent='Pausar';if(est.sim){est.anda=true;est.quer=0}
  if(tres){cena.genero(aj.gen);cena.zera();poeCam('atras')}enquadra();mexe(5);
  avisa(est.sim?['Vai!','Corrida simulada']:['Ligue a lona','O tempo começa quando ela andar'],est.sim?'bom':'',est.sim?2.5:0);
  try{navigator.wakeLock?.request('screen').then(w=>trava=w,()=>{})}catch{}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&C&&C.fase!=='fim')try{navigator.wakeLock?.request('screen').then(w=>trava=w,()=>{})}catch{}});
/* o corredor mexeu na inclinação pelo painel: o app solta o comando até ele pedir de volta */
function vigia(i){
  if(!C||!C.auto||C.env==null||C.ocup)return;const q=est.faixa.passo,df=Math.abs(i-C.env);
  if(df<=q/2+.05)C.assent=true;
  else if(C.assent&&df>=q-.05){C.auto=false;C.env=null;log('Inclinação mudada no painel: '+pct(i));avisa('Você mudou a inclinação no painel. Toque em Automático para o percurso voltar a comandar.')}
}
async function manda(x){
  const c=C,novo=c.env;c.ocup=true;c.tTroca=c.clk;
  try{await est.inclina(x);c.env=x;c.assent=false;c.tEnv=c.clk;c.falhas=0;c.lento=false}
  catch(e){log('Inclinação não enviada: '+e.message);c.env=novo;if(++c.falhas>=3&&c.auto){c.auto=false;avisa('A esteira não está aceitando o comando ('+e.message+'). Ajuste no painel pelo valor do percurso.','erro')}}
  c.ocup=false;
}

function pausa(sim,porque){
  if(!C||C.fase==='fim')return;
  if(sim){C.fase='pausa';if(est.sim)est.anda=false;avisa(['Pausa',(porque?porque+' ':'')+'A inclinação não muda durante a pausa.'])}
  else{C.fase='espera';if(est.sim)est.anda=true;C.env=null;avisa(est.sim?'':'Ligue a lona no painel para continuar.')}
  $('b-pausa').textContent=sim?'Continuar':'Pausar';
}
$('b-pausa').onclick=()=>pausa(C.fase!=='pausa');
$('b-auto').onclick=()=>{if(C.auto){C.auto=false;avisa('Automático desligado. A inclinação fica como está.','',5)}else if(est.controla){C.auto=true;C.env=null;C.falhas=0;avisa('')}else avisa('Esta esteira não liberou o controle pelo app.','erro',5)};
let conf=0;
$('b-fim').onclick=()=>{if(performance.now()-conf<4000)termina(false);else{conf=performance.now();$('b-fim').textContent='Confirmar?';setTimeout(()=>$('b-fim').textContent='Encerrar',4000)}};
const muda=x=>{est.vq=lim(est.vq+x,0,20)};$('v-').onclick=()=>muda(-1);$('vm').onclick=()=>muda(1);
$('x10').onclick=()=>{C.fator=C.fator===1?10:1;$('x10').setAttribute('aria-pressed',C.fator===10)};
async function termina(tudoCerto){
  const c=C;if(!c||c.fase==='fim')return;c.fase='fim';conf=0;const volta=c.auto&&est.ligado&&est.controla;
  const r=c.d>20?tempo(c.t/(c.d/1000)):'–',hx=document.querySelector('#final h1');hx.textContent=tudoCerto?'Resultado':'Corrida encerrada';
  $('ressub').textContent=`${c.p.nome} · ${num(c.d/1000,2)} km · subida de ${Math.round(c.sobe)} m${est.sim?' · corrida simulada':''}`;
  $('list').innerHTML=`<li><span class="pos n">1</span><span class="chip" style="background:#009e69"></span>${flag(innerWidth<760?30:34)||'<span></span>'}<strong>${esc(nomeA())}<small>${r} por km</small></strong><span class="sp n"></span><span class="t n">${tempo(c.t)}</span></li>`+(c.parc.length>1||c.parc.length&&!tudoCerto?c.parc.map((q,i)=>`<li class="v"><span class="pos n">${i+1}</span><strong>Volta ${i+1}<small>${tempo(q/(c.p.volta/1000))} por km</small></strong><span class="t n">${tempo(q)}</span></li>`).join(''):'');
  avisa('');if(est.sim)est.anda=false;try{trava?.release()}catch{}tela_('final');
  if(volta)try{await est.inclina(Math.max(0,est.faixa.min))}catch(e){log('Não voltou a 0%: '+e.message)}
}
function avanca(dt){
  const c=C;c.clk+=dt;est.passo(dt);
  if(c.fase==='espera'&&est.v>=.5){c.fase='corre';if(!est.sim||!msgAte)avisa('')}
  if(c.fase!=='corre')return;
  const a=c.d;c.t+=dt;c.d=Math.min(c.p.D,c.d+est.v/3.6*dt);c.sobe+=Math.max(0,eleEm(c.p,c.d)-eleEm(c.p,a));
  if(c.p.volta&&Math.floor(c.d/c.p.volta+1e-9)>c.parc.length){const q=c.t-c.tv;c.tv=c.t;c.parc.push(q);if(c.d<c.p.D)avisa([c.p.voltas&&c.parc.length+1===c.p.voltas?'Última volta!':'Volta '+(c.parc.length+1),`Volta ${c.parc.length} em ${tempo(q)}`],'bom',6)}
  if(c.d>=c.p.D)return termina(true);
  if(c.auto&&est.ligado&&est.v>=.5&&!c.ocup){
    const x=alvoIncl(c.p,c.d,est.v,aj,est.faixa);
    if(x!==c.env&&c.clk-c.tTroca>=INTERVALO)manda(x);
    else if(!est.sim&&!c.assent&&!c.lento&&c.env!=null&&est.i!=null&&c.clk-c.tEnv>45){c.lento=true;avisa('A esteira aceitou o comando, mas ainda informa '+pct(est.i)+'. Confira no painel.','',10)}
  }
}

let hudT=0,ultQ=performance.now();
function quadro(agora){
  requestAnimationFrame(quadro);const c=C,bruto=(agora-ultQ)/1000;ultQ=agora;const real=lim(bruto,0,.25);
  if(!c||c.fase==='fim'||telaA!=='hud'){menuD=(menuD+real*2.7)%5000;cena.quadro(menuD,9.8,Math.min(.2,real),real);return}
  let dt=lim((agora-c.ult)/1000,0,est.sim?1:3);c.ult=agora;dt*=c.fator;
  for(;dt>0&&C.fase!=='fim';dt-=.1)avanca(Math.min(.1,dt));
  if(c.fase==='fim')return;
  if(msgAte&&agora>msgAte)avisa('');
  if(!est.ligado&&!c.queda){c.queda=true;c.eraAuto=c.auto;avisa('Conexão perdida. Tentando de novo. A esteira segue como está: use o painel.','erro')}else if(est.ligado&&c.queda){c.queda=false;c.auto=c.eraAuto&&est.controla;c.env=null;avisa('Esteira reconectada.','bom',4)}
  if(agora-hudT>100){hudT=agora;hud()}
  if(c.tres)cena.quadro(c.d,c.fase==='corre'?est.v:0,Math.min(.5,real),real);else desenha();
}
let menuD=8;
function hud(){
  const c=C,x=alvoIncl(c.p,c.d,est.v,aj,est.faixa),n=c.p.volta?Math.floor(c.d/c.p.volta+1e-9)+1:0;
  $('clock').textContent=tempo(c.t);$('left').textContent=num(c.d/1000,2)+' km';
  const vt=!n?'':c.p.voltas?`${Math.min(c.p.voltas,n)}/${c.p.voltas}`:String(n);
  $('board').innerHTML=`<div class="row${flag(25)?'':' semfl'}"><i>1</i><span class="c" style="background:#009e69"></span>${flag(25)}<span class="nm">${esc(nomeA())}</span><u>${n?'Volta '+vt:est.v>=1?tempo(3600/est.v):''}</u></div>`+c.parc.slice(-3).map((q,i,a)=>{const k=c.parc.length-a.length+i+1;return`<div class="row v"><i>${k}</i><span class="nm">Volta ${k}</span><u>${tempo(q)}</u></div>`}).join('');
  $('pm').className='n'+(c.auto?'':' man');$('pm').innerHTML=`<small>${esc(est.nome)}</small><div class="big">${est.v>=1?tempo(3600/est.v):'--:--'}<em>/km</em></div><div><span>${num(est.v)} km/h</span><span>${est.fc?est.fc+' bpm':''}</span></div><div class="est"><span>Inclinação</span><b>${pct(est.i)}</b></div><div><span>${c.auto?'Comando':'Ajuste para'}</span><span>${pct(c.auto&&c.env!=null?c.env:x)}</span></div>`;
  $('b-auto').className=c.auto?'ativo':'';$('b-auto').textContent=c.auto?'Automático':'Manual';if(est.sim)$('sv').textContent=num(est.vq,0)+' km/h';
  if(!aj.cheio)$('lp').innerHTML=`<b>${est.v>=1?tempo(3600/est.v):'--:--'}<em>/km</em></b><span>${tempo(c.t)}</span><span>${num(c.d/1000,2)} km</span><span class="${c.auto?'':'man'}">${c.auto?'':'Manual '}${pct(est.i)}</span>${n&&(n>1||c.p.voltas>1)?`<span>Volta ${vt}</span>`:''}${est.fc?`<span>${est.fc} bpm</span>`:''}`;
  if(c.tres)cena.telao(tempo(c.t),(n?'VOLTA '+vt+'  ·  ':'')+num(c.d/1000,2)+' KM',nomeA().toUpperCase());tira();
}
function cor(g){return g<-.75?'#4f9fd6':g<1.5?'#3fae7a':g<4?'#d3c02f':g<7?'#ea8a2c':'#e0492f'}
function tela(c){const r=c.getBoundingClientRect(),k=Math.min(2,devicePixelRatio||1),w=Math.round(r.width*k),h=Math.round(r.height*k);if(c.width!==w||c.height!==h){c.width=w;c.height=h}const x=c.getContext('2d');x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,r.width,r.height);return[x,r.width,r.height]}
function faixaPerfil(x,p,a,b,X,Y,base){
  const n=Math.max(40,Math.min(240,(b-a)/DX|0)),s=(b-a)/n;
  for(let i=0;i<n;i++){const d=a+i*s,e=d+s;if(e<=0||d>=p.D)continue;const d1=Math.max(0,d),d2=Math.min(p.D,e);x.fillStyle=cor(inclEm(p,(d1+d2)/2));x.beginPath();x.moveTo(X(d1),base);x.lineTo(X(d1),Y(eleEm(p,d1)));x.lineTo(X(d2)+.6,Y(eleEm(p,d2)));x.lineTo(X(d2)+.6,base);x.fill()}
}
function mini(c,p){const[x,w,h]=tela(c),L=p.volta||p.D,lo=Math.min(...p.ele),hi=Math.max(...p.ele),a=Math.max(p.volta?12:25,hi-lo);faixaPerfil(x,p,0,L,d=>d/L*w,e=>h-4-(e-lo)/a*(h-8),h)}

function desenha(){
  const[x,w,h]=tela($('dois')),p=C.p,d=C.d,H=h-Math.min(150,h*.3),a=d-120,b=d+Math.max(420,w*.7),X=q=>(q-a)/(b-a)*w;
  let lo=1e9,hi=-1e9;for(let q=Math.max(0,a);q<=Math.min(p.D,b);q+=DX){const e=eleEm(p,q);lo=Math.min(lo,e);hi=Math.max(hi,e)}
  const alt=Math.max(24,hi-lo),m=(hi+lo)/2;C.m=C.m==null?m:C.m+(m-C.m)*.06;C.a=C.a==null?alt:C.a+(alt-C.a)*.06;
  const Y=e=>H*.66-(e-C.m)/C.a*H*.42;
  x.save();x.beginPath();x.rect(0,0,w,H);x.clip();faixaPerfil(x,p,a,b,X,Y,H);
  x.font='600 15px "Barlow Condensed",sans-serif';x.textAlign='center';
  for(let q=Math.ceil(Math.max(0,a)/100)*100;q<Math.min(p.D,b);q+=100){const g=inclEm(p,q);x.fillStyle='#0a0f0d';if(Y(eleEm(p,q))<H-26)x.fillText(pct(g),X(q),H-9)}
  if(b>p.D){x.fillStyle='#fff';x.fillRect(X(p.D)-2,Y(eleEm(p,p.D))-54,3,54);x.textAlign='right';x.fillText('CHEGADA',X(p.D)-8,Y(eleEm(p,p.D))-42)}
  const cx=X(d),cy=Y(eleEm(p,d)),f=C.fase==='corre'?C.t*est.v*.9:0;corredor(x,cx,cy,f);x.restore();
}
function corredor(x,cx,cy,f){
  const s=Math.sin(f),k=Math.cos(f);x.save();x.translate(cx,cy-3);x.strokeStyle='#fff';x.fillStyle='#fff';x.lineWidth=5;x.lineCap=x.lineJoin='round';
  const L=(...p)=>{x.beginPath();p.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.stroke()};
  for(const z of[1,-1]){const q=s*z,r=Math.max(0,k*z);L([0,-25],[q*9+2,-13],[q*13-5*r,-1-9*r])}
  L([0,-25],[4,-44]);for(const z of[1,-1]){const q=-s*z;L([4,-42],[q*8+1,-33],[q*11+7,-35])}
  x.beginPath();x.arc(7,-53,6,0,7);x.fill();x.restore();
}

/* altimetria da volta inteira e mapa do circuito */
function tira(){
  if(!aj.cheio){const p=C.p,L=p.volta||p.D,d=C.d>=p.D?L:C.d%L,[x,w,h]=tela($('alt')),mm=C.mm??=[Math.min(...p.ele),Math.max(...p.ele)],X=q=>q/L*w,Y=e=>h-3-(e-mm[0])/Math.max(8,mm[1]-mm[0])*(h-12),f=(a,b,c)=>{x.fillStyle=c;x.beginPath();x.moveTo(X(a),h);for(let i=0;i<=80;i++){const q=a+(b-a)*i/80;x.lineTo(X(q),Y(eleEm(p,q)))}x.lineTo(X(b),h);x.fill()};
    f(0,L,'#ffffff47');f(0,d,'#c3b422d9');x.fillStyle='#fff';x.beginPath();x.arc(Math.max(5,Math.min(w-5,X(d))),Y(eleEm(p,d)),4.5,0,7);x.fill()}else tiraCheia();
  if(C.tres)tiraMapa()}
function tiraCheia(){
  const p=C.p,L=p.volta||p.D,d=C.d>=p.D?L:C.d%L,[x,w,h]=tela($('alt')),mm=C.mm??=[Math.min(...p.ele),Math.max(...p.ele)],X=q=>10+q/L*(w-20),b=h-17,Y=e=>b-4-(e-mm[0])/Math.max(8,mm[1]-mm[0])*(b-14);
  faixaPerfil(x,p,0,L,X,Y,b);x.fillStyle='#0a0f0d80';x.fillRect(10,0,X(d)-10,b);x.fillStyle='#fff';x.fillRect(X(d)-1.5,2,3,b-2);x.beginPath();x.arc(X(d),Y(eleEm(p,d)),5,0,7);x.fill();
  x.font='600 13px Barlow,sans-serif';x.fillStyle='#fff';const km=L/1000,ps=km>40?10:km>16?5:km>6?2:km>1.5?1:.25;for(let k=0;k<km-ps*.6;k+=ps){x.textAlign=k?'center':'left';x.fillText(num(k,ps<1?2:0),X(k*1000),h-4)}x.textAlign='right';x.fillText(num(km,km%1?2:0)+' km',X(L),h-4);
}
function tiraMapa(){
  const p=C.p,L=p.volta||p.D,d=C.d>=p.D?L:C.d%L;
  const[m,W,H]=tela($('mapa')),T=C.map??=(()=>{const q=Parque.q,a=q.map(v=>v[0]),c=q.map(v=>v[1]);return[Math.min(...a),Math.max(...a),Math.min(...c),Math.max(...c)]})(),k=Math.min((W-16)/(T[1]-T[0]),(H-16)/(T[3]-T[2])),pt=q=>[W/2+(q[0]-(T[0]+T[1])/2)*k,H/2-(q[1]-(T[2]+T[3])/2)*k];
  m.lineJoin='round';for(const[lw,cor]of[[5,'#0a0f0d59'],[2.2,'#fff']]){m.lineWidth=lw;m.strokeStyle=cor;m.beginPath();Parque.q.forEach((q,i)=>{const[a,b]=pt(q);i?m.lineTo(a,b):m.moveTo(a,b)});m.closePath();m.stroke()}const[a,c]=pt(Parque.q[Math.floor(d/L*Parque.q.length)%Parque.q.length]);m.fillStyle='#c3b422';m.strokeStyle='#0a0f0d';m.beginPath();m.arc(a,c,5.5,0,7);m.fill();m.stroke();
}
addEventListener('resize',()=>{if(telaA==='hud')enquadra();else cena.tam([0,innerHeight]);if(telaA==='ind')pintaPerc()});

/* ---------- Início ---------- */
if(matchMedia('(pointer:coarse)').matches)document.body.classList.add('movel');
$('loadp').textContent='Preparando pista, arenas e árvores…';log('Bluetooth '+(navigator.bluetooth?'disponível':'indisponível')+' | '+navigator.userAgent);
setTimeout(()=>{cena=Parque.cria();veste();cena.genero(aj.gen);cena.aoBaixar=()=>{if(telaA==='ind')pintaAj()};if(aj.hi!==null)cena.graficos(aj.hi);if(aj.hora==='tarde')cena.hora('tarde');tela_('menu');window.ready3d=true;cena.quadro(menuD,9.8,.05,.01);$('load').remove();requestAnimationFrame(quadro)},60);
