// virtualsports: atletas, baterias e raias.  Salas: lobby em tempo real por código.
const URL_ = 'https://otecuxljcahtfivmthsb.supabase.co';
// Chave pública (anon), a mesma já usada pelo site. O banco é protegido por regras de acesso.
const CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im90ZWN1eGxqY2FodGZpdm10aHNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0OTYxMzgsImV4cCI6MjEwNTA3MjEzOH0.NUX1C8M4Z2f38eB6EqDdgTxA-GdrWKksvKk15bcWIZg';
const q = new URLSearchParams(location.search);
let sbP = null;
/* o site já tem a sua ligação aberta: usa a mesma, para não haver duas sessões na página */
export const usaCliente = c => { sbP = Promise.resolve(c); };
const sb = () => sbP ||= import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm').then(m => m.createClient(URL_, CHAVE));
const ler = async cam => { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(`${URL_}/rest/v1/${cam}`, { headers: { apikey: CHAVE, Authorization: 'Bearer ' + CHAVE }, signal: c.signal }); if (!r.ok) throw new Error('virtualsports respondeu ' + r.status); return await r.json(); } finally { clearTimeout(t); } };

let onP = null;
/* a prévia no Claude bloqueia acesso a outros servidores; no site, funciona */
export const online = () => onP ||= q.has('local') ? Promise.resolve(false) : ler('config?select=chave&limit=1').then(() => true, () => false);

const titulo = s => String(s || '').trim().toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
export const nomeSite = e => `${titulo(e.first_name)} ${String(e.last_name || '').trim().toUpperCase()}`.trim();
const emPt = h => titulo(h).replace(/^Heat\b/, 'Bateria').replace(/^Semi-?final/i, 'Semifinal');
const GEN = { BOYS: 'Masculino', GIRLS: 'Feminino' };
const ORDEM = [3, 4, 2, 5, 1, 6];
/* distribui raias: respeita as do site e completa as que faltam do centro para fora, pelo melhor tempo */
export function posiciona(lista) {
  const r = Array(6).fill(null), sem = [];
  for (const a of lista) a.raia >= 1 && a.raia <= 6 && !r[a.raia - 1] ? r[a.raia - 1] = a : sem.push(a);
  sem.sort((a, b) => (a.tempo || 9e9) - (b.tempo || 9e9));
  for (const a of sem) { const l = ORDEM.find(n => !r[n - 1]); if (l) r[l - 1] = a; }
  return r;
}
/* no virtualsports o remo é ROWING; a canoagem ainda não tem cadastro, então o app aceita qualquer um destes nomes */
const ESP = { remo: ['ROWING'], canoa: ['CANOE', 'CANOEING', 'CANOAGEM'] };
export function agrupa(linhas, eventos = [], esp = 'remo') {
  const g = new Map();
  for (const e of linhas) { if (!e.heat) continue; const k = [e.heat, e.gender, e.category].join('|'); if (!g.has(k)) g.set(k, { id: k, heat: e.heat, genero: e.gender, cat: e.category, atletas: [] });
    if (e.status !== 'DNS' && e.status !== 'DSQ') g.get(k).atletas.push({ eid: e.id, nome: nomeSite(e), cc: (e.country || '').toLowerCase(), raia: e.lane, tempo: e.time_ms }); }
  const l = [...g.values()].filter(b => b.atletas.length);
  for (const b of l) { const ev = eventos.find(v => ESP[esp].includes(v.sport) && v.heat === b.heat && (!v.gender || v.gender === b.genero)); b.inicio = ev?.start ? new Date(ev.start) : null;
    b.rotulo = `${emPt(b.heat)}, ${GEN[b.genero] || ''} ${b.cat || ''}`.trim(); b.feita = b.atletas.every(a => a.tempo); }
  const nh = b => /FINAL/i.test(b.heat) ? 999 : +(b.heat.match(/\d+/)?.[0] || 500);
  return l.sort((a, b) => (a.inicio && b.inicio ? a.inicio - b.inicio : 0) || nh(a) - nh(b) || a.heat.localeCompare(b.heat) || String(a.genero).localeCompare(String(b.genero)));
}
const EXEMPLO = [['HEAT 1', 'GIRLS', ['Marina SALES|RJ', 'Lia FONTES|RS', 'Nina DUARTE|SP', 'Rosa AMARAL|BA', 'Ana TELLES|DF']], ['HEAT 2', 'BOYS', ['Caio PRADO|SP', 'Ivo BARRETO|PA', 'Téo VIDAL|SC', 'Davi MOURA|PE', 'Enzo LEAL|MG']], ['FINAL', 'GIRLS', ['Lia FONTES|RS', 'Marina SALES|RJ', 'Rosa AMARAL|BA', 'Nina DUARTE|SP']]];
export async function baterias(esp = 'remo') {
  if (!await online()) return { exemplo: true, lista: EXEMPLO.map(([h, g, n]) => ({ id: h + g, heat: h, genero: g, cat: 'U18', rotulo: `${emPt(h)}, ${GEN[g]} U18`, inicio: null, feita: false, atletas: n.map((s, i) => ({ eid: null, nome: s.split('|')[0], uf: s.split('|')[1], cc: 'br', raia: i + 1, tempo: null })) })) };
  const [l, c] = await Promise.all([ler(`gym_entries?select=id,first_name,last_name,country,gender,category,heat,time_ms,status,lane&sport=in.(${ESP[esp].join(',')})&order=id&limit=1000`), ler('config?select=valor&chave=eq.gym_schedule').catch(() => [])]);
  return { exemplo: false, lista: agrupa(l, c?.[0]?.valor?.events || [], esp) };
}
/* conta de administrador: a mesma do site. No mesmo endereço, quem já entrou em /admin não precisa entrar de novo */
export async function ehAdmin() { const s = await sb(), { data: d } = await s.auth.getSession(); if (!d?.session) return false; const { data, error } = await s.rpc('is_admin'); if (error) throw new Error(error.message); return data === true; }
export async function entraAdmin(email, password) {
  const s = await sb(), { error } = await s.auth.signInWithPassword({ email, password });
  if (error) throw new Error(/invalid login/i.test(error.message) ? 'E-mail ou senha não conferem.' : /fetch|network/i.test(error.message) ? 'Sem ligação com o site. Confira a internet.' : 'Não entrou: ' + error.message);
  if (!await ehAdmin()) { await s.auth.signOut({ scope: 'local' }); throw new Error('Esta conta não é de administrador do virtualsportsresults.'); }
}
export const saiAdmin = async () => (await sb()).auth.signOut({ scope: 'local' });
/* grava tempos: só funciona para quem entrou como administrador no site, no mesmo navegador */
export async function gravaTempos(rs) {
  const s = await sb(), { data: adm } = await s.rpc('is_admin'); if (!adm) throw new Error('Entre como administrador em virtualsportsresults.com/admin neste navegador e tente de novo.');
  let n = 0; for (const r of rs) { const { data, error } = await s.from('gym_entries').update({ time_ms: Math.round(r.tempo * 1000), status: 'OK', updated_at: new Date().toISOString() }).eq('id', r.eid).select('id'); if (error) throw new Error(error.message); n += data.length; }
  return n;
}

