// Uso:
//   node render.js stills 3 10 20 ...   -> salva quadros PNG em ./stills
//   node render.js video saida.mp4       -> renderiza o vídeo (sem áudio), 30 fps
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const FPS = 30;
const page_url = 'file://' + path.join(__dirname, process.env.PAGE || 'cenas.html');
const marks = fs.existsSync(path.join(__dirname, 'marcas.json'))
  ? fs.readFileSync(path.join(__dirname, 'marcas.json'), 'utf8') : '{}';

(async () => {
  const [mode, ...args] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.addInitScript(`window.__render = true; window.M = ${marks};`);
  await page.goto(page_url);
  await page.evaluate(() => document.fonts.ready);
  const total = await page.evaluate(() => window.TOTAL);

  if (mode === 'stills') {
    fs.mkdirSync(path.join(__dirname, 'stills'), { recursive: true });
    for (const s of args) {
      await page.evaluate(t => window.render(t), parseFloat(s));
      await page.screenshot({ path: path.join(__dirname, 'stills', `t${s}.png`) });
    }
  } else {
    const out = args[0] || 'video_sem_audio.mp4';
    const n = Math.ceil(total * FPS);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let f = 0; f < n; f++) {
      await page.evaluate(t => window.render(t), f / FPS);
      const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (f % 150 === 0) console.log(`quadro ${f}/${n}`);
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log('pronto:', out, n, 'quadros');
  }
  await browser.close();
})();
