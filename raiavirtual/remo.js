// Conexão com o remoergômetro por Bluetooth (Web Bluetooth).
// Concept2 PM5: serviço próprio da Concept2, com programação da distância por CSAFE.
// Demais marcas: padrão aberto FTMS (Fitness Machine Service), característica Rower Data.
const c2 = n => `ce0600${n}-43e5-11e4-916c-0800200c9a66`;
const S_ACHAR = c2('00'), S_INFO = c2('10'), S_CTRL = c2('20'), S_REMO = c2('30'), FTMS = 0x1826;
const u16 = (v, o) => v.getUint8(o) | v.getUint8(o + 1) << 8, u24 = (v, o) => u16(v, o) | v.getUint8(o + 2) << 16;
const espera = ms => new Promise(r => setTimeout(r, ms));
const limite = (p, ms, msg) => Promise.race([p, new Promise((_, e) => setTimeout(() => e(new Error(msg)), ms))]);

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
  31: v => ({ t: u24(v, 0) / 100, d: u24(v, 3) / 10, treino: v.getUint8(8), alvo: u24(v, 14), tipoAlvo: v.getUint8(17) }),
  32: v => ({ rate: v.getUint8(5), pace: u16(v, 7) / 100 }),
  36: v => ({ watts: u16(v, 3), remadas: u16(v, 7) }),
  37: v => ({ parcial: u24(v, 6) / 10, n: v.byteLength > 17 ? v.getUint8(17) : 0 }),
  39: v => ({ tempo: u24(v, 4) / 100, dist: u24(v, 7) / 10, voga: v.getUint8(10) }),
};
export function lerFTMS(v) {
  const f = u16(v, 0), r = {}; let o = 2; const tem = b => f >> b & 1;
  if (!tem(0)) { r.rate = v.getUint8(o) / 2; r.remadas = u16(v, o + 1); o += 3; }
  if (tem(1)) o += 1;
  if (tem(2)) { r.d = u24(v, o); o += 3; }
  if (tem(3)) { r.pace = u16(v, o); o += 2; }
  if (tem(4)) o += 2;
  if (tem(5)) { r.watts = v.getInt16(o, true); o += 2; }
  if (tem(6)) o += 2;
  if (tem(7)) o += 2;
  if (tem(8)) o += 5;
  if (tem(9)) o += 1;
  if (tem(10)) o += 1;
  if (tem(11)) { r.t = u16(v, o); o += 2; }
  return r;
}

class Base extends EventTarget {
  constructor() { super(); this.dados = { d: 0, t: 0, pace: 0, rate: 0, watts: 0, remadas: 0 }; this.D = 0; this.parciais = []; this.acabou = false; }
  avisa(tipo, dado) { this.dispatchEvent(Object.assign(new Event(tipo), { dado })); }
  quando(tipo, fn) { this.addEventListener(tipo, e => fn(e.dado)); return this; }
  zera(D) { this.D = D; this.parciais = []; this.acabou = false; this.dados = { d: 0, t: 0, pace: 0, rate: 0, watts: 0, remadas: 0 }; }
  fecha(tempo, voga, exato) {
    if (this.acabou) return; this.acabou = true; const q = this.D / 4; let p = this.parciais.slice(0, 3);
    if (p.length < 3) p = [];
    this.avisa('fim', { tempo: Math.round(tempo * 100) / 100, voga, parciais: p.length ? [...p, tempo] : [], exato });
  }
}

