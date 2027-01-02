# Monta /corridavirtual a partir destas fontes e do próprio Raia Virtual (motor gráfico, estilos, corpos, céu).
# Uso: npm install (em src/) e python3 monta.py <repositório> <pasta de saída>
import subprocess,shutil,pathlib,sys,hashlib
A=pathlib.Path(__file__).resolve().parent;R=pathlib.Path(sys.argv[1]);O=pathlib.Path(sys.argv[2]);O.mkdir(parents=True,exist_ok=True)
for f in('corpo.js','gente.js','ceu.js','bandeiras.js','pele-m-clara.jpg','pele-f-clara.jpg','pele-m-escura.jpg','pele-f-escura.jpg'):shutil.copy(R/'raiavirtual'/f,A/'src'/f)
subprocess.run([sys.executable,'src/extrai.py',str(R)],check=True,cwd=A)
(A/'src/entrada.js').write_text("import {criaCena} from './cena.js';import P from '../parque.js';import B from './bandeiras.js';window.Parque={cria:criaCena,z:P.z,q:P.q,bandeiras:B};")
subprocess.run(['src/node_modules/.bin/esbuild','src/entrada.js','--bundle','--minify','--format=iife','--loader:.jpg=dataurl','--loader:.json=json','--resolve-extensions=.js,.json','--outfile='+str(O/'cena.js'),'--log-level=error','--legal-comments=none'],check=True,cwd=A)
raia=(R/'raiavirtual/index.html').read_text();css=raia[raia.index(':root{'):raia.index('</style>')].replace('./bandeiras.png','../raiavirtual/bandeiras.png')
app=(A/'app.js').read_text();v=hashlib.sha1((O/'cena.js').read_bytes()).hexdigest()[:10]
(O/'index.html').write_text((A/'app.html').read_text().replace('/*CSS-RAIA*/',css).replace('VERSAO',v).replace('/*APP*/',app))
(O/'app.webmanifest').write_text('''{"id":"/corridavirtual/","name":"Corrida Virtual","short_name":"Corrida Virtual","description":"Corrida na esteira em 3D, com inclinação pela altimetria e esteiras ligadas por Bluetooth.","lang":"pt-BR","start_url":"/corridavirtual/","scope":"/corridavirtual/","display":"fullscreen","orientation":"any","background_color":"#0a0f0d","theme_color":"#0a0f0d","categories":["sports","fitness"],"icons":[{"src":"./icones/192.png","sizes":"192x192","type":"image/png"},{"src":"./icones/512.png","sizes":"512x512","type":"image/png"},{"src":"./icones/512-m.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]}''')
shutil.copy(A/'marca.webp',O/'marca.webp');shutil.copytree(A/'tex',O/'tex',dirs_exist_ok=True);shutil.copytree(A/'icones',O/'icones',dirs_exist_ok=True)
print('ok',(O/'cena.js').stat().st_size,(O/'index.html').stat().st_size)
