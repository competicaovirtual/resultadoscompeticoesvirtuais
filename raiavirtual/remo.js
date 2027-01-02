// Conexão com o ergômetro de remo ou de canoagem por Bluetooth (Web Bluetooth).
// Concept2 PM5: serviço próprio da Concept2, com programação da distância por CSAFE.
// RP3: serviço de sensor de bicicleta (0x1816), mas com conteúdo próprio: o tempo entre os pulsos do volante. As contas de remo são feitas aqui.
// KayakPro (console Bluetooth) e demais marcas: padrão aberto FTMS (Fitness Machine Service), característica Rower Data.
const c2 = n => `ce0600${n}-43e5-11e4-916c-0800200c9a66`;
const S_ACHAR = c2('00'), S_INFO = c2('10'), S_CTRL = c2('20'), S_REMO = c2('30'), FTMS = 0x1826, RP3 = 0x1816;
const u16 = (v, o) => v.getUint8(o) | v.getUint8(o + 1) << 8, u24 = (v, o) => u16(v, o) | v.getUint8(o + 2) << 16;
const espera = ms => new Promise(r => setTimeout(r, ms));
const limite = (p, ms, msg) => Promise.race([p, new Promise((_, e) => setTimeout(() => e(new Error(msg)), ms))]);

/* 200 e 250 m têm 2 parciais de 100 m, o mínimo aceito pelo PM5; as demais provas têm 4 */
export const nParc = D => D <= 250 ? 2 : 4;
export const temBluetooth = () => !!navigator.bluetooth?.requestDevice;

/* CSAFE: início F1, fim F2, verificação por XOR e escape dos bytes F0 a F3 */
export function quadro(corpo) {
  const soma = corpo.reduce((a, b) => a ^ b, 0), out = [0xf1];
  for (const b of [...corpo, soma]) b >= 0xf0 && b <= 0xf3 ? out.push(0xf3, b - 0xf0) : out.push(b);
  out.push(0xf2); return Uint8Array.from(out);
}
const b4 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255];
const config = cmds => quadro([0x76, cmds.length, ...cmds]);
export const quadroDistancia = (m, parcial) => config([
  0x01, 1, 3,                          // distância fixa com parciais
  0x03, 5, 0x80, ...b4(m),             // distância total, em metros
  0x05, 5, 0x80, ...b4(parcial),       // tamanho da parcial
  0x14, 1, 1,                          // grava a programação
  0x13, 2, 1, 1]);                     // tela "pronto para remar"
export const quadroEncerrar = () => config([0x13, 2, 1, 2]);

