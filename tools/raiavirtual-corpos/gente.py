"""Gera raiavirtual/gente.js: público e tripulação do barco de arbitragem. Pessoas do MakeHuman (CC0) já na pose, com poucas faces e a cor
de cada ponto tirada das texturas. Rode depois de corpos.py (usa o boné e os óculos de corpo.js). Unidade: metro; a pessoa olha para -z."""
from comum import *
import fast_simplification
c0 = CORPO0['m']; SI = np.frombuffer(base64.b64decode(c0['si']), 'u1').reshape(-1, 4)[:13380]; SW = np.frombuffer(base64.b64decode(c0['sw']), 'u1').reshape(-1, 4)[:13380] / 255.
U = 'macrodetails/universal-%s-young-%smuscle-%sweight'; R = 'macrodetails/%s-%s-young'
def corpo(sx, tom, peso, idade=0):
    g = {'m': 'male', 'f': 'female'}[sx]; w = {R % ('caucasian', g): .8 - .5 * tom, R % ('african', g): .2 + .5 * tom, U % (g, 'average', 'average'): 1 - abs(peso), U % (g, 'average', 'max' if peso > 0 else 'min'): abs(peso)}
    if sx == 'm': w['torso/torso-muscle-pectoral-decr'] = .7
    return forma(w)
A = lambda v: np.c_[-v[:, 2], v[:, 1], v[:, 0]] / 10     # app: frente -x, cima y, esquerda +z
PAI = dict(sp1='pel', sp2='sp1', che='sp2', neck='che', head='neck', cla='che', ua='cla', fa='ua', fb='fa', hand='fb', th='pel', sh='th', foot='sh')
def arco(a, b):
    a, b = a / np.linalg.norm(a), np.asarray(b, float) / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c + 1e-9)
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def matrizes(f, p):
    J = lambda n: A(junta(f, n)[None])[0]; M = {}
    tr = p.get('tronco', 0); g = p.get('gira', 0)
    ang = dict(pel=(tr * .3, 0), sp1=(tr * .7, g * .3), sp2=(tr, g * .6), che=(tr * 1.1, g), neck=(tr * .5, g * 1.2), head=(p.get('cabeca', 0), g * 1.4 + p.get('olha', 0)))
    piv = dict(pel='pelvis', sp1='spine-3', sp2='spine-2', che='spine-1', neck='neck', head='head'); ant = None
    for b in ('pel', 'sp1', 'sp2', 'che', 'neck', 'head'):
        o = J(piv[b]); r = ry(ang[b][1]) @ rz(ang[b][0]); q = o if ant is None else M[ant][0] @ o + M[ant][1]; M[b] = (r, q - r @ o); ant = b
    for l, s in (('L', 1), ('R', -1)):
        d = {k: np.array(v) * [1, 1, s] for k, v in {**p, **p.get(l, {})}.items() if k in ('ua', 'fa', 'th', 'sh', 'pe')}; M['cla' + l] = M['che']
        def osso(n, pai, a, b, alvo):
            o = J(f'{l.lower()}-{a}'); r = arco(J(f'{l.lower()}-{b}') - o, alvo); q = M[pai][0] @ o + M[pai][1]; M[n + l] = (r, q - r @ o)
        osso('ua', 'cla' + l, 'shoulder', 'elbow', d['ua']); osso('fa', 'ua' + l, 'elbow', 'hand', d['fa']); M['fb' + l] = M['fa' + l]; M['hand' + l] = M['fa' + l]
        osso('th', 'pel', 'upper-leg', 'knee', d['th']); osso('sh', 'th' + l, 'knee', 'ankle', d['sh']); osso('foot', 'sh' + l, 'ankle', 'toe-2-1', d.get('pe', np.array([-1, -.35, .15 * s])))
    return M
def move(v, si, sw, M):
    r = np.zeros_like(v)
    for i, b in enumerate(BONES):
        w = np.where(si == i, sw, 0).sum(1); k = w > 0
        if k.any(): r[k] += w[k, None] * (v[k] @ M[b][0].T + M[b][1])
    return r
