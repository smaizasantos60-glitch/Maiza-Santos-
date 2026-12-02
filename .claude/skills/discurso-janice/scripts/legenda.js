/* Motor da legenda da Janice. Lê window.DADOS (legendas.json) e expõe seek(t),
 * que desenha o quadro do tempo t e devolve uma chave do estado: quadros com a mesma
 * chave são idênticos (o render reaproveita a imagem). */
(function () {
  const D = window.DADOS;
  const palco = document.getElementById('palco');
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const out = x => 1 - Math.pow(1 - x, 3);
  const mola = x => x >= 1 ? 1 : 1 - Math.pow(2, -9 * x) * Math.cos(x * 12);
  const el = (cls, html) => { const e = document.createElement('div'); e.className = cls; if (html) e.innerHTML = html; return e; };
  const ANIM = 0.22;     // duração da entrada de cada palavra
  const fps = D.fps || 30;
  const q = t => Math.round(t * fps);

  // ---- legendas ----
  const legs = D.legendas.map(l => {
    const box = el('leg'); box.style.top = (D.legenda_y || 1450) + 'px'; box.style.display = 'none';
    const linha = document.createElement('span'); linha.className = 'linha'; box.appendChild(linha);
    const ps = l.palavras.map(w => {
      const s = document.createElement('span');
      s.className = 'p' + (w.io ? ' io' : '') + (w.serif ? ' serif' : '');
      if (w.io) s.innerHTML = `<i class="fundo"></i><i class="h h1"></i><i class="h h2"></i><i class="h h3"></i><i class="h h4"></i><span class="txt">${w.t}</span>`;
      else s.textContent = w.t;
      linha.appendChild(s); return { w, s };
    });
    palco.appendChild(box); return { l, box, ps };
  });

  // ---- nome ----
  let nome = null;
  if (D.nome && D.nome.titulo) {
    nome = el('nome', `<div class="barra"></div><div class="caixa"><b>${D.nome.titulo}</b>${D.nome.sub ? `<span>${D.nome.sub}</span>` : ''}</div>`);
    nome.style.top = (D.nome_y || 1080) + 'px';
    palco.appendChild(nome);
  }
  const N0 = (D.nome && D.nome.ini) ?? 0.6, N1 = (D.nome && D.nome.fim) ?? 4.6;

  window.seek = function (t) {
    const chave = [];
    for (const L of legs) {
      const on = t >= L.l.ini && t < L.l.fim;
      L.box.style.display = on ? '' : 'none';
      if (!on) continue;
      chave.push('L' + L.l.ini);
      const lt = t - L.l.ini;
      // o bloco entra quase sem transição (sobe 14 px em 0,1 s)
      const e = out(clamp(lt / 0.1));
      L.box.style.transform = `translateY(${(1 - e) * 14}px)`;
      L.box.style.opacity = String(0.4 + 0.6 * e);
      if (lt < 0.1) chave.push('b' + q(lt));
      for (const { w, s } of L.ps) {
        const p = clamp((t - w.s) / ANIM);
        const dita = t >= w.s;
        // a palavra só aparece quando é dita: entra rápido, subindo um pouco
        if (!dita) { s.style.opacity = '0'; s.style.transform = 'none'; }
        else {
          const e = out(clamp((t - w.s) / 0.14));
          s.style.opacity = String(e);
          s.style.transform = `translateY(${((1 - e) * 10).toFixed(2)}px)`;
        }
        if (w.io) {
          // a moldura de seleção se desenha da esquerda para a direita e as alças surgem nos cantos
          const pi = dita ? out(clamp((t - w.s) / 0.18)) : 0;
          const f = s.querySelector('.fundo');
          f.style.transform = `scaleX(${pi.toFixed(4)})`;
          f.style.opacity = String(Math.min(1, pi * 2));
          const ha = dita ? mola(clamp((t - w.s - 0.08) / 0.24)) : 0;
          s.querySelectorAll('.h').forEach(h => { h.style.opacity = String(Math.min(1, ha * 2)); h.style.transform = `scale(${ha.toFixed(3)})`; });
          if (dita && t - w.s < 0.6) chave.push('i' + q(t - w.s));
        }
        chave.push(dita ? (t - w.s < 0.14 ? 'w' + q(t - w.s) : 'd') : 'n');
      }
    }
    if (nome) {
      const a = clamp((t - N0) / 0.5), b = clamp((N1 - t) / 0.35);
      const v = Math.min(out(a), out(b));
      nome.style.display = v > 0 ? '' : 'none';
      if (v > 0) {
        nome.style.opacity = String(v);
        nome.style.transform = `translateX(${(1 - out(a)) * -60}px)`;
        nome.querySelector('.barra').style.transform = `scaleY(${out(clamp((t - N0) / 0.4))})`;
        chave.push(a < 1 || b < 1 ? 'n' + q(t) : 'N');
      }
    }
    return chave.join('|');
  };
  window.DURACAO = D.dur;
})();
