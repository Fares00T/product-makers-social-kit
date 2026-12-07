/* Algerian Product Makers social kit: change the words and photos of an animation, post, story or banner right on this page,
   and download it (animations as MP4, the rest as PNG). Works when index.html is opened straight from the folder (file://),
   offline, with no HyperFrames and no server. Animation data: editor/data.js (made by social-source/kit_editor.py). */
(() => {
  'use strict';
  const EDITABLE = ['logo-sting', 'event-announcement', 'countdown-story', 'product-tip', 'myth-fact', 'join-reel',
    'quote-card', 'big-news', 'number-count', 'question-post', 'event-wrap-up', 'greeting', 'coming-soon',
    'name-tag-overlay', 'end-card', 'speaker-announcement', 'event-agenda', 'this-or-that', 'tool-of-the-week',
    'book-pick', 'member-spotlight', 'opportunity', 'call-for-speakers', 'do-dont', 'how-to-steps', 'word-of-the-week',
    'live-now', 'reminder-tomorrow', 'registrations-open', 'sold-out', 'event-in-numbers', 'weekly-challenge',
    'thanks-partners', 'hot-take', 'replay-available'];
  const FPS = 30;
  const KEY = 'pm-kit-edit:';
  const PHOTO_KEY = 'pm-kit-photos:';
  const CLEAR_BG = [['#00B140', 'Green screen'], ['#1648C9', 'Blue'], ['#0C1A2E', 'Night ink']];
  const ICON = {
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 6l4 4"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>'
  };

  // The words next to the logo mark: the small line ("ALGERIAN", above) and the name ("Product Makers"). One setting for
  // the whole kit: changing it changes the logo everywhere. Until it is changed, every design keeps the original drawn
  // logo. After, the words are drawn the same way as the logo files: letter shapes from the logo's own fonts (Readex Pro
  // Bold for the name, IBM Plex Mono Medium for the small line, in DATA.glyphs), at the same size, spacing and kerning. Letters the table doesn't have (Arabic, for
  // example) fall back to live text in the same fonts.
  const BRAND_KEY = 'pm-kit-brand';
  const BRAND_DEF = { name: 'Product Makers', sub: 'ALGERIAN' };
  const LOGO_FILL = { white: ['#FFFFFF', '#F4A51C', '#FFFFFF', '#FFFFFF'], color: ['#1648C9', '#F4A51C', '#0C1A2E', '#1648C9'], saffron: ['#0C1A2E', '#0C1A2E', '#0C1A2E', '#0C1A2E'] };   // mark, centre, name, small line (saffron grounds use the black logo)
  const SVGNS = 'http://www.w3.org/2000/svg';
  const LOGO_LS = { name: -0.02, sub: 0.32 };             // letter-spacing, in em
  const LOGO_FONT = { name: ["'Readex Pro', 'Plex Arabic', sans-serif", 700], sub: ["'Plex Mono', 'Plex Arabic', monospace", 500] };
  const RTL = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
  function getBrand() {
    let b = {};
    try { b = JSON.parse(localStorage.getItem(BRAND_KEY) || '{}'); } catch (_) {}
    return { name: typeof b.name === 'string' ? b.name : BRAND_DEF.name, sub: typeof b.sub === 'string' ? b.sub : BRAND_DEF.sub };
  }
  function brandChanged(b) { return b.name !== BRAND_DEF.name || b.sub !== BRAND_DEF.sub; }
  function setBrand(b) {
    try { if (brandChanged(b)) localStorage.setItem(BRAND_KEY, JSON.stringify(b)); else localStorage.removeItem(BRAND_KEY); } catch (_) {}
  }
  const escXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  // one line of the logo as letter shapes, starting at x = 0 on the baseline; null when a letter is missing
  function lineShapes(text, kind, size) {
    const T = DATA.glyphs[kind], chars = [...text];
    if (chars.some(c => !T.g[c])) return null;
    const s = size / T.upm, ls = LOGO_LS[kind] * size, sc = s.toFixed(5);
    let x = 0, html = '';
    chars.forEach((c, i) => {
      const [adv, d] = T.g[c];
      if (d) html += `<path transform="translate(${x.toFixed(2)} 0.00) scale(${sc} -${sc})" d="${d}"/>`;
      x += (adv + (T.k[c + (chars[i + 1] || '')] || 0)) * s + (i < chars.length - 1 ? ls : 0);
    });
    return { html, w: x };
  }
  // the same line as live text (for letters the shape table doesn't have)
  function lineText(text, kind, size) {
    const [fam, wt] = LOGO_FONT[kind];
    const ls = RTL.test(text) ? 0 : LOGO_LS[kind] * size;
    return { html: `<text class="pm-${kind === 'name' ? 'ln' : 'ls'}" x="0" y="0" font-family="${escXml(fam)}" font-weight="${wt}" font-size="${size}" letter-spacing="${ls.toFixed(2)}" style="font-synthesis:none">${escXml(text)}</text>`,
      font: `${wt} ${size}px ${fam}`, ls };
  }
  // the small line and the name of the horizontal lockup (logo box 525.2 × 100), each in a <g>; long lines shrink to maxW.
  // c = { name: fill, sub: fill, subOp: opacity or null }
  function lockupWords(d, b, c, maxW) {
    let live = false;
    const out = [['sub', b.sub, 126, 32, 17, c.subOp, c.sub], ['name', b.name, 124, 80, 52, null, c.name]].map(([kind, text, x, y, size, op, fill]) => {
      const g = d.createElementNS(SVGNS, 'g');
      g.setAttribute('fill', fill);
      if (op) g.setAttribute('opacity', op);
      const sh = lineShapes(text, kind, size);
      if (sh) {
        const k = sh.w > maxW ? maxW / sh.w : 1;
        g.setAttribute('transform', `translate(${x} ${y})` + (k < 1 ? ` scale(${k.toFixed(4)})` : ''));
        g.innerHTML = sh.html;
      } else {
        live = true;
        g.setAttribute('transform', `translate(${x} ${y})`);
        g.innerHTML = lineText(text, kind, size).html;
      }
      return g;
    });
    return { groups: out, live };
  }
  // live text only: long lines shrink so they stay inside the logo's box
  const LOGO_FIT = 'document.fonts.ready.then(function () { document.querySelectorAll("text.pm-ln, text.pm-ls").forEach(function (t) {' +
    ' var max = 401, L = t.getComputedTextLength(); if (L > max) t.parentNode.setAttribute("transform", t.parentNode.getAttribute("transform") + " scale(" + (max / L).toFixed(4) + ")"); }); });';
  function applyBrand(d) {
    const b = getBrand();
    if (!brandChanged(b)) return;
    let live = false;
    // animations: the logo is an inline SVG with the words in <g id="…-word">
    d.querySelectorAll('svg.logo g[id$="-word"]').forEach(g => {
      const gs = [...g.querySelectorAll('g[fill]')];       // the small line first, then the name
      const fill = i => (gs[i] && gs[i].getAttribute('fill')) || '#FFFFFF';
      const w = lockupWords(d, b, { sub: fill(0), name: fill(gs.length - 1), subOp: gs[0] && gs[0].getAttribute('opacity') }, 401);
      live = live || w.live;
      g.textContent = '';
      w.groups.forEach(x => g.appendChild(x));
    });
    // posts, stories and banners: the logo is an <img>; draw it inline instead, at the same size
    d.querySelectorAll('img[src*="assets/brand/logo-horizontal-"]').forEach(img => {
      const src = img.getAttribute('src'), variant = /-color\.svg/.test(src) ? 'color' : /-saffron\.svg/.test(src) ? 'saffron' : 'white';
      const [mark, dot, word, sub] = LOGO_FILL[variant];
      const svg = d.createElementNS(SVGNS, 'svg');
      svg.setAttribute('viewBox', '0 0 525.2 100');
      if (img.getAttribute('class')) svg.setAttribute('class', img.getAttribute('class'));
      svg.setAttribute('style', (img.getAttribute('style') || '') + ';overflow:visible;aspect-ratio:525.2/100');
      svg.innerHTML = `<rect x="21" y="21" width="58" height="58" rx="6" fill="${mark}"/><rect x="21" y="21" width="58" height="58" rx="6" fill="${mark}" transform="rotate(45 50 50)"/>` +
        `<rect x="39" y="39" width="22" height="22" rx="3" fill="${dot}" transform="rotate(45 50 50)"/>`;
      const w = lockupWords(d, b, { name: word, sub, subOp: variant === 'saffron' ? '.72' : null }, 401);
      live = live || w.live;
      w.groups.forEach(x => svg.appendChild(x));
      img.replaceWith(svg);
    });
    if (!live) return;
    const css = d.createElement('style');
    css.textContent = "@font-face { font-family: 'Plex Mono'; font-weight: 500; src: url('assets/fonts/plex-mono-500.woff2') format('woff2'); }" +
      "@font-face { font-family: 'Plex Arabic'; font-weight: 500; src: url('assets/fonts/plex-arabic-500.woff2') format('woff2'); }";
    d.head.appendChild(css);
    const sc = d.createElement('script'); sc.textContent = LOGO_FIT; d.body.appendChild(sc);
  }
  const hasLogo = comp => /class="logo"|assets\/brand\/logo-horizontal-/.test(comp.html);

  // ------------------------------------------------------------------ the logo editor (Logo pack)
  // One logo on its own: type the words, pick a version, download SVG (shapes, like the logo files) or PNG.
  const LOGOS = [['horizontal-color', 'Horizontal · colour', '#FFFFFF'], ['horizontal-white', 'Horizontal · white', '#1648C9'],
    ['horizontal-black', 'Horizontal · black', '#F4A51C'], ['stacked-color', 'Stacked · colour', '#FFFFFF'], ['stacked-white', 'Stacked · white', '#0C1A2E']];
  let lg = null;
  let fontsLoaded = null;
  function logoFonts() {           // the fonts, for measuring live text in this page
    if (!fontsLoaded) {
      const add = (fam, key, weight) => { const f = new FontFace(fam, `url(${DATA.assets[key]})`, { weight }); document.fonts.add(f); return f.load(); };
      fontsLoaded = Promise.all([add('Readex Pro', 'assets/fonts/readex-pro.woff2', '160 700'), add('Plex Mono', 'assets/fonts/plex-mono-500.woff2', '500'),
        add('Plex Arabic', 'assets/fonts/plex-arabic-500.woff2', '500')]).catch(() => {});
    }
    return fontsLoaded;
  }
  let measureCtx = null;
  function measureText(t) {
    measureCtx = measureCtx || document.createElement('canvas').getContext('2d');
    measureCtx.font = t.font;
    measureCtx.letterSpacing = t.ls + 'px';
    return measureCtx.measureText(t.text).width - (t.ls > 0 ? t.ls : 0);
  }
  // the logo file for version v and words b; px = how many pixels per logo unit for width/height (1 for the SVG file)
  function logoFile(v, b, px = 1) {
    const tpl = DATA.logos[v];
    const stacked = v.startsWith('stacked');
    const H = stacked ? 184 : 100;
    if (!brandChanged(b)) {
      const W = +tpl.match(/viewBox="0 0 ([\d.]+)/)[1];
      return { svg: px === 1 ? tpl : tpl.replace(/ width="\d+" height="\d+"/, ` width="${Math.round(W * px)}" height="${Math.round(H * px)}"`), W, H };
    }
    const [mark, , dot, subFill, word] = [...tpl.matchAll(/fill="([^"]+)"/g)].map(m => m[1]);
    const subOp = /opacity="\.72"/.test(tpl) ? ' opacity=".72"' : '';
    const sizes = stacked ? [44, 15] : [52, 17];
    const fonts = new Set();
    const [n, s] = [['name', b.name, sizes[0]], ['sub', b.sub, sizes[1]]].map(([kind, text, size]) => {
      const sh = lineShapes(text, kind, size);
      if (sh) return sh;
      const t = lineText(text, kind, size);
      fonts.add(kind === 'name' ? 'readex' : 'mono'); if (RTL.test(text)) fonts.add('arabic');
      return { html: t.html, w: measureText({ font: t.font, ls: t.ls, text }) };
    });
    let W, pos;
    if (stacked) {
      W = Math.max(n.w, s.w) + 20;
      pos = { mark: ` transform="translate(${((W - 100) / 2).toFixed(3)} 0)"`, s: [(W - s.w) / 2, 128], n: [(W - n.w) / 2, 172] };
    } else {
      W = Math.max(124 + n.w, 126 + s.w) + 4;
      pos = { mark: '', s: [126, 32], n: [124, 80] };
    }
    const FACE = { readex: ['Readex Pro', '160 700', 'readex-pro'], mono: ['Plex Mono', '500', 'plex-mono-500'], arabic: ['Plex Arabic', '500', 'plex-arabic-500'] };
    const css = [...fonts].map(f => `@font-face { font-family: '${FACE[f][0]}'; font-weight: ${FACE[f][1]}; src: url(${DATA.assets[`assets/fonts/${FACE[f][2]}.woff2`]}) format('woff2'); }`).join(' ');
    const t = (p, html) => `transform="translate(${+p[0].toFixed(3)} ${p[1]})">${html}</g>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(1)} ${H}.0" width="${Math.round(W * px)}" height="${Math.round(H * px)}">` +
      `<title>${escXml((b.sub + ' ' + b.name).trim())}</title>${css ? `<defs><style>${css}</style></defs>` : ''}<g${pos.mark}>\n` +
      `    <rect x="21" y="21" width="58" height="58" rx="6" fill="${mark}"/>\n    <rect x="21" y="21" width="58" height="58" rx="6" fill="${mark}" transform="rotate(45 50 50)"/>\n` +
      `    <rect x="39" y="39" width="22" height="22" rx="3" fill="${dot}" transform="rotate(45 50 50)"/></g>\n` +
      `      <g fill="${subFill}"${subOp} ${t(pos.s, s.html)}\n      <g fill="${word}" ${t(pos.n, n.html)}</svg>\n`;
    return { svg, W, H, live: fonts.size > 0 };
  }
  const logoScale = v => v.startsWith('stacked') ? 1600 / 356.1 : 1600 / 525.2;   // the same pixel size as the PNGs in logos/png
  function logoFileName(v, b, ext) {
    const slug = b.name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return (brandChanged(b) ? (slug || 'edited') + '-' : '') + `logo-${v}.${ext}`;
  }
  function saveBlob(blob, file) {
    const a = h('a', { href: URL.createObjectURL(blob), download: file });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 120000);
  }
  async function openLogo(v, opener) {
    if (cur || lg) return;
    document.body.classList.add('pme-wait');
    try { await loadData(); await logoFonts(); } catch (e) { document.body.classList.remove('pme-wait'); alert(e.message); return; }
    document.body.classList.remove('pme-wait');
    lg = { v, opener };
    const back = h('div', { class: 'pme-back' });
    back.innerHTML = `
      <div class="pme pml" role="dialog" aria-modal="true" aria-labelledby="pml-title">
        <div class="pme-stage pml-stage">
          <div class="pml-view"><img class="pml-img" alt="Logo preview" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoFile(v, getBrand()).svg)}"></div>
          <p class="pme-tip">The logo grows to fit the words. <strong>Nothing is cut or squeezed.</strong></p>
        </div>
        <aside class="pme-side">
          <div class="pme-head">
            <div><p class="pme-kick">Edit and download</p><h2 id="pml-title">Logo</h2><p class="pme-size"></p></div>
            <button type="button" class="pme-x" aria-label="Close">${ICON.close}</button>
          </div>
          <div class="pme-scroll">
            <h3>Words</h3>
            <p class="pme-note">The words next to the star. A change here also goes on <b>every</b> design and animation you download from this page.</p>
            <label class="pme-f"><span>Small line, above</span><input type="text" class="pme-ls" dir="auto" spellcheck="false"></label>
            <label class="pme-f"><span>Name</span><input type="text" class="pme-ln" dir="auto" spellcheck="false"></label>
            <h3>Version</h3>
            <p class="pme-note">Colour logo on light grounds, white on blue or ink, black on saffron.</p>
            <div class="pme-chips pml-vars" role="radiogroup" aria-label="Logo version"></div>
          </div>
          <div class="pme-foot">
            <div class="pml-dls">
              <button type="button" class="pme-dl pml-svg">${ICON.down}<span>Download SVG</span></button>
              <button type="button" class="pme-dl pml-png">${ICON.down}<span>Download PNG</span></button>
            </div>
            <p class="pme-note pml-what">SVG for print and design. PNG for everything else: see-through background.</p>
            <p class="pme-msg" role="status"></p>
            <button type="button" class="pme-reset pml-reset">Put back “Algerian Product Makers”</button>
          </div>
        </aside>
      </div>`;
    document.body.appendChild(back);
    lg.el = back;
    const n = $('.pme-ln', back), s = $('.pme-ls', back), reset = $('.pml-reset', back);
    const fill = () => { const b = getBrand(); n.value = b.name; s.value = b.sub; };
    fill();
    const typed = () => { setBrand({ name: n.value, sub: s.value }); drawLogo(); };
    n.addEventListener('input', typed); s.addEventListener('input', typed);
    reset.addEventListener('click', () => { setBrand(BRAND_DEF); fill(); drawLogo(); });
    $('.pml-svg', back).addEventListener('click', () => {
      const b = getBrand();
      saveBlob(new Blob([logoFile(lg.v, b).svg], { type: 'image/svg+xml' }), logoFileName(lg.v, b, 'svg'));
    });
    $('.pml-png', back).addEventListener('click', exportLogoPng);
    $('.pme-x', back).addEventListener('click', closeLogo);
    back.addEventListener('mousedown', e => { if (e.target === back) closeLogo(); });
    back.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); closeLogo(); }
      if (e.key === 'Tab') {
        const els = [...back.querySelectorAll('button, input')].filter(x => x.offsetParent);
        const first = els[0], last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    renderLogoChips();
    drawLogo();
    document.documentElement.classList.add('pme-lock');
    n.focus();
    n.select();
  }
  function renderLogoChips() {
    const box = $('.pml-vars', lg.el);
    box.textContent = '';
    for (const [v, label, ground] of LOGOS) {
      const b = h('button', { type: 'button', class: 'pme-chip', role: 'radio', 'aria-checked': String(v === lg.v) }, `<i style="background:${ground};box-shadow:inset 0 0 0 1px rgba(12,26,46,.18)"></i>${esc(label)}`);
      b.addEventListener('click', () => { lg.v = v; renderLogoChips(); drawLogo(); });
      box.appendChild(b);
    }
  }
  function drawLogo() {
    const b = getBrand();
    const f = logoFile(lg.v, b);
    const view = $('.pml-view', lg.el);
    view.style.background = LOGOS.find(x => x[0] === lg.v)[2];
    view.classList.toggle('stk', lg.v.startsWith('stacked'));
    const img = $('.pml-img', lg.el);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(f.svg);
    const k = logoScale(lg.v);
    $('.pme-size', lg.el).textContent = `${LOGOS.find(x => x[0] === lg.v)[1]} · PNG ${Math.round(f.W * k)} × ${Math.round(f.H * k)} px`;
    $('.pml-reset', lg.el).hidden = !brandChanged(b);
    lg.el.querySelector('.pme-msg').textContent = f.live
      ? 'Some letters are typed in the logo’s fonts instead of drawn. Fine for the PNG and for websites; design apps may show another font in the SVG.' : '';
    markLogoTiles();
  }
  async function exportLogoPng() {
    const b = getBrand(), k = logoScale(lg.v);
    const f = logoFile(lg.v, b, k);
    try {
      const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(f.svg));
      const c = document.createElement('canvas');
      c.width = Math.round(f.W * k); c.height = Math.round(f.H * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise((res, rej) => c.toBlob(x => x ? res(x) : rej(new Error('png')), 'image/png'));
      saveBlob(blob, logoFileName(lg.v, b, 'png'));
    } catch (e) {
      const m = lg.el.querySelector('.pme-msg'); m.textContent = 'The PNG could not be made in this browser. Try Chrome or Edge.'; m.classList.add('bad');
    }
  }
  function closeLogo() {
    if (!lg) return;
    lg.el.remove();
    document.documentElement.classList.remove('pme-lock');
    const o = lg.opener;
    lg = null;
    o && o.focus();
  }
  function markLogoTiles() {
    const on = brandChanged(getBrand());
    document.querySelectorAll('.lg-edit').forEach(b => b.classList.toggle('edited', on));
  }

  let DATA = null;
  let cur = null;          // the animation open in the editor

  // ------------------------------------------------------------------ helpers
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, attrs = {}, html = '') => { const e = document.createElement(tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const raf2 = w => new Promise(r => w.requestAnimationFrame(() => w.requestAnimationFrame(r)));

  function loadData() {
    if (DATA) return Promise.resolve(DATA);
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'editor/data.js';
      s.onload = () => (DATA = window.PM_DATA) ? res(DATA) : rej(new Error('editor/data.js is empty'));
      s.onerror = () => rej(new Error('The file editor/data.js is missing next to index.html.'));
      document.head.appendChild(s);
    });
  }

  // The words a person types <-> the HTML in the animation.  *word* = the hand-drawn underline, new line = <br>.
  function fromText(v) {
    return esc(v).replace(/\*([^*\n]+?)\*/g, '<span class="u">$1</span>').replace(/\n/g, '<br>');
  }
  function toText(node) {
    let s = '';
    node.childNodes.forEach(c => {
      if (c.nodeType === 3) s += c.nodeValue;
      else if (c.nodeType === 1) {
        const tag = c.tagName.toLowerCase();
        if (tag === 'br') s += '\n';
        else if (c.classList.contains('u')) s += '*' + c.textContent + '*';
        else if (tag === 'div' || tag === 'p') s += (s && !s.endsWith('\n') ? '\n' : '') + toText(c);
        else s += toText(c);
      }
    });
    return s.replace(/ /g, ' ').replace(/\n+$/, '');
  }

  function readSaved(name) {
    let v = {}, p = {};
    try { v = JSON.parse(localStorage.getItem(KEY + name) || '{}'); } catch (_) {}
    try { p = JSON.parse(localStorage.getItem(PHOTO_KEY + name) || '{}'); } catch (_) {}
    return { values: v.values || {}, clearBg: v.clearBg, size: v.size, photos: p };
  }
  function hasSaved(name) { return !!(localStorage.getItem(KEY + name) || localStorage.getItem(PHOTO_KEY + name)); }
  function save() {
    if (!cur) return;
    const changed = {};
    for (const [id] of cur.comp.fields) if (cur.values[id] !== cur.defaults[id]) changed[id] = cur.values[id];
    const rec = { values: changed };
    if (cur.comp.clear && cur.clearBg !== CLEAR_BG[0][0]) rec.clearBg = cur.clearBg;
    if (cur.comp.sizes && (cur.w !== cur.comp.w || cur.h !== cur.comp.h)) rec.size = [cur.w, cur.h];
    try {
      if (Object.keys(changed).length || rec.clearBg || rec.size) localStorage.setItem(KEY + cur.name, JSON.stringify(rec));
      else localStorage.removeItem(KEY + cur.name);
    } catch (_) {}
    cur.photoNote = '';
    try {
      if (Object.keys(cur.photos).length) localStorage.setItem(PHOTO_KEY + cur.name, JSON.stringify(cur.photos));
      else localStorage.removeItem(PHOTO_KEY + cur.name);
    } catch (_) { cur.photoNote = 'This photo is used for now, but it is too big to be remembered after you close the page.'; }
  }

  // ------------------------------------------------------------------ building the animation page
  function buildDoc(st, edit) {
    const d = st.tpl.cloneNode(true);
    for (const [id] of st.comp.fields) {
      const el = d.getElementById(id);
      el.innerHTML = fromText(st.values[id]);
      if (edit) el.setAttribute('data-pm', id);
    }
    applyBrand(d);
    if (st.comp.still) {
      const r = d.getElementById('root');
      r.style.setProperty('--w', st.w + 'px'); r.style.setProperty('--h', st.h + 'px');
    }
    if (edit) {
      const css = d.createElement('style');
      css.textContent = '[data-pm]{cursor:text}[data-pm]:hover{outline:4px dashed rgba(244,165,28,.95);outline-offset:10px;border-radius:6px}' +
        '[data-pm][contenteditable]{outline:4px solid #F4A51C;outline-offset:10px;border-radius:6px;caret-color:#F4A51C}' +
        '[data-pm][contenteditable]::selection,[data-pm][contenteditable] *::selection{background:rgba(244,165,28,.45)}';
      d.head.appendChild(css);
    }
    let html = '<!doctype html>\n' + d.documentElement.outerHTML;
    html = html.replace('<script>/*PM-GSAP*/</script>', () => '<script>' + DATA.gsap + '\nwindow.__timelines = {};</script>');
    for (const k in DATA.assets) if (html.includes(k)) html = html.split(k).join(st.photos[k] || DATA.assets[k]);
    return html;
  }

  function mountFrame(html, parent, style) {
    return new Promise(res => {
      const f = h('iframe', { title: 'Animation preview', tabindex: '-1' });
      Object.assign(f.style, style);
      f.onload = async () => {
        const w = f.contentWindow;
        try { await w.document.fonts.ready; } catch (_) {}
        await raf2(w);
        res(f);
      };
      f.srcdoc = html;
      parent.appendChild(f);
    });
  }

  // Show the animation at time t: run the GSAP timeline there and show only the scenes that are on.
  function seek(f, t) {
    const w = f.contentWindow;
    const tl = w && w.__timelines && w.__timelines.main;
    if (!tl) return;
    tl.seek(t, false);
    for (const el of f.contentDocument.querySelectorAll('#root .clip[data-start]')) {
      const s = +el.dataset.start, d = +el.dataset.duration;
      el.style.visibility = t >= s && t < s + d ? '' : 'hidden';
    }
  }

  // ------------------------------------------------------------------ editor window
  async function open(name, opener) {
    if (cur) return;
    document.body.classList.add('pme-wait');
    try { await loadData(); } catch (e) { document.body.classList.remove('pme-wait'); alert(e.message); return; }
    document.body.classList.remove('pme-wait');
    const comp = DATA.comps[name];
    const tpl = new DOMParser().parseFromString(comp.html, 'text/html');
    const defaults = {};
    for (const [id] of comp.fields) defaults[id] = toText(tpl.getElementById(id));
    const saved = readSaved(name);
    const size = comp.sizes && Array.isArray(saved.size) ? saved.size : [comp.w, comp.h];
    cur = { name, comp, tpl, defaults, values: Object.assign({}, defaults, saved.values), photos: saved.photos,
      clearBg: saved.clearBg || CLEAR_BG[0][0], t: 0, playing: !comp.still, last: performance.now(), frame: null, buildId: 0,
      scale: 1, opener, busy: false, photoNote: '', w: size[0], h: size[1] };
    render();
    document.querySelectorAll('video').forEach(v => { if (!v.paused) { v.dataset.pmWasPlaying = '1'; v.pause(); } });
    document.documentElement.classList.add('pme-lock');
    rebuild();
    cur.raf = requestAnimationFrame(tick);
  }

  function close() {
    if (!cur || cur.busy) return;
    cancelAnimationFrame(cur.raf);
    cur.ro && cur.ro.disconnect();
    cur.el.remove();
    document.documentElement.classList.remove('pme-lock');
    document.querySelectorAll('video[data-pm-was-playing]').forEach(v => { delete v.dataset.pmWasPlaying; v.play().catch(() => {}); });
    const opener = cur.opener;
    cur = null;
    markCards();
    opener && opener.focus();
  }

  function render() {
    const { comp } = cur;
    const back = h('div', { class: 'pme-back' });
    back.innerHTML = `
      <div class="pme" role="dialog" aria-modal="true" aria-labelledby="pme-title">
        <div class="pme-stage">
          <div class="pme-view"><div class="pme-box${comp.clear ? ' clear' : ''}"><p class="pme-loading">Loading…</p></div></div>
          ${comp.still ? '' : `<div class="pme-bar">
            <button type="button" class="pme-play" aria-label="Pause">${ICON.pause}</button>
            <input type="range" class="pme-seek" min="0" max="${(comp.d - 1 / FPS).toFixed(3)}" step="0.001" value="0" aria-label="Time in the video">
            <span class="pme-time">0.0 / ${comp.d.toFixed(1)} s</span>
          </div>`}
          <p class="pme-tip">${comp.still ? '<strong>Double-click any words in the picture</strong> to type on them.'
            : '<strong>Double-click any words in the video</strong> to type on them. Pause first, at a moment when they are on screen.'}</p>
        </div>
        <aside class="pme-side">
          <div class="pme-head">
            <div><p class="pme-kick">Edit and download</p><h2 id="pme-title">${esc(comp.title)}</h2>
              <p class="pme-size"></p></div>
            <button type="button" class="pme-x" aria-label="Close">${ICON.close}</button>
          </div>
          <div class="pme-scroll">
            <h3>Words</h3>
            <p class="pme-note">Put <b>*stars*</b> around a word to give it the hand-drawn underline. Long text shrinks to fit.</p>
            <div class="pme-fields"></div>
            ${hasLogo(comp) ? `<h3>Logo</h3><p class="pme-note">The words next to the logo mark. A change here goes on <b>every</b> design and animation you download from this page.</p>
              <div class="pme-logo"><label class="pme-f"><span>Small line, above</span><input type="text" class="pme-ls" dir="auto" spellcheck="false"></label>
              <label class="pme-f"><span>Name</span><input type="text" class="pme-ln" dir="auto" spellcheck="false"></label>
              <button type="button" class="pme-reset pme-logo-reset">Put back “Algerian Product Makers”</button></div>` : ''}
            ${comp.photos.length ? '<h3>Photos</h3><p class="pme-note">Any photo works: it is cropped to fit the frame.</p><div class="pme-photos"></div>' : ''}
            ${comp.sizes ? '<h3>Size</h3><p class="pme-note">The layout stretches to fit. Ask the print shop for the exact size of their stand, in centimetres.</p><div class="pme-chips pme-sizes" role="radiogroup" aria-label="Banner size"></div><div class="pme-custom"><label><span>Width (cm)</span><input type="number" class="pme-cw" min="40" max="200" step="1" inputmode="numeric"></label><span class="pme-times" aria-hidden="true">×</span><label><span>Height (cm)</span><input type="number" class="pme-ch" min="60" max="300" step="1" inputmode="numeric"></label></div>' : ''}
            ${comp.clear ? '<h3>Background</h3><p class="pme-note">An MP4 can’t be see-through, so the name tag sits on a solid colour. Choose green and remove it with the green-screen (chroma key) tool in CapCut, Premiere or Final Cut.</p><div class="pme-chips" role="radiogroup" aria-label="Background colour"></div>' : ''}
          </div>
          <div class="pme-foot">
            <button type="button" class="pme-dl">${ICON.down}<span>Download ${comp.still ? 'PNG' : 'MP4'}</span></button>
            <div class="pme-prog" hidden><div class="pme-track"><div class="pme-fill"></div></div><div class="pme-prog-row"><span class="pme-prog-txt">Working…</span><button type="button" class="pme-stop">Stop</button></div></div>
            <p class="pme-msg" role="status"></p>
            <button type="button" class="pme-reset">Put back the original words and photos</button>
          </div>
        </aside>
      </div>`;
    document.body.appendChild(back);
    cur.el = back;

    // fields
    const box = $('.pme-fields', back);
    for (const [id, label] of comp.fields) {
      const f = h('label', { class: 'pme-f' });
      f.innerHTML = `<span>${esc(label)}</span>`;
      const ta = h('textarea', { rows: '1', spellcheck: 'true', dir: 'auto', 'data-id': id });
      ta.value = cur.values[id];
      ta.addEventListener('input', () => { cur.values[id] = ta.value; autosize(ta); save(); scheduleRebuild(); });
      ta.addEventListener('focus', () => flash(id, true));
      ta.addEventListener('blur', () => flash(id, false));
      f.appendChild(ta);
      box.appendChild(f);
    }
    requestAnimationFrame(() => back.querySelectorAll('.pme-fields textarea').forEach(autosize));
    renderPhotos();
    renderChips();
    renderSizes();
    renderLogo();

    // controls
    $('.pme-x', back).addEventListener('click', close);
    back.addEventListener('mousedown', e => { if (e.target === back) close(); });
    if (!comp.still) {
      $('.pme-play', back).addEventListener('click', () => setPlaying(!cur.playing));
      const range = $('.pme-seek', back);
      range.addEventListener('input', () => { setPlaying(false); cur.t = +range.value; if (cur.frame) seek(cur.frame, cur.t); updateBar(); });
    }
    $('.pme-dl', back).addEventListener('click', comp.still ? exportImage : exportVideo);
    $('.pme-stop', back).addEventListener('click', () => { cur.cancel = true; });
    $('.pme-reset', back).addEventListener('click', () => {
      if (!confirm(`Put back the original words and photos for this ${comp.still ? 'design' : 'animation'}? Your changes to it will be lost.`)) return;
      cur.values = Object.assign({}, cur.defaults); cur.photos = {}; cur.clearBg = CLEAR_BG[0][0]; cur.w = comp.w; cur.h = comp.h;
      back.querySelectorAll('.pme-fields textarea').forEach(ta => { ta.value = cur.values[ta.dataset.id]; autosize(ta); });
      renderPhotos(); renderChips(); renderSizes(); updateSizeText(); save(); layout(); rebuild();
    });
    back.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === ' ' && !comp.still && !/TEXTAREA|INPUT|BUTTON/.test(e.target.tagName)) { e.preventDefault(); setPlaying(!cur.playing); }
      if (e.key === 'Tab') trapFocus(e);
    });
    updateSizeText();
    cur.ro = new ResizeObserver(layout);
    cur.ro.observe($('.pme-view', back));
    $('.pme-x', back).focus();
  }

  function trapFocus(e) {
    const els = [...cur.el.querySelectorAll('button:not([disabled]), textarea, input, [tabindex="0"]')].filter(x => x.offsetParent);
    if (!els.length) return;
    const first = els[0], last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function autosize(ta) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; }

  function renderPhotos() {
    const box = $('.pme-photos', cur.el);
    if (!box) return;
    box.innerHTML = '';
    cur.comp.photos.forEach((k, i) => {
      const row = h('div', { class: 'pme-photo' });
      const changed = !!cur.photos[k];
      row.innerHTML = `<img alt="" src="${cur.photos[k] || DATA.assets[k]}"><div><p>Photo ${cur.comp.photos.length > 1 ? i + 1 : ''}</p>
        <button type="button" class="pme-pick">Change photo</button>${changed ? ' <button type="button" class="pme-undo">Put back</button>' : ''}</div>`;
      const input = h('input', { type: 'file', accept: 'image/*', hidden: '' });
      row.appendChild(input);
      $('.pme-pick', row).addEventListener('click', () => input.click());
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        try { cur.photos[k] = await shrinkPhoto(file); }
        catch (_) { setMsg('That photo could not be read. Use a JPG, PNG or WebP file.'); return; }
        save(); renderPhotos(); rebuild(); setMsg(cur.photoNote);
      });
      const undo = $('.pme-undo', row);
      undo && undo.addEventListener('click', () => { delete cur.photos[k]; save(); renderPhotos(); rebuild(); });
      box.appendChild(row);
    });
  }

  function renderLogo() {
    const box = $('.pme-logo', cur.el);
    if (!box) return;
    const n = $('.pme-ln', box), sub = $('.pme-ls', box), undo = $('.pme-logo-reset', box);
    const b = getBrand();
    n.value = b.name; sub.value = b.sub; undo.hidden = !brandChanged(b);
    if (box.dataset.wired) return;
    box.dataset.wired = '1';
    const typed = () => { setBrand({ name: n.value, sub: sub.value }); undo.hidden = !brandChanged(getBrand()); scheduleRebuild(); };
    n.addEventListener('input', typed); sub.addEventListener('input', typed);
    undo.addEventListener('click', () => { setBrand(BRAND_DEF); renderLogo(); rebuild(); });
  }

  function renderChips() {
    const box = $('.pme-chips', cur.el);
    if (!box) return;
    box.innerHTML = '';
    for (const [c, label] of CLEAR_BG) {
      const b = h('button', { type: 'button', class: 'pme-chip', role: 'radio', 'aria-checked': String(cur.clearBg === c) }, `<i style="background:${c}"></i>${label}`);
      b.addEventListener('click', () => { cur.clearBg = c; save(); renderChips(); applyClearBg(); });
      box.appendChild(b);
    }
    applyClearBg();
  }
  // the stand banner: preset sizes (roll-up, X-banner) or any size in cm. The design is drawn at 10 px per cm.
  function renderSizes() {
    const box = $('.pme-sizes', cur.el);
    if (!box) return;
    box.innerHTML = '';
    const cmW = Math.round(cur.w / 10), cmH = Math.round(cur.h / 10);
    let preset = false;
    for (const [label, a, c] of cur.comp.sizes) {
      const on = a === cmW && c === cmH; preset = preset || on;
      const b = h('button', { type: 'button', class: 'pme-chip', role: 'radio', 'aria-checked': String(on) }, `${esc(label)} · ${a} × ${c} cm`);
      b.addEventListener('click', () => setSize(a, c));
      box.appendChild(b);
    }
    const custom = h('button', { type: 'button', class: 'pme-chip', role: 'radio', 'aria-checked': String(!preset) }, 'Other size');
    custom.addEventListener('click', () => { const i = $('.pme-cw', cur.el); i.focus(); i.select(); });
    box.appendChild(custom);
    const iw = $('.pme-cw', cur.el), ih = $('.pme-ch', cur.el);
    if (document.activeElement !== iw) iw.value = cmW;
    if (document.activeElement !== ih) ih.value = cmH;
    if (!iw.dataset.wired) {
      iw.dataset.wired = '1';
      const typed = () => {
        const a = Math.round(+iw.value), c = Math.round(+ih.value);
        if (a >= 40 && a <= 200 && c >= 60 && c <= 300) setSize(a, c);
      };
      iw.addEventListener('input', typed); ih.addEventListener('input', typed);
      [iw, ih].forEach(i => i.addEventListener('blur', () => renderSizes()));
    }
  }
  function setSize(cmW, cmH) {
    cur.w = cmW * 10; cur.h = cmH * 10;
    save(); renderSizes(); updateSizeText(); layout(); scheduleRebuild();
  }
  function updateSizeText() {
    const { comp } = cur, el = $('.pme-size', cur.el);
    if (!comp.still) { el.textContent = `${comp.w} × ${comp.h} · ${comp.d} s · MP4`; return; }
    const pw = cur.w * comp.scale, ph = cur.h * comp.scale;
    el.textContent = comp.sizes ? `${Math.round(cur.w / 10)} × ${Math.round(cur.h / 10)} cm · PNG ${pw} × ${ph} px (about 100 dpi)`
      : `${pw} × ${ph} px · PNG`;
  }

  function applyClearBg() { const b = $('.pme-box', cur.el); if (b && cur.comp.clear) b.style.setProperty('--pme-bg', cur.clearBg); }

  async function shrinkPhoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.86);
    } finally { URL.revokeObjectURL(url); }
  }

  function layout() {
    if (!cur) return;
    const view = $('.pme-view', cur.el), box = $('.pme-box', cur.el);
    const W = cur.w, H = cur.h;
    const s = Math.min(view.clientWidth / W, view.clientHeight / H);
    cur.scale = s;
    Object.assign(box.style, { width: W * s + 'px', height: H * s + 'px', left: (view.clientWidth - W * s) / 2 + 'px', top: (view.clientHeight - H * s) / 2 + 'px' });
    box.querySelectorAll('iframe').forEach(f => { f.style.transform = `scale(${s})`; });
  }

  let rebuildTimer = 0;
  function scheduleRebuild() { clearTimeout(rebuildTimer); rebuildTimer = setTimeout(rebuild, 320); }

  async function rebuild() {
    if (!cur) return;
    const st = cur, id = ++st.buildId;
    const box = $('.pme-box', st.el);
    const W = st.w, H = st.h;
    const f = await mountFrame(buildDoc(st, true), box, { width: W + 'px', height: H + 'px', transform: `scale(${st.scale})` });
    if (cur !== st || id !== st.buildId) { f.remove(); return; }
    seek(f, st.t);
    f.classList.add('on');
    const old = st.frame;
    st.frame = f;
    wireFrame(f);
    if (old) old.remove();
    const ld = $('.pme-loading', box);
    ld && ld.remove();
  }

  // the preview itself: double-click words to type on them
  function wireFrame(f) {
    const doc = f.contentDocument, win = f.contentWindow;
    const fieldAt = e => (doc.elementsFromPoint(e.clientX, e.clientY).find(x => x.dataset && x.dataset.pm)) || (e.target.closest && e.target.closest('[data-pm]'));
    doc.addEventListener('dblclick', e => {
      const el = fieldAt(e);
      if (!el || el.isContentEditable) return;
      e.preventDefault();
      inline(el, win, doc);
    });
    doc.addEventListener('click', e => {
      const el = fieldAt(e);
      if (el && !el.isContentEditable) { const ta = $(`.pme-fields textarea[data-id="${el.dataset.pm}"]`, cur.el); ta && ta.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    });
    doc.addEventListener('keydown', e => {
      if (e.target.isContentEditable) return;
      if (e.key === 'Escape') close();
      if (e.key === ' ' && !cur.comp.still) { e.preventDefault(); setPlaying(!cur.playing); }
    });
  }

  function inline(el, win, doc) {
    setPlaying(false);
    const id = el.dataset.pm;
    const ta = $(`.pme-fields textarea[data-id="${id}"]`, cur.el);
    el.contentEditable = 'true';
    el.spellcheck = false;
    el.focus();
    const r = doc.createRange(); r.selectNodeContents(el);
    const sel = win.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    const onInput = () => {
      cur.values[id] = toText(el);
      if (ta) { ta.value = cur.values[id]; autosize(ta); }
      save();
      try { win.fitOne(el); } catch (_) {}
    };
    const onKey = e => {
      if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') { e.preventDefault(); el.blur(); }
    };
    const onPaste = e => { e.preventDefault(); doc.execCommand('insertText', false, (e.clipboardData || win.clipboardData).getData('text/plain')); };
    el.addEventListener('input', onInput);
    el.addEventListener('keydown', onKey);
    el.addEventListener('paste', onPaste);
    el.addEventListener('blur', () => {
      el.removeAttribute('contenteditable');
      el.removeEventListener('input', onInput); el.removeEventListener('keydown', onKey); el.removeEventListener('paste', onPaste);
      rebuild();
    }, { once: true });
  }

  function flash(id, on) {
    const el = cur && cur.frame && cur.frame.contentDocument.getElementById(id);
    if (el) el.style.outline = on ? '4px dashed rgba(244,165,28,.95)' : '', el.style.outlineOffset = on ? '10px' : '';
  }

  function setPlaying(p) {
    if (!cur || cur.comp.still) return;
    cur.playing = p;
    cur.last = performance.now();
    const b = $('.pme-play', cur.el);
    b.innerHTML = p ? ICON.pause : ICON.play;
    b.setAttribute('aria-label', p ? 'Pause' : 'Play');
  }

  function tick(now) {
    if (!cur) return;
    if (cur.playing && cur.frame && !cur.busy && !cur.comp.still) {
      cur.t = (cur.t + Math.min(0.1, (now - cur.last) / 1000)) % cur.comp.d;
      seek(cur.frame, cur.t);
      updateBar();
    }
    cur.last = now;
    cur.raf = requestAnimationFrame(tick);
  }

  function updateBar() {
    $('.pme-seek', cur.el).value = cur.t;
    $('.pme-time', cur.el).textContent = `${cur.t.toFixed(1)} / ${cur.comp.d.toFixed(1)} s`;
  }

  function setMsg(t, bad) { const m = $('.pme-msg', cur.el); m.textContent = t || ''; m.classList.toggle('bad', !!bad); }

  // ------------------------------------------------------------------ MP4 export (WebCodecs H.264 + a small MP4 writer)
  async function pickConfig(W, H) {
    const bitrate = Math.round(W * H * FPS * 0.16);
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.640032', 'avc1.4d0032', 'avc1.640033', 'avc1.42e033']) {
      for (const hardwareAcceleration of ['no-preference', 'prefer-software']) {
        const c = { codec, width: W, height: H, bitrate, framerate: FPS, avc: { format: 'avc' }, hardwareAcceleration, latencyMode: 'quality' };
        try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch (_) {}
      }
    }
    return null;
  }

  function loadImage(src) {
    return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error('frame')); img.src = src; });
  }

  async function exportVideo() {
    if (!cur || cur.busy) return;
    const st = cur;
    if (!('VideoEncoder' in window)) { setMsg('This browser can’t make videos. Open this page in Chrome or Edge.', true); return; }
    const { w: W, h: H, d: D } = st.comp;
    $('.pme-prog-txt', st.el).textContent = 'Making the video…';
    const config = await pickConfig(W, H);
    if (!config) { setMsg('This browser can’t make MP4 videos. Open this page in Chrome or Edge.', true); return; }
    st.busy = true; st.cancel = false;
    setPlaying(false);
    const dl = $('.pme-dl', st.el), prog = $('.pme-prog', st.el), fill = $('.pme-fill', st.el), txt = $('.pme-prog-txt', st.el);
    dl.hidden = true; prog.hidden = false; fill.style.transform = 'scaleX(0)'; txt.textContent = 'Getting ready…'; setMsg('');
    st.el.classList.add('pme-busy');
    let f = null, enc = null;
    try {
      f = await mountFrame(buildDoc(st, false), document.body, { position: 'fixed', left: '-40000px', top: '0', width: W + 'px', height: H + 'px', border: '0', pointerEvents: 'none' });
      const doc = f.contentDocument, root = doc.getElementById('root');
      const css = [...doc.querySelectorAll('style')].map(s => s.textContent).join('\n').replace(/]]>/g, ']] >');
      const ground = getComputedStyle(doc.body).backgroundColor;
      const bg = st.comp.clear ? st.clearBg : ground;
      const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">` +
        `<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${W}px;height:${H}px;overflow:hidden"><style><![CDATA[${css}]]></style>`;
      const tail = '</div></foreignObject></svg>';
      const ser = new XMLSerializer();
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      const samples = [];
      let desc = null, encErr = null;
      enc = new VideoEncoder({
        output: (chunk, meta) => {
          if (meta && meta.decoderConfig && meta.decoderConfig.description && !desc) {
            const d = meta.decoderConfig.description;
            desc = d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength));
          }
          const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b);
          samples.push({ data: b, key: chunk.type === 'key', ts: chunk.timestamp });
        },
        error: e => { encErr = e; }
      });
      enc.configure(config);

      const N = Math.round(D * FPS);
      for (let i = 0; i < N; i++) {
        if (st.cancel) throw new Error('stopped');
        if (encErr) throw encErr;
        seek(f, i / FPS);
        const svg = head + ser.serializeToString(root) + tail;
        // a data: URL, not a blob: URL. Chrome locks the canvas after drawing an SVG page from a blob
        const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        ctx.drawImage(img, 0, 0, W, H);
        // the pixels go to the encoder as raw RGBA (Chrome won't make a VideoFrame straight from a canvas that drew an SVG page)
        const px = ctx.getImageData(0, 0, W, H);
        const vf = new VideoFrame(px.data, { format: 'RGBA', codedWidth: W, codedHeight: H, timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
        enc.encode(vf, { keyFrame: i % (FPS * 2) === 0 });
        vf.close();
        while (enc.encodeQueueSize > 4) await sleep(2);
        const pct = Math.round((i + 1) / N * 100);
        fill.style.transform = `scaleX(${pct / 100})`;
        txt.textContent = `Making the video… ${pct}%`;
        if (i % 6 === 5) await sleep(0);   // let the page breathe
      }
      txt.textContent = 'Finishing…';
      await enc.flush();
      if (encErr) throw encErr;
      enc.close(); enc = null;
      if (!desc || samples.length !== N) throw new Error('The video encoder gave an incomplete result.');
      const blob = muxMp4(W, H, samples, desc);
      const a = h('a', { href: URL.createObjectURL(blob), download: `product-makers-${st.name}.mp4` });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 120000);
      setMsg(`Done: product-makers-${st.name}.mp4 is in your Downloads folder.`);
    } catch (e) {
      if (e && e.message === 'stopped') setMsg('Stopped. Nothing was downloaded.');
      else { console.error(e); setMsg('The video could not be made: ' + (e && e.message || e) + '. Try again in Chrome or Edge.', true); }
    } finally {
      if (enc && enc.state !== 'closed') try { enc.close(); } catch (_) {}
      f && f.remove();
      st.busy = false;
      if (st.el) { st.el.classList.remove('pme-busy'); dl.hidden = false; prog.hidden = true; }
    }
  }

  // ------------------------------------------------------------------ PNG export for posts, stories and banners
  async function exportImage() {
    if (!cur || cur.busy) return;
    const st = cur;
    const W = st.w, H = st.h, S = st.comp.scale || 1;
    st.busy = true;
    const dl = $('.pme-dl', st.el), prog = $('.pme-prog', st.el), fill = $('.pme-fill', st.el), txt = $('.pme-prog-txt', st.el), stop = $('.pme-stop', st.el);
    dl.hidden = true; prog.hidden = false; stop.hidden = true; fill.style.transform = 'scaleX(.15)'; txt.textContent = 'Making the picture…'; setMsg('');
    st.el.classList.add('pme-busy');
    let f = null;
    try {
      f = await mountFrame(buildDoc(st, false), document.body, { position: 'fixed', left: '-40000px', top: '0', width: W + 'px', height: H + 'px', border: '0', pointerEvents: 'none' });
      const doc = f.contentDocument, root = doc.getElementById('root');
      fill.style.transform = 'scaleX(.4)';
      await sleep(30);
      const css = [...doc.querySelectorAll('style')].map(s => s.textContent).join('\n').replace(/]]>/g, ']] >');
      // drawn as an SVG page at the final size, so the words stay sharp at print sizes
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * S}" height="${H * S}" viewBox="0 0 ${W} ${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">` +
        `<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${W}px;height:${H}px;overflow:hidden"><style><![CDATA[${css}]]></style>` +
        new XMLSerializer().serializeToString(root) + '</div></foreignObject></svg>';
      const img = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
      fill.style.transform = 'scaleX(.7)';
      const canvas = document.createElement('canvas');
      canvas.width = W * S; canvas.height = H * S;
      canvas.getContext('2d').drawImage(img, 0, 0, W * S, H * S);
      const blob = await new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('the picture is too big for this browser')), 'image/png'));
      fill.style.transform = 'scaleX(1)';
      const file = `product-makers-${st.name}${st.comp.sizes ? `-${Math.round(W / 10)}x${Math.round(H / 10)}cm` : ''}.png`;
      const a = h('a', { href: URL.createObjectURL(blob), download: file });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 120000);
      setMsg(`Done: ${file} is in your Downloads folder.`);
    } catch (e) {
      console.error(e); setMsg('The picture could not be made: ' + (e && e.message || e) + '. Try again in Chrome or Edge.', true);
    } finally {
      f && f.remove();
      st.busy = false;
      if (st.el) { st.el.classList.remove('pme-busy'); dl.hidden = false; prog.hidden = true; stop.hidden = false; }
    }
  }

  // A minimal MP4 (ISO BMFF) file: one H.264 video track, all samples in one chunk, moov first so it streams.
  function muxMp4(W, H, samples, avcC) {
    const TS = FPS * 1000, DELTA = 1000, n = samples.length;
    const durMs = Math.round(n * 1000 / FPS);
    const u8 = (...a) => new Uint8Array(a);
    const u16 = v => u8((v >> 8) & 255, v & 255);
    const u32 = v => u8((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
    const str = s => new Uint8Array([...s].map(c => c.charCodeAt(0)));
    const zeros = k => new Uint8Array(k);
    const cat = parts => { let len = 0; for (const p of parts) len += p.length; const o = new Uint8Array(len); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; } return o; };
    const box = (type, ...p) => { const body = cat(p); return cat([u32(body.length + 8), str(type), body]); };
    const full = (type, v, flags, ...p) => box(type, u8(v, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255), ...p);
    const matrix = cat([u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000)]);
    const keys = [];
    samples.forEach((s, i) => { if (s.key) keys.push(i + 1); });
    const ftyp = box('ftyp', str('isom'), u32(512), str('isom'), str('iso2'), str('avc1'), str('mp41'));
    const moov = off => box('moov',
      full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(durMs), u32(0x10000), u16(0x100), zeros(10), matrix, zeros(24), u32(2)),
      box('trak',
        full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(durMs), zeros(8), u16(0), u16(0), u16(0), u16(0), matrix, u32(W * 65536), u32(H * 65536)),
        box('mdia',
          full('mdhd', 0, 0, u32(0), u32(0), u32(TS), u32(n * DELTA), u16(0x55c4), u16(0)),
          full('hdlr', 0, 0, u32(0), str('vide'), zeros(12), str('VideoHandler'), u8(0)),
          box('minf',
            full('vmhd', 0, 1, zeros(8)),
            box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
            box('stbl',
              full('stsd', 0, 0, u32(1),
                box('avc1', zeros(6), u16(1), zeros(16), u16(W), u16(H), u32(0x480000), u32(0x480000), u32(0), u16(1), zeros(32), u16(0x18), u16(0xffff),
                  box('avcC', avcC))),
              full('stts', 0, 0, u32(1), u32(n), u32(DELTA)),
              full('stss', 0, 0, u32(keys.length), cat(keys.map(u32))),
              full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)),
              full('stsz', 0, 0, u32(0), u32(n), cat(samples.map(s => u32(s.data.length)))),
              full('stco', 0, 0, u32(1), u32(off)))))));
    const size = samples.reduce((a, s) => a + s.data.length, 0);
    const moovBytes = moov(ftyp.length + moov(0).length + 8);
    return new Blob([ftyp, moovBytes, u32(size + 8), str('mdat'), ...samples.map(s => s.data)], { type: 'video/mp4' });
  }

  // ------------------------------------------------------------------ the buttons on the kit page
  function markCards() {
    document.querySelectorAll('.mo-edit').forEach(b => b.classList.toggle('edited', hasSaved(b.dataset.name)));
  }
  function addButtons() {
    document.querySelectorAll('#motion figure.mo').forEach(fig => {
      const v = fig.querySelector('video');
      const name = v && (v.getAttribute('src') || '').split('/').pop().replace(/\.\w+$/, '');
      const dl = fig.querySelector('.dl');
      if (!EDITABLE.includes(name) || !dl || fig.querySelector('.mo-edit')) return;
      const b = h('button', { type: 'button', class: 'mo-edit', 'data-name': name }, `${ICON.edit}<span>Edit words</span><em>edited</em>`);
      b.addEventListener('click', () => open(name, b));
      dl.prepend(b);
    });
    document.querySelectorAll('figure[data-edit]').forEach(fig => {
      const dl = fig.querySelector('.dl');
      if (!dl || fig.querySelector('.mo-edit')) return;
      const name = fig.dataset.edit;
      const b = h('button', { type: 'button', class: 'mo-edit', 'data-name': name }, `${ICON.edit}<span>Edit words</span><em>edited</em>`);
      b.addEventListener('click', () => open(name, b));
      dl.prepend(b);
    });
    // the Logo pack: tiles with words get their own logo editor
    document.querySelectorAll('[data-logo]').forEach(tile => {
      const row = tile.querySelector('.row span');
      if (!row || tile.querySelector('.lg-edit')) return;
      const b = h('button', { type: 'button', class: 'mo-edit lg-edit', 'data-logo': tile.dataset.logo }, `${ICON.edit}<span>Edit words</span><em>edited</em>`);
      b.addEventListener('click', () => openLogo(tile.dataset.logo, b));
      row.prepend(b);
    });
    markLogoTiles();
    markCards();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButtons); else addButtons();
})();
