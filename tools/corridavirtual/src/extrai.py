# Gera motor.js a partir do próprio Raia Virtual: mesmo renderizador, céu, água, folhagem, fachadas, público e acabamento de imagem
import pathlib,sys
R=pathlib.Path(sys.argv[1]);L=(R/'raiavirtual/index.html').read_text().split('\n')
def ate(a,b,sem=()):
    i=next(k for k,l in enumerate(L) if l.startswith(a));j=next(k for k in range(i+1,len(L)) if L[k].startswith(b))
    return '\n'.join(l for l in L[i:j] if not l.startswith(tuple(sem)) or not sem)
def um(a):return next(l for l in L if l.startswith(a))
out="""// GERADO por extrai.py a partir de raiavirtual/index.html. Não editar aqui: o motor gráfico é o mesmo do Raia Virtual.
import * as T from 'three';
import {Water} from 'three/examples/jsm/objects/Water.js';
import {EXRLoader} from 'three/examples/jsm/loaders/EXRLoader.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {Pass,FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';
import CEU from './ceu.js';
const $=i=>document.getElementById(i),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const cfg={hi:matchMedia('(pointer:fine)').matches?'ultra':true,hora:'dia',sc:'x',inv:false},PERC={x:{sol:[-.56,-.48]}},hq=()=>cfg.hi;
"""
out+=ate("const canvas=$('gl');","const std=")+'\n'
out+=ate("const std=","// folhagem",("const ATEX","function arteTex","function repinta","/* texturas que aceitam"))+'\n'
out+=ate("// folhagem","/* ===== percursos: relevo")+'\n'
out+=ate("function palmGeo","function soloMat")+'\n'
out+=ate("function predioMat","let lago=null")+'\n'
out+=ate("let comp=null,compK","/* foco de câmera: nos planos")+'\n'
out+=ate("function montaComp","function size(")+'\n'
out+="const poePr=x=>pr=x,lePr=()=>pr,leComp=()=>comp,leCompK=()=>compK;\n"
out+="export{T,cfg,hq,canvas,R,scene,cam,sun,SUN,HAZE,sky,water,clima,NOISE,b64,std,mesh,box,rnd,hash,vn,fb,label,leafTex,crownGeo,REL,mexe3,junta,ROUPA,pessoaGeo,genteMat,TORCE,POSES,leafMat,palmGeo,predioMat,montaComp,poePr,lePr,leComp,leCompK,clamp,ceuLuz};\n"
# tom mais natural que o da Raia: menos saturação, nitidez e vinheta
for a,b in(('mix(1.20,1.14,tar)','mix(1.05,1.06,tar)'),('(c-m)*.38','(c-m)*.22'),('c*=1.-.62*pow','c*=1.-.34*pow'),('vec3(-.012,.004,.020)','vec3(-.002,.001,.004)'),('c*c*(3.-2.*c),.26','c*c*(3.-2.*c),.20')):
    assert a in out,a;out=out.replace(a,b)
out=out.replace("'./ondas.jpg'","ONDAS").replace("const $=i=>","const ONDAS='../raiavirtual/ondas.jpg';const $=i=>",1)
pathlib.Path(__file__).with_name('motor.js').write_text(out);print(len(out))