/* leitura dos pacotes, separada da conexão para poder ser testada */
export const lerPM5 = {
  31: v => ({ t: u24(v, 0) / 100, d: u24(v, 3) / 10, treino: v.getUint8(8), alvo: u24(v, 14), tipoAlvo: v.getUint8(17), drag: v.byteLength > 18 ? v.getUint8(18) : 0 }),
  32: v => ({ rate: v.getUint8(5), pace: u16(v, 7) / 100, fc: v.getUint8(6) === 255 ? 0 : v.getUint8(6), paceM: u16(v, 9) / 100 }),
  33: v => ({ wattsM: u16(v, 4), kcal: u16(v, 6) }),
  35: v => ({ curso: v.getUint8(6) / 100, puxada: v.getUint8(7) / 100, volta: u16(v, 8) / 100, mRem: u16(v, 10) / 100, pico: u16(v, 12) / 10 * .45359, media: u16(v, 14) / 10 * .45359, joules: u16(v, 16) / 10 }),
  36: v => ({ watts: u16(v, 3), kcalh: u16(v, 5), remadas: u16(v, 7), proj: v.byteLength > 11 ? u24(v, 9) : 0 }),
  37: v => ({ parcial: u24(v, 6) / 10, n: v.byteLength > 17 ? v.getUint8(17) : 0 }),
  39: v => ({ tempo: u24(v, 4) / 100, dist: u24(v, 7) / 10, voga: v.getUint8(10) }),
};
/* demais dados do painel, na ordem em que viajam pela sala */
export const MAIS = ['fc', 'kcal', 'kcalh', 'drag', 'remadas', 'paceM', 'wattsM', 'curso', 'puxada', 'volta', 'mRem', 'pico', 'media', 'joules', 'proj'];
export function lerFTMS(v) {
  const f = u16(v, 0), r = {}; let o = 2; const tem = b => f >> b & 1;
  if (!tem(0)) { r.rate = v.getUint8(o) / 2; r.remadas = u16(v, o + 1); o += 3; }
  if (tem(1)) o += 1;
  if (tem(2)) { r.d = u24(v, o); o += 3; }
  if (tem(3)) { r.pace = u16(v, o); o += 2; }
  if (tem(4)) { r.paceM = u16(v, o); if (r.paceM === 0xffff) r.paceM = 0; o += 2; }
  if (tem(5)) { r.watts = v.getInt16(o, true); o += 2; }
  if (tem(6)) { r.wattsM = Math.max(0, v.getInt16(o, true)); o += 2; }
  if (tem(7)) o += 2;
  if (tem(8)) { const k = u16(v, o), h = u16(v, o + 2); if (k !== 0xffff) r.kcal = k; if (h !== 0xffff) r.kcalh = h; o += 5; }
  if (tem(9)) { r.fc = v.getUint8(o); o += 1; }
  if (tem(10)) o += 1;
  if (tem(11)) { r.t = u16(v, o); o += 2; }
  return r;
}

/* RP3: cada pacote traz dois números de 16 bits (o byte maior primeiro), em 1/750000 s: os intervalos entre pulsos do volante, 4 por volta.
   A cada recuperação o volante freia só com o ar, e daí sai o fator de arrasto; a distância segue a mesma lei cúbica dos ergômetros de ar.
   Inércia e fator 2,8 são os valores usuais do RP3; falta comparar com um aparelho real */
export const lerRP3 = v => { const r = []; for (let o = 0; o + 1 < v.byteLength; o += 2) { const n = v.getUint8(o) << 8 | v.getUint8(o + 1); if (n) r.push(n / 750000); } return r; };
export class Volante {
  constructor(I = .1001, c = 2.8) { this.I = I; this.c = c; this.passo = Math.PI / 2; this.k = 1e-4; this.ks = []; this.reinicia(); }
  reinicia() { this.ult = []; this.fase = 'parado'; this.ext = 0; this.rec = []; this.ini = null; this.t = 0; this.d = 0; this.rate = 0; this.pace = 0; this.watts = 0; this.remadas = 0; this.dIni = 0; }
  get porPulso() { return Math.cbrt(this.k / this.c) * this.passo; }
  /* devolve quantos metros este pulso andou */
  pulso(dt) {
    this.t += dt; const m = this.porPulso; this.d += m;
    this.ult.push(dt); if (this.ult.length > 4) this.ult.shift(); if (this.ult.length < 4) return m;
    const w = 4 * this.passo / (this.ult[0] + this.ult[1] + this.ult[2] + this.ult[3]);   // média de uma volta: anula a diferença entre os ímãs
    if (this.fase === 'parado') { this.fase = 'puxa'; this.ext = w; this.ini = this.t; this.dIni = this.d; }
    else if (this.fase === 'puxa') { if (w > this.ext) this.ext = w; else if (w < this.ext * .985) { this.fase = 'volta'; this.ext = w; this.rec = []; } }
    else {
      this.rec.push([this.t, 1 / w]);
      if (w < this.ext) this.ext = w;
      else if (w > this.ext * 1.015) { this.arrasto(); this.remada(); this.fase = 'puxa'; this.ext = w; }
    }
    return m;
  }
  /* no meio da recuperação, 1/w cresce em linha reta: k = I * inclinação */
  arrasto() {
    const n0 = this.rec.length, l = this.rec.slice(Math.floor(n0 * .15), Math.ceil(n0 * .8)), n = l.length; if (n < 12) return;
    const mt = l.reduce((s, p) => s + p[0], 0) / n, mi = l.reduce((s, p) => s + p[1], 0) / n; let a = 0, b = 0;
    for (const [t, i] of l) { a += (t - mt) * (i - mi); b += (t - mt) ** 2; }
    const k = this.I * a / b; if (!(k > 4e-5 && k < 3e-4)) return;
    this.ks.push(k); if (this.ks.length > 5) this.ks.shift(); this.k = [...this.ks].sort((x, y) => x - y)[this.ks.length >> 1];
  }
  remada() {
    const T = this.t - this.ini; if (T > .7 && T < 8) { const v = (this.d - this.dIni) / T; this.rate = 60 / T; this.pace = 500 / v; this.watts = Math.round(this.c * v ** 3); this.remadas++; }
    this.ini = this.t; this.dIni = this.d;
  }
}

