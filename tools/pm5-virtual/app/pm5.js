// Cérebro do PM5 virtual: a física da remada, a programação recebida por CSAFE e os pacotes Bluetooth do painel.
// Formato dos pacotes: especificação Bluetooth da Concept2 (rev. 1.30) e CSAFE (rev. 0.34).
// Não sabe nada de tela nem de Bluetooth: emite(caracteristica, bytes) entrega cada pacote a quem for transmitir.
(function (raiz) {
  const uuid = c => `ce0600${c}-43e5-11e4-916c-0800200c9a66`;
  const lim = (v, a, b) => Math.min(b, Math.max(a, v)), n1 = v => [lim(Math.round(v), 0, 255)];
  const n2 = v => { v = lim(Math.round(v), 0, 65535); return [v & 255, v >> 8]; }, n3 = v => { v = lim(Math.round(v), 0, 16777215); return [v & 255, v >> 8 & 255, v >> 16]; };
  const texto = (s, n) => [...s.padEnd(n, '\0').slice(0, n)].map(c => c.charCodeAt(0));
  // estados do treino, na numeração da Concept2; 4 e 5 são o trabalho de um intervalo por tempo e por distância
  const ESPERA = 0, REMANDO = 1, DESCANSO = 3, FIM = 10, ENCERRADO = 11, GUARDADO = 12;
  const min = { d: 100, t: 20, c: 5 }, max = { d: 50000, t: 35999, c: 9999 };
  const PASSO = .01;

  class PM5 {
    constructor({ serie = 'VIRT00001', emite = () => { }, avisa = () => { } } = {}) {
      this.serie = serie; this.emite = emite; this.avisa = avisa;
      this.ritmo = 120; this.voga = 28; this.auto = 0; this.fc = 0;
      this.amostra = 1; this.rx = null; this.remando = false; this.livre();
    }
    get nome() { return 'PM5 ' + this.serie; }

    /* tabela que o aplicativo publica: serviço, característica, permissões (r lê, w escreve, n avisa) e valor inicial */
    servicos() {
      const z = n => new Array(n).fill(0);
      return [
        { u: uuid('00'), c: [] },
        { u: uuid('10'), c: [['11', 'r', texto('PM5', 16)], ['12', 'r', texto(this.serie, 9)], ['13', 'r', texto('634', 3)], ['14', 'r', texto('VIRTUAL 1.2', 20)], ['15', 'r', texto('PM5 Virtual', 16)], ['16', 'r', [0]]] },
        { u: uuid('20'), c: [['21', 'w', []], ['22', 'rn', []]] },
        { u: uuid('30'), c: [['31', 'rn', this.p31()], ['32', 'rn', this.p32()], ['33', 'rn', this.p33()], ['34', 'rw', [1]], ['35', 'rn', z(20)], ['36', 'rn', z(15)], ['37', 'rn', z(18)], ['38', 'rn', z(19)], ['39', 'rn', z(20)], ['3a', 'rn', z(19)]] },
      ].map(s => ({ u: s.u, c: s.c.map(([c, p, v]) => ({ c, u: uuid(c), p, v })) }));
    }

    /* ---- programação ---- */
    limpa() {
      Object.assign(this, { i: 0, descanso: 0, fcs: [], totT: 0, totD: 0, totK: 0, barras: [], estado: ESPERA, t: 0, d: 0, v: 0, fase: 0, puxando: false, remadas: 0, rate: 0, pace: 0, watts: 0, kcal: 0, joules: 0, volta: null, vogas: [], iVoga: 0, parc: [], tUlt: 0, dUlt: 0, alvoV: 0, relogio: 0, fimEm: 0, ult: { curso: 0, puxada: 0, volta: 0, m: 0, pico: 0, media: 0, j: 0 } });
    }
    livre() { this.treino = null; this.limpa(); this.falta = null; }
    /* treino: { itens: [{ k: 'd' | 't' | 'c', n, rest, barco }], split, rep, barco }; rest -1 é descanso indefinido, até apertar Continue.  Um item só é treino simples; rep repete o intervalo até apertar Menu */
    get item() { return this.treino ? this.treino.itens[this.treino.rep ? 0 : this.i] : null; }
    get simples() { return !!this.treino && !this.treino.rep && this.treino.itens.length === 1; }
    get ativo() { return this.estado >= REMANDO && this.estado < FIM; }
    get D() { return this.simples && this.item.k === 'd' ? this.item.n : 0; }
    get parcial() { return this.D ? this.treino.split || this.D : 0; }
    get feito() { return { d: this.d, t: this.t, c: this.kcal }[this.item?.k] || 0; }
    programa(D, parcial) { return this.monta({ itens: [{ k: 'd', n: D, rest: 0 }], split: parcial }); }
    monta(w) {
      // os limites do painel: 100 a 50.000 m ou a partir de 20 s, com no máximo 50 parciais ou intervalos
      if (this.ativo) return 'há um treino em andamento';
      if (!w.itens.length || w.itens.length > 50 || w.itens.some(x => !(x.n >= min[x.k] && x.n <= max[x.k]))) return 'duração fora do aceito pelo PM5';
      const a = w.itens[0]; if (w.split && (w.split < min[a.k] || w.split > a.n || a.n / w.split > 50)) return 'parcial fora do aceito pelo PM5';
      this.treino = { split: 0, rep: false, barco: 0, ...w }; this.limpa(); this.rema(false); this.falta = this.auto || null;
      this.gerais(); this.avisa('programado', this.treino); return '';
    }
    encerra() {
      this.rema(false);
      this.avisa('encerrado'); if (!this.ativo) { this.livre(); this.gerais(); return; }
      this.estado = ENCERRADO; this.fimEm = .3; this.v = 0; this.falta = null; this.gerais();
    }
    /* botão Menu no meio do treino: guarda o que foi feito, se passou de 1 minuto ou de 100 m */
    para() {
      this.rema(false); this.falta = null; if (!this.ativo) return null;
      const vale = this.totT + this.t > 60 || this.totD + this.d >= 100; if (this.estado !== DESCANSO && this.t > this.tUlt + .05) this.linha(this.t, this.d);
      const r = vale ? this.resultado() : null; this.v = 0; if (r) { this.res = r; this.estado = FIM; this.fimEm = .3; this.avisa('fim', r); } else this.livre(); this.gerais(); return r;
    }
    rema(sim) { this.remando = !!sim; if (sim) { this.falta = null; if (!this.ativo) this.fase = 0; } }

    /* ---- CSAFE: chega em pedaços de até 20 bytes ---- */
    recebe(bytes) {
      for (const b of bytes) {
        if (b === 0xf0 || b === 0xf1) this.rx = [];
        else if (b === 0xf2) { if (this.rx) this.quadro(this.rx); this.rx = null; }
        else if (this.rx) { this.rx.push(b); if (this.rx.length > 512) this.rx = null; }
      }
    }
    quadro(cru) {
      const q = []; for (let i = 0; i < cru.length; i++) q.push(cru[i] === 0xf3 ? 0xf0 + cru[++i] : cru[i]);
      const soma = q.pop(); if (!q.length || q.reduce((a, b) => a ^ b, 0) !== soma) { this.avisa('erro', 'quadro com verificação errada'); return this.responde(0x10, []); }
      const ecos = []; let recusa = false;
      for (let i = 0; i < q.length;) {
        const c = q[i++]; if (c >= 0x80) { ecos.push(...this.curto(c)); continue; }
        const n = q[i++] || 0, corpo = q.slice(i, i + n); i += n;
        if (c === 0x76) { const r = this.proprio(corpo); ecos.push(0x76, r.ids.length * 2, ...r.ids.flatMap(x => [x, 0])); recusa ||= r.recusa; }
        else { this.avisa('comando', `0x${c.toString(16)} ignorado`); ecos.push(c, 0); }
      }
      this.responde(recusa ? 0x10 : 0, ecos);
    }
    proprio(b) {
      const ids = []; let k = 'd', D = 0, parcial = 0, grava = false, recusa = '';
      for (let i = 0; i < b.length;) {
        const c = b[i++]; ids.push(c); if (c >= 0x80) continue;
        const n = b[i++] || 0, a = b.slice(i, i + n); i += n; const num = () => a[1] * 16777216 + (a[2] << 16) + (a[3] << 8) + a[4];
        if (c === 0x03) { k = { 0x80: 'd', 0: 't', 0x40: 'c' }[a[0]]; D = k === 't' ? num() / 100 : num(); if (!k) recusa = 'tipo de treino que o simulador não faz'; }
        else if (c === 0x05) parcial = a[0] ? num() : num() / 100;
        else if (c === 0x14) grava = a[0] === 1;
        else if (c === 0x13 && a[0] === 1) {
          if (a[1] === 2) { this.encerra(); this.avisa('comando', 'encerrar o treino'); }
          else if (a[1] === 1 && grava) {
            const u = { d: 'm', t: 's', c: 'cal' }[k]; recusa ||= this.monta({ itens: [{ k, n: D, rest: 0 }], split: parcial }); this.avisa(recusa ? 'erro' : 'comando', `programar ${D} ${u}${parcial ? `, parciais de ${parcial} ${u}` : ''}${recusa ? `: recusado, ${recusa}` : ''}`);
          }
        }
      }
      return { ids, recusa: !!recusa };
    }
    curto(c) {
      const t = Math.round(this.t), d = Math.round(this.d);
      switch (c) {
        case 0x80: return [];                                                                   // estado: vai no primeiro byte da resposta
        case 0x91: return [c, 5, 22, 5, 0, 2, 0];                                               // versão: Concept2, PM5
        case 0x94: return [c, 9, ...texto(this.serie, 9)];
        case 0xa0: return [c, 3, Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60];
        case 0xa1: return [c, 3, ...n2(d), 0x24];
        case 0xa3: return [c, 2, ...n2(this.kcal)];
        case 0xa6: return [c, 3, ...n2(this.pace), 0x39];
        case 0xa7: return [c, 3, ...n2(this.rate), 0x54];
        case 0xb0: return [c, 1, Math.round(this.fc)];
        case 0xb4: return [c, 3, ...n2(this.watts), 0x58];
        default: return [c, 0];
      }
    }
    responde(previo, ecos) {
      this.alterna = this.alterna ? 0 : 0x80; const est = this.ativo ? 5 : this.estado >= FIM ? 7 : this.treino ? 5 : 1;
      const q = [this.alterna | previo | est, ...ecos]; q.push(q.reduce((a, b) => a ^ b, 0));
      const s = [0xf1]; for (const b of q) b >= 0xf0 && b <= 0xf3 ? s.push(0xf3, b - 0xf0) : s.push(b); s.push(0xf2);
      for (let i = 0; i < s.length; i += 20) this.emite('22', s.slice(i, i + 20));
    }

    /* ---- física ---- */
    anda(seg) {
      if (this.falta !== null) { this.falta -= seg; if (this.falta <= 0) { this.falta = null; this.rema(true); } }
      if (this.fimEm > 0 && (this.fimEm -= seg) <= 0) this.depois();
      for (let r = Math.min(seg, 30); r > 1e-9; r -= PASSO) this.passo(Math.min(PASSO, r));
      // cinta cardíaca de mentira: sobe com a potência e volta devagar
      const fc = !this.cinta ? 0 : this.remando || this.v > 1 ? 100 + Math.min(92, this.watts * .32) : 72; this.fc = !fc ? 0 : this.fc ? this.fc + (fc - this.fc) * (1 - Math.exp(-seg / 25)) : 72; if (this.fc && this.ativo) this.fcs.push(this.fc);
      this.relogio += seg; if (this.relogio >= this.amostra - 1e-6) { this.relogio %= this.amostra; this.gerais(); }
    }
    passo(dt) {
      if (this.estado >= FIM) return;
      if (this.estado === DESCANSO) { if (this.item.rest >= 0) { if ((this.descanso -= dt) <= 0) this.proximo(); } else if ((this.descanso += dt) >= 600) this.proximo(); }
      if (this.estado === ESPERA) { if (!this.remando) return; this.comeca(); this.iniVolta(); this.alvoV = 500 / this.ritmo; }
      const T = 60 / this.voga, puxa = lim(.28 + .006 * this.voga, .3, .5);                     // fração da puxada cresce com a voga
      if (this.remando || this.puxando) {
        this.fase += dt / T; this.puxando = this.fase < puxa;
        if (this.fase >= 1) { this.fase -= 1; this.fimVolta(puxa, T); this.iniVolta(); this.alvoV = 500 / this.ritmo * (1 + (Math.random() - .5) * .016); }
        const onda = this.puxando ? 1 + .09 * Math.sin(Math.PI * (this.fase / puxa - .5)) : 1 + .09 * Math.cos(Math.PI * (this.fase - puxa) / (1 - puxa));
        this.v += (this.alvoV * onda - this.v) * (1 - Math.exp(-dt / .55));
      } else { this.v *= Math.exp(-dt / 2.2); if (this.v < .25) this.v = 0; if (!this.v && this.rate) { this.rate = this.pace = this.watts = 0; } }
      if (this.estado === DESCANSO) return;
      // no treino livre o relógio para junto com o volante; com treino programado ele corre até o fim
      if (!this.treino && !this.v && !this.remando) return;
      const d0 = this.d, t0 = this.t, k0 = this.kcal, w = 2.8 * this.v ** 3; this.d += this.v * dt; this.t += dt; this.joules += w * dt; this.kcal += (w * 3.44 + 300) * dt / 3600;
      const x = this.item; if (!x) { while (this.t >= 300 * (this.parc.length + 1)) this.linha(300 * (this.parc.length + 1), this.d); return; }   // treino livre: parciais de 5 min
      const a = { d: d0, t: t0, c: k0 }[x.k], passou = this.feito, sp = this.simples ? this.treino.split || x.n : x.n;
      for (let m; this.ativo && passou >= (m = Math.min(x.n, sp * ((this.simples ? this.parc.length : 0) + 1))) - 1e-9;) {
        const f = passou > a ? (m - a) / (passou - a) : 1, t = x.k === 't' ? m : t0 + f * dt, d = x.k === 'd' ? m : d0 + f * (this.d - d0);
        this.linha(t, d); if (m >= x.n) { this.t = t; this.d = d; this.termina(); break; }
      }
    }
    comeca() { this.estado = this.simples || !this.treino ? REMANDO : this.item.k === 'd' ? 5 : 4; }
    continua() { if (this.estado === DESCANSO && this.item.rest < 0) this.proximo(); }
    /* biatlo: a volta de penalidade entra antes do próximo intervalo */
    penalidade(m) { if (m > 0) this.treino.itens.splice(this.i + 1, 0, { k: 'd', n: m, rest: 0, pen: true }); this.continua(); }
    proximo() { this.i++; Object.assign(this, { t: 0, d: 0, kcal: 0, tUlt: 0, dUlt: 0, descanso: 0 }); this.comeca(); this.iniVolta(); }
    iniVolta() { this.volta = this.estado === DESCANSO ? null : { t: this.t, d: this.d, j: this.joules }; }
    fimVolta(puxa, T) {
      const o = this.volta; if (!o) return; const dt = this.t - o.t, m = this.d - o.d; if (dt < .2 || m < .1) return;
      if (dt < T * .7) return; this.remadas++; this.barras.push(2.8 * (m / dt) ** 3); if (this.barras.length > 40) this.barras.shift(); this.rate = Math.round(60 / dt); this.vogas.push(60 / dt); this.pace = 500 * dt / m; this.watts = 2.8 * (m / dt) ** 3;
      const j = this.joules - o.j, curso = 1.4; this.ult = { curso, puxada: T * puxa, volta: T * (1 - puxa), m, j, media: j / curso / 4.448, pico: j / curso / 4.448 * 1.6 };
      this.emite('35', [...n3(this.t * 100), ...n3(this.d * 10), ...n1(curso * 100), ...n1(this.ult.puxada * 100), ...n2(this.ult.volta * 100), ...n2(m * 100), ...n2(this.ult.pico * 10), ...n2(this.ult.media * 10), ...n2(j * 10), ...n2(this.remadas)]);
      this.emite('36', [...n3(this.t * 100), ...n2(this.watts), ...n2(this.watts * 3.44 + 300), ...n2(this.remadas), ...n3(this.item?.k === 'd' && this.d ? this.item.n * this.t / this.d : 0), ...n3(this.item?.k === 't' && this.t ? this.item.n * this.d / this.t : this.item?.k === 'd' ? this.item.n : 0)]);
    }
    vogaMedia(de = 0) { const l = this.vogas.slice(de); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : this.voga; }
    linha(t, d) {
      const dt = t - this.tUlt, dm = d - this.dUlt, int = this.treino && !this.simples, n = this.parc.length + 1, pace = dm ? 500 * dt / dm : 0, w = 2.8 * (dm / dt) ** 3, voga = this.vogaMedia(this.iVoga);
      this.iVoga = this.vogas.length;
      this.parc.push({ m: d, t, dt, dm, voga, rest: int ? Math.max(0, this.item.rest) : 0, fc: Math.round(this.fc) }); this.tUlt = t; this.dUlt = d;
      this.emite('37', [...n3(t * 100), ...n3(d * 10), ...n3(dt * 10), ...n3(dm), ...n2(int ? this.item.rest : 0), 0, 0, this.item?.k === 't' || !this.item ? 0 : 1, ...n1(n)]);
      this.emite('38', [...n3(t * 100), ...n1(voga), ...n1(this.fc), 0, ...n2(pace * 10), ...n2(this.kcal), ...n2(w * 3.44 + 300), ...n2(dm / dt * 1000), ...n2(w), 120, ...n1(n), 0]);
    }
    /* fim de um item: descanso e próximo intervalo, ou fim do treino */
    termina() {
      const acabou = this.simples || !this.treino.rep && this.i >= this.treino.itens.length - 1 || this.parc.length >= 50;
      if (!acabou) {
        this.totT += this.t; this.totD += this.d; this.totK += this.kcal; const r = this.item.rest; this.volta = null;
        if (r) { this.estado = DESCANSO; this.descanso = Math.max(0, r); this.gerais(); } else this.proximo(); return;
      }
      const r = this.res = this.resultado(); this.estado = FIM; this.v = 0; this.remando = this.puxando = false; this.fimEm = .5; this.gerais(); this.avisa('fim', r);
    }
    resultado() {
      const des = this.estado === DESCANSO, t = this.totT + (des ? 0 : this.t), d = this.totD + (des ? 0 : this.d);
      return { quando: Date.now(), D: this.D, treino: this.treino && { itens: this.treino.itens, split: this.treino.split, rep: this.treino.rep }, t, d, kcal: this.totK + (des ? 0 : this.kcal), voga: this.vogaMedia(), parc: this.parc.map(p => ({ ...p })) };
    }
    get tipo() {
      const w = this.treino; if (!w) return 1; const k = w.itens[0].k;
      if (this.simples) return k === 'd' ? 3 : k === 't' ? 5 : 10; return w.itens.some(x => x.rest < 0) ? 9 : !w.rep ? 8 : k === 'd' ? 7 : k === 't' ? 6 : 12;
    }
    depois() {
      if (this.estado === ENCERRADO) { this.livre(); return this.gerais(); }
      if (this.estado !== FIM) return;
      const a = new Date(), dia = a.getMonth() + 1 | a.getDate() << 4 | a.getFullYear() - 2000 << 9, hora = a.getMinutes() | a.getHours() << 8, R = this.res, v = R.d / R.t, w = 2.8 * v ** 3, sp = this.treino ? this.treino.split || this.treino.itens[0].n : 300;
      this.emite('39', [...n2(dia), ...n2(hora), ...n3(Math.round(R.t * 100)), ...n3(Math.round(R.d * 10)), ...n1(this.vogaMedia()), ...n1(this.fc), ...n1(this.fcs.length ? this.fcs.reduce((a, b) => a + b, 0) / this.fcs.length : 0), ...n1(this.fcs.reduce((a, b) => Math.min(a, b), this.fc)), ...n1(this.fcs.reduce((a, b) => Math.max(a, b), 0)), 120, 0, this.tipo, ...n2(500 / v * 10)]);
      this.emite('3a', [...n2(dia), ...n2(hora), this.item?.k === 'd' ? 1 : 0, ...n2(sp), ...n1(this.parc.length), ...n2(R.kcal), ...n2(w), 0, 0, 0, 0, 0, ...n2(w * 3.44 + 300)]);
      this.estado = GUARDADO; this.gerais();
    }

    /* ---- pacotes periódicos ---- */
    escreve34(v) { const s = [1, .5, .25, .1][v]; if (s) this.amostra = s; }
    gerais() { this.emite('31', this.p31()); this.emite('32', this.p32()); this.emite('33', this.p33()); }
    p31() {
      const mexe = this.ativo && (this.remando || this.v > 0), x = this.item, alvo = !x ? [0, 0, 0, 0] : x.k === 'd' ? [...n3(x.n), 0x80] : x.k === 't' ? [...n3(x.n * 100), 0] : [...n3(x.n), 0x40];
      return [...n3(Math.round(this.t * 100)), ...n3(Math.floor(this.d * 10 + 1e-6)), x || this.ativo ? this.tipo : 0, !x ? 255 : this.estado === DESCANSO ? 2 : x.k === 'd' ? 1 : 0, this.estado, mexe ? 1 : 0, !mexe ? 0 : this.puxando ? 2 : 4, ...n3(this.totD + this.d), ...alvo, this.estado === ESPERA && !x ? 0 : 120];
    }
    p32() { return [...n3(this.t * 100), ...n2(this.v * 1000), ...n1(this.rate), this.fc ? Math.round(this.fc) : 255, ...n2(this.pace * 100), ...n2(this.d ? 500 * this.t / this.d * 100 : 0), 0, 0, 0, 0, 0, 0, 0]; }
    p33() {
      const u = this.parc.at(-1), med = this.t ? 2.8 * (this.d / this.t) ** 3 : 0, dt = this.t - this.tUlt, dm = this.d - this.dUlt, w = dt > 0 ? 2.8 * (dm / dt) ** 3 : 0;
      return [...n3(this.t * 100), ...n1(this.parc.length), ...n2(med), ...n2(this.kcal), ...n2(dm > 0 ? 500 * dt / dm * 100 : 0), ...n2(w), ...n2(w ? w * 3.44 + 300 : 0), ...n3(u ? u.dt * 10 : 0), ...n3(u ? u.dm : 0)];
    }
  }
  raiz.PM5 = PM5; raiz.pm5uuid = uuid;
  if (typeof module !== 'undefined') module.exports = { PM5, uuid };
})(typeof window !== 'undefined' ? window : globalThis);