/* competições criadas pelo organizador: no banco do site quando a tabela existir; senão, neste navegador */
const GUARDA = 'raia-comps', locais = () => { try { return JSON.parse(localStorage.getItem(GUARDA)) || []; } catch { return []; } };
let noSite = false;
const copia = x => JSON.parse(JSON.stringify(x)), igual = (a, b) => JSON.stringify(a) === JSON.stringify(b), lidas = new Map();
const comoId = l => Array.isArray(l) && l.every(x => x && typeof x === 'object' && x.id);
/* junta duas edições feitas ao mesmo tempo (site e sala de controle) a partir da última versão lida: cada uma só leva o que mudou */
export function junta(base, meu, outro) {
  if (igual(meu, outro) || igual(outro, base)) return meu; if (igual(meu, base)) return outro;
  if (comoId(meu) && comoId(outro) && (meu.length || outro.length)) { const b = comoId(base) ? base : [], de = (l, id) => l.find(x => x.id === id), r = [];
    for (const m of meu) { const o = de(outro, m.id), v = de(b, m.id); if (o) r.push(junta(v, m, o)); else if (!v || !igual(m, v)) r.push(m); }
    for (const o of outro) if (!de(meu, o.id)) { const v = de(b, o.id); if (!v || !igual(o, v)) r.push(o); } return r; }
  const ob = x => x && typeof x === 'object' && !Array.isArray(x);
  if (ob(meu) && ob(outro)) { const r = {}; for (const k of new Set([...Object.keys(outro), ...Object.keys(meu)])) { const v = junta(base?.[k], meu[k], outro[k]); if (v !== undefined) r[k] = v; } return r; }
  return meu;
}
const guardaLida = r => lidas.set(r.id, { v: r.updated_at, d: copia(r.dados) });
export async function comps() {
  let site = null; if (await online()) try { const { data, error } = await (await sb()).from('rv_competicoes').select('id,dados,publica,updated_at').order('updated_at', { ascending: false }).limit(200); if (!error) { data.forEach(guardaLida); site = data.map(r => normal({ ...r.dados, id: r.id, publica: r.publica })); } } catch { }
  noSite = !!site; const l = locais().map(normal); return { noSite, lista: site ? [...site, ...l.filter(c => !site.some(x => x.id === c.id))] : l };
}
const repoe = (c, n) => { const pub = c.publica; for (const k of Object.keys(c)) delete c[k]; Object.assign(c, n); c.publica = pub; };
/* a competição volta com o que outra pessoa (ou a sala de controle) gravou no meio-tempo; true = mudou */
export async function atualizaComp(c) {
  if (!noSite || !lidas.has(c.id)) return false; const { data } = await (await sb()).from('rv_competicoes').select('id,dados,updated_at').eq('id', c.id).maybeSingle();
  const b = lidas.get(c.id); if (!data || data.updated_at === b.v) return false; const { publica, ...meu } = c; repoe(c, normal(junta(b.d, copia(meu), { ...data.dados, id: c.id }))); guardaLida(data); return true;
}
let filaG = Promise.resolve();
export const gravaComp = c => filaG = filaG.catch(() => { }).then(() => gravaJa(c));
async function gravaJa(c) {
  const sem = () => { const { publica, ...d } = c; return copia(d); };
  if (!noSite) return localStorage.setItem(GUARDA, JSON.stringify([c, ...locais().filter(x => x.id !== c.id)]));
  const t = (await sb()).from.bind(await sb()), erro = e => { if (e) throw new Error(e.message); };
  for (let k = 0; k < 5; k++) { const b = lidas.get(c.id), d = sem(), q = b ? t('rv_competicoes').update({ dados: d, updated_at: new Date().toISOString() }).eq('id', c.id).eq('updated_at', b.v) : t('rv_competicoes').insert({ id: c.id, dados: d, updated_at: new Date().toISOString() });
    const { data, error } = await q.select('id,dados,updated_at'); erro(error);
    if (data.length) { lidas.set(c.id, { v: data[0].updated_at, d }); localStorage.setItem(GUARDA, JSON.stringify(locais().filter(x => x.id !== c.id))); return; }
    const o = await t('rv_competicoes').select('id').eq('id', c.id).maybeSingle(); erro(o.error); if (!o.data) throw new Error('este evento foi excluído em outro aparelho.'); await atualizaComp(c); }
  throw new Error('outra pessoa está salvando ao mesmo tempo. Tente de novo.');
}
export async function publicaComp(c, sim) { if (!noSite) throw new Error('Entre com a sua conta para publicar.'); const { data, error } = await (await sb()).from('rv_competicoes').update({ publica: sim }).eq('id', c.id).select('publica'); if (error) throw new Error(error.message); if (!data.length) throw new Error('o evento ainda não foi salvo.'); c.publica = sim; }
export async function apagaComp(id) { if (noSite) { const { error } = await (await sb()).from('rv_competicoes').delete().eq('id', id); if (error) throw new Error(error.message); lidas.delete(id); } localStorage.setItem(GUARDA, JSON.stringify(locais().filter(x => x.id !== id))); }
/* completa o que competições antigas não têm. O número de cada atleta sai do nome, para ser o mesmo em todos os aparelhos */
export function normal(c) {
  const cod = s => { let h = 5381; for (const x of s) h = (h * 33 ^ x.codePointAt(0)) >>> 0; return 'a' + h.toString(36); };
  const poe = (l, g) => { const v = new Set(); return (l || []).map(a => { const r = { ...a, gen: a.gen || g }; if (!r.id) { let i = cod(r.gen + '|' + r.nome); while (v.has(i)) i += 'x'; r.id = i; } v.add(r.id); return r; }); };
  c.esp ||= 'remo'; c.soft ||= c.esp === 'ciclismo' ? 'ROUVY' : 'RV'; c.fem = poe(c.fem, 'F'); c.masc = poe(c.masc, 'M'); c.baterias = (c.baterias || []).map(b => ({ ...b, atletas: poe(b.atletas, b.gen) })); return c;
}
/* artes de cada competição, em tabela própria: são pesadas e só são lidas quando a competição abre */
const tabArte = async () => { if (!noSite) throw new Error('sem banco'); return (await sb()).from('rv_artes'); };
export const bancoArte = {
  async le(id) { const { data, error } = await (await tabArte()).select('dados').eq('id', id).maybeSingle(); if (error) throw new Error(error.message); return data?.dados || null; },
  async grava(id, dados) { const { error } = await (await tabArte()).upsert({ id, dados, updated_at: new Date().toISOString() }); if (error) throw new Error(error.message); },
  async apaga(id) { const { error } = await (await tabArte()).delete().eq('id', id); if (error) throw new Error(error.message); }
};
/* uma linha por atleta: nome, estado (ou país), clube, em qualquer separador */
export function leAtletas(txt, gen, ufs, paises = []) {
  const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return String(txt).split(/\n/).map(l => { const p = l.split(/[,;\t]/).map(x => x.trim()).filter(Boolean); if (!p.length) return null; const a = { nome: p[0].replace(/^\d+[.)º-]?\s+/, '').slice(0, 46), uf: '', cc: 'br', clube: '', gen };
    for (const x of p.slice(1)) { const u = x.toUpperCase(), k = paises.find(q => plano(q[1]) === plano(x)); if (!a.uf && ufs.includes(u)) a.uf = u; else if (k) a.cc = k[0]; else if (!a.clube) a.clube = x.slice(0, 40); } if (a.cc !== 'br') a.uf = ''; return a.nome ? a : null; }).filter(Boolean);
}
export const escreveAtletas = (l, paises = []) => l.map(a => [a.nome, a.uf || (a.cc !== 'br' ? paises.find(q => q[0] === a.cc)?.[1] : ''), a.clube].filter(Boolean).join(', ')).join('\n');
export const soma = (h, m) => { const t = (+h.slice(0, 2) * 60 + +h.slice(3, 5) + m) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
/* divide em baterias de tamanhos parecidos, separando gênero e, se houver, categoria */
export function montaBaterias(fem, masc, hora, passo, cap = 6) {
  const r = []; for (const [g, todos, n] of [['F', fem, 'Feminino'], ['M', masc, 'Masculino']]) for (const cat of [...new Set(todos.map(a => a.cat || ''))].sort()) { const l = todos.filter(a => (a.cat || '') === cat), q = Math.ceil(l.length / cap); let i = 0; for (let k = 0; k < q; k++) { const t = Math.ceil((l.length - i) / (q - k)); r.push({ id: Math.random().toString(36).slice(2, 8), nome: (q > 1 ? `Bateria ${k + 1}, ${n}` : `Final, ${n}`) + (cat ? ' ' + cat : ''), gen: g, cat, fase: q > 1 ? 'E' : 'F', hora: hora ? soma(hora, r.length * passo) : '', atletas: l.slice(i, i += t).map(({ tempo, nc, st, sim, raia, ...a }) => a) }); } }
  return r;
}
/* horário oficial de Brasília, igual ao do site */
export const inicioDe = (c, b) => (b.dia || c.data) && b.hora ? new Date(`${b.dia || c.data}T${b.hora}:00-03:00`) : null;
/* no formato que a sala de controle já usa */
export const bateriasDe = c => c.baterias.map(b => ({ id: `${c.id}_${b.id}_`, heat: b.nome, genero: b.gen === 'F' ? 'GIRLS' : 'BOYS', cat: b.cat || '', rotulo: b.nome, inicio: inicioDe(c, b), feita: b.atletas.length > 0 && b.atletas.every(a => a.tempo || a.nc), atletas: b.atletas.map(a => ({ eid: null, rid: a.id, nome: a.nome, uf: a.uf, cc: a.cc, clube: a.clube, raia: a.raia || null, tempo: a.tempo || null })) }));

export const novoCodigo = () => String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
export const novoId = () => { let i; try { i = sessionStorage.getItem('raia-id'); } catch { } if (!i) { i = Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('raia-id', i); } catch { } } return i; };
/* sala.manda(tipo, dado) chega a todos os outros aparelhos com o mesmo código */
export async function abreSala(cod) {
  const ou = {}, S = { cod, quando(t, f) { (ou[t] ||= []).push(f); return S; } }, chega = (t, d) => ou[t]?.forEach(f => f(d));
  if (await online()) {
    const s = await sb(), ch = s.channel('raia-virtual-' + cod, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'm' }, ({ payload: p }) => p && chega(p.t, p.d));
    await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('Sem resposta do servidor da sala. Verifique a internet.')), 12000); ch.subscribe(e => { if (e === 'SUBSCRIBED') { clearTimeout(t); ok(); } else if (e === 'CHANNEL_ERROR') { clearTimeout(t); no(new Error('O servidor recusou a sala.')); } }); });
    S.manda = (t, d) => ch.send({ type: 'broadcast', event: 'm', payload: { t, d } }); S.sai = () => s.removeChannel(ch); S.remota = true;
  } else {
    const b = new BroadcastChannel('raia-virtual-' + cod); b.onmessage = e => chega(e.data.t, e.data.d); S.manda = (t, d) => b.postMessage({ t, d }); S.sai = () => b.close(); S.remota = false;
  }
  return S;
}