class Base extends EventTarget {
  constructor() { super(); this.dados = { d: 0, t: 0, pace: 0, rate: 0, watts: 0, remadas: 0 }; this.D = 0; this.parciais = []; this.acabou = false; }
  avisa(tipo, dado) { this.dispatchEvent(Object.assign(new Event(tipo), { dado })); }
  quando(tipo, fn) { this.addEventListener(tipo, e => fn(e.dado)); return this; }
  zera(D) { this.t0 = 0; this.atr = null; this.D = D; this.parciais = []; this.acabou = false; this.dados = { d: 0, t: 0, pace: 0, rate: 0, watts: 0, remadas: 0 }; }
  fecha(tempo, voga, exato) {
    if (this.acabou) return; this.acabou = true; const n = nParc(this.D) - 1; let p = this.parciais.slice(0, n);
    if (p.length < n) p = [];
    const atraso = this.atraso || 0, mais = t => Math.round((t + atraso) * 1000) / 1000;
    this.avisa('fim', { tempo: mais(tempo), voga, parciais: p.length ? [...p, tempo].map(mais) : [], exato, atraso });
  }
}

export class Remo extends Base {
  /* uma lista só, com todos os ergômetros conhecidos; o tipo é descoberto depois de conectar.  tudo: mostra qualquer aparelho Bluetooth por perto */
  static async conectar({ tudo = false } = {}) {
    if (!temBluetooth()) throw new Error('Este navegador não oferece Bluetooth.');
    const optionalServices = [S_ACHAR, S_INFO, S_CTRL, S_REMO, FTMS, RP3];
    const filters = [{ services: [FTMS] }, { services: [S_ACHAR] }, { services: [S_INFO] }, ...['PM5', 'Concept2', 'RP3', 'KayakPro', 'KP'].map(namePrefix => ({ namePrefix }))];
    const dev = await navigator.bluetooth.requestDevice(tudo ? { acceptAllDevices: true, optionalServices } : { filters, optionalServices });
    const r = new Remo(); r.dev = dev;
    dev.addEventListener('gattserverdisconnected', () => r.caiu());
    try { await r.abre(); } catch (e) { r.fechado = true; dev.gatt?.disconnect(); throw e; }
    return r;
  }
  async abre() {
    const g = await limite(this.dev.gatt.connect(), 15000, 'O painel não respondeu. Veja se ele está ligado, com o Bluetooth ativo e sem outro app conectado.');
    let s = null; try { s = await g.getPrimaryService(S_REMO); } catch { }
    if (s) await this.abrePM5(g, s);
    else if (/^RP3/i.test(this.dev.name || '')) await this.abreRP3(await g.getPrimaryService(RP3));
    else {
      try { s = await g.getPrimaryService(FTMS); } catch { throw new Error('Este aparelho não é um ergômetro compatível. A Raia Virtual aceita Concept2 PM5, RP3, KayakPro e ergômetros com Bluetooth padrão (FTMS).'); }
      await this.abreFTMS(s);
    }
    this.ligado = true; this.avisa('estado', 'ligado');
  }
  async ouve(s, id, fn) { const c = await s.getCharacteristic(id); c.addEventListener('characteristicvaluechanged', e => fn(e.target.value)); await c.startNotifications(); }
  async abrePM5(g, s) {
    this.tipo = 'PM5';
    try { const i = await g.getPrimaryService(S_INFO), c = await i.getCharacteristic(c2('12')); this.serie = new TextDecoder().decode(await c.readValue()).replace(/[^0-9A-Za-z]/g, ''); }
    catch { this.serie = (this.dev.name || '').match(/\d{6,}/)?.[0] || ''; }
    this.nome = 'PM5 ' + (this.serie || '');
    this.virtual = /^VIRT/.test(this.serie);   // PM5 virtual de testes (tools/pm5-virtual): os tempos não vão para o virtualsports
    const ctrl = await g.getPrimaryService(S_CTRL); this.tx = await ctrl.getCharacteristic(c2('21'));
    try { const c = await s.getCharacteristic(c2('34')); await c.writeValue(Uint8Array.of(2)); } catch { }   // amostra a cada 250 ms
    await this.ouve(s, c2('31'), v => this.geral(lerPM5[31](v)));
    await this.ouve(s, c2('32'), v => Object.assign(this.dados, lerPM5[32](v)));
    try { await this.ouve(s, c2('36'), v => { const x = lerPM5[36](v); if (x.proj) x.proj += Math.round(this.atraso); Object.assign(this.dados, x); }); } catch { }
    for (const k of [33, 35]) try { await this.ouve(s, c2(k), v => Object.assign(this.dados, lerPM5[k](v))); } catch { }
    try { await this.ouve(s, c2('37'), v => { if (this.D && !this.acabou) { const p = lerPM5[37](v); this.parciais.push((this.parciais.at(-1) || 0) + p.parcial); } }); } catch { }
    await this.ouve(s, c2('39'), v => { const p = lerPM5[39](v); if (this.D && p.dist >= this.D - .5) this.fecha(p.tempo, p.voga, true); });
  }
  /* o relógio do PM5 só começa quando o volante gira. Aqui se mede quanto tempo passou da buzina até esse início:
     o menor valor visto é o que teve menos atraso de rádio. Se um dia o painel largar junto com a buzina, dá zero e nada é somado */
  get atraso() { return this.tipo === 'PM5' && this.atr > .12 ? Math.round(this.atr * 100) / 100 : 0; }
  geral(p) {
    if (this.tipo === 'PM5' && this.t0 && p.t > 0 && !this.acabou) this.atr = Math.min(this.atr ?? Infinity, (performance.now() - this.t0) / 1000 - p.t);
    this.alvo = p.tipoAlvo === 0x80 ? p.alvo : 0; this.treino = p.treino;
    this.tPainel = p.t; this.dados.t = p.t ? p.t + this.atraso : 0; this.dados.d = p.d; this.dados.drag = p.drag; this.avisa('dados', this.dados);
    // o resumo final do PM5 é a fonte do tempo; este é o caminho de reserva se ele não chegar
    if (this.D && !this.acabou && p.d >= this.D && !this.reserva) this.reserva = setTimeout(() => { this.reserva = 0; this.fecha(this.tPainel, this.dados.rate, true); }, 3500);
  }
  async abreRP3(s) {
    this.tipo = 'RP3'; this.nome = this.dev.name; this.serie = ''; this.vol ??= new Volante(); this.rel = null; this.t0 ??= 0; this.visto = 0;
    await this.ouve(s, 0x2a5b, v => this.pulsos(lerRP3(v), performance.now() / 1000));
    clearInterval(this.vigia); this.vigia = setInterval(() => { if (this.visto && performance.now() / 1000 - this.visto > 3) { this.dados.rate = this.dados.pace = this.dados.watts = 0; } }, 1000);
  }
  /* o rádio entrega os pacotes com atraso irregular. A soma dos intervalos dá o instante certo de cada pulso;
     o relógio do app só serve de âncora, pelo menor atraso visto */
  pulsos(l, agora) {
    const v = this.vol, x = this.dados; if (!l.length) return;
    const soma = l.reduce((a, b) => a + b, 0);
    if (this.rel === null || agora - (v.t + soma) - this.rel > .3) { if (this.rel !== null && agora - this.visto > 1) v.reinicia(); this.rel = agora - (v.t + soma); }
    else this.rel = Math.min(this.rel + soma * .001, agora - (v.t + soma));
    this.visto = agora;
    for (const dt of l) {
      const antes = v.t, m = v.pulso(dt), d0 = x.d; x.d += m;
      if (!this.D || !this.t0 || this.acabou) continue;
      const ini = this.rel + antes - this.t0, cruza = q => ini + dt * (q - d0) / m, n = nParc(this.D), q = this.D / n;
      while (this.parciais.length < n - 1 && x.d >= q * (this.parciais.length + 1)) this.parciais.push(cruza(q * (this.parciais.length + 1)));
      if (x.d >= this.D) this.fecha(cruza(this.D), v.rate, false);
    }
    x.rate = v.rate; x.pace = v.pace; x.watts = v.watts; x.remadas = v.remadas; x.t = this.t0 ? agora - this.t0 : 0;
    if (agora - (this.avisou || 0) > .2) { this.avisou = agora; this.avisa('dados', x); }
  }
  async abreFTMS(s) {
    this.tipo = 'FTMS'; this.nome = this.dev.name || 'Ergômetro Bluetooth'; this.serie = ''; this.d0 ??= 0; this.t0 ??= 0;   // ao reconectar, mantém o zero da prova
    this.kayakpro = /^(kayakpro|kp)/i.test(this.nome);
    try { this.cp = await s.getCharacteristic(0x2ad9); await this.cp.startNotifications(); } catch { this.cp = null; }
    await this.ouve(s, 0x2ad1, v => this.pacote(lerFTMS(v), performance.now()));
  }
  /* o FTMS manda metros inteiros, cerca de uma vez por segundo. O tempo é do app, contado da buzina,
     e a chegada é estimada por uma reta ajustada às últimas leituras, para reduzir o erro do arredondamento */
  pacote(p, agora) {
    const x = this.dados;
    if (p.d !== undefined) { this.bruto = p.d; if (p.d < this.d0) this.d0 = 0; p.d -= this.d0; }
    if (p.pace === 0xffff) p.pace = 0;
    delete p.t; const antes = x.d, tAntes = x.t; Object.assign(x, p); x.t = this.t0 ? (agora - this.t0) / 1000 : 0;
    if (this.D && this.t0 && !this.acabou) {
      if (x.d > 0) this.am.push([x.t, x.d]);
      const cruza = m => tAntes + (x.t - tAntes) * (x.d > antes ? (m - antes) / (x.d - antes) : 1), n = nParc(this.D), q = this.D / n;
      while (this.parciais.length < n - 1 && x.d >= q * (this.parciais.length + 1)) this.parciais.push(cruza(q * (this.parciais.length + 1)));
      if (x.d >= this.D) this.fecha(chegada(this.am, this.D) ?? cruza(this.D), x.rate, false);
    }
    this.avisa('dados', x);
  }
  /* no início da contagem: o zero da prova passa a ser o que o console mostra agora */
  arma() { if (this.tipo === 'RP3') this.dados.d = 0; if (this.tipo === 'FTMS') { this.d0 = this.bruto || 0; this.dados.d = 0; this.am = []; } }
  larga(atraso = 0) { if (this.tipo === 'PM5') { this.t0 = performance.now() - atraso * 1000; this.atr = null; } if (this.tipo === 'RP3') this.t0 = performance.now() / 1000 - atraso; if (this.tipo === 'FTMS') { this.t0 = performance.now() - atraso * 1000; this.am = []; } }
  async escreve(q) { for (let i = 0; i < q.length; i += 20) await this.tx.writeValue(q.slice(i, i + 20)); }
  /* programa a distância no painel e confere se ele aceitou */
  async programar(D) {
    this.zera(D); clearTimeout(this.reserva); this.reserva = 0;
    if (this.tipo === 'PM5') {
      for (let k = 0; k < 2; k++) {
        if (this.treino > 0 && this.treino < 13) { await this.escreve(quadroEncerrar()); await espera(900); }
        await this.escreve(quadroDistancia(D, D / nParc(D)));
        for (let i = 0; i < 16; i++) { await espera(250); if (this.alvo === D && this.dados.d < 1) return { ok: true, conferido: true }; }
      }
      return { ok: false, conferido: false };
    }
    if (this.tipo === 'RP3') { this.t0 = 0; return { ok: true, conferido: false, app: true }; }
    this.d0 = this.bruto || 0; this.t0 = 0; this.am = [];
    // no KayakPro a distância é contada pelo app; nos demais, tenta também mandar a meta ao console
    if (this.cp && !this.kayakpro) for (const c of [[0], [1], [0x0c, D & 255, D >> 8 & 255, D >> 16 & 255], [7]]) { try { await this.cp.writeValue(Uint8Array.from(c)); await espera(250); } catch { } }
    this.d0 = this.bruto || 0;
    return { ok: true, conferido: false, app: true };
  }
  async caiu() {
    if (this.fechado) return; this.ligado = false; this.avisa('estado', 'caiu');
    for (let i = 0; !this.fechado && !this.ligado && i < 60; i++) { await espera(Math.min(1000 + i * 500, 4000)); try { await this.abre(); } catch { } }
  }
  desliga() { this.fechado = true; clearInterval(this.vigia); this.dev?.gatt?.disconnect(); }
}

