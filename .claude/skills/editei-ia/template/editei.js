/* Editei.ia — motor "Timeline Viva"
 * Sem dependências. Tudo é calculado a partir do tempo t (segundos), então cada quadro
 * pode ser renderizado em qualquer ordem: window.seek(t) desenha o quadro do tempo t.
 * Lê window.ROTEIRO (ver roteiro.js). Expõe: seek(t), DURACAO, FPS, EVENTOS.
 */
(function(){
  const R = window.ROTEIRO;
  const FPS = R.fps || 30;
  const W = 1080, H = 1920;
  const TRANS = 0.35;               // duração da passagem (playhead)
  if (R.tema && R.tema !== 'azul') document.body.classList.add('tema-' + R.tema);
  if (R.transparente) document.body.classList.add('transparente');
  const _obs=new MutationObserver(()=>{if(document.body.classList.contains('transparente'))document.documentElement.style.background='transparent'});_obs.observe(document.body,{attributes:true});if(R.transparente)document.documentElement.style.background='transparent';

  // ---------- utilidades ----------
  const clamp = (x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const prog = (t,s,d)=>clamp((t-s)/d);
  const E = {
    out:  x=>1-Math.pow(1-x,3),
    expo: x=>x===1?1:1-Math.pow(2,-10*x),
    back: x=>{const c=1.70158,c3=c+1;return 1+c3*Math.pow(x-1,3)+c*Math.pow(x-1,2)},
    io:   x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,
  };
  const el = (tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e};
  const css = (e,o)=>{for(const k in o)e.style[k]=o[k]};
  const EVENTOS = [];
  let OFF=0; let CUR=null;
  const ev = (t,tipo)=>EVENTOS.push({t:+(t+OFF).toFixed(3),tipo});

  // ---------- palco ----------
  const palco = el('div'); palco.id='palco'; document.body.appendChild(palco);
  const fit=()=>{const s=Math.min(innerWidth/W,innerHeight/H);palco.style.transform=`scale(${s})`};
  if(!window.RENDER){addEventListener('resize',fit);fit()}

  palco.appendChild(el('div','brilho'));
  // piso-timeline
  const piso = el('div','piso');
  const faixas=[[[.08,.16,''],[.27,.12,'b'],[.42,.2,''],[.66,.14,'l'],[.84,.18,'']],
                [[.02,.24,'l'],[.29,.1,''],[.42,.28,'b'],[.74,.2,'']],
                [[.12,.12,''],[.27,.2,'l'],[.5,.15,''],[.7,.22,'b']],
                [[.05,.3,'b'],[.38,.24,''],[.66,.12,'l'],[.82,.14,'']],
                [[.1,.16,''],[.3,.18,'l'],[.52,.12,''],[.68,.26,'b']]];
  const pisoClipes=[];
  faixas.forEach((f,i)=>{const fx=el('div','faixa');fx.style.top=(i*128)+'px';
    f.forEach(([x,w,c])=>{const c1=el('div','clipe '+c);css(c1,{left:(x*100)+'%',width:(w*100)+'%'});fx.appendChild(c1);pisoClipes.push([c1,x,i])});
    piso.appendChild(fx)});
  palco.appendChild(piso); palco.appendChild(el('div','piso-fade'));
  const playhead = el('div'); playhead.id='playhead'; palco.appendChild(playhead);
  const flash = el('div'); flash.id='flash'; palco.appendChild(flash);

  // ---------- legenda palavra por palavra ----------
  // [palavra] = marcação In/Out · _palavra_ = serifa itálica
  function legenda(texto, ini, fim, top){
    if(CUR&&CUR.fala){ini=CUR.fala[0];fim=CUR.fala[1]}
    const box = el('div','frase'); if(top) box.style.top=top+'px';
    const tokens = texto.split(/\s+/).filter(Boolean);
    const n = tokens.length, passo = (fim-ini)/Math.max(n,1);
    const ws = tokens.map((tk,i)=>{
      let txt=tk, tipo='';
      if(/^\[.*\][.,!?:;]*$/.test(tk)){tipo='io';txt=tk.replace(/[\[\]]/g,'')}
      else if(/^_.*_[.,!?:;]*$/.test(tk)){tipo='serif';txt=tk.replace(/_/g,'')}
      const s = el('span','p '+tipo);
      if(tipo==='io'){s.innerHTML='<i class="fundo"></i><i class="col e"></i><i class="col d"></i><span class="txt"></span>';s.querySelector('.txt').textContent=txt}
      else s.textContent=txt;
      box.appendChild(s);
      return {s,tipo,t:ini+i*passo};
    });
    ws.forEach(w=>{if(w.tipo==='io')ev(w.t,'clique')});
    return {el:box, upd(lt, branca){
      ws.forEach(w=>{
        const a = prog(lt,w.t-.05,.25), k=E.expo(a);
        const base = branca?'#C9C9CF':'var(--off)', on = branca?'#111':'#fff';
        const mv=a>0?(1-k):0; css(w.s,{opacity:String(clamp(lt/.25)),transform:`translateY(${mv*14}px)`,filter:mv>.02?`blur(${mv*6}px)`:'none',color:a>0?on:base});
        if(w.tipo==='io'){
          const b=E.back(prog(lt,w.t,.35));
          w.s.querySelector('.col.e').style.transform=`translateX(${-(1-b)*90}px)`;
          w.s.querySelector('.col.d').style.transform=`translateX(${(1-b)*90}px)`;
          w.s.querySelectorAll('.col').forEach(c=>c.style.opacity=String(clamp(b*1.5)));
          w.s.querySelector('.fundo').style.transform=`scaleX(${E.out(prog(lt,w.t+.1,.3))})`;
        }
      });
    }};
  }
  function impacto(txt, t0, top, size){
    if(CUR&&CUR.impactoEm!=null)t0=CUR.impactoEm;
    const d = el('div','impacto grad'); d.textContent = txt; d.style.top=(top||1340)+'px'; if(size)d.style.fontSize=size+'px';
    ev(t0,'impacto');
    return {el:d, upd(lt){
      const a=prog(lt,t0,.35), k=E.expo(a);
      const shake = (a>0 && a<1)? Math.sin(lt*90)*4*(1-a):0;
      css(d,{opacity:String(clamp(a*3)),transform:`translateX(${shake}px) scale(${1.3-.3*k})`,filter:`blur(${(1-k)*18}px)`});
    }};
  }

  // ---------- cenas ----------
  const CENAS = {
    abertura(c,d,cam){
      const parts=[]; const lg=legenda(c.frase||'',.25,Math.min(d*.6,1.4),800); cam.appendChild(lg.el); parts.push(lg);
      if(c.impacto){const im=impacto(c.impacto,Math.min(d*.55,1.1),980); cam.appendChild(im.el); parts.push(im)}
      return lt=>parts.forEach(p=>p.upd(lt));
    },
    card(c,d,cam){
      const card=el('div','card'); css(card,{left:'150px',top:'470px',width:'780px',height:'520px'});
      card.appendChild(el('div','topo',`<span>${c.titulo||'reel_cliente.prproj'}</span><span class="status">● ${c.status||'editando'}</span>`));
      const linhas=c.trilhas||[[150,110,200],[240,260],[90,180,120]]; const cores=['rgba(255,255,255,.18)','var(--brand)','color-mix(in srgb,var(--brand-light) 75%,transparent)'];
      const blocos=[];
      linhas.forEach((ln,i)=>{const tr=el('div','trilha');ln.forEach((w,j)=>{const b=el('div');css(b,{width:w+'px',background:cores[(i+j)%3]});tr.appendChild(b);blocos.push(b)});card.appendChild(tr)});
      const cab=el('div','cab');css(cab,{top:'150px',bottom:'44px'});card.appendChild(cab);
      cam.appendChild(card);
      const tags=(c.etiquetas||['CORTE','COR','LEGENDA','SFX']).map((t,i)=>{const g=el('div','tag'+(i%2?'':' on'),t);
        const pos=[[100,390],[790,410],[80,1000],[760,1020],[450,350],[470,1060]][i%6];css(g,{left:pos[0]+'px',top:pos[1]+'px'});cam.appendChild(g);
        ev(.9+i*.12,'pop');return {g,t:.9+i*.12,ph:i}});
      ev(.15,'whoosh');
      const lg=legenda(c.frase||'',.35,d*.75,1130); cam.appendChild(lg.el);
      const im=c.impacto?impacto(c.impacto,d*.6,1290):null; if(im)cam.appendChild(im.el);
      return lt=>{
        const a=E.out(prog(lt,0,.6));
        css(card,{opacity:String(a),transform:`perspective(1600px) translateY(${(1-a)*70+Math.sin(lt*2.1)*6}px) rotateY(${-25+13*a}deg) rotateX(6deg)`});
        blocos.forEach((b,i)=>b.style.transform=`scaleX(${E.out(prog(lt,.3+i*.05,.4))})`);
        cab.style.left=(60+ (620*clamp((lt-.5)/(d-.6))))+'px';
        tags.forEach(o=>{const k=E.back(prog(lt,o.t,.3));css(o.g,{opacity:String(clamp(k)),transform:`scale(${k}) translateY(${Math.sin(lt*2+o.ph)*7}px)`})});
        lg.upd(lt); if(im)im.upd(lt);
      };
    },
    checklist(c,d,cam){
      const card=el('div','card');css(card,{left:'130px',top:'500px',width:'820px'});
      card.appendChild(el('div','rotulo',c.titulo||'CHECKLIST'));
      const itens=(c.itens||[]).map((t,i)=>{const it=el('div','item');const cx=el('div','caixa','');it.appendChild(cx);it.appendChild(el('span','',t));card.appendChild(it);
        const tt=.6+i*((d*.7-.6)/Math.max((c.itens||[]).length,1));ev(tt,'check');return {it,cx,t:tt}});
      cam.appendChild(card); ev(.1,'whoosh');
      const lg=legenda(c.frase||'',.3,d*.8,1110); cam.appendChild(lg.el);
      return lt=>{const a=E.out(prog(lt,0,.5));
        css(card,{opacity:String(a),transform:`perspective(1600px) translateY(${(1-a)*60+Math.sin(lt*2)*5}px) rotateY(${12-12*a+4}deg)`});
        itens.forEach(o=>{const on=lt>=o.t;o.cx.className='caixa'+(on?' ok':'');o.cx.textContent=on?'✓':'';
          const k=E.back(prog(lt,o.t,.3));o.cx.style.transform=`scale(${on?.8+.2*k:1})`;o.it.style.opacity=String(clamp((lt-.2)/.3))});
        lg.upd(lt)};
    },
    contador(c,d,cam){
      const box=el('div');css(box,{position:'absolute',left:'110px',right:'110px',top:'560px',textAlign:'center'});
      box.appendChild(el('div','rotulo',c.rotulo||'TEMPO DE EDIÇÃO'));
      const num=el('div','numero');box.appendChild(num);
      const antes=c.antes?el('div','',c.antes):null; if(antes){css(antes,{fontSize:'36px',color:'var(--muted)'});box.appendChild(antes)}
      const bar=el('div','barra');css(bar,{margin:'70px auto 0',width:'780px'});const fill=el('i');bar.appendChild(fill);box.appendChild(bar);
      const leg=el('div','',c.legenda||'');css(leg,{fontSize:'30px',marginTop:'22px',color:'var(--brand-light)',fontWeight:'600',letterSpacing:'3px'});box.appendChild(leg);
      cam.appendChild(box); ev(.1,'whoosh'); ev(.4,'riser-curto');
      const de=c.de||0, ate=c.ate||100, fmt=c.formato||'numero';
      const f=v=>{if(fmt==='timecode'){const s=Math.round(v),z=x=>String(x).padStart(2,'0');return z(Math.floor(s/3600))+':'+z(Math.floor(s%3600/60))+':'+z(s%60)}
        return Math.round(v).toLocaleString('pt-BR')+(c.sufixo||'')};
      const lg=legenda(c.frase||'',.3,d*.8,1190); cam.appendChild(lg.el);
      return lt=>{const k=E.io(prog(lt,.3,Math.min(1.6,d*.6)));num.innerHTML=f(de+(ate-de)*k).replace(/(\d+)/,'<span class="grad">$1</span>');
        fill.style.width=(k*(c.barra||100))+'%';box.style.opacity=String(clamp(lt/.3));lg.upd(lt)};
    },
    fluxo(c,d,cam){
      const passos=c.passos||['Roteiro','Corte','Cor','Legenda','Export'];
      const nos=passos.map((p,i)=>{const n=el('div','no',`<span class="n">${i+1}</span><span>${p}</span>`);n.style.top=(400+i*148)+'px';cam.appendChild(n);
        const t=.3+i*((d*.75-.3)/passos.length);ev(t,'pop');return {n,t}});
      const ligas=passos.slice(1).map((_,i)=>{const l=el('div','liga');css(l,{top:(512+i*148)+'px',height:'36px'});cam.insertBefore(l,cam.firstChild);return l});
      const lg=legenda(c.frase||'',.3,d*.8,1150); cam.appendChild(lg.el);
      return lt=>{nos.forEach((o,i)=>{const k=E.back(prog(lt,o.t,.35));o.n.className='no'+(lt>=o.t?' on':'');css(o.n,{opacity:String(clamp(k)),transform:`translateX(${(1-clamp(k))*-60}px) scale(${.9+.1*clamp(k)})`})});
        ligas.forEach((l,i)=>l.style.transform=`scaleY(${E.out(prog(lt,nos[i+1].t-.15,.2))})`);lg.upd(lt)};
    },
    branca(c,d,cam,cena){
      cena.classList.add('branca'); ev(-.5,'riser'); ev(0,'flash');
      const lg=legenda(c.frase||'',.15,d*.55,730); lg.el.style.fontSize='74px'; cam.appendChild(lg.el);
      const im=c.impacto?impacto(c.impacto,d*.5,960,c.impactoTamanho||210):null; if(im)cam.appendChild(im.el);
      return lt=>{lg.upd(lt,true); if(im)im.upd(lt)};
    },
    cta(c,d,cam){
      const head=el('div','',c.titulo||'comenta');css(head,{position:'absolute',left:0,right:0,top:'600px',textAlign:'center',fontSize:'72px',fontWeight:'600'});
      const pal=c.palavra||'EDITEI';
      const box=el('div','comentario');box.style.top='710px';const txt=el('span');const cur=el('i','cursor');box.appendChild(txt);box.appendChild(cur);
      const dm=el('div','dm',`<div class="av"></div><div><b>${c.remetente||'@raphasantos.ia'}</b><span>${c.mensagem||'te mandei o link no direct 👀'}</span></div>`);dm.style.top='930px';
      cam.appendChild(head);cam.appendChild(box);cam.appendChild(dm);
      const t0=.5, tl=.09; for(let i=0;i<pal.length;i++)ev(t0+i*tl,'tecla');
      const tdm=t0+pal.length*tl+.6; ev(tdm,'ding');
      const lg=legenda(c.frase||'',.3,d*.8,1240); cam.appendChild(lg.el);
      return lt=>{head.style.opacity=String(clamp(lt/.3));
        const nch=clamp(Math.floor((lt-t0)/tl)+1,0,pal.length);txt.innerHTML=nch?`<span class="grad">${pal.slice(0,nch)}</span>`:'';
        cur.style.opacity=(Math.floor(lt*2.4)%2)?'0':'1';
        const k=E.back(prog(lt,tdm,.45));css(dm,{opacity:String(clamp(k*1.4)),transform:`translateY(${(1-k)*80}px)`});lg.upd(lt)};
    },
    assinatura(c,d,cam){
      const box=el('div');css(box,{position:'absolute',left:'110px',right:'110px',top:'660px',textAlign:'center'});
      const r=el('div','rotulo',c.arquivo?('EXPORTANDO · '+c.arquivo):'EXPORTANDO · reel_final.mp4');
      const bar=el('div','barra');css(bar,{margin:'30px auto 0',width:'820px',height:'22px'});const fill=el('i');bar.appendChild(fill);
      const pct=el('div','');css(pct,{fontSize:'30px',color:'var(--brand-light)',fontWeight:'600',marginTop:'14px'});
      let logo;
      if(c.logo){logo=el('img');logo.src=c.logo;css(logo,{width:'860px',marginTop:'130px',mixBlendMode:'screen'})}
      else{const m=c.marca||'editei.ia';const k=m.lastIndexOf('.');const a=k>0?m.slice(0,k):m,b=k>0?m.slice(k):'';
        logo=el('div','',`<div class="logo-txt">${a}<span class="ia">${b}</span></div><div class="logo-sub">${(c.sub||'EDIÇÃO + IA').replace('+','<span class="grad">+</span>')}</div>`);logo.style.marginTop='130px'}
      [r,bar,pct,logo].forEach(x=>box.appendChild(x));cam.appendChild(box);
      const tf=Math.min(1.1,d*.45); ev(tf,'impacto'); ev(.05,'whoosh');
      return lt=>{const k=E.io(prog(lt,.1,tf-.1));fill.style.width=(k*100)+'%';pct.textContent=Math.round(k*100)+'%';
        const a=E.expo(prog(lt,tf,.5));css(logo,{opacity:String(a),transform:`scale(${1.12-.12*a})`,filter:`blur(${(1-a)*14}px)`})};
    },
  };

  // ---------- montagem ----------
  let t=0; const cenas=[];
  (R.cenas||[]).forEach((c,i)=>{
    const d=c.dur||3; const cena=el('div','cena'); const cam=el('div','cam'); cena.appendChild(cam); palco.insertBefore(cena,playhead);
    OFF=t; CUR=c; const upd=(CENAS[c.tipo]||CENAS.abertura)(c,d,cam,cena); OFF=0; CUR=null;
    const isBranca=c.tipo==='branca';
    cenas.push({ini:t,d,cena,cam,upd,isBranca,c});
    if(i>0) ev(t-.08,'whoosh');
    t+=d;
  });
  const DURACAO=t;

  function seek(T){
    T=clamp(T,0,DURACAO-1/FPS);
    let branca=false;
    cenas.forEach((s,i)=>{
      const lt=T-s.ini, vis = lt>=-0.001 && lt < s.d + (i<cenas.length-1?TRANS:0);
      s.cena.style.display=vis?'block':'none'; if(!vis)return;
      if(s.isBranca && lt<s.d)branca=true;
      // câmera: zoom contínuo 100 -> 108% e deriva lenta
      const z=1+.08*clamp(lt/s.d); s.cam.style.transform=`scale(${z}) translateX(${Math.sin((s.ini+lt)*.4)*6}px)`;
      // entrada e saída
      const ein=E.out(clamp(lt/TRANS)), sai=clamp((lt-s.d)/TRANS);
      const blur=(1-ein)*14+sai*26, op=Math.min(ein, 1-sai);
      css(s.cena,{opacity:String(i===0?Math.max(op,lt<.05?1:op):op),filter:blur>.1?`blur(${blur}px)`:'none',transform:`translateX(${-sai*140}px)`});
      s.upd(Math.max(lt,0));
    });
    // piso desliza e some na cena branca
    piso.style.display=branca?'none':'block';
    pisoClipes.forEach(([c,x,i])=>c.style.transform=`translateX(${-((T*38*(1+i*.15))%200)}px)`);
    // playhead nas passagens
    let ph=null; cenas.forEach((s,i)=>{if(i===0)return;const k=(T-(s.ini-TRANS*.5))/TRANS;if(k>=0&&k<=1)ph=k});
    if(ph!==null){playhead.style.display='block';playhead.style.left=(-60+ph*(W+120))+'px'}else playhead.style.display='none';
    // flash na entrada e saída da cena branca
    let fl=0; cenas.forEach(s=>{if(!s.isBranca)return;[s.ini,s.ini+s.d].forEach(b=>{const dd=Math.abs(T-b);if(dd<1/FPS*1.5)fl=1})});
    flash.style.opacity=String(fl);
  }

  EVENTOS.sort((a,b)=>a.t-b.t);
  window.EVENTOS=EVENTOS.filter(e=>e.t>=0&&e.t<DURACAO);
  window.seek=seek; window.DURACAO=DURACAO; window.FPS=FPS;
  seek(0);
  if(!window.RENDER){const t0=performance.now();const loop=()=>{seek(((performance.now()-t0)/1000)%DURACAO);requestAnimationFrame(loop)};loop()}
})();
