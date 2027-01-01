import asyncio
from playwright.async_api import async_playwright
MOCK = r'''
(()=>{const dv=b=>new DataView(Uint8Array.from(b).buffer);
class Ch extends EventTarget{constructor(r){super();this.r=r}async readValue(){return dv(this.r)}async startNotifications(){}emit(b){this.value=dv(b);this.dispatchEvent(new Event('characteristicvaluechanged'))}}
const T=window.T={v:0,i:0,alvo:0,cmds:[],nega:false,omite:true};
const s16=n=>[n&255,n>>8&255];
const cs={0x2acc:new Ch([0xc,0,0,0,3,0,0,0]),0x2ad5:new Ch([...s16(0),...s16(150),5,0]),0x2acd:new Ch([]),0x2ada:new Ch([]),0x2ad9:new Ch([])};T.cs=cs;
cs[0x2ad9].writeValueWithResponse=async d=>{const b=[...d];T.cmds.push(b);let r=1;if(b[0]===3){if(T.nega)r=2;else{const n=new DataView(d.buffer).getInt16(1,true)/10;T.alvo=n}}setTimeout(()=>cs[0x2ad9].emit([0x80,b[0],r]),20)};
setInterval(()=>{T.i+=Math.max(-.5,Math.min(.5,T.alvo-T.i));const sp=Math.round(T.v*100),i=Math.round(T.i*10);
 const f=(i||!T.omite)?0x0c:0x04;cs[0x2acd].emit([f,0,...s16(sp),1,0,0,...(f&8?[...s16(i),0,0]:[])])},200);
const dev=new EventTarget();dev.name='Movement FTMS';const g={connect:async()=>g,disconnect(){},getPrimaryService:async()=>({getCharacteristic:async c=>{if(!cs[c])throw Error();return cs[c]}})};dev.gatt=g;T.dev=dev;
Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>dev},configurable:true});})();
'''
GPX='<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Teste GPX</name><trkseg>'+''.join(f'<trkpt lat="{-15.8+i*0.0001:.5f}" lon="-48.0"><ele>{1000+i*11.12*0.05:.2f}</ele></trkpt>' for i in range(200))+'</trkseg></trk></gpx>'
async def toca(q):
  if not await q.evaluate("document.body.classList.contains('mexe')"):await q.mouse.click(195,300)
  await q.wait_for_timeout(450)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    import http.server,threading,functools
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(s,*a):pass
    sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/home/claude/resultadoscompeticoesvirtuais'));threading.Thread(target=sv.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{sv.server_port}/corridavirtual/';errs=[]
    # esteira falsa, protocolo completo
    c=await b.new_context(viewport={'width':390,'height':844}); await c.add_init_script(MOCK+';window.__t=1'); q=await c.new_page(); q.on('pageerror',lambda e:errs.append(str(e)))
    await q.goto(url,wait_until='domcontentloaded'); await q.wait_for_function('window.ready3d',timeout=150000); await q.evaluate("cena.quadro=()=>{};abre(false)"); await q.click('#b-con'); await q.wait_for_timeout(500); print('est',(await q.inner_text('#est')))
    await q.click('#b-teste'); await q.wait_for_timeout(3500); print('teste',await q.inner_text('#r-teste'))
    await q.wait_for_timeout(1500)
    await q.evaluate('perc=percursos[1]'); await q.evaluate("$('b-larga').click()"); await q.evaluate('T.cmds.length=0;T.v=18'); await q.wait_for_timeout(1000)
    await q.evaluate('C.d=130'); await q.wait_for_timeout(9000)
    print('comandos',await q.evaluate('T.cmds'),'esteira',await q.evaluate('[est.i,C.env,inclEm(C.p,C.d),C.auto,C.d]'))
    await q.evaluate('T.alvo=6'); await q.wait_for_timeout(1500); n=await q.evaluate('T.cmds.length')
    print('painel->',await q.evaluate('C.auto'),await q.inner_text('#call')); await q.evaluate('C.d=400'); await q.wait_for_timeout(3000); print('sem novos cmds',n==await q.evaluate('T.cmds.length'))
    await toca(q);await q.click('#b-auto'); await q.wait_for_timeout(4000); print('auto de volta',await q.evaluate('[C.auto,est.i,C.env]'))
    await q.evaluate('T.cs[0x2ada].emit([3])'); await q.wait_for_timeout(200); d=await q.evaluate('C.d'); n=await q.evaluate('T.cmds.length'); await q.wait_for_timeout(2500); print('chave',await q.inner_text('#call'),d==await q.evaluate('C.d'),n==await q.evaluate('T.cmds.length'))
    await toca(q);await q.click('#b-pausa'); await q.wait_for_timeout(500); await q.evaluate('T.dev.dispatchEvent(new Event("gattserverdisconnected"))'); await q.wait_for_timeout(200); print('queda',await q.inner_text('#call')); await q.wait_for_timeout(3000); print('volta',await q.evaluate('[est.ligado,est.controla,C.auto]'))
    await q.evaluate('T.nega=true;C.env=null'); await q.wait_for_timeout(8000); print('nega',await q.evaluate('C.auto'),await q.inner_text('#call'))
    await q.evaluate('T.nega=false;C.auto=true;C.env=null;C.d=C.p.D-8'); await q.wait_for_timeout(5000); print('fim',await q.inner_text('#final'),await q.evaluate('[T.cmds.at(-1), T.i]'))
    print('so inclinacao',await q.evaluate('[...new Set(T.cmds.map(c=>c[0]))]'),'erros',errs)
    await b.close()
asyncio.run(main())
