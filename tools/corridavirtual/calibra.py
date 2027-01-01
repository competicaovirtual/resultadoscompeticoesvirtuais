# Calcula a tabela de calibração da passada no próprio app e grava em src/calibra.js
from foto import *
with sync_playwright() as p:
    b,g=abre(p,300,300);t=g.evaluate('cena.tabela()');open('/home/claude/corrida/src/calibra.js','w').write('// Por velocidade (comprimentos de perna por segundo): abertura da passada, ajuste do quadril e cadência. Gerado por calibra.py\nexport default '+json.dumps(t,separators=(',',':')))
    for v in(5,8,12,16):
        m=g.evaluate('v=>{window.__mede=[];for(let i=0;i<120;i++)cena.soPose(v,1/60);return __mede.slice(60)}',v);a=sorted(min(x[1],x[2]) for x in m);print('v',v,'sola mais baixa (cm): min',round(a[0]*100,1),'mediana',round(a[30]*100,1),'max',round(a[-1]*100,1))
    for k in t:print(k,[(round(v*3.6*(.97 if k=='m' else .9),1),a,round(c*120)) for v,a,d,c in t[k][::3]])
    print(g.er[:2],g.evaluate('globalThis.__gir'))