def comps(n, t):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]]]); return cc(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1]
lin = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
IMG = {}
def img(p):
    if p not in IMG: IMG[p] = Image.open(MHD + p).convert('RGBA').resize((1024, 1024), Image.LANCZOS)
    return IMG[p]
def pessoa(f, pele, roupa, cabelo, pose, faces, tint=True, bone=None, oculos=False, colete=None, calca=None, tam=1.0):
    """faces: quantas para (cabeça, pele, camisa, calça, tênis, cabelo)"""
    M = matrizes(f, pose); kd = cKDTree(f[:13380]); partes = []; some = set()
    def junta_(v, fc, uv, im, n, mudar=None, masc=0, w=None, alfa=False):
        a, b, _ = solda(fc); co = np.zeros((len(v), 4)); co[a] = cor(im, uv[b]) if im is not None else [255, 255, 255, 255]; t = fc[:, :, 0]
        if alfa: t = t[(co[t][:, :, 3] > 90).sum(1) >= 2]
        c = co[:, :3]; c = mudar(c) if mudar else c; i = kd.query(v)[1] if w is None else None; s, q = (SI[i], SW[i]) if w is None else w
        us = np.unique(t); mp = np.zeros(len(v), int); mp[us] = np.arange(len(us)); vv = move(A(v), s, q, M)[us]; t = mp[t]; c = c[us]
        if len(t) > n:
            p, tt = fast_simplification.simplify(vv.astype('f4'), t.astype('i4'), target_count=n, agg=4); c = c[cKDTree(vv).query(p, k=4)[1]].mean(1); vv, t = p.astype(float), tt
        partes.append((vv, t, np.c_[c, np.full(len(c), masc)]))
    v, fc, uv, d = peca('clothes/' + roupa, f); some |= d; cp = comps(len(v), fc[:, :, 0]); im = img(f'clothes/{roupa}/{roupa}_diffuse.png'); alto = {c: v[cp == c, 1].mean() for c in np.unique(cp)}; corte = junta(f, 'pelvis')[1] + .9
    sup = np.array([alto[c] > corte for c in cp])[fc[:, 0, 0]]
    def cinza(c): g = c @ [.3, .6, .1]; g = np.clip(g / np.percentile(g, 75), .45, 1.12); return np.repeat(g[:, None] * 215, 3, 1)
    junta_(v, fc[sup], uv, im, faces[2], cinza if tint else (lambda c: cinza(c) / 215 * lin(tint_)) if (tint_ := roupa and pose.get('camisa')) else None, 255 if tint else 0)
    if (~sup).any(): junta_(v, fc[~sup], uv, im, faces[3], (lambda c: np.clip((c @ [.3, .6, .1])[:, None] / (c @ [.3, .6, .1]).mean(), .5, 1.3) * lin(calca)) if calca else None)
    v, fc, uv, d = peca('clothes/shoes05', f); some |= d; junta_(v, fc, uv, None, faces[4], lambda c: np.where(v[:, 1:2] < v[:, 1].min() + .28, 70, 225) * np.ones(3))
    F = tris([q for q in F0['body'] if not all(c[0] in some for c in q)]); cab = np.isin(SI[:, 0], [BONES.index('head'), BONES.index('neck')])[F[:, 0, 0]]; pi = img(f'skins/textures/{pele}.png')
    junta_(f[:13380], F[cab], UV0, pi, faces[0], w=(SI, SW)); junta_(f[:13380], F[~cab], UV0, pi, faces[1], w=(SI, SW))
    if cabelo and not (bone and cabelo[0] != 'ponytail01'):
        n, h = cabelo; v, fc, uv, _ = peca('hair/' + n, f); junta_(v, fc, uv, img(f'hair/{n}/{n}_diffuse.png'), faces[5], lambda c: np.clip((c @ [.3, .6, .1])[:, None] / max((c @ [.3, .6, .1]).mean(), 1), .5, 1.6) * lin(h), alfa=True)
    r = M['head']; CJ = json.loads((lambda s: s[s.index('default') + 7:].strip().rstrip(';'))(open(APP + 'corpo.js').read()))['m']; hj = np.array(CJ['j']['head']); esc = .908; o = A(junta(f, 'head')[None])[0]
    def rigida(l, na, nb, fecha, c):
        q = (np.array(l) - hj) * esc + o; t = []
        for b in range(nb - 1):
            for a in range(na if fecha else na - 1): x, y = b * na + a, b * na + (a + 1) % na; t += [[x, y, x + na], [y, y + na, x + na]]
        partes.append((q @ r[0].T + r[1], np.array(t), np.c_[np.tile(lin(c), (len(q), 1)), np.zeros(len(q))]))
    if bone:
        l = CJ['bone']; rigida(l, 32, 13, True, bone); aba = []
        for u, y in ((0, 0), (.45, .002), (1, -.012)):
            for a in range(-6, 7): p = l[(a + 32) % 32]; w = np.cos(a / 6 * 1.45); aba.append([p[0] - u * .075 * w, p[1] + .002 + y - u * .012 * (1 - w), p[2] * (1 + u * .02)])
        rigida(aba, 13, 3, False, bone)
    if oculos: rigida(CJ['oculos'], 7, 45, False, '#0b0d12')
    if colete:   # colete salva-vidas: o tronco da camisa, inchado
        v, fc, uv, _ = peca('clothes/' + roupa, f); t = fc[:, :, 0]; i = kd.query(v)[1]; tr = np.isin(SI[i, 0], [BONES.index(x) for x in ('sp1', 'sp2', 'che')]) & (abs(v[:, 0]) < abs(junta(f, 'l-shoulder')[0]) * .92) & (v[:, 1] > corte - .2)
        t = t[tr[t].all(1)]; us = np.unique(t); mp = np.zeros(len(v), int); mp[us] = np.arange(len(us)); q = v[us]; t = mp[t]; L = vizinhos(len(q), t)
        for _ in range(12): q = q + (L @ q - q) * .5
        q = q + normais(q, t) * .42; co = np.tile(lin(colete), (len(q), 1)); fx = abs(q[:, 1] - (corte + 1.6)) < .16; co[fx] = [225, 228, 220]; co[(abs(q[:, 0]) < .07) & (q[:, 2] > 0)] = [40, 44, 48]; vv = move(A(q), SI[kd.query(v[us])[1]], SW[kd.query(v[us])[1]], M); partes.append((vv, t, np.c_[co, np.zeros(len(q))]))
    V, T_, C = [], [], []; n = 0
    for v, t, c in partes: V.append(v); T_.append(t + n); C.append(c); n += len(v)
    V, T_, C = np.concatenate(V) * tam, np.concatenate(T_), np.concatenate(C); V[:, 1] -= V[:, 1].min(); mao = (M['handL'][0] @ A(junta(f, 'l-hand-3')[None])[0] + M['handL'][1]); hip = A(junta(f, 'pelvis')[None])[0]; q = np.array([V[:, 0].mean(), 0, 0]); V[:, 0] -= hip[0]
    V = np.c_[-V[:, 2], V[:, 1], V[:, 0]]; lo, hi = V.min(0), V.max(0)
    print('  vértices', len(V), 'faces', len(T_), 'altura %.2f' % hi[1]); return dict(n=len(V), lo=np.round(lo, 4).tolist(), hi=np.round(hi, 4).tolist(), pos=b64(np.round((V - lo) / (hi - lo) * 65535).astype('<u2')), idx=b64(T_.astype('<u2')), cor=b64(np.clip(C, 0, 255).astype('u1')))
