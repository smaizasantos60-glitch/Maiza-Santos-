// Renderiza o roteiro em MP4 1080x1920 (H.264 + áudio, -14 LUFS).
// Uso:  node render.mjs [--saida reel.mp4] [--sfx ./sfx] [--rapido]
// Precisa: Node 18+, ffmpeg no PATH e o pacote playwright (npm i playwright && npx playwright install chromium).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? (process.argv[i + 1] ?? true) : d; };
const SAIDA = path.resolve(arg('--saida', 'reel.mp4'));
const SFX = path.resolve(dir, arg('--sfx', 'sfx'));
const RAPIDO = process.argv.includes('--rapido');      // prévia em 540x960
const ALFA = process.argv.includes('--alfa');          // Modo Rosto: .mov ProRes 4444 com transparência
const CHROME = arg('--chrome', process.env.CHROME_PATH || undefined);

const run = (cmd, args, input) => new Promise((ok, err) => {
  const p = spawn(cmd, args, { stdio: [input ? 'pipe' : 'ignore', 'ignore', 'inherit'] });
  p.on('close', c => c === 0 ? ok() : err(new Error(cmd + ' saiu com ' + c)));
  if (input) input(p.stdin);
});

const browser = await chromium.launch(CHROME ? { executablePath: CHROME } : {});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: RAPIDO ? 0.5 : 1 });
await page.addInitScript(() => { window.RENDER = true; });
await page.goto(pathToFileURL(path.join(dir, 'index.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);
const { DURACAO, FPS, EVENTOS, R } = await page.evaluate(() => ({ DURACAO, FPS, EVENTOS, R: { narracao: ROTEIRO.narracao, trilha: ROTEIRO.trilha } }));
const total = Math.round(DURACAO * FPS);
console.log(`Editei.ia · ${DURACAO.toFixed(2)} s · ${total} quadros · ${EVENTOS.length} efeitos`);

const tmp = path.join(dir, '.render'); mkdirSync(tmp, { recursive: true });
const video = path.join(tmp, ALFA ? 'video.mov' : 'video.mp4');
if (ALFA) await page.evaluate(() => { document.body.classList.add('transparente'); });
await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
  ...(ALFA ? ['-c:v', 'prores_ks', '-profile:v', '4', '-pix_fmt', 'yuva444p10le'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', RAPIDO ? '26' : '18', '-pix_fmt', 'yuv420p']), video], async (stdin) => {
  for (let f = 0; f < total; f++) {
    await page.evaluate(t => seek(t), f / FPS);
    const buf = await page.screenshot(ALFA ? { type: 'png', omitBackground: true, clip: { x: 0, y: 0, width: 1080, height: 1920 } } : { type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: 1080, height: 1920 } });
    if (!stdin.write(buf)) await new Promise(r => stdin.once('drain', r));
    if (f % FPS === 0) process.stdout.write(`\r  quadro ${f}/${total}`);
  }
  stdin.end();
});
await browser.close();
console.log('\n  vídeo ok, montando o áudio…');

// ---- áudio: narração + trilha + efeitos sonoros nos eventos ----
const achar = nome => {
  if (!existsSync(SFX)) return null;
  const f = readdirSync(SFX).find(a => a.toLowerCase().startsWith(nome + '.'));
  return f ? path.join(SFX, f) : null;
};
const ins = ['-i', video]; const filtros = []; const mix = []; let n = 1;
const narr = R.narracao && path.resolve(dir, R.narracao);
if (narr && existsSync(narr)) { ins.push('-i', narr); filtros.push(`[${n}:a]volume=1[nar]`); mix.push('[nar]'); n++; }
const tri = R.trilha && path.resolve(dir, R.trilha);
if (tri && existsSync(tri)) {
  ins.push('-stream_loop', '-1', '-i', tri);
  const fim = Math.max(DURACAO - 1.5, 0.5);
  filtros.push(`[${n}:a]atrim=0:${fim},volume=-15dB,afade=t=out:st=${Math.max(fim - 1.2, 0)}:d=1.2[tri]`); mix.push('[tri]'); n++;
}
const usados = {};
EVENTOS.forEach((e, i) => {
  const arq = achar(e.tipo) || (e.tipo === 'check' ? achar('clique') : null) || (e.tipo === 'riser-curto' ? achar('riser') : null) || (e.tipo === 'flash' ? achar('glitch') : null);
  if (!arq) return;
  ins.push('-i', arq);
  const ms = Math.max(0, Math.round(e.t * 1000));
  const vol = e.tipo === 'tecla' ? -14 : e.tipo === 'impacto' ? -6 : -9;
  filtros.push(`[${n}:a]adelay=${ms}|${ms},volume=${vol}dB[s${i}]`); mix.push(`[s${i}]`); n++;
  usados[e.tipo] = (usados[e.tipo] || 0) + 1;
});
if (ALFA) {
  const out = SAIDA.replace(/\.mp4$/i, '.mov');
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-c', 'copy', out]);
  console.log('Pronto (Modo Rosto, com transparência):', out, '· os efeitos ficam por sua conta na timeline');
  process.exit(0);
}
if (!mix.length) {
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-c', 'copy', SAIDA]);
} else {
  filtros.push(`${mix.join('')}amix=inputs=${mix.length}:normalize=0,atrim=0:${DURACAO},loudnorm=I=-14:TP=-1.5:LRA=11[a]`);
  await run('ffmpeg', ['-y', '-loglevel', 'error', ...ins, '-filter_complex', filtros.join(';'),
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', SAIDA]);
}
console.log('Pronto:', SAIDA, Object.keys(usados).length ? '· efeitos: ' + JSON.stringify(usados) : '· sem efeitos (pasta sfx vazia)');
