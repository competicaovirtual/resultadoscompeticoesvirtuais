// Artes do evento: imagens PNG e JPG enviadas para as placas, faixas, bandeiras, o barco de arbitragem e a transmissão.
// Cada item tem o seu tamanho; a imagem é recortada das bordas vazias e encaixada sem esticar.
// Itens com `fila` são faixas: vários patrocinadores lado a lado, em sequência que se repete. `vezes`: quantos trechos cabem na textura da cena.
// Itens com `pos` são grupos de bandeiras: cada posição aceita um país, um estado ou uma imagem.
import BAND from './bandeiras.js?v=2612301600';
export const ITENS = [
  { k: 'placas', n: 'Placas laterais: patrocinadores', onde: 'Grupos de três, dos dois lados do percurso', w: 1024, h: 170, pos: 12, col: 3, lista: true, bg: '#0b3d2b', fg: '#ffffff', txt: 'RAIA VIRTUAL' },
  { k: 'portico', n: 'Pórtico de chegada', onde: 'Faixa sobre a linha de chegada', w: 4096, h: 184, pos: 8, lista: true, fila: true, bg: '#009e69', fg: '#ffffff', txt: 'CHEGADA' },
  { k: 'deck', n: 'Bandeiras do deck de largada', onde: 'Uma atrás de cada raia', w: 512, h: 358, pos: 6, col: 3, bg: '#ffffff', fg: '#0b3d2b', txt: '' },
  { k: 'deckfaixa', n: 'Faixa do deck de largada', onde: 'Em toda a frente do deck', w: 4096, h: 64, pos: 8, lista: true, fila: true, bg: '#0b3d2b', fg: '#ffffff', txt: 'RAIA VIRTUAL' },
  { k: 'mastros', n: 'Bandeiras ao lado do deck de largada', onde: 'Quatro de cada lado, na largada', w: 512, h: 358, pos: 8, col: 4, bg: '#ffffff', fg: '#0b3d2b', txt: '' },
  { k: 'bandeiras', n: 'Bandeiras da chegada', onde: 'Quatro de cada lado, depois da linha', w: 512, h: 358, pos: 8, col: 4, bg: '#ffffff', fg: '#0b3d2b', txt: '' },
  { k: 'distancia', n: 'Placas de distância', onde: 'A metragem continua aparecendo ao lado da arte', w: 1024, h: 308, bg: '#ffffff', fg: '#0c2230', txt: '' },
  { k: 'faixa', n: 'Faixa da arquibancada', onde: 'Em toda a frente do público', w: 1536, h: 154, pos: 8, lista: true, fila: true, vezes: 4, bg: '#0b3d2b', fg: '#ffffff', txt: 'RAIA VIRTUAL' },
  { k: 'barco', n: 'Barco de acompanhamento', onde: 'Nos dois lados do barco do árbitro', w: 1024, h: 120, bg: '#f4f5f3', fg: '#0c2230', txt: 'ÁRBITRO' },
  { k: 'logo', n: 'Logo do evento', onde: 'Na transmissão, na tela de espera e no resultado', w: 600, h: 300, bg: '', fg: '#0c2230', txt: '' }
];
export const MODOS = [['inteira', 'Inteira'], ['cheia', 'Preencher'], ['repete', 'Repetir']];
const item = k => ITENS.find(i => i.k === k), BOA = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export let artes = {};                      // o que está na cena: { placas: { src, modo, cv, cor } }
let minhas = {};                            // o que foi enviado neste aparelho

