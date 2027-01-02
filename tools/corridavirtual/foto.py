import sys,http.server,threading,functools,json
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='/home/claude/resultadoscompeticoesvirtuais'));PT=s.server_port;threading.Thread(target=s.serve_forever,daemon=True).start()
def abre(p,w,h,**k):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':w,'height':h},**k);g.er=[];g.on('pageerror',lambda e:g.er.append(str(e)[:700]));g.on('console',lambda m:m.type=='error' and 'fonts.g' not in m.text and 'ERR_TUNNEL' not in m.text and g.er.append(m.text[:900]))
    g.goto(f'http://127.0.0.1:{PT}/corridavirtual/',wait_until='domcontentloaded')
    g.wait_for_function('window.ready3d',timeout=150000);return b,g
if __name__=='__main__':
  with sync_playwright() as p:
    b,g=abre(p,900,560);print('erros',g.er[:5]);g.evaluate("window.requestAnimationFrame=()=>0");g.wait_for_timeout(2500)
    for i,a in enumerate(sys.argv[1:]):
        if a=='menu':g.evaluate("tela_('menu');for(let k=0;k<3;k++)cena.quadro(20+k,9.8,.1,.05)")
        elif a=='ind':g.evaluate("abre(true);for(let k=0;k<2;k++)cena.quadro(20+k,9.8,.1,.05)")
        else:
            d,m,v=a.split(',');g.evaluate("""([d,m,v])=>{if(telaA!=='hud'){abre(true);$('b-larga').click();avisa('')}poeCam(m);est.v=+v;est.i=1.5;C.t=d/2.9;C.parc=[];for(let k=0;k<4;k++){C.d=+d+k*.35;cena.quadro(C.d,+v,k?.12:0,.03)}hud()}""",[float(d),m,v])
        g.wait_for_timeout(400);g.screenshot(path=f"/tmp/f{i}.jpg",type='jpeg',quality=85,timeout=120000)
    print(g.evaluate('cena.info()'),g.er[:5])
