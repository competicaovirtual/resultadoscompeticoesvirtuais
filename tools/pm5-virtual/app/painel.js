// A tela e os botões do PM5. O visor é desenhado em 240 x 240 pontos, só com tinta ou sem tinta, como o cristal líquido do painel.
// Menus, ordem e regras dos jogos seguem o manual e o site da Concept2; o desenho do aparelho e do menu segue uma foto do PM5.
// Como no painel real, a tela não é sensível ao toque: tudo é feito nos oito botões.
(() => {
  const z = (n, c = 2) => String(n).padStart(c, '0'), lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const F = window.Formato = {
    // 1:05.3, 30:00.0 ou 1:02:03.4; c é o número de casas
    t(s, c = 1) { const f = 10 ** c, x = Math.floor(Math.max(0, s) * f + 1e-6), i = Math.floor(x / f), h = Math.floor(i / 3600), m = Math.floor(i / 60) % 60; return (h ? h + ':' + z(m) : m) + ':' + z(i % 60) + (c ? '.' + z(x % f, c) : ''); },
    curto(s) { return s < 60 ? ':' + z(Math.round(s)) : F.t(s, 0); },
    item(x) { const r = x.rest < 0 ? '/...r' : x.rest ? '/' + F.curto(x.rest) + 'r' : ''; return (x.k === 'd' ? x.n + 'm' : x.k === 't' ? F.curto(x.n) : x.n + 'cal') + r; },
    treino(w) { if (!w) return 'Just Row'; const a = F.item(w.itens[0]); return w.biatlo ? 'Biathlon' : w.rep || w.itens.length === 1 ? a : 'v' + a + '...' + w.itens.length; },
  };
  const UN = 3, d = (n, rest = 0) => ({ k: 'd', n, rest }), t = (n, rest = 0) => ({ k: 't', n, rest });
  const PADRAO = [{ itens: [d(2000)], split: 400 }, { itens: [d(5000)], split: 1000 }, { itens: [d(10000)], split: 2000 }, { itens: [t(1800)], split: 360 }, { itens: [d(500, 60)], rep: true }];
  const LISTA = [{ itens: [t(30, 30)], rep: true }, { itens: [1, 2, 3, 4, 3, 2, 1].map(m => t(60 * m, 60)) }, { itens: [2000, 1500, 1000, 500].map(m => d(m, 180)) }, { itens: Array.from({ length: 9 }, () => t(100, 20)) }, { itens: [d(42195)], split: 2000 }];
  // tradução minha: os textos em português do painel real podem ser outros
  const PT = { 'Main Menu': 'Menu principal', 'Just Row': 'Só remar', 'Select Workout': 'Escolher treino', Connect: 'Conectar', Memory: 'Memória', 'More Options': 'Mais opções', 'Standard List': 'Lista padrão', 'Custom List': 'Lista pessoal', 'New Workout': 'Novo treino', Favorites: 'Favoritos', 'Re-Row': 'Repetir', 'Single Distance': 'Distância', 'Single Time': 'Tempo', 'Single Calorie': 'Calorias', Intervals: 'Intervalos', Special: 'Especial', Time: 'Tempo', Distance: 'Distância', Calorie: 'Calorias', Variable: 'Variável', 'No More Intervals': 'Terminar', 'Intervals: Time': 'Intervalos: tempo', 'Intervals: Distance': 'Intervalos: distância', 'Intervals: Calorie': 'Intervalos: calorias', 'Set Time:': 'Tempo:', 'Set Distance:': 'Distância:', 'Set Calories:': 'Calorias:', 'Set Rest time:': 'Descanso:', 'Set Split length:': 'Parcial:', 'Optional PaceBoat:': 'Barco de ritmo:', 'Set Pace:': 'Ritmo:', 'Set Stroke rate:': 'Voga:', 'Set Penalty:': 'Penalidade:', 'Number of Intervals:': 'Intervalos:', Undefined: 'Indefinido', 'List by Date': 'Por data', 'List by Type': 'Por tipo', 'Display Drag Factor': 'Fator de arrasto', 'Drag Factor': 'Fator de arrasto', Games: 'Jogos', Utilities: 'Utilitários', 'More Utilities': 'Mais utilitários', 'Date and Time': 'Data e hora', Language: 'Idioma', Battery: 'Bateria', 'LCD Contrast': 'Contraste', 'Product ID': 'Identificação', 'More information': 'Mais informações', Lighter: 'Mais claro', Darker: 'Mais escuro', More: 'Mais', 'Fish Game': 'Jogo do peixe', Darts: 'Dardos', 'Target Training': 'Treino de alvo', Racing: 'Corrida', 'Create Race': 'Criar corrida', 'Join Race': 'Entrar na corrida', 'Start Race': 'Largar', 'Select Race Length': 'Distância da corrida', 'Just Play': 'Jogar', Advanced: 'Avançado', 'Play again': 'Jogar de novo', 'Connect Heart Rate': 'Cinta cardíaca', 'Connect to App': 'Conectar ao app', 'Ready to connect': 'Pronto para conectar', Connected: 'Conectado', 'Bluetooth off': 'Bluetooth desligado', 'No belt found': 'Nenhuma cinta', 'No results in memory': 'Memória vazia', 'Row to display it': 'Reme para ver', Continue: 'Continuar', 'USB Logbook': 'Diário USB', 'Logbook Utilities': 'Utilitários do diário', 'Edit Custom List': 'Editar lista pessoal', 'Copy All': 'Copiar tudo', 'Save as Favorite?': 'Guardar nos favoritos?', Yes: 'Sim', No: 'Não', 'Select slot': 'Escolha a posição', Welcome: 'Bem-vindo', rest: 'descanso', 'split meters': 'metros da parcial', 'split time': 'tempo da parcial', 'projected finish': 'previsão final', time: 'tempo', meter: 'metros', Misses: 'Erros', 'Range time': 'Tempo de tiro', 'Sit Ready': 'Preparar', Attention: 'Atenção', ROW: 'REMAR', Done: 'Pronto', 'Not enough Ergs': 'Faltam ergômetros' };

  class Painel {
    constructor(el, pm, { dados = {}, guarda = () => { }, bluetooth = () => '', energia = () => { } } = {}) {
      Object.assign(this, { el, pm, guarda, bluetooth, energia, modo: 0, un: 0, pilha: [], contraste: 5, pt: false, lista: LISTA, memoria: [], favoritos: null, memUsb: [], usb: false, ligado: true, mexeu: 0 });
      for (const k of ['contraste', 'pt', 'lista', 'memoria', 'favoritos', 'memUsb']) if (dados[k] !== undefined && dados[k] !== null) this[k] = dados[k];
      el.innerHTML = `<div class="corpo"><span class="marca">virtual</span><span class="pm5">PM<b>5</b></span><canvas class="lcd" width="240" height="240" role="img"></canvas>${[0, 1, 2, 3, 4].map(i => `<button class="bp" data-b="${i}" style="top:${[26.1, 37.2, 48.4, 59.5, 70.7][i]}%" aria-label="Botão ${i + 1}"></button>`).join('')}<button class="bp b" data-b="un" style="left:23.3%">Units</button><button class="bp b" data-b="tela" style="left:47.6%">Display</button><button class="bp b" data-b="menu" style="left:77.1%">Menu</button></div>`;
      this.cv = el.querySelector('canvas'); this.k = this.cv.getContext('2d', { willReadFrequently: true });
      el.addEventListener('click', e => { const b = e.target.closest('.bp')?.dataset.b; if (b) this.aperta(b); });
      this.menuPrincipal(); document.fonts?.load && Promise.all(['m', 'r', 'n'].map(f => document.fonts.load(`20px pm-${f}`))).then(() => { this.visto = ''; this.pinta(); });
    }
    get atual() { return this.pilha.at(-1); }
    salva() { const { contraste, pt, lista, memoria, favoritos, memUsb } = this; this.guarda({ contraste, pt, lista, memoria, favoritos, memUsb }); }
    abre(x) { this.pilha.push(x); this.pinta(); }
    menu(titulo, itens) { this.abre({ menu: titulo, itens }); }
    diz(titulo, grande, pequeno = '', b) { const f = x => typeof x === 'function' ? x() : x; this.abre({ texto: () => [titulo, f(grande), f(pequeno)], b }); }
    volta(n = 1) { while (n-- && this.pilha.length > 1) this.pilha.pop(); this.pinta(); }

    /* ---- menus ---- */
    menuPrincipal() {
      const pm = this.pm, usb = this.usb;
      this.pilha = [{ menu: 'Main Menu', itens: [
        ['Just Row', () => { pm.livre(); pm.gerais(); this.treino(); }],
        ['Select Workout', () => this.menu('Select Workout', [
          ['Standard List', () => this.treinos('Standard List', PADRAO)], ['Custom List', () => this.treinos('Custom List', this.lista)], ['New Workout', () => this.novo()], ...usb ? [['Favorites', () => this.treinos('Favorites', this.favoritos || this.lista)]] : [],
          ['Re-Row', () => this.mem('Re-Row', r => this.monta(r.treino ? { ...structuredClone(r.treino), barco: 500 * r.t / r.d } : { itens: [d(Math.max(100, Math.round(r.d)))], split: 0, barco: 500 * r.t / r.d }))]])],
        ['Connect', () => this.menu('Connect', [['Connect to App', () => this.diz('Connect', pm.nome, this.bluetooth)], ['Connect Heart Rate', () => this.diz('Connect Heart Rate', () => pm.fc ? `${Math.round(pm.fc)} bpm` : '---', () => pm.fc ? 'Connected' : 'No belt found')]])],
        usb ? ['USB Logbook', () => this.menu('USB Logbook', [...this.listas(), ['Logbook Utilities', () => this.menu('Logbook Utilities', [['Edit Custom List', () => this.menu('Edit Custom List', [
          ['Copy All', () => { this.lista = structuredClone(this.favoritos || this.lista); this.salva(); this.feito(3); }], ...(this.favoritos || this.lista).slice(0, 4).map(w => [F.treino(w), () => this.posicao(this.lista, i => { this.lista = this.lista.with(i, structuredClone(w)); this.salva(); this.feito(4); })])])]])]])]
          : ['Memory', () => this.menu('Memory', this.listas())],
        ['More Options', () => this.menu('More Options', [
          ['Display Drag Factor', () => this.diz('Drag Factor', () => pm.remando || pm.v ? '120' : '---', () => pm.remando || pm.v ? '' : 'Row to display it')],
          ['Games', () => this.jogos()],
          ['Utilities', () => this.menu('Utilities', [
            ['Date and Time', () => this.diz('Date and Time', () => new Date().toLocaleDateString(this.pt ? 'pt-BR' : 'en-US', { month: 'short', day: '2-digit', year: 'numeric' }).replace(/ de |\. de /g, ' ').replace('.', ''), () => new Date().toLocaleTimeString(this.pt ? 'pt-BR' : 'en-US', { hour: 'numeric', minute: '2-digit' }))],
            ['Language', () => this.menu('Language', [['English', () => this.idioma(false)], ['Português', () => this.idioma(true)]])],
            ['Battery', () => this.diz('Battery', '100%')],
            ['More Utilities', () => this.menu('More Utilities', [
              ['LCD Contrast', () => this.diz('LCD Contrast', () => this.contraste, '', { 0: ['Lighter', () => this.brilho(-1)], 1: ['Darker', () => this.brilho(1)] })],
              ['Product ID', () => this.diz('Product ID', pm.nome, 'Firmware: virtual 1.2', { 4: ['More information', () => this.diz('Product ID', `${Math.round([...this.memoria, ...this.memUsb].reduce((a, r) => a + r.d, 0))} m`, 'Lifetime meters')] })]])]])]])]] }];
      this.pinta();
    }
    idioma(pt) { this.pt = pt; this.salva(); this.menuPrincipal(); }
    brilho(x) { this.contraste = lim(this.contraste + x, 1, 9); this.salva(); this.pinta(); }
    feito(n) { this.volta(n); this.diz('Custom List', 'Done'); }
    listas() { return [['List by Date', () => this.mem('List by Date', r => this.abre({ res: r }))], ['List by Type', () => this.mem('List by Type', r => this.abre({ res: r }), true)]]; }
    treinos(nome, l) { this.menu(nome, l.map(w => [F.treino(w), () => this.monta(structuredClone(w))])); }
    posicao(l, f) { this.menu('Select slot', l.map((w, i) => [F.treino(w), () => f(i)])); }
    novo() {
      this.menu('New Workout', [['Single Distance', () => this.ajuste('d')], ['Single Time', () => this.ajuste('t')], ['Single Calorie', () => this.ajuste('c')],
        ['Intervals', () => this.menu('Intervals', [['Time', () => this.ajuste('t', 1)], ['Distance', () => this.ajuste('d', 1)], ['Calorie', () => this.ajuste('c', 1)], ['Variable', () => this.variavel([])]])],
        ['Special', () => this.menu('Special', [['Biathlon', () => this.biatlo()], ['Ergathlon', () => this.menu('Ergathlon', [['Super Sprint', '500/1000/500'], ['Sprint', '2000/4000/2000'], ['Middle Distance', '5000/10000/5000'], ['Endurance', '10000/20000/10000']].map(([n, m]) => [n, () => this.diz(n, 'Not enough Ergs', m + ' m')]))]])]]);
    }
    variavel(l) { const f = k => this.ajuste(k, 2, x => { l.push(x); this.volta(2); this.variavel(l); }); this.menu(`Interval ${l.length + 1}`, [...l.length < 50 ? [['Time', () => f('t')], ['Distance', () => f('d')], ['Calorie', () => f('c')]] : [], ...l.length ? [['No More Intervals', () => this.favorita({ itens: l })]] : []]); }
    biatlo() {
      this.abre({ ajuste: 'Biathlon', c: 0, i: 0, campos: [this.campo('Set Distance:', 'd', 1000), this.campo('Number of Intervals:', 'n', 5), this.campo('Set Penalty:', 'pen', 1)], ok: ([n, q, pen]) => {
        q = lim(q, 2, 15); this.monta({ itens: Array.from({ length: q }, (_, i) => d(n, i < q - 1 ? -1 : 0)), biatlo: { pen } }); } });
    }
    mem(nome, f, tipo) {
      const l = [...this.usb ? this.memUsb : this.memoria].sort((a, b) => tipo && F.treino(a.treino).localeCompare(F.treino(b.treino), 'en', { numeric: true }) || b.quando - a.quando);
      if (!l.length) return this.diz(nome, '', 'No results in memory');
      this.menu(nome, l.map(r => [`${this.dia(r.quando)} ${F.treino(r.treino)}`, () => f(r)]));
    }
    dia(q) { return new Date(q).toLocaleDateString(this.pt ? 'pt-BR' : 'en-US', this.pt ? { day: '2-digit', month: '2-digit' } : { month: 'short', day: '2-digit' }); }
    monta(w) { const e = this.pm.monta(w); if (e) this.diz('Select Workout', 'Invalid', e); }
    favorita(w) {
      if (!this.usb || w.itens.some(x => x.rest < 0)) return this.monta(w);
      this.menu('Save as Favorite?', [['Yes', () => this.posicao(this.favoritos || this.lista, i => { this.favoritos = (this.favoritos || structuredClone(this.lista)).with(i, structuredClone(w)); this.salva(); this.monta(w); })], ['No', () => this.monta(w)]]);
    }
    treino() { this.pilha = [this.pilha[0], { treino: true }]; this.pinta(); }

    /* ---- avisos da simulação e do mundo de fora ---- */
    programado(w) { this.acorda(); if (w.corrida) return; this.treino(); }
    encerrado() { this.acorda(); this.menuPrincipal(); }
    terminou(r) { const { D, ...x } = r; if (r.t > 60 || r.d >= 100) { const m = this.usb ? this.memUsb : this.memoria; m.unshift(x); m.length = Math.min(m.length, 100); this.salva(); } this.ultimo = r; }
    poeUsb(on) { this.usb = on; if (this.pm.ativo) return; this.menuPrincipal(); if (on) { this.diz('USB', 'Welcome', 'PM5 virtual'); const a = this.atual; setTimeout(() => { if (this.atual === a) this.volta(); }, 2500); } }
    acorda() { this.mexeu = 0; if (!this.ligado) { this.ligado = true; this.energia(true); this.menuPrincipal(); return true; } return false; }
    /* chamado junto com a simulação */
    passa(dt, conectado) {
      const pm = this.pm, a = this.atual; if (pm.remando || pm.v || pm.falta !== null || conectado || a.jogo && !a.jogo.fim) { this.mexeu = 0; if (!this.ligado && pm.remando) this.acorda(); } else this.mexeu += dt;
      if (this.ligado && this.mexeu > 240) { this.pm.livre(); this.ligado = false; this.energia(false); }
      if (a.jogo && !a.jogo.fim) a.jogo.passo(dt);
    }

    /* ---- ajuste do treino: um cursor anda por todos os dígitos ---- */
    campo(rot, tipo, v) { return { rot, tipo, ind: false, dig: this.digitos(tipo, v) }; }
    ajuste(k, int = 0, volta) {
      const ini = { d: int ? 500 : 2000, t: int ? 60 : 1800, c: int ? 20 : 100 }[k], n = { d: 'Distance', t: 'Time', c: 'Calorie' }[k];
      const campos = [this.campo({ d: 'Set Distance:', t: 'Set Time:', c: 'Set Calories:' }[k], k, ini), int ? this.campo('Set Rest time:', 'r', 60) : this.campo('Set Split length:', k, this.parcialAuto(k, ini)), this.campo('Optional PaceBoat:', 'p', 0)];
      this.abre({ ajuste: (int ? 'Intervals: ' : 'Single ') + n, k, int, campos, c: 0, i: 0, ok: ([n, s, b]) => int === 2 ? volta({ k, n, rest: s, barco: b }) : this.favorita(int ? { itens: [{ k, n, rest: s }], rep: true, barco: b } : { itens: [{ k, n, rest: 0 }], split: s, barco: b }) });
    }
    parcialAuto(k, n) { const m = { d: 100, t: 20, c: 5 }[k]; return n < 2 * m ? n : Math.max(m, Math.ceil(n / 50), Math.floor(n / 5)); }
    digitos(tipo, v) { const s = Math.round(v); return [...(tipo === 'd' ? z(s, 5) : tipo === 'c' ? z(s, 4) : tipo === 'n' ? z(s) : tipo === 'pen' ? String(s) : tipo === 'r' ? Math.floor(s / 60) + z(s % 60) : tipo === 'p' ? Math.floor(v / 60) + z(Math.floor(v) % 60) + Math.round(v * 10) % 10 : Math.floor(s / 3600) + z(Math.floor(s / 60) % 60) + z(s % 60))].map(Number); }
    valor({ tipo, dig: g, ind }) { return ind ? -1 : tipo === 'pen' ? g[0] * 50 : 'dcn'.includes(tipo) ? +g.join('') : tipo === 'r' ? g[0] * 60 + g[1] * 10 + g[2] : tipo === 'p' ? g[0] * 60 + g[1] * 10 + g[2] + g[3] / 10 : g[0] * 3600 + (g[1] * 10 + g[2]) * 60 + g[3] * 10 + g[4]; }
    gira(x) {
      const a = this.atual, c = a.campos[a.c], m = { t: [9, 5, 9, 5, 9], r: [9, 5, 9], p: [9, 5, 9, 9], pen: [5] }[c.tipo]?.[a.i] ?? 9;
      // descanso indefinido: depois do 9, antes do 0
      if (c.tipo === 'r' && a.i === 0 && (c.ind || c.dig[0] + x > 9 || c.dig[0] + x < 0)) { c.ind = !c.ind; if (!c.ind) c.dig = x > 0 ? [0, 0, 0] : [9, 0, 0]; } else c.dig[a.i] = (c.dig[a.i] + x + m + 1) % (m + 1);
      if (a.c === 1) a.mexeu = true; if (a.k && a.c === 0 && !a.int && !a.mexeu) a.campos[1].dig = this.digitos(a.k, this.parcialAuto(a.k, this.valor(c))); this.pinta();
    }
    move(x) { const a = this.atual, n = c => a.campos[c].ind ? 1 : a.campos[c].dig.length; a.i += x; if (a.i < 0) { a.c = (a.c + a.campos.length - 1) % a.campos.length; a.i = n(a.c) - 1; } else if (a.i >= n(a.c)) { a.c = (a.c + 1) % a.campos.length; a.i = 0; } this.pinta(); }

    /* ---- botões ---- */
    aperta(b) {
      if (this.acorda()) return; const a = this.atual, pm = this.pm, tiro = a.treino && pm.estado === 3 && pm.item.rest < 0;
      if (b === 'un') { this.un = (this.un + 1) % UN; return this.pinta(); }
      if (b === 'tela') { if (a.treino) this.modo = (this.modo + 1) % 5; return this.pinta(); }
      if (b === 'menu') {
        if (a.jogo) { pm.rema(false); pm.livre(); pm.gerais(); this.menuPrincipal(); return this.jogos(); }
        if (!a.treino) return a.res?.fim ? this.sai() : this.volta();
        const r = pm.ativo ? pm.para() : pm.estado >= 10 ? this.ultimo : null;   // no meio do treino, a primeira vez encerra e mostra o resultado
        if (r) { this.pilha = [this.pilha[0], { res: { ...r, fim: true } }]; return this.pinta(); } return this.sai();
      }
      b = +b;
      if (tiro) { const pen = pm.treino.biatlo?.pen; if (pen && b === 1) this.erros = lim((this.erros || 0) + 1, 0, 5); if (pen && b === 2) this.erros = lim((this.erros || 0) - 1, 0, 5); if (b === 4) { pen ? pm.penalidade(pen * (this.erros || 0)) : pm.continua(); this.erros = 0; } this.pinta(); }
      else if (a.b) a.b[b]?.[1]();
      else if (a.treino) { this.modo = b; this.pinta(); }
      else if (a.ajuste) [() => this.move(1), () => this.gira(1), () => this.gira(-1), () => this.move(-1), () => a.ok(a.campos.map(c => this.valor(c)))][b]();
      else if (a.menu) this.opcoes(a)[b]?.[1]();
      else if (a.jogo) { if (a.jogo.fim && b === 4) a.jogo.outra(); }
      else if (a.res) { const n = a.res.parc.length; if (b === 3) a.p = Math.max(0, (a.p || 0) - 6); if (b === 4 && (a.p || 0) + 6 < n) a.p = (a.p || 0) + 6; this.pinta(); }
    }
    sai() { this.pm.livre(); this.pm.gerais(); this.menuPrincipal(); }
    opcoes(a) { if (a.itens.length <= 5) return a.itens; const p = a.p || 0, l = a.itens.slice(p, p + 4); while (l.length < 4) l.push(['', () => { }]); return [...l, ['More', () => { a.p = p + 4 < a.itens.length ? p + 4 : 0; this.pinta(); }]]; }

    /* ---- jogos ---- */
    jogos() {
      this.menu('Games', [['Fish Game', () => this.joga(Peixe)], ['Darts', () => this.joga(Dardos)],
        ['Target Training', () => this.menu('Target Training', [['Just Play', () => this.joga(Alvo)], ['Advanced', () => this.abre({ ajuste: 'Target Training', c: 0, i: 0, campos: [this.campo('Set Time:', 't', 300), this.campo('Set Pace:', 'p', 120), this.campo('Set Stroke rate:', 'n', 24)], ok: ([t, pace, voga]) => this.joga(Alvo, { t, pace, voga }) })]])],
        ['Racing', () => this.menu('Racing', [['Create Race', () => this.menu('Select Race Length', [500, 1000, 2000, 5000].map(m => [m + 'm', () => this.diz('Create Race', m + 'm', '4 Ergs', { 4: ['Start Race', () => this.joga(Corrida, { D: m })] })]))], ['Join Race', () => this.diz('Join Race', 'Not enough Ergs')]])]]);
    }
    joga(C, op = {}) { const pm = this.pm; pm.rema(false); pm.livre(); pm.gerais(); const j = new C(pm, op); j.outra = () => { this.volta(); this.joga(C, op); }; this.abre({ jogo: j }); }

    /* ---- desenho: cada tela vira uma lista de traços; o visor só é refeito quando a lista muda ---- */
    tr(s) { return this.pt && PT[s] || String(s); }
    T(s, x, y, tam = 17, { f = 'm', al = 'left', inv = false } = {}) { this.ops.push(['t', this.tr(s), x, y, tam, f, al, inv]); }
    R(x, y, w, h, inv) { this.ops.push(['r', x, y, w, h, inv]); }
    P(pts, cheio = true, g = 2) { this.ops.push(['p', pts.map(v => Math.round(v * 2) / 2), cheio, g]); }
    O(x, y, r, cheio = true, g = 1.5, inv) { this.ops.push(['o', Math.round(x), Math.round(y), r, cheio, g, inv]); }
    moldura(titulo) { this.T(titulo, 11, 19, 13, { f: 'r' }); this.P([8, 23, 211, 23, 214, 27, 214, 231, 211, 235, 8, 235, 5, 231, 5, 27, 8, 23], false, 1); }
    /* número com a unidade pequena ao lado; devolve onde terminou */
    N(v, u, x, y, tam, dir) { v = String(v); u = this.tr(u); const lu = u ? this.larg(u, 11, 'm') + 3 : 0; if (dir) { if (u) this.T(u, x, y, 11, { al: 'right' }); this.T(v, x - lu, y, tam, { f: 'n', al: 'right' }); } else { this.T(v, x, y, tam, { f: 'n' }); if (u) this.T(u, x + this.larg(v, tam, 'n') + 3, y, 11); } }
    larg(s, tam, f) { this.k.font = `${tam}px pm-${f}`; return Math.round(this.k.measureText(s).width); }
    simbolo(i, s) {
      const x = 227, y = LINHA[i]; if (s === '.') return this.O(x, y, 3.4); if (s === '>') return this.P([x - 5, y - 6, x + 6, y, x - 5, y + 6]); if (s === '<') return this.P([x + 5, y - 6, x - 6, y, x + 5, y + 6]);
      if (s === '^') return this.P([x - 6, y + 5, x, y - 6, x + 6, y + 5]); if (s === 'v') return this.P([x - 6, y - 5, x, y + 6, x + 6, y - 5]);
      if (s === '+') { this.R(x - 6, y - 1, 13, 3); return this.R(x - 1, y - 6, 3, 13); } if (s === '-') return this.R(x - 6, y - 1, 13, 3);
      if (s === 'ok') { this.P([x - 6, y - 6, x + 5, y - 6, x + 5, y + 6, x - 6, y + 6, x - 6, y - 7], false, 1); return this.P([x - 4, y - 1, x - 1, y + 3, x + 7, y - 8], false, 2.5); }
      const on = this.modo === +s; if (on) this.R(x - 9, y - 9, 19, 19);
      const q = (...l) => l.forEach(r => this.R(x + r[0], y + r[1], r[2], r[3], on));
      if (s === 0) q([-6, -6, 5, 4], [1, -6, 6, 4], [-6, 0, 13, 2], [-6, 4, 13, 2]); if (s === 1) q([-7, 5, 2, 2], [-5, 2, 2, 3], [-4, -2, 2, 4], [-2, -5, 4, 2], [2, -3, 2, 3], [4, 0, 2, 3], [5, 3, 2, 4]);
      if (s === 2) q([-7, 2, 15, 2], [-5, 4, 11, 2], [0, -6, 2, 8]); if (s === 3) q([-6, 0, 3, 7], [-1, -6, 3, 13], [4, -3, 3, 10]); if (s === 4) this.T('A', x, y + 6, 17, { al: 'center', inv: on });
    }
    pinta() {
      const pm = this.pm; if (this.ligado && pm.ativo && !this.atual.treino && !this.atual.texto && !this.atual.jogo) this.pilha = [this.pilha[0], { treino: true }];   // puxou o cabo: vai sozinho para a tela de remo
      this.ops = []; if (this.ligado) this.tela(this.atual);
      const j = JSON.stringify(this.ops) + this.contraste; if (j === this.visto) return; this.visto = j;
      const fala = this.ops.filter(o => o[0] === 't').map(o => o[1]).join('|'); if (this.cv.getAttribute('aria-label') !== fala) this.cv.setAttribute('aria-label', fala);
      const k = this.k, tinta = '#000'; k.clearRect(0, 0, 240, 240);
      for (const o of this.ops) {
        const inv = o.at(-1) === true && o[0] !== 'p'; k.globalCompositeOperation = inv ? 'destination-out' : 'source-over'; k.fillStyle = k.strokeStyle = tinta; k.lineJoin = 'round';
        if (o[0] === 't') { k.font = `${o[4]}px pm-${o[5]}`; k.textAlign = o[6]; k.fillText(o[1], o[2], o[3]); } else if (o[0] === 'r') k.fillRect(o[1], o[2], o[3], o[4]);
        else if (o[0] === 'p') { k.beginPath(); for (let i = 0; i < o[1].length; i += 2) k.lineTo(o[1][i] + .5, o[1][i + 1] + .5); if (o[2]) k.fill(); else { k.lineWidth = o[3]; k.stroke(); } }
        else { k.beginPath(); k.arc(o[1] + .5, o[2] + .5, o[3], 0, 7); if (o[4]) k.fill(); else { k.lineWidth = o[5]; k.stroke(); } }
      }
      k.globalCompositeOperation = 'source-over'; const im = k.getImageData(0, 0, 240, 240), p = im.data, f = 95 + 16 * this.contraste;
      for (let i = 0; i < p.length; i += 4) { const on = p[i + 3] > 105; p[i] = 17; p[i + 1] = 28; p[i + 2] = 37; p[i + 3] = on ? Math.min(255, f + 60) : 0; } k.putImageData(im, 0, 0);
    }
    tela(a) {
      const e5 = l => l.forEach((s, i) => s !== '' && s !== undefined && this.simbolo(i, s));
      if (a.menu) { this.moldura(a.menu); this.opcoes(a).forEach(([r], i) => { if (r) { this.T(r, 202, LINHA[i] + 5, this.larg(this.tr(r), 17, 'm') > 190 ? 13 : 17, { al: 'right' }); this.simbolo(i, '.'); } }); }
      else if (a.texto) {
        const [q, g, p] = a.texto(); this.moldura(q); const tam = [30, 26, 22, 18, 15].find(x => this.larg(this.tr(g), x, 'n') < 198) || 13; this.T(g, 109, a.b?.[0] ? 168 : 120, tam, { f: 'n', al: 'center' }); this.T(p, 109, a.b?.[0] ? 200 : 150, this.larg(this.tr(p), 14, 'm') > 200 ? 10 : 14, { al: 'center' });
        if (a.b) for (const i in a.b) { this.T(a.b[i][0], 202, LINHA[i] + 5, 17, { al: 'right' }); this.simbolo(i, '.'); }
      } else if (a.ajuste) this.telaAjuste(a, e5); else if (a.res) this.resultado(a, e5); else if (a.jogo) { a.jogo.desenha(this); } else { this.dados(); }
    }
    telaAjuste(a, e5) {
      const SEP = { t: ['', ':', '', ':', ''], r: ['', ':', ''], p: ['', ':', '', '.'] }, pisca = Date.now() % 800 < 250; this.moldura(a.ajuste); e5(['>', '+', '-', '<', 'ok']);
      const nums = (c, q, x, y, tam) => {
        if (c.ind) { if (!(q === a.c && pisca)) this.T('Undefined', x, y - 4, tam * .62, { f: 'n', al: 'center' }); return; }
        const pe = []; c.dig.forEach((v, i) => { if (SEP[c.tipo]?.[i]) pe.push([SEP[c.tipo][i]]); pe.push([c.tipo === 'pen' ? v * 50 + 'm' : String(v), q === a.c && i === a.i]); });
        let X = x - pe.reduce((s, [v]) => s + this.larg(v, tam, 'n'), 0) / 2; for (const [v, sel] of pe) { const l = this.larg(v, tam, 'n'); if (!(sel && pisca)) this.T(v, Math.round(X), y, tam, { f: 'n' }); if (sel) this.R(Math.round(X) + 1, y + 3, l - 2, 2); X += l; }
      };
      // os dois primeiros valores ficam na caixa em relevo; o terceiro, embaixo, menor
      this.P([10, 30, 205, 30, 205, 168, 10, 168, 10, 29], false, 1); this.R(13, 169, 195, 3); this.R(206, 33, 3, 139);
      this.T(a.campos[0].rot, 20, 48, 15); nums(a.campos[0], 0, 108, 88, 38); this.P([16, 100, 199, 100, 199, 119, 16, 119, 16, 99], false, 1); this.T(a.campos[1].rot, 22, 115, 14); nums(a.campos[1], 1, 108, 156, 36);
      const c = a.campos[2]; this.T(c.rot, 12, 190, 12, { f: 'r' }); nums(c, 2, 118, 222, 24); if (c.tipo === 'p') this.T('/500m', 172, 222, 11, { f: 'r' });
    }
    /* intensidade na unidade escolhida */
    uni(pace, casas = 0) { const v = pace > 0 ? 500 / pace : 0, w = 2.8 * v ** 3; return this.un === 0 ? [v ? F.t(pace, casas) : '0:00', '/500m'] : this.un === 1 ? [Math.round(w), 'watt'] : [v ? Math.round(w * 3.44 + 300) : 0, 'cal/hr']; }
    valores() {
      const p = this.pm, x = p.item, desc = p.estado === 3, falta = x ? Math.max(0, x.n - p.feito) : 0;
      const med = p.d > 1 ? 500 * p.t / p.d : 0, sd = p.d - p.dUlt, st = p.t - p.tUlt, meia = Math.max(1800, Math.ceil(p.t / 1800) * 1800);
      const v = { t: F.t(desc ? p.descanso : x?.k === 't' ? Math.ceil(falta * 10) / 10 : p.t), d: [this.un === 2 ? (x?.k === 'c' ? Math.ceil(falta) : Math.floor(p.kcal)) : x?.k === 'd' ? Math.ceil(falta - 1e-6) : Math.floor(p.d), this.un === 2 ? 'cal' : 'm'], voga: p.rate, pace: this.uni(p.pace), med: this.uni(med, 1), desc };
      if (x?.k === 'c' && this.un !== 2) v.d = [Math.ceil(falta), 'cal'];
      v.parc = x?.k === 't' || !x ? [Math.floor(sd), 'split meters'] : [F.t(st), 'split time'];
      v.proj = !med ? ['0', 'projected finish'] : x?.k === 'd' ? [F.t(x.n * p.t / p.d), 'projected finish'] : x?.k === 'c' ? [F.t(p.kcal ? x.n * p.t / p.kcal : 0), 'projected finish'] : [Math.round((x ? x.n : meia) * p.d / p.t) + 'm', F.t(x ? x.n : meia, 0)];
      v.sub = desc ? 'rest' : x && !p.simples ? String(p.i + 1) : ''; return v;
    }
    coracao(x, y) { const b = this.pm.fc; if (!b) return; this.T(Math.round(b), x, y, 20, { f: 'n', al: 'right' }); const l = x - this.larg(String(Math.round(b)), 20, 'n') - 11; this.O(l - 3, y - 10, 3.4); this.O(l + 3, y - 10, 3.4); this.P([l - 7, y - 9, l + 7, y - 9, l, y - 1]); }
    dados() {
      const v = this.valores(), m = this.modo, p = this.pm;
      if (v.desc && p.item.rest < 0) {   // descanso sem hora para acabar e tiro do biatlo
        const pen = p.treino.biatlo?.pen; this.moldura(p.treino.biatlo ? 'Biathlon' : 'rest'); this.T(p.treino.biatlo ? 'Range time' : 'rest', 20, 50, 15); this.T(F.t(p.descanso, 0), 108, 92, 38, { f: 'n', al: 'center' });
        if (pen) { this.T('Misses', 20, 130, 15); this.T(`${this.erros || 0}  (${pen * (this.erros || 0)}m)`, 108, 168, 30, { f: 'n', al: 'center' }); this.simbolo(1, '+'); this.simbolo(2, '-'); } this.T('Continue', 202, LINHA[4] + 5, 17, { al: 'right' }); this.simbolo(4, '.'); return;
      }
      [0, 1, 2, 3, 4].forEach(i => this.simbolo(i, i));
      if (m === 4) { this.N(v.t, v.sub, 6, 50, 46); this.N(v.pace[0], v.pace[1], 6, 108, 52); this.N(v.d[0], v.d[1], 6, 166, 52); this.N(v.voga, 's/m', 6, 224, 52); return this.coracao(210, 224); }
      const g = m === 0; this.N(v.t, v.sub, 6, 35, this.larg(v.t, 33, 'n') > 125 ? 26 : 33); this.N(v.voga, 's/m', 212, 35, 33, true); this.R(5, 42, 208, 1);
      if (g) { this.N(v.pace[0], v.pace[1], 6, 86, 48); this.N(v.d[0], v.d[1], 6, 136, 48); this.coracao(212, 134); this.R(5, 144, 208, 1); [[v.med[0], 'ave ' + v.med[1]], v.parc, v.proj].forEach((x, i) => { this.T(x[0], 6, 167 + i * 30, 23, { f: 'n' }); this.T(x[1], 100, 166 + i * 30, 11); }); return; }
      this.N(v.pace[0], v.pace[1], 6, 77, 33); this.N(v.d[0], v.d[1], 212, 77, 33, true); this.R(5, 84, 208, 1);
      if (m === 1) { this.coracao(212, 106); this.R(6, 232, 206, 1); if (p.remadas && p.rate) { const q = (p.remadas * 37 % 11 - 5) / 100, a = Math.min(120, p.ult.pico / 220 * 120), l = []; for (let i = 0; i <= 60; i++) { const x = i / 60; l.push(6 + x * 180, 231 - a * Math.sin(Math.PI * x ** (.82 + q)) ** 1.15 * (1 + .04 * Math.sin(x * 9 + p.remadas))); } this.P(l, false, 2); } }   // a curva muda um pouco a cada remada
      else if (m === 3) { this.coracao(212, 106); this.R(6, 232, 206, 1); const l = p.barras.slice(-20), mx = Math.max(100, ...l) * 1.1; l.forEach((w, i) => { const h = Math.round(w / mx * 112); this.R(8 + i * 10, 231 - h, 8, h); }); if (l.length) this.N(Math.round(l.at(-1)), 'watt', 8, 106, 18); }
      else {
        const alvo = p.item?.barco || p.treino?.barco || 0, dif = alvo && p.t ? p.d - 500 / alvo * p.t : 0, x = Math.round(lim(dif * 2, -60, 60)); this.coracao(212, 226);
        this.barco(108 + x / 2, 140, p.puxando); this.R(5, 160, 208, 1); this.barco(108 - x / 2, 196, p.puxando); if (alvo && p.t) this.T(`${dif >= 0 ? '+' : '-'}${Math.abs(Math.round(dif))}m`, 212, 106, 18, { f: 'n', al: 'right' });
      }
    }
    barco(x, y, puxa) { x = Math.round(x); this.P([x - 34, y, x + 38, y, x + 26, y + 7, x - 24, y + 7]); this.O(x - (puxa ? 6 : 0), y - 14, 4); this.R(x - 3, y - 10, 5, 10); this.P([x, y - 4, x + (puxa ? 13 : -13), y + 13], false, 2); }
    resultado(a, e5) {
      const r = a.res, p = a.p || 0, l = (y, t, m, pace, v) => { this.T(F.t(t), 72, y, 16, { f: 'n', al: 'right' }); this.T(Math.round(m), 122, y, 16, { f: 'n', al: 'right' }); this.T(this.uni(pace, 1)[0], 178, y, 16, { f: 'n', al: 'right' }); this.T(Math.round(v), 210, y, 16, { f: 'n', al: 'right' }); };
      this.moldura(`${this.tr(F.treino(r.treino))}  ${this.dia(r.quando)}`); this.T('time', 72, 38, 10, { al: 'right' }); this.T('meter', 122, 38, 10, { al: 'right' }); this.T(this.uni(0)[1], 178, 38, 10, { al: 'right' }); this.T('s/m', 210, 38, 10, { al: 'right' });
      l(58, r.t, r.d, r.d ? 500 * r.t / r.d : 0, r.voga); this.R(8, 64, 203, 2); r.parc.slice(p, p + 6).forEach((x, i) => l(86 + i * 25, x.dt, x.dm, x.dm ? 500 * x.dt / x.dm : 0, x.voga)); if (r.parc.length > 6) e5(['', '', '', '^', 'v']);
    }
  }
  const LINHA = [46, 88, 130, 172, 214];

  /* ---- jogos: regras e pontos do site da Concept2 ---- */
  class Jogo {
    constructor(pm) { this.pm = pm; this.n = pm.remadas; this.pontos = 0; this.ini = []; }
    get nova() { if (this.pm.remadas > this.n) { this.n = this.pm.remadas; return true; } return false; }
    placar(P, titulo, v) { P.moldura(titulo); P.T(v, 109, 120, 40, { f: 'n', al: 'center' }); P.T('Play again', 202, 219, 17, { al: 'right' }); P.simbolo(4, '.'); }
    alvo(P, x, y, r, n) { for (let i = 1; i <= n; i++) P.O(x, y, r * i / n, false, 1); }
  }
  /* 4 minutos: a intensidade sobe e desce o peixe. Pequeno 30, listrado 60, predador -45 */
  class Peixe extends Jogo {
    constructor(pm) { super(pm); this.t = 240; this.y = 190; this.l = []; this.prox = 1; }
    passo(dt) {
      const p = this.pm; if (!p.ativo) return; this.t -= dt; const w = p.v ? p.watts || 2.8 * p.v ** 3 : 0, alvo = 222 - lim((w - 40) / 360, 0, 1) * 165; this.y += (alvo - this.y) * (1 - Math.exp(-dt / .8));
      if ((this.prox -= dt) <= 0) { const k = Math.random(); this.l.push({ x: 212, y: 62 + Math.random() * 155, k: k < .55 ? 0 : k < .78 ? 1 : 2 }); this.prox = 1.1 + Math.random(); }
      for (const f of this.l) { f.x -= dt * (f.k === 2 ? 34 : 26); if (Math.abs(f.x - 50) < 14 && Math.abs(f.y - this.y) < (f.k === 2 ? 13 : 10)) { this.pontos += [30, 60, -45][f.k]; f.x = -99; } } this.l = this.l.filter(f => f.x > 14);
      if (this.t <= 0) { this.fim = true; p.rema(false); }
    }
    peixe(P, x, y, s, k, dir) { x = Math.round(x); y = Math.round(y); const q = dir ? 1 : -1; P.P([x - 9 * s * q, y, x - 2 * s * q, y - 5 * s, x + 5 * s * q, y - 3 * s, x + 9 * s * q, y, x + 5 * s * q, y + 3 * s, x - 2 * s * q, y + 5 * s, x - 9 * s * q, y], k !== 1, 1); P.P([x - 7 * s * q, y, x - 13 * s * q, y - 5 * s, x - 13 * s * q, y + 5 * s]); if (k === 1) for (const i of [-3, 0, 3]) P.R(x + i, y - 4, 1, 8); }
    desenha(P) { if (this.fim) return this.placar(P, 'Fish Game', this.pontos); P.moldura('Fish Game'); P.T(F.t(this.t, 0), 11, 44, 20, { f: 'n' }); P.T(this.pontos, 208, 44, 20, { f: 'n', al: 'right' }); P.R(5, 50, 209, 1); this.peixe(P, 50, lim(this.y, 60, 224), 1.1, 0, true); for (const f of this.l) this.peixe(P, lim(f.x, 24, 195), f.y, f.k === 2 ? 1.5 : f.k ? .9 : .6, f.k, false); }
  }
  /* 300 dardos, um por remada; as cinco primeiras remadas definem ritmo e voga. Centro 50, depois 25, 10 e 5 */
  class Dardos extends Jogo {
    constructor(pm) { super(pm); this.restam = 300; this.l = []; }
    passo() {
      if (!this.nova) return; const p = this.pm; if (this.ini.length < 5) { this.ini.push([p.watts, p.rate]); return; }
      const m = i => this.ini.map(x => x[i]).sort((a, b) => a - b)[2], dy = (p.watts - m(0)) / m(0) * 260, dx = (p.rate - m(1)) * 9, r = Math.hypot(dx, dy);
      this.pontos += r <= 10 ? 50 : r <= 25 ? 25 : r <= 45 ? 10 : r <= 68 ? 5 : 0; this.l.push([lim(dx, -85, 85), lim(-dy, -75, 75)]); if (this.l.length > 8) this.l.shift(); if (!--this.restam) { this.fim = true; p.rema(false); }
    }
    desenha(P) { if (this.fim) return this.placar(P, 'Darts', this.pontos); P.moldura('Darts'); P.T(this.restam, 11, 44, 20, { f: 'n' }); P.T(this.pontos, 208, 44, 20, { f: 'n', al: 'right' }); for (const r of [10, 25, 45, 68]) P.O(109, 150, r, false, 1); if (this.ini.length < 5) P.T(`${this.ini.length}/5`, 109, 230, 14, { al: 'center' }); this.l.forEach(([x, y], i) => P.O(109 + x, 150 + y, i === this.l.length - 1 ? 4 : 2)); }
  }
  /* centro 5, depois 3, 2 e 1; nota em porcentagem do máximo. Livre: o alvo acompanha as remadas recentes */
  class Alvo extends Jogo {
    constructor(pm, op) { super(pm); this.op = op; this.t = op.t || 0; this.tot = 0; this.l = []; }
    passo(dt) {
      const p = this.pm; if (this.op.t && this.tot) { this.t -= dt; if (this.t <= 0) { this.fim = true; p.rema(false); } } if (!this.nova) return; const q = [500 / p.pace, p.rate]; if (this.ini.length < 5) { this.ini.push(q); return; }
      const m = i => this.ini.map(x => x[i]).sort((a, b) => a - b)[this.ini.length >> 1], v = this.op.pace ? 500 / this.op.pace : m(0), s = this.op.voga || m(1), dy = (q[0] - v) / v * 700, dx = (q[1] - s) * 10, r = Math.hypot(dx, dy);
      this.pontos += r <= 12 ? 5 : r <= 28 ? 3 : r <= 48 ? 2 : r <= 70 ? 1 : 0; this.tot++; this.l.push([lim(dx, -90, 90), lim(-dy, -76, 76)]); if (this.l.length > 6) this.l.shift(); if (!this.op.t) { this.ini.push(q); if (this.ini.length > 10) this.ini.shift(); }
    }
    get nota() { return this.tot ? Math.round(this.pontos / this.tot / 5 * 100) + '%' : '0%'; }
    desenha(P) { if (this.fim) return this.placar(P, 'Target Training', this.nota); P.moldura('Target Training'); P.T(F.t(this.op.t ? this.t : this.pm.t, 0), 11, 44, 20, { f: 'n' }); P.T(this.nota, 208, 44, 20, { f: 'n', al: 'right' }); for (const r of [12, 28, 48, 70]) P.O(109, 152, r, false, 1); if (this.ini.length < 5) P.T(`${this.ini.length}/5`, 109, 230, 14, { al: 'center' }); this.l.forEach(([x, y], i) => P.O(109 + x, 152 + y, i === this.l.length - 1 ? 4 : 2)); }
  }
  /* corrida contra três ergômetros simulados, já que não há outros painéis ligados por cabo */
  class Corrida extends Jogo {
    constructor(pm, { D }) { super(pm); this.D = D; this.t = -6; this.r = [1, 2, 3].map(i => ({ nome: 'Erg ' + (i + 1), v: 500 / (pm.ritmo + (Math.random() * 8 - 4)), d: 0, f: 0 })); pm.monta({ itens: [{ k: 'd', n: D, rest: 0 }], split: D / (D > 500 ? 4 : 5), corrida: true }); pm.falta = null; }
    passo(dt) { const p = this.pm; this.t += dt; if (this.t < 0) { return; } for (const x of this.r) if (!x.f) { x.d += x.v * dt * Math.min(1, .5 + this.t / 8); if (x.d >= this.D) { x.d = this.D; x.f = this.t; } } if (p.estado >= 10 && !this.meu) this.meu = this.t; if (this.meu && this.r.every(x => x.f)) this.fim = true; }
    desenha(P) {
      P.moldura('Racing'); const p = this.pm; if (this.t < 0) { P.T(this.t < -4 ? 'Sit Ready' : this.t < -1.5 ? 'Attention' : '', 109, 130, 28, { f: 'n', al: 'center' }); return; }
      const l = [{ nome: 'Erg 1', d: p.d, f: this.meu || 0, eu: true }, ...this.r].sort((a, b) => a.f && b.f ? a.f - b.f : a.f ? -1 : b.f ? 1 : b.d - a.d);
      if (this.t < 1.5) P.T('ROW', 109, 46, 22, { f: 'n', al: 'center' }); else { P.T(F.t(p.t), 11, 46, 22, { f: 'n' }); P.T(p.pace ? F.t(p.pace, 0) : '0:00', 208, 46, 22, { f: 'n', al: 'right' }); } P.R(5, 52, 209, 1);
      l.forEach((x, i) => { const y = 76 + i * 40; P.T(`${i + 1}`, 12, y, 20, { f: 'n' }); P.T(x.nome, 32, y, x.eu ? 17 : 14, { f: x.eu ? 'm' : 'r' }); P.T(x.f ? F.t(x.eu ? p.t : x.f) : Math.max(0, Math.ceil(this.D - x.d)) + 'm', 208, y, 19, { f: 'n', al: 'right' }); P.R(12, y + 6, 196, 1); P.R(12, y + 5, Math.round(196 * Math.min(1, x.d / this.D)), 5); });
      if (this.fim) { P.simbolo(4, '.'); P.T('Play again', 202, 230, 12, { al: 'right' }); }
    }
  }
  window.Painel = Painel;
})();
