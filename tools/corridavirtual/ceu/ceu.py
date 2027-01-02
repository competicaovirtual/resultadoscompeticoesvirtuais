import sys,base64,io,math,time
from PIL import Image
from playwright.sync_api import sync_playwright
t=int(sys.argv[1]);sx,sz=-.56,-.48
s=(sx,.66,sz) if not t else (sx*1.43,.235,sz*1.1);n=math.sqrt(sum(a*a for a in s));s=[a/n for a in s]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page();g.on('pageerror',lambda e:print(e));g.goto('file:///home/claude/corrida/ceu/ceu.html')
    N=g.evaluate('a=>bloco(a[0],a[1],a[2])',[0,s,t]);t0=time.time()
    for k in range(N):g.evaluate('a=>bloco(a[0],a[1],a[2])',[k,s,t])
    i=Image.open(io.BytesIO(base64.b64decode(g.evaluate('pega()').split(',')[1]))).convert('RGB');i.save(f'/home/claude/corrida/ceu/ceu{t}.png');print(N,time.time()-t0)