/* recorta margens vazias ou de uma cor só e descobre a cor do fundo */
async function prepara(src) {
  const im = new Image(); im.src = src; await im.decode(); if (!im.width || !im.height) throw new Error('imagem vazia');
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data, px = (x, y) => (y * W + x) * 4, cantos = [px(0, 0), px(W - 1, 0), px(0, H - 1), px(W - 1, H - 1)], o = cantos[0];
  const igual = (a, b) => d[a + 3] < 12 && d[b + 3] < 12 || Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]) + Math.abs(d[a + 3] - d[b + 3]) < 36;
  let cor = null, r = [0, 0, W, H];
  if (cantos.every(k => igual(k, o))) {
    if (d[o + 3] > 240) cor = `rgb(${d[o]},${d[o + 1]},${d[o + 2]})`;
    let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!igual(px(x, y), o)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 > x0 && y1 > y0) r = [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  }
  // logo sem fundo: mede se é claro ou escuro, para não sumir na cor da placa
  let lum = 0, n = 0; for (let k = 0; k < d.length; k += 4 * 7) if (d[k + 3] > 128) { lum += d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11; n++; }
  return { im: c, r, cor, lum: n ? lum / n : 128, vaza: !cor && cantos.every(k => d[k + 3] < 12) };
}
/* arquivo do usuário → imagem de até 1800 pontos, em texto, para guardar e mandar para as outras telas */
export async function leArquivo(f) {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) throw new Error('Envie uma imagem PNG ou JPG.');
  if (f.size > 40e6) throw new Error('A imagem passa de 40 MB. Envie uma versão menor.');
  let b; try { b = await createImageBitmap(f); } catch { throw new Error('Não consegui abrir essa imagem. Salve de novo em PNG ou JPG e envie.'); }
  return reduz(b, b.width, b.height, 1800);
}
function reduz(b, w, h, max, q = .88) { const e = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * e)); c.height = Math.max(1, Math.round(h * e)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); return c.toDataURL('image/webp', q); }

function escreve(g, t, x, y, w, h, cor, k = .72) { g.fillStyle = cor; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = h * k; do g.font = `700 ${s}px "Barlow Condensed","Arial Narrow",sans-serif`; while (g.measureText(t).width > w * .92 && (s *= .94) > 6); g.fillText(t, x + w / 2, y + h * .54); }
function encaixa(g, a, x, y, w, h) {
  const [sx, sy, sw, sh] = a.r; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingQuality = 'high';
  if (a.modo === 'cheia') { const e = Math.max(w / a.im.width, h / a.im.height), W = a.im.width * e, H = a.im.height * e; g.drawImage(a.im, x + (w - W) / 2, y + (h - H) / 2, W, H); }
  else { const m = h * .10, e = Math.min((w - 2 * m) / sw, (h - 2 * m) / sh), W = sw * e, H = sh * e, n = a.modo === 'repete' ? Math.max(1, Math.floor((w + h * .1) / (W + h * .45))) : 1; for (let i = 0; i < n; i++) g.drawImage(a.im, sx, sy, sw, sh, x + w * (i + .5) / n - W / 2, y + (h - H) / 2, W, H); }
  g.restore();
}
const contraste = (bg, a) => { if (!a?.vaza || !bg) return bg; const v = parseInt(bg.slice(1), 16), l = (v >> 16) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11; return Math.abs(l - a.lum) > 100 ? bg : a.lum < 150 ? '#ffffff' : '#0b3d2b'; };
/* bandeiras prontas: só baixa as que aparecem na cena */
const PRONTAS = new Map(), CORES = ['#e0352b', '#1c62d1', '#f5c518', '#138a4e', '#7a35c4', '#f07a13'];
const existe = b => { if (b === 'nada') return true; const m = /^(cc|uf)-([a-z-]+)$/.exec(b); return !!m && Object.hasOwn(BAND[m[1]], m[2]); };
function pronta(b) { if (!PRONTAS.has(b)) { const im = new Image(); PRONTAS.set(b, im); im.onload = () => { im.ok = true; avisa(null, true); }; im.onerror = () => setTimeout(() => PRONTAS.delete(b), 8000); im.src = `./bandeiras/${b}.webp`; } const im = PRONTAS.get(b); return im.ok ? im : null; }
let daRaia = () => null; export const raias = f => daRaia = f;      // bandeira do atleta de cada raia
/* o que está em uma posição: a escolha dela, a de todas ou o padrão */
export const naPos = (k, p) => (p == null ? null : artes[k]?.pos?.[p]) || artes[k]?.todas || (k === 'deck' ? { b: 'auto' } : null);
/* patrocinadores de um item, em ordem, sem buracos */
export const patros = (k = 'placas') => Object.entries(artes[k]?.pos || {}).sort((a, b) => a[0] - b[0]).map(e => e[1]).filter(a => a?.im);
/* itens retirados da raia */
let fora = new Set(), minhaFora = fora; export const visto = (k, p) => !fora.has(k) && !(p != null && !item(k).lista && naPos(k, p)?.b === 'nada');
export function alterna(k) { const n = new Set(minhaFora); n.has(k) ? n.delete(k) : n.add(k); minhaFora = fora = n; artes = minhas; guarda(); avisa(k); }
const lerFora = v => new Set((Array.isArray(v?._fora) ? v._fora : []).filter(k => item(k)));
export function pintaBand(g, k, p, x, y, w, h) {
  const i = comFundo(k); if (i.lista) { const a = patros(k)[p]; g.fillStyle = i.fu || a?.cor || contraste(i.bg, a); g.fillRect(x, y, w, h); if (a) return encaixa(g, a, x, y, w, h); escreve(g, i.txt, x, y, w, h, i.fg); g.fillStyle = '#c3b422'; g.fillRect(x, y + h * .93, w, h * .07); return; }
  const a = naPos(k, p); g.fillStyle = CORES[p % 6]; g.fillRect(x, y, w, h); if (!a) return;
  if (a.b === 'nada') { g.clearRect(x, y, w, h); return; } if (a.b) { const b = a.b === 'auto' ? daRaia(p) : a.b, im = b && pronta(b); if (im) g.drawImage(im, x, y, w, h); return; }
  g.fillStyle = a.cor || contraste(i.bg, a); g.fillRect(x, y, w, h); encaixa(g, a, x, y, w, h);
}
/* cor de fundo escolhida para uma faixa; o texto padrão fica claro ou escuro conforme ela */
const HEX = /^#[0-9a-f]{6}$/, escura = c => { const v = parseInt(c.slice(1), 16); return (v >> 16) * .3 + (v >> 8 & 255) * .59 + (v & 255) * .11 < 150; };
const comFundo = k => { const i = item(k), f = artes[k]?.fundo; return f ? { ...i, bg: f, fu: f, fg: escura(f) ? '#ffffff' : '#0a0f0d' } : i; };
export const fundoDe = k => artes[k]?.fundo || item(k).bg;
export function fundo(k, c) { const r = { ...minhas }; if (c && HEX.test(c)) r[k] = { pos: {}, ...r[k], fundo: c }; else if (r[k]) { const { fundo: _, ...v } = r[k]; if (Object.keys(v.pos).length) r[k] = v; else delete r[k]; } minhas = artes = r; guarda(); avisa(k); }
/* patrocinadores lado a lado: cada um ocupa o espaço da sua marca, e a sequência se repete até encher a faixa.
   Inteira: a marca uma vez, com respiro; Preencher: a imagem toda, sem margem; Repetir: a marca três vezes seguidas */
