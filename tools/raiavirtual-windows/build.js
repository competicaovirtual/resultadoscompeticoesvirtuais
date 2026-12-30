// Gera o instalador. Uso: node build.js <pasta de trabalho>
// A pasta precisa ter node_modules (three@0.170.0, @supabase/supabase-js@2.45.4, esbuild, @fontsource/barlow, @fontsource/barlow-condensed, @electron/asar, resedit, playwright)
// e dl/win.zip (electron win32-x64). Requer makensis e unzip.
const fs = require('fs'), path = require('path'), { execFileSync: x } = require('child_process');
(async () => {
  const W = path.resolve(process.argv[2]), AQUI = __dirname, WEB = path.join(AQUI, '../../raiavirtual'), N = path.join(W, 'node_modules'), req = m => require(require.resolve(m, { paths: [W] }));
  const V = require('./package.json').version, S = path.join(W, 'src'), OUT = path.join(W, 'win');
  fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(path.join(S, 'app/lib/fontes'), { recursive: true });
  for (const f of ['main.js', 'preload.js', 'escolhe.html', 'escolhe-preload.js', 'package.json']) fs.copyFileSync(path.join(AQUI, f), path.join(S, f));
  fs.cpSync(WEB, path.join(S, 'app'), { recursive: true, filter: f => path.basename(f) !== 'baixar' });
  // tudo o que vinha da internet passa a ser local
  const jsm = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8').match(/three\/addons\/[\w/]+\.js/g).map(m => m.slice(13)), feito = new Set();
  const copia = r => { if (feito.has(r)) return; feito.add(r); const o = path.join(N, 'three/examples/jsm', r), d = path.join(S, 'app/lib/three/jsm', r); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(o, d); for (const m of fs.readFileSync(o, 'utf8').matchAll(/from\s+'(\.[^']+)'/g)) copia(path.posix.join(path.posix.dirname(r), m[1])); };
  jsm.forEach(copia); fs.copyFileSync(path.join(N, 'three/build/three.module.min.js'), path.join(S, 'app/lib/three/three.module.min.js'));
  req('esbuild').buildSync({ stdin: { contents: "export {createClient} from '@supabase/supabase-js'", resolveDir: W }, bundle: true, format: 'esm', platform: 'browser', minify: true, outfile: path.join(S, 'app/lib/supabase.js') });
  let css = ''; for (const [f, p, n] of [['barlow', 'Barlow', [400, 500, 600]], ['barlow-condensed', 'Barlow Condensed', [500, 600, 700]]]) for (const w of n) { const a = `${f}-latin-${w}-normal.woff2`; fs.copyFileSync(path.join(N, '@fontsource', f, 'files', a), path.join(S, 'app/lib/fontes', a)); css += `@font-face{font-family:"${p}";font-weight:${w};src:url(./${a}) format("woff2")}\n`; }
  fs.writeFileSync(path.join(S, 'app/lib/fontes/fontes.css'), css);
  const troca = (f, l) => { const a = path.join(S, 'app', f); let t = fs.readFileSync(a, 'utf8'); for (const [de, para] of l) { const n = t.replace(de, para); if (n === t) throw new Error('não achei em ' + f + ': ' + de); t = n; } fs.writeFileSync(a, t); };
  troca('index.html', [[/https:\/\/fonts\.googleapis\.com[^"]+/, './lib/fontes/fontes.css'], ['https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js', './lib/three/three.module.min.js'], ['https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', './lib/three/jsm/']]);
  troca('rede.js', [[/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^']+/, './lib/supabase.js']]);
  // ícone
  const PNG = []; { const b = await require('playwright').chromium.launch(), g = await b.newPage(); for (const t of [16, 24, 32, 48, 64, 128, 256]) { await g.setViewportSize({ width: t, height: t }); await g.setContent(`<style>*{margin:0}svg{display:block;width:${t}px;height:${t}px}</style>` + fs.readFileSync(path.join(AQUI, 'icone.svg'), 'utf8')); PNG.push([t, await g.screenshot({ omitBackground: true })]); } await b.close(); }
  const cab = Buffer.alloc(6 + 16 * PNG.length); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(PNG.length, 4); let o = cab.length; PNG.forEach(([t, d], i) => { const p = 6 + 16 * i; cab[p] = cab[p + 1] = t & 255; cab.writeUInt16LE(1, p + 4); cab.writeUInt16LE(32, p + 6); cab.writeUInt32LE(d.length, p + 8); cab.writeUInt32LE(o, p + 12); o += d.length; });
  const ico = path.join(W, 'icone.ico'); fs.writeFileSync(ico, Buffer.concat([cab, ...PNG.map(p => p[1])]));
  if (process.argv[3] === 'so-app') return console.log('app em', S);
  // programa
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT); x('unzip', ['-q', path.join(W, 'dl/win.zip'), '-d', OUT]); fs.rmSync(path.join(OUT, 'resources/default_app.asar'), { force: true });
  for (const l of fs.readdirSync(path.join(OUT, 'locales'))) if (!/^(pt-BR|en-US)\.pak$/.test(l)) fs.rmSync(path.join(OUT, 'locales', l));
  await req('@electron/asar').createPackage(S, path.join(OUT, 'resources/app.asar'));
  const RE = await import(require.resolve('resedit', { paths: [W] })), PE = RE.NtExecutable.from(fs.readFileSync(path.join(OUT, 'electron.exe')), { ignoreCert: true }), rs = RE.NtExecutableResource.from(PE);
  const gi = RE.Resource.IconGroupEntry.fromEntries(rs.entries)[0]; RE.Resource.IconGroupEntry.replaceIconsForResource(rs.entries, gi.id, gi.lang, RE.Data.IconFile.from(fs.readFileSync(ico)).icons.map(i => i.data));
  const vi = RE.Resource.VersionInfo.fromEntries(rs.entries)[0], [a, b, c] = V.split('.').map(Number); vi.setFileVersion(a, b, c, 0, 1033); vi.setProductVersion(a, b, c, 0, 1033); vi.setStringValues({ lang: 1033, codepage: 1200 }, { ProductName: 'Raia Virtual', FileDescription: 'Raia Virtual', CompanyName: 'Virtual Sports Results', LegalCopyright: 'Virtual Sports Results', InternalName: 'Raia Virtual', OriginalFilename: 'Raia Virtual.exe' }); vi.outputToResourceEntries(rs.entries);
  rs.outputResource(PE); fs.writeFileSync(path.join(OUT, 'Raia Virtual.exe'), Buffer.from(PE.generate())); fs.rmSync(path.join(OUT, 'electron.exe'));
  const saida = path.join(W, `Raia-Virtual-Instalador-${V}.exe`); x('makensis', ['-V2', `-DVERSAO=${V}`, `-DORIGEM=${OUT}`, `-DICONE=${ico}`, `-DSAIDA=${saida}`, path.join(AQUI, 'instalador.nsi')], { stdio: 'inherit' });
  // botão DOWNLOAD do site: o instalador vai em partes de 20 MB (a Cloudflare aceita até 25 MB por arquivo); a versão anterior sai da pasta
  const DL = path.join(WEB, 'baixar'), dados = fs.readFileSync(saida), partes = []; fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL);
  for (let i = 0; i * 2e7 < dados.length; i++) { const n = `raia-virtual-${V}.${i + 1}.bin`; fs.writeFileSync(path.join(DL, n), dados.subarray(i * 2e7, (i + 1) * 2e7)); partes.push(n); }
  fs.writeFileSync(path.join(DL, 'versao.json'), JSON.stringify({ versao: V, nome: path.basename(saida), bytes: dados.length, sha256: require('crypto').createHash('sha256').update(dados).digest('hex'), partes }, null, 1) + '\n');
  console.log(saida, (fs.statSync(saida).size / 1e6).toFixed(0) + ' MB');
})().catch(e => { console.error(e); process.exit(1); });