SENTA = dict(th=(-1, -.04, .16), sh=(-.12, -1, .02), tronco=.10); PE = dict(th=(-.02, -1, .09), sh=(.05, -1, .02))
DESC = dict(ua=(-.40, -.88, .16), fa=(-.88, -.32, -.18)); PALMA = dict(ua=(-.55, -.78, .16), fa=(-.72, .42, -.50)); ERGUE = dict(ua=(-.22, .72, .52), fa=(-.12, 1, .02)); SOLTO = dict(ua=(.02, -1, .17), fa=(-.16, -1, .06)); CEL = dict(ua=(-.50, -.80, .10), fa=(-.55, .75, -.36))
LM, DM, LF, DF = 'young_lightskinned_male_diffuse', 'young_darkskinned_male_diffuse', 'young_lightskinned_female_diffuse', 'young_darkskinned_female_diffuse'
M1, M2, M3, F1, F2, F3 = corpo('m', .1, -.1), corpo('m', .9, .15), corpo('m', .2, .75), corpo('f', .1, -.1), corpo('f', .9, .1), corpo('f', .2, .5)
P = (120, 130, 130, 110, 36, 60); T4, T6, L1, F01, F02 = 'male_casualsuit04', 'male_casualsuit06', 'male_casualsuit02', 'female_casualsuit01', 'female_casualsuit02'
OLD = 'old_lightskinned_male_diffuse'
publico = {
 'sentado': [(M1, LM, T4, ('short02', '#2a1b12'), {**SENTA, **DESC, 'olha': .15}), (F2, DF, F02, ('ponytail01', '#17100c'), {**SENTA, **PALMA}), (M3, OLD, L1, ('short02', '#8d8a86'), {**SENTA, **DESC, 'olha': -.3, 'tronco': .2}), (F1, LF, F01, ('ponytail01', '#6b4322'), {**SENTA, **CEL}), (M2, DM, T6, ('short04', '#14100d'), {**SENTA, **ERGUE}), (F3, 'middleage_lightskinned_female_diffuse', F01, ('bob02', '#4a2c18'), {**SENTA, **PALMA, 'olha': .25})],
 'pe': [(M2, DM, T4, ('short02', '#14100d'), {**PE, **ERGUE}), (F1, LF, F02, ('ponytail01', '#a37a45'), {**PE, **ERGUE, 'R': PALMA, 'gira': .2}), (M1, LM, L1, ('short02', '#4b2f1b'), {**PE, **PALMA}), (F2, DF, F01, ('ponytail01', '#17100c'), {**PE, **CEL})],
 'anda': [(M1, LM, T4, ('short02', '#2a1b12'), {**PE, **SOLTO}), (F2, DF, F02, ('ponytail01', '#17100c'), {**PE, **SOLTO}), (M3, OLD, T6, ('short02', '#8d8a86'), {**PE, **SOLTO}), (F1, LF, F01, ('ponytail01', '#6b4322'), {**PE, **SOLTO})]}
