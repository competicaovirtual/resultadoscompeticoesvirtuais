// Liga o PM5 virtual ao código de conexão de verdade da Raia Virtual (raiavirtual/remo.js), trocando só o rádio Bluetooth por um de mentira.
// Uso: node teste.js [pasta para as fotos da tela]
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert'), { chromium } = require('playwright');
const RAIZ = path.join(__dirname, '../..'), fotos = process.argv[2];
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html; charset=utf-8' }); r.end(b); }); }).listen(0);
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
  await p.goto(B + '/tools/pm5-virtual/app/app.html'); await p.waitForFunction(() => R.no);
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
  // largada sozinho, parcial proibida e quadro corrompido
  const g = await p.evaluate(async () => { const m = await import('/raiavirtual/remo.js'); pm.auto = 5; await q.programar(500); const a = pm.falta > 0 && !pm.remando; pm.anda(5.2); const b = pm.remando; pm.encerra(); pm.anda(1); pm.recebe(m.quadroDistancia(500, 50)); const c = pm.D; const k = m.quadroDistancia(500, 125); k[8] ^= 1; pm.recebe(k); return { a, b, c, d: pm.D, dist: (pm.recebe(m.quadroDistancia(500, 125)), pm.D) }; });
  assert.deepEqual(g, { a: true, b: true, c: 0, d: 0, dist: 500 });
  // os menus, os treinos, os jogos e a memória, só pelos botões do painel
  const ap = (...l) => p.evaluate(l => { for (const b of l) document.querySelector(`[data-b="${b}"]`).click(); }, l), lcd = () => p.evaluate(() => { painel.pinta(); return painel.cv.getAttribute('aria-label'); }), anda = s => p.evaluate(s => { for (; s > 0; s -= 1) { pm.anda(Math.min(1, s)); painel.passa(Math.min(1, s), false); } painel.pinta(); }, s);
  const foto = async n => { if (fotos) { await p.evaluate(() => { painel.pinta(); }); await p.locator('.corpo').screenshot({ path: path.join(fotos, n + '.png') }); } }, rema = s => p.evaluate(s => pm.rema(s), s), menu = async (...l) => { await p.evaluate(() => { pm.livre(); painel.menuPrincipal(); }); await ap(...l); }, est = () => p.evaluate(() => ({ e: pm.estado, w: pm.treino }));
  await p.evaluate(() => { pm.auto = 0; pm.encerra(); pm.anda(1); }); await foto('menu'); assert.match(await lcd(), /Main Menu\|Just Row\|Select Workout\|Connect\|Memory\|More Options/);
  await ap(1, 0); assert.match(await lcd(), /2000m\|5000m\|10000m\|30:00\|500m\/1:00r/); await foto('lista'); await ap(3); let e = (await est()).w; assert.equal(e.itens[0].n, 1800); assert.equal(e.split, 360);
  await p.evaluate(() => { pm.cinta = true; pm.rema(true); }); await anda(600.5); for (let i = 0; i < 5; i++) { await ap(i); await foto('dados' + i); } await ap('un', 0); assert.match(await lcd(), /watt/); await ap('un'); assert.match(await lcd(), /cal\/hr/); await ap('un');
  await anda(1210); e = await p.evaluate(() => ({ t: pm.t, n: pm.parc.length, fim: pm.estado >= 10, fc: Math.max(...pm.fcs) > 150 })); assert.deepEqual(e, { t: 1800, n: 5, fim: true, fc: true }); await ap('menu'); await foto('resultado'); assert.match(await lcd(), /30:00.*6:00\.0/); await ap('menu'); assert.match(await lcd(), /Main Menu/);
  // intervalos de 500 m com 1:00 de descanso, encerrados pelo Menu no terceiro
  await ap(1, 0, 4); await rema(true); await anda(125); assert.equal((await est()).e, 3); await anda(60); assert.equal((await est()).e, 5); await anda(180); await ap('menu'); e = await p.evaluate(() => painel.memoria[0]); assert(e.parc.length >= 2 && e.d >= 1000 && e.d < 1400, 'intervalos'); assert.equal(Math.round(e.parc[0].dm), 500);
  // treino novo de 3000 m pelo ajuste, com barco de ritmo de 2:00, e a lista da memória
  await menu(1, 2, 0, 0, 1); await foto('ajuste'); await ap(...Array(9).fill(0), 1, 1, 4); e = (await est()).w; assert.equal(e.itens[0].n, 3000); assert.equal(e.split, 600); assert.equal(e.barco, 120);
  await rema(true); await anda(120); await ap(2); await foto('barco'); await ap('menu', 'menu', 3, 0); await foto('memoria'); await ap(0); assert.match(await lcd(), /3000m/); await menu(2, 0); assert.match(await lcd(), /PM5 VIRT\d{5}/);
  // intervalos variáveis: 1:00 com descanso indefinido, depois 500 m; Continue começa o segundo
  await menu(1, 2, 3, 3, 0); await ap(...Array(5).fill(0), ...Array(9).fill(1)); assert.match(await lcd(), /Undefined/); await foto('intervalo'); await ap(4); assert.match(await lcd(), /Interval 2/); await ap(1, 4, 3); e = (await est()).w; assert.deepEqual(e.itens.map(x => [x.k, x.n, x.rest]), [['t', 60, -1], ['d', 500, 60]]);
  await rema(true); await anda(65); assert.equal((await est()).e, 3); assert.match(await lcd(), /Continue/); await ap(4); assert.equal((await est()).e, 5);
  // biatlo: dois erros de 50 m viram uma volta de 100 m
  await menu(1, 2, 4, 0, 4); await rema(true); await anda(240); assert.match(await lcd(), /Range time.*Misses/); await ap(1, 1); await foto('biatlo'); await ap(4); await anda(1); e = await p.evaluate(() => pm.item); assert.equal(e.n, 100); await anda(30); assert.equal((await p.evaluate(() => pm.item)).n, 1000);
  // jogos e corrida
  await menu(4, 1, 0); await rema(true); await anda(60); await foto('peixe'); await anda(190); assert.match(await lcd(), /Play again/); await ap(4); assert.match(await lcd(), /Fish Game\|4:00/);
  await menu(4, 1, 1); await rema(true); await anda(60); await foto('dardos'); assert(await p.evaluate(() => painel.atual.jogo.pontos > 300 && painel.atual.jogo.restam < 285)); await menu(4, 1, 2, 0); await rema(true); await anda(60); await foto('alvo'); assert.match(await lcd(), /\d+%/);
  await menu(4, 1, 3, 0, 0, 4); await anda(7); await rema(true); await anda(60); await foto('corrida'); await anda(120); assert.match(await lcd(), /Play again/);
  // pen drive, favoritos, português e dormir
  await p.evaluate(() => painel.poeUsb(true)); assert.match(await lcd(), /Welcome/); await menu(); assert.match(await lcd(), /USB Logbook/); await ap(1, 2, 0, 4); assert.match(await lcd(), /Save as Favorite/); await ap(0, 2); assert.equal(await p.evaluate(() => painel.favoritos[2].itens[0].n), 2000); await p.evaluate(() => painel.poeUsb(false));
  await menu(4, 2, 1, 1); await foto('portugues'); assert.match(await lcd(), /Menu principal\|Só remar/); await p.evaluate(() => painel.idioma(false)); await p.evaluate(() => { pm.cinta = false; pm.rema(false); }); await anda(260); assert.equal(await lcd(), ''); assert.equal(await p.evaluate(() => R.no), false, 'o Bluetooth dorme junto'); await ap('menu'); assert.match(await lcd(), /Main Menu/); await p.waitForFunction(() => R.no && q.ligado, null, { timeout: 20000 });
  // programação por tempo vinda do aplicativo
  await p.evaluate(async () => { const m = await import('/raiavirtual/remo.js'); pm.recebe(m.quadro([0x76, 24, 1, 1, 5, 3, 5, 0, 0, 0, 0xea, 0x60, 5, 5, 0, 0, 0, 0x2e, 0xe0, 0x14, 1, 1, 0x13, 2, 1, 1])); }); e = await p.evaluate(() => pm.treino); assert.equal(e.itens[0].n, 600); assert.equal(e.split, 120);
  if (fotos) await p.screenshot({ path: path.join(fotos, 'tablet.png') });
  if (fotos) { await p.setViewportSize({ width: 412, height: 915 }); await p.screenshot({ path: path.join(fotos, 'celular.png'), fullPage: true }); }
  assert.deepEqual(erros, []); console.log('tudo certo'); await nav.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
