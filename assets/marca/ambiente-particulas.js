/* ==========================================================================
   MÉTODO CAPTA+ · v2.7 · AMBIENTE LÍQUIDO — UMA CENA POR SEÇÃO
   --------------------------------------------------------------------------
   Cada seção escura (e as duas claras) tem uma cena própria, escolhida pelo
   que ela DIZ — não por variedade decorativa:

     parceiros     -> REDE       filamentos finos que se cruzam (quem caminha junto)
     destaques     -> CAMADAS    estratos que deslizam (conteúdo chegando)
     decisao-mapa  -> FLUXO      massa líquida aberta (as 5 perguntas em aberto)
     problema      -> PAPEL      tinta diluída no claro (o diagnóstico)
     comparativo   -> CORRENTES  dois fluxos em sentido oposto (dois caminhos)
     capta         -> PULSO      ondas concêntricas (as seis batidas)
     publico       -> CAMADAS    colunas verticais (quem é / quem não é)
     riscos        -> MARÉ       massa funda, lenta e pesada (o custo de errar)
     evidencias    -> PAPEL      variante mais calma (prova documental)
     faq           -> FLUXO      quase parado (pergunta e resposta)
     decisao       -> FUNIL      tudo converge para o centro (o próximo passo)
     contato       -> FUNIL      ao contrário: a mensagem sai (abertura)

   O chassi não mudou: UM canvas reparentado entre as seções, paleta LIDA do
   CSS (nenhum hex novo), pausa fora da tela/aba oculta, ~30fps, fallback
   silencioso. `prefers-reduced-motion` e o botão "Ativar movimento" mandam.

   Buffer de propósito baixo (~80 px de largura) ampliado pelo CSS: é o que
   paga o custo do ruído por pixel (medido: 0,56 ms/quadro no pior caso).
   ========================================================================== */

const CENAS = {
  'fm-parceiros': { tipo: 'rede', esc: 1.15, fluxo: 0.50, amp: 0.46, warp: 1.7, arrasto: 0.030, cor: 'fio' },
  'fm-destaques': { tipo: 'camadas', eixo: 'y', esc: 1.20, fluxo: 0.70, amp: 0.46, warp: 2.0, arrasto: 0.070 },
  'fm-decisao-mapa': { tipo: 'fluxo', esc: 1.00, fluxo: 0.70, amp: 0.38, warp: 1.8, arrasto: 0.050 },
  'fm-problema': { tipo: 'papel', esc: 0.90, fluxo: 0.35, amp: 0.17, warp: 1.3, arrasto: 0.030, tema: 'claro' },
  'fm-comparativo': { tipo: 'correntes', esc: 1.10, fluxo: 0.80, amp: 0.42, warp: 1.8, arrasto: 0.050 },
  'fm-capta': { tipo: 'pulso', esc: 1.00, fluxo: 0.90, amp: 0.42, warp: 1.2, arrasto: 0.040, origem: [0.26, 0.55] },
  'fm-publico': { tipo: 'camadas', eixo: 'x', esc: 1.00, fluxo: 0.55, amp: 0.36, warp: 1.5, arrasto: 0.030 },
  'fm-riscos': { tipo: 'mare', esc: 0.78, fluxo: 0.32, amp: 0.44, warp: 2.4, arrasto: 0.020 },
  'fm-evidencias': { tipo: 'papel', esc: 1.10, fluxo: 0.30, amp: 0.15, warp: 1.1, arrasto: 0.020, tema: 'claro' },
  'fm-faq': { tipo: 'fluxo', esc: 0.80, fluxo: 0.40, amp: 0.26, warp: 1.2, arrasto: 0.020 },
  'fm-decisao': { tipo: 'funil', esc: 1.00, fluxo: 1.10, amp: 0.48, warp: 2.0, arrasto: 0.090, dir: -1 },
  'fm-contato': { tipo: 'funil', esc: 0.90, fluxo: 0.70, amp: 0.42, warp: 1.6, arrasto: 0.040, dir: 1 },
};
const CENA_PADRAO = { tipo: 'fluxo', esc: 1.00, fluxo: 0.60, amp: 0.36, warp: 1.5, arrasto: 0.040 };

