// Liga o PM5 virtual ao código de conexão de verdade da Raia Virtual (raiavirtual/remo.js), trocando só o rádio Bluetooth por um de mentira.
// Uso: node teste.js [pasta para as fotos da tela]
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert'), { chromium } = require('playwright');
const RAIZ = path.join(__dirname, '../..'), fotos = process.argv[2];
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(b); }); }).listen(0);
  const B = `http://localhost:${s.address().port}`, nav = await chromium.launch(), p = await nav.newPage({ viewport: { width: 1280, height: 800 } }), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.addInitScript(() => {
    // rádio de mentira: guarda a tabela publicada, entrega os avisos e as escritas, com no máximo 20 bytes por pacote
    const R = window.R = { tab: {}, no: false, dev: null };
    const vivo = () => { if (!R.no) throw new Error('fora do ar'); };
    window.Ponte = { manda(j) {
      const m = JSON.parse(j);
      if (m.t === 'liga') setTimeout(() => { R.tab = {}; for (const sv of m.servicos) { const S = R.tab[sv.u] = {}; for (const c of sv.c) S[c.u] = Object.assign(new EventTarget(), { ...c, v: c.v, uuid: c.u, on: false, async readValue() { vivo(); return dv(this.v); }, async startNotifications() { vivo(); if (!this.p.includes('n')) throw new Error('sem aviso'); this.on = true; }, async writeValue(b) { vivo(); if (!this.p.includes('w')) throw new Error('sem escrita'); if (b.length > 20) throw new Error('pacote grande'); const h = [...new Uint8Array(b.buffer ?? b)].map(x => x.toString(16).padStart(2, '0')).join(''); await 0; nativo({ t: 'escrita', c: this.c, h }); } }); } R.no = true; nativo({ t: 'estado', e: 'anunciando' }); }, 50);
      if (m.t === 'desliga') { R.no = false; R.dev?.dispatchEvent(new Event('gattserverdisconnected')); }
      if (m.t === 'avisa' && R.no) for (const S of Object.values(R.tab)) for (const c of Object.values(S)) if (c.c === m.c) { if (m.h.length > 40) throw new Error('aviso grande ' + m.c); c.v = m.h; if (c.on) { c.value = dv(m.h); c.dispatchEvent(new Event('characteristicvaluechanged')); } }
    } };
    const dv = h => new DataView(Uint8Array.from((h.match(/../g) || []).map(x => parseInt(x, 16))).buffer);
    const gatt = { async connect() { vivo(); nativo({ t: 'conexao', n: 1 }); return this; }, disconnect() { }, async getPrimaryService(u) { vivo(); const S = R.tab[u]; if (!S) throw new Error('sem serviço'); return { async getCharacteristic(c) { if (!S[c]) throw new Error('sem característica ' + c); return S[c]; } }; } };
    Object.defineProperty(navigator, 'bluetooth', { value: { async requestDevice({ filters }) { if (!filters.some(f => f.services?.some(x => R.tab[x]))) throw new Error('não aparece na lista'); return R.dev = Object.assign(new EventTarget(), { name: pm.nome, gatt }); } } });
  });
  await p.goto(B + '/tools/pm5-virtual/app/app.html'); await p.click('#liga'); await p.waitForFunction(() => R.no);
  if (fotos) await p.screenshot({ path: path.join(fotos, 'pronto.png') });
  const r = await p.evaluate(async () => {
    const { Remo } = await import('/raiavirtual/remo.js'), o = {}, dorme = ms => new Promise(r => setTimeout(r, ms)), fins = [];
    const q = window.q = await Remo.conectar(); q.quando('fim', f => fins.push(f)); window.fins = fins;
    o.nome = q.nome; o.tipo = q.tipo; o.serie = q.serie; o.virtual = q.virtual;
    // aquecimento em treino livre e depois a programação, como na sala de espera
    pm.rema(true); await dorme(4500); o.aq = { ...q.dados }; o.treinoAq = q.treino;
    for (const D of [2000, 1500, 500, 250, 200, 1000]) { const x = await q.programar(D); o['prog' + D] = x.conferido && q.alvo === D && pm.parcial === D / (D <= 250 ? 2 : 4); }
    o.parado = q.dados.d; await dorme(400); o.parado2 = q.dados.d;
    return o;
  });
  console.log(r);
  assert.equal(r.tipo, 'PM5'); assert.match(r.serie, /^VIRT\d{5}$/); assert.equal(r.treinoAq, 1); assert(r.aq.d > 5 && r.aq.rate > 20 && r.aq.watts > 20); assert.equal(r.virtual, true);
  for (const D of [2000, 1500, 500, 250, 200, 1000]) assert.equal(r['prog' + D], true, 'programar ' + D); assert.equal(r.parado2, 0);
  // remada de 1000 m: o tempo do app tem de ser o do painel
  await p.click('#rema'); await p.waitForTimeout(3000); await p.evaluate(() => { for (let i = 0; i < 1000; i++) pm.anda(.1); }); await p.waitForTimeout(300);
  if (fotos) await p.screenshot({ path: path.join(fotos, 'remando.png') });
  console.log(await p.evaluate(() => q.dados));
  // queda no meio da prova: o app reconecta e a prova continua
  await p.click('#cai'); await p.waitForFunction(() => !q.ligado); await p.waitForFunction(() => q.ligado, null, { timeout: 20000 });
  await p.evaluate(() => { while (pm.estado === 1) pm.anda(.1); }); await p.waitForFunction(() => fins.length, null, { timeout: 3000 });
  const f = await p.evaluate(() => ({ f: fins[0], t: pm.t, parc: pm.parc.map(x => x.t) })); console.log(f);
  assert(Math.abs(f.f.tempo - f.t) < .011); assert(f.f.exato); assert.equal(f.f.parciais.length, 4); f.f.parciais.forEach((x, i) => assert(Math.abs(x - f.parc[i]) < .25)); assert(f.t > 225 && f.t < 245, 'ritmo perto de 1:55');
  // quem sai atrasado: o relógio do painel começa na primeira remada, e o app soma o tempo perdido desde a buzina
  const h = await p.evaluate(async () => {
    const dorme = ms => new Promise(r => setTimeout(r, ms)), r = [], agora = performance.now.bind(performance); let salto = 0; performance.now = () => agora() + salto;   // ao acelerar o painel, acelera o relógio junto
    for (const espera of [300, 2500]) { fins.length = 0; await q.programar(200); pm.ritmo = 100; q.larga(0); const t0 = performance.now(); await dorme(espera); pm.rema(true); const real = (performance.now() - t0) / 1000; await dorme(2500); const t = q.dados.t, vivo = (performance.now() - t0) / 1000; for (let i = 0; i < 4000 && pm.estado < 10; i++) { salto += 10; pm.anda(.01); } await dorme(600); r.push({ real, atraso: fins[0].atraso, soma: fins[0].tempo - pm.t, parc: fins[0].parciais, vivo: vivo - t }); }
    return r;
  }); console.log(h);
  for (const x of h) { assert(Math.abs(x.atraso - x.real) < .12, 'atraso medido'); assert(Math.abs(x.soma - x.atraso) < .011); assert(x.parc.length === 2 && x.parc[0] > x.atraso); }
  // largada sozinho, parcial proibida e quadro corrompido
  const g = await p.evaluate(async () => { const m = await import('/raiavirtual/remo.js'); pm.auto = 5; await q.programar(500); const a = pm.falta > 0 && !pm.remando; pm.anda(5.2); const b = pm.remando; pm.encerra(); pm.anda(1); pm.recebe(m.quadroDistancia(500, 50)); const c = pm.D; const k = m.quadroDistancia(500, 125); k[8] ^= 1; pm.recebe(k); return { a, b, c, d: pm.D, dist: (pm.recebe(m.quadroDistancia(500, 125)), pm.D) }; });
  assert.deepEqual(g, { a: true, b: true, c: 0, d: 0, dist: 500 });
  if (fotos) { await p.setViewportSize({ width: 412, height: 915 }); await p.screenshot({ path: path.join(fotos, 'celular.png'), fullPage: true }); }
  assert.deepEqual(erros, []); console.log('tudo certo'); await nav.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