function emFila(g, i, l, x, y, w, h) {
  const P = l.flatMap(a => a.modo === 'cheia' ? [[a, a.im.width / a.im.height * h]] : Array(a.modo === 'repete' ? 3 : 1).fill([{ ...a, modo: 'inteira' }, a.r[2] / a.r[3] * h * .8 + h * .5]));
  const t = P.reduce((s, v) => s + v[1], 0), n = Math.max(1, Math.floor(w / t)), e = w / (n * t); let p = x;
  for (let v = 0; v < n; v++) for (const [a, L] of P) { const f = p + L * e, x0 = Math.round(p), W = Math.round(f) - x0; g.fillStyle = i.fu || a.cor || contraste(i.bg, a); g.fillRect(x0, y, W, h); encaixa(g, a, x0, y, W, h); p = f; }
}
/* desenha um item no tamanho pedido, com a arte enviada ou com o visual padrão */
export function pinta(g, k, w, h, texto) {
  const i = comFundo(k), l = i.fila ? patros(k) : null, a = l ? l[0] : artes[k], q = i.vezes ? Math.round(w / h / (i.w / i.h)) : 1; g.clearRect(0, 0, w, h);
  if (l?.length > 1) { if (k !== 'portico') return emFila(g, i, l, 0, 0, w, h); const m = h * 5, d = (w - m) / 2; emFila(g, i, l, 0, 0, d, h); emFila(g, i, l, d + m, 0, d, h); g.fillStyle = i.bg; g.fillRect(d, 0, m, h); return escreve(g, i.txt, d, 0, m, h, i.fg); }
  if (q > 1) { const c = document.createElement('canvas'); c.width = Math.round(w / q); c.height = h; pinta(c.getContext('2d'), k, c.width, h); for (let n = 0; n < q; n++) g.drawImage(c, n * w / q, 0); return; }
  if (i.pos && !i.fila) { const lw = w / i.col, lh = h / Math.ceil(i.pos / i.col); for (let p = 0; p < i.pos; p++) pintaBand(g, k, p, p % i.col * lw, Math.floor(p / i.col) * lh, lw, lh); return; }
  const bg = i.fu || a?.cor || contraste(i.bg, a); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  if (k === 'distancia') { if (!a) return escreve(g, texto || '500 m', 0, 0, w, h, i.fg); const l = w * .60; encaixa(g, a, 0, 0, l, h); g.fillStyle = i.bg; g.fillRect(l, 0, w - l, h); return escreve(g, texto || '500 m', l, 0, w - l, h, i.fg, .62); }
  if (!a) { if (i.txt) escreve(g, i.txt, 0, 0, w, h, i.fg); if (i.bg === '#0b3d2b') { g.fillStyle = '#c3b422'; g.fillRect(0, h * .93, w, h * .07); } return; }
  if (k === 'portico' && a.modo === 'inteira') { const m = h * 5; g.fillStyle = i.bg; g.fillRect((w - m) / 2, 0, m, h); escreve(g, i.txt, (w - m) / 2, 0, m, h, i.fg); for (const x of [0, (w + m) / 2]) encaixa(g, { ...a, modo: 'repete' }, x, 0, (w - m) / 2, h); return; }
  encaixa(g, a, 0, 0, w, h);
}
/* sugestão de encaixe: se a proporção é parecida, preenche; se o item é comprido, repete; senão, mostra inteira */
export const sugere = (k, a) => { const i = item(k), q = a.r[2] / a.r[3], p = i.w / i.h; return Math.abs(Math.log(a.im.width / a.im.height / p)) < .16 ? 'cheia' : k !== 'portico' && p / q > 3.2 ? 'repete' : 'inteira'; };

