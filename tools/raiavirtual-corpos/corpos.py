"""Gera raiavirtual/corpo.js e as texturas dos atletas (raiavirtual/pele-*.jpg, cabelo-*.webp).
esqueleto.js guarda pesos do esqueleto, faixas do uniforme e a mão fechada, por vértice da malha base."""
from comum import *
import sys
from PIL import ImageFilter
arr = lambda c, k, t, n: np.frombuffer(base64.b64decode(c[k]), t).reshape(-1, n)
OLHO = [np.arange(14598, 14670), np.arange(14670, 14742)]; IDS = np.r_[np.arange(13380), *OLHO]
U = 'macrodetails/universal-%s-young-%smuscle-%sweight'; R = 'macrodetails/%s-%s-young'
# forma com que o esqueleto.js foi feito (recuperada por mínimos quadrados, erro de 2 mm); serve para achar a mão fechada
VELHO = {'m': (9.081, -.186 + 0, -.001, {R % ('african', 'male'): .369, R % ('asian', 'male'): .148, R % ('caucasian', 'male'): .391, U % ('male', 'average', 'min'): .181, U % ('male', 'average', 'max'): .013, U % ('male', 'max', 'average'): .733, U % ('male', 'max', 'min'): 0, U % ('male', 'max', 'max'): .007}),
         'f': (9.194, 0, 0, {R % ('african', 'female'): .415, R % ('asian', 'female'): .018, R % ('caucasian', 'female'): .528, U % ('female', 'average', 'min'): .192, U % ('female', 'max', 'min'): .076, U % ('female', 'max', 'average'): .468, U % ('female', 'max', 'max'): .043})}
NOVO = {'m': {R % ('african', 'male'): .30, R % ('caucasian', 'male'): .66, U % ('male', 'max', 'average'): .66, U % ('male', 'average', 'average'): .10, U % ('male', 'max', 'min'): .20,
              'torso/torso-muscle-pectoral-decr': 1, 'measure/measure-waist-circ-incr': .8, 'torso/torso-vshape-incr': .55, 'torso/torso-scale-horiz-incr': .25, 'neck/neck-scale-horiz-incr': .35, 'hip/hip-scale-horiz-decr': .25,
              'armslegs/l-upperarm-shoulder-muscle-incr': .35, 'armslegs/l-upperarm-muscle-incr': .25, 'armslegs/l-lowerleg-muscle-incr': .3, 'stomach/stomach-tone-incr': .3},
        'f': {R % ('african', 'female'): .22, R % ('caucasian', 'female'): .74, U % ('female', 'max', 'min'): .20, U % ('female', 'max', 'average'): .45, U % ('female', 'average', 'average'): .30,
              'torso/torso-vshape-incr': .15, 'armslegs/l-upperarm-shoulder-muscle-incr': .2}}
