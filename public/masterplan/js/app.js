/* SALA — Interactive master plan map engine (v2, GSAP)
   Built from Figma section 31:3900 "UI MASTER PLAN SECTION".
   Layouts:  data-mm="section" (website section)  ·  data-mm="page" (full-screen Masterplan page)
   Motion:   GSAP 3 (core) — camera tweens with inertia, map transitions,
             staggered marker reveals, drawn highlight strokes, road light runs.          */
(function () {
  'use strict';

  var D = window.SALA_DATA;
  var I = window.SALA_ICONS;
  var G = window.gsap;
  var IMG = 'assets/img/';
  var OVERVIEW_IMAGE = IMG + 'map-overview-figma.webp';
  var OVERVIEW_PREVIEW = IMG + 'map-overview-figma-preview.jpg';
  var URBAN_PREVIEW = IMG + 'map-3d-v95-preview.jpg';
  var OVERVIEW_IMAGE_FALLBACK = IMG + 'map-overview-figma.png';
  var URBAN_IMAGE_FALLBACK = IMG + 'map-3d-v95-fallback.jpg';
  var URBAN_MASK_IMAGE = IMG + 'map-3d-mask-2.png';
  var NS = 'http://www.w3.org/2000/svg';

  var homeEmbed = new URLSearchParams(location.search).get('embed') === 'homepage';
  var previewDialog = homeEmbed ? window.frameElement?.closest('dialog.home-map-preview') : null;
  if (homeEmbed) document.documentElement.classList.add('mm-home-embed');


  /* Project and amenity popover statuses (Figma 31433:19060). */
  var PANEL_STATUS = {
    open: 'Đang mở bán', completed: 'Đã hoàn thành', closed: 'Chưa mở bán',
    developing: 'Đang phát triển', construction: 'Đang xây dựng', operating: 'Đang vận hành'
  };

  var CONFIG = {
    /* v9.6: urban 3D map background = the client's graded render; set to null to go back to map-3d.webp + CSS grade */
    master3dBaked: 'map-3d-v95.webp',
    /* views: 'overview' (location map) → click the SALA pin → 'tod' (green TOD plan, still in
       "Bản đồ tổng quan" mode) · 'urban' (3D master map) · 'amenity' (top-view amenities) */
    mapOf: { overview: 'overview', tod: 'plan2d', urban: 'master3d', amenity: 'amenity' }
  };

  var MAPS = {
    overview: { w: 2030, h: 1471, bounds: [175.9, 386.8, 1413.7, 1148.7] },   /* = the v8.4 artwork (3402 x 2094) registered on the old HD map */
    plan2d: { w: 2030, h: 1471, bounds: [0, 0, 2030, 1471] },
    master3d: { w: 1648, h: 920, bounds: [0, 0, 1648, 920] },
    amenity: { w: 1648, h: 920, bounds: [0, 0, 1648, 920] }   /* v9.7: Tiện ích uses the urban 3D render too */
  };

  var LAYOUTS = {
    'section-desktop': { dw: 1344, dh: 536, cams: { overview: [793, 809, 1], plan2d: [1243, 527, 1], master3d: [855, 438, 1], amenity: [855, 438, 1] } },
    'section-mobile': { dw: 390, dh: 544, cams: { overview: [768.525, 840.7, 1.23], plan2d: [1363, 396, 1], master3d: [953.5, 382.5, .87], amenity: [825, 377.5, .832] } },
    'page-desktop': { dw: 1440, dh: 810, cams: { overview: [792, 808.5, 1.405], plan2d: [1230, 503, 1], master3d: [886.4, 418.4, 1.289], amenity: [886.4, 418.4, 1.289] } },
    'page-landscape': { dw: 932, dh: 430, cams: { overview: [776, 839, 0.7026], plan2d: [1279, 532, 0.6207], master3d: [789.5, 320.4, 0.9667], amenity: [789.5, 320.4, 0.9667] } }
  };

  /* ---------- helpers ---------- */
  function isUrbanMap(map) { return map === 'master3d' || map === 'amenity'; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function svgEl(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
  /* ---------- path lights: every road light fades to 0% at its head and its tail ----------
     A light is the road stroked in the light colour (soft glow + bright core), revealed only through a
     mask made of soft radial dots sitting at fixed points along the path. Each dot's opacity comes from a
     profile function of its arc position, so brightness is shaped *along the path*: it never starts or
     ends on a solid edge — not at the comet's head or tail, and not at the road's own start/end
     (every profile is multiplied by an end taper that is 0 at both ends of the road). */
  var LIGHT_N = 0;
  function cometGradDefs(id) {
    return '<radialGradient id="' + id + '"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#fff" stop-opacity=".6"/>' +
      '<stop offset=".7" stop-color="#fff" stop-opacity=".15"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>';
  }
  function smooth(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function taper(s, L, E) { return smooth(s / E) * smooth((L - s) / E); }
  var PROFILES = {
    /* comet: soft head (gaussian ahead of the front) + long tail fading to 0 behind it */
    comet: function (s, L, st, o) {
      var x = st.front - s, v;
      if (x < 0) v = Math.exp(-(x * x) / (o.head * o.head));
      else if (x < o.tail) v = Math.pow(1 - x / o.tail, 1.7);
      else return 0;
      return v * taper(s, L, o.endFade);
    },
    /* Closed boundaries keep the head and tail continuous across the starting point. */
    loop: function (s, L, st, o) {
      var back = (st.front - s + L) % L;
      if (back < o.tail) return Math.pow(1 - back / o.tail, 1.7);
      var ahead = (L - back) / o.head;
      return Math.exp(-ahead * ahead);
    },
    /* band: the whole road lit, tapered at both ends; st.p wipes it on with a soft leading edge */
    band: function (s, L, st, o) {
      var W = L * 0.3, f = st.p * (L + W);
      return taper(s, L, L * o.bandFade) * smooth((f - s) / W);
    }
  };
  /* ---------- light engine: all road / outline lights of a map are drawn on ONE screen-space canvas ----------
     (the previous per-light SVG masks + blur filters had to be re-rasterised every frame and made pan/zoom lag).
     Each light keeps its path only for geometry (sampled once); every frame the engine strokes short segments whose
     alpha follows the light's profile, in screen space with the map camera, so it stays crisp at any zoom. */
  function lightEngine(svg) {
    if (svg.__eng) return svg.__eng;
    var host = svg.__host;   /* { app, map } set by the map builder */
    var cv = el('canvas', 'mm-lightcv'), ctx = cv.getContext('2d');
    var L = host.app.layers[host.map];
    L.el.insertBefore(cv, L.markersEl);
    var eng = svg.__eng = { cv: cv, ctx: ctx, lights: [], w: 0, h: 0 };
    eng.tick = function () {
      var app = host.app;
      if (L.el.style.visibility === 'hidden' || !app.fw) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(app.fw * dpr), H = Math.round(app.fh * dpr);
      if (W !== eng.w || H !== eng.h) { cv.width = eng.w = W; cv.height = eng.h = H; cv.style.width = app.fw + 'px'; cv.style.height = app.fh + 'px'; }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
      var cam = L.cam, k = cam.s * dpr;
      ctx.setTransform(k, 0, 0, k, cam.tx * dpr, cam.ty * dpr);
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      for (var i = 0; i < eng.lights.length; i++) eng.lights[i].paint(ctx);
    };
    G.ticker.add(eng.tick);
    return eng;
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
  }
  /* o: { color, core, width, glowWidth, spacing, profile, head, tail, endFade, bandFade } (sizes in the path's own units) */
  function makeLight(svg, parent, d, o) {
    var geo = svgEl('path', { 'class': 'mm-light-geo', d: d, fill: 'none', stroke: 'none' });
    parent.appendChild(geo);
    var eng = lightEngine(svg), prof = PROFILES[o.profile || 'comet'];
    var g = { opacity: 1 };   /* GSAP tweens this like an element's opacity */
    var lt = { g: g, path: geo, pts: null, len: 0, st: { front: -1e9, p: 0, u: null } };
    function build() {
      var L = geo.getTotalLength(); if (!L) return false;
      var M = geo.getCTM(); if (!M) return false;
      /* map units per path unit (3D roads are drawn at 1.289x and scaled down) */
      var sc = Math.sqrt(M.a * M.a + M.b * M.b), step = Math.max(1.5, (o.spacing || 6) / 3);
      var n = Math.max(2, Math.ceil(L / step)), pts = new Float32Array((n + 1) * 3);
      for (var i = 0; i <= n; i++) {
        var s = L * i / n, q = geo.getPointAtLength(s);
        pts[i * 3] = M.a * q.x + M.c * q.y + M.e; pts[i * 3 + 1] = M.b * q.x + M.d * q.y + M.f; pts[i * 3 + 2] = s;
      }
      lt.pts = pts; lt.n = n; lt.len = L; lt.sc = sc; lt.gap = step * sc * 4; return true;
    }
    lt.paint = function (ctx) {
      if (g.opacity < 0.01) return;
      if (!lt.pts && !build()) return;
      var L = lt.len, pts = lt.pts, n = lt.n, st = lt.st;
      if (st.u != null) st.front = o.profile === 'loop' ? st.u * L : -2 * o.head + st.u * (L + o.tail + 3 * o.head);
      var passes = o.glowWidth ? [[o.color, o.glowWidth * 1.5, 0.07], [o.color, o.glowWidth, 0.12], [o.color, o.glowWidth * 0.55, 0.2], [o.color, o.glowWidth * 0.28, 0.3], [o.core || o.color, o.width, 0.95]]
                               : [[o.core || o.color, o.width, 0.95]];
      /* visible range only (comets cover a short stretch) */
      var i0 = 0, i1 = n;
      if (o.profile !== 'band' && o.profile !== 'loop') { var a0 = st.front - o.tail, a1 = st.front + o.head * 2.2; i0 = Math.max(0, Math.floor(a0 / L * n)); i1 = Math.min(n, Math.ceil(a1 / L * n)); }
      if (i1 <= i0) return;
      /* alpha along the stretch, quantised: contiguous runs of equal alpha are stroked as ONE polyline
         (no per-segment seams), so the light reads as a single smooth stroke at any zoom */
      var lv = lt.lv || (lt.lv = new Float32Array(n + 1)), Q = 24;
      for (var i = i0; i < i1; i++) {
        var j = i * 3;
        lv[i] = (Math.abs(pts[j + 3] - pts[j]) + Math.abs(pts[j + 4] - pts[j + 1]) > lt.gap) ? -1
          : Math.round(prof((pts[j + 2] + pts[j + 5]) / 2, L, st, o) * Q) / Q;
      }
      for (var p = 0; p < passes.length; p++) {
        var col = passes[p][0], a = passes[p][2] * g.opacity;
        ctx.lineWidth = passes[p][1] * lt.sc;
        var k = i0;
        while (k < i1) {
          var q = lv[k], e = k;
          while (e + 1 < i1 && lv[e + 1] === q) e++;
          if (q > 0.02) {
            ctx.strokeStyle = hexA(col, a * q);
            ctx.beginPath(); ctx.moveTo(pts[k * 3], pts[k * 3 + 1]);
            for (var m = k + 1; m <= e + 1; m++) ctx.lineTo(pts[m * 3], pts[m * 3 + 1]);
            ctx.stroke();
          }
          k = e + 1;
        }
      }
    };
    lt.draw = function () { };
    eng.lights.push(lt);
    /* comet runner: front travels from before the start until the whole tail has left the end */
    lt.run = function (dur, delay, gap) {
      lt.tween = G.fromTo(lt.st, { u: 0 }, { u: 1, duration: dur, ease: 'none', repeat: -1, repeatDelay: gap == null ? 1 : gap, delay: delay || 0 });
      return lt;
    };
    /* a single linear pass (used by the per-map comet scheduler) */
    lt.pass = function (dur) { return G.fromTo(lt.st, { u: 0 }, { u: 1, duration: dur, ease: 'none' }); };
    /* one pass of the comet (e.g. around a building outline on hover) */
    lt.once = function (dur) {
      G.killTweensOf(lt.st); G.killTweensOf(g); G.set(g, { opacity: 1 });
      return G.fromTo(lt.st, { u: 0 }, { u: 1, duration: dur, ease: 'power1.inOut' });
    };
    /* band: wipe on (p 0 → 1) / off */
    lt.show = function (dur, delay) { G.killTweensOf(lt.st); if (!delay) G.killTweensOf(g); G.to(g, { opacity: 1, duration: 0.2, overwrite: 'auto', delay: delay || 0 }); return G.fromTo(lt.st, { p: 0 }, { p: 1, duration: dur, ease: 'power2.inOut', delay: delay || 0 }); };
    lt.hide = function (dur, delay) { return G.to(g, { opacity: 0, duration: dur || 0.4, delay: delay || 0, overwrite: 'auto' }); };
    lt.full = function () { lt.st.p = 1; };
    return lt;
  }
  /* One road-light look for every map (overview + urban 3D): same colours, sizes and timing.
     S scales the sizes into the path's own units (3D roads are drawn at 1.289× and scaled down). */
  var ROAD_FX = {
    hl: { color: '#f4c46c', core: '#ffe7b0', width: 3.2, glowWidth: 18, radius: 26, spacing: 10, profile: 'band', bandFade: 0.14 },
    comet: { color: '#f0bd63', core: '#fff4d8', width: 3.4, glowWidth: 14, radius: 26, spacing: 10, profile: 'comet', head: 45, tail: 300, endFade: 140 }
  };
  var ROAD_FX_SIZE = ['width', 'glowWidth', 'radius', 'spacing', 'head', 'tail', 'endFade'];
  function roadLights(svg, g, d, S, grad, glowId, softId, dur, gap, tint) {
    function cfg(base, filter) {
      var o = { grad: grad, glowFilter: filter };
      for (var k in base) o[k] = base[k];
      if (tint) { o.color = tint.color; o.core = tint.core; }   /* e.g. a Metro line lights up in its own dash colour */
      ROAD_FX_SIZE.forEach(function (k) { if (o[k] != null) o[k] *= S; });
      return o;
    }
    var hl = makeLight(svg, g, d, cfg(ROAD_FX.hl, glowId));
    G.set(hl.g, { opacity: 0 });
    if (dur === null) return { hl: hl };
    var comet = makeLight(svg, g, d, cfg(ROAD_FX.comet, softId));
    comet.st.u = 1;   /* parked past the end: invisible until its turn */
    /* idle lights: once in a while, one road at a time (a calm map, feedback 02/11) — not every road on a loop */
    var list = svg.__comets || (svg.__comets = []);
    list.push({ lt: comet, dur: dur });
    if (!svg.__cometLoop) { svg.__cometLoop = true; G.delayedCall(G.utils.random(1.5, 3), function () { cometLoop(list); }); }
    return { hl: hl, comet: comet };
  }
  var COMET_GAP = [6, 10];   /* seconds of quiet between two passes on the same map */
  function cometLoop(list) {
    var last = -1;
    (function next() {
      if (!list.length) return;
      var i = Math.floor(Math.random() * list.length);
      if (list.length > 1 && i === last) i = (i + 1) % list.length;
      last = i;
      list[i].lt.pass(list[i].dur).eventCallback('onComplete', function () { G.delayedCall(G.utils.random(COMET_GAP[0], COMET_GAP[1]), next); });
    })();
  }
  /* where each display mode lives; the single-file test build overrides this with hash routes */
  var MODE_HREF = window.SALA_MODE_HREF || { section: 'index.html', page: 'masterplan.html' };
  function modeHref(mode, view, option) {
    var base = MODE_HREF[mode], params = new URLSearchParams();
    if (view && view !== 'overview') params.set('view', view);
    if (option === '2') params.set('option', option);
    var v = params.toString();
    if (!v) return base;
    return base.indexOf('#') >= 0 ? base + (base.length > 1 ? '&' : '') + v : base + '#' + v;
  }
  function icon(svg, cls) { return '<span class="svg-icon' + (cls ? ' ' + cls : '') + '">' + svg + '</span>'; }
  function popoverIcon(name) { return '<img src="assets/map/popover-' + name + '.svg" alt="">'; }
  var tools = {
    plus: 'assets/map/tool-plus.svg',
    minus: 'assets/map/tool-minus.svg',
    'reset-centered': 'assets/map/tool-reset-centered.svg',
    expand: 'assets/map/tool-expand.svg',
    back: 'assets/map/tool-back.svg'
  };
  function toolIcon(name) {
    return '<span class="mm-tool-icon" aria-hidden="true"><img src="' + tools[name] + '" alt=""></span>';
  }
  function viewModeIcon(name) {
    var src = 'assets/map/mode-' + name;
    return '<span class="mm-option-icon" aria-hidden="true"><img src="' + src + '.svg" alt="">' +
      '<img src="' + src + '-selected.svg" alt=""></span>';
  }
  function amenityPinArt(name) {
    var src = 'assets/map/node-' + name;
    if (name !== 'hotel') return '<img class="mm-pin__art" src="' + src + '.svg" alt="">';
    return '<span class="mm-pin__art mm-pin__art--layered"><img src="' + src + '-icon.svg" alt=""></span>';
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var HOVER = window.matchMedia && matchMedia('(hover: hover)').matches;
  function done(anim) { return new Promise(function (r) { if (!anim) return r(); anim.eventCallback('onComplete', r); anim.eventCallback('onInterrupt', r); }); }
  function sleep(sec) { return new Promise(function (r) { G.delayedCall(REDUCED ? 0 : sec, r); }); }
  if (REDUCED) G.globalTimeline.timeScale(20);
  G.defaults({ ease: 'power2.out', duration: 0.6 });

  /* reverse an absolute M/L/C path so text reads left → right */
  function reversePath(d) {
    var t = d.match(/[MLC]|-?\d*\.?\d+(?:e-?\d+)?/g), i = 0, cur = null, segs = [], cmd;
    function pt() { var p = [t[i], t[i + 1]]; i += 2; return p; }
    while (i < t.length) {
      if (/[MLC]/.test(t[i])) cmd = t[i++];
      if (cmd === 'M') { cur = pt(); }
      else if (cmd === 'L') { var p = pt(); segs.push(['L', cur, p]); cur = p; }
      else if (cmd === 'C') { var c1 = pt(), c2 = pt(), e = pt(); segs.push(['C', cur, c1, c2, e]); cur = e; }
    }
    var out = 'M ' + cur.join(' ');
    for (var j = segs.length - 1; j >= 0; j--) {
      var s = segs[j];
      out += s[0] === 'L' ? ' L ' + s[1].join(' ') : ' C ' + s[3].join(' ') + ' ' + s[2].join(' ') + ' ' + s[1].join(' ');
    }
    return out;
  }

  function MasterMap(root) {
    this.root = root;
    this.mode = root.getAttribute('data-mm') === 'page' ? 'page' : 'section';
    this.hasOptions = root.hasAttribute('data-mm-options');
    this.option = this.hasOptions && new URLSearchParams(location.hash.slice(1)).get('option') === '2' ? '2' : '1';
    this.view = 'overview';
    this.active = 'overview';
    this.busy = false;
    this.layers = {};
    this.pending = {};   /* map images not requested yet (see lazy / loadMap) */
    this.markers = { overview: [], plan2d: [], master3d: [], amenity: [] };
    this.selection = null;
    this.hovered = null;
    this.padRight = 0;
    this.build();
    root.querySelector('.mm-startup')?.remove();
    this.bind();
    this.measure();
    var self = this;
    Object.keys(MAPS).forEach(function (k) { self.layers[k].cam = self.defaultCam(k); self.apply(k); });
    this.showLayer('overview');
    this.updateChrome();
    /* arriving from the other display mode: open straight on the same view */
    var want = (location.hash.match(/view=(tod|urban|amenity)/) || [])[1];
    if (want === 'tod') want = 'urban';
    this.intro(want);
  }
  var P = MasterMap.prototype;

  /* ---------- DOM ---------- */
  P.build = function () {
    var root = this.root, self = this;
    root.classList.add(this.mode === 'page' ? 'mm-page' : 'mm-section');
    if (this.hasOptions) root.dataset.option = this.option;

    if (this.mode === 'section') {
      var head = el('div', 'mm-heading');
      head.append(
        el('h2', 'mm-title', D.titles.overview.map(esc).join('<br>')),
        el('p', 'mm-desc', esc(D.descriptions.overview))
      );
      root.appendChild(head);
      if (this.hasOptions) this.buildOptionPicker(head);
      /* the outer "Bản đồ tổng quan / Bản đồ khu đô thị" switch is gone: the embed uses the same single
         3-tab bar as the full page (feedback 02/11), placed inside the map */
    }

    var frame = this.frame = el('div', 'mm-frame is-flags-loading');
    root.appendChild(frame);
    if (this.hasOptions && this.mode === 'page') {
      var demoHeader = el('div', 'mm-demo-header');
      this.buildOptionPicker(demoHeader);
      frame.appendChild(demoHeader);
    }
    var stage = this.stage = el('div', 'mm-stage');
    stage.setAttribute('aria-label', 'Bản đồ tương tác SALA');
    stage.inert = true;
    frame.appendChild(stage);
    /* a soft dark fade at the bottom of the screen (black 30% → 0%, fixed while zooming) so the logo and tab bar read on any map */
    frame.appendChild(el('div', 'mm-bottomfade'));

    Object.keys(MAPS).forEach(function (k) {
      var L = el('div', 'mm-layer');
      L.setAttribute('data-map', k);
      var canvas = el('div', 'mm-canvas');
      canvas.style.width = MAPS[k].w + 'px'; canvas.style.height = MAPS[k].h + 'px';
      var markers = el('div', 'mm-markers');
      L.appendChild(canvas); L.appendChild(markers);
      stage.appendChild(L);
      G.set(L, { autoAlpha: 0 });
      self.layers[k] = { el: L, canvas: canvas, markersEl: markers, cam: { s: 1, tx: 0, ty: 0 } };
    });
    this.buildOverview(); /* buildPlan() kept but not built: 2D TOD step dropped */ this.buildMaster(); this.buildAmenity();

    this.veil = el('div', 'mm-map-veil');
    frame.appendChild(this.veil);
    G.set(this.veil, { autoAlpha: 0 });
    this.loader = el('div', 'mm-loader', '<img src="' + IMG + 'pattern-sala.webp" alt="">');
    frame.appendChild(this.loader);
    G.set(this.loader, { autoAlpha: 0, scale: 0.6 });
    var mapError = this.mapError = el('div', 'mm-map-error',
      '<p role="status">Ảnh bản đồ Tổng quan chưa tải được.</p><button type="button">Tải lại ảnh</button>');
    mapError.querySelector('button').addEventListener('click', function () {
      if (!self.busy) self.intro(self.view);
    });
    frame.appendChild(mapError);

    var ctr = this.controls = el('div', 'mm-controls');
    var light = ' mm-ctrl--light';
    ctr.innerHTML =
      '<div class="mm-ctrl mm-ctrl--light"><button type="button" data-act="zin" aria-label="Phóng to">' + toolIcon('plus') + '</button></div>' +
      '<div class="mm-ctrl mm-ctrl--light"><button type="button" data-act="zout" aria-label="Thu nhỏ">' + toolIcon('minus') + '</button></div>' +
      '<div class="mm-ctrl' + light + '" data-ctrl="reload"><button type="button" data-act="reload" aria-label="Đặt lại bản đồ">' + toolIcon('reset-centered') + '</button></div>' +
      (this.mode === 'page' ? '<div class="mm-ctrl mm-ctrl--light"><button type="button" data-act="full" aria-label="Toàn màn hình">' + toolIcon('expand') + '</button></div>' : '');
    /* Quay về always restores the Overview section. */
    var toPage = this.mode === 'section', tipTxt = toPage ? 'Xem toàn màn hình' : 'Quay về';
    var mb = el('div', 'mm-ctrl' + light + ' mm-ctrl--mode',
      '<button type="button" data-act="mode" aria-label="' + tipTxt + '" data-tip="' + tipTxt + '">' + toolIcon(toPage ? 'expand' : 'back') + '</button>');
    mb.querySelector('button').addEventListener('click', function () {
      location.href = toPage ? modeHref('page', self.view, self.option) : modeHref('section', 'overview');
    });
    if (this.hasOptions) {
      this.viewControls = el('div', 'mm-view-controls',
        '<div class="mm-ctrl mm-ctrl--light"><button type="button" data-act="project-view" aria-label="Chế độ xem dự án">' + viewModeIcon('project') + '</button></div>' +
        '<div class="mm-ctrl mm-ctrl--light"><button type="button" data-act="amenity-view" aria-label="Chế độ xem tiện ích">' + viewModeIcon('amenity') + '</button></div>');
      this.viewControls.hidden = true;
      this.viewControls.setAttribute('role', 'group');
      this.viewControls.setAttribute('aria-label', 'Chế độ xem khu đô thị');
      ctr.appendChild(this.viewControls);
    }
    if (!homeEmbed) ctr.appendChild(mb);
    /* hover tooltips on the tools (their own label, Sala gold, to the right of the column) */
    ctr.querySelectorAll('button[data-act]:not([data-act="mode"])').forEach(function (b) { b.setAttribute('data-tip', b.getAttribute('aria-label')); });
    frame.appendChild(ctr);


    var legendId = 'mm-legend-panel-' + this.mode;
    // Crop the seven symbols from the map artwork at the offsets used in Figma.
    var legendRows = [
      ['Cầu/Hầm hiện có', 'Existing Bridge / Tunnel', 47, 24],
      ['Cầu xây mới', 'Newly Built Bridge', 75, 25],
      ['Tuyến Metro 1', 'Metro Line 1', 107, 19],
      ['Tuyến Metro 2', 'Metro Line 2', 134, 19],
      ['Tuyến đường sắt', 'Railway Line', 163, 18],
      ['Trạm dừng Metro', 'Metro Station', 192, 21],
      ['Đại lộ/Đường cao tốc', 'Boulevard / Expressway', 221, 19]
    ].map(function (row) {
      return '<li><span class="mm-legend__symbol" aria-hidden="true" style="--symbol-top:-' +
        row[2] + 'px;--symbol-height:' + row[3] + 'px"></span><span>' + esc(row[0]) +
        '<small lang="en">' + esc(row[1]) + '</small></span></li>';
    }).join('');
    this.legend = el('div', 'mm-legend',
      '<ul class="mm-legend__panel" id="' + legendId + '" aria-label="Ký hiệu bản đồ" hidden>' + legendRows + '</ul>' +
      '<button type="button" class="mm-legend__toggle" aria-controls="' + legendId +
      '" aria-expanded="false" aria-label="Mở chú thích bản đồ"><span>Chú thích</span>' +
      '<img class="mm-legend__list" src="assets/map/legend-list.svg" alt="">' +
      '<img class="mm-legend__expand" src="assets/map/legend-expand.svg" alt="">' +
      '<img class="mm-legend__close" src="assets/map/legend-collapse.svg" alt=""></button>');
    this.legend.querySelector('button').addEventListener('click', function () {
      self.legendPreference = this.getAttribute('aria-expanded') !== 'true';
      if (self.legendPreference) self.setMapMenuOpen(false);
      self.setLegendExpanded(self.legendPreference);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || self.legend.hidden || !self.legend.classList.contains('is-expanded')) return;
      self.legendPreference = false;
      self.setLegendExpanded(false);
      self.legend.querySelector('button').focus({ preventScroll: true });
    });
    frame.appendChild(this.legend);

    var bar = this.ptabs = el('div', 'mm-ptabs',
      '<button type="button" class="mm-ptabs__trigger" aria-expanded="false"><span class="mm-ptabs__emblem" aria-hidden="true"><img src="assets/map/sala-pin-pattern.webp" alt=""></span>' +
        '<span class="mm-ptabs__label">Tổng quan</span><img class="mm-ptabs__chevron" src="assets/map/view-switch-chevron.svg" alt=""></button>' +
      '<div class="mm-ptabs__dropdown" hidden inert><div class="mm-ptabs__choices" role="group" aria-label="Chế độ bản đồ">' +
        '<button type="button" data-go="amenity"><span>Tiện ích</span></button>' +
        '<button type="button" data-go="urban"><span>Khu đô thị</span></button>' +
        '<button type="button" data-go="overview"><span>Tổng quan</span></button></div>' +
        '<button type="button" class="mm-ptabs__close" aria-label="Đóng danh sách chế độ">' +
          '<img src="assets/map/view-switch-close.svg" alt=""></button></div>');
    var switchTrigger = bar.querySelector('.mm-ptabs__trigger');
    var switchDropdown = bar.querySelector('.mm-ptabs__dropdown');
    function setSwitchOpen(open, restoreFocus, focusCurrent) {
      if (open === !switchDropdown.hidden) return;
      if (open && self.mobile && self.legend.classList.contains('is-expanded')) {
        self.legendPreference = false;
        self.setLegendExpanded(false);
      }
      switchTrigger.setAttribute('aria-expanded', String(open));
      switchTrigger.inert = open;
      switchTrigger.hidden = open;
      switchDropdown.inert = !open;
      switchDropdown.hidden = !open;
      if (open && focusCurrent) {
        var current = switchDropdown.querySelector('[aria-pressed="true"]');
        if (current) current.focus({ preventScroll: true });
      } else if (restoreFocus) switchTrigger.focus({ preventScroll: true });
    }
    this.setMapMenuOpen = setSwitchOpen;
    switchTrigger.addEventListener('click', function (event) { if (!self.busy) setSwitchOpen(true, false, event.detail === 0); });
    switchDropdown.addEventListener('click', function (event) {
      // Only keyboard activation needs focus restored to the collapsed trigger.
      if (event.target.closest('button')) setSwitchOpen(false, event.detail === 0);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || switchDropdown.hidden) return;
      event.preventDefault();
      event.stopPropagation();
      setSwitchOpen(false, true);
    });
    bar.addEventListener('focusout', function (event) {
      if (event.relatedTarget && !bar.contains(event.relatedTarget)) setSwitchOpen(false, false);
    });
    document.addEventListener('pointerdown', function (event) {
      if (!switchDropdown.hidden && !bar.contains(event.target)) setSwitchOpen(false, false);
    });
    frame.appendChild(bar);

    /* hover card */
    this.card = el('div', 'mm-card');
    this.card.setAttribute('aria-hidden', 'true');
    frame.appendChild(this.card);
    G.set(this.card, { autoAlpha: 0 });

    var panel = this.panel = el('aside', 'mm-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-hidden', 'true');
    panel.inert = true;
    panel.innerHTML = '<div class="mm-panel__head"><span class="mm-panel__kind"></span>' +
      '<button type="button" class="mm-panel__close" aria-label="Đóng">' + popoverIcon('close') + '</button></div>' +
      '<div class="mm-panel__body"></div><div class="mm-panel__foot"></div>';
    frame.appendChild(panel);
    this.hint = el('div', 'mm-hint');
    frame.appendChild(this.hint);
    this.buildRotateHint();
  };

  /* portrait phone: a non-blocking pill suggests turning the phone; the map stays fully usable upright.
     Closes on ×, on its own after 7 s, or as soon as the phone is turned; shown once per session. */
  P.buildRotateHint = function () {
    var self = this, h = this.rotHint = el('div', 'mm-rothint');
    h.setAttribute('role', 'status');
    h.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="7" y="2.5" width="10" height="17" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M19.5 14.5a6.5 6.5 0 0 1-5 6.3M18 19.5l1.6 1.4-1.4 1.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<span>Xoay ngang để xem rõ hơn</span><button type="button" aria-label="Đóng gợi ý">×</button>';
    this.frame.appendChild(h);
    G.set(h, { autoAlpha: 0, y: -8 });
    var shown = false;
    function portrait() { return window.matchMedia('(max-width: 767px) and (orientation: portrait)').matches; }
    function hide() { clearTimeout(self.rotHintT); G.to(h, { autoAlpha: 0, y: -8, duration: 0.3, overwrite: true }); }
    this.showRotateHint = function () {
      var seen = false; try { seen = sessionStorage.getItem('sala-rot-hint') === '1'; } catch (e) { }
      if (shown || seen || !portrait() || self.layout === 'section-mobile') return;
      shown = true; try { sessionStorage.setItem('sala-rot-hint', '1'); } catch (e) { }
      G.to(h, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', delay: 0.6 });
      self.rotHintT = setTimeout(hide, 7600);
    };
    h.querySelector('button').addEventListener('click', hide);
    window.addEventListener('orientationchange', hide);
    window.addEventListener('resize', function () { if (!portrait()) hide(); });
  };

  P.buildRotate = function () {
    var r = this.rotate = el('div', 'mm-rotate');
    r.innerHTML = '<div class="mm-rotate__top"><h2><span>Hãy xoay ngang</span>điện thoại</h2>' +
      '<div class="mm-rings"><div><div><img src="' + IMG + 'phone-rotate.png" alt=""></div></div></div>' +
      '<p><span>Để trải nghiệm tốt nhất</span>Sala Mastermap</p></div>' +
      '<button type="button" class="mm-btn">Đã hiểu</button>';
    document.body.appendChild(r);
    var ok = false;
    try { ok = sessionStorage.getItem('sala-rotate-ok') === '1'; } catch (e) { }
    if (!ok) r.classList.add('is-on');
    r.querySelector('.mm-btn').addEventListener('click', function () {
      G.to(r, { autoAlpha: 0, duration: 0.4, onComplete: function () { r.classList.remove('is-on'); G.set(r, { clearProps: 'all' }); } });
      try { sessionStorage.setItem('sala-rotate-ok', '1'); } catch (e) { }
    });
  };

  /* every marker sits in a wrapper that only receives the camera position (CSS translate);
     the marker itself stays free for GSAP transforms */
  P.addMarker = function (map, node, x, y, anchor) {
    var wrap = el('div', 'mm-mk');
    wrap.appendChild(node);
    this.layers[map].markersEl.appendChild(wrap);
    var m = { el: node, wrap: wrap, x: x, y: y, anchor: anchor || 'none', w: 0, h: 0 };
    this.markers[map].push(m);
    return m;
  };

  P.buildOverview = function () {
    var c = this.layers.overview.canvas, self = this;
    c.appendChild(el('div', 'mm-ov-bg'));
    /* overview: the OpenStreetMap vector map (assets/map/overview.svg) baked with its sepia grade into a 2x raster
       (tools/bake_overview.cjs) — sharp, and as light to pan/zoom as a plain image */
    /* designer's raster map (map-tong.jpg). The OSM vector map + live labels (map-overview.webp, js/overview-labels.js)
       stay in the repo: set OV_VECTOR = true to switch back */
    c.appendChild(OV_VECTOR
      ? el('div', 'mm-ov-img is-baked', '<img src="' + IMG + 'map-overview.webp" alt="Bản đồ vị trí Hệ sinh thái SALA" draggable="false" decoding="async">')
      : el('div', 'mm-ov-img mm-ov-img--hd is-baked',
        '<img class="mm-bg-preview" alt="" draggable="false" fetchpriority="high">' +
        '<img class="mm-bg-full" alt="Bản đồ vị trí Hệ sinh thái SALA" draggable="false" decoding="async" fetchpriority="low">'));
    if (!OV_VECTOR) this.lazy(c.querySelector('.mm-ov-img--hd .mm-bg-full'), 'overview', OVERVIEW_IMAGE);
    /* Client overview export v8.4 (3402 x 2094). It is a tighter crop at a different scale than the old HD
       export, so it is registered on map-overview-hd.webp by matching 401 shared features (SIFT + RANSAC,
       median error 0.8 px, no rotation): new = 1.1421 x old-HD px + (291.9, 160.4). In map space it sits at
       (175.9, 386.8) 1237.8 x 761.9, so the zone, pin, roads and Metro overlays keep their coordinates. */
    this.buildOverviewRoads(c);
    var z = D.overview.zone;
    var zone = this.salaZone = el('button', 'mm-zone mm-zone--sala', I.salaZone);
    zone.type = 'button';
    zone.setAttribute('aria-label', 'Khám phá Khu đô thị Sala');
    zone.addEventListener('click', function () { if (!self.suppress) self.go('urban'); });
    zone.style.cssText = 'left:' + z.x + 'px;top:' + z.y + 'px;width:' + z.w + 'px;height:' + z.h + 'px';
    c.appendChild(zone);
    var boundary = el('img', 'mm-sala-boundary');
    boundary.src = 'assets/map/overview-sala-boundary.svg';
    boundary.alt = '';
    boundary.draggable = false;
    zone.prepend(boundary);
    zone.appendChild(el('span', 'mm-sala-flower',
      '<span class="mm-sala-ripple"></span><span class="mm-sala-ripple"></span>' +
      '<span class="mm-sala-flower__badge"><img src="assets/map/sala-pin-pattern.webp" alt=""></span>'));
    if (OV_VECTOR) this.buildOvLabels();
  };

  /* Overview: highlight layer over the brown arterial roads baked into map-tong.jpg.
     Idle: a soft gold light travels along each axis. Hover: the map dims, the road lights up
     (glow + bright core drawn on), and a name chip follows the pointer along the road. */
  P.buildOverviewRoads = function (c) {
    var self = this, W = MAPS.overview.w, H = MAPS.overview.h,
      R = (D.overviewRoads || []).concat(D.overviewTransit || []);
    if (!R.length) return;
    var svg = svgEl('svg', { 'class': 'mm-ovroads', width: W, height: H, viewBox: '0 0 ' + W + ' ' + H });
    svg.__host = { app: this, map: 'overview' };
    svg.innerHTML = '<defs><filter id="mmOvGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>' +
      '<filter id="mmOvSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>' + cometGradDefs('mmCometGradO') + '</defs>';
    this.ovDimRect = 'M 0 0 H ' + W + ' V ' + H + ' H 0 Z';
    this.ovDim = svgEl('path', { 'class': 'mm-ov-dim', d: this.ovDimRect, 'fill-rule': 'evenodd' });   /* v9.3: a path, so a hovered area can be cut out of the dim */
    svg.appendChild(this.ovDim);
    G.set(this.ovDim, { opacity: 0 });
    this.ovRoads = {};
    R.forEach(function (rd) {
      var metro = rd.kind === 'metro';
      var g = svgEl('g', { 'class': 'mm-ovroad' + (metro ? ' is-metro' : '') });
      var base = null;
      if (metro) {
        var gradId = 'mmMetroFade-' + rd.id;
        var grad = svgEl('linearGradient', { id: gradId, gradientUnits: 'userSpaceOnUse',
          x1: rd.x1, y1: rd.y1, x2: rd.x2, y2: rd.y2 });
        [[0, 0], [0.1, 1], [0.9, 1], [1, 0]].forEach(function (s) {
          grad.appendChild(svgEl('stop', { offset: (s[0] * 100) + '%',
            'stop-color': rd.color || '#6d7b36', 'stop-opacity': s[1] }));
        });
        svg.querySelector('defs').appendChild(grad);
        base = svgEl('path', { 'class': 'mm-ovroad__metro', d: rd.d,
          'stroke': 'url(#' + gradId + ')', 'stroke-dasharray': rd.dash || '8 13' });
        g.appendChild(base);
      }
      /* hover / reveal highlight (whole road, tapered to 0 at both ends) + idle comet — shared ROAD_FX look */
      var fx = roadLights(svg, g, rd.d, 1, 'mmCometGradO', 'mmOvGlow', 'mmOvSoft',
        rd.id === 'vvk-mct' ? null : rd.dur, 1, rd.light);
      var hit = svgEl('path', { 'class': 'mm-ovroad__hit', d: rd.d });
      g.appendChild(hit);
      svg.appendChild(g);
      self.ovRoads[rd.id] = { rd: rd, g: g, base: base, hl: fx.hl, comet: fx.comet, hit: hit, pts: null };
      function tag(e) {
        if (self.ovHover !== rd.id) self.hoverOvRoad(rd.id, true);
        if (self.ovHover === rd.id) self.showRoadTag('overview', self.ovRoads[rd.id], rd.name, e);
      }
      function hoverTag(e) { if (e.pointerType !== 'touch' && !e.buttons) tag(e); }
      hit.addEventListener('pointerenter', hoverTag);
      hit.addEventListener('pointermove', hoverTag);
      hit.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') self.hoverOvRoad(rd.id, false); });
      /* touch: tap a road to light it up, tap again (or elsewhere) to clear */
      hit.addEventListener('click', function (e) {
        if (self.suppress) return;
        if (self.ovHover === rd.id && e.pointerType === 'touch') return self.hoverOvRoad(rd.id, false);
        tag(e);
      });
    });
    /* named areas (v9.3): fill + 1 px rim + a comet once around the outline, name pinned at the top */
    (D.overviewAreas || []).forEach(function (ar) {
      var g = svgEl('g', { 'class': 'mm-ovarea' });
      var fill = svgEl('path', { 'class': 'mm-ovarea__fill', d: ar.d });
      var rim = svgEl('path', { 'class': 'mm-ovarea__rim', d: ar.d });
      g.appendChild(fill); g.appendChild(rim);
      var trace = makeLight(svg, g, ar.d, { grad: 'mmCometGradO', color: '#ffd98f', core: '#fff8ea', width: 1.8, glowWidth: 6, glowFilter: 'mmOvSoft', radius: 9, spacing: 3.5, profile: 'comet', head: 16, tail: 260, endFade: 6 });
      G.set(trace.g, { opacity: 0 }); G.set([fill, rim], { opacity: 0 });
      var hit = svgEl('path', { 'class': 'mm-ovarea__hit', d: ar.d });
      g.appendChild(hit);
      svg.insertBefore(g, svg.querySelector('.mm-ovroad'));   /* under the roads, so a road crossing it keeps its own hover */
      /* tag anchor: the top-most point of the outline */
      var top = null; ar.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, function (_, x, y) { x = +x; y = +y; if (!top || y < top[1]) top = [x, y]; });
      var o = self.ovAreas = self.ovAreas || {};
      o[ar.id] = { ar: ar, fill: fill, rim: rim, trace: trace, top: top };
      hit.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') self.hoverOvArea(ar.id, true); });
      hit.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') self.hoverOvArea(ar.id, false); });
      hit.addEventListener('click', function (e) {
        if (self.suppress) return;
        if (e.pointerType === 'touch' && self.ovAreaHover === ar.id) return self.hoverOvArea(ar.id, false);
        self.hoverOvArea(ar.id, true);
      });
    });
    c.appendChild(svg);
    if (!REDUCED && this.ovRoads['vvk-mct']) this.buildOverviewRoadIdle(svg, this.ovRoads['vvk-mct']);
    this.makeRoadTag('overview');
  };

  P.buildOverviewRoadIdle = function (svg, road) {
    var bounds = MAPS.overview.bounds;
    var artwork = { x: bounds[0], y: bounds[1], width: bounds[2] - bounds[0], height: bounds[3] - bounds[1] };
    var maskId = 'mmOverviewRoadMask-' + this.mode, lightId = 'mmOverviewRoadLight-' + this.mode;
    var defs = svg.querySelector('defs');
    // The alpha matte follows the brown pixels in the registered Overview artwork.
    var mask = svgEl('mask', Object.assign({ id: maskId, maskUnits: 'userSpaceOnUse', 'mask-type': 'alpha' }, artwork));
    mask.appendChild(svgEl('image', Object.assign({
      href: IMG + 'map-overview-mai-chi-tho-mask.png', preserveAspectRatio: 'none'
    }, artwork)));
    defs.appendChild(mask);

    var light = svgEl('radialGradient', { id: lightId });
    [[0, '#fff1c8', .86], [.32, '#f8d081', .73], [.68, '#efbb67', .36], [1, '#efbb67', 0]].forEach(function (stop) {
      light.appendChild(svgEl('stop', { offset: stop[0], 'stop-color': stop[1], 'stop-opacity': stop[2] }));
    });
    defs.appendChild(light);

    var paint = road.idle = svgEl('g', { mask: 'url(#' + maskId + ')', 'pointer-events': 'none' });
    var pulses = [0, .5].map(function (phase) {
      var node = svgEl('ellipse', { rx: 146, ry: 27, fill: 'url(#' + lightId + ')' });
      paint.appendChild(node);
      return { node: node, phase: phase };
    });
    road.g.insertBefore(paint, road.hit);

    var length = road.hit.getTotalLength();
    // The route starts outside the artwork. Space the pulses along the visible portion.
    var start = length * .125, playhead = { progress: 0 };
    function draw() {
      pulses.forEach(function (pulse) {
        var t = (playhead.progress + pulse.phase) % 1;
        var distance = start + t * (length - start);
        var point = road.hit.getPointAtLength(distance);
        var next = road.hit.getPointAtLength(Math.min(length, distance + 3));
        var angle = Math.atan2(next.y - point.y, next.x - point.x) * 180 / Math.PI;
        pulse.node.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ') rotate(' + angle + ')');
        pulse.node.setAttribute('opacity', smooth(Math.min(t, 1 - t) / .07));
      });
    }
    draw();
    this.overviewRoadIdleTween = G.to(playhead, { progress: 1, duration: 12, ease: 'none',
      repeat: -1, paused: true, onUpdate: draw });
  };

  P.hoverOvArea = function (id, on) {
    if (on && (this.active !== 'overview' || this.busy)) return;
    var self = this, a = this.ovAreas && this.ovAreas[id];
    if (!a) return;
    if (on && this.ovHover) this.hoverOvRoad(this.ovHover, false);
    if (on && this.ovAreaHover && this.ovAreaHover !== id) this.hoverOvArea(this.ovAreaHover, false);
    this.ovAreaHover = on ? id : null;
    Object.keys(this.ovRoads || {}).forEach(function (k) {
      var r = self.ovRoads[k];
      if (r.comet) G.to(r.comet.g, { opacity: on ? 0.15 : 1, duration: 0.4, overwrite: 'auto' });
      if (r.idle) G.to(r.idle, { opacity: on ? 0 : 1, duration: 0.4, overwrite: 'auto' });
      if (r.base) G.to(r.base, { opacity: on ? 0.18 : 1, duration: 0.4, overwrite: 'auto' });
    });
    var dim = this.ovDim, rect = this.ovDimRect;
    if (on) dim.setAttribute('d', rect + ' ' + a.ar.d);   /* the area stays at full brightness, the rest dims */
    G.to(dim, { opacity: on ? 1 : 0, duration: 0.5, ease: 'power2.out', overwrite: true,
      onComplete: on ? null : function () { if (!self.ovAreaHover) dim.setAttribute('d', rect); } });
    if (this.ovlEl) this.ovlEl.classList.toggle('is-dim', on);
    G.to([a.fill, a.rim], { opacity: on ? 1 : 0, duration: on ? 0.35 : 0.3, overwrite: true });
    var t = this.tags && this.tags.overview;
    if (on) {
      a.trace.once(1.6);
      if (t) {
        if (t.name !== a.ar.name) { t.name = a.ar.name; t.pill.textContent = a.ar.name; t.m.w = 0; }
        t.n.classList.add('mm-road--gold'); t.n.style.removeProperty('--c');
        this.setRoadTagDirection(t, 'up');
        t.m.x = a.top[0]; t.m.y = a.top[1]; this.apply('overview');
        if (!t.on) { t.on = true; G.fromTo(t.n, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'back.out(1.6)', overwrite: true }); }
      }
    } else {
      a.trace.hide(0.3);
      this.hideRoadTag('overview');
    }
  };

  /* Sample paths in map space so camera transforms never become part of the cached geometry. */
  P.roadNearest = function (map, o, e, inset) {
    if (!o.pts) {
      var p = o.hit, L = p.getTotalLength(), n = Math.max(1, Math.ceil(L / 6));
      var M = p.ownerSVGElement.getScreenCTM().inverse().multiply(p.getScreenCTM()), pts = [];
      for (var i = 0; i <= n; i++) { var q = p.getPointAtLength(L * i / n); pts.push([M.a * q.x + M.c * q.y + M.e, M.b * q.x + M.d * q.y + M.f]); }
      o.pts = pts;
    }
    var cam = this.layers[map].cam, rect = this.layers[map].canvas.getBoundingClientRect();
    var mx = (e.clientX - rect.left) / cam.s, my = (e.clientY - rect.top) / cam.s, best = o.pts[0], bd = Infinity;
    for (var j = 0; j < o.pts.length; j++) {
      var point = o.pts[j];
      if (inset) {
        var x = point[0] * cam.s + cam.tx, y = point[1] * cam.s + cam.ty;
        if (x < inset.x || x > this.fw - inset.x || y < inset.y || y > this.fh - inset.y) continue;
      }
      var dx = point[0] - mx, dy = point[1] - my, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = o.pts[j]; }
    }
    return bd === Infinity ? null : best;
  };
  /* Area labels in Tổng quan retain their map-space anchor. */
  P.makeRoadTag = function (map) {
    var n = el('div', 'mm-road mm-road--up mm-road--tag', '<span class="mm-road__pill"></span><span class="mm-road__line"></span>');
    var m = this.addMarker(map, n, 0, 0, 'road-up');
    G.set(n, { autoAlpha: 0 });
    (this.tags = this.tags || {})[map] = { n: n, m: m, pill: n.querySelector('.mm-road__pill'), on: false, name: '' };
  };
  P.setRoadTagDirection = function (tag, direction) {
    var anchor = 'road-' + direction;
    if (tag.m.anchor === anchor) return;
    tag.n.classList.replace('mm-road--' + tag.m.anchor.slice(5), 'mm-road--' + direction);
    tag.m.anchor = anchor;
    tag.m.w = 0;
  };
  P.showRoadTag = function (map, road, name, event) {
    if (this.busy || map !== this.active) return;
    var label = this.roadLabel;
    if (!label) {
      label = this.roadLabel = el('span', 'mm-road-label');
      this.frame.appendChild(label);
    }
    if (label.textContent !== name) label.textContent = name;
    var inset = { x: label.offsetWidth / 2 + 8, y: label.offsetHeight / 2 + 8 };
    var point = this.roadNearest(map, road, event, inset);
    var cam = this.layers[map].cam;
    // Keep the pill centered on the route, including near the edge of the map.
    if (point) {
      label.style.left = (point[0] * cam.s + cam.tx) + 'px';
      label.style.top = (point[1] * cam.s + cam.ty) + 'px';
    } else {
      var frame = this.frame.getBoundingClientRect();
      label.style.left = clamp(event.clientX - frame.left, inset.x, this.fw - inset.x) + 'px';
      label.style.top = clamp(event.clientY - frame.top, inset.y, this.fh - inset.y) + 'px';
    }
    label.classList.add('is-visible');
  };
  P.hideRoadTag = function (map) {
    if (this.roadLabel && map === this.active) this.roadLabel.classList.remove('is-visible');
    var t = this.tags && this.tags[map];
    if (!t || !t.on) return;
    t.on = false;
    G.to(t.n, { autoAlpha: 0, y: 4, duration: .25, overwrite: true });
  };

  P.hoverOvRoad = function (id, on, e) {
    if (on && (this.active !== 'overview' || this.busy)) return;
    var self = this, o = this.ovRoads && this.ovRoads[id];
    if (!o) return;
    if (on && this.ovHover && this.ovHover !== id) this.hoverOvRoad(this.ovHover, false);
    if (on && this.ovAreaHover) this.hoverOvArea(this.ovAreaHover, false);
    if (on) this.ovDim.setAttribute('d', this.ovDimRect);
    this.ovHover = on ? id : null;
    Object.keys(this.ovRoads).forEach(function (k) {
      var r = self.ovRoads[k];
      if (r.comet) G.to(r.comet.g, { opacity: on && k !== id ? 0.15 : 1, duration: 0.4, overwrite: 'auto' });
      if (r.idle) G.to(r.idle, { opacity: on ? 0 : 1, duration: 0.4, overwrite: 'auto' });
      if (r.base) G.to(r.base, { opacity: on && k !== id ? 0.18 : 1, duration: 0.4, overwrite: 'auto' });
    });
    o.g.classList.toggle('is-hover', on);
    G.to(this.ovDim, { opacity: on ? 1 : 0, duration: 0.5, ease: 'power2.out', overwrite: true });
    if (this.ovlEl) this.ovlEl.classList.toggle('is-dim', on);
    if (on) o.hl.show(1.1);
    else { o.hl.hide(0.4); this.hideRoadTag('overview'); }
  };


  /* ---------- overview labels: live cartographic placement ----------
     The map image carries no text (tools/build_overview_svg.py -> js/overview-labels.js). Each label is a DOM node
     placed in screen space whenever the camera moves:
       · constant on-screen size at every zoom; more names appear as you zoom in (zoom tiers `z`, × default zoom)
       · greedy placement by priority `p`: nothing overlaps another label, an icon, the Sala pin or the UI
       · icon captions try 4 spots around their icon; road names sit on the straightest visible stretch of the
         road; the river name is set letter by letter along its curve; area names show only while they fit inside
       · hysteresis (a shown label keeps its spot and a small priority bonus) so labels don't flicker while panning */
  var OV_VECTOR = false;   /* false: designer's raster overview (map-tong.jpg); true: OSM vector map + live labels */
  var OVL = { gap: 4, cell: 48, tol: { road: 1.6, art: 2.4, line: 2.6 }, rep: 460, step: 18 };
  function ovlLine(pts) {
    var n = pts.length, X = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n), bb = [1e9, 1e9, -1e9, -1e9];
    for (var i = 0; i < n; i++) {
      X[i] = pts[i][0]; Y[i] = pts[i][1];
      S[i] = i ? S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) : 0;
      bb[0] = Math.min(bb[0], X[i]); bb[1] = Math.min(bb[1], Y[i]); bb[2] = Math.max(bb[2], X[i]); bb[3] = Math.max(bb[3], Y[i]);
    }
    return { X: X, Y: Y, S: S, len: S[n - 1], bb: bb };
  }
  function lineAt(Ln, u) {
    var lo = 0, hi = Ln.S.length - 1;
    u = u < 0 ? 0 : u > Ln.len ? Ln.len : u;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (Ln.S[m] <= u) lo = m; else hi = m; }
    var seg = Ln.S[hi] - Ln.S[lo] || 1, t = (u - Ln.S[lo]) / seg;
    return [Ln.X[lo] + (Ln.X[hi] - Ln.X[lo]) * t, Ln.Y[lo] + (Ln.Y[hi] - Ln.Y[lo]) * t, lo, hi];
  }
  function inPoly(P_, x, y) {
    var c = false;
    for (var i = 0, j = P_.length - 1; i < P_.length; j = i++) {
      var a = P_[i], b = P_[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  /* uniform grid of placed boxes (screen px) */
  function OvlGrid() { this.m = {}; }
  OvlGrid.prototype.each = function (b, fn) {
    var C = OVL.cell, x0 = Math.floor(b.x / C), x1 = Math.floor((b.x + b.w) / C), y0 = Math.floor(b.y / C), y1 = Math.floor((b.y + b.h) / C);
    for (var cx = x0; cx <= x1; cx++) for (var cy = y0; cy <= y1; cy++) if (fn(cx + ':' + cy) === true) return true;
    return false;
  };
  OvlGrid.prototype.add = function (b) { var m = this.m; this.each(b, function (k) { (m[k] || (m[k] = [])).push(b); }); };
  OvlGrid.prototype.hitK = function (b, k) {
    return this.hit(b) || (k !== 'art' && !!this.art && this.art.hit(b)) || (k === 'water' && !!this.land && this.land.hit(b));
  };
  OvlGrid.prototype.hit = function (b) {
    var m = this.m, g = OVL.gap;
    return this.each(b, function (k) {
      var a = m[k]; if (!a) return;
      for (var i = 0; i < a.length; i++) { var q = a[i]; if (b.x < q.x + q.w + g && q.x < b.x + b.w + g && b.y < q.y + q.h + g && q.y < b.y + b.h + g) return true; }
    });
  };

  P.buildOvLabels = function () {
    var LB = window.SALA_OV_LABELS, self = this;
    if (!LB) return;
    var L = this.layers.overview, layer = this.ovlEl = el('div', 'mm-ovl');
    layer.setAttribute('aria-hidden', 'true');
    L.el.insertBefore(layer, L.markersEl);
    L.el.appendChild(el('div', 'mm-ovl-attrib', '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'));
    this.ovl = LB.items.map(function (it) {
      var n = el('div', 'mm-ovl__t mm-ovl--' + it.k + (it.tone ? ' mm-ovl--' + it.tone : ''));
      if (it.k === 'water') {
        it.chars = Array.from(it.t).map(function (ch) { var sp = el('span', null, ch === ' ' ? ' ' : ch); n.appendChild(sp); return { el: sp, w: 0, tf: '' }; });
      } else if (it.k === 'ward') n.innerHTML = '<small>Phường</small><b>' + it.t + '</b>';
      else n.innerHTML = [].concat(it.t).join('<br>') + (it.sub ? '<i>' + it.sub + '</i>' : '');
      layer.appendChild(n);
      it.el = n; it.on = false; it.pl = null; it.tf = '';
      if (it.lines) it.lines = it.lines.map(ovlLine);
      else if (it.w) { it.iw = it.w; it.ih = it.h; }   /* the icon's box (map units); w/h become the label's own size */
      return it;
    });
    var measure = function () {
      self.ovl.forEach(function (it) {
        it.w = it.el.offsetWidth; it.h = it.el.offsetHeight;
        if (it.chars) it.chars.forEach(function (c) { c.w = c.el.offsetWidth; it.h = Math.max(it.h, c.el.offsetHeight); });
      });
      self.ovlReady = true; self.ovlLayout();
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure); else measure();
  };

  /* camera moved: follow at once (cheap), re-solve placement at most every ~110ms and once more when it settles */
  P.ovlUpdate = function () {
    if (!this.ovlReady) return;
    var self = this;
    this.ovlFollow();
    clearTimeout(this.ovlSettle);
    this.ovlSettle = setTimeout(function () { self.ovlLayout(); }, 140);
    if (!this.ovlRaf && performance.now() - (this.ovlLast || 0) > 110) this.ovlRaf = requestAnimationFrame(function () { self.ovlLayout(); });
  };

  P.ovlLayout = function () {
    this.ovlRaf = 0; this.ovlLast = performance.now();
    if (!this.ovlReady || !this.fw) return;
    var self = this, Lo = this.layers.overview, cam = Lo.cam, s = cam.s, tx = cam.tx, ty = cam.ty;
    var z = s / (Lo.sDefault || s), vw = this.fw - (this.padRight || 0), vh = this.fh;
    var grid = new OvlGrid(), fr = this.stage.getBoundingClientRect();
    var view = { x0: 4, y0: 4, x1: vw - 4, y1: vh - 4 };
    /* fixed obstacles: the UI chrome, the hover road tag, and every icon on the map */
    var tag = this.tags && this.tags.overview;
    [this.controls, this.legend, this.modeEl, this.tabsEl, this.ptabs, this.frame.querySelector('.mm-header__logo'), tag && tag.on ? tag.n : null,
      Lo.el.querySelector('.mm-ovl-attrib')].forEach(function (n) {
      if (!n) return;
      var r = n.getBoundingClientRect();
      if (r.width) grid.add({ x: r.left - fr.left - 4, y: r.top - fr.top - 4, w: r.width + 8, h: r.height + 8 });
    });
    this.ovlZone(s, tx, ty).forEach(function (b) { grid.add(b); });
    /* the river name stays on water: keep it off the filled areas (gold centre, parks) */
    var land = grid.land = new OvlGrid();
    ovlStrips(this.ovl.filter(function (it) { return it.poly; }).map(function (it) { return it.poly; }), s, tx, ty).forEach(function (b) { land.add(b); });
    /* the brown arterials: icon captions, wards and other roads keep off them (their own names sit beside them) */
    var art = grid.art = new OvlGrid(), R = this.ovRoads || {}, aw = 5.2 * s + 4;
    Object.keys(R).forEach(function (k) {
      var o = R[k];
      if (!o.pts) self.roadNearest('overview', o, { clientX: 0, clientY: 0 });
      for (var i = 0; i < o.pts.length; i++) {
        var X = o.pts[i][0] * s + tx, Y = o.pts[i][1] * s + ty;
        if (X > -aw && Y > -aw && X < vw + aw && Y < vh + aw) art.add({ x: X - aw / 2, y: Y - aw / 2, w: aw, h: aw });
      }
    });
    this.ovl.forEach(function (it) {
      if (!it.iw) return;
      var b = { x: (it.x - it.iw / 2) * s + tx, y: (it.y - it.ih / 2) * s + ty, w: it.iw * s, h: it.ih * s };
      if (b.x < vw && b.y < vh && b.x + b.w > 0 && b.y + b.h > 0) grid.add(b);
    });
    var groups = {};
    var order = this.ovl.slice().sort(function (a, b) { return (b.p + (b.on ? 8 : 0)) - (a.p + (a.on ? 8 : 0)); });
    order.forEach(function (it) {
      var want = z >= it.z * (it.on ? 0.9 : 1), pl = null;
      if (want) {
        if (it.lines) pl = it.k === 'water' ? self.ovlCurve(it, cam, view, grid, groups) : self.ovlPath(it, cam, view, grid);
        else pl = self.ovlPoint(it, cam, view, grid);
      }
      if (pl) {
        it.pl = pl;
        pl.boxes.forEach(function (b) { grid.add(b); });
        if (it.grp) (groups[it.grp] = groups[it.grp] || []).push(pl.c);
      }
      if (!!pl !== it.on) { it.on = !!pl; it.el.classList.toggle('is-on', it.on); }
    });
    this.ovlFollow();
  };

  /* the Sala zone's own outline (its SVG paths, sampled once into map space) as horizontal strips of screen boxes */
  P.ovlZone = function (s, tx, ty) {
    if (!this.salaZone) return [];
    if (!this.ovlZonePolys) {
      var z = D.overview.zone, svg = this.salaZone.querySelector('svg'), vb = svg.viewBox.baseVal;
      this.ovlZonePolys = [].map.call(svg.querySelectorAll('path'), function (pa) {
        var L = pa.getTotalLength(), n = Math.max(12, Math.ceil(L / 6)), out = [];
        for (var i = 0; i < n; i++) { var q = pa.getPointAtLength(L * i / n); out.push([z.x + q.x / vb.width * z.w, z.y + q.y / vb.height * z.h]); }
        return out;
      });
    }
    return ovlStrips(this.ovlZonePolys, s, tx, ty);
  };
  function ovlStrips(polys, s, tx, ty) {
    var boxes = [], ST = 10;
    polys.forEach(function (P_) {
      var sp = P_.map(function (p) { return [p[0] * s + tx, p[1] * s + ty]; }), y0 = Infinity, y1 = -Infinity;
      sp.forEach(function (p) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      for (var y = y0; y < y1; y += ST) {
        var a = Infinity, b = -Infinity, yb = Math.min(y + ST, y1);
        for (var i = 0, j = sp.length - 1; i < sp.length; j = i++) {
          var p = sp[i], q = sp[j];
          if (p[1] >= y && p[1] <= yb) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }
          [y, yb].forEach(function (yy) {
            if ((p[1] > yy) !== (q[1] > yy)) { var x = p[0] + (q[0] - p[0]) * (yy - p[1]) / (q[1] - p[1]); a = Math.min(a, x); b = Math.max(b, x); }
          });
        }
        if (b > a) boxes.push({ x: a, y: y, w: b - a, h: yb - y });
      }
    });
    return boxes;
  }
  function boxIn(b, v) { return b.x >= v.x0 && b.y >= v.y0 && b.x + b.w <= v.x1 && b.y + b.h <= v.y1; }

  /* point labels: centred (wards, areas) or one of 4 spots around their icon */
  var OVL_SIDES = { below: [0, 1], above: [0, -1], right: [1, 0], left: [-1, 0], br: [1, 1], bl: [-1, 1], tr: [1, -1], tl: [-1, -1] };
  P.ovlPoint = function (it, cam, view, grid) {
    var s = cam.s, w = it.w, h = it.h, ax = it.x * s + cam.tx, ay = it.y * s + cam.ty;
    if (it.k === 'ward' || it.k === 'area') {
      var b = { x: ax - w / 2, y: ay - h / 2, w: w, h: h };
      if (!boxIn(b, view) || grid.hitK(b, it.k)) return null;
      if (it.poly) {   /* area name: only while the words fit inside the area */
        var hx = (w / 2 + 6) / s, hy = (h / 2 + 4) / s, P_ = it.poly;
        if (![[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].every(function (q) { return inPoly(P_, it.x + q[0] * hx, it.y + q[1] * hy); })) return null;
      }
      return { mx: it.x, my: it.y, kx: 0, ky: 0, px: 0, py: 0, a: 0, al: 'c', boxes: [b] };
    }
    var order = [it.pref || 'below'], prev = it.on && it.pl && it.pl.side;
    if (prev) order.unshift(prev);
    /* icon captions stay square to their icon (a diagonal caption reads as its neighbour's); small marks may go diagonal */
    (it.k === 'poi' || it.k === 'hub' ? ['below', 'right', 'left', 'above'] : ['right', 'left', 'below', 'above', 'br', 'bl', 'tr', 'tl']).forEach(function (d) { if (order.indexOf(d) < 0) order.push(d); });
    var G_ = it.k === 'bridge' || it.k === 'junc' ? 3 : 4;
    for (var i = 0; i < order.length; i++) {
      var v = OVL_SIDES[order[i]];
      if (!v) continue;
      var kx = v[0] * it.iw / 2, ky = v[1] * it.ih / 2, px = v[0] * (G_ + w / 2), py = v[1] * (G_ + h / 2);
      var cx = ax + kx * s + px, cy = ay + ky * s + py, bb = { x: cx - w / 2, y: cy - h / 2, w: w, h: h };
      if (boxIn(bb, view) && !grid.hitK(bb, it.k))
        return { mx: it.x, my: it.y, kx: kx, ky: ky, px: px, py: py, a: 0, side: order[i], al: v[0] > 0 ? 'l' : v[0] < 0 ? 'r' : 'c', boxes: [bb] };
    }
    return null;
  };

  /* straight chord of a line around arc position u: null if the line bends more than `tol` px under the label */
  function ovlChord(Ln, u, half, s, tol) {
    var a = lineAt(Ln, u - half), b = lineAt(Ln, u + half), dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    if (L < half * 1.8) return null;
    var ux = dx / L, uy = dy / L;
    for (var i = a[3]; i <= b[2]; i++) if (Math.abs((Ln.X[i] - a[0]) * uy - (Ln.Y[i] - a[1]) * ux) * s > tol) return null;
    if (ux < -1e-3 || (Math.abs(ux) <= 1e-3 && uy > 0)) { ux = -ux; uy = -uy; }   /* keep text upright */
    return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ux: ux, uy: uy };
  }
  function ovlVisible(Ln, s, tx, ty, v) {
    var bb = Ln.bb;
    if (bb[2] * s + tx < v.x0 || bb[0] * s + tx > v.x1 || bb[3] * s + ty < v.y0 || bb[1] * s + ty > v.y1) return null;
    var u0 = Infinity, u1 = -Infinity;
    for (var i = 0; i < Ln.X.length; i++) {
      var X = Ln.X[i] * s + tx, Y = Ln.Y[i] * s + ty;
      if (X > v.x0 && X < v.x1 && Y > v.y0 && Y < v.y1) { if (Ln.S[i] < u0) u0 = Ln.S[i]; if (Ln.S[i] > u1) u1 = Ln.S[i]; }
    }
    return u1 > u0 ? [u0, u1] : null;
  }
  function ovlCands(it, li, r, half, step) {
    var pref = it.on && it.pl && it.pl.li === li ? it.pl.u : (r[0] + r[1]) / 2, c = [];
    for (var u = r[0] + half; u <= r[1] - half; u += step) c.push(u);
    if (pref >= r[0] + half && pref <= r[1] - half) c.push(pref);
    return c.sort(function (a, b) { return Math.abs(a - pref) - Math.abs(b - pref); }).slice(0, 48);
  }

  /* road / transit names: on (or beside) the straightest visible stretch, upright */
  P.ovlPath = function (it, cam, view, grid) {
    var s = cam.s, tx = cam.tx, ty = cam.ty, w = it.w, h = it.h, tol = OVL.tol[it.k] || 2;
    var half = (w / 2 + 4) / s, step = OVL.step / s;
    var off = it.k === 'art' ? h / 2 + 2.6 * s + 2 : it.k === 'line' ? h / 2 + 2 : 0;   /* px from the centre line */
    var idx = it.lines.map(function (_, i) { return i; });
    if (it.on && it.pl) idx.sort(function (a, b) { return (b === it.pl.li) - (a === it.pl.li); });
    for (var q = 0; q < idx.length; q++) {
      var li = idx[q], Ln = it.lines[li];
      if (Ln.len < 2 * half) continue;
      var r = ovlVisible(Ln, s, tx, ty, view);
      if (!r || r[1] - r[0] < 2 * half) continue;
      var cands = ovlCands(it, li, r, half, step);
      for (var k = 0; k < cands.length; k++) {
        var ch = ovlChord(Ln, cands[k], half, s, tol);
        if (!ch) continue;
        var sides = off ? (it.on && it.pl && it.pl.side === -1 ? [-1, 1] : [1, -1]) : [0];
        for (var j = 0; j < sides.length; j++) {
          var nx = -ch.uy * off * sides[j], ny = ch.ux * off * sides[j];
          var cx = ch.x * s + tx + nx, cy = ch.y * s + ty + ny, n = Math.max(1, Math.ceil(w / h)), boxes = [], ok = true;
          for (var m = 0; m < n && ok; m++) {
            var t = n === 1 ? 0 : -w / 2 + h / 2 + m * (w - h) / (n - 1);
            var b = { x: cx + ch.ux * t - h / 2, y: cy + ch.uy * t - h / 2, w: h, h: h };
            if (!boxIn(b, view) || grid.hitK(b, it.k)) ok = false; else boxes.push(b);
          }
          if (ok) return { mx: ch.x, my: ch.y, kx: 0, ky: 0, px: nx, py: ny, a: Math.atan2(ch.uy, ch.ux) * 180 / Math.PI, li: li, u: cands[k], side: sides[j], al: 'c', boxes: boxes };
        }
      }
    }
    return null;
  };

  /* river name: letter by letter along its curve (gentle bends only), repeats kept far apart */
  P.ovlGlyphs = function (it, Ln, u, s, tx, ty) {
    var W = 0; it.chars.forEach(function (c) { W += c.w; });
    var a = lineAt(Ln, u - W / 2 / s), b = lineAt(Ln, u + W / 2 / s), rev = b[0] < a[0], dir = rev ? -1 : 1;
    var pos = u - dir * W / 2 / s, out = [], prev = null, turn = 0;
    for (var i = 0; i < it.chars.length; i++) {
      var cw = it.chars[i].w / s, mid = pos + dir * cw / 2, p0 = lineAt(Ln, mid - dir * Math.max(cw, 4 / s)), p1 = lineAt(Ln, mid + dir * Math.max(cw, 4 / s));
      var ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), pm = lineAt(Ln, mid);
      if (prev != null) { var d = Math.abs(((ang - prev + 3 * Math.PI) % (2 * Math.PI)) - Math.PI); if (d > 0.4) return null; turn += d; }
      prev = ang; out.push([pm[0] * s + tx, pm[1] * s + ty, ang * 180 / Math.PI]); pos += dir * cw;
    }
    return turn > 1.1 ? null : out;
  };
  P.ovlCurve = function (it, cam, view, grid, groups) {
    var s = cam.s, tx = cam.tx, ty = cam.ty, W = 0, h = it.h;
    it.chars.forEach(function (c) { W += c.w; });
    var half = (W / 2 + 6) / s, step = 26 / s, near = groups[it.grp] || [];
    for (var li = 0; li < it.lines.length; li++) {
      var Ln = it.lines[li];
      if (Ln.len < 2 * half) continue;
      var r = ovlVisible(Ln, s, tx, ty, view);
      if (!r || r[1] - r[0] < 2 * half) continue;
      var cands = ovlCands(it, li, r, half, step);
      for (var k = 0; k < cands.length; k++) {
        var g = this.ovlGlyphs(it, Ln, cands[k], s, tx, ty);
        if (!g) continue;
        var c = g[g.length >> 1];
        if (near.some(function (p) { return Math.hypot(p[0] - c[0], p[1] - c[1]) < OVL.rep; })) continue;
        var boxes = [], ok = true;
        for (var m = 0; m < g.length && ok; m++) {
          var b = { x: g[m][0] - h / 2, y: g[m][1] - h / 2, w: h, h: h };
          if (!boxIn(b, view) || grid.hitK(b, it.k)) ok = false; else boxes.push(b);
        }
        if (ok) return { li: li, u: cands[k], c: [c[0], c[1]], boxes: boxes };
      }
    }
    return null;
  };

  /* every frame the camera moves: labels ride with the map (their spots are re-solved by ovlLayout) */
  P.ovlFollow = function () {
    if (!this.ovl) return;
    var c = this.layers.overview.cam, s = c.s;
    for (var i = 0; i < this.ovl.length; i++) {
      var it = this.ovl[i], pl = it.pl;
      if (!pl) continue;
      if (it.chars) {
        var g = this.ovlGlyphs(it, it.lines[pl.li], pl.u, s, c.tx, c.ty);
        if (!g) continue;
        for (var j = 0; j < g.length; j++) {
          var ch = it.chars[j], t = 'translate(' + g[j][0].toFixed(1) + 'px,' + g[j][1].toFixed(1) + 'px) rotate(' + g[j][2].toFixed(1) + 'deg) translate(-50%,-50%)';
          if (ch.tf !== t) { ch.tf = t; ch.el.style.transform = t; }
        }
        continue;
      }
      var x = (pl.mx + pl.kx) * s + c.tx + pl.px, y = (pl.my + pl.ky) * s + c.ty + pl.py;
      var tf = pl.a ? 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + pl.a.toFixed(1) + 'deg) translate(-50%,-50%)'
        : 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-50%)';
      if (it.tf !== tf) { it.tf = tf; it.el.style.transform = tf; }
      if (it.al !== pl.al) { it.al = pl.al; it.el.setAttribute('data-al', pl.al); }
    }
  };

  /* TOD plan: the four Figma layers stacked (base, arrows 5.4, transit icons 5.3, routes 5.2) */
  P.buildPlan = function () {
    var c = this.layers.plan2d.canvas;
    var img = el('img', 'mm-base'); img.src = IMG + 'map-sala-2d.jpg'; img.alt = 'Bản đồ kết nối TOD khu đô thị Sala'; img.draggable = false;
    c.appendChild(img);
    this.planLayers = ['plan-arrows', 'plan-icons', 'plan-routes'].map(function (n) {
      var o = el('img', 'mm-base mm-plan-layer mm-plan-layer--' + n.split('-')[1]); o.src = IMG + n + '.webp'; o.alt = ''; o.draggable = false;
      c.appendChild(o); return o;
    });
  };

  P.buildMaster = function () {
    var self = this, L = this.layers.master3d, c = L.canvas, W = MAPS.master3d.w, H = MAPS.master3d.h;
    L.markersEl.classList.add('mm-urban-annotations');
    /* Figma "Map" 49:7667 — depth: a muted, darker, top-blurred base image with the SALA core
       shown on top in full colour and full sharpness through a soft (85px-blurred) focus mask */
    if (CONFIG.master3dBaked) {
      // Both 2.5D modes composite their overlays over one image and one dim layer.
      var background = this.urbanBackground = el('div', 'mm-canvas mm-urban-background');
      background.style.width = W + 'px';
      background.style.height = H + 'px';
      var preview = el('img', 'mm-base mm-bg-preview');
      preview.alt = '';
      preview.fetchPriority = 'high';
      var baked = this.urbanBackgroundImage = el('img', 'mm-base mm-3d-baked mm-bg-full');
      baked.fetchPriority = 'low';
      self.lazy(baked, 'master3d', IMG + CONFIG.master3dBaked);
      baked.alt = 'Phối cảnh tổng thể Khu đô thị Sala';
      baked.draggable = false;
      background.append(preview, baked, el('div', 'mm-3d-dim'));
      this.stage.prepend(background);
      G.set(background, { autoAlpha: 0 });
    } else {
    var img = el('img', 'mm-base mm-3d-base'); self.lazy(img, 'master3d', IMG + 'map-3d.webp'); img.alt = 'Phối cảnh tổng thể Khu đô thị Sala'; img.draggable = false;
    c.appendChild(img);
    /* progressive layer blur ~5.7px at the top fading out by 56% height (depth of field) */
    var dof = el('img', 'mm-base mm-3d-base mm-dof'); self.lazy(dof, 'master3d', IMG + 'map-3d.webp'); dof.alt = ''; dof.draggable = false;
    c.appendChild(dof);
    c.appendChild(el('div', 'mm-3d-dim'));
    var focus = el('img', 'mm-base mm-3d-focus'); self.lazy(focus, 'master3d', IMG + 'map-3d.webp'); focus.alt = ''; focus.draggable = false;
    c.appendChild(focus);
    c.appendChild(el('div', 'mm-softlight'));
    }

    /* ---- one SVG in map space: spotlight, project zones, roads ---- */
    var svg = this.mSvg = svgEl('svg', { 'class': 'mm-msvg', width: W, height: H, viewBox: '0 0 ' + W + ' ' + H });
    svg.__host = { app: this, map: 'master3d' };
    var spotId = 'mmSpot-' + this.mode;
    var defs = '<defs>' + cometGradDefs('mmCometGradM') +
      /* road light filters, sized to match the overview's on screen (roads are scaled by 1/1.289) */
      '<filter id="mmRdGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6.45"/></filter>' +
      '<mask id="' + spotId + '-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '">' +
        '<rect width="' + W + '" height="' + H + '" fill="#fff"/>' +
      '</mask>';
    D.lights.forEach(function (ln) {
      defs += '<linearGradient id="mmL_' + ln.id + '" x1="0" y1="0" x2="' + ln.w + '" y2="0" gradientUnits="userSpaceOnUse">' +
        '<stop stop-color="' + ln.color + '" stop-opacity="0"/><stop offset=".5" stop-color="' + ln.color + '"/><stop offset="1" stop-color="' + ln.color + '" stop-opacity="0"/></linearGradient>';
    });
    svg.innerHTML = defs + '</defs>';
    this.spot = svgEl('rect', { class: 'mm-spot', width: W, height: H, fill: '#000', mask: 'url(#' + spotId + '-mask)' });
    var spotMask = this.spotMask = svg.querySelector('#' + spotId + '-mask');
    G.set(this.spot, { opacity: 0 });

    /* roads — same logic as the overview: hover dims the map, lights the road, fades the other comets */
    var gRoads = svgEl('g', { class: 'mm-roads', id: 'mm-shared-road-paint-' + this.mode });
    svg.appendChild(gRoads);
    gRoads.appendChild(this.spot);
    var roadHits = svgEl('g', {});
    var amenityHits = this.amenityRoadHits = svgEl('g', {});
    svg.appendChild(roadHits);
    var foregroundPaths = D.maiChiThoForeground.flat();
    var foregroundId = 'mm-mai-chi-tho-foreground-' + this.mode;
    // Road definitions are shared by the urban and amenity overlays.
    var resources = svgEl('svg', { width: 0, height: 0, 'aria-hidden': 'true',
      style: 'position:absolute;pointer-events:none' });
    var maiChiThoDefs = svgEl('defs', {});
    resources.appendChild(maiChiThoDefs);
    this.stage.prepend(resources);
    var maiChiThoHit = svgEl('g', {});
    var maiChiThoHitArea = maiChiThoHit;
    // Intersect each silhouette's exterior separately. A compound even-odd hole cancels out at overlaps.
    var mapRect = 'M0 0H' + W + 'V' + H + 'H0Z';
    foregroundPaths.forEach(function (d, index) {
      var clipId = foregroundId + '-hit-' + index;
      var clip = svgEl('clipPath', { id: clipId });
      clip.appendChild(svgEl('path', { d: mapRect + ' ' + d, 'clip-rule': 'evenodd' }));
      maiChiThoDefs.appendChild(clip);
      var group = svgEl('g', { 'clip-path': 'url(#' + clipId + ')' });
      maiChiThoHitArea.appendChild(group);
      maiChiThoHitArea = group;
    });
    var waveId = foregroundId + '-wave';
    var areaClip = svgEl('clipPath', { id: waveId + '-area' });
    areaClip.appendChild(svgEl('path', { d: D.maiChiThoArea }));
    var ends = svgEl('linearGradient', { id: waveId + '-ends', gradientUnits: 'userSpaceOnUse', x1: 0, y1: D.maiChiThoStartY, x2: 0, y2: H });
    ends.innerHTML = '<stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="8%" stop-color="#fff"/>' +
      '<stop offset="84%" stop-color="#fff"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/>';
    var endMask = svgEl('mask', { id: waveId + '-fade', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H, 'mask-type': 'alpha' });
    endMask.appendChild(svgEl('rect', { width: W, height: H, fill: 'url(#' + waveId + '-ends)' }));
    var fadeRef = 'url(#' + waveId + '-fade)';
    var dimensions = { maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H };
    var champagne = svgEl('linearGradient', { id: waveId + '-champagne', x1: 0, y1: 0, x2: 0, y2: H, gradientUnits: 'userSpaceOnUse' });
    champagne.innerHTML = '<stop offset="0%" stop-color="#e6ac55" stop-opacity=".62"/>' +
      '<stop offset="30%" stop-color="#ffc976" stop-opacity=".92"/>' +
      '<stop offset="68%" stop-color="#ffda8c"/>' +
      '<stop offset="100%" stop-color="#f1b65a" stop-opacity=".91"/>';
    // Figma's paint coordinates are relative to the corridor's bounding box.
    var roadLeft = D.maiChiThoSections[0][1];
    var roadWidth = D.maiChiThoSections[D.maiChiThoSections.length - 1][2] - roadLeft;
    var roadHeight = H - D.maiChiThoStartY;
    function figmaRoadGradient(suffix, axis, stops) {
      var dx = axis[0] / roadWidth, dy = axis[1] / roadHeight;
      var scale = 1 / (dx * dx + dy * dy);
      var start = -axis[2] * scale;
      var gradient = svgEl('linearGradient', { id: waveId + suffix, gradientUnits: 'userSpaceOnUse',
        x1: roadLeft + dx * start, y1: D.maiChiThoStartY + dy * start,
        x2: roadLeft + dx * (start + scale), y2: D.maiChiThoStartY + dy * (start + scale) });
      stops.forEach(function (stop, index) {
        gradient.appendChild(svgEl('stop', { offset: index / 2, 'stop-color': stop[0], 'stop-opacity': stop[1] }));
      });
      return gradient;
    }
    var figmaFill = figmaRoadGradient('-figma-fill', [.337768, .733353, -.024026], [['#ebce8b', 0], ['#fbd784', 1], ['#ebce8b', .0353]]);
    var figmaRim = figmaRoadGradient('-figma-rim', [.337155, .762020, -.024844], [['#ffd596', 0], ['#ffd596', 1], ['#ffd596', 0]]);
    var laneLight = svgEl('linearGradient', { id: waveId + '-lane-light', x1: 0, y1: 0, x2: 0, y2: H, gradientUnits: 'userSpaceOnUse' });
    laneLight.innerHTML = '<stop offset="0%" stop-color="#f6c572" stop-opacity=".48"/>' +
      '<stop offset="24%" stop-color="#fff0bf"/><stop offset="62%" stop-color="#fff4cd"/>' +
      '<stop offset="83%" stop-color="#ffe0a4" stop-opacity=".75"/>' +
      '<stop offset="100%" stop-color="#f7bc70" stop-opacity=".22"/>';
    var revealMask = svgEl('mask', Object.assign({ id: waveId + '-reveal', 'mask-type': 'alpha' }, dimensions));
    var revealWash = svgEl('rect', { width: W, height: H, fill: '#fff', opacity: 0 });
    var revealPath = svgEl('path', { d: D.maiChiThoCenterline, pathLength: 1, fill: 'none', stroke: 'white',
      'stroke-width': 170, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 });
    revealMask.append(revealWash, revealPath);
    var swipeMask = svgEl('mask', Object.assign({ id: waveId + '-swipe', 'mask-type': 'alpha' }, dimensions));
    var swipeGradient = svgEl('linearGradient', { id: waveId + '-soft-swipe', x1: '0%', x2: '100%' });
    swipeGradient.innerHTML = '<stop offset="0%" stop-color="white" stop-opacity="0"/>' +
      '<stop offset="15%" stop-color="white" stop-opacity=".08"/>' +
      '<stop offset="35%" stop-color="white" stop-opacity=".46"/>' +
      '<stop offset="59%" stop-color="white" stop-opacity=".94"/>' +
      '<stop offset="77%" stop-color="white" stop-opacity=".57"/>' +
      '<stop offset="91%" stop-color="white" stop-opacity=".14"/>' +
      '<stop offset="100%" stop-color="white" stop-opacity="0"/>';
    var swipeBand = svgEl('rect', { x: -116, y: -112, width: 232, height: 224, fill: 'url(#' + waveId + '-soft-swipe)' });
    swipeMask.appendChild(swipeBand);
    maiChiThoDefs.append(areaClip, ends, endMask, champagne, laneLight, figmaFill, figmaRim, revealMask, swipeGradient, swipeMask);
    var roadBuildings = svgEl('mask', Object.assign({ id: waveId + '-buildings', 'mask-type': 'luminance' }, dimensions));
    roadBuildings.appendChild(svgEl('rect', { width: W, height: H, fill: 'white' }));
    Object.values(D.projectZones || {}).forEach(function (zones) {
      zones.forEach(function (zone) { roadBuildings.appendChild(svgEl('path', { d: zone.d, fill: 'black' })); });
    });
    // A luminance mask unions overlapping silhouettes, so light cannot reappear between them.
    var maiChiThoBuildings = svgEl('mask', Object.assign({
      id: waveId + '-mai-chi-tho-buildings', 'mask-type': 'luminance'
    }, dimensions));
    maiChiThoBuildings.appendChild(svgEl('rect', { width: W, height: H, fill: 'white' }));
    foregroundPaths.forEach(function (d) {
      maiChiThoBuildings.appendChild(svgEl('path', { d: d, fill: 'black', stroke: 'black',
        'stroke-width': 4, 'stroke-linejoin': 'round' }));
    });
    var vongCungBuildings = roadBuildings.cloneNode(true);
    vongCungBuildings.id = waveId + '-vong-cung-buildings';
    foregroundPaths.concat(D.vongCungForeground || []).forEach(function (d) {
      vongCungBuildings.appendChild(svgEl('path', { d: d, fill: 'black' }));
    });
    maiChiThoDefs.append(roadBuildings, maiChiThoBuildings, vongCungBuildings);
    var K = 1 / 1.289;
    this.roads = {};
    D.lights.forEach(function (ln) {
      var g = svgEl('g', { 'class': 'mm-road-g' + (ln.gold ? ' is-gold' : ''), transform: 'scale(' + K.toFixed(5) + ') translate(' + ln.ox + ' ' + ln.oy + ')' });
      var isMaiChiTho = ln.id === 'mai-chi-tho';
      var softHover = ln.id === 'nguyen-co-thach' || ln.id === 'vong-cung';
      var hl = isMaiChiTho || softHover ? null : roadLights(svg, g, ln.d, 1.289, 'mmCometGradM', 'mmRdGlow', null, null).hl;
      var hit = svgEl('path', { 'class': 'mm-road-hit', d: ln.d });
      var target = hit, corridor = null, hoverFx = null;
      if (isMaiChiTho) {
        // Use the full corridor for hover and the centerline for the label and wave direction.
        g.removeAttribute('transform');
        hit.setAttribute('d', D.maiChiThoCenterline);
        hit.style.pointerEvents = 'none';
        target = svgEl('path', { 'class': 'mm-road-area-hit', d: D.maiChiThoArea });
        maiChiThoHitArea.appendChild(target);
        var laneGuides = [];
        var tint = 'url(#' + waveId + '-figma-fill)';
        var trail = svgEl('path', { d: D.maiChiThoArea, fill: tint, opacity: .34 });
        var core = svgEl('g', { opacity: .24 });
        var lineTint = 'url(#' + waveId + '-lane-light)';
        [-9, 9].forEach(function (offset, index) {
          var line = svgEl('path', { fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
          line.setAttribute('stroke', lineTint);
          line.setAttribute('stroke-width', index ? 1.5 : 2.7);
          line.setAttribute('opacity', index ? .78 : 1);
          core.appendChild(line);
          laneGuides.push({ offset: offset, line: line });
        });
        var swipe = svgEl('g', { mask: 'url(#' + waveId + '-swipe)', opacity: 0 });
        swipe.appendChild(svgEl('path', { d: D.maiChiThoArea, fill: tint, opacity: .04 }));
        var beams = [
          { offset: -9, direction: 1, tail: 135, delay: 0 },
          { offset: 9, direction: -1, tail: 120, delay: 90 },
          { offset: -24, direction: 1, tail: 95, delay: 160 },
          { offset: 24, direction: -1, tail: 105, delay: 245 }
        ].map(function (lane, index) {
          var id = waveId + '-traffic-beam-' + index;
          var gradient = svgEl('linearGradient', { id: id, gradientUnits: 'userSpaceOnUse' });
          gradient.innerHTML = '<stop offset="0%" stop-color="#e7a846" stop-opacity="0"/>' +
            '<stop offset="38%" stop-color="#f6bd62" stop-opacity=".22"/>' +
            '<stop offset="77%" stop-color="#ffdb8c" stop-opacity=".72"/>' +
            '<stop offset="93%" stop-color="#fff0b7"/><stop offset="100%" stop-color="#ffda87" stop-opacity=".36"/>';
          maiChiThoDefs.appendChild(gradient);
          var beam = svgEl('path', { fill: 'none', stroke: 'url(#' + id + ')',
            'stroke-width': index < 2 ? 5 : 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
            opacity: 0 });
          return Object.assign(lane, { el: beam, gradient: gradient });
        });
        var rim = svgEl('path', { d: D.maiChiThoRails, fill: 'none', stroke: 'url(#' + waveId + '-figma-rim)',
          'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: .62 });
        var rimPulse = svgEl('path', { d: D.maiChiThoRails, fill: 'none', stroke: '#f9e5b3',
          'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
          mask: 'url(#' + waveId + '-swipe)', opacity: 0 });
        var light = svgEl('g', { 'clip-path': 'url(#' + waveId + '-area)', mask: fadeRef, 'pointer-events': 'none' });
        light.append(trail, core, swipe, ...beams.map(function (beam) { return beam.el; }), rim, rimPulse);
        var reveal = svgEl('g', { id: waveId + '-paint', mask: 'url(#' + waveId + '-reveal)', opacity: 0 });
        var visibleRoad = svgEl('g', { mask: 'url(#' + maiChiThoBuildings.id + ')' });
        visibleRoad.appendChild(light);
        reveal.appendChild(visibleRoad);
        gRoads.appendChild(reveal);
        corridor = { reveal: reveal, paint: visibleRoad, path: revealPath, wash: revealWash, trail: trail, core: core,
          laneGuides: laneGuides, swipe: swipe, rimPulse: rimPulse, band: swipeBand, beams: beams };
      } else if (softHover) {
        var paintId = waveId + '-' + ln.id;
        var paintBounds = { x: -32, y: -80, width: ln.w + 64, height: 780 };
        var maskBounds = Object.assign({ maskUnits: 'userSpaceOnUse' }, paintBounds);
        var surfaceMask = svgEl('mask', Object.assign({ id: paintId, 'mask-type': 'alpha' }, maskBounds));
        var rimMask = svgEl('mask', Object.assign({ id: paintId + '-rim', 'mask-type': 'luminance' }, maskBounds));
        var hoverMask = svgEl('mask', Object.assign({ id: paintId + '-reveal', 'mask-type': 'alpha' }, maskBounds));
        var hoverWash = svgEl('rect', Object.assign({ fill: '#fff', opacity: 0 }, paintBounds));
        var roadStroke = { d: ln.d, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
        var hoverReveal = svgEl('path', Object.assign({ pathLength: 1, stroke: '#fff', 'stroke-width': 28,
          'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, roadStroke));
        hoverMask.append(hoverWash, hoverReveal);
        surfaceMask.appendChild(svgEl('path', Object.assign({ stroke: 'white', 'stroke-width': 26 }, roadStroke)));
        rimMask.append(svgEl('path', Object.assign({ stroke: 'white', 'stroke-width': 26 }, roadStroke)),
          svgEl('path', Object.assign({ stroke: 'black', 'stroke-width': 21.4 }, roadStroke)));
        var tintAxis = { gradientUnits: 'userSpaceOnUse', x1: 0, x2: ln.w, y1: 0, y2: 0 };
        var localTint = svgEl('linearGradient', Object.assign({ id: paintId + '-champagne', href: '#' + waveId + '-figma-fill' }, tintAxis));
        var localRim = svgEl('linearGradient', Object.assign({ id: paintId + '-gold', href: '#' + waveId + '-figma-rim' }, tintAxis));
        var hoverSwipeId = paintId + '-swipe';
        var hoverSwipeMask = svgEl('mask', Object.assign({ id: hoverSwipeId, 'mask-type': 'alpha' }, maskBounds));
        var hoverBand = svgEl('rect', { x: -116 / K, y: -112 / K, width: 232 / K, height: 224 / K,
          fill: 'url(#' + waveId + '-soft-swipe)' });
        hoverSwipeMask.appendChild(hoverBand);
        maiChiThoDefs.append(surfaceMask, rimMask, hoverMask, hoverSwipeMask, localTint, localRim);
        var occluders = ln.id === 'vong-cung' ? vongCungBuildings : roadBuildings;
        var hoverTint = svgEl('g', { mask: 'url(#' + occluders.id + ')', opacity: 0, 'pointer-events': 'none' });
        var localPaint = svgEl('g', { transform: g.getAttribute('transform') });
        if (ln.id === 'vong-cung') {
          // Fade into the dense skyline before masking the back arc as one continuous stretch.
          var skylineFade = svgEl('linearGradient', { id: paintId + '-skyline-fade',
            gradientUnits: 'userSpaceOnUse', x1: 165, x2: 280, y1: 0, y2: 0 });
          skylineFade.append(svgEl('stop', { offset: 0, 'stop-color': 'white' }),
            svgEl('stop', { offset: 1, 'stop-color': 'black' }));
          var skylineMask = svgEl('mask', Object.assign({ id: paintId + '-skyline', 'mask-type': 'luminance' }, maskBounds));
          skylineMask.append(svgEl('rect', Object.assign({ fill: 'white' }, paintBounds)),
            svgEl('path', Object.assign({ pathLength: 1, 'stroke-dasharray': '0 .54 .46 0',
              stroke: 'url(#' + skylineFade.id + ')', 'stroke-width': 40 }, roadStroke)));
          maiChiThoDefs.append(skylineFade, skylineMask);
          localPaint.setAttribute('mask', 'url(#' + skylineMask.id + ')');
        }
        var hoverPaint = svgEl('g', { mask: 'url(#' + paintId + '-reveal)' });
        var hoverSwipe = svgEl('g', { mask: 'url(#' + hoverSwipeId + ')', opacity: 0 });
        hoverSwipe.appendChild(svgEl('rect', Object.assign({ fill: 'url(#' + paintId + '-champagne)',
          mask: 'url(#' + paintId + ')', opacity: .04 }, paintBounds)));
        var hoverRimPulse = svgEl('g', { mask: 'url(#' + hoverSwipeId + ')', opacity: 0 });
        hoverRimPulse.appendChild(svgEl('rect', Object.assign({ fill: '#f9e5b3',
          mask: 'url(#' + paintId + '-rim)' }, paintBounds)));
        hoverPaint.append(svgEl('rect', Object.assign({ fill: 'url(#' + paintId + '-champagne)',
          mask: 'url(#' + paintId + ')', opacity: .72 }, paintBounds)), hoverSwipe,
          svgEl('rect', Object.assign({ fill: 'url(#' + paintId + '-gold)', mask: 'url(#' + paintId + '-rim)' }, paintBounds)), hoverRimPulse);
        localPaint.appendChild(hoverPaint);
        hoverTint.appendChild(localPaint);
        gRoads.appendChild(hoverTint);
        hoverFx = { reveal: hoverTint, path: hoverReveal, wash: hoverWash, swipe: hoverSwipe,
          rimPulse: hoverRimPulse, band: hoverBand, scale: K };
      }
      target.dataset.road = ln.id;
      if (isMaiChiTho) g.appendChild(hit);
      else {
        hit.setAttribute('transform', g.getAttribute('transform'));
        roadHits.appendChild(hit);
        var amenityHit = hit.cloneNode();
        amenityHits.appendChild(amenityHit);
        self.bindRoadHover(amenityHit, ln, 'amenity');
      }
      var tp = null, text = null, tpath = null;   /* no road names along the roads: not in the design */
      gRoads.appendChild(g);
      var road = { ln: ln, g: g, hl: hl, hit: hit, corridor: corridor, hoverFx: hoverFx,
        text: text, tpath: tpath, tp: tp };
      // The same spotlight reveals a project footprint or the visible road surface.
      var buildings = isMaiChiTho ? maiChiThoBuildings : ln.id === 'vong-cung' ? vongCungBuildings : roadBuildings;
      road.spot = svgEl('g', { opacity: 0, mask: 'url(#' + buildings.id + ')' });
      road.spot.appendChild(svgEl('path', isMaiChiTho ? { d: D.maiChiThoArea, fill: '#000' } : {
        d: ln.d, transform: g.getAttribute('transform'), fill: 'none', stroke: '#000',
        'stroke-width': 26, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
      }));
      spotMask.appendChild(road.spot);
      self.roads[ln.id] = road;
      self.bindRoadHover(target, ln, 'master3d');
    });
    var amenityCorridorHit = maiChiThoHit.cloneNode(true);
    amenityHits.appendChild(amenityCorridorHit);
    this.bindRoadHover(amenityCorridorHit.querySelector('.mm-road-area-hit'), this.roads['mai-chi-tho'].ln, 'amenity');

    /* project zones */
    var gZones = svgEl('g', { 'class': 'mm-zones' });
    svg.appendChild(gZones);
    D.projects.concat(D.landmarks || []).forEach(function (p) {
      var zones = (D.projectZones || {})[p.zone || p.id];
      if (!zones || !zones.length) return;
      var g = svgEl('g', { class: 'mm-zone-g' });
      zones.forEach(function (zone) {
        g.appendChild(svgEl('path', { class: 'mm-zone-hit', d: zone.d }));
      });
      var d = zones.map(function (zone) { return zone.d; }).join(' ');
      p._zone = { spot: svgEl('path', { d: d, fill: '#000', opacity: 0 }) };
      spotMask.appendChild(p._zone.spot);
      if (D.projects.includes(p)) {
        p._zone.light = svgEl('path', { class: 'mm-project-selection-light', d: d, fill: '#fff', opacity: 0 });
        g.appendChild(p._zone.light);
      }
      gZones.appendChild(g);
      g.addEventListener('pointerenter', function (event) { if (event.pointerType !== 'touch') self.hoverProject(p, true); });
      g.addEventListener('pointerleave', function (event) { if (event.pointerType !== 'touch') self.hoverProject(p, false); });
      g.addEventListener('click', function (event) {
        if (self.suppress) return;
        if (event.pointerType === 'touch') self.hoverProject(p, self.hovered !== p);
        if (!p.zone) self.select('project', p);
      });
    });
    svg.appendChild(maiChiThoHit);
    c.appendChild(svg);


    D.projects.forEach(function (p) {
      var clickable = !!(p.data || p.thumb);
      var b = el(clickable ? 'button' : 'span', 'mm-proj');
      b.innerHTML = '<span class="mm-proj__tag">' + esc(p.mapLabel || p.name) + '</span><span class="mm-proj__line" aria-hidden="true"></span>';
      b.classList.toggle('has-anchor-hit', !p._zone);
      b.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') self.hoverProject(p, true); });
      b.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') self.hoverProject(p, false); });
      if (!clickable) b.addEventListener('click', function () { if (!self.suppress) self.hoverProject(p, self.hovered !== p); });
      if (clickable) {
        b.type = 'button';
        b.setAttribute('data-status', p.status || '');
        b.setAttribute('aria-label', p.name);
        b.addEventListener('focus', function () { self.hoverProject(p, true); });
        b.addEventListener('blur', function () { self.hoverProject(p, false); });
        b.addEventListener('click', function () { if (!self.suppress) self.select('project', p); });
      }
      p._el = b;
      self.addMarker('master3d', b, p.x, p.y, 'road-up').project = true;
    });
    /* landmarks (v9.4): the gold Figma road tag, always shown; hover lights its outline */
    (D.landmarks || []).forEach(function (p) {
      var n = el('div', 'mm-road mm-road--up mm-road--gold mm-landmark', '<span class="mm-road__pill"></span><span class="mm-road__line"></span>');
      n.querySelector('.mm-road__pill').textContent = p.name;
      n.classList.toggle('has-anchor-hit', !p._zone);
      n.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') self.hoverProject(p, true); });
      n.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') self.hoverProject(p, false); });
      n.addEventListener('click', function (event) { if (!self.suppress && event.pointerType === 'touch') self.hoverProject(p, self.hovered !== p); });
      p._el = n;
      self.addMarker('master3d', n, p.x, p.y, 'road-up');
    });
  };

  P.buildAmenity = function () {
    var self = this, c = this.layers.amenity.canvas;
    if (!this.urbanBackground) {
      var img = el('img', 'mm-base mm-3d-base');
      self.lazy(img, 'amenity', IMG + 'map-3d.webp');
      img.alt = 'Bản đồ tiện ích Khu đô thị Sala';
      img.draggable = false;
      c.append(img, el('div', 'mm-3d-dim'));
    }
    D.amenities.forEach(function (a) {
      var b = el('button', 'mm-pin' + (a.featured ? ' mm-pin--featured' : ''));
      b.type = 'button';
      b.setAttribute('aria-label', a.name);
      /* hover / keyboard focus: the amenity name rises above the node */
      b.innerHTML = amenityPinArt(a.icon) +
        '<span class="mm-pin__tip" aria-hidden="true"><span class="mm-road__pill">' + esc(a.name) +
        '</span><span class="mm-road__line"></span></span>';
      b.addEventListener('click', function () { if (!self.suppress) self.select('amenity', a); });
      /* v10.4: pins that share a name are one place (Tháp Đôi Văn Phòng A+, Chuỗi TTTM Đa Chức Năng):
         hovering any of them highlights their pins; only the hovered one shows the name tag */
      function twins(on) { D.amenities.forEach(function (o) { if (o !== a && o.name === a.name && o._el) o._el.classList.toggle('is-twin', on); }); }
      b.addEventListener('pointerenter', function () { twins(true); });
      b.addEventListener('pointerleave', function () { twins(false); });
      b.addEventListener('focus', function () { twins(true); });
      b.addEventListener('blur', function () { twins(false); });
      a._el = b;
      self.addMarker('amenity', b, a.x, a.y);
    });
    this.buildAmenityLines(c);
  };

  /* v10.1: lines on the amenity map (Tuyến Buggy), with the same light + hover as the urban map roads */
  P.buildAmenityLines = function (c) {
    var self = this, R = D.amenityLines || [], W = MAPS.amenity.w, H = MAPS.amenity.h;
    var svg = svgEl('svg', { 'class': 'mm-msvg mm-alines', width: W, height: H, viewBox: '0 0 ' + W + ' ' + H });
    svg.__host = { app: this, map: 'amenity' };
    svg.innerHTML = '<defs><filter id="mmAGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>' +
      '<filter id="mmASoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>' + cometGradDefs('mmCometGradA') + '</defs>';
    svg.appendChild(svgEl('use', { href: '#mm-shared-road-paint-' + this.mode, 'pointer-events': 'none' }));
    svg.appendChild(this.amenityRoadHits);
    this.alines = {};
    R.forEach(function (ln) {
      var g = svgEl('g', { 'class': 'mm-road-g' });
      var fx = roadLights(svg, g, ln.d, 1, 'mmCometGradA', 'mmAGlow', 'mmASoft', ln.dur || 6, 1);
      var hit = svgEl('path', { 'class': 'mm-road-hit', d: ln.d });
      g.appendChild(hit); svg.appendChild(g);
      var o = self.alines[ln.id] = { ln: ln, g: g, hl: fx.hl, comet: fx.comet, hit: hit, pts: null };
      o.spot = svgEl('path', { d: ln.d, fill: 'none', stroke: '#000', 'stroke-width': 12, opacity: 0 });
      self.spotMask.appendChild(o.spot);
      function tag(e) {
        if (self.alHover !== ln.id) self.hoverALine(ln.id, true);
        if (self.alHover === ln.id) self.showRoadTag('amenity', o, ln.name, e);
      }
      function hoverTag(e) { if (e.pointerType !== 'touch' && !e.buttons) tag(e); }
      hit.addEventListener('pointerenter', hoverTag);
      hit.addEventListener('pointermove', hoverTag);
      hit.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') self.hoverALine(ln.id, false); });
      hit.addEventListener('click', function (e) {
        if (self.suppress) return;
        if (self.alHover === ln.id && e.pointerType === 'touch') return self.hoverALine(ln.id, false);
        tag(e);
      });
    });
    c.appendChild(svg);
  };
  P.hoverALine = function (id, on) {
    if (on && (this.active !== 'amenity' || this.busy || this.selection)) return;
    var self = this, r = this.alines && this.alines[id];
    if (!r) return;
    if (on && this.rdHover) this.hoverRoad(this.rdHover, false);
    if (on && this.alHover && this.alHover !== id) this.hoverALine(this.alHover, false);
    if (!on && this.alHover !== id) return;
    this.alHover = on ? id : null;
    var maiChiTho = this.roads['mai-chi-tho']?.corridor;
    if (maiChiTho) G.to(maiChiTho.paint, { opacity: on || this.selection ? 0 : 1,
      duration: REDUCED ? 0 : .28, ease: 'sine.inOut', overwrite: true });
    Object.keys(this.alines).forEach(function (k) { G.to(self.alines[k].comet.g, { opacity: on && k !== id ? 0.15 : 1, duration: 0.4, overwrite: 'auto' }); });
    r.g.classList.toggle('is-hover', on);
    this.setFocusSpot(on ? r : null, on ? .54 : .42);
    if (on) r.hl.show(1.1);
    else { r.hl.hide(0.4); this.hideRoadTag('amenity'); }
  };

  /* ---------- layout & camera ---------- */
  P.layoutName = function () {
    var w = this.fw, h = this.fh;
    if (this.mode === 'section') return w < 760 ? 'section-mobile' : 'section-desktop';
    if (h <= 500 && w > h) return 'page-landscape';
    if (w < 760) return 'section-mobile';
    return 'page-desktop';
  };

  P.measure = function () {
    var r = this.stage.getBoundingClientRect();
    this.fw = r.width || this.frame.clientWidth;
    this.fh = r.height || this.frame.clientHeight;
    this.ptabs.style.setProperty('--choice-height', Math.max(44, this.fh - 176) + 'px');
    this.layout = this.layoutName();
    this.mobile = this.layout === 'section-mobile' || this.layout === 'page-landscape';
    var panelOverlay = this.panelIsOverlay();
    this.frame.classList.toggle('is-panel-overlay', panelOverlay);
    this.frame.classList.toggle('is-compact-side-panel', !panelOverlay && this.fw < 1100);
    this.frame.classList.toggle('is-compact-map', this.layout === 'section-mobile');
    this.frame.style.setProperty('--map-frame-height', this.fh + 'px');
    this.setLegendExpanded(this.legendPreference ?? !this.mobile);
    if (this.selection) this.updatePanelHeader(this.selection.kind, this.selection.item);
    this.root.setAttribute('data-layout', this.layout);
    var ls = this.lineScale = (this.layout === 'section-desktop' || this.layout === 'page-desktop') ? 1 : 0.72;
    var self = this;
    Object.keys(this.markers).forEach(function (k2) { self.markers[k2].forEach(function (m) { m.w = 0; }); });
    this.root.querySelectorAll('.mm-road').forEach(function (n) {
      if (n.matches('.mm-road--tag, .mm-landmark')) return;
      var line = n.querySelector('.mm-road__line'), len = Math.round(n._len * ls);
      if (n.classList.contains('mm-road--left') || n.classList.contains('mm-road--right')) line.style.width = len + 'px';
      else line.style.height = len + 'px';
    });
    this.placeRoadNames();
  };

  /* put each road name at the point of its path nearest to the designer's label anchor */
  P.placeRoadNames = function () {
    return;
    var self = this;
    if (this._namesPlaced) return;
    Object.keys(this.roads || {}).forEach(function (id) {
      var r = self.roads[id], ln = r.ln, path = r.tp;
      var len; try { len = path.getTotalLength(); } catch (e) { return; }
      if (!len) return;
      var tx = ln.textAt[0] * 1.289 - ln.ox, ty = ln.textAt[1] * 1.289 - ln.oy, best = 0, bd = Infinity;
      for (var i = 0; i <= 240; i++) {
        var pt = path.getPointAtLength(len * i / 240), d = (pt.x - tx) * (pt.x - tx) + (pt.y - ty) * (pt.y - ty);
        if (d < bd) { bd = d; best = i / 240; }
      }
      r.tpath.setAttribute('startOffset', (best * 100).toFixed(1) + '%');
      self._namesPlaced = true;
    });
  };

  P.panelIsOverlay = function () { return this.mobile || this.fw < 900; };

  P.defaultCam = function (map) {
    var L = LAYOUTS[this.layout], c = L.cams[map];
    var k = Math.max(this.fw / L.dw, this.fh / L.dh), s = c[2] * k;
    this.layers[map].sMax = s * 3.5;   /* zoom-in limit stays where the designed view put it */
    if (this.layout !== 'section-mobile' && (map === 'overview' || isUrbanMap(map))) {
      /* every map opens fully zoomed out (the whole map, feedback 02/11); zooming in is the visitor's choice */
      var b = MAPS[map].bounds, w = this.fw - (this.padRight || 0);
      s = Math.max(w / (b[2] - b[0]), this.fh / (b[3] - b[1]));
      if (map === 'overview' && !OV_VECTOR && w / this.fh >= 1.5) {
        // Figma places the 1,523.2 px image at x=-56, bottom-aligned in the 1,360 × 680 frame.
        // The image fills that rectangle with a centered vertical crop.
        var artWidth = b[2] - b[0], figmaWidth = 1523.2, figmaHeight = 827.153;
        var frameScale = Math.max(w / 1360, this.fh / 680);
        s = figmaWidth / artWidth * frameScale;
        this.layers[map].sDefault = s;
        if (homeEmbed || this.mode === 'section') {
          // Match the TOD crop in the homepage embed.
          var cropTop = 283 + (figmaWidth * 2094 / 3402 - figmaHeight) / 2;
          return this.clampCam(map, { s: s, tx: -b[0] * s, ty: -b[1] * s - cropTop * frameScale });
        }
        return this.clampCam(map, { s: s,
          tx: w / 2 - (b[0] + artWidth * (680 + 56) / figmaWidth) * s,
          ty: this.fh - b[3] * s + (figmaWidth * 2094 / 3402 - figmaHeight) / 2 * frameScale });
      }
      if (isUrbanMap(map) && w / this.fh >= 1.5) {
        // Figma frames the 1,456 px render in a 1,360 × 680 px canvas.
        var urbanScale = Math.max(w / 1360, this.fh / 680);
        var urbanWidth = 1456 * urbanScale;
        s = urbanWidth / (b[2] - b[0]);
        this.layers[map].sDefault = s;
        return this.clampCam(map, { s: s,
          tx: (w - urbanWidth) / 2 + 22 * urbanScale,
          ty: (718 * urbanScale - (b[3] - b[1]) * s) / 2 });
      }
      this.layers[map].sDefault = s;
      /* v10.5: on the 3D maps the opening view keeps the bottom edge (marina) in frame; any crop comes off the top */
      var ty = isUrbanMap(map) ? this.fh - b[3] * s : this.fh / 2 - (b[1] + b[3]) / 2 * s;
      /* Keep always-on landmark tags inside the opening view. */
      if (isUrbanMap(map)) (D.landmarks || []).forEach(function (l) { ty = Math.max(ty, l._el.offsetHeight + 8 - l.y * s); });
      return this.clampCam(map, { s: s, tx: w / 2 - (b[0] + b[2]) / 2 * s, ty: ty });
    }
    this.layers[map].sDefault = s;
    return this.clampCam(map, { s: s, tx: this.fw / 2 - c[0] * s, ty: this.fh / 2 - c[1] * s });
  };

  P.clampCam = function (map, cam) {
    var b = MAPS[map].bounds, bw = b[2] - b[0], bh = b[3] - b[1];
    var fw = this.fw, fh = this.fh, pad = this.padRight;
    var minS = Math.max(fw / bw, fh / bh), sDef = this.layers[map].sDefault || minS;
    var s = clamp(cam.s, minS, Math.max(this.layers[map].sMax || sDef * 3.5, minS * 1.5));
    var minTx = fw - pad - b[2] * s, maxTx = -b[0] * s;
    if (minTx > maxTx) minTx = maxTx = (fw - pad - (b[0] + b[2]) * s) / 2;
    var minTy = fh - b[3] * s, maxTy = -b[1] * s;
    if (minTy > maxTy) minTy = maxTy = (fh - (b[1] + b[3]) * s) / 2;
    return { s: s, tx: clamp(cam.tx, minTx, maxTx), ty: clamp(cam.ty, minTy, maxTy) };
  };

  P.apply = function (map) {
    var L = this.layers[map], c = L.cam;
    L.canvas.style.transform = 'translate3d(' + c.tx + 'px,' + c.ty + 'px,0) scale(' + c.s + ')';
    if (this.urbanBackground && map === this.active && isUrbanMap(map)) {
      this.urbanBackground.style.transform = L.canvas.style.transform;
    }
    var ms = this.markers[map];
    var projects = [];
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i], x = m.x * c.s + c.tx, y = m.y * c.s + c.ty, ox = 0, oy = 0;
      if (m.anchor !== 'none') {
        if (!m.w) {
          m.w = m.el.offsetWidth;
          m.h = m.el.offsetHeight;
          if (m.project) m.labelHeight = m.el.firstElementChild.offsetHeight;
        }
        switch (m.anchor) {
          case 'road-up': ox = -m.w / 2; oy = -m.h; break;
          case 'road-down': ox = -m.w / 2; oy = 0; break;
          case 'road-left': ox = -m.w; oy = -m.h / 2; break;
          case 'road-right': ox = 0; oy = -m.h / 2; break;
        }
      }
      /* `translate` positions the marker; GSAP keeps `transform` free for its own motion */
      var left = Math.round(x + ox), top = Math.round(y + oy);
      m.wrap.style.translate = left + 'px ' + top + 'px';
      if (m.project && m.w) projects.push({ marker: m, left: left, top: top });
    }
    if (projects.length) this.spaceProjectLabels(projects);
    if (this.hovered && map === this.active) this.placeCard();
    if (map === 'overview') this.ovlUpdate();
  };

  P.spaceProjectLabels = function (projects) {
    var gap = 8, placed = [];
    // Place the lower labels first so a raised label never covers one below it.
    projects.sort(function (a, b) { return b.top - a.top; });
    projects.forEach(function (entry) {
      var m = entry.marker, tag = m.el.firstElementChild, line = m.el.lastElementChild;
      var height = m.labelHeight, right = entry.left + m.w, top = entry.top;
      for (var i = 0; i < placed.length; i++) {
        var box = placed[i];
        if (right + gap <= box.left || entry.left >= box.right + gap ||
            top >= box.bottom + gap || top + height + gap <= box.top) continue;
        top = box.top - height - gap;
        i = -1;
      }
      var lift = entry.top - top;
      tag.style.translate = '0 ' + (-lift) + 'px';
      line.style.transformOrigin = 'center bottom';
      line.style.scale = '1 ' + (1 + lift / (m.h - height));
      placed.push({ left: entry.left, right: right, top: top, bottom: top + height });
    });
  };

  P.setCam = function (map, cam, noClamp) { this.layers[map].cam = noClamp ? cam : this.clampCam(map, cam); this.apply(map); };

  P.centerOf = function (map, cam) { var c = cam || this.layers[map].cam; return [(this.fw / 2 - c.tx) / c.s, (this.fh / 2 - c.ty) / c.s]; };
  P.camAround = function (map, x, y, s, viewW) { var vw = viewW == null ? this.fw : viewW; return { s: s, tx: vw / 2 - x * s, ty: this.fh / 2 - y * s }; };
  P.zoomedFrom = function (map, cam, f) { var c = this.centerOf(map, cam); return this.camAround(map, c[0], c[1], cam.s * f); };

  /* camera tween in center/log-scale space so zooms feel like a real camera */
  P.animateCam = function (map, target, dur, ease) {
    var self = this, L = this.layers[map];
    if (L.tween) L.tween.kill();
    var from = { s: L.cam.s, tx: L.cam.tx, ty: L.cam.ty };
    var c0 = this.centerOf(map, from), c1 = this.centerOf(map, target), o = { p: 0 };
    L.tween = G.to(o, {
      p: 1, duration: dur, ease: ease || 'power2.inOut',
      onUpdate: function () {
        var e = o.p, s = from.s * Math.pow(target.s / from.s, e);
        var cx = c0[0] + (c1[0] - c0[0]) * e, cy = c0[1] + (c1[1] - c0[1]) * e;
        L.cam = { s: s, tx: self.fw / 2 - cx * s, ty: self.fh / 2 - cy * s };
        self.apply(map);
      },
      onComplete: function () { L.tween = null; }
    });
    return L.tween;
  };

  P.zoomBy = function (f, px, py, animate) {
    if (this.busy) return;
    if (this.roadLabel) this.roadLabel.classList.remove('is-visible');
    var map = this.active, layer = this.layers[map], c = layer.cam;
    // A wheel gesture takes over from a previous button zoom or drag inertia.
    if (!animate && layer.tween) {
      layer.tween.kill();
      layer.tween = null;
    }
    if (px == null) { px = (this.fw - this.padRight) / 2; py = this.fh / 2; }
    var s = this.clampCam(map, { s: c.s * f, tx: 0, ty: 0 }).s;
    var cam = this.clampCam(map, { s: s, tx: px - (px - c.tx) * (s / c.s), ty: py - (py - c.ty) * (s / c.s) });
    if (animate) this.animateCam(map, cam, 0.55, 'power3.out'); else this.setCam(map, cam, true);
  };

  /* ---------- interaction ---------- */
  P.bind = function () {
    var self = this, stage = this.stage;
    this.root.addEventListener('click', function (e) {
      var t = e.target.closest('[data-go],[data-act]');
      if (!t || !self.root.contains(t)) return;
      if (t.hasAttribute('data-go')) {
        var target = t.getAttribute('data-go');
        if (self.option === '2' && target === 'urban' && self.view === 'amenity') return;
        self.go(target);
      }
      var a = t.getAttribute('data-act');
      if (a === 'zin') self.zoomBy(1.5, null, null, true);
      if (a === 'zout') self.zoomBy(1 / 1.5, null, null, true);
      if (a === 'reload') self.reload();
      if (a === 'full') self.toggleFullscreen();
      if (a === 'project-view') self.go('urban');
      if (a === 'amenity-view') self.go('amenity');
      if (a === 'unavailable') self.showUnavailablePage();
    });
    this.panel.querySelector('.mm-panel__close').addEventListener('click', function () { self.deselect(); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || e.defaultPrevented || self.viewerOn || document.querySelector('.mm-unavailable[open]')) return;
      if (self.selection) self.deselect();
      else if (previewDialog?.matches(':modal')) self.toggleFullscreen();
    });

    var pts = new Map(), start = null, track = [];
    var coop = homeEmbed || this.mode === 'section';
    function embedded() {
      return coop && !previewDialog?.matches(':modal') && !document.fullscreenElement && !document.webkitFullscreenElement;
    }
    if (coop) stage.classList.add('is-coop');
    function snapshot() {
      var arr = Array.from(pts.values()), cx = 0, cy = 0;
      arr.forEach(function (p) { cx += p.x; cy += p.y; });
      cx /= arr.length; cy /= arr.length;
      var d = arr.length > 1 ? Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y) : 0;
      var c = self.layers[self.active].cam;
      return { cx: cx, cy: cy, d: d, cam: { s: c.s, tx: c.tx, ty: c.ty }, n: arr.length };
    }
    function local(e) { var r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

    stage.addEventListener('pointerdown', function (e) {
      if (self.roadLabel) self.roadLabel.classList.remove('is-visible');
      if (embedded() && e.pointerType === 'touch') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (self.busy) return;
      self.suppress = false;
      pts.set(e.pointerId, local(e));
      start = snapshot(); start.moved = 0; track = [];
      var L = self.layers[self.active]; if (L.tween) L.tween.kill();
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pts.has(e.pointerId) || self.busy) return;
      pts.set(e.pointerId, local(e));
      var now = snapshot();
      if (now.n !== start.n) { start = now; start.moved = 99; return; }
      var dx = now.cx - start.cx, dy = now.cy - start.cy;
      start.moved = Math.max(start.moved, Math.hypot(dx, dy));
      if (start.moved < 4) return;
      if (!stage.classList.contains('is-dragging')) {
        stage.classList.add('is-dragging'); self.hideCard();
        try { stage.setPointerCapture(e.pointerId); } catch (err) { }
      }
      self.suppress = true;
      var c = start.cam, s = c.s;
      if (!embedded() && now.n > 1 && start.d) s = self.clampCam(self.active, { s: c.s * (now.d / start.d), tx: 0, ty: 0 }).s;
      self.setCam(self.active, { s: s, tx: now.cx - (start.cx - c.tx) * (s / c.s), ty: now.cy - (start.cy - c.ty) * (s / c.s) });
      track.push({ t: performance.now(), x: now.cx, y: now.cy });
      if (track.length > 6) track.shift();
    });
    function end(e) {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size === 0) {
        stage.classList.remove('is-dragging');
        /* inertia: keep gliding with the release velocity */
        if (track.length > 2 && self.suppress) {
          var a = track[0], b = track[track.length - 1], dt = (b.t - a.t) / 1000;
          if (dt > 0 && performance.now() - b.t < 80) {
            var vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
            if (Math.hypot(vx, vy) > 180) {
              var c = self.layers[self.active].cam;
              self.animateCam(self.active, self.clampCam(self.active, { s: c.s, tx: c.tx + vx * 0.32, ty: c.ty + vy * 0.32 }), 0.9, 'power3.out');
            }
          }
        }
        setTimeout(function () { self.suppress = false; }, 0);
      } else { start = snapshot(); start.moved = 99; }
    }
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('click', function (e) { if (self.suppress) { e.stopPropagation(); e.preventDefault(); } }, true);

    if (coop) {
      var t0 = null;
      function tsnap(e) {
        var r = stage.getBoundingClientRect(), a = e.touches[0], b = e.touches[1], c = self.layers[self.active].cam;
        return { cx: (a.clientX + b.clientX) / 2 - r.left, cy: (a.clientY + b.clientY) / 2 - r.top, cam: { s: c.s, tx: c.tx, ty: c.ty } };
      }
      stage.addEventListener('touchstart', function (e) {
        if (self.busy || !embedded()) return;
        if (e.touches.length >= 2) { t0 = tsnap(e); self.hideHint(); var L = self.layers[self.active]; if (L.tween) L.tween.kill(); }
      }, { passive: true });
      stage.addEventListener('touchmove', function (e) {
        if (self.busy || !embedded()) return;
        if (e.touches.length < 2) { self.showHint('Dùng hai ngón tay để di chuyển bản đồ'); return; }
        e.preventDefault();
        if (!t0) t0 = tsnap(e);
        var n = tsnap(e), c = t0.cam;
        self.suppress = true;
        self.setCam(self.active, { s: c.s, tx: c.tx + n.cx - t0.cx, ty: c.ty + n.cy - t0.cy });
      }, { passive: false });
      stage.addEventListener('touchend', function (e) { if (e.touches.length < 2) { t0 = null; setTimeout(function () { self.suppress = false; }, 50); } });
    } else {
      stage.addEventListener('dblclick', function (e) { var p = local(e); self.zoomBy(1.6, p.x, p.y, true); });
    }

    // The homepage keeps its embed flag even after entering fullscreen.
    stage.addEventListener('wheel', function (e) {
      if (embedded()) return;
      if (self.busy || e.defaultPrevented || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      var p = local(e);
      var dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? self.fh : 1);
      var pinch = e.ctrlKey && Math.abs(dy) < 40;
      self.zoomBy(Math.exp(-clamp(dy, -120, 120) * (pinch ? 0.012 : 0.0022)), p.x, p.y, false);
    }, { passive: false });

    var rt;
    function onR() { clearTimeout(rt); rt = setTimeout(function () { self.onResize(); }, 120); }
    window.addEventListener('resize', onR);
    if (window.ResizeObserver) new ResizeObserver(onR).observe(this.frame);
  };

  P.onResize = function () {
    var w = this.fw, h = this.fh;
    this.measure();
    if (w === this.fw && h === this.fh) return;
    if (this.selection) this.padRight = this.panelIsOverlay() ? 0 : this.panel.offsetWidth;
    var self = this;
    Object.keys(MAPS).forEach(function (k) { self.layers[k].cam = self.defaultCam(k); self.apply(k); });
    if (this.selection) this.focusSelection(false);
    this.updateChrome();
  };

  P.showHint = function (msg) {
    return;   /* gesture hints are not in the design */
    var h = this.hint, self = this;
    h.textContent = msg;
    G.to(h, { autoAlpha: 1, duration: 0.25, overwrite: true });
    clearTimeout(this._hintT);
    this._hintT = setTimeout(function () { self.hideHint(); }, 1300);
  };
  P.hideHint = function () { G.to(this.hint, { autoAlpha: 0, duration: 0.3, overwrite: true }); };

  P.toggleFullscreen = function () {
    if (previewDialog) {
      var expanded = !previewDialog.matches(':modal');
      previewDialog.close();
      if (expanded) previewDialog.showModal();
      else previewDialog.show();
      var button = this.controls.querySelector('[data-act="full"]');
      var label = expanded ? 'Thu nhỏ bản đồ' : 'Toàn màn hình';
      button.setAttribute('aria-label', label);
      button.setAttribute('data-tip', label);
      button.setAttribute('aria-pressed', String(expanded));
      this.frame.classList.toggle('is-preview-full', expanded);
      this.onResize();
      button.focus({ preventScroll: true });
      return;
    }
    var d = document, r = d.documentElement;
    try {
      if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else { var p = (r.requestFullscreen || r.webkitRequestFullscreen).call(r); if (p && p.catch) p.catch(function () { }); }
    } catch (e) { }
  };

  /* ---------- hover: projects ---------- */
  P.setFocusSpot = function (zone, duration) {
    clearTimeout(this.projectSpotTimer);
    if (!this.spot) return;
    var self = this, previous = this.spotZone, leaving = this.spotLeaving;
    duration = REDUCED ? 0 : duration;
    if (!zone) {
      if (!previous || leaving) return;
      this.spotLeaving = true;
      // Keep the previous cutout intact while the rest of the map comes back up.
      G.to(this.spot, { opacity: 0, duration: duration, ease: 'sine.inOut', overwrite: true, onComplete: function () {
        if (!self.spotLeaving || self.spotZone !== previous) return;
        G.set(previous.spot, { attr: { opacity: 0 } });
        self.spotZone = null;
        self.spotLeaving = false;
      } });
      return;
    }
    this.spotLeaving = false;
    if (previous !== zone) {
      this.spotZone = zone;
      if (previous) {
        G.to(previous.spot, { attr: { opacity: 0 }, duration: duration, ease: 'sine.inOut', overwrite: true });
        G.to(zone.spot, { attr: { opacity: 1 }, duration: duration, ease: 'sine.inOut', overwrite: true });
      } else {
        G.set(zone.spot, { attr: { opacity: 1 }, overwrite: true });
      }
    }
    if (!previous || leaving) G.to(this.spot, { opacity: .6, duration: duration, ease: 'sine.inOut', overwrite: true });
  };

  P.hoverProject = function (p, on) {
    if (this.active !== 'master3d' || this.busy) return;
    var z = p._zone, sel = this.selection && this.selection.item, self = this;
    if (on) {
      if (this.rdHover) this.hoverRoad(this.rdHover, false);
      if (this.hovered && this.hovered !== p) this.hoverProject(this.hovered, false);
      this.hovered = p;
      p._el.classList.add('is-hover');
      if (z && !(sel && sel._zone)) this.setFocusSpot(z, .54);
      this.showCard(p);
    } else {
      p._el.classList.remove('is-hover');
      if (this.hovered === p) this.hovered = null;
      if (!this.hovered && !this.rdHover && !(sel && sel._zone)) {
        clearTimeout(this.projectSpotTimer);
        this.projectSpotTimer = setTimeout(function () { self.setFocusSpot(null, .42); }, REDUCED ? 0 : 95);
      }
      this.hideCard();
    }
  };

  P.showCard = function (p) {
    return;   /* no hover card: the design has only the label tag */
    if (!HOVER || (this.selection && this.selection.item === p)) return;
    var d = p.data;
    this.card.innerHTML = '<b>' + esc(d ? d.title : p.name) + '</b>' +
      (p.teaser ? '<span>' + esc(p.teaser) + '</span>' : '') +
      '<em>' + (d ? 'Nhấn để xem chi tiết' : 'Thông tin đang cập nhật') + '</em>';
    this.cardFor = p;
    this.placeCard();
    G.fromTo(this.card, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3, overwrite: true });
  };
  P.placeCard = function () {
    var p = this.cardFor; if (!p || !p._el) return;
    var r = p._el.getBoundingClientRect(), fr = this.stage.getBoundingClientRect();
    var tag = p._el.querySelector('.mm-proj__tag').getBoundingClientRect();
    var x = (p.side === 'right' ? tag.left : tag.right) - fr.left, y = tag.top - fr.top - 8;
    var w = this.card.offsetWidth || 180, h = this.card.offsetHeight || 70;
    x = p.side === 'right' ? x : x - w;
    this.card.style.translate = Math.round(clamp(x, 8, this.fw - w - 8)) + 'px ' + Math.round(Math.max(8, y - h)) + 'px';
  };
  P.hideCard = function () { this.cardFor = null; G.to(this.card, { autoAlpha: 0, duration: 0.2, overwrite: true }); };

  function paintRoadSwipe(guide, corridor, distance, opacity) {
    var length = corridor.length;
    corridor.swipe.setAttribute('opacity', opacity);
    corridor.rimPulse.setAttribute('opacity', opacity);
    if (!opacity) return;
    var along = clamp(distance, 0, length);
    var point = guide.getPointAtLength(along);
    var before = guide.getPointAtLength(Math.max(0, along - 18));
    var after = guide.getPointAtLength(Math.min(length, along + 18));
    var angle = Math.atan2(after.y - before.y, after.x - before.x);
    var extension = distance - along;
    var x = point.x + extension * Math.cos(angle), y = point.y + extension * Math.sin(angle);
    corridor.band.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + (angle * 180 / Math.PI) + ')');
  }

  function roadFade(progress) {
    var p = clamp(progress, 0, 1);
    return p * p * (3 - 2 * p);
  }

  function revealRoad(road, effect, duration, onComplete, resume) {
    duration = duration || .88;
    effect.length = effect.length || road.hit.getTotalLength();
    G.killTweensOf(effect.reveal);
    var progress = resume ? 1 - Number(effect.path.getAttribute('stroke-dashoffset')) : 0;
    if (!resume || REDUCED) {
      effect.path.setAttribute('stroke-dashoffset', REDUCED ? 0 : 1);
      effect.wash.setAttribute('opacity', REDUCED ? 1 : 0);
      paintRoadSwipe(road.hit, effect, 0, 0);
      G.set(effect.reveal, { opacity: REDUCED ? 1 : 0 });
    }
    if (REDUCED) return null;
    var brush = { progress: progress }, lead = 40 / (effect.scale || 1);
    var remaining = Math.max(.20, duration * (1 - progress));
    return G.timeline({ defaults: { duration: remaining, ease: 'sine.inOut' }, onComplete: onComplete })
      .to(brush, { progress: 1, onUpdate: function () {
        var p = brush.progress;
        effect.path.setAttribute('stroke-dashoffset', 1 - p);
        // A faint full-length pass builds under the moving edge so the road reads early.
        effect.wash.setAttribute('opacity', p * .68);
        var fade = roadFade(Math.min(p / .16, (1 - p) / .24));
        paintRoadSwipe(road.hit, effect, p * effect.length - lead, .9 * fade);
      } }, 0)
      .to(effect.reveal, { opacity: 1, duration: Math.min(.40, remaining * .68), ease: 'sine.out' }, 0);
  }

  function roadLanePoint(guide, length, distance, offset) {
    var point = guide.getPointAtLength(distance);
    var before = guide.getPointAtLength(Math.max(0, distance - 7));
    var after = guide.getPointAtLength(Math.min(length, distance + 7));
    var angle = Math.atan2(after.y - before.y, after.x - before.x);
    var laneOffset = offset * (.55 + .45 * clamp(distance / length, 0, 1));
    return [point.x - Math.sin(angle) * laneOffset, point.y + Math.cos(angle) * laneOffset];
  }

  function prepareRoadLaneGuides(road) {
    var corridor = road.corridor;
    if (corridor.length) return;
    var length = corridor.length = road.hit.getTotalLength();
    var segments = Math.max(1, Math.ceil(length / 9));
    corridor.laneGuides.forEach(function (lane) {
      var points = [];
      for (var i = 0; i <= segments; i++) points.push(roadLanePoint(road.hit, length, length * i / segments, lane.offset));
      var d = 'M' + points.map(function (point) { return point.join(' '); }).join(' L');
      lane.line.setAttribute('d', d);
    });
  }

  function paintTrafficBeam(road, beam, head) {
    var length = road.corridor.length;
    var alpha = roadFade(Math.min(head, length + beam.tail - head) / 100);
    beam.el.setAttribute('opacity', alpha * .74);
    if (!alpha) return;
    var tail = clamp(head - beam.tail, 0, length), tip = clamp(head, 0, length);
    var points = [];
    for (var step = 0; step <= 6; step++) {
      var progress = tail + (tip - tail) * step / 6;
      var distance = beam.direction < 0 ? length - progress : progress;
      points.push(roadLanePoint(road.hit, length, distance, beam.offset));
    }
    var first = points[0], last = points[6];
    beam.gradient.setAttribute('x1', first[0]);
    beam.gradient.setAttribute('y1', first[1]);
    beam.gradient.setAttribute('x2', last[0]);
    beam.gradient.setAttribute('y2', last[1]);
    beam.el.setAttribute('d', 'M' + points.map(function (p) { return p.join(' '); }).join(' L'));
  }

  P.startRoadWave = function (road) {
    var corridor = road.corridor, reach = Number(corridor.band.getAttribute('width')) / 2;
    var length = corridor.length, playhead = { distance: -reach };
    var finish = length + Math.max(reach, ...corridor.beams.map(function (beam) { return beam.delay + beam.tail; }));
    return G.to(playhead, {
      distance: finish, duration: 5.8 * (finish + reach) / length, delay: .45, repeat: -1, repeatDelay: 2.3, ease: 'none',
      onUpdate: function () {
        var distance = playhead.distance;
        var fade = roadFade(Math.min(distance + reach, length + reach - distance) / (reach * 1.4));
        paintRoadSwipe(road.hit, corridor, distance, .62 * fade);
        corridor.beams.forEach(function (beam) { paintTrafficBeam(road, beam, distance - beam.delay); });
      }
    });
  };

  P.setRoadIdle = function (on, duration) {
    on = on && !this.selection;
    var r = this.roads && this.roads['mai-chi-tho'];
    if (!r || !r.corridor || !!r.idle === on) return;
    r.idle = on;
    var corridor = r.corridor;
    if (r.waveTween) { r.waveTween.kill(); r.waveTween = null; }
    if (r.revealTween) { r.revealTween.kill(); r.revealTween = null; }
    G.killTweensOf(corridor.reveal);
    if (!on) {
      G.killTweensOf(corridor.paint);
      if (duration && !REDUCED) G.to(corridor.reveal, { opacity: 0, duration: duration, ease: 'sine.out' });
      else G.set(corridor.reveal, { opacity: 0 });
      return;
    }
    G.set(corridor.paint, { opacity: this.alHover || (this.rdHover && this.rdHover !== 'mai-chi-tho') ? 0 : 1, overwrite: true });
    corridor.beams.forEach(function (beam) { beam.el.setAttribute('opacity', 0); });
    prepareRoadLaneGuides(r);
    var self = this;
    r.revealTween = revealRoad(r, corridor, duration, function () {
      r.revealTween = null;
      r.waveTween = self.startRoadWave(r);
    });
  };

  /* ---------- hover: roads ---------- */
  P.bindRoadHover = function (target, road, map) {
    var self = this;
    function tag(e) {
      if (self.active !== map) return;
      if (self.rdHover !== road.id) self.hoverRoad(road.id, true);
      if (self.rdHover === road.id) self.showRoadTag(map, self.roads[road.id], road.name, e);
    }
    function hoverTag(e) {
      if (e.pointerType === 'touch' || e.buttons || self.active !== map) return;
      clearTimeout(self.roadLeaveTimer);
      tag(e);
    }
    target.addEventListener('pointerenter', hoverTag);
    target.addEventListener('pointermove', hoverTag);
    target.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'touch' || self.active !== map || self.rdHover !== road.id) return;
      clearTimeout(self.roadLeaveTimer);
      // Cross short gaps between visible pieces of the same road without replaying its reveal.
      self.roadLeaveTimer = setTimeout(function () { self.hoverRoad(road.id, false); }, 95);
    });
    target.addEventListener('click', function (e) {
      if (self.suppress || self.active !== map) return;
      if (self.rdHover === road.id && e.pointerType === 'touch') return self.hoverRoad(road.id, false);
      tag(e);
    });
  };

  P.hoverRoad = function (id, on) {
    if (on && (!isUrbanMap(this.active) || this.busy || this.stage.inert || this.selection ||
      this.frame.classList.contains('is-' + this.active + '-unavailable'))) return;
    var r = this.roads && this.roads[id];
    if (!r || (this.rdHover === id) === on) return;
    clearTimeout(this.roadLeaveTimer);
    if (on && this.rdHover) this.hoverRoad(this.rdHover, false);
    if (on && this.alHover) this.hoverALine(this.alHover, false);
    if (on && this.hovered) this.hoverProject(this.hovered, false);
    this.rdHover = on ? id : null;
    r.g.classList.toggle('is-hover', on);
    this.frame.classList.toggle('is-road-hover', on);
    if (!this.selection) this.setFocusSpot(on ? r : null, on ? .54 : .42);
    var idle = this.roads['mai-chi-tho']?.corridor;
    var showIdle = !this.selection && (!this.rdHover || this.rdHover === 'mai-chi-tho');
    if (idle) G.to(idle.paint, { opacity: showIdle ? 1 : 0, duration: REDUCED ? 0 : .28,
      ease: 'sine.inOut', overwrite: true });
    if (r.corridor) {
      G.to(r.corridor.trail, { opacity: on ? .46 : .34, duration: .32, ease: 'sine.inOut', overwrite: true });
      G.to(r.corridor.core, { opacity: on ? .34 : .24, duration: .32, ease: 'sine.inOut', overwrite: true });
    }
    if (r.hoverFx) {
      if (r.revealTween) { r.revealTween.kill(); r.revealTween = null; }
      if (on) {
        r.revealTween = revealRoad(r, r.hoverFx, null, function () { r.revealTween = null; }, true);
      } else {
        G.to(r.hoverFx.reveal, { opacity: 0, duration: REDUCED ? 0 : .28, ease: 'sine.inOut', overwrite: true,
          onComplete: function () {
            r.hoverFx.path.setAttribute('stroke-dashoffset', 1);
            r.hoverFx.wash.setAttribute('opacity', 0);
            paintRoadSwipe(r.hit, r.hoverFx, 0, 0);
          } });
      }
    }
    if (r.hl) {
      if (on) r.hl.show(1.1);
      else r.hl.hide(0.4);
    }
    if (!on) this.hideRoadTag(this.active);
    D.roads.forEach(function (rd) { if (rd.path === id && rd._el) rd._el.classList.toggle('is-hover', on); });
  };

  /* ---------- chrome ---------- */
  P.buildOptionPicker = function (header) {
    var self = this;
    header.classList.add('mm-option-header');
    this.optionPicker = el('div', 'mm-option-picker',
      '<button type="button" data-option-choice="1">Option 1</button>' +
      '<button type="button" data-option-choice="2">Option 2</button>');
    this.optionPicker.setAttribute('role', 'group');
    this.optionPicker.setAttribute('aria-label', 'Phương án bản đồ');
    this.optionPicker.addEventListener('click', function (e) {
      var button = e.target.closest('[data-option-choice]');
      if (!button || self.option === button.dataset.optionChoice) return;
      self.option = button.dataset.optionChoice;
      self.root.dataset.option = self.option;
      var params = new URLSearchParams(location.hash.slice(1));
      if (self.option === '2') params.set('option', '2'); else params.delete('option');
      history.replaceState(history.state, '', location.pathname + location.search + (params.size ? '#' + params : ''));
      self.updateChrome();
    });
    header.appendChild(this.optionPicker);
  };

  P.setLegendExpanded = function (expanded) {
    this.legend.classList.toggle('is-expanded', expanded);
    this.legend.querySelector('.mm-legend__panel').hidden = !expanded;
    var toggle = this.legend.querySelector('button');
    toggle.setAttribute('aria-expanded', expanded);
    toggle.setAttribute('aria-label', expanded ? 'Thu gọn chú thích bản đồ' : 'Mở chú thích bản đồ');
  };

  P.updateChrome = function () {
    var v = this.view, inOverview = v === 'overview' || v === 'tod';
    var option2 = this.option === '2';
    if (this.optionPicker) {
      var option = this.option;
      this.optionPicker.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.optionChoice === option); });
      this.ptabs.querySelector('[data-go="amenity"]').hidden = option2;
      this.viewControls.hidden = !option2 || inOverview;
      this.viewControls.querySelector('[data-act="project-view"]').setAttribute('aria-pressed', v === 'urban');
      this.viewControls.querySelector('[data-act="amenity-view"]').setAttribute('aria-pressed', v === 'amenity');
    }
    if (this.modeEl) {
      var mv = inOverview ? 'overview' : 'urban';
      this.modeEl.setAttribute('data-active', mv);
      this.modeEl.querySelectorAll('button').forEach(function (b) { var on = b.getAttribute('data-go') === mv; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
    }
    if (this.tabsEl) {
      var bs = this.tabsEl.querySelectorAll('button');
      /* Figma: on the TOD plan the in-map tab bar shows with "Khu đô thị" highlighted */
      var tv = v === 'amenity' ? 'amenity' : 'urban';
      bs.forEach(function (b) { var on = b.getAttribute('data-go') === tv; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
      var ind = this.tabsEl.querySelector('.mm-tabs__indicator'), w = bs[0].offsetWidth || 160;
      ind.style.width = w + 'px';
      ind.style.transform = 'translateX(' + (v === 'amenity' ? w : 0) + 'px)';
      var show = v !== 'overview' && !this._hideTabs;
      G.to(this.tabsEl, { autoAlpha: show ? 1 : 0, y: show ? 0 : 14, duration: 0.45, overwrite: true });
    }
    if (this.ptabs) {
      var cur = null;
      var pv = option2 ? (inOverview ? 'overview' : 'urban') : (v === 'tod' ? 'overview' : v);
      this.ptabs.querySelectorAll('[data-go]').forEach(function (b) {
        var on = b.dataset.go === pv;
        b.setAttribute('aria-pressed', String(on));
        if (on) cur = b;
      });
      if (cur) {
        var trigger = this.ptabs.querySelector('.mm-ptabs__trigger');
        var label = trigger.querySelector('.mm-ptabs__label');
        if (label.textContent !== cur.textContent) {
          label.textContent = cur.textContent;
          if (!REDUCED && !trigger.hidden) {
            label.animate([{ opacity: .45, translate: '0 4px' }, { opacity: 1, translate: '0 0' }],
              { duration: 210, easing: 'cubic-bezier(.22,.72,.28,1)' });
          }
        }
        trigger.setAttribute('aria-label', 'Chế độ bản đồ: ' + cur.textContent);
      }
    }
    this.legend.hidden = v !== 'overview' || this.active !== 'overview';
  };

  /* ---------- reveals ---------- */
  P.reveal = function (map, delay) {
    var d = delay || 0, L = this.layers[map].markersEl;
    if (map === 'amenity') {
      return G.fromTo(L.querySelectorAll('.mm-pin'), { autoAlpha: 0, scale: 0.3 }, { autoAlpha: 1, scale: 1, duration: 0.5,
        stagger: { each: 0.03, from: 'center' }, ease: 'back.out(2.2)', delay: d, clearProps: 'opacity,visibility,transform' });
    } else if (map === 'overview' && !this.frame.classList.contains('is-overview-unavailable')) {
      var ovr = this.ovRoads || {};
      Object.keys(ovr).forEach(function (k, i) {
        if (k === 'vvk-mct') return;
        var r = ovr[k];
        r.hl.show(1.6, d + 0.3 + i * 0.18);
        r.hl.hide(0.9, d + 2.0 + i * 0.18);
      });
    }
  };

  P.intro = async function (want) {
    var map = want ? CONFIG.mapOf[want] : 'overview';
    this.busy = true;
    this.stage.inert = true;
    this.frame.classList.add('is-loading-map');
    G.set(this.veil, { autoAlpha: 1 });
    G.set(this.loader, { autoAlpha: 1, scale: 1 });
    try {
      if (want) {
        this.view = want;
        this.setCam(map, this.defaultCam(map), true);
        this.showLayer(map);
        this.updateChrome();
      }
      var ready = await this.mapReady(map);
      await done(G.to([this.veil, this.loader], { autoAlpha: 0, duration: 0.45, ease: 'sine.inOut' }));
      this.frame.classList.remove('is-loading-map', 'is-flags-loading');
      if (isUrbanMap(map)) this.setRoadIdle(ready !== false);
      if (ready !== false) await done(this.reveal(map, 0));
    } finally {
      this.frame.classList.remove('is-loading-map', 'is-flags-loading');
      this.busy = false;
      this.stage.inert = this.frame.classList.contains('is-' + this.active + '-unavailable');
      this.updateChrome();
    }
    var background = isUrbanMap(map) && this.urbanBackground ? this.urbanBackground : this.layers[map];
    var self = this;
    Promise.resolve(background.imageFullReady).then(function () {
      if (self.active !== map) return;
      self.loadRest();
      if (map === 'overview' && !REDUCED) self.prepareUrbanMask();
    });
    if (this.showRotateHint) this.showRotateHint();
  };

  /* TOD plan layers come in one after another: routes wipe out from the centre, then icons, then arrows */
  P.revealPlan = function (d) {
    var L = this.planLayers; if (!L) return;
    var routes = L[2], icons = L[1], arrows = L[0], st = { r: 0 };
    G.set([icons, arrows], { autoAlpha: 0 });
    G.fromTo(st, { r: 0 }, { r: 140, duration: 2.0, ease: 'power2.inOut', delay: d,
      onUpdate: function () { var m = 'radial-gradient(circle at 52% 45%, #000 ' + (st.r - 12) + '%, transparent ' + st.r + '%)'; routes.style.webkitMaskImage = m; routes.style.maskImage = m; },
      onComplete: function () { routes.style.webkitMaskImage = routes.style.maskImage = 'none'; } });
    G.fromTo(icons, { autoAlpha: 0, scale: 1.015 }, { autoAlpha: 1, scale: 1, duration: 0.8, delay: d + 1.0, ease: 'power2.out' });
    G.fromTo(arrows, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8, delay: d + 1.5, ease: 'power1.out' });
  };

  P.showLayer = function (map, fade) {
    var self = this;
    Object.keys(this.layers).forEach(function (k) {
      var L = self.layers[k].el, on = k === map;
      L.classList.toggle('is-active', on);
      if (fade) G.to(L, { autoAlpha: on ? 1 : 0, duration: fade, ease: 'power1.inOut', overwrite: true });
      else G.set(L, { autoAlpha: on ? 1 : 0 });
    });
    var wasUrban = isUrbanMap(this.active), nextUrban = isUrbanMap(map);
    this.active = map;
    if (this.overviewRoadIdleTween) this.overviewRoadIdleTween.paused(map !== 'overview');
    this.frame.dataset.map = map;
    if (this.urbanBackground) {
      if (nextUrban) this.urbanBackground.style.transform = this.layers[map].canvas.style.transform;
      if (wasUrban !== nextUrban) {
        var backgroundState = { autoAlpha: nextUrban ? 1 : 0, overwrite: true };
        if (fade) G.to(this.urbanBackground, Object.assign({ duration: fade, ease: 'power1.inOut' }, backgroundState));
        else G.set(this.urbanBackground, backgroundState);
      }
    }
    if (this.roadLabel) this.roadLabel.classList.remove('is-visible');
    if (this.menuMap !== map) {
      this.menuMap = map;
      this.setMapMenuOpen(false);
    }
    this.mapError.querySelector('p').textContent = map === 'overview'
      ? 'Ảnh bản đồ Tổng quan chưa tải được.' : 'Ảnh nền bản đồ 2.5D chưa tải được.';
    this.setRoadIdle(nextUrban && !this.frame.classList.contains('is-swapping') &&
      !this.frame.classList.contains('is-' + map + '-unavailable'));
  };

  /* ---------- navigation ---------- */
  P.go = function (target) {
    if (target === 'tod') target = 'urban';                         /* the 2D TOD plan is no longer shown */
    if (this.busy || target === this.view) return;
    return this.quickSwitch(target);
  };

  P.prepareUrbanMask = function () {
    if (!this.urbanMaskReady) {
      var preview = new Image();
      preview.fetchPriority = 'low';
      this.urbanMaskReady = new Promise(function (resolve) {
        preview.onload = function () {
        if (preview.decode) preview.decode().then(function () { resolve(preview); }, function () { resolve(preview.naturalWidth ? preview : null); });
        else resolve(preview);
        };
      preview.onerror = function () { resolve(null); };
        preview.src = URBAN_MASK_IMAGE;
      });
    }
    return this.urbanMaskReady;
  };

  function sketchBrush(x, y, rx, ry) {
    return 'radial-gradient(ellipse ' + rx + 'px ' + ry + 'px at ' + x + 'px ' + y + 'px,' +
      '#000 46%, rgba(0,0,0,.87) 57%, rgba(0,0,0,.55) 70%, rgba(0,0,0,.20) 82%, rgba(0,0,0,.04) 93%, transparent 100%)';
  }

  P.sketchToUrban = async function (camera) {
    var map = 'master3d', layer = this.layers[map];
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var ready = this.mapReady(map), paper, outline, maskTimer, flags, outgoing, incoming;
    var frame = this.frame, veil = this.veil, self = this;
    this.setCam(map, camera, true);

    try {
      if (reduced) {
        if (await ready === false) { this.showLayer(map); return; }
        frame.classList.add('is-swapping');
        this.showLayer(map, 0.2);
        await done(G.to({}, { duration: 0.2 }));
        return;
      }

      var loaded = this.prepareUrbanMask();
      var maskReady = Promise.race([loaded, new Promise(function (resolve) {
        maskTimer = setTimeout(function () { resolve(null); }, 2200);
      })]);
      // Leave Tổng quan visible while the next image decodes.
      var images = await Promise.all([ready, maskReady]);
      if (images[0] === false) { this.showLayer(map); return; }
      outline = images[1];
      frame.classList.add('is-swapping', 'is-sketch-washing');
      paper = el('div', 'mm-urban-sketch-paper');
      if (outline) {
        outline.className = 'mm-urban-sketch';
        outline.alt = '';
        G.set(outline, { opacity: 0 });
        paper.appendChild(outline);
      }
      layer.canvas.appendChild(paper);
      outgoing = [this.controls, this.ptabs, this.legend];
      await done(G.timeline()
        .to(veil, { autoAlpha: 1, duration: .40, ease: 'sine.inOut' }, 0)
        .to(outgoing, { autoAlpha: 0, '--sketch-ui-shift': '10px',
          duration: .32, ease: 'sine.inOut' }, .05));
      this.showLayer(map);
      this.updateChrome();
      G.set(veil, { autoAlpha: 0 });
      frame.classList.remove('is-sketch-washing');

      incoming = [this.controls, this.ptabs];
      flags = layer.markersEl.querySelectorAll('.mm-proj');
      G.set(incoming, { autoAlpha: 0, '--sketch-ui-shift': '7px' });
      G.set(flags, { opacity: 0, y: 7 });
      var scene = G.timeline();
      var whiteHold = .10;
      var outlineDuration = 1.64;
      var outlineHold = .50;
      var colorAt = whiteHold + (outline ? outlineDuration + outlineHold : 0);
      var colorDuration = outline ? .72 : .55;
      var colorEnd = colorAt + colorDuration;
      var flagsAt = colorEnd + .04;
      var flagStagger = flags.length > 1 ? .21 : 0;
      if (outline) {
        var brush = { progress: 0 };
        function paintOutline() {
          var cam = layer.cam, progress = brush.progress;
          var width = self.fw / 2 / cam.s, height = self.fh / 2 / cam.s;
          var x = width - cam.tx / cam.s, y = height - cam.ty / cam.s;
          var radius = Math.hypot(width, height);
          var body = radius * (.18 + 1.45 * progress + 1.09 * progress ** 3);
          var reach = radius * (.14 + .99 * progress);
          var dx = width * .72 * progress, dy = height * .90 * progress;
          // Merge two soft fronts with the center so the reveal follows the map's diagonal corridor.
          var mask = [
            sketchBrush(x, y, body, body * .96),
            sketchBrush(x - dx * .72, y - dy, reach * .89, reach),
            sketchBrush(x + dx, y + dy * .82, reach, reach * .90)
          ].join(',');
          outline.style.maskImage = outline.style.webkitMaskImage = mask;
        }
        paintOutline();
        scene.to(brush, { progress: 1, duration: outlineDuration, ease: function (p) {
          // Let the wet edge gather slowly before the overlapping fronts spread across the frame.
          return p * p * p * (4 - 3 * p);
        }, onUpdate: paintOutline }, whiteHold)
          .to(outline, { opacity: .30, duration: .98, ease: 'sine.inOut' }, whiteHold + .08)
          .call(function () {
            outline.style.maskImage = outline.style.webkitMaskImage = '';
          }, null, whiteHold + outlineDuration);
      }
      // Paper and ink fade as one layer, exposing the registered color map at their inverse opacity.
      scene.to(paper, { opacity: 0, duration: colorDuration, ease: function (p) {
        return p * p * p * (10 - 15 * p + 6 * p * p);
      } }, colorAt)
        .to(incoming, { autoAlpha: 1, '--sketch-ui-shift': '0px', duration: .30, ease: 'sine.out' }, colorEnd - .17)
        .call(function () {
          frame.classList.add('is-sketch-revealing');
          frame.classList.remove('is-flags-loading');
        }, null, flagsAt)
        .to(flags, { opacity: 1, y: 0, duration: .28,
          stagger: { amount: flagStagger, from: 'center' }, ease: 'power2.out' }, flagsAt)
        .call(function () { self.setRoadIdle(true, .8); }, null, flagsAt + .28 + flagStagger);
      await done(scene);
    } finally {
      clearTimeout(maskTimer);
      if (paper) paper.remove();
      G.set(this.veil, { autoAlpha: 0 });
      var chrome = new Set((outgoing || []).concat(incoming || []));
      chrome.forEach(function (node) {
        node.style.removeProperty('--sketch-ui-shift');
        G.set(node, { clearProps: 'opacity,visibility' });
      });
      if (flags) G.set(flags, { clearProps: 'opacity,transform' });
      frame.classList.remove('is-swapping', 'is-flags-loading', 'is-sketch-revealing', 'is-sketch-washing');
      this.setRoadIdle(this.active === map && !frame.classList.contains('is-master3d-unavailable'));
    }
  };

  P.quickSwitch = async function (target) {
    this.stage.inert = true;
    this.frame.classList.add('is-flags-loading');
    try {
      var map = CONFIG.mapOf[target], prev = this.active;
      this.loadMap(map, true);
      if (this.ovHover) this.hoverOvRoad(this.ovHover, false);
      if (this.rdHover) this.hoverRoad(this.rdHover, false);
      if (this.alHover) this.hoverALine(this.alHover, false);
      if (this.hovered) this.hoverProject(this.hovered, false);
      this.setFocusSpot(null, .30);
      this.busy = true;
      this.deselect(true);
      this.view = target;
      var sketch = prev === 'overview' && map === 'master3d';
      if (!sketch) this.updateChrome();
      var sharedView = isUrbanMap(prev) && isUrbanMap(map);
      if (sharedView) this.layers[prev].tween?.kill();
      var def = sharedView ? this.clampCam(map, this.layers[prev].cam) : this.defaultCam(map);
      if (sketch) {
        await this.sketchToUrban(def);
        return;
      }
      var ready = await this.mapReady(map);
      this.setCam(map, def, true);
      var fade = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.48;
      this.showLayer(map, fade);
      if (fade) await done(G.to({}, { duration: fade }));
      if (prev !== map && !sharedView) {
        this.layers[prev].cam = this.defaultCam(prev);
        this.apply(prev);
      }
      this.frame.classList.remove('is-flags-loading');
      if (ready !== false) await done(this.reveal(map, 0));
      if (map === 'overview' && !REDUCED) {
        var self = this;
        Promise.resolve(this.layers.overview.imageFullReady).then(function () {
          if (self.active === 'overview') self.prepareUrbanMask();
        });
      }
    } finally {
      this.frame.classList.remove('is-flags-loading');
      this.busy = false;
      this.stage.inert = this.frame.classList.contains('is-' + this.active + '-unavailable');
      this.updateChrome();
    }
  };

  /* map images ready? (all <img> of the map's canvas decoded) */
  /* page speed (02/11): map images are only requested when needed. The map that opens first is fetched at high
     priority on its own; the other maps follow one after another in the background once it is on screen, so on a
     slow connection the first map no longer shares the bandwidth with ~2 MB of maps nobody is looking at yet. */
  P.lazy = function (node, map, url) {
    (this.pending[map] = this.pending[map] || []).push({ el: node, url: url });
  };
  P.loadMap = function (map, high) {
    var list = this.pending[map];
    if (!list) return;
    delete this.pending[map];
    list.forEach(function (it) {
      if (it.el.tagName.toLowerCase() === 'img') {
        if (high && !it.el.hasAttribute('fetchpriority')) it.el.setAttribute('fetchpriority', 'high');
        it.el.src = it.url;
      } else {
        it.el.setAttribute('href', it.url);
        it.el.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', it.url);
      }
    });
  };
  P.loadRest = function () {   /* the remaining maps, one at a time, after the first one is up */
    var self = this, order = ['master3d', 'amenity', 'overview'].filter(function (k) { return self.pending[k]; });
    (function next() {
      var k = order.shift(); if (!k) return;
      if (!self.pending[k]) return next();
      self.loadMap(k);
      self.mapReady(k).then(function () { setTimeout(next, 150); });
    })();
  };
  P.waitForMapBackground = function (map, image, primary, fallback) {
    var self = this, shared = image === this.urbanBackgroundImage;
    var layer = shared ? this.urbanBackground : this.layers[map];
    if (!layer.imageReady) {
      var preview = image.parentNode.querySelector('.mm-bg-preview');
      function load(img, url, timeoutMs) {
        return new Promise(function (resolve) {
          var timeout = setTimeout(function () { finish(false); }, timeoutMs);
          function finish(ok) {
            clearTimeout(timeout);
            img.removeEventListener('load', loaded);
            img.removeEventListener('error', failed);
            resolve(ok);
          }
          function loaded() { finish(img.naturalWidth > 0); }
          function failed() { finish(false); }
          if (!img.decode) img.addEventListener('load', loaded);
          img.addEventListener('error', failed);
          if (img.getAttribute('src') !== url || (img.complete && !img.naturalWidth)) img.src = url;
          if (img.decode) img.decode().then(loaded, failed);
          else if (img.complete) loaded();
        });
      }
      var previewReady = load(preview, shared ? URBAN_PREVIEW : OVERVIEW_PREVIEW, 6500).then(function (ok) {
        if (ok) preview.classList.add('is-ready');
        return ok;
      });
      layer.imageFullReady = load(image, primary, 12000).then(function (ok) {
        return ok || load(image, fallback, 6500);
      }).then(function (ok) {
        if (ok) image.classList.add('is-ready');
        return ok;
      });
      layer.imageReady = new Promise(function (resolve) {
        var settled = false, failures = 0;
        function settle(ok) {
          if (settled || (!ok && ++failures < 2)) return;
          settled = true;
          (shared ? ['master3d', 'amenity'] : [map]).forEach(function (key) {
            self.frame.classList.toggle('is-' + key + '-unavailable', !ok);
          });
          if (!ok) layer.imageReady = null;
          resolve(ok);
        }
        previewReady.then(settle);
        layer.imageFullReady.then(settle);
      });
    }
    return layer.imageReady;
  };
  P.mapReady = function (map) {
    this.loadMap(map, true);
    var canvas = this.layers[map].canvas;
    var overview = map === 'overview' && canvas.querySelector('.mm-ov-img--hd .mm-bg-full');
    if (overview) return this.waitForMapBackground(map, overview, OVERVIEW_IMAGE, OVERVIEW_IMAGE_FALLBACK);
    if (isUrbanMap(map) && this.urbanBackgroundImage) {
      this.loadMap('master3d', true);
      return this.waitForMapBackground(map, this.urbanBackgroundImage, IMG + CONFIG.master3dBaked, URBAN_IMAGE_FALLBACK);
    }
    return Promise.all([].map.call(canvas.querySelectorAll('img'), function (im) {
      if (im.complete && (!im.naturalWidth || !im.decode)) return null;
      return new Promise(function (resolve) {
        // Let the map open even if the image request never settles.
        var timeout = setTimeout(finish, 10000);
        function finish() {
          clearTimeout(timeout);
          im.removeEventListener('load', finish);
          im.removeEventListener('error', finish);
          resolve();
        }
        if (im.decode) im.decode().then(finish, finish);
        else {
          im.addEventListener('load', finish);
          im.addEventListener('error', finish);
        }
      });
    }));
  };
  /* "Về góc nhìn ban đầu": glide back to the opening view */
  P.reload = async function () {
    if (this.busy) return;
    var map = this.active;
    this.busy = true;
    this.deselect(true);
    await done(this.animateCam(map, this.defaultCam(map), 0.9, 'power3.inOut'));
    this.busy = false;
  };

  /* ---------- selection & panel ---------- */
  P.select = function (kind, item) {
    if (this.busy) return;
    if (!item.data && !(kind === 'project' && item.thumb)) return;   /* v9.9: a project without content opens a short panel */
    if (this.selection && this.selection.item === item) return;
    this.clearSelectionMarks();
    this.selection = { kind: kind, item: item };
    if (this.rdHover) this.hoverRoad(this.rdHover, false);
    if (this.alHover) this.hoverALine(this.alHover, false);
    this.setRoadIdle(false, .24);
    var z = kind === 'project' && item._zone;
    this.setFocusSpot(z || null, .68);
    if (kind === 'project') {
      D.projects.forEach(function (p) { p._el.classList.toggle('is-selected', p === item); p._el.classList.toggle('is-dim', p !== item); });
      if (z) {
        G.to(z.light, { attr: { opacity: .085 }, duration: .78, ease: 'sine.inOut', overwrite: true });
      }
      this.hideCard();
    } else {
      item._el.classList.add('is-active');
    }
    this.renderPanel(kind, item);
    this.openPanel();
    this.focusSelection(true);
    this.updateChrome();
  };

  P.clearSelectionMarks = function () {
    var light = this.selection?.item._zone?.light;
    if (light) G.to(light, { attr: { opacity: 0 }, duration: .38, ease: 'sine.inOut', overwrite: true });
    D.projects.forEach(function (p) {
      if (p._el) p._el.classList.remove('is-selected', 'is-dim');
    });
    D.amenities.forEach(function (a) { if (a._el) a._el.classList.remove('is-active'); });
  };

  P.focusSelection = function (animate) {
    var it = this.selection.item, map = this.active;
    this.padRight = this.panelIsOverlay() ? 0 : this.panel.offsetWidth;
    // The mobile panel covers the entire map. Keep the user's position for when it closes.
    if (this.layout === 'section-mobile' && !this.padRight) return;
    var layer = this.layers[map], s = layer.cam.s;
    if (map === 'master3d' && this.padRight) s = Math.max(s, layer.sDefault * (1591.52 / 1456));
    var visibleWidth = this.fw - this.padRight;
    var focusX = visibleWidth * (map === 'master3d' && this.padRight ? .68 : .5);
    var cam = this.clampCam(map, { s: s, tx: focusX - it.x * s, ty: this.fh / 2 - it.y * s });
    if (animate && !REDUCED) this.animateCam(map, cam, .95, 'sine.inOut'); else this.setCam(map, cam, true);
  };

  P.openPanel = function () {
    var p = this.panel;
    if (!p.classList.contains('is-open')) this.panelTrigger = document.activeElement;
    p.classList.add('is-open');
    p.setAttribute('aria-hidden', 'false');
    p.inert = false;
    this.root.classList.add('panel-open');
    p.querySelector('.mm-panel__body').scrollTop = 0;
    p.querySelector('.mm-panel__close').focus({ preventScroll: true });
    if (!REDUCED) {
      G.fromTo(p.querySelectorAll('.mm-panel__title, .mm-col > *, .mm-panel__empty, .mm-panel__foot > *'),
        { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: .56, stagger: .035,
          ease: 'sine.out', delay: .16, clearProps: 'opacity,visibility,transform' });
    }
  };

  P.deselect = function (silent) {
    if (!this.selection) return;
    this.clearSelectionMarks();
    this.selection = null;
    this.setFocusSpot(this.hovered?._zone || null, .42);
    if (this.panel.contains(document.activeElement) && this.panelTrigger && this.panelTrigger !== document.body) this.panelTrigger.focus({ preventScroll: true });
    this.panel.classList.remove('is-open');
    this.panel.setAttribute('aria-hidden', 'true');
    this.panel.inert = true;
    this.root.classList.remove('panel-open');
    this.padRight = 0;
    var map = this.active;
    if (isUrbanMap(map) && !this.stage.inert) this.setRoadIdle(true, .8);
    if (!silent) this.animateCam(map, this.clampCam(map, this.layers[map].cam), 0.6, 'power2.out');
    else this.setCam(map, this.layers[map].cam);
    this.updateChrome();
  };

  P.updatePanelHeader = function (kind, item) {
    var isProject = kind === 'project', status = item.status || '';
    var compact = this.layout === 'section-mobile';
    var kindEl = this.panel.querySelector('.mm-panel__kind');
    kindEl.textContent = compact && item.id === 'sarene-residence'
      ? 'Đang nhận booking'
      : PANEL_STATUS[status] || (isProject ? 'Dự án' : 'Tiện ích');
    kindEl.setAttribute('data-status', status);
    this.panel.querySelector('.mm-panel__close img').src = compact
      ? (isProject ? 'assets/map/popover-close-mobile.svg' : 'assets/map/popover-close-amenity.svg')
      : (item.data && item.data.closeIcon) || 'assets/map/popover-close.svg';
  };

  P.renderPanel = function (kind, item) {
    var d = item.data, P2 = this.panel;
    P2.setAttribute('aria-label', d ? d.title : item.name);
    var isProject = kind === 'project', status = item.status || '';
    this.updatePanelHeader(kind, item);
    var body = P2.querySelector('.mm-panel__body'), foot = P2.querySelector('.mm-panel__foot');
    var title = d ? d.title : item.name;
    P2.dataset.kind = kind;
    var html = '<h3 class="mm-panel__title">' + esc(title) + '</h3>';
    var ctaLabel = '', ctaHref = '';
    if (d) {
      var gallery = d.gallery || [];
      var stats = (d.stats || []).map(function (s) {
        return '<div class="mm-stat"><span class="v">' + esc(s[1]) + '</span><span class="k">' + esc(s[0]) + '</span></div>';
      }).join('');
      /* gallery items: a path, or { src, thumb } (small copy in the strip, full size in the viewer) */
      var thumbs = gallery.map(function (g, i) { var full = g.src || g, th = g.thumb || full;
        var preview = g.preview ? ' data-preview="' + esc(g.preview) + '"' : '';
        return '<button type="button" class="mm-skel" data-src="' + full + '"' + preview + ' aria-label="Xem ảnh ' + (i + 1) + '"><img src="' + th + '" alt="" loading="lazy"></button>'; }).join('');
      html = '<div class="mm-col mm-col--a">' + html +
        '<div class="mm-panel__media mm-skel"><img src="' + d.image + '" alt="' + esc(title) + '"></div>' +
        '<div class="mm-panel__copy">' + (d.subtitle ? '<p class="mm-panel__subtitle">' + esc(d.subtitle) + '</p>' : '') +
        '<p class="mm-panel__desc">' + esc(d.desc) + '</p></div></div>';
      var sections = '';
      if (stats) {
        sections += '<div class="mm-acc"><button type="button" class="mm-acc__head" aria-expanded="true">Thông tin chung' + popoverIcon('caret-up') + '</button>' +
          '<div class="mm-acc__body"><div class="mm-acc__inner">' + stats + '</div></div></div>';
      }
      if (thumbs) {
        var availableArrow = popoverIcon('caret-right');
        var disabledArrow = popoverIcon('caret-left');
        var nav = gallery.length > 3
          ? '<div class="mm-gal__nav"><button type="button" class="prev" aria-label="Ảnh trước" disabled>' + availableArrow + disabledArrow + '</button>' +
            '<button type="button" class="next" aria-label="Ảnh sau">' + availableArrow + disabledArrow + '</button></div>'
          : '';
        sections += '<div class="mm-gal"><div class="mm-gal__head"><span class="mm-gal__count">Hình ảnh (' + gallery.length + ')</span>' +
          nav + '</div><div class="mm-gal__track">' + thumbs + '</div></div>';
      }
      if (sections) html += '<div class="mm-col mm-col--b">' + sections + '</div>';
      ctaLabel = d.cta || '';
      ctaHref = d.href || '';
    } else if (isProject && item.thumb) {
      html = '<div class="mm-col mm-col--a">' + html +
        '<div class="mm-panel__media mm-skel"><img src="' + item.thumb + '" alt="' + esc(title) + '"></div></div>';
      ctaLabel = 'Khám phá dự án';
      ctaHref = item.href || '';
    } else {
      html += '<p class="mm-panel__empty">Thông tin chi tiết về ' + esc(item.name) + ' đang được cập nhật.</p>';
    }
    if (isProject && (d || item.thumb) && (status === 'closed' || status === 'developing')) {
      ctaLabel = 'Đăng ký nhận thông tin';
      ctaHref = item.registerHref || '';
    }
    foot.innerHTML = '';
    if (ctaLabel) {
      var hasDestination = ctaHref && ctaHref !== '#';
      var cta = el(hasDestination ? 'a' : 'button', 'mm-cta');
      cta.textContent = ctaLabel;
      if (hasDestination) cta.setAttribute('href', ctaHref);
      else {
        cta.type = 'button';
        cta.dataset.act = 'unavailable';
        cta.setAttribute('aria-haspopup', 'dialog');
      }
      foot.appendChild(cta);
    }
    foot.style.display = ctaLabel ? '' : 'none';
    body.innerHTML = html;
    /* skeleton (feedback 02/11): a shimmering placeholder in the image frames until each picture has loaded,
       instead of an empty grey box; the picture then fades in */
    body.querySelectorAll('.mm-skel img').forEach(function (im) {
      var box = im.parentNode;
      function done() { box.classList.add('is-loaded'); }
      if (im.complete && im.naturalWidth) done();
      else { im.addEventListener('load', done, { once: true }); im.addEventListener('error', done, { once: true }); }
    });
    var acc = body.querySelector('.mm-acc');
    if (acc) {
      var accBody = acc.querySelector('.mm-acc__body');
      acc.querySelector('.mm-acc__head').addEventListener('click', function () {
        var closed = acc.classList.toggle('is-closed');
        this.setAttribute('aria-expanded', String(!closed));
        accBody.inert = closed;
      });
    }
    /* gallery: thumbnails open a full-screen viewer (the panel image stays as it is); ‹ › scroll the strip */
    var track = body.querySelector('.mm-gal__track'), self = this;
    if (!track) return;
    var btns = track.querySelectorAll('button'), srcs = [].map.call(btns, function (b) { return b.getAttribute('data-src'); });
    btns.forEach(function (b, i) { b.addEventListener('click', function () { self.openViewer(srcs, i, title, b); }); });
    var prev = body.querySelector('.mm-gal__nav .prev'), next = body.querySelector('.mm-gal__nav .next');
    if (!prev || !next) return;
    prev.addEventListener('click', function () { track.scrollBy({ left: -track.clientWidth, behavior: REDUCED ? 'instant' : 'smooth' }); });
    next.addEventListener('click', function () { track.scrollBy({ left: track.clientWidth, behavior: REDUCED ? 'instant' : 'smooth' }); });
    track.addEventListener('scroll', function () {
      prev.disabled = track.scrollLeft <= 1;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
    });
  };

  /* ---------- notice for pages that are still being prepared ---------- */
  P.showUnavailablePage = function () {
    var dialog = this.unavailableDialog;
    if (!dialog) {
      dialog = this.unavailableDialog = el('dialog', 'mm-unavailable');
      dialog.setAttribute('aria-label', 'Trang đang được cập nhật');
      dialog.innerHTML = '<form method="dialog" class="mm-unavailable__content">' +
        '<header class="mm-unavailable__head"><span>Thông báo</span>' +
        '<button type="submit" class="mm-unavailable__close" aria-label="Đóng" autofocus><img src="assets/map/unavailable-close.svg" alt=""></button></header>' +
        '<div class="mm-unavailable__art" aria-hidden="true"><div class="mm-unavailable__emblem"><img src="assets/map/unavailable-sala-pattern.png" alt=""></div></div>' +
        '<div class="mm-unavailable__copy"><h2>Trang đang được cập nhật</h2>' +
        '<p>Nội dung đang được hoàn thiện.<br>Anh/chị có thể tiếp tục khám phá Sala.</p></div>' +
        '<button type="submit" class="mm-cta">Đã hiểu</button></form>';
      this.root.appendChild(dialog);
    }
    if (!dialog.open) dialog.showModal();
  };

  /* ---------- image viewer (lightbox) ---------- */
  P.openViewer = function (srcs, i, title, opener) {
    var self = this, v = this.viewer;
    if (!v) {
      v = this.viewer = el('div', 'mm-viewer');
      v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-hidden', 'true');
      v.innerHTML = '<div class="mm-viewer__top"><span class="mm-viewer__title"></span><span class="mm-viewer__count"></span>' +
        '<button type="button" class="mm-viewer__close" aria-label="Đóng">' + icon(I.close) + '</button></div>' +
        '<div class="mm-viewer__stage">' +
          '<button type="button" class="mm-viewer__nav prev" aria-label="Ảnh trước">' + icon(I.chevron) + '</button>' +
          '<div class="mm-viewer__media"><img alt=""></div>' +
          '<button type="button" class="mm-viewer__nav next" aria-label="Ảnh sau">' + icon(I.chevron) + '</button></div>' +
        '<div class="mm-viewer__strip"></div>';
      this.root.appendChild(v);
      G.set(v, { autoAlpha: 0 });
      v.querySelector('.mm-viewer__close').addEventListener('click', function () { self.closeViewer(); });
      v.querySelector('.prev').addEventListener('click', function () { self.viewerGo(-1); });
      v.querySelector('.next').addEventListener('click', function () { self.viewerGo(1); });
      v.addEventListener('click', function (e) { if (e.target === v || e.target.matches('.mm-viewer__stage, .mm-viewer__media')) self.closeViewer(); });
      document.addEventListener('keydown', function (e) {
        if (!self.viewerOn) return;
        if (e.key === 'Tab') {
          var buttons = [].filter.call(v.querySelectorAll('button:not(:disabled)'), function (button) {
            return button.getClientRects().length > 0;
          });
          var index = buttons.indexOf(document.activeElement);
          var next = index < 0 ? (e.shiftKey ? buttons.length - 1 : 0) :
            (index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
          e.preventDefault();
          buttons[next].focus();
          return;
        }
        if (e.key === 'Escape') { e.stopPropagation(); self.closeViewer(); }
        if (e.key === 'ArrowLeft') self.viewerGo(-1);
        if (e.key === 'ArrowRight') self.viewerGo(1);
      }, true);
      var x0 = null;   /* swipe on touch */
      v.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      v.addEventListener('touchend', function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) self.viewerGo(dx < 0 ? 1 : -1); x0 = null; });
    }
    this.viewerSrcs = srcs;
    v.querySelector('.mm-viewer__title').textContent = title || '';
    var ths = this.viewerThumbs = [].map.call(this.panel.querySelectorAll('.mm-gal__track img'), function (im) { return im.getAttribute('src'); });
    this.viewerPreviews = [].map.call(this.panel.querySelectorAll('.mm-gal__track button'), function (b) { return b.dataset.preview; });
    v.querySelector('.mm-viewer__strip').innerHTML = srcs.map(function (s, k) { return '<button type="button" aria-label="Ảnh ' + (k + 1) + '"><img src="' + (ths[k] || s) + '" alt=""></button>'; }).join('');
    v.querySelectorAll('.mm-viewer__strip button').forEach(function (b, k) { b.addEventListener('click', function () { self.viewerShow(k); }); });
    v.classList.toggle('is-single', srcs.length < 2);
    this.viewerShow(i, true);
    this.viewerOn = true; this.viewerFocus = opener || document.activeElement;
    v.inert = false;
    v.setAttribute('aria-hidden', 'false');
    G.set(v, { visibility: 'visible' });
    G.to(v, { autoAlpha: 1, duration: 0.3, ease: 'power1.out', overwrite: true });
    G.fromTo(v.querySelector('.mm-viewer__stage img'), { scale: 0.94 }, { scale: 1, duration: 0.5, ease: 'power3.out' });
    v.querySelector('.mm-viewer__close').focus({ preventScroll: true });
  };
  P.viewerShow = function (i, instant) {
    var self = this, v = this.viewer, srcs = this.viewerSrcs, n = srcs.length, img = v.querySelector('.mm-viewer__stage img');
    this.viewerIdx = (i + n) % n;
    var idx = this.viewerIdx, src = srcs[idx], th = this.viewerThumbs[idx], preview = this.viewerPreviews[idx];
    var tok = this.viewerTok = (this.viewerTok || 0) + 1;
    var cache = this.viewerCache || (this.viewerCache = {}), quality = 0;
    v.querySelector('.mm-viewer__count').textContent = (idx + 1) + '/' + n;
    var cur = null;
    v.querySelectorAll('.mm-viewer__strip button').forEach(function (b, k) { var on = k === idx; b.classList.toggle('is-current', on); if (on) { b.setAttribute('aria-current', 'true'); cur = b; } else b.removeAttribute('aria-current'); });
    if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center', behavior: instant ? 'auto' : 'smooth' });

    function load(u) {
      if (cache[u]) return cache[u].promise;
      var entry = cache[u] = {};
      entry.promise = new Promise(function (resolve) {
        var im = new Image(), finished = false;
        im.decoding = 'async';
        var timeout = setTimeout(function () { finish(false); }, 6500);
        function finish(ok) {
          if (finished) return;
          finished = true;
          clearTimeout(timeout);
          im.onload = im.onerror = null;
          if (ok) entry.image = im;
          else {
            delete cache[u];
            im.removeAttribute('src');
          }
          resolve(ok ? im : null);
        }
        im.onload = function () {
          if (im.decode) im.decode().then(function () { finish(true); }, function () { finish(false); });
          else finish(im.naturalWidth > 0);
        };
        im.onerror = function () { finish(false); };
        im.src = u;
      });
      return entry.promise;
    }
    function paint(url, rank) {
      if (tok !== self.viewerTok || rank <= quality) return;
      quality = rank;
      if (img.getAttribute('src') !== url) img.src = url;
    }
    function show() {
      if (cache[src]?.image) paint(src, 3);
      else if (cache[preview]?.image) paint(preview, 2);
      else paint(th || src, 1);
      if (preview && quality < 3) {
        load(preview).then(function (im) { if (im) paint(preview, 2); });
      }
      load(src).then(function (im) {
        if (!im || tok !== self.viewerTok) return;
        paint(src, 3);
        if (n > 1) {
          load(srcs[(idx + 1) % n]);
          load(srcs[(idx + n - 1) % n]);
        }
      });
    }

    if (instant) { G.set(img, { autoAlpha: 1, overwrite: true }); show(); return; }
    G.to(img, { autoAlpha: 0, duration: 0.12, overwrite: true, onComplete: function () {
      if (tok !== self.viewerTok) return;
      show(); G.fromTo(img, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 });
    } });
  };
  P.viewerGo = function (d) { if (this.viewerOn && this.viewerSrcs.length > 1) this.viewerShow(this.viewerIdx + d); };
  P.closeViewer = function () {
    if (!this.viewerOn) return;
    var v = this.viewer;
    this.viewerOn = false;
    this.viewerTok++;
    var opener = this.viewerFocus;
    this.viewerFocus = null;
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    v.inert = true;
    v.setAttribute('aria-hidden', 'true');
    G.to(v, { autoAlpha: 0, duration: 0.25, ease: 'power1.in', overwrite: true });
  };

  /* ---------- boot ---------- */
  function boot() {
    if (!G) { console.error('GSAP is required'); return; }
    var all = [];
    document.querySelectorAll('[data-mm]').forEach(function (n) { n._mm = new MasterMap(n); all.push(n._mm); });
    if (document.fonts && document.fonts.ready) {
      function refreshFontLayout() {
        all.forEach(function (m) { m.measure(); Object.keys(MAPS).forEach(function (k) { m.apply(k); }); m.updateChrome(); });
      }
      document.fonts.ready.then(refreshFontLayout);
      document.fonts.addEventListener('loadingdone', refreshFontLayout);
    }
  }
  window.SalaBoot = boot;
  if (!window.SALA_MANUAL_BOOT) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  }
  window.SalaMasterMap = MasterMap;
})();