/* Paleta de reserva — os mesmos tokens oficiais, caso o CSS não responda. */
const RESERVA = {
  medio: [6, 122, 114],   // --fm-teal-2  #067a72
  claro: [10, 188, 176],  // --fm-teal    #0ABCB0
  alto: [127, 227, 216],  // --fm-green-2 #7fe3d8
};

function lerCor(txt, reserva) {
  const t = String(txt || '').trim();
  if (!t) return reserva;
  let m = /^#?([0-9a-f]{6})$/i.exec(t.replace('#', ''));
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(t);
  if (m) return [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])];
  return reserva;
}

const suave = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function iniciarAmbiente(secoes, opts) {
  const alvos = (secoes && secoes.nodeType ? [secoes] : Array.prototype.slice.call(secoes || []))
    .filter((s) => s && s.nodeType === 1);
  if (!alvos.length) return null;

  /* O orquestrador já barra reduced-motion, mas o módulo não confia nisso:
     se alguém o importar por conta própria, o contrato continua valendo. */
  const reduz = window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const optIn = document.documentElement.classList.contains('fm-movimento');
  if (reduz && !optIn) return null;

  const lite = !!(opts && opts.lite);
  const canvas = document.createElement('canvas');
  canvas.className = 'fm-ambiente-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  alvos.forEach((s) => s.classList.add('fm-ambiente-host'));

  let host = null;
  let bw = 0;
  let bh = 0;
  let img = null;
  let borda = null;
  let paleta = { medio: RESERVA.medio, claro: RESERVA.claro, alto: RESERVA.alto };
  let alvo = CENA_PADRAO;
  const atual = Object.assign({}, CENA_PADRAO);

  let vivo = true;
  let visivel = false;
  let rodando = false;
  let ultimoY = window.scrollY || window.pageYOffset || 0;
  let fase = 0;
  let antes = 0;
  let peso = 0;             // 0→1 após trocar de casa: evita o "corte seco"

  /* --- tabela de ruído: 64x64 valores FIXOS (sem hash por pixel) ----------
     Fixa de propósito: um PRNG semeado garante que a cena seja a mesma em toda
     visita. Com Math.random, um visitante veria uma composição densa e outro
     quase nada — e o QA não seria reproduzível. --------------------------- */
  const LADO = 64;
  const TAB = new Float32Array(LADO * LADO);
  (function semear() {
    let s = 0x9e3779b9;
    for (let i = 0; i < TAB.length; i++) {
      s |= 0; s = (s + 0x6d2b79f5) | 0;
      let r = Math.imul(s ^ (s >>> 15), 1 | s);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      TAB[i] = ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    }
  })();

  function valor(x, y) {
    return TAB[((y & 63) << 6) | (x & 63)];
  }

  function ruido(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = valor(xi, yi);
    const b = valor(xi + 1, yi);
    const c = valor(xi, yi + 1);
    const d = valor(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function fbm(x, y) {
    return 0.64 * ruido(x, y) + 0.36 * ruido(x * 2.07 + 13.1, y * 2.07 + 7.7);
  }

  /* --------------------------------------------------------------------------
     O CATÁLOGO DE CENAS
     Cada cena recebe coordenadas normalizadas (0..1), a fase do tempo e a
     proporção do buffer (para o ruído não esticar), e devolve DENSIDADE 0..1.
     -------------------------------------------------------------------------- */
  function densidade(xn, yn, p, asp, f) {
    const esc = p.esc;
    const X = xn * 11 * esc;
    const Y = yn * 11 * esc * asp;
    const tx = f * 0.28;
    const ty = f * 0.21;
    let n;
    let d;

    switch (p.tipo) {
      /* REDE — filamentos: cristas finas de um campo dobrado, só em algumas
         regiões (o resto fica vazio): lê como fios que ligam pontos. */
      case 'rede': {
        const q = fbm(X * 0.7 + tx * 0.6, Y * 0.7 - ty * 0.4);
        n = fbm(X + p.warp * q, Y + p.warp * fbm(X + 9.3 - ty * 0.5, Y + 2.1 + tx * 0.4));
        const crista = 1 - Math.abs(2 * n - 1);
        /* 10ª potência por multiplicação: Math.pow aqui custava 1,4 ms/quadro */
        const c2 = crista * crista;
        const c4 = c2 * c2;
        const c8 = c4 * c4;
        const onde = suave(0.40, 0.66, q);
        d = c8 * c2 * (0.25 + 0.75 * onde);
        break;
      }

      /* CAMADAS — estratos. eixo 'y' = faixas horizontais (conteúdo empilhado);
         eixo 'x' = colunas verticais (perfis lado a lado). */
      case 'camadas': {
        const a = p.eixo === 'x' ? X : Y;
        const b = p.eixo === 'x' ? Y : X;
        const q = fbm(a * 0.55 + tx * 0.5, b * 0.22 - ty * 0.3);
        n = fbm(a * 2.5 + p.warp * 0.5 * q, b * 0.28 + tx * 0.12);
        d = suave(0.28, 0.78, n);
        break;
      }

      /* FLUXO — a massa líquida original: domain warping largo. */
      case 'fluxo': {
        const q1 = fbm(X + tx, Y - ty);
        const q2 = fbm(X + 5.2 - ty * 1.3, Y + 1.3 + tx * 1.1);
        n = fbm(X + p.warp * q1, Y + p.warp * q2);
        d = suave(0.31, 0.83, n);
        break;
      }

      /* CORRENTES — dois fluxos em sentido oposto, separados por uma emenda
         ondulada: os dois caminhos do comparativo se encontrando no meio. */
      case 'correntes': {
        const emenda = 0.5 + 0.10 * (fbm(X * 0.30 + 2.7, Y * 0.30 + 5.1) - 0.5) * 2;
        const dir = xn < emenda ? 1 : -1;
        n = fbm(X * 0.9 + tx * dir, Y * 0.72 - ty * dir + 3.3 * dir);
        const perto = 1 - suave(0, 0.055, Math.abs(xn - emenda));   // a linha de encontro
        d = suave(0.30, 0.80, n) * (0.75 + 0.35 * perto) + 0.45 * perto;
        d = d > 1 ? 1 : d;
        break;
      }

      /* PULSO — anéis concêntricos deformados: as batidas do método. */
      case 'pulso': {
        const ox = p.origem ? p.origem[0] : 0.5;
        const oy = p.origem ? p.origem[1] : 0.5;
        const dx = xn - ox;
        const dy = (yn - oy) * asp;
        const r = Math.sqrt(dx * dx + dy * dy) + 1e-4;
        const onda = r * 34 - f * 1.7;
        const desvio = fbm(X * 0.55 + tx * 0.3, Y * 0.55 - ty * 0.3) * 1.6;
        const s = 0.5 + 0.5 * Math.sin((onda + desvio) * (Math.PI / 2));
        d = Math.pow(suave(0.52, 1.0, s), 2) * (1 - 0.55 * suave(0.20, 0.72, r));
        break;
      }

      /* MARÉ — massa funda: baixa frequência, deformação alta, lenta e pesada. */
      case 'mare': {
        const q1 = fbm(X * 0.55 + tx * 0.5, Y * 0.55 - ty * 0.35);
        const q2 = fbm(X * 0.55 + 7.7 - ty * 0.4, Y * 0.55 + 3.1 + tx * 0.3);
        n = fbm(X * 0.62 + p.warp * q1, Y * 0.62 + p.warp * q2 + 0.7 * Math.sin(Y * 0.6 + f * 0.22));
        d = suave(0.26, 0.80, n);
        break;
      }

      /* FUNIL — converge (dir<0) ou abre (dir>0), em espiral, para/do centro. */
      case 'funil': {
        const dx = xn - 0.5;
        const dy = (yn - 0.5) * asp;
        const r = Math.sqrt(dx * dx + dy * dy) + 1e-4;
        const ang = Math.atan2(dy, dx);
        const dir = p.dir || -1;
        /* o ângulo só entra longe do centro: no centro, o atan2 salta de π para
           -π e desenharia uma costura horizontal no meio da cena. */
        const pesoAng = suave(0.03, 0.20, r);
        n = fbm((r * 9 - f * 0.9 * dir), ang * 1.5 * pesoAng + f * 0.10);
        d = suave(0.28, 0.80, n);
        /* convergir = massa no centro; abrir = massa na borda */
        d *= 0.35 + 0.95 * (dir < 0 ? (1 - suave(0.02, 0.55, r)) : suave(0.02, 0.55, r));
        break;
      }

      /* PAPEL — tinta diluída, sem contraste: a versão clara das mesmas massas. */
      default: {
        const q = fbm(X * 0.6 + tx * 0.5, Y * 0.6 - ty * 0.4);
        n = fbm(X * 0.8 + 1.4 * q, Y * 0.8 + 1.4 * q + 5.5);
        d = suave(0.40, 0.88, n);
        break;
      }
    }
    return d < 0 ? 0 : (d > 1 ? 1 : d);
  }

  /* --- medida / paleta / cena --------------------------------------------- */
  function medir() {
    const w = (host && host.clientWidth) || 900;
    const h = (host && host.clientHeight) || 420;
    bw = Math.max(36, Math.min(110, Math.round(w / 18)));
    bh = Math.max(24, Math.round(bw * h / w));
    canvas.width = bw;
    canvas.height = bh;
    img = ctx.createImageData(bw, bh);

    /* Borda: o canvas é retangular, o campo não. Sem esta máscara aparece a
       emenda do retângulo no topo/rodapé da seção. */
    borda = new Float32Array(bw * bh);
    const mx = Math.max(4, bw * 0.13);
    const my = Math.max(6, bh * 0.20);
    for (let y = 0; y < bh; y++) {
      const fy = suave(0, my, y) * suave(0, my, bh - 1 - y);
      for (let x = 0; x < bw; x++) {
        borda[y * bw + x] = fy * suave(0, mx, x) * suave(0, mx, bw - 1 - x);
      }
    }
  }

  function lerPaleta(s) {
    const cs = window.getComputedStyle(s);
    const p = (n, r) => lerCor(cs.getPropertyValue(n), r);
    paleta = {
      medio: p('--fm-teal-2', lerCor(cs.getPropertyValue('--mc-teal-2'), RESERVA.medio)),
      claro: p('--fm-teal', lerCor(cs.getPropertyValue('--mc-teal'), RESERVA.claro)),
      alto: p('--fm-green-2', lerCor(cs.getPropertyValue('--mc-teal-light'), RESERVA.alto)),
    };
  }

  function cenaDe(s) {
    return (s && CENAS[s.id]) || CENA_PADRAO;
  }

  function hospedar(s) {
    if (!s || s === host) return;
    const mudouTipo = !host || cenaDe(s).tipo !== alvo.tipo;
    host = s;
    s.insertBefore(canvas, s.firstChild);
    medir();
    lerPaleta(s);
    alvo = cenaDe(s);
    if (mudouTipo) peso = 0;
    if (ro) { ro.disconnect(); ro.observe(s); }
  }

  /* qual seção hospeda agora: a que está em cena, mais perto do centro da tela */
  function escolher() {
    const vh = window.innerHeight || 800;
    let melhor = null;
    let dist = Infinity;
    for (let i = 0; i < alvos.length; i++) {
      const r = alvos[i].getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= vh) continue;
      const d = Math.abs((r.top + r.bottom) / 2 - vh / 2);
      if (d < dist) { dist = d; melhor = alvos[i]; }
    }
    return melhor;
  }

  /* --- desenho ------------------------------------------------------------- */
  function desenhar(ts) {
    if (!vivo) return;
    if (!visivel || document.hidden) { rodando = false; return; }
    rodando = true;
    requestAnimationFrame(desenhar);
    if (!antes) antes = ts;
    const dt = Math.min(0.05, (ts - antes) / 1000) || 0.016;
    antes = ts;

    /* ~30fps no desktop, ~20fps no toque: o campo é lento, não precisa mais */
    if ((ts | 0) % (lite ? 3 : 2)) return;

    const y = window.scrollY || window.pageYOffset || 0;
    const dy = y - ultimoY;
    ultimoY = y;

    /* transição suave entre cenas (~0,5s) — o "derreter" ao trocar de seção */
    const k = 1 - Math.pow(0.001, dt);
    for (const c in alvo) {
      if (typeof alvo[c] === 'number') atual[c] += (alvo[c] - atual[c]) * k;
    }
    if (peso < 1) peso = Math.min(1, peso + dt * 2.6);

    /* a rolagem empurra a fase: o líquido é puxado pelo dedo/roda */
    fase += dt * atual.fluxo * 0.55 + dy * atual.arrasto * 0.02;

    const px = img.data;
    const asp = bh / bw;
    const amp = atual.amp * peso;
    const temaClaro = alvo.tema === 'claro';
    const corFio = alvo.cor === 'fio';
    const [mr, mg, mb] = paleta.medio;
    const [cr, cg, cb] = paleta.claro;
    const [ar, ag, ab] = paleta.alto;

    let i = 0;
    for (let y2 = 0; y2 < bh; y2++) {
      const yn = y2 / bh;
      for (let x2 = 0; x2 < bw; x2++, i += 4) {
        const d = densidade(x2 / bw, yn, alvo, asp, fase);
        const b = borda[i >> 2];
        if (d <= 0.001 || b <= 0.001) {
          px[i + 3] = 0;
          continue;
        }

        let r;
        let g;
        let bl;
        let a;

        if (temaClaro) {
          /* papel: uma cor só, alfa baixo — tinta, não brilho */
          r = mr; g = mg; bl = mb;
          a = d * b * amp;
        } else if (corFio) {
          /* rede: o fio acende no claro e só o núcleo chega ao verde-claro */
          const m = suave(0.35, 1, d);
          r = cr + (ar - cr) * m;
          g = cg + (ag - cg) * m;
          bl = cb + (ab - cb) * m;
          a = d * b * amp * 0.72;
        } else {
          /* massa: grafite-teal na borda, teal no miolo */
          r = mr + (cr - mr) * d;
          g = mg + (cg - mg) * d;
          bl = mb + (cb - mb) * d;
          /* O cume recebe MENOS alfa: brilho sem opacidade. Sem isso, uma
             crista de #7fe3d8 sob o parágrafo cai para ~2:1 de contraste. */
          const hi = d > 0.82 ? (d - 0.82) / 0.18 : 0;
          if (hi) {
            const h = hi * 0.5;
            r += (ar - r) * h;
            g += (ag - g) * h;
            bl += (ab - bl) * h;
          }
          a = d * b * amp * (1 - 0.45 * hi);
        }

        px[i] = r;
        px[i + 1] = g;
        px[i + 2] = bl;
        px[i + 3] = a * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function acordar() {
    hospedar(escolher());
    const antesVis = visivel;
    visivel = !!host;
    if (visivel && (!antesVis || !rodando)) {
      antes = 0;
      requestAnimationFrame(desenhar);
    }
  }

  const obs = ('IntersectionObserver' in window)
    ? new IntersectionObserver(acordar, { threshold: 0.02 })
    : null;
  if (obs) alvos.forEach((s) => obs.observe(s));

  const aoVis = () => {
    if (!document.hidden && visivel) {
      antes = 0;
      requestAnimationFrame(desenhar);
    }
  };
  document.addEventListener('visibilitychange', aoVis);

  const redim = () => { if (visivel) medir(); };
  const ro = ('ResizeObserver' in window) ? new ResizeObserver(redim) : null;
  window.addEventListener('resize', redim, { passive: true });

  acordar();

  return {
    destroy() {
      vivo = false;
      if (obs) obs.disconnect();
      if (ro) ro.disconnect();
      document.removeEventListener('visibilitychange', aoVis);
      window.removeEventListener('resize', redim);
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      alvos.forEach((s) => s.classList.remove('fm-ambiente-host'));
    },
  };
}
