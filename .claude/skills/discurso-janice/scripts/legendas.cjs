// Queima as legendas (e o nome) sobre o corte.
// Uso: node legendas.cjs <legendas.json> <corte.mp4> <saida.mp4> [--rapido] [--chrome caminho]
// Precisa: playwright (npm i playwright && npx playwright install chromium) e ffmpeg no PATH.
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const [json, corte, saida] = process.argv.slice(2);
  const RAPIDO = process.argv.includes('--rapido');
  const ic = process.argv.indexOf('--chrome');
  const CHROME = ic > -1 ? process.argv[ic + 1] : process.env.CHROME_PATH;
  const D = JSON.parse(fs.readFileSync(json, 'utf8'));
  const fps = D.fps || 30, total = Math.round(D.dur * fps);
  const S = RAPIDO ? 0.5 : 1;

  const browser = await chromium.launch(CHROME ? { executablePath: CHROME } : {});
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: S });
  await page.addInitScript(d => { window.DADOS = d; }, D);
  await page.goto(pathToFileURL(path.join(__dirname, 'legenda.html')).href);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);

  // efeitos sonoros: whoosh nos cortes, clique na palavra-chave, pop na palavra de emoção
  const sfxIn = [], sfxF = [], mix = ['[0:a]'];
  (D.sfx || []).forEach((e, k) => {
    const arq = D.sfx_pasta && fs.existsSync(path.join(D.sfx_pasta, e.tipo + '.wav')) ? path.join(D.sfx_pasta, e.tipo + '.wav') : null;
    if (!arq) return;
    sfxIn.push('-i', arq);
    const n = 2 + sfxF.length, ms = Math.max(0, Math.round(e.t * 1000));
    sfxF.push(`[${n}:a]aresample=48000,adelay=${ms}|${ms},volume=${e.db ?? -12}dB[s${k}]`); mix.push(`[s${k}]`);
  });
  const audio = sfxF.length
    ? [...sfxF, `${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=first,alimiter=limit=0.89[a]`].join(';')
    : '[0:a]anull[a]';
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-i', corte, '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-', ...sfxIn,
    '-filter_complex', '[0:v][1:v]overlay=0:0:format=auto,format=yuv420p[v];' + audio, '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', RAPIDO ? '26' : '17', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', saida],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const fim = new Promise((ok, err) => ff.on('close', c => c === 0 ? ok() : err(new Error('ffmpeg saiu com ' + c))));

  let ultima = null, buf = null, novos = 0;
  for (let f = 0; f < total; f++) {
    const chave = await page.evaluate(t => seek(t), f / fps);
    if (chave !== ultima || !buf) {
      buf = await page.screenshot({ type: 'png', omitBackground: true });
      ultima = chave; novos++;
    }
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % (fps * 5) === 0) process.stdout.write(`\r  legendas ${f}/${total}`);
  }
  ff.stdin.end();
  await fim; await browser.close();
  console.log(`\r  legendas ok (${novos} quadros desenhados de ${total}) · ${sfxF.length} efeitos sonoros`);
  console.log('Pronto:', saida);
})().catch(e => { console.error(e); process.exit(1); });