export class Remo extends Base {
  /* serie: só os dígitos do número de série do painel PM5.  modo: 'serie' | 'remos' | 'todos' */
  static async conectar({ serie = '', modo = 'remos' }) {
    if (!temBluetooth()) throw new Error('Este navegador não oferece Bluetooth.');
    const optionalServices = [S_ACHAR, S_INFO, S_CTRL, S_REMO, FTMS];
    const filtros = modo === 'serie' ? [{ namePrefix: 'PM5 ' + serie }]
      : [{ services: [FTMS] }, { services: [S_ACHAR] }, { services: [S_INFO] }, { namePrefix: 'PM5' }, { namePrefix: 'Concept2' }];
    const dev = await navigator.bluetooth.requestDevice(modo === 'todos' ? { acceptAllDevices: true, optionalServices } : { filters: filtros, optionalServices });
    const r = new Remo(); r.dev = dev; r.pedida = modo === 'serie' ? serie : '';
    dev.addEventListener('gattserverdisconnected', () => r.caiu());
    try { await r.abre(); } catch (e) { r.fechado = true; dev.gatt?.disconnect(); throw e; }
    return r;
  }
  async abre() {
    const g = await limite(this.dev.gatt.connect(), 15000, 'O painel não respondeu. Veja se ele está ligado, com o Bluetooth ativo e sem outro app conectado.');
    let s = null; try { s = await g.getPrimaryService(S_REMO); } catch { }
    if (s) await this.abrePM5(g, s); else {
      try { s = await g.getPrimaryService(FTMS); } catch { throw new Error('Este aparelho não transmite dados de remo no padrão aberto (FTMS).'); }
      await this.abreFTMS(s);
    }
    this.ligado = true; this.avisa('estado', 'ligado');
  }
  async ouve(s, id, fn) { const c = await s.getCharacteristic(id); c.addEventListener('characteristicvaluechanged', e => fn(e.target.value)); await c.startNotifications(); }
  async abrePM5(g, s) {
    this.tipo = 'PM5';
    try { const i = await g.getPrimaryService(S_INFO), c = await i.getCharacteristic(c2('12')); this.serie = new TextDecoder().decode(await c.readValue()).replace(/[^0-9A-Za-z]/g, ''); }
    catch { this.serie = (this.dev.name || '').match(/\d{6,}/)?.[0] || ''; }
    if (this.pedida && this.serie && !this.serie.startsWith(this.pedida)) throw new Error(`O painel encontrado é o ${this.serie}, não o ${this.pedida}.`);
    this.nome = 'PM5 ' + (this.serie || '');
    const ctrl = await g.getPrimaryService(S_CTRL); this.tx = await ctrl.getCharacteristic(c2('21'));
    try { const c = await s.getCharacteristic(c2('34')); await c.writeValue(Uint8Array.of(2)); } catch { }   // amostra a cada 250 ms
    await this.ouve(s, c2('31'), v => this.geral(lerPM5[31](v)));
    await this.ouve(s, c2('32'), v => Object.assign(this.dados, lerPM5[32](v)));
    try { await this.ouve(s, c2('36'), v => Object.assign(this.dados, lerPM5[36](v))); } catch { }
    try { await this.ouve(s, c2('37'), v => { if (this.D && !this.acabou) { const p = lerPM5[37](v); this.parciais.push((this.parciais.at(-1) || 0) + p.parcial); } }); } catch { }
    await this.ouve(s, c2('39'), v => { const p = lerPM5[39](v); if (this.D && p.dist >= this.D - .5) this.fecha(p.tempo, p.voga, true); });
  }
  geral(p) {
    this.alvo = p.tipoAlvo === 0x80 ? p.alvo : 0; this.treino = p.treino;
    this.dados.t = p.t; this.dados.d = p.d; this.avisa('dados', this.dados);
    // o resumo final do PM5 é a fonte do tempo; este é o caminho de reserva se ele não chegar
    if (this.D && !this.acabou && p.d >= this.D && !this.reserva) this.reserva = setTimeout(() => { this.reserva = 0; this.fecha(this.dados.t, this.dados.rate, true); }, 3500);
  }
  async abreFTMS(s) {
    this.tipo = 'FTMS'; this.nome = this.dev.name || 'Remo Bluetooth'; this.serie = ''; this.d0 ??= 0; this.t0 ??= 0;   // ao reconectar, mantém o zero da prova
    try { this.cp = await s.getCharacteristic(0x2ad9); await this.cp.startNotifications(); } catch { this.cp = null; }
    await this.ouve(s, 0x2ad1, v => {
      const p = lerFTMS(v), x = this.dados;
      if (p.d !== undefined) { this.bruto = p.d; if (p.d < this.d0) this.d0 = 0; p.d -= this.d0; if (p.d > 0 && !this.t0) this.t0 = performance.now(); }
      const antes = x.d, tAntes = x.t; Object.assign(x, p); if (this.t0) x.t = (performance.now() - this.t0) / 1000;
      this.avisa('dados', x);
      if (this.D && !this.acabou && x.d >= this.D) { const k = x.d > antes ? (this.D - antes) / (x.d - antes) : 1; this.fecha(tAntes + (x.t - tAntes) * k, x.rate, false); }
    });
  }
  async escreve(q) { for (let i = 0; i < q.length; i += 20) await this.tx.writeValue(q.slice(i, i + 20)); }
  /* programa a distância no painel e confere se ele aceitou */
  async programar(D) {
    this.zera(D); clearTimeout(this.reserva); this.reserva = 0;
    if (this.tipo === 'PM5') {
      for (let k = 0; k < 2; k++) {
        if (this.treino > 0 && this.treino < 13) { await this.escreve(quadroEncerrar()); await espera(900); }
        await this.escreve(quadroDistancia(D, D / 4));
        for (let i = 0; i < 16; i++) { await espera(250); if (this.alvo === D && this.dados.d < 1) return { ok: true, conferido: true }; }
      }
      return { ok: false, conferido: false };
    }
    this.d0 = this.bruto || 0; this.t0 = 0;
    if (this.cp) for (const c of [[0], [1], [0x0c, D & 255, D >> 8 & 255, D >> 16 & 255], [7]]) { try { await this.cp.writeValue(Uint8Array.from(c)); await espera(250); } catch { } }
    this.d0 = this.bruto || 0;
    return { ok: true, conferido: false };
  }
  async caiu() {
    if (this.fechado) return; this.ligado = false; this.avisa('estado', 'caiu');
    for (let i = 0; !this.fechado && !this.ligado && i < 60; i++) { await espera(Math.min(1000 + i * 500, 4000)); try { await this.abre(); } catch { } }
  }
  desliga() { this.fechado = true; this.dev?.gatt?.disconnect(); }
}