/* reta t = a + b.d nas leituras dos últimos 60 m; meio metro corrige o corte para metros inteiros */
export function chegada(am, D) {
  const l = am.filter(([, d]) => d > D - 60).slice(-14); if (l.length < 4) return null;
  const n = l.length, md = l.reduce((s, [, d]) => s + d + .5, 0) / n, mt = l.reduce((s, [t]) => s + t, 0) / n;
  let a = 0, b = 0; for (const [t, d] of l) { a += (d + .5 - md) * (t - mt); b += (d + .5 - md) ** 2; }
  if (!b) return null; const r = mt + a / b * (D - md), u = l.at(-1)[0], p = l.at(-2)[0]; return Math.min(u, Math.max(p - .6, r));
}

/* física simples de um atleta, usada nos simulados.  tipo: 'remo' | 'K1' | 'C1' */
const BASE = { remo: { 200: 100, 250: 101, 500: 106, 1000: 111, 1500: 113, 2000: 115 }, K1: { 200: 92, 250: 93, 500: 99, 1000: 105, 1500: 108, 2000: 110 }, C1: { 200: 103, 250: 104, 500: 111, 1000: 118, 1500: 121, 2000: 123 } };
const CAD = { remo: [31, 9, 4], K1: [104, 34, 14], C1: [56, 16, 8] };
export const WATT = { remo: 2.8, K1: 2, C1: 2.9 };
export function remador(D, k = Math.random(), tipo = 'remo') {
  return { tipo, base: (BASE[tipo][D] || 110) + k * 7, kick: Math.random() * .07, go: .96 + Math.random() * .09, w: Math.random() * 6, react: .12 + Math.random() * .25, curto: D <= 250 ? 1 : 0 };
}
export function ritmo(p, ta, f) {
  const [c, i, z] = CAD[p.tipo]; let k = Math.min(1, p.tipo === 'remo' ? .3 + ta / 7 : .25 + ta / 5.5); const s = Math.min(1, Math.max(0, (f - .75) / .2));
  k *= 1 + .06 * p.go * Math.exp(-f * 14) - .012 * Math.sin(f * Math.PI) + p.kick * s * (1 - p.curto * .7) + .012 * Math.sin(ta * .21 + p.w) + .006 * Math.sin(ta * .9 + p.w * 3);
  return { v: 500 / p.base * k, rate: c + i * Math.exp(-f * (p.curto ? 1.2 : 12)) + (z + p.kick * 50) * s + Math.sin(ta * .3 + p.w) };
}
/* números plausíveis para os atletas simulados */
export function maisSim(d, t, v, rate, watts, D, k = 0) {
  const rem = Math.floor(t * rate / 60), vm = t > 0 ? d / t : 0, T = 60 / Math.max(rate, 1);
  return { fc: Math.round(118 + k * 4 + 62 * (1 - Math.exp(-t / 40))), kcal: Math.round(t * (watts * 3.44 + 300) / 3600), kcalh: Math.round(watts * 3.44 + 300), drag: 118 + k * 2, remadas: rem, paceM: vm ? 500 / vm : 0, wattsM: Math.round(2.8 * vm ** 3), curso: 1.38 + k * .02, puxada: T * .36, volta: T * .64, mRem: v * T, pico: watts * .22 + 25, media: watts * .13 + 14, joules: watts * T, proj: vm ? Math.round(t + (D - d) / Math.max(v, .5)) : 0 };
}
export class RemoSimulado extends Base {
  constructor() { super(); this.nome = 'Ergômetro simulado'; this.tipo = 'SIM'; this.serie = ''; this.ligado = true; }
  /* aquecimento de mentira, para testar a sala de espera */
  aquece(on) { if (on === !!this.aq) return; clearInterval(this.i); this.aq = on; const x = this.dados; if (!on) { x.rate = x.watts = x.pace = 0; return this.avisa('dados', x); } let t = 0; this.i = setInterval(() => { t += .25; x.d += .85; x.rate = 22 + Math.round(Math.sin(t)); x.pace = 147; x.watts = 140 + Math.round(6 * Math.sin(t * 2)); this.avisa('dados', x); }, 250); }
  async programar(D) { clearInterval(this.i); this.aq = false; this.zera(D); await espera(500 + Math.random() * 600); return { ok: true, conferido: true }; }
  larga(atraso = 0, tipo = 'remo') {
    clearInterval(this.i); const p = remador(this.D, Math.random(), tipo), t0 = performance.now() - atraso * 1000, x = this.dados, n = nParc(this.D); let ult = 0;
    this.i = setInterval(() => {
      const t = (performance.now() - t0) / 1000 - p.react, dt = t - ult; if (t <= 0) return; ult = t;
      const m = ritmo(p, t, x.d / this.D), q = this.D / n;
      while (this.parciais.length < n && x.d + m.v * dt >= q * (this.parciais.length + 1)) this.parciais.push(t - dt + (q * (this.parciais.length + 1) - x.d) / m.v);
      x.d += m.v * dt; x.t = t; x.rate = Math.round(m.rate); x.pace = 500 / m.v; x.watts = Math.round(WATT[tipo] * m.v ** 3); Object.assign(x, maisSim(x.d, t, m.v, x.rate, x.watts, this.D)); this.avisa('dados', x);
      if (x.d >= this.D) { clearInterval(this.i); const f = this.parciais[n - 1] ?? t; x.d = this.D; x.t = f; this.fecha(f, x.rate, false); }
    }, 200);
  }
  desliga() { clearInterval(this.i); this.ligado = false; }
}
