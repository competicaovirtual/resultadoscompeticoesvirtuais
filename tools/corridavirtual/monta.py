# Junta corrida-virtual.base.html com o cenário 3D (src/) em /corridavirtual/index.html.  Uso: npm install && python3 monta.py
import subprocess,shutil,pathlib
A=pathlib.Path(__file__).resolve().parent;R=A.parents[1]
for f in('corpo.js','gente.js','ceu.js','pele-m-clara.jpg','pele-f-clara.jpg'):shutil.copy(R/'raiavirtual'/f,A/'src'/f)
(A/'src/entrada.js').write_text("import {criaCena} from './cena.js';import P from '../parque.js';window.Parque={cria:criaCena,z:P.z,q:P.q};")
subprocess.run(['node_modules/.bin/esbuild','src/entrada.js','--bundle','--minify','--format=iife','--loader:.jpg=dataurl','--outfile=src/cena.min.js','--log-level=error','--legal-comments=none'],check=True,cwd=A)
s=(A/'corrida-virtual.base.html').read_text();assert s.count('/*CENA*/')==1
(R/'corridavirtual/index.html').write_text(s.replace('/*CENA*/',(A/'src/cena.min.js').read_text().replace('</script','<\\/script')))
