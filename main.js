(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- header on scroll ---------- */
  const header = $('.header');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- menu ---------- */
  const menuBtn = $('.menu-btn');
  const menu = $('#menu');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-hidden', !open);
    document.body.style.overflow = open ? 'hidden' : '';
  };
  menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- typewriter ---------- */
  const typeEl = $('[data-type]');
  if (typeEl) {
    const text = typeEl.dataset.type || typeEl.textContent.trim();   // real text lives in the HTML for search engines
    if (reduce) typeEl.textContent = text;
    else {
      let i = 0;
      typeEl.textContent = '';
      const tick = () => {
        typeEl.textContent = text.slice(0, ++i);
        if (i < text.length) setTimeout(tick, 22 + Math.random() * 40);
      };
      setTimeout(tick, 500);
    }
  }

  /* ---------- pixel scramble headings ---------- */
  const glyphs = '█▓▒░#*:+=/\\<>01ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const scramble = (el) => {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    if (reduce) return;
    // operate on text nodes only so <br> survives
    const nodes = [];
    const walk = n => n.childNodes.forEach(c => c.nodeType === 3 ? nodes.push(c) : walk(c));
    walk(el);
    const originals = nodes.map(n => n.textContent);
    const total = originals.join('').length;
    const start = performance.now();
    const dur = 900 + total * 25;
    const frame = (now) => {
      const p = Math.min(1, (now - start) / dur);
      let idx = 0;
      nodes.forEach((n, k) => {
        n.textContent = [...originals[k]].map(ch => {
          const pos = idx++;
          if (ch === ' ' || pos / total < p) return ch;
          return glyphs[(Math.random() * glyphs.length) | 0];
        }).join('');
      });
      if (p < 1) requestAnimationFrame(frame);
      else nodes.forEach((n, k) => (n.textContent = originals[k]));
    };
    requestAnimationFrame(frame);
    // safety net: always land on the real text even if rAF is throttled
    setTimeout(() => nodes.forEach((n, k) => (n.textContent = originals[k])), dur + 300);
  };

  /* ---------- reveal observer ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      if (e.target.hasAttribute('data-scramble')) scramble(e.target);
      io.unobserve(e.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });
  $$('.reveal, [data-scramble]').forEach(el => io.observe(el));

  /* ---------- pixel field visuals (one pattern per service) ---------- */
  const patterns = {
    // AI video — travelling film waves
    wave: (x, y, t) => Math.sin(x * 0.35 + t * 2) * 0.5 + Math.sin(y * 0.5 - t * 1.3 + x * 0.1) * 0.5,
    // Web — layout blocks assembling
    grid: (x, y, t, W, H) => {
      const bx = Math.floor(x / 6), by = Math.floor(y / 5);
      const edge = (x % 6 === 0) || (y % 5 === 0);
      const on = Math.sin(bx * 12.9 + by * 78.2 + Math.floor(t * 0.8)) > 0.2;
      return edge ? 0.9 : on ? 0.35 + 0.3 * Math.sin(t * 3 + bx) : -1;
    },
    // Marketing — growing bar chart
    bars: (x, y, t, W, H) => {
      const col = Math.floor(x / 3);
      const h = (0.25 + 0.6 * (col / (W / 3))) * H * (0.75 + 0.25 * Math.sin(t * 1.5 + col * 0.8));
      return (H - y) < h && x % 3 !== 2 ? 1 : -1;
    },
    // Branding — concentric identity rings
    rings: (x, y, t, W, H) => {
      const d = Math.hypot(x - W / 2, y - H / 2);
      return Math.sin(d * 0.9 - t * 2.4);
    },
    // Agents — nodes & signals
    nodes: (x, y, t, W, H) => {
      let v = -1;
      for (let i = 0; i < 6; i++) {
        const nx = W * (0.5 + 0.38 * Math.sin(t * 0.4 + i * 2.1));
        const ny = H * (0.5 + 0.36 * Math.cos(t * 0.33 + i * 1.7));
        const d = Math.hypot(x - nx, y - ny);
        if (d < 2.2) return 1;
        v = Math.max(v, 0.6 - d * 0.12);
      }
      return v;
    },
    // Search — scan line + indexed results
    scan: (x, y, t, W, H) => {
      const sy = (t * 6) % H;
      if (Math.abs(y - sy) < 0.8) return 1;
      const rowOn = (y % 4 === 1) && x > 2 && x < W * (0.4 + 0.5 * Math.abs(Math.sin(y * 3.7)));
      return rowOn ? (y < sy ? 0.8 : 0.25) : -1;
    },
    // Consulting — the loop / spiral
    spiral: (x, y, t, W, H) => {
      const dx = x - W / 2, dy = y - H / 2;
      const a = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
      return Math.sin(r * 0.55 - a * 2 - t * 2);
    },
  };

  const fields = $$('.pixfield').map(canvas => {
    const card = canvas.closest('.svc');
    return { canvas, ctx: canvas.getContext('2d'), fn: patterns[card.dataset.pattern] || patterns.wave, card, visible: false, seed: Math.random() * 100 };
  });

  const sizeField = (f) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = f.canvas.getBoundingClientRect();
    f.w = r.width; f.h = r.height;
    f.canvas.width = Math.round(r.width * dpr);
    f.canvas.height = Math.round(r.height * dpr);
    f.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    f.cell = Math.max(8, Math.round(r.width / 46));
  };

  /* ---------- 01 · AI video: pixel film frame + render queue (custom scene) ---------- */
  const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001',
                  '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  const drawRender = (f, t) => {
    const { ctx, w, h } = f;
    const COLS = 42, ROWS = 28.6;
    const c = Math.min(w / COLS, h / ROWS);
    const ox = (w - COLS * c) / 2, oy = (h - ROWS * c) / 2;
    const DK = '#38393d', D2 = '#4a4b50', GR = '#a9a9a9', BL = '#0099ff';
    ctx.clearRect(0, 0, w, h);
    const px = (x, y, col, s = 1, a = 1) => {
      const g = Math.max(1, c * s * 0.1);
      ctx.globalAlpha = a; ctx.fillStyle = col;
      ctx.fillRect(ox + x * c + g / 2, oy + y * c + g / 2, c * s - g, c * s - g);
    };
    const step = Math.floor(t * 6);          // film advance (6 steps / s)

    // top-left render queue strip — shades travel along it
    const topY = -oy / c - 0.3;               // pinned to the panel's top edge
    for (let x = 0; x < 10; x++) {
      const v = 0.5 + 0.5 * Math.sin(x * 0.8 - t * 3);
      px(x, topY, x === 9 ? BL : DK, 1, x === 9 ? 1 : 0.35 + v * 0.55);
    }
    for (let x = 4; x < 8; x++) px(x, topY + 2.6, GR, 1, 0.8);

    // filmstrip (top-right, half-size cells) scrolling left
    const sx0 = 24, sy0 = 4.5, sc = 0.5, SW = 28, scroll = Math.floor(t * 5);
    for (let i = 0; i < SW; i++) {
      const k = i + scroll;
      px(sx0 + i * sc, sy0, GR, sc); px(sx0 + i * sc, sy0 + 5 * sc, GR, sc);
      const m = ((k % 4) + 4) % 4;
      for (let r = 1; r <= 4; r++) {
        if (m === 0) px(sx0 + i * sc, sy0 + r * sc, (r === 1 && Math.floor(k / 4) % 5 === 0) ? BL : GR, sc);
        if (m === 2 && (r === 2 || r === 3)) px(sx0 + i * sc, sy0 + r * sc, GR, sc);
      }
    }

    // film frame
    for (let x = 14; x <= 28; x++) px(x, 8, DK);
    for (let x = 12; x <= 30; x++) { px(x, 10, DK); px(x, 21, DK); }
    for (let x = 13; x <= 29; x++) px(x, 23, D2);
    // data rows run in opposite directions
    const dataRow = (y, dir) => {
      for (let x = 12; x <= 30; x++) {
        if (x === 13 || x === 29) continue;
        const k = x + dir * step;
        const r = hash(k + y * 91);
        px(x, y, r > 0.93 ? BL : r > 0.7 ? DK : GR, 1, r > 0.7 ? 1 : 0.95);
      }
    };
    dataRow(9, -1); dataRow(22, 1);
    // side rails + moving sprockets
    const SPR = ['G', '_', 'D', 'D', '_', 'G'];
    for (let y = 11; y <= 20; y++) {
      [12, 15, 27, 30].forEach(x => px(x, y, DK));
      const s = SPR[((y - step) % SPR.length + SPR.length) % SPR.length];
      if (s !== '_') [13, 14, 28, 29].forEach(x => px(x, y, s === 'D' ? DK : GR));
    }
    const TRI = [[20, 12, 18], [21, 13, 17], [22, 14, 16], [23, 15, 15]];
    const inTri = (x, y) => TRI.some(([tx, a, b]) => tx === x && y >= a && y <= b);
    // render scan passing down the screen
    const scanY = 11 + ((t * 2.2) % 12);
    for (let y = 11; y <= 20; y++) {
      const d = scanY - y;
      if (d >= 0 && d < 1) for (let x = 16; x <= 26; x++) { if (inTri(x, y)) continue; px(x, y, (x === 16 + (step % 11)) ? BL : GR, 1, 0.55); }
      else if (d >= 1 && d < 4) for (let x = 16; x <= 26; x++) if (!inTri(x, y) && hash(x * 7 + y * 13 + Math.floor(t * 3)) > 0.82) px(x, y, GR, 1, 0.25 / d);
    }
    // play button
    const blink = (t % 4) < 0.25;            // brief blue flash every 4s
    TRI.forEach(([x, a, b]) => { for (let y = a; y <= b; y++) px(x, y, blink && x === 23 ? BL : DK); });

    // timecode either side: [ SS  FF ]
    const ss = String(Math.floor(t) % 60).padStart(2, '0');
    const ff = String(Math.floor(t * 24) % 24).padStart(2, '0');
    const glyph = (d, gx) => {
      const bits = DIGITS[+d];
      for (let i = 0; i < 15; i++) if (bits[i] === '1') {
        const x = gx + (i % 3), y = 14 + Math.floor(i / 3);
        px(x, y, hash(x * 3 + y * 5 + Math.floor(t)) > 0.94 ? BL : GR);
      }
    };
    glyph(ss[0], 3); glyph(ss[1], 7); glyph(ff[0], 32); glyph(ff[1], 36);
    for (let y = 14; y <= 18; y++) { px(0, y, GR); px(41, y, GR); }
    px(1, 14, GR); px(1, 18, GR); px(40, 14, GR); px(40, 18, GR);

    // render progress bar
    const cycle = 7, p = Math.min(1, (t % cycle) / (cycle - 1));
    const fill = Math.round(p * 29);
    for (let y = 25; y <= 27; y++) for (let i = 0; i < 29; i++) {
      const x = 7 + i;
      const lead = y === 26 && i === Math.min(fill, 28);
      px(x, y, lead ? BL : i < fill ? DK : GR, 1, i < fill || lead ? 1 : 0.85);
    }
    ctx.globalAlpha = 1;
  };

  const drawField = (f, t) => {
    if (f.card.dataset.pattern === 'render') return drawRender(f, t);
    const { ctx, w, h, cell } = f;
    const dark = getComputedStyle(f.card).color === 'rgb(255, 255, 255)';
    const ink = dark ? '#f1f1f1' : '#232324';
    ctx.clearRect(0, 0, w, h);
    let W = Math.floor(w / cell), H = Math.floor(h / cell);
    let ox = 0, oy = 0;
    if (f.card.dataset.pattern === 'grid') {
      // snap to whole blocks so every block has a closing right/bottom frame, then centre
      W = Math.floor((W - 1) / 6) * 6 + 1; H = Math.floor((H - 1) / 5) * 5 + 1;
      ox = (w - W * cell) / 2; oy = (h - H * cell) / 2;
    }
    const gap = Math.max(1, cell * 0.14);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const v = f.fn(x, y, t + f.seed, W, H);
        if (v <= 0.1) continue;
        // sparse accent pixels for the brand blue
        const accent = ((x * 31 + y * 17 + Math.floor(t * 2)) % 41) === 0;
        ctx.fillStyle = accent ? '#0099ff' : ink;
        ctx.globalAlpha = accent ? 1 : Math.min(1, 0.15 + v * 0.85);
        ctx.fillRect(ox + x * cell + gap / 2, oy + y * cell + gap / 2, cell - gap, cell - gap);
      }
    }
    ctx.globalAlpha = 1;
  };

  const fieldIO = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const f = fields.find(f => f.canvas === e.target);
      if (f) f.visible = e.isIntersecting;
    });
  });
  fields.forEach(f => { sizeField(f); fieldIO.observe(f.canvas); drawField(f, 0); });

  let resizeT;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => fields.forEach(f => { sizeField(f); drawField(f, performance.now() / 1000); }), 120);
  });

  if (!reduce) {
    let last = 0;
    const loop = (now) => {
      if (now - last > 1000 / 24) { // pixel-art cadence, cheap on CPU
        last = now;
        fields.forEach(f => f.visible && drawField(f, now / 1000));
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ---------- autoplay videos on mobile too ----------
     Muted + playsinline autoplays on iOS/Android. If the browser still blocks it
     (e.g. iPhone Low Power Mode / Data Saver), start it on the first tap or touch,
     and resume whenever it scrolls back into view or the tab becomes visible. */
  const vids = $$('video');
  const tryPlay = (v) => {
    if (!v.paused) return;
    v.muted = true; v.defaultMuted = true; v.playsInline = true;
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  };
  vids.forEach(v => {
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    v.addEventListener('canplay', () => tryPlay(v), { once: true });
    tryPlay(v);
  });
  const unlock = () => vids.forEach(tryPlay);
  ['touchstart', 'touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) unlock(); });
  const vidIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) tryPlay(e.target); }));
  vids.forEach(v => vidIO.observe(v));

  /* ---------- hero video → canvas (same white as the page on every device) ---------- */
  (() => {
    const video = $('.hero__video'), canvas = $('.hero__canvas');
    if (!video || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) { canvas.hidden = true; return; }
    const poster = new Image();
    poster.src = video.getAttribute('poster');
    let visible = true, w = 0, h = 0;

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = canvas.width = Math.max(1, Math.round(r.width * dpr));
      h = canvas.height = Math.max(1, Math.round(r.height * dpr));
      paint();
    };
    const paint = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      try {
        if (video.readyState >= 2) ctx.drawImage(video, 0, 0, w, h);
        else if (poster.complete && poster.naturalWidth) ctx.drawImage(poster, 0, 0, w, h);
      } catch (err) { canvas.hidden = true; }   // fall back to the plain video
    };
    const loop = () => {
      if (visible && !video.paused) paint();
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(loop);
      else requestAnimationFrame(loop);
    };
    poster.onload = paint;
    video.addEventListener('loadeddata', paint);
    video.addEventListener('playing', paint);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(canvas);
    window.addEventListener('resize', size);
    size();
    loop();
  })();

  /* ---------- contact form → Formspree ---------- */
  const form = $('#contactForm');
  const status = $('.form__status', form);
  const btn = $('.btn', form);
  const to = form.dataset.to;
  const setStatus = (msg, err) => { status.style.color = err ? '#e5484d' : ''; status.textContent = msg; };
  const configured = !form.getAttribute('action').includes('YOUR_FORM_ID');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    let ok = true;
    $$('[required]', form).forEach(input => {
      const valid = input.type === 'email' ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value) : input.value.trim() !== '';
      input.closest('.field').classList.toggle('is-invalid', !valid);
      if (!valid) ok = false;
    });
    if (!ok) return setStatus('PLEASE COMPLETE THE HIGHLIGHTED FIELDS.', true);

    const data = new FormData(form);
    data.set('_subject', `New project enquiry — ${data.get('service')} — ${data.get('name')}`);

    // Until a Formspree ID is set, fall back to the visitor's email app
    if (!configured) {
      const body = ['name', 'email', 'company', 'service', 'message']
        .map(k => `${k.toUpperCase()}: ${data.get(k) || '-'}`).join('\n');
      window.location.href = `mailto:${to}?subject=${encodeURIComponent(data.get('_subject'))}&body=${encodeURIComponent(body)}`;
      return setStatus(`OPENING YOUR EMAIL APP — SEND THE MESSAGE TO ${to.toUpperCase()} ●`);
    }

    btn.disabled = true;
    setStatus('SENDING…');
    try {
      const res = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      if (res.ok) {
        form.reset();
        setStatus('THANK YOU — MESSAGE SENT. WE WILL BE IN TOUCH WITHIN ONE BUSINESS DAY. ●');
      } else {
        const json = await res.json().catch(() => ({}));
        const msg = json.errors ? json.errors.map(er => er.message).join(', ') : 'SOMETHING WENT WRONG.';
        setStatus(`${msg.toUpperCase()} PLEASE EMAIL ${to.toUpperCase()}`, true);
      }
    } catch {
      setStatus(`NETWORK ERROR. PLEASE EMAIL ${to.toUpperCase()}`, true);
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------- seamless right→left loops (ticker + brand strip) ----------
     Repeat the items until one "unit" is wider than the screen, then append an
     identical copy of that unit. Animating to -50% lands exactly where the copy
     started, so the loop never visibly resets. Duration scales with width so the
     speed (px/s) stays constant on every screen size. */
  const seamless = (track, speed) => {
    if (!track) return;
    const base = [...track.children].map(n => n.cloneNode(true));
    let lastUnit = 0;
    const cloneAll = (nodes) => nodes.forEach(n => {
      const c = n.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
    });
    const build = () => {
      track.replaceChildren(...base.map(n => n.cloneNode(true)));
      const one = track.scrollWidth;
      if (!one) return;
      while (track.scrollWidth < window.innerWidth * 1.1) cloneAll(base);
      const unit = track.scrollWidth;
      cloneAll([...track.children]);
      track.style.animationDuration = `${unit / speed}s`;
      lastUnit = unit;
    };
    const rebuildIfChanged = () => {
      // re-measure only if fonts/images changed the size, to avoid needless restarts
      const probe = track.cloneNode(false);
      probe.style.cssText = 'position:absolute;visibility:hidden;animation:none';
      base.forEach(n => probe.appendChild(n.cloneNode(true)));
      track.parentNode.appendChild(probe);
      let w = probe.scrollWidth, reps = 1;
      while (w * reps < window.innerWidth * 1.1) reps++;
      probe.remove();
      if (Math.abs(w * reps - lastUnit) > 2) build();
    };
    build();
    if (document.fonts) document.fonts.ready.then(rebuildIfChanged);
    window.addEventListener('load', rebuildIfChanged);
    let rt, lastW = window.innerWidth;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => { if (window.innerWidth !== lastW) { lastW = window.innerWidth; build(); } }, 200);
    });
  };
  seamless($('.marquee__track'), 30);   // px per second
  seamless($('.brands__track'), 42);

  /* ---------- year ---------- */
  const y = $('#year');
  if (y) y.textContent = new Date().getFullYear();
})();