saida = {'bones': BONES, 'tris': 0}
for k in 'mf':
    c = CORPO0[k]; si, sw, fld, ex = arr(c, 'si', 'u1', 4), arr(c, 'sw', 'u1', 4), arr(c, 'fld', 'i1', 4).astype(float), arr(c, 'ex', 'i1', 2)
    lo, hi = np.array(c['lo']), np.array(c['hi']); P = lo + arr(c, 'pos', '<u2', 3) / 65535 * (hi - lo)
    s, *_, w = VELHO[k]; velha = forma(w)
    T = np.c_[P[:, 2], P[:, 1], -P[:, 0]] * s; tron = np.isin(si[:, 0], range(1, 6)); T += np.array([0, 1, 1]) * (velha[IDS] - T)[tron].mean(0)
    d = T - velha[IDS]; mao = np.isin(si[:, 0], [BONES.index('handL'), BONES.index('handR')]); peso = np.where(np.isin(si, [BONES.index('handL'), BONES.index('handR')]), sw, 0).sum(1) / 255.
    nova = forma(NOVO[k]); f = nova.copy(); f[:13380] += (d * peso[:, None])[:13380]
    # o tecido do uniforme não acompanha cada dobra do peito: alisa a frente do tronco
    tc = tris([q for q in F0['body']])[:, :, 0]; L = vizinhos(13380, tc); fr = np.isin(si[:13380, 0], [2, 3]) & (fld[:13380, 0] > 0); m = fr.astype(float)
    for _ in range(3): m = np.minimum(m, L @ m + .15)
    for _ in range(140 if k == 'm' else 4):
        for z in (.62, -.625): f[:13380] += (L @ f[:13380] - f[:13380]) * m[:, None] * z   # ida e volta: tira o relevo sem afinar o corpo
    for l in (-1, 1):   # o tecido esticado apaga os detalhes pequenos do peito e o umbigo
        q = np.where(fr & (f[:13380, 0] * l > .3), f[:13380, 2], -9).argmax(); g = np.linalg.norm(f[:13380] - f[q], axis=1); z = np.clip(1.6 - g / (.45 if k == 'm' else .35), 0, 1) * fr
        for _ in range(90): f[:13380] += (L @ f[:13380] - f[:13380]) * z[:, None] * .8
    # bordas do uniforme mais regulares
    fl = fld[:13380].copy()
    for _ in range(3): q = L @ fl; b = np.abs(fl[:, :1]) < 110; fl[:, :1] = np.where(b, q[:, :1] * .6 + fl[:, :1] * .4, fl[:, :1])
    fld[:13380] = fl
    # referencial do app: x para trás, y para cima, z para a esquerda do atleta
    off = nova[sorted({c[0] for q in F0['joint-spine-1'] for c in q})].mean(0); s1 = np.array([-c['j']['s3'][0] * s, c['j']['s3'][1] * s]); ty, tz = off[1] - s1[1], off[2] - s1[0]
    app = lambda v: np.c_[-(v[:, 2] - tz) / s, (v[:, 1] - ty) / s, v[:, 0] / s]
    J = lambda n: app(junta(f, n)[None])[0]; j = {}
    for a, b in dict(sho='shoulder', elb='elbow', wri='hand', k2='finger-2-1', k5='finger-5-1', hip='upper-leg', kne='knee', ank='ankle', toe='toe-2-1', cla='clavicle', eye='eye').items():
        for l in 'LR': j[b and a + l] = J(f'{l.lower()}-{b}')
    for a, b in dict(s1='pelvis', s2='spine-3', s3='spine-1', neck='neck', head='head').items(): j[a] = J(b)
    j0 = {a: np.array(b) for a, b in c['j'].items()}
    for l in 'LR': j['grip' + l] = j['wri' + l] + (j0['grip' + l] - j0['wri' + l]); j['fam' + l] = (j['elb' + l] + j['wri' + l]) / 2
    P = app(f[IDS]); cab = P[:13380][si[:13380, 0] == 5]; j['top'] = np.array([cab[cab[:, 1].argmax(), 0], cab[:, 1].max(), 0]); j['headmin'] = np.array([cab[:, 0].max(), j['top'][1], 0]); j['headmax'] = np.array([cab[:, 0].min(), j['top'][1], 0])
    te = cab[cab[:, 1] > j['eyeL'][1] + .015]; j['headw'] = np.array([0, 0, te[:, 2].max()])
    # tênis: substitui o pé, que some por baixo
    tv, tf, tuv, some = peca('clothes/shoes05', f); some = {q for q in some if q < 13380}
    # junta corpo e olhos, com uv
    fc = tris([q for q in F0['body'] if not all(c[0] in some for c in q)]); ol = tris(F0['helper-l-eye'] + F0['helper-r-eye']); m_ = {v: i for i, v in enumerate(IDS)}; ol = ol.copy(); ol[:, :, 0] = np.vectorize(m_.get)(ol[:, :, 0]); fc = np.r_[fc, ol]
    vi, ui, t = solda(fc); p = P[vi]
    # sombra das dobras: quanto o ponto fica para dentro da média da vizinhança
    n0 = normais(P[:13380], tc); q = P[:13380]; cav = np.zeros(13380); y = q.copy()
    for it in range(1, 41):
        y = L @ y
        if it in (4, 14, 40): cav += np.clip(((y - q) * n0).sum(1) / {4: .004, 14: .010, 40: .022}[it], -1, 1) * {4: .3, 14: .35, 40: .35}[it]
    cv = np.clip(np.r_[cav, np.zeros(144)] * 127, -127, 127).astype('i1')
    lo, hi = p.min(0), p.max(0)
    # óculos: lente que contorna o rosto com folga, com recorte no nariz
    e = (j['eyeL'] + j['eyeR']) / 2; ox = j['head'][0] - .01; ang = np.linspace(-1.32, 1.32, 45); hs = np.linspace(0, 1, 7); C = P[:13380]; C = C[(si[:13380, 0] == 5) & (C[:, 0] < ox + .03)]
    a_ = np.arctan2(C[:, 2], ox - C[:, 0]); r_ = np.hypot(C[:, 2], ox - C[:, 0]); fx = (C[:, 1] > e[1] - .016) & (C[:, 1] < e[1] + .024)
    rr = np.array([r_[fx & (abs(a_ - a) < .10)].max() if (fx & (abs(a_ - a) < .10)).any() else .08 for a in ang]); rr = np.maximum(rr, rr[::-1])
    for _ in range(3): rr[1:-1] = np.maximum(rr[1:-1], (rr[:-2] + rr[2:]) / 2)
    for _ in range(4): rr[1:-1] = (rr[:-2] + rr[1:-1] + rr[2:]) / 3
    gl = []
    for i, a in enumerate(ang):
        x = abs(a) / 1.32; cima = .021 * (1 - .45 * x ** 3); baixo = -.021 * (1 - .8 * x ** 2.2) + .017 * np.exp(-(a / .13) ** 2)
        for h in hs: rho = rr[i] + .0035 + .002 * (1 - (2 * h - 1) ** 2); gl.append([ox - rho * np.cos(a), e[1] + .001 + baixo + (cima - baixo) * h, rho * np.sin(a)])
    # boné: contorna o crânio com folga
    crn = P[:13380][(si[:13380, 0] == 5) & (P[:13380, 1] > e[1] + .012)]; cc = np.array([(j['headmin'][0] + j['headmax'][0]) / 2 + .005, e[1] + .028, 0]); dv = crn - cc; rd = np.linalg.norm(dv, axis=1); dn = dv / rd[:, None]; bo = []; NA, NB = 32, 12
    kt = cKDTree(dn)
    for b in range(NB + 1):
        fi = b / NB * np.pi / 2
        for a in range(NA):
            z = np.array([-np.cos(fi) * np.cos(a / NA * 2 * np.pi), np.sin(fi), np.cos(fi) * np.sin(a / NA * 2 * np.pi)]); i = kt.query_ball_point(z, .16); r = rd[i].max() if i else rd[kt.query(z)[1]]; bo.append((r, z))
    r = np.array([x[0] for x in bo]).reshape(NB + 1, NA)
    for _ in range(3): r = (r * 2 + np.roll(r, 1, 1) + np.roll(r, -1, 1) + np.r_[r[:1], r[:-1]] + np.r_[r[1:], r[-1:]]) / 6
    r[-1] = r[-1].mean(); bo = cc + np.array([x[1] for x in bo]) * (r.ravel()[:, None] + .006)
    # tênis e cabelo já no referencial do app
    def malha(v, fc_, uv):
        a, b, t_ = solda(fc_); q = app(v)[a]; l, h = q.min(0), q.max(0); return dict(n=len(a), lo=l.tolist(), hi=h.tolist(), pos=b64(np.round((q - l) / (h - l) * 65535).astype('<u2')), uv=b64(np.round(np.clip(uv[b], 0, 1) * 65535).astype('<u2')), idx=b64(t_.astype('<u2')))
    esq = tv[:, 0] > 0
    tn = {l: malha(tv, tf[(esq[tf[:, :, 0]].all(1)) == (l == 'L')], tuv) for l in 'LR'}
    cab_ = {}
    for n in (['short02', 'short04'] if k == 'm' else ['ponytail01']): v, fcb, uvb, _ = peca('hair/' + n, f); cab_[n] = malha(v, fcb, uvb)
    R5 = lambda a: np.round(np.asarray(a), 4).tolist()
    saida[k] = dict(n=len(vi), lo=lo.tolist(), hi=hi.tolist(), pos=b64(np.round((p - lo) / (hi - lo) * 65535).astype('<u2')), idx=b64(t.astype('<u2')), uv=b64(np.round(UV0[ui] * 65535).astype('<u2')), si=b64(si[vi]), sw=b64(sw[vi]),
        fld=b64(np.round(fld[vi]).astype('i1')), ex=b64(ex[vi]), cav=b64(cv[vi]), j={a: R5(b) for a, b in j.items()}, oculos=R5(gl), bone=R5(bo), tenis=tn, cabelo=cab_)
    print(k, 'vertices', len(vi), 'faces', len(t), 'altura', round(float(np.ptp(P[:, 1])), 3), 'ombros', round(float(np.ptp(j['shoL'] - j['shoR'])), 3), {n: x['n'] for n, x in cab_.items()})