/* guarda no próprio navegador */
const bd = () => new Promise((ok, no) => { const r = indexedDB.open('raia-arte', 1); r.onupgradeneeded = () => r.result.createObjectStore('a'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const pega = async k => { const d = await bd(); return new Promise((ok, no) => { const q = d.transaction('a').objectStore('a').get(k); q.onsuccess = () => ok(q.result); q.onerror = no; }); };
const poeBD = async (k, v) => { try { const d = await bd(), l = d.transaction('a', 'readwrite').objectStore('a'); v ? l.put(v, k) : l.delete(k); } catch { } };
/* cada competição tem as suas artes ('c:' + id); 'v1' são as gerais deste navegador */
let dono = '', site = null, pend = null, tS = 0, ab = 0; export let pronto = Promise.resolve(), noSite = false;      // noSite: a última leitura ou gravação no banco deu certo
export const banco = f => site = f, daComp = () => dono.startsWith('c:');
const guarda = () => { const k = dono || 'v1', v = { ...limpa(minhas, minhaFora), _em: Date.now() }; poeBD(k, v); if (daComp()) { clearTimeout(tS); pend = { k, v }; tS = setTimeout(manda, 1200); } };
async function manda() { clearTimeout(tS); const p = pend; pend = null; if (!p || !site) return; try { await site.grava(p.k.slice(2), p.v); noSite = true; } catch { noSite = false; } guardou(); }
let guardou = () => { }; export const aoGuardar = f => guardou = f;
const umLimpo = v => v.b ? { b: v.b } : { src: v.src, modo: v.modo, ...(v.arq ? { arq: v.arq } : {}) };
const cada = (v, f) => v.src || v.b ? f(v) : { ...(v.todas ? { todas: f(v.todas) } : {}), ...(v.fundo ? { fundo: v.fundo } : {}), pos: Object.fromEntries(Object.entries(v.pos || {}).map(([p, x]) => [p, f(x)])) };
export const limpa = (a, f = fora) => ({ ...Object.fromEntries(Object.entries(a).map(([k, v]) => [k, cada(v, umLimpo)])), _fora: [...f], _v: 3 });
let avisa = () => { }; export const aoMudar = f => avisa = f;
async function um(k, x) {
  if (item(k).pos && typeof x?.b === 'string') return existe(x.b) || x.b === 'auto' && k === 'deck' ? { b: x.b } : null;
  if (!x || typeof x.src !== 'string' || x.src.length > 9e6 || !BOA.test(x.src)) return null;
  try { const a = await prepara(x.src); return { src: x.src, modo: MODOS.some(m => m[0] === x.modo) ? x.modo : sugere(k, a), ...(typeof x.arq === 'string' ? { arq: x.arq.slice(0, 80) } : {}), ...a }; } catch { return null; }
}
async function monta(v) {
  if (v && !v._v) { v = { ...v }; if (v.bandeiras && !v.mastros) v.mastros = v.bandeiras; if (v.placas?.src) v.placas = { pos: { 0: v.placas } }; }      // versões até a 0.5
  const r = {}; for (const i of ITENS) {
    let x = v?.[i.k]; if (!x) continue; if (!i.pos) { const a = await um(i.k, x); if (a) r[i.k] = a; continue; }
    if (i.lista && x.src) x = { pos: { 0: x } };      // até a 0.6, uma imagem só por faixa
    const g = { pos: {} }, t = i.lista ? null : await um(i.k, x.src ? x : x.todas); if (t) g.todas = t;      // antes havia uma imagem só para todas
    for (let p = 0; p < i.pos; p++) { const a = await um(i.k, x.pos?.[p]); if (a) g.pos[p] = a; }
    if (i.fila && !(v._v > 2) && Object.keys(g.pos).length > 1) for (const p in g.pos) g.pos[p].modo = 'inteira';      // até a 0.7.1, faixa com vários mostrava cada marca inteira
    if (i.fila && HEX.test(x.fundo)) g.fundo = x.fundo;
    if (g.todas || g.fundo || Object.keys(g.pos).length) r[i.k] = g;
  } return r;
}
/* troca o conjunto de artes. Competição sem artes próprias começa com as gerais; vale a cópia mais nova entre o banco e este navegador */
export function abre(id) {
  const k = id ? 'c:' + id : 'v1'; if (k === dono) return pronto; manda(); dono = k; const n = ++ab;
  return pronto = (async () => {
    let v = await pega(k).catch(() => null);
    if (id && site) try { const s = await site.le(id); if (n === ab) noSite = true; if (s && (s._em || 0) > (v?._em || 0)) { v = s; poeBD(k, s); } else if (v && (v._em || 0) > (s?._em || 0)) site.grava(id, v).catch(() => { }); } catch { if (n === ab) noSite = false; }
    if (!v && id) v = await pega('v1').catch(() => null);
    const m = await monta(v || {}); if (n !== ab) return; minhas = artes = m; minhaFora = fora = lerFora(v); vez++; avisa();
  })();
}
export const carrega = () => abre(null);
export async function apaga(id) { const k = 'c:' + id; if (pend?.k === k) pend = null; await poeBD(k, null); try { await site?.apaga(id); } catch { } }
/* p: posição da bandeira; null troca todas de uma vez. Na faixa, o segundo patrocinador entra ao lado do primeiro, um de cada */
function grava(k, v, p = null) {
  const r = { ...minhas };
  if (!item(k).pos) { if (v) r[k] = v; else delete r[k]; }
  else if (item(k).lista) { const l = patros(k).slice(); if (v) { const q = Math.min(p ?? l.length, l.length); if (item(k).fila && q && q === l.length) { v = { ...v, modo: 'inteira' }; if (q === 1 && l[0].modo === 'repete') l[0] = { ...l[0], modo: 'inteira' }; } l[q] = v; } else l.splice(p, 1); const f = r[k]?.fundo; if (l.length || f) r[k] = { pos: { ...l }, ...(f ? { fundo: f } : {}) }; else delete r[k]; }
  else if (p === null) { if (v) r[k] = { todas: v, pos: {} }; else delete r[k]; }
  else { const pos = { ...r[k]?.pos }; if (v) pos[p] = v; else delete pos[p]; r[k] = { ...r[k], pos }; if (!r[k].todas && !Object.keys(pos).length) delete r[k]; }
  minhas = r; artes = minhas; guarda(); avisa(k);
}
/* logomarca: tira o fundo liso, a partir das bordas, e devolve PNG transparente */
function semFundo(im) {
  const W = im.width, H = im.height, g = im.getContext('2d'), D = g.getImageData(0, 0, W, H), d = D.data, R = d[0], G = d[1], B = d[2], v = new Uint8Array(W * H), f = [];
  const dif = i => Math.abs(d[i * 4] - R) + Math.abs(d[i * 4 + 1] - G) + Math.abs(d[i * 4 + 2] - B), entra = i => { if (!v[i] && dif(i) < 60) { v[i] = 1; f.push(i); } };
  for (let x = 0; x < W; x++) { entra(x); entra((H - 1) * W + x); } for (let y = 0; y < H; y++) { entra(y * W); entra(y * W + W - 1); }
  while (f.length) { const i = f.pop(), x = i % W; if (x) entra(i - 1); if (x < W - 1) entra(i + 1); if (i >= W) entra(i - W); if (i < W * (H - 1)) entra(i + W); }
  for (let i = 0; i < W * H; i++) if (v[i]) d[i * 4 + 3] = 0; else { const x = i % W; if ((x && v[i - 1] || x < W - 1 && v[i + 1] || v[i - W] || v[i + W]) && dif(i) < 240) d[i * 4 + 3] = Math.round(255 * dif(i) / 240); }      // borda suave
  g.putImageData(D, 0, 0); return im.toDataURL('image/png');
}
export async function poe(k, src, arq = '', p = null) { let a = await prepara(src); if (k === 'logo' && a.cor) { src = semFundo(a.im); a = await prepara(src); } grava(k, { src, modo: sugere(k, a), arq: String(arq).slice(0, 80), ...a }, p); }
export function poeBand(k, b, p = null) { if (existe(b) || b === 'auto' && k === 'deck') grava(k, { b }, p); }
export function modo(k, m, p = null) { const a = item(k).pos ? p === null ? minhas[k]?.todas : minhas[k]?.pos[p] : minhas[k]; if (!a?.src) return; if (item(k).pos && p === null) { minhas = { ...minhas, [k]: { ...minhas[k], todas: { ...a, modo: m } } }; artes = minhas; guarda(); avisa(k); } else grava(k, { ...a, modo: m }, p); }
export const tira = (k, p = null) => grava(k, null, p);
/* artes que vieram da sala ou da janela principal; null volta às deste aparelho */
let vez = 0; export async function usa(v) { const n = ++vez, a = v ? await monta(v) : minhas; if (n !== vez) return; artes = a; fora = v ? lerFora(v) : minhaFora; avisa(); }

/* envio pela sala: imagens menores, em pedaços que cabem numa mensagem */
const PED = 48000; let pac = null;
const marca = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export function pacote() { const ks = Object.keys(minhas).sort(); if (!ks.length && !minhaFora.size) return null; const id = marca([...minhaFora].join() + JSON.stringify(ks.map(k => [k, cada(minhas[k], a => a.b || a.modo + a.src.length + a.src.slice(-60))])));
  if (pac?.id !== id) { const t = JSON.stringify({ _v: 3, _fora: [...minhaFora], ...Object.fromEntries(ks.map(k => { const mx = item(k).pos && !item(k).fila ? 512 : 1000; return [k, cada(minhas[k], a => a.b ? { b: a.b } : { modo: a.modo, src: a.im.width > mx || a.src.length > 9e4 ? reduz(a.im, a.im.width, a.im.height, mx, .8) : a.src })]; })) }); pac = { id, ps: Array.from({ length: Math.ceil(t.length / PED) }, (_, i) => t.slice(i * PED, (i + 1) * PED)) }; } return pac; }
