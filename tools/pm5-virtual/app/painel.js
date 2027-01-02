// A tela e os botões do PM5: menus, ajuste de treino, as cinco telas de dados, unidades, resultado e memória.
// Ordem e nomes seguem o manual e o site da Concept2. Como no painel real, a tela não é sensível ao toque: tudo é feito nos oito botões.
(() => {
  const z = (n, c = 2) => String(n).padStart(c, '0');
  const F = window.Formato = {
    // 1:05.3, 30:00.0 ou 1:02:03.4; c é o número de casas
    t(s, c = 1) { const f = 10 ** c, x = Math.floor(Math.max(0, s) * f + 1e-6), i = Math.floor(x / f), h = Math.floor(i / 3600), m = Math.floor(i / 60) % 60; return (h ? h + ':' + z(m) : m) + ':' + z(i % 60) + (c ? '.' + z(x % f, c) : ''); },
    curto(s) { return s < 60 ? ':' + z(Math.round(s)) : F.t(s, 0); },
    item(x) { const r = x.rest ? '/' + F.curto(x.rest) + 'r' : ''; return (x.k === 'd' ? x.n + 'm' : x.k === 't' ? F.curto(x.n) : x.n + ' cal') + r; },
    treino(w) { if (!w) return 'Just Row'; const a = F.item(w.itens[0]); return w.rep || w.itens.length === 1 ? a : w.itens.every(x => F.item(x) === a) ? w.itens.length + 'x' + a : 'v' + a + '...' + w.itens.length; },
  };
  const UN = ['pace', 'watts', 'cal'], TELAS = ['All Data', 'Force Curve', 'PaceBoat', 'Bar Chart', 'Large Print'];
  const d = (n, rest = 0) => ({ k: 'd', n, rest }), t = (n, rest = 0) => ({ k: 't', n, rest }), vezes = (q, x) => Array.from({ length: q }, () => ({ ...x }));
  const PADRAO = [{ itens: [d(2000)], split: 400 }, { itens: [d(5000)], split: 1000 }, { itens: [d(10000)], split: 2000 }, { itens: [t(1800)], split: 360 }, { itens: [d(500, 60)], rep: true }];
  const LISTA = [{ itens: [t(30, 30)], rep: true }, { itens: vezes(7, d(250, 30)) }, { itens: vezes(10, t(60, 60)) }, { itens: vezes(9, t(100, 20)) }, { itens: [d(42195)], split: 2000 }];

  class Painel {
    constructor(el, pm, { memoria = [], guarda = () => { }, bluetooth = () => '' } = {}) {
      Object.assign(this, { el, pm, memoria, guarda, bluetooth, modo: 0, un: 0, pilha: [], contraste: 5 });
      el.innerHTML = `<div class="corpo"><div class="vidro"><div class="lcd" aria-live="off"></div><div class="rot"></div></div><div class="dir">${[1, 2, 3, 4, 5].map(i => `<button class="bp" data-b="${i - 1}" aria-label="Botão ${i}"></button>`).join('')}</div><div class="baixo"><button class="bp" data-b="un">Units</button><button class="bp" data-b="tela">Display</button><button class="bp" data-b="menu">Menu<i>Back</i></button></div></div>`;
      this.lcd = el.querySelector('.lcd'); this.rot = el.querySelector('.rot');
      el.addEventListener('click', e => { const b = e.target.closest('.bp')?.dataset.b; if (b) this.aperta(b); });
      this.menuPrincipal();
    }
    get atual() { return this.pilha.at(-1); }
    abre(x) { this.pilha.push(x); this.pinta(); }
    volta() { if (this.pilha.length > 1) this.pilha.pop(); this.pinta(); }
    menuPrincipal() {
      const pm = this.pm;
      this.pilha = [{ menu: 'Main Menu', itens: [
        ['Just Row', () => { pm.livre(); pm.gerais(); this.treino(); }],
        ['Select Workout', () => this.abre({ menu: 'Select Workout', itens: [
          ['Standard List', () => this.lista('Standard List', PADRAO)], ['Custom List', () => this.lista('Custom List', LISTA)], ['New Workout', () => this.novo()],
          ['Re-Row', () => this.mem('Re-Row', r => this.monta(r.treino ? { ...r.treino, itens: r.treino.itens, barco: 500 * r.t / r.d } : { itens: [d(Math.max(100, Math.round(r.d)))], split: 0, barco: 500 * r.t / r.d }))]] })],
        ['Connect', () => this.abre({ texto: () => ['Connect', pm.nome, this.bluetooth()] })],
        ['Memory', () => this.abre({ menu: 'Memory', itens: [['List by Date', () => this.mem('List by Date', r => this.abre({ res: r }))], ['List by Type', () => this.mem('List by Type', r => this.abre({ res: r }), true)]] })],
        ['More Options', () => this.abre({ menu: 'More Options', itens: [
          ['Display Drag Factor', () => this.abre({ texto: () => ['Drag Factor', pm.remando || pm.v ? '120' : '---', pm.remando || pm.v ? '' : 'Row to display the drag factor'] })],
          ['Games', () => this.abre({ texto: () => ['Games', '', 'Not available on the virtual PM5'] })],
          ['Utilities', () => this.abre({ menu: 'Utilities', itens: [
            ['Date and Time', () => this.abre({ texto: () => { const a = new Date(); return ['Date and Time', a.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }), a.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })]; } })],
            ['Language', () => this.abre({ texto: () => ['Language', 'English', ''] })],
            ['Battery', () => this.abre({ texto: () => ['Battery', '100%', ''] })],
            ['LCD Contrast', () => this.abre({ texto: () => ['LCD Contrast', String(this.contraste), ''], b: { 0: ['Lighter', () => this.brilho(-1)], 1: ['Darker', () => this.brilho(1)] } })],
            ['Product ID', () => this.abre({ texto: () => ['Product ID', pm.nome, `Lifetime meters: ${Math.round(this.memoria.reduce((a, r) => a + r.d, 0))}`] })]] })]] })]] }];
      this.pinta();
    }
    brilho(x) { this.contraste = Math.min(9, Math.max(1, this.contraste + x)); this.pinta(); }
    lista(nome, l) { this.abre({ menu: nome, itens: l.map(w => [F.treino(w), () => this.monta(w)]) }); }
    novo() {
      const int = k => this.ajuste(k, true);
      this.abre({ menu: 'New Workout', itens: [['Single Distance', () => this.ajuste('d')], ['Single Time', () => this.ajuste('t')], ['Single Calorie', () => this.ajuste('c')], ['Intervals: Distance', () => int('d')], ['Intervals: Time', () => int('t')], ['Intervals: Calorie', () => int('c')]] });
    }
    mem(nome, f, tipo) {
      const l = [...this.memoria].sort((a, b) => tipo && F.treino(a.treino).localeCompare(F.treino(b.treino), 'en', { numeric: true }) || b.quando - a.quando);
      if (!l.length) return this.abre({ texto: () => [nome, '', 'No results in memory'] });
      this.abre({ menu: nome, itens: l.map(r => [`${new Date(r.quando).toLocaleDateString('en-US', { month: 'short', day: '2-digit' })}  ${F.treino(r.treino)}  ${r.treino?.itens[0].k === 't' || !r.treino ? Math.round(r.d) + 'm' : F.t(r.t)}`, () => f(r)]) });
    }
    monta(w) { const e = this.pm.monta(w); if (e) this.abre({ texto: () => ['Invalid workout', '', e] }); }
    treino() { this.pilha = [this.pilha[0], { treino: true }]; this.pinta(); }
    /* avisos da simulação */
    programado() { this.treino(); }
    terminou(r) { const { D, ...x } = r; if (r.t > 60 || r.d >= 100) { this.memoria.unshift(x); this.memoria.length = Math.min(this.memoria.length, 100); this.guarda(this.memoria); } this.ultimo = r; }

    /* ---- ajuste do treino: um cursor anda por todos os dígitos ---- */
    ajuste(k, int) {
      const campo = (rot, tipo, v) => ({ rot, tipo, dig: this.digitos(tipo, v) }), ini = { d: int ? 500 : 2000, t: int ? 60 : 1800, c: int ? 20 : 100 }[k];
      const campos = [campo({ d: 'Distance', t: 'Time', c: 'Calories' }[k], k, ini)];
      campos.push(int ? campo('Rest', 'r', 60) : campo('Split length', k, this.parcialAuto(k, ini)), campo('PaceBoat /500m', 'p', 0));
      this.abre({ ajuste: int ? 'Set Interval' : 'Set Workout', k, int, campos, c: 0, i: 0 });
    }
    parcialAuto(k, n) { const m = { d: 100, t: 20, c: 5 }[k]; return n < 2 * m ? n : Math.max(m, Math.ceil(n / 50), Math.floor(n / 5)); }
    digitos(tipo, v) { const s = Math.round(v); return [...(tipo === 'd' ? z(s, 5) : tipo === 'c' ? z(s, 4) : tipo === 'r' ? Math.floor(s / 60) + z(s % 60) : tipo === 'p' ? Math.floor(v / 60) + z(Math.floor(v) % 60) + Math.round(v * 10) % 10 : Math.floor(s / 3600) + z(Math.floor(s / 60) % 60) + z(s % 60))].map(Number); }
    valor({ tipo, dig: g }) { return tipo === 'd' || tipo === 'c' ? +g.join('') : tipo === 'r' ? g[0] * 60 + g[1] * 10 + g[2] : tipo === 'p' ? g[0] * 60 + g[1] * 10 + g[2] + g[3] / 10 : g[0] * 3600 + (g[1] * 10 + g[2]) * 60 + g[3] * 10 + g[4]; }
    gira(x) {
      const a = this.atual, c = a.campos[a.c], lim = { t: [9, 5, 9, 5, 9], r: [9, 5, 9], p: [9, 5, 9, 9] }[c.tipo]?.[a.i] ?? 9; c.dig[a.i] = (c.dig[a.i] + x + lim + 1) % (lim + 1);
      if (a.c === 1) a.mexeu = true; if (a.c === 0 && !a.int && !a.mexeu) a.campos[1].dig = this.digitos(a.k, this.parcialAuto(a.k, this.valor(c))); this.pinta();
    }
    move(x) { const a = this.atual; a.i += x; if (a.i < 0) { a.c = (a.c + a.campos.length - 1) % a.campos.length; a.i = a.campos[a.c].dig.length - 1; } else if (a.i >= a.campos[a.c].dig.length) { a.c = (a.c + 1) % a.campos.length; a.i = 0; } this.pinta(); }
    confirma() { const a = this.atual, [n, s, b] = a.campos.map(c => this.valor(c)); this.monta(a.int ? { itens: [{ k: a.k, n, rest: s }], rep: true, barco: b } : { itens: [{ k: a.k, n, rest: 0 }], split: s, barco: b }); }

    /* ---- botões ---- */
    aperta(b) {
      const a = this.atual;
      if (b === 'un') { this.un = (this.un + 1) % UN.length; return this.pinta(); }
      if (b === 'tela') { if (a.treino) this.modo = (this.modo + 1) % 5; return this.pinta(); }
      if (b === 'menu') {
        if (!a.treino) return a.res?.fim ? this.sai() : this.volta();
        const r = this.pm.ativo ? this.pm.para() : this.pm.estado >= 10 ? this.ultimo : null;   // no meio do treino, a primeira vez encerra e mostra o resultado
        if (r) { this.pilha = [this.pilha[0], { res: { ...r, fim: true } }]; return this.pinta(); } return this.sai();
      }
      b = +b; if (a.b) a.b[b]?.[1]();
      else if (a.treino) { this.modo = b; this.pinta(); }
      else if (a.ajuste) [() => this.gira(1), () => this.gira(-1), () => this.move(-1), () => this.move(1), () => this.confirma()][b]();
      else if (a.menu) this.opcoes(a)[b]?.[1]();
      else if (a.res) { if (b === 3) a.p = Math.max(0, (a.p || 0) - 5); if (b === 4 && (a.p || 0) + 5 < a.res.parc.length) a.p = (a.p || 0) + 5; this.pinta(); }
    }
    sai() { this.pm.livre(); this.pm.gerais(); this.menuPrincipal(); }
    opcoes(a) { if (a.itens.length <= 5) return a.itens; const p = a.p || 0, l = a.itens.slice(p, p + 4); while (l.length < 4) l.push(['', () => { }]); return [...l, ['More', () => { a.p = p + 4 < a.itens.length ? p + 4 : 0; this.pinta(); }]]; }

    /* ---- desenho ---- */
    html(el, h) { if (el.h !== h) { el.h = h; el.innerHTML = h; } }
    pinta() {
      const pm = this.pm; if (pm.ativo && !this.atual.treino && !this.atual.texto) this.pilha = [this.pilha[0], { treino: true }];   // puxou o cabo: vai sozinho para a tela de remo
      const a = this.atual, e = x => String(x).replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`); let h = '', r = ['', '', '', '', ''];
      this.lcd.className = 'lcd ' + (a.treino ? 'm' + this.modo : a.menu ? 'menu' : a.ajuste ? 'aj' : a.res ? 'res' : 'tx'); this.el.style.setProperty('--tinta', .55 + this.contraste * .05);
      if (a.menu) { h = `<h2>${e(a.menu)}</h2>`; r = this.opcoes(a).map(x => x[0] && e(x[0])); }
      else if (a.texto) { const [q, g, p] = a.texto(); h = `<h2>${e(q)}</h2><b>${e(g)}</b><p>${e(p)}</p>`; if (a.b) r = [0, 1, 2, 3, 4].map(i => a.b[i]?.[0] || ''); }
      else if (a.ajuste) {
        const sep = { t: ['', ':', '', ':', ''], r: ['', ':', ''], p: ['', ':', '', '.'] };
        h = `<h2>${a.ajuste}</h2>` + a.campos.map((c, q) => `<div><small>${c.rot}</small><b>${c.dig.map((x, i) => (sep[c.tipo]?.[i] || '') + (q === a.c && i === a.i ? `<u>${x}</u>` : x)).join('')}${c.tipo === 'd' ? '<small>m</small>' : ''}</b></div>`).join(''); r = ['+', '&minus;', '&#9664;', '&#9654;', '&#10003;'];
      } else if (a.res) { h = this.resultado(a); if (a.res.parc.length > 5) { r[3] = '&#9650;'; r[4] = '&#9660;'; } }
      else { h = this.dados(); r = ICONES.map((x, i) => `<svg viewBox="0 0 24 24" class="${i === this.modo ? 'on' : ''}">${x}</svg>`); }
      this.html(this.lcd, h); this.html(this.rot, [0, 1, 2, 3, 4].map(i => `<span>${r[i] || ''}</span>`).join('')); if (a.treino) this.grafico();
      this.rot.className = 'rot' + (a.menu || a.b ? ' largo' : '');
    }
    /* intensidade na unidade escolhida */
    uni(pace, casas = 0) { const v = pace > 0 ? 500 / pace : 0, w = 2.8 * v ** 3; return this.un === 0 ? [v ? F.t(pace, casas) : '0:00', '/500m'] : this.un === 1 ? [Math.round(w), 'watt'] : [v ? Math.round(w * 3.44 + 300) : 0, 'cal/hr']; }
    valores() {
      const p = this.pm, x = p.item, desc = p.estado === 3, falta = x ? Math.max(0, x.n - p.feito) : 0;
      const med = p.d > 1 ? 500 * p.t / p.d : 0, sd = p.d - p.dUlt, st = p.t - p.tUlt, alvoS = x ? p.treino.split || x.n : 300;
      const v = { t: F.t(desc ? p.descanso : x?.k === 't' ? Math.ceil(falta * 10) / 10 : p.t), d: [this.un === 2 ? (x?.k === 'c' ? Math.ceil(falta) : Math.floor(p.kcal)) : x?.k === 'd' ? Math.ceil(falta - 1e-6) : Math.floor(p.d), this.un === 2 ? 'cal' : 'm'], voga: p.rate, pace: this.uni(p.pace), med: this.uni(med, 1), desc };
      if (x?.k === 'c' && this.un !== 2) v.d = [Math.ceil(falta), 'cal'];
      v.parc = x?.k === 't' || !x ? [Math.floor(sd), 'split meters'] : [F.t(st), x.k === 'd' ? 'split time' : 'time'];
      v.proj = !med ? ['0', 'projected finish'] : x?.k === 'd' ? [F.t(x.n * p.t / p.d), 'projected finish'] : x?.k === 'c' ? [F.t(p.kcal ? x.n * p.t / p.kcal : 0), 'projected finish'] : [Math.round((x ? x.n : Math.max(1800, Math.ceil(p.t / 1800) * 1800)) * p.d / p.t) + ' m', `projected ${F.t(x ? x.n : Math.max(1800, Math.ceil(p.t / 1800) * 1800), 0)}`];
      v.linha = desc ? 'rest' : x && !p.simples ? `interval ${p.i + 1}` : ''; return v;
    }
    dados() {
      const v = this.valores(), g = (b, s = '', c = '') => `<div class="${c}"><b>${b}</b><small>${s}</small></div>`;
      if (this.modo === 4) return g(v.t, v.linha, 'gg') + g(v.pace[0], v.pace[1], 'gg') + g(v.d[0], v.d[1], 'gg') + g(v.voga, 's/m', 'gg');
      const topo = g(v.t, v.linha) + g(v.voga, 's/m', 'dr') + g(v.pace[0], v.pace[1], 'pace') + g(v.d[0], v.d[1], 'dr');
      if (this.modo === 0) return g(v.t, v.linha) + g(v.voga, 's/m', 'dr') + g(v.pace[0], v.pace[1], 'tudo gr') + g(v.d[0], v.d[1], 'tudo gr') + g(v.med[0], 'ave ' + v.med[1], 'tudo pq') + g(...v.parc, 'tudo pq') + g(...v.proj, 'tudo pq');
      return topo + '<canvas width="600" height="278"></canvas>';
    }
    grafico() {
      const c = this.lcd.querySelector('canvas'); if (!c) return; const p = this.pm, k = c.getContext('2d'), W = 600, H = 278; k.clearRect(0, 0, W, H); k.fillStyle = k.strokeStyle = '#10161a'; k.lineWidth = 5; k.font = 'bold 26px Arial,Roboto,sans-serif';
      if (this.modo === 1) {
        k.fillRect(0, H - 4, W, 4); if (!p.remadas || !p.rate) return; const a = p.ult.pico / 260 * (H - 30), q = (p.remadas * 37 % 11 - 5) / 100;   // a curva muda um pouco a cada remada
        k.beginPath(); k.moveTo(0, H - 4); for (let i = 0; i <= 100; i++) { const x = i / 100, y = Math.sin(Math.PI * x ** (.82 + q)) ** 1.15 * (1 + .05 * Math.sin(x * 9 + p.remadas)); k.lineTo(x * W * .86, H - 4 - a * y); } k.stroke();
      } else if (this.modo === 3) {
        const l = p.barras.slice(-24), m = Math.max(100, ...l) * 1.15; k.fillRect(0, H - 4, W, 4); l.forEach((w, i) => { const h = w / m * (H - 40); k.fillRect(i * 25 + 3, H - 4 - h, 18, h); }); if (l.length) k.fillText(Math.round(l.at(-1)) + ' watt', 4, 24);
      } else {
        const alvo = p.treino?.barco || 0, dif = alvo && p.t ? p.d - 500 / alvo * p.t : 0, x = Math.max(-200, Math.min(200, dif * 8)), barco = (X, Y) => { k.beginPath(); k.moveTo(X - 75, Y); k.lineTo(X + 85, Y); k.lineTo(X + 60, Y + 16); k.lineTo(X - 55, Y + 16); k.closePath(); k.fill(); k.beginPath(); k.arc(X - 5, Y - 26, 10, 0, 7); k.fill(); k.fillRect(X - 12, Y - 17, 14, 17); const o = p.puxando ? 24 : -24; k.beginPath(); k.moveTo(X, Y - 8); k.lineTo(X + o, Y + 26); k.stroke(); };
        k.fillText('YOU', 4, 68); barco(300 + x / 2, 80); k.fillText('PACE', 4, 200); barco(300 - x / 2, 212); k.fillRect(0, 138, W, 3); k.textAlign = 'right'; k.fillText(alvo ? `${Math.abs(Math.round(dif))} m ${dif >= 0 ? 'ahead' : 'behind'}` : '', W - 4, 26); k.textAlign = 'left';
      }
    }
    resultado(a) {
      const r = a.res, l = (t, m, pace, v, c = '') => `<tr class="${c}"><td>${F.t(t)}</td><td>${Math.round(m)}</td><td>${this.uni(pace, 1)[0]}</td><td>${Math.round(v)}</td></tr>`, p = a.p || 0;
      return `<h2>${F.treino(r.treino)} <small>${new Date(r.quando).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}</small></h2><table><tr><th>time</th><th>meter</th><th>${this.uni(0)[1]}</th><th>s/m</th></tr>${l(r.t, r.d, r.d ? 500 * r.t / r.d : 0, r.voga, 'tot')}${r.parc.slice(p, p + 5).map(x => l(x.dt, x.dm, x.dm ? 500 * x.dt / x.dm : 0, x.voga)).join('')}</table>`;
    }
  }
  const ICONES = ['<path d="M4 5h7v4H4zM13 5h7v4h-7zM4 11h16v3H4zM4 16h16v3H4z"/>', '<path d="M3 19C7 19 7 6 12 6s6 13 9 13" fill="none" stroke="currentColor" stroke-width="2.6"/>', '<path d="M2 14h20l-4 4H6zM11 5h3v8h-3z"/>', '<path d="M3 13h4v7H3zM10 5h4v15h-4zM17 9h4v11h-4z"/>', '<path d="M12 3 4 21h4l1.5-4h5L16 21h4zm0 6 1.6 5h-3.2z"/>'];
  window.Painel = Painel;
})();
