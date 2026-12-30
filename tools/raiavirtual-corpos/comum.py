"""Peças comuns para montar os corpos da Raia Virtual com a malha e as texturas do MakeHuman (CC0).
MH  = pasta makehuman/ do repositório makehumancommunity/makehuman (malha base e alvos de forma)
MHD = pasta data/ do pacote makehuman-data 1.1.1 (peles, cabelos, roupas e tênis; hoje também CC0, ver LICENSE.md do projeto)"""
import os, json, base64, numpy as np
from PIL import Image
from scipy.spatial import cKDTree
MH = os.environ.get('MH', '/home/user/makehumancommunity/makehuman/makehuman/data/')
MHD = os.environ.get('MHD', '/tmp/mhd/x/usr/share/makehuman/data/')
AQUI = os.path.dirname(os.path.abspath(__file__)); APP = os.path.join(AQUI, '../../raiavirtual/')
b64 = lambda a: base64.b64encode(a.tobytes()).decode()

def base():
    V, UV, F = [], [], {}; g = ''
    for l in open(MH + '3dobjs/base.obj'):
        q = l.split()
        if not q: continue
        if q[0] == 'v': V.append([float(x) for x in q[1:4]])
        elif q[0] == 'vt': UV.append([float(x) for x in q[1:3]])
        elif q[0] == 'g': g = q[1]
        elif q[0] == 'f': F.setdefault(g, []).append([[int(x) - 1 for x in c.split('/')[:2]] for c in q[1:]])
    return np.array(V), np.array(UV), F
V0, UV0, F0 = base()
def alvo(n):
    d = np.zeros_like(V0)
    for l in open(MH + 'targets/' + n + '.target'):
        q = l.split()
        if len(q) == 4 and q[0][0] != '#': d[int(q[0])] = [float(x) for x in q[1:]]
    return d
def forma(pesos):
    f = V0.copy()
    for n, w in pesos.items():
        f += w * alvo(n)
        if '/l-' in n: f += w * alvo(n.replace('/l-', '/r-'))
    return f
junta = lambda f, n: f[sorted({c[0] for q in F0['joint-' + n] for c in q})].mean(0)
def tris(q):
    r = []
    for f in q:
        r.append([f[0], f[1], f[2]])
        if len(f) == 4 and f[3] != f[0]: r.append([f[0], f[2], f[3]])
    return np.array(r)
def peca(nome, f):
    """roupa, cabelo ou tênis ajustados ao corpo f. Devolve vértices, faces (n,3,2)=(vértice,uv), uv e vértices do corpo que a peça esconde"""
    d, n = nome.split('/')[0], nome.split('/')[1]; b = f'{MHD}{d}/{n}/{n}'; esc = {}; v = []; some = set(); modo = ''
    for l in open(b + '.mhclo'):
        q = l.split()
        if not q or q[0][0] == '#': continue
        if q[0] in ('x_scale', 'y_scale', 'z_scale'): esc[q[0][0]] = abs(f[int(q[1])] - f[int(q[2])])['xyz'.index(q[0][0])] / float(q[3])
        elif q[0] == 'verts': modo = 'v'
        elif q[0] == 'delete_verts': modo = 'd'
        elif q[0][0].isalpha(): continue
        elif modo == 'v':
            if len(q) == 1: v.append(f[int(q[0])])
            else: v.append(sum(f[int(q[i])] * float(q[3 + i]) for i in range(3)) + np.array([float(q[6 + i]) * esc.get('xyz'[i], 1) for i in range(3)]))
        elif modo == 'd':
            i = 0
            while i < len(q):
                if i + 1 < len(q) and q[i + 1] == '-': some.update(range(int(q[i]), int(q[i + 2]) + 1)); i += 3
                else: some.add(int(q[i])); i += 1
    z = np.load(b + '.npz', allow_pickle=True); fv, fu = z['fvert'].astype(int), z['fuvs'].astype(int)
    return np.array(v), tris([[[a, c] for a, c in zip(x, y)] for x, y in zip(fv, fu)]), z['texco'].astype(float), some
def solda(fc):
    """(n,3,2) -> índice único por par (vértice, uv)"""
    u, inv = np.unique(fc.reshape(-1, 2), axis=0, return_inverse=True); return u[:, 0], u[:, 1], inv.reshape(-1, 3)
def vizinhos(n, t):
    from scipy.sparse import coo_matrix, diags
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.r_[e, e[:, ::-1]]
    A = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A.data[:] = 1; g = np.asarray(A.sum(1)).ravel(); return diags(1 / np.maximum(g, 1)) @ A
def normais(v, t):
    n = np.zeros_like(v); c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for i in range(3): np.add.at(n, t[:, i], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def cor(img, uv):
    w, h = img.size; a = np.asarray(img).astype(float); x = np.clip((uv[:, 0] * w).astype(int), 0, w - 1); y = np.clip(((1 - uv[:, 1]) * h).astype(int), 0, h - 1); return a[y, x]
CORPO0 = json.loads((lambda s: s[s.index('default') + 7:].strip().rstrip(';'))(open(os.path.join(AQUI, 'esqueleto.js')).read()))
BONES = CORPO0['bones']