/* física simples de um remador, usada nos simulados */
export function remador(D, k = Math.random()) {
  return { base: (D === 500 ? 106 : D === 2000 ? 115 : 111) + k * 7, kick: Math.random() * .07, go: .96 + Math.random() * .09, w: Math.random() * 6, react: .12 + Math.random() * .25 };
}
export function ritmo(p, ta, f) {
  let k = Math.min(1, .3 + ta / 7); const s = Math.min(1, Math.max(0, (f - .75) / .2));
  k *= 1 + .06 * p.go * Math.exp(-f * 14) - .012 * Math.sin(f * Math.PI) + p.kick * s + .012 * Math.sin(ta * .21 + p.w) + .006 * Math.sin(ta * .9 + p.w * 3);
  return { v: 500 / p.base * k, rate: 31 + 9 * Math.exp(-f * 16) + (4 + p.kick * 50) * s + Math.sin(ta * .3 + p.w) };
}
export class RemoSimulado extends Base {
  constructor() { super(); this.nome = 'Remo simulado'; this.tipo = 'SIM'; this.serie = ''; this.ligado = true; }
  async programar(D) { clearInterval(this.i); this.zera(D); await espera(500 + Math.random() * 600); return { ok: true, conferido: true }; }
  larga() {
    clearInterval(this.i); const p = remador(this.D), t0 = performance.now(), x = this.dados; let ult = 0;
    this.i = setInterval(() => {
      const t = (performance.now() - t0) / 1000 - p.react, dt = t - ult; if (t <= 0) return; ult = t;
      const m = ritmo(p, t, x.d / this.D), q = this.D / 4;
      while (this.parciais.length < 4 && x.d + m.v * dt >= q * (this.parciais.length + 1)) this.parciais.push(t - dt + (q * (this.parciais.length + 1) - x.d) / m.v);
      x.d += m.v * dt; x.t = t; x.rate = Math.round(m.rate); x.pace = 500 / m.v; x.watts = Math.round(2.8 * m.v ** 3); this.avisa('dados', x);
      if (x.d >= this.D) { clearInterval(this.i); const f = this.parciais[3] ?? t; x.d = this.D; x.t = f; this.fecha(f, x.rate, false); }
    }, 200);
  }
  desliga() { clearInterval(this.i); this.ligado = false; }
}