open(APP + 'corpo.js', 'w').write('// Corpos, cabelos e tênis: MakeHuman (CC0), reduzidos e preparados para a remada. Gerado por tools/raiavirtual-corpos/corpos.py\nexport default ' + json.dumps(saida, separators=(',', ':')) + ';\n')
if '--tex' in sys.argv:
    for n, o in (('m-clara', 'young_lightskinned_male_diffuse2'), ('m-escura', 'young_darkskinned_male_diffuse'), ('f-clara', 'young_lightskinned_female_diffuse3'), ('f-escura', 'young_darkskinned_female_diffuse')):
        i = Image.open(f'{MHD}skins/textures/{o}.png').convert('RGB').resize((1024, 1024), Image.LANCZOS); a = np.asarray(i).copy(); med = a[120:300, 330:440].reshape(-1, 3).mean(0)
        x = a[505:870, 100:640].astype(float); a[505:870, 100:640] = (x * .55 + med * .45).astype('u1')   # joelhos menos avermelhados
        q = Image.new('L', (1024, 1024)); from PIL import ImageDraw; g = ImageDraw.Draw(q)   # tronco fica sob o uniforme
        for c in ((150, 200, 610, 505), (285, 500, 420, 860), (975, 740, 1024, 1024)): g.rectangle(c, fill=255)
        q = np.asarray(q.filter(ImageFilter.GaussianBlur(9)))[..., None] / 255; a = (a * (1 - q) + med * q).astype('u1'); Image.fromarray(a).save(f'{APP}pele-{n}.jpg', quality=84, optimize=True); print(n, med)
    for n, o in (('short02', 'short02_diffuse'), ('short04', 'short04_diffuse'), ('ponytail01', 'ponytail01_diffuse')):
        i = Image.open(f'{MHD}hair/{n}/{o}.png').convert('RGBA'); a = np.asarray(i).astype(float); al = a[..., 3] > 128; g = a[..., :3] @ [.3, .6, .1]; g = g / g[al].mean() * 128; g = np.where(a[..., 3] > 8, g, 128)
        Image.merge('LA', [Image.fromarray(np.clip(g, 0, 255).astype('u1')), i.getchannel('A')]).convert('RGBA').resize((640, 640), Image.LANCZOS).save(f"{APP}cabelo-{n}.webp", quality=78, alpha_quality=80)