G = {k: [pessoa(*x[:5], P) for x in l] for k, l in publico.items()}
B = (1500, 1500, 1100, 700, 400, 900); FM = forma({**{R % ('caucasian', 'male'): .8, R % ('african', 'male'): .2}, U % ('male', 'average', 'average'): .5, U % ('male', 'max', 'average'): .5, 'torso/torso-muscle-pectoral-decr': 1})
G['piloto'] = pessoa(FM, LM, L1, None, {'th': (-.10, -1, .16), 'sh': (.12, -1, .02), 'ua': (-.42, -.88, .12), 'fa': (-.94, -.10, -.16), 'tronco': .08, 'camisa': '#f2f4f3'}, B, tint=False, bone='#f2f4f3', oculos=True, colete='#e8391d', calca='#26313c')
G['arbitro'] = pessoa(FM, DM, L1, None, {**SENTA, 'ua': (-.40, -.90, .14), 'fa': (-.90, -.25, -.12), 'R': {'ua': (-.55, -.55, .45), 'fa': (-.45, .80, -.35)}, 'olha': -.25, 'camisa': '#f2f4f3'}, B, tint=False, bone='#f2f4f3', oculos=True, colete='#ffc61a', calca='#26313c')
open(APP + 'gente.js', 'w').write('// Público e tripulação: pessoas, roupas e cabelos do MakeHuman (CC0), já na pose. Gerado por tools/raiavirtual-corpos/gente.py\nexport default ' + json.dumps(G, separators=(',', ':')) + ';\n'); print(os.path.getsize(APP + 'gente.js'))
