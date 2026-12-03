'use strict';
// FREIFALL – Der Dropper. 3 Modi × 1000 Level, jedes Level wird aus einem festen Seed gebaut.
(() => {
  if (typeof THREE === 'undefined') {
    document.querySelector('.sub').textContent = '3D-Bibliothek konnte nicht geladen werden. Bitte Internetverbindung prüfen.';
    return;
  }
  const T = THREE;
  // ---------- Grundwerte ----------
  const S = 12;           // halbe Schachtbreite
  const R = 0.45;         // Spieler-Radius
  const MOVE = 13;        // Seitwärts-Tempo
  const NLV = 1000;       // Level pro Modus
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const isTouch = (window.matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 1 && /Macintosh|iPad/.test(navigator.userAgent)));
  if (isTouch) document.body.classList.add('is-touch');
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* egal */ } },
  };
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hashInt = (a, b) => { let h = Math.imul(a + 0x9e37, 0x85ebca6b) ^ Math.imul(b + 0x7f4a, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2d); return (h ^ (h >>> 15)) >>> 0; };

  // ---------- Modi ----------
  const MODES = [
    { id: 'normal', name: 'Normal', col: '#5fd35f', d0: 0.02, d1: 0.46 },
    { id: 'hard', name: 'Hard', col: '#ffa53a', d0: 0.36, d1: 0.76 },
    { id: 'extrem', name: 'Extrem', col: '#ff3355', d0: 0.68, d1: 1.0 },
  ];

  // ---------- Ton ----------
  let actx = null, wind = null;
  function audio() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
    if (actx && actx.state === 'suspended') actx.resume();
    return actx;
  }
  function noiseBuffer(a, sec) {
    const buf = a.createBuffer(1, a.sampleRate * sec, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function startWind() {
    const a = audio();
    if (!a || wind) return;
    const src = a.createBufferSource(); src.buffer = noiseBuffer(a, 2); src.loop = true;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    const g = a.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(a.destination); src.start();
    wind = { g, f };
  }
  function setWind(level) {
    if (!wind) return;
    wind.g.gain.setTargetAtTime(level * 0.1, actx.currentTime, 0.1);
    wind.f.frequency.setTargetAtTime(300 + level * 700, actx.currentTime, 0.1);
  }
  function burst(dur, freq, vol) {
    const a = audio(); if (!a) return;
    const src = a.createBufferSource(); const buf = noiseBuffer(a, dur); const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] *= Math.pow(1 - i / d.length, 2);
    src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = a.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(a.destination); src.start();
  }
  function beep(freq, dur, vol = 0.1, type = 'triangle') {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
  }

  // ---------- Renderer ----------
  const canvas = $('game');
  const renderer = new T.WebGLRenderer({ canvas, antialias: !isTouch });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
  const scene = new T.Scene();
  scene.fog = new T.Fog('#10131f', 12, 120);
  scene.background = new T.Color('#10131f');
  const camera = new T.PerspectiveCamera(78, 1, 0.1, 500);
  camera.up.set(0, 0, -1);
  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();
  const hemi = new T.HemisphereLight(0xffffff, 0x334455, 0.7); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffffff, 0.55); sun.position.set(0.4, 1, 0.25); scene.add(sun);
  const lamp = new T.PointLight(0xffffff, 0.9, 60, 1.5); scene.add(lamp);

  // ---------- Material-Helfer ----------
  const matCache = {};
  const M = (c, o) => {
    const k = c + JSON.stringify(o || 0);
    if (!matCache[k]) matCache[k] = new T.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
    return matCache[k];
  };
  const G = {}; // Geometrie-Cache
  const geo = (k, f) => G[k] || (G[k] = f());
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
  const box = (w, h, d, c, x, y, z, o) => mesh(geo('b' + w + ',' + h + ',' + d, () => new T.BoxGeometry(w, h, d)), M(c, o), x, y, z);
  const cyl = (rt, rb, h, c, x, y, z, seg = 16, o) => mesh(geo('c' + rt + ',' + rb + ',' + h + ',' + seg, () => new T.CylinderGeometry(rt, rb, h, seg)), M(c, o), x, y, z);
  const sph = (r, c, x, y, z, o) => mesh(geo('s' + r, () => new T.SphereGeometry(r, 16, 12)), M(c, o), x, y, z);
  const cone = (r, h, c, x, y, z, seg = 12, o) => mesh(geo('k' + r + ',' + h + ',' + seg, () => new T.ConeGeometry(r, h, seg)), M(c, o), x, y, z);
  const tor = (R1, r1, c, x, y, z, arc = Math.PI * 2, o) => mesh(geo('t' + R1 + ',' + r1 + ',' + arc, () => new T.TorusGeometry(R1, r1, 10, 24, arc)), M(c, o), x, y, z);
  const ico = (r, c, x, y, z, det = 0, o) => mesh(geo('i' + r + ',' + det, () => new T.IcosahedronGeometry(r, det)), M(c, Object.assign({ flatShading: true }, o)), x, y, z);
  const oct = (r, c, x, y, z, o) => mesh(geo('o' + r, () => new T.OctahedronGeometry(r)), M(c, Object.assign({ flatShading: true }, o)), x, y, z);
  const glow = (c, i = 0.7) => ({ emissive: c, emissiveIntensity: i });
  const grp = (...ch) => { const g = new T.Group(); ch.forEach((c) => c && g.add(c)); return g; };
  const rotd = (o, x, y, z) => { o.rotation.set(x || 0, y || 0, z || 0); return o; };
  const scl = (o, x, y, z) => { o.scale.set(x, y === undefined ? x : y, z === undefined ? x : z); return o; };

  // ---------- Modelle (liegen flach im Schacht; hx/hz = halbe Ausdehnung, hy = halbe Höhe) ----------
  // Jedes Modell: () => [group, hx, hy, hz]
  const PROPS = {
    gabel: () => [grp(box(3.4, 0.25, 0.45, '#cfd6de', -0.6, 0, 0), box(0.5, 0.25, 1.2, '#cfd6de', 1.3, 0, 0), ...[-0.45, -0.15, 0.15, 0.45].map((z) => box(1.3, 0.22, 0.14, '#dfe5ea', 2.15, 0, z))), 2.8, 0.2, 0.6],
    messer: () => [grp(box(2.0, 0.3, 0.5, '#3b2a20', -1.4, 0, 0), box(3.0, 0.12, 0.7, '#e6ebef', 1.1, 0, 0.08)), 2.6, 0.2, 0.45],
    teller: () => [grp(cyl(1.9, 1.5, 0.2, '#ffffff', 0, 0, 0, 24), cyl(1.3, 1.3, 0.22, '#f1f3f5', 0, 0.02, 0, 24), sph(0.45, '#e8590c', 0.3, 0.25, 0.2), sph(0.35, '#2f9e44', -0.4, 0.22, -0.2)), 1.6, 0.25, 1.6],
    pizza: () => [grp(cyl(2, 2, 0.2, '#f4b860', 0, 0, 0, 24), cyl(1.8, 1.8, 0.22, '#e03131', 0, 0.02, 0, 24), cyl(1.6, 1.6, 0.24, '#ffe066', 0, 0.03, 0, 24), ...[[0.7, 0.4], [-0.6, 0.6], [0.1, -0.8], [-0.7, -0.5], [0.9, -0.5]].map(([x, z]) => cyl(0.28, 0.28, 0.27, '#c92a2a', x, 0.04, z, 12))), 1.7, 0.2, 1.7],
    topf: () => [grp(cyl(1.4, 1.3, 1.3, '#868e96', 0, 0, 0, 20), cyl(1.25, 1.25, 1.32, '#495057', 0, 0.01, 0, 20), box(1, 0.2, 0.3, '#212529', 1.8, 0.4, 0)), 1.5, 0.65, 1.4],
    donut: () => [grp(rotd(tor(1.1, 0.55, '#d9a066', 0, 0, 0), Math.PI / 2, 0, 0), rotd(tor(1.1, 0.42, '#ff6fae', 0, 0.18, 0), Math.PI / 2, 0, 0)), 1.6, 0.5, 1.6],
    lolli: () => [grp(rotd(cyl(1.3, 1.3, 0.3, '#ff4d8d', 0, 0, 0, 24), 0, 0, 0), rotd(tor(0.8, 0.12, '#fff0f6', 0, 0.17, 0), Math.PI / 2, 0, 0), rotd(tor(0.4, 0.1, '#ffd43b', 0, 0.17, 0), Math.PI / 2, 0, 0), rotd(cyl(0.12, 0.12, 2.6, '#ffffff', 2.4, 0, 0), 0, 0, Math.PI / 2)), 2.4, 0.2, 1.3],
    zuckerstange: () => [grp(...[0, 1, 2, 3, 4, 5].map((i) => rotd(cyl(0.3, 0.3, 0.6, i % 2 ? '#ffffff' : '#e03131', -1.5 + i * 0.6, 0, 0, 10), 0, 0, Math.PI / 2)), rotd(tor(0.6, 0.3, '#e03131', 1.8, 0, 0.6, Math.PI), Math.PI / 2, 0, -Math.PI / 2)), 2.3, 0.3, 1.0],
    cupcake: () => [grp(cyl(0.9, 0.7, 0.9, '#74c0fc', 0, 0, 0, 14), sph(1.0, '#fff0f6', 0, 0.6, 0), sph(0.3, '#e03131', 0, 1.4, 0)), 1.0, 0.9, 1.0],
    asteroid: () => [grp(ico(1.5, '#7a6e66', 0, 0, 0, 1), ico(0.5, '#5c524b', 0.9, 0.6, 0.6)), 1.4, 1.3, 1.4],
    planet: () => [grp(sph(1.5, '#f08c00', 0, 0, 0), rotd(tor(2.4, 0.12, '#ffe8a3', 0, 0, 0), Math.PI / 2, 0, 0.2)), 2.3, 1.4, 2.3],
    satellit: () => [grp(box(1.2, 1.2, 1.2, '#dee2e6'), box(3.5, 0.08, 1.1, '#1c7ed6', 2.4, 0, 0), box(3.5, 0.08, 1.1, '#1c7ed6', -2.4, 0, 0), cyl(0.5, 0.05, 0.6, '#adb5bd', 0, 0.8, 0)), 4, 0.6, 0.6],
    rakete: () => [grp(rotd(cyl(0.6, 0.6, 3, '#f1f3f5', 0, 0, 0), 0, 0, Math.PI / 2), rotd(cone(0.6, 1.2, '#e03131', 2.1, 0, 0), 0, 0, -Math.PI / 2), box(0.8, 0.1, 2.2, '#e03131', -1.2, 0, 0), sph(0.3, '#74c0fc', 0.6, 0.45, 0)), 2.7, 0.6, 1.1],
    ufo: () => [grp(scl(sph(1.6, '#adb5bd', 0, 0, 0), 1, 0.3, 1), scl(sph(0.8, '#8ce99a', 0, 0.35, 0, glow('#2b8a3e', 0.5)), 1, 0.8, 1)), 1.6, 0.6, 1.6],
    auto: () => [grp(box(3.2, 0.8, 1.6, '#f03e3e', 0, 0, 0), box(1.6, 0.7, 1.4, '#a5d8ff', -0.2, 0.7, 0), ...[[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]].map(([x, z]) => rotd(cyl(0.4, 0.4, 0.3, '#212529', x, -0.3, z), Math.PI / 2, 0, 0))), 1.6, 0.8, 0.9],
    ampel: () => [grp(box(0.8, 0.8, 2.4, '#343a40'), sph(0.28, '#fa5252', 0, 0.4, -0.7, glow('#fa5252', 0.8)), sph(0.28, '#fcc419', 0, 0.4, 0, glow('#fcc419', 0.3)), sph(0.28, '#51cf66', 0, 0.4, 0.7, glow('#51cf66', 0.3))), 0.5, 0.6, 1.2],
    kran: () => [grp(box(6, 0.5, 0.5, '#fab005'), ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((x) => rotd(box(0.12, 0.12, 0.7, '#212529', x, 0.25, 0), 0, 0.7, 0))), 3, 0.3, 0.3],
    stamm: () => [grp(rotd(cyl(0.7, 0.7, 4, '#8b5a2b', 0, 0, 0, 12), 0, 0, Math.PI / 2), rotd(cyl(0.6, 0.6, 4.05, '#d4a373', 0, 0, 0, 12), 0, 0, Math.PI / 2)), 2, 0.7, 0.7],
    blatt: () => [grp(scl(sph(1, '#2f9e44', 0, 0, 0), 2, 0.15, 0.9), box(3.6, 0.05, 0.1, '#1b5e20', 0, 0.12, 0)), 2, 0.2, 0.9],
    banane: () => [grp(rotd(tor(1.4, 0.35, '#ffd43b', 0, 0, 0, Math.PI * 0.9), Math.PI / 2, 0, 0)), 1.4, 0.35, 1.4],
    papagei: () => [grp(scl(sph(0.6, '#e03131'), 1.6, 0.8, 0.8), sph(0.4, '#e03131', 0.9, 0.2, 0), cone(0.18, 0.4, '#ffd43b', 1.35, 0.2, 0), box(1.2, 0.1, 2.2, '#1971c2', 0, 0.1, 0), box(1, 0.08, 0.5, '#2f9e44', -1.1, 0, 0)), 1.5, 0.5, 1.1],
    eiszapfen: () => [grp(rotd(cone(0.6, 3.5, '#d0ebff', 0, 0, 0, 8, { transparent: true, opacity: 0.85 }), 0, 0, Math.PI / 2), rotd(cone(0.35, 2, '#e7f5ff', 0.4, 0, 0.6, 8), 0, 0, Math.PI / 2)), 1.8, 0.6, 0.9],
    schneemann: () => [grp(sph(1, '#ffffff', -0.8, 0, 0), sph(0.75, '#ffffff', 0.5, 0, 0), sph(0.55, '#ffffff', 1.5, 0, 0), rotd(cone(0.12, 0.5, '#f76707', 1.9, 0.3, 0), 0, 0, -Math.PI / 2), sph(0.08, '#000', 1.7, 0.4, 0.2), sph(0.08, '#000', 1.7, 0.4, -0.2)), 2, 1, 1],
    eiskristall: () => [grp(scl(oct(1.2, '#a5d8ff', 0, 0, 0, glow('#4dabf7', 0.4)), 1, 0.5, 1), scl(oct(0.6, '#e7f5ff', 0, 0.3, 0), 1, 0.6, 1)), 1.2, 0.6, 1.2],
    lavastein: () => [grp(ico(1.4, '#2b1a14', 0, 0, 0, 0), ico(0.6, '#ff6b00', 0.6, 0.6, 0.3, 0, glow('#ff4400', 1))), 1.3, 1.2, 1.3],
    feuer: () => [grp(cone(0.9, 1.6, '#ff922b', 0, 0, 0, 8, glow('#ff6b00', 1)), cone(0.5, 1.1, '#ffe066', 0, 0.3, 0, 8, glow('#ffd43b', 1))), 0.9, 0.8, 0.9],
    fisch: () => [grp(scl(sph(0.8, '#ff922b'), 1.7, 0.8, 0.6), rotd(cone(0.6, 0.9, '#ff922b', -1.6, 0, 0, 4), 0, 0, Math.PI / 2), sph(0.15, '#000', 1, 0.25, 0.35), box(0.6, 0.6, 0.06, '#fff', 0.3, 0, 0)), 2, 0.7, 0.6],
    qualle: () => [grp(scl(sph(1, '#e599f7', 0, 0, 0, Object.assign({ transparent: true, opacity: 0.8 }, glow('#be4bdb', 0.4))), 1, 0.6, 1), ...[0, 1, 2, 3, 4].map((i) => rotd(cyl(0.06, 0.06, 2, '#f3d9fa', Math.cos(i * 1.25) * 0.5, -0.8, Math.sin(i * 1.25) * 0.5), 0.3, 0, 0))), 1, 1, 1],
    anker: () => [grp(box(0.35, 0.3, 3, '#495057'), rotd(tor(0.3, 0.1, '#495057', 0, 0, -1.7), Math.PI / 2, 0, 0), rotd(tor(1.1, 0.18, '#495057', 0, 0, 0.6, Math.PI), Math.PI / 2, 0, Math.PI), box(1.6, 0.25, 0.25, '#495057', 0, 0, -0.9)), 1.3, 0.3, 1.9],
    zahnrad: () => [grp(cyl(1.4, 1.4, 0.5, '#868e96', 0, 0, 0, 20), cyl(0.4, 0.4, 0.55, '#343a40', 0, 0, 0, 12), ...Array.from({ length: 10 }, (_, i) => rotd(box(0.45, 0.5, 0.5, '#868e96', Math.cos(i * 0.628) * 1.55, 0, Math.sin(i * 0.628) * 1.55), 0, -i * 0.628, 0))), 1.8, 0.25, 1.8],
    fass: () => [grp(rotd(cyl(0.9, 0.9, 2.2, '#c92a2a', 0, 0, 0, 16), 0, 0, Math.PI / 2), rotd(tor(0.92, 0.06, '#343a40', 0.6, 0, 0), 0, Math.PI / 2, 0), rotd(tor(0.92, 0.06, '#343a40', -0.6, 0, 0), 0, Math.PI / 2, 0), box(0.6, 0.05, 0.6, '#ffd43b', 0, 0.92, 0)), 1.1, 0.9, 0.9],
    kolben: () => [grp(box(3, 1, 1, '#495057'), box(1.6, 0.6, 0.6, '#dee2e6', 2.2, 0, 0), ...[-1, 0, 1].map((x) => box(0.3, 1.05, 1.05, '#fab005', x, 0, 0))), 3, 0.5, 0.5],
    klotz: () => { const c = ['#e03131', '#1c7ed6', '#fab005', '#2f9e44', '#ae3ec9'][Math.floor(Math.random() * 5)]; return [grp(box(1.8, 1.8, 1.8, c), ...[[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].map(([x, z]) => cyl(0.3, 0.3, 0.3, c, x, 1, z, 10))), 0.9, 1, 0.9]; },
    ente: () => [grp(scl(sph(1, '#ffd43b'), 1.3, 0.8, 1), sph(0.6, '#ffd43b', 0.9, 0.6, 0), scl(sph(0.3, '#f76707', 1.4, 0.55, 0), 1.3, 0.5, 1), sph(0.1, '#000', 1.2, 0.85, 0.3), sph(0.1, '#000', 1.2, 0.85, -0.3)), 1.5, 0.9, 1],
    teddy: () => [grp(sph(1, '#a0522d', 0, 0, 0), sph(0.7, '#a0522d', 1.4, 0, 0), sph(0.3, '#a0522d', 1.6, 0, 0.6), sph(0.3, '#a0522d', 1.6, 0, -0.6), sph(0.25, '#deb887', 2, 0, 0), sph(0.4, '#a0522d', -0.3, 0, 1), sph(0.4, '#a0522d', -0.3, 0, -1)), 2, 1, 1.2],
    buch: () => { const c = ['#c92a2a', '#1864ab', '#2b8a3e', '#5f3dc4', '#e67700'][Math.floor(Math.random() * 5)]; return [grp(box(2.6, 0.6, 1.9, c), box(2.4, 0.5, 1.8, '#fff9db', 0.05, 0, 0.02), box(0.3, 0.05, 1.9, '#ffd43b', -0.9, 0.31, 0)), 1.3, 0.3, 1]; },
    wolke: () => [grp(sph(1, '#ffffff'), sph(0.8, '#ffffff', 1, -0.1, 0.2), sph(0.8, '#ffffff', -1, -0.1, -0.1), sph(0.7, '#f8f9fa', 0.3, 0.3, -0.6)), 1.9, 0.8, 1.1],
    vogel: () => [grp(scl(sph(0.5, '#343a40'), 1.6, 0.7, 0.7), rotd(box(0.5, 0.06, 2.4, '#495057', 0, 0.1, 0), 0, 0, 0), cone(0.12, 0.4, '#fab005', 0.95, 0, 0)), 1.1, 0.4, 1.2],
    pilz: () => [grp(cyl(0.45, 0.55, 1.2, '#f8f0e3', 0, -0.4, 0), scl(sph(1.4, '#e03131'), 1, 0.55, 1), ...[[0.5, 0.3], [-0.6, 0.4], [0.1, -0.7], [-0.3, -0.2]].map(([x, z]) => scl(sph(0.22, '#ffffff', x, 0.65, z), 1, 0.4, 1))), 1.4, 0.9, 1.4],
    kristall: () => { const c = ['#e599f7', '#74c0fc', '#63e6be', '#ffa8a8'][Math.floor(Math.random() * 4)]; return [grp(rotd(scl(oct(0.9, c, 0, 0, 0, glow(c, 0.5)), 0.7, 2, 0.7), 0, 0, Math.PI / 2), rotd(scl(oct(0.6, c, 0.4, 0.2, 0.7, glow(c, 0.5)), 0.7, 1.6, 0.7), 0.4, 0, 1.2)), 1.8, 0.7, 1.1]; },
    pixel: () => { const c = ['#ff006e', '#3a86ff', '#ffbe0b', '#8338ec', '#06d6a0'][Math.floor(Math.random() * 5)]; return [grp(box(1, 1, 1, c, 0, 0, 0), box(1, 1, 1, c, 1, 0, 0), box(1, 1, 1, c, 0, 0, 1), box(1, 1, 1, '#ffffff', -1, 0, 0)), 1.5, 0.5, 1]; },
    dose: () => { const c = ['#e03131', '#1c7ed6', '#2f9e44', '#fab005'][Math.floor(Math.random() * 4)]; return [grp(rotd(cyl(0.7, 0.7, 1.8, '#ced4da', 0, 0, 0, 16), 0, 0, Math.PI / 2), rotd(cyl(0.72, 0.72, 1.1, c, 0, 0, 0, 16), 0, 0, Math.PI / 2)), 0.9, 0.7, 0.7]; },
    wagen: () => [grp(box(2.4, 0.1, 1.5, '#adb5bd', 0, -0.5, 0), box(2.4, 1, 0.08, '#adb5bd', 0, 0, 0.75), box(2.4, 1, 0.08, '#adb5bd', 0, 0, -0.75), box(0.08, 1, 1.5, '#adb5bd', 1.2, 0, 0), box(0.08, 1, 1.5, '#adb5bd', -1.2, 0, 0), box(0.5, 0.1, 1.5, '#e03131', -1.5, 0.4, 0)), 1.5, 0.6, 0.8],
    spind: () => [grp(box(1.2, 3.2, 1.2, '#1971c2'), ...[0.8, 0.95, 1.1].map((y) => box(0.8, 0.05, 0.02, '#0b3d75', 0, y, 0.61)), box(0.1, 0.25, 0.06, '#dee2e6', 0.4, 0, 0.62)), 0.6, 1.6, 0.6],
    walross: () => [grp(scl(sph(1.2, '#8d6e53'), 1.6, 0.8, 1), sph(0.8, '#8d6e53', 1.7, 0.3, 0), scl(sph(0.4, '#b08968', 2.3, 0.15, 0), 1, 0.7, 1.4), rotd(cone(0.1, 0.9, '#fffbea', 2.4, -0.4, 0.22), 0, 0, Math.PI), rotd(cone(0.1, 0.9, '#fffbea', 2.4, -0.4, -0.22), 0, 0, Math.PI), sph(0.1, '#000', 2.1, 0.7, 0.3), sph(0.1, '#000', 2.1, 0.7, -0.3), scl(sph(0.4, '#6f5640', -1.9, -0.3, 0.5), 1, 0.3, 1), scl(sph(0.4, '#6f5640', -1.9, -0.3, -0.5), 1, 0.3, 1)), 2.6, 1, 1.1],
    tafel: () => [grp(box(3.6, 2.2, 0.15, '#2b4d36'), box(3.8, 0.15, 0.3, '#8b5a2b', 0, -1.15, 0), box(1.2, 0.06, 0.02, '#ffffff', -0.6, 0.4, 0.09), box(0.8, 0.06, 0.02, '#ffffff', 0.5, 0, 0.09)), 1.9, 1.1, 0.2],
    reifen: () => [grp(rotd(tor(1, 0.45, '#212529', 0, 0, 0), Math.PI / 2, 0, 0), cyl(0.55, 0.55, 0.5, '#868e96', 0, 0, 0, 12)), 1.45, 0.45, 1.45],
    wrack: () => [grp(box(3, 0.9, 1.6, '#7c5c3a'), box(1.4, 0.7, 1.4, '#5c4127', -0.3, 0.7, 0), rotd(cyl(0.4, 0.4, 0.3, '#212529', 1, -0.4, 0.9), Math.PI / 2, 0, 0), box(0.6, 0.6, 0.6, '#e8590c', 1.2, 0.5, -0.4, glow('#ff4400', 0.6))), 1.6, 0.9, 0.9],
    kuerbis: () => [grp(scl(sph(1.1, '#f76707'), 1.15, 0.85, 1.15), cyl(0.12, 0.15, 0.5, '#2b8a3e', 0, 1, 0), box(0.35, 0.05, 0.25, '#ffe066', 0.4, 0.9, 0.35, glow('#ffd43b', 1)), box(0.35, 0.05, 0.25, '#ffe066', -0.4, 0.9, 0.35, glow('#ffd43b', 1))), 1.3, 1, 1.3],
    geist: () => [grp(sph(0.9, '#f8f9fa', 0, 0, 0, Object.assign({ transparent: true, opacity: 0.85 }, glow('#ffffff', 0.3))), cone(0.9, 1.6, '#f8f9fa', 0, -1, 0, 12, { transparent: true, opacity: 0.85 }), sph(0.15, '#000', 0.3, 0.6, 0.6), sph(0.15, '#000', -0.3, 0.6, 0.6)), 0.9, 1.4, 0.9],
    grab: () => [grp(box(1.4, 0.4, 2, '#868e96'), scl(cyl(0.7, 0.7, 0.4, '#868e96', 0, 0, -1, 16), 1, 1, 0.5), box(0.8, 0.05, 0.15, '#495057', 0, 0.22, 0)), 0.8, 0.3, 1.4],
    uhr: () => [grp(cyl(1.5, 1.5, 0.3, '#ffd43b', 0, 0, 0, 24), cyl(1.3, 1.3, 0.32, '#fff9db', 0, 0, 0, 24), box(0.12, 0.05, 1, '#212529', 0, 0.18, -0.45), box(0.7, 0.05, 0.1, '#212529', 0.3, 0.18, 0)), 1.5, 0.2, 1.5],
    muenze: () => [grp(cyl(1, 1, 0.25, '#fcc419', 0, 0, 0, 24, glow('#f59f00', 0.3)), cyl(0.7, 0.7, 0.27, '#ffd43b', 0, 0, 0, 24)), 1, 0.15, 1],
    ball: () => [grp(sph(1.1, '#ffffff'), scl(sph(1.12, '#e03131'), 1, 1, 0.35), scl(sph(1.12, '#1c7ed6'), 0.35, 1, 1)), 1.1, 1.1, 1.1],
    sofa: () => [grp(box(3, 0.8, 1.4, '#5f3dc4'), box(3, 1, 0.4, '#5f3dc4', 0, 0.6, -0.55), box(0.4, 0.9, 1.4, '#4c2fa0', 1.5, 0.3, 0), box(0.4, 0.9, 1.4, '#4c2fa0', -1.5, 0.3, 0)), 1.7, 0.9, 0.7],
    lampe: () => [grp(cone(1, 1, '#ffe066', 0, 0.4, 0, 16, glow('#ffd43b', 0.6)), cyl(0.12, 0.12, 2, '#212529', 0, -0.8, 0)), 1, 1, 1],
    hantel: () => [grp(rotd(cyl(0.15, 0.15, 3, '#adb5bd', 0, 0, 0), 0, 0, Math.PI / 2), rotd(cyl(0.7, 0.7, 0.4, '#212529', 1.3, 0, 0), 0, 0, Math.PI / 2), rotd(cyl(0.7, 0.7, 0.4, '#212529', -1.3, 0, 0), 0, 0, Math.PI / 2)), 1.6, 0.7, 0.7],
    kaktus: () => [grp(rotd(cyl(0.5, 0.5, 3, '#2f9e44', 0, 0, 0, 10), 0, 0, Math.PI / 2), rotd(cyl(0.35, 0.35, 1.2, '#2f9e44', 0.4, 0, 0.7, 10), Math.PI / 2, 0, 0), sph(0.3, '#ff6fae', 1.6, 0, 0)), 1.6, 0.5, 1.2],
    note: () => [grp(scl(sph(0.6, '#212529'), 1.3, 0.5, 1), box(0.15, 0.15, 2.6, '#212529', 0.6, 0, -1.2), box(0.8, 0.12, 0.3, '#212529', 0.95, 0, -2.4)), 0.9, 0.3, 1.6],
    viktor: () => [grp(scl(sph(0.9, '#f1e3d3'), 1, 1.1, 1), cyl(0.95, 0.95, 0.25, '#212529', 0, 0.55, 0, 16), cyl(0.6, 0.65, 0.7, '#212529', 0, 0.95, 0, 16), sph(0.12, '#000', 0.35, 0.2, 0.75), sph(0.12, '#000', -0.35, 0.2, 0.75), box(1.4, 1.4, 0.8, '#343a40', 0, -1.4, 0)), 1, 1.5, 1],
  };

  // ---------- Welten ----------
  // wall: Wandmuster, plate: [Grundfarbe, Muster], glow: Lochrand + Lichtringe, props: Modelle, holes: Emoji-Löcher
  const THEMES = [
    { name: 'Riesenküche', bg: '#2a1d18', wall: ['tiles', '#f1f3f5', '#ced4da'], plate: ['#f8f9fa', '#e9ecef', 'check'], glow: '#ff922b', props: ['gabel', 'messer', 'teller', 'pizza', 'topf'], holes: ['🍕', '🍔', '🍳', '🧀'] },
    { name: 'Weltall', bg: '#05060f', wall: ['stars', '#0b0d1f', '#ffffff'], plate: ['#343a40', '#495057', 'grid'], glow: '#74c0fc', props: ['asteroid', 'planet', 'satellit', 'rakete', 'ufo'], holes: ['🚀', '🪐', '⭐', '🌙'], light: 0.8 },
    { name: 'Großstadt', bg: '#141a2a', wall: ['windows', '#2b3240', '#ffe066'], plate: ['#495057', '#fab005', 'stripes'], glow: '#ffd43b', props: ['auto', 'ampel', 'kran'], holes: ['🚕', '🏠', '⚡'] },
    { name: 'Süßigkeitenland', bg: '#3a1030', wall: ['stripes', '#ffdeeb', '#ff6fae'], plate: ['#ffc9de', '#ffffff', 'dots'], glow: '#ff6fae', props: ['donut', 'lolli', 'zuckerstange', 'cupcake'], holes: ['🍭', '🍩', '🧁', '🍬'] },
    { name: 'Neon-Tunnel', bg: '#07020f', wall: ['neon', '#0b0418', '#f0f'], plate: ['#120626', '#0ff', 'neon'], glow: '#00f5ff', props: ['pixel', 'note', 'kristall'], holes: ['⚡', '💜', '🎵'], light: 0.6 },
    { name: 'Dschungel', bg: '#0c1f10', wall: ['leaves', '#1b4d23', '#2f9e44'], plate: ['#6b4423', '#8b5a2b', 'wood'], glow: '#a9e34b', props: ['stamm', 'blatt', 'banane', 'papagei'], holes: ['🍌', '🦜', '🌴'] },
    { name: 'Eishöhle', bg: '#0e2233', wall: ['ice', '#a5d8ff', '#e7f5ff'], plate: ['#d0ebff', '#ffffff', 'cracks'], glow: '#4dabf7', props: ['eiszapfen', 'schneemann', 'eiskristall'], holes: ['❄️', '⛄', '🐧'] },
    { name: 'Vulkan', bg: '#1a0602', wall: ['lava', '#2b0f08', '#ff6b00'], plate: ['#3b2a24', '#ff6b00', 'cracks'], glow: '#ff6b00', props: ['lavastein', 'feuer'], holes: ['🔥', '🌋', '☄️'] },
    { name: 'Unterwasser', bg: '#03243a', wall: ['water', '#0b4f71', '#4dd4ff'], plate: ['#f2d49b', '#e0bf7a', 'dots'], glow: '#63e6be', props: ['fisch', 'qualle', 'anker'], holes: ['🐟', '🐙', '🐚', '🦈'] },
    { name: 'Fabrik', bg: '#15171a', wall: ['hazard', '#495057', '#fab005'], plate: ['#868e96', '#fab005', 'stripes'], glow: '#fab005', props: ['zahnrad', 'fass', 'kolben'], holes: ['⚙️', '🔩', '⚠️'] },
    { name: 'Spielzimmer', bg: '#1d2340', wall: ['dots', '#91a7ff', '#ffffff'], plate: ['#ffd43b', '#e03131', 'check'], glow: '#ff6b6b', props: ['klotz', 'ente', 'teddy', 'ball'], holes: ['🧸', '🎈', '🎲'] },
    { name: 'Bibliothek', bg: '#1f1408', wall: ['books', '#5c3a1e', '#c92a2a'], plate: ['#8b5a2b', '#6b4423', 'wood'], glow: '#ffd43b', props: ['buch', 'lampe', 'uhr'], holes: ['📖', '✏️', '🔍'] },
    { name: 'Wolkenhimmel', bg: '#4d8fd6', wall: ['sky', '#74c0fc', '#ffffff'], plate: ['#ffffff', '#e7f5ff', 'dots'], glow: '#ffffff', props: ['wolke', 'vogel', 'ballon'], holes: ['☁️', '🕊️', '☀️'], light: 1.1 },
    { name: 'Pilzwald', bg: '#1a0f24', wall: ['dots', '#3b2457', '#e599f7'], plate: ['#5c3b28', '#7a5235', 'wood'], glow: '#e599f7', props: ['pilz', 'blatt', 'kristall'], holes: ['🍄', '🐌', '🌸'] },
    { name: 'Kristallhöhle', bg: '#0f0a1f', wall: ['crystal', '#1e1438', '#b197fc'], plate: ['#2c2350', '#b197fc', 'grid'], glow: '#d0bfff', props: ['kristall', 'eiskristall'], holes: ['💎', '🔮', '✨'] },
    { name: 'Retro-Pixel', bg: '#0d0221', wall: ['pixels', '#240046', '#ff006e'], plate: ['#3a0ca3', '#4cc9f0', 'check'], glow: '#4cc9f0', props: ['pixel', 'muenze'], holes: ['👾', '🕹️', '❤️'] },
    { name: 'Richards Supermarkt', bg: '#1c1f24', wall: ['shelves', '#dee2e6', '#e03131'], plate: ['#ced4da', '#adb5bd', 'check'], glow: '#e03131', props: ['dose', 'wagen', 'muenze'], holes: ['🛒', '🥫', '🍎'] },
    { name: 'Walross Gymnasium', bg: '#141c22', wall: ['lockers', '#1971c2', '#0b3d75'], plate: ['#c5a47e', '#a6825a', 'wood'], glow: '#8ab0c8', props: ['spind', 'tafel', 'walross', 'buch'], holes: ['🦭', '📚', '✏️'] },
    { name: 'Viktors Apokalypse', bg: '#1d1510', wall: ['rust', '#4a3426', '#7c5c3a'], plate: ['#5c4a3a', '#8b6b4a', 'cracks'], glow: '#ff6b00', props: ['wrack', 'reifen', 'fass', 'viktor'], holes: ['☢️', '💀', '🎩'] },
    { name: 'Geisterbahn', bg: '#0b0710', wall: ['bricks', '#2c2433', '#120e17'], plate: ['#2c2433', '#7048e8', 'grid'], glow: '#9775fa', props: ['kuerbis', 'geist', 'grab'], holes: ['🎃', '👻', '🦇'] },
    { name: 'Uhrwerk', bg: '#1f1a0e', wall: ['gears', '#5c4d24', '#c9a227'], plate: ['#8d7a3c', '#c9a227', 'grid'], glow: '#ffd43b', props: ['zahnrad', 'uhr'], holes: ['⏰', '⚙️', '🔔'] },
    { name: 'Badezimmer', bg: '#10262a', wall: ['tiles', '#c3fae8', '#96f2d7'], plate: ['#ffffff', '#c3fae8', 'check'], glow: '#38d9a9', props: ['ente', 'ball', 'fisch'], holes: ['🦆', '🧼', '🛁'] },
    { name: 'Wüste', bg: '#3a2410', wall: ['sand', '#e9c46a', '#d4a373'], plate: ['#d4a373', '#e9c46a', 'stripes'], glow: '#ffbe0b', props: ['kaktus', 'reifen', 'grab'], holes: ['🌵', '🐫', '☀️'] },
    { name: 'Wohnzimmer', bg: '#241a12', wall: ['wallpaper', '#e9d8a6', '#bb9457'], plate: ['#99582a', '#bb9457', 'wood'], glow: '#ffd166', props: ['sofa', 'lampe', 'teddy', 'buch'], holes: ['🛋️', '📺', '🐱'] },
    { name: 'Fitnessstudio', bg: '#121212', wall: ['hazard', '#343a40', '#e03131'], plate: ['#212529', '#e03131', 'stripes'], glow: '#ff6b6b', props: ['hantel', 'ball', 'reifen'], holes: ['💪', '🏋️', '⚽'] },
  ];
  PROPS.ballon = () => { const c = ['#e03131', '#1c7ed6', '#fab005', '#ae3ec9'][Math.floor(Math.random() * 4)]; return [grp(scl(sph(1, c, 0, 0, 0), 1, 1.2, 1), rotd(cone(0.2, 0.3, c, 0, -1.25, 0), Math.PI, 0, 0), cyl(0.02, 0.02, 2, '#ffffff', 0, -2.3, 0)), 1, 1.2, 1]; };

  // ---------- Texturen ----------
  const texCache = {};
  function canvasTex(key, w, h, draw) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping;
    texCache[key] = t; return t;
  }
  function wallTex(th) {
    const [kind, a, b] = th.wall;
    return canvasTex('w' + th.name, 256, 256, (g, W, H) => {
      const r = mulberry32(hashInt(th.name.length, 77));
      g.fillStyle = a; g.fillRect(0, 0, W, H);
      g.fillStyle = b; g.strokeStyle = b;
      if (kind === 'tiles') { g.globalAlpha = 0.7; for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 2, 0, 4, H); g.fillRect(0, i * 64 - 2, W, 4); } }
      else if (kind === 'stars') { for (let i = 0; i < 120; i++) { g.globalAlpha = r(); g.fillRect(r() * W, r() * H, r() < 0.9 ? 1.5 : 3, r() < 0.9 ? 1.5 : 3); } g.globalAlpha = 0.25; g.fillStyle = '#7048e8'; g.beginPath(); g.arc(W * 0.7, H * 0.3, 40, 0, 7); g.fill(); }
      else if (kind === 'windows') { for (let y = 8; y < H; y += 32) for (let x = 8; x < W; x += 26) { g.globalAlpha = r() < 0.55 ? 0.9 : 0.12; g.fillRect(x, y, 14, 20); } }
      else if (kind === 'stripes') { g.lineWidth = 22; for (let i = -H; i < W + H; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.stroke(); } }
      else if (kind === 'neon') { g.lineWidth = 3; g.shadowColor = b; g.shadowBlur = 12; for (let i = 0; i <= 256; i += 64) { g.strokeStyle = i % 128 ? '#0ff' : b; g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); } }
      else if (kind === 'leaves') { for (let i = 0; i < 60; i++) { g.globalAlpha = 0.4 + r() * 0.5; g.fillStyle = r() < 0.5 ? b : '#69db7c'; g.beginPath(); g.ellipse(r() * W, r() * H, 10 + r() * 22, 5 + r() * 9, r() * 3, 0, 7); g.fill(); } }
      else if (kind === 'ice' || kind === 'cracks') { g.lineWidth = 2; for (let i = 0; i < 22; i++) { let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.globalAlpha = 0.6; g.stroke(); } }
      else if (kind === 'lava') { g.lineWidth = 4; g.shadowColor = b; g.shadowBlur = 14; for (let i = 0; i < 16; i++) { let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 60; y += r() * 40; g.lineTo(x, y); } g.stroke(); } }
      else if (kind === 'water') { g.lineWidth = 3; g.globalAlpha = 0.35; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(r() * W, r() * H, 8 + r() * 26, r() * 6, r() * 6 + 2); g.stroke(); } for (let i = 0; i < 20; i++) { g.globalAlpha = 0.5; g.beginPath(); g.arc(r() * W, r() * H, 2 + r() * 5, 0, 7); g.stroke(); } }
      else if (kind === 'hazard') { g.fillStyle = '#000'; g.globalAlpha = 0.15; for (let i = 0; i < 256; i += 32) g.fillRect(0, i, W, 2); g.globalAlpha = 1; for (let i = -40; i < W + 40; i += 40) { g.fillStyle = b; g.beginPath(); g.moveTo(i, 110); g.lineTo(i + 20, 110); g.lineTo(i + 40, 146); g.lineTo(i + 20, 146); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.moveTo(i + 20, 110); g.lineTo(i + 40, 110); g.lineTo(i + 60, 146); g.lineTo(i + 40, 146); g.fill(); } }
      else if (kind === 'dots') { for (let y = 16; y < H; y += 32) for (let x = (y / 32) % 2 ? 0 : 16; x < W; x += 32) { g.globalAlpha = 0.6; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } }
      else if (kind === 'books') { for (let y = 0; y < H; y += 64) { g.fillStyle = '#3b2412'; g.fillRect(0, y + 56, W, 8); let x = 0; while (x < W) { const w = 8 + r() * 12; g.fillStyle = ['#c92a2a', '#1864ab', '#2b8a3e', '#e67700', '#5f3dc4', '#f8f9fa'][Math.floor(r() * 6)]; g.fillRect(x, y + 10 + r() * 10, w - 1, 56 - 10 - r() * 6); x += w; } } }
      else if (kind === 'sky') { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#4dabf7'); gr.addColorStop(1, '#a5d8ff'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { const x = r() * W, y = r() * H; g.globalAlpha = 0.8; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 14, y + (k % 2) * 6, 14, 0, 7); g.fill(); } } }
      else if (kind === 'crystal') { for (let i = 0; i < 30; i++) { g.globalAlpha = 0.3 + r() * 0.5; g.fillStyle = ['#b197fc', '#74c0fc', '#e599f7'][i % 3]; const x = r() * W, y = r() * H, s = 6 + r() * 18; g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.fill(); } }
      else if (kind === 'pixels') { for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 16) { if (r() < 0.25) { g.globalAlpha = 0.8; g.fillStyle = ['#ff006e', '#3a86ff', '#ffbe0b', '#8338ec'][Math.floor(r() * 4)]; g.fillRect(x, y, 15, 15); } } }
      else if (kind === 'shelves') { for (let y = 0; y < H; y += 64) { g.fillStyle = '#868e96'; g.fillRect(0, y + 58, W, 6); let x = 2; while (x < W) { g.fillStyle = ['#e03131', '#1c7ed6', '#fab005', '#2f9e44', '#f76707'][Math.floor(r() * 5)]; const w = 14 + r() * 10, h = 22 + r() * 26; g.fillRect(x, y + 58 - h, w, h); x += w + 3; } } }
      else if (kind === 'lockers') { for (let x = 0; x < W; x += 64) { g.fillStyle = b; g.fillRect(x, 0, 3, H); g.fillRect(x + 20, 30, 24, 3); g.fillRect(x + 20, 40, 24, 3); g.fillRect(x + 20, 50, 24, 3); g.fillStyle = '#dee2e6'; g.fillRect(x + 48, 120, 5, 22); } }
      else if (kind === 'rust') { for (let i = 0; i < 400; i++) { g.globalAlpha = 0.25; g.fillStyle = r() < 0.5 ? b : '#2b1d12'; g.fillRect(r() * W, r() * H, 3 + r() * 10, 3 + r() * 10); } g.globalAlpha = 0.5; g.fillStyle = '#211710'; g.fillRect(0, 126, W, 6); }
      else if (kind === 'bricks') { g.fillStyle = b; for (let y = 0; y < H; y += 32) { g.fillRect(0, y, W, 4); for (let x = (y / 32) % 2 ? 0 : 32; x < W; x += 64) g.fillRect(x, y, 4, 32); } }
      else if (kind === 'gears') { g.lineWidth = 8; for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * H, s = 20 + r() * 30; g.globalAlpha = 0.6; g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); for (let k = 0; k < 8; k++) { const a2 = k * 0.785; g.fillRect(x + Math.cos(a2) * s - 5, y + Math.sin(a2) * s - 5, 10, 10); } } }
      else if (kind === 'sand') { for (let i = 0; i < 12; i++) { g.globalAlpha = 0.4; g.lineWidth = 3; g.beginPath(); const y = r() * H; g.moveTo(0, y); for (let x = 0; x <= W; x += 32) g.lineTo(x, y + Math.sin(x / 30 + i) * 6); g.stroke(); } }
      else if (kind === 'wallpaper') { for (let y = 0; y < H; y += 42) for (let x = (y / 42) % 2 ? 0 : 21; x < W; x += 42) { g.globalAlpha = 0.6; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 7, y); g.lineTo(x, y + 9); g.lineTo(x - 7, y); g.fill(); } }
    });
  }

  // ---------- Formen für Löcher ----------
  // Zeichnet eine Form (Mittelpunkt 0,0, "Radius" s) als Pfad. inner = Anteil des sicheren Innenkreises
  const SHAPES = {
    kreis: { inner: 1, path(g, s) { g.arc(0, 0, s, 0, Math.PI * 2); } },
    quadrat: { inner: 1, path(g, s) { g.rect(-s, -s, s * 2, s * 2); } },
    stern: { inner: 0.43, path(g, s) { for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.5 : s, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); } },
    herz: { inner: 0.42, path(g, s) { g.moveTo(0, s * 0.95); g.bezierCurveTo(-s * 1.6, -s * 0.1, -s * 0.7, -s * 1.25, 0, -s * 0.45); g.bezierCurveTo(s * 0.7, -s * 1.25, s * 1.6, -s * 0.1, 0, s * 0.95); } },
    dreieck: { inner: 0.5, path(g, s) { g.moveTo(0, -s); g.lineTo(s * 0.87, s * 0.5); g.lineTo(-s * 0.87, s * 0.5); g.closePath(); } },
    raute: { inner: 0.7, path(g, s) { g.moveTo(0, -s); g.lineTo(s, 0); g.lineTo(0, s); g.lineTo(-s, 0); g.closePath(); } },
    kreuz: { inner: 0.36, path(g, s) { const w = s * 0.36; g.rect(-s, -w, s * 2, w * 2); g.rect(-w, -s, w * 2, s * 2); } },
    sechseck: { inner: 0.86, path(g, s) { for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * Math.PI / 3) * s, Math.sin(i * Math.PI / 3) * s); g.closePath(); } },
  };
  const SHAPE_KEYS = Object.keys(SHAPES);
  const emojiShape = (ch) => ({ emoji: ch, inner: 0.42 });

  // ---------- Level-Generator ----------
  const themeOf = (mi, n) => {
    let a = hashInt(mi * 3 + 1, n) % THEMES.length;
    if (n > 0 && a === hashInt(mi * 3 + 1, n - 1) % THEMES.length) a = (a + 1 + mi) % THEMES.length;
    return a;
  };
  function params(mi, n) {
    const md = MODES[mi], t = n / (NLV - 1);
    const mega = (n + 1) % 25 === 0;
    let d = lerp(md.d0, md.d1, t) + (mega ? 0.04 : 0);
    d = clamp(d, 0, 1);
    return {
      d, mega,
      layers: Math.round((5 + d * 10) * (mega ? 1.5 : 1)),
      spacing: 25 - d * 8,
      fall: 23 + d * 9,
      rFree: 3.3 - d * 2.05,
      pool: Math.max(1.55, 5 - d * 3.45),
      sp: 0.65 + d * 1.25,
    };
  }

  let level = null;
  const solidGroup = new T.Group(); scene.add(solidGroup);

  function disposeLevel() {
    if (!level) return;
    solidGroup.remove(level.group);
    level.group.traverse((o) => {
      if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose();
      if (o.material && o.material.userData && o.material.userData.own) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    });
  }

  function buildLevel(mi, n) {
    disposeLevel();
    const P = params(mi, n);
    const rnd = mulberry32(hashInt(mi * 7777 + 13, n * 31 + 5));
    const rr = (a, b) => a + rnd() * (b - a);
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const th = THEMES[themeOf(mi, n)];
    const group = new T.Group(); solidGroup.add(group);
    const L = { mi, n, P, th, group, boxes: [], plates: [], dyn: [], gems: [], height: 0, pool: null, layerYs: [], path: [] };
    const { d } = P;
    const H = 34 + P.layers * P.spacing;
    L.height = H;
    const glowC = th.glow;
    const plateMatOwn = (tex) => { const m = new T.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: T.DoubleSide }); m.userData.own = true; return m; };

    // Box-Hindernis
    let curKind = '';
    const addBox = (o, m) => {
      o.rot = o.rot || 0; o.kind = curKind;
      if (m) { m.position.set(o.cx, o.cy, o.cz); m.rotation.y = o.rot; group.add(m); o.mesh = m; }
      L.boxes.push(o); return o;
    };
    // Modell als Hindernis (Kollision = verkleinerte Hülle)
    const addProp = (kind, x, y, z, ry, s = 1) => {
      const [g, hx, hy, hz] = PROPS[kind]();
      g.scale.setScalar(s);
      return addBox({ cx: x, cy: y, cz: z, hx: hx * s * 0.86, hy: hy * s * 0.9, hz: hz * s * 0.86, rot: ry, prop: kind, r: Math.max(hx, hz) * s }, g);
    };

    // Platte mit Löchern (Masken-Platte)
    // holes: [{x,z,shape,s,rot}] in Platten-Koordinaten (Mitte = Drehpunkt)
    const addPlate = (y, size, holes, opt = {}) => {
      const N = size > 30 ? 512 : 256, px = N / size;
      const c = document.createElement('canvas'); c.width = c.height = N;
      const g = c.getContext('2d');
      const [base, acc, pat] = th.plate;
      g.fillStyle = base; g.fillRect(0, 0, N, N);
      g.fillStyle = acc; g.strokeStyle = acc;
      const cell = 2 * px;
      if (pat === 'check') { for (let yy = 0; yy < N; yy += cell) for (let xx = (yy / cell) % 2 ? 0 : cell; xx < N; xx += cell * 2) g.fillRect(xx, yy, cell, cell); }
      else if (pat === 'stripes') { g.lineWidth = cell * 0.5; for (let i = -N; i < N * 2; i += cell * 1.5) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + N, N); g.stroke(); } }
      else if (pat === 'dots') { for (let yy = cell / 2; yy < N; yy += cell) for (let xx = cell / 2; xx < N; xx += cell) { g.beginPath(); g.arc(xx, yy, cell * 0.22, 0, 7); g.fill(); } }
      else if (pat === 'grid' || pat === 'neon') { g.lineWidth = Math.max(1.5, px * 0.08); if (pat === 'neon') { g.shadowColor = acc; g.shadowBlur = 8; } for (let i = 0; i <= N; i += cell) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, N); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(N, i); g.stroke(); } g.shadowBlur = 0; }
      else if (pat === 'wood') { g.lineWidth = 2; for (let yy = 0; yy < N; yy += cell * 0.7) { g.globalAlpha = 0.5; g.beginPath(); g.moveTo(0, yy); g.lineTo(N, yy); g.stroke(); } g.globalAlpha = 1; }
      else if (pat === 'cracks') { g.lineWidth = 2; for (let i = 0; i < 30; i++) { let x = rnd() * N, yy = rnd() * N; g.beginPath(); g.moveTo(x, yy); for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * cell * 2; yy += (rnd() - 0.5) * cell * 2; g.lineTo(x, yy); } g.globalAlpha = 0.6; g.stroke(); } g.globalAlpha = 1; }
      // Rand-Leuchten, dann Löcher ausschneiden
      const toPx = (h) => [(h.x / size + 0.5) * N, (h.z / size + 0.5) * N];
      for (const pass of ['rim', 'cut']) {
        for (const h of holes) {
          const [cx, cy] = toPx(h);
          g.save(); g.translate(cx, cy); g.rotate(h.rot || 0);
          if (h.shape.emoji) {
            const fs = h.s * 2.3 * px;
            g.font = `${fs}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
            if (pass === 'rim') { g.shadowColor = h.fake ? '#ff2244' : glowC; g.shadowBlur = px * 0.5; for (let k = 0; k < 4; k++) g.fillText(h.shape.emoji, 0, fs * 0.04); g.shadowBlur = 0; }
            else { g.globalCompositeOperation = 'destination-out'; g.fillText(h.shape.emoji, 0, fs * 0.04); g.beginPath(); g.arc(0, 0, h.s * h.shape.inner * px, 0, 7); g.fill(); }
          } else {
            g.beginPath(); h.shape.path(g, h.s * px);
            if (pass === 'rim') { g.strokeStyle = h.fake ? '#ff2244' : glowC; g.lineWidth = Math.max(3, px * 0.28); g.lineJoin = 'round'; g.stroke(); }
            else { g.globalCompositeOperation = 'destination-out'; g.fill(); if (!h.fake) { g.beginPath(); g.arc(0, 0, h.s * h.shape.inner * px, 0, 7); g.fill(); } }
          }
          g.restore();
        }
      }
      // Maske aus Alpha
      const data = g.getImageData(0, 0, N, N).data;
      const mask = new Uint8Array(N * N);
      for (let i = 0; i < N * N; i++) mask[i] = data[i * 4 + 3] > 110 ? 1 : 0;
      const tex = new T.CanvasTexture(c); tex.anisotropy = 4;
      const m = new T.Mesh(new T.PlaneGeometry(size, size), plateMatOwn(tex)); m.rotation.x = -Math.PI / 2;
      const holder = new T.Group(); holder.add(m);
      // dünne Unterseite (gleiche Maske, dunkler)
      const m2 = new T.Mesh(m.geometry, (() => { const mm = new T.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: T.DoubleSide, color: '#777' }); mm.userData.own = true; return mm; })());
      m2.rotation.x = -Math.PI / 2; m2.position.y = -0.4; holder.add(m2);
      holder.position.set(opt.cx || 0, y, opt.cz || 0);
      group.add(holder);
      const pl = { y, size, N, mask, cx: opt.cx || 0, cz: opt.cz || 0, rot: 0, spin: opt.spin || 0, holder, top: 0.15, bot: -0.55 };
      L.plates.push(pl);
      return pl;
    };

    // Sicherer Pfad: p ist der Punkt, an dem ein Durchkommen garantiert frei ist
    const lim = (r) => S - r - 0.5;
    const stepFrom = (p, reach, r) => {
      for (let k = 0; k < 30; k++) {
        const a = rnd() * Math.PI * 2, dd = Math.sqrt(rnd()) * reach;
        const x = p.x + Math.cos(a) * dd, z = p.z + Math.sin(a) * dd;
        if (Math.abs(x) < lim(r) && Math.abs(z) < lim(r)) return { x, z };
      }
      return { x: clamp(p.x, -lim(r), lim(r)) * 0.6, z: clamp(p.z, -lim(r), lim(r)) * 0.6 };
    };
    const holeShape = () => (rnd() < 0.3 + d * 0.2 ? emojiShape(pick(th.holes)) : SHAPES[pick(SHAPE_KEYS)]);
    const sizeFor = (sh, r) => r / sh.inner;
    const freeOf = (x, z, p, need) => Math.hypot(x - p.x, z - p.z) > need;

    // ---- Bausteine (alle lassen eine Scheibe mit Radius r um p jederzeit frei) ----
    const B = {
      plate(y, p, r) {
        const holes = [];
        const sh = holeShape();
        holes.push({ x: p.x, z: p.z, shape: sh, s: sizeFor(sh, r), rot: sh.emoji ? 0 : rnd() * 6.28 });
        const decoys = Math.max(0, Math.round(rr(0, 4 - d * 3.5)));
        for (let i = 0; i < decoys; i++) {
          const sh2 = holeShape(), s2 = sizeFor(sh2, r * rr(0.9, 1.3));
          const x = rr(-S + s2, S - s2), z = rr(-S + s2, S - s2);
          if (!freeOf(x, z, p, s2 + r * 2.4 + 1)) continue;
          holes.push({ x, z, shape: sh2, s: s2, rot: rnd() * 6.28 });
        }
        // Fallen: winzige Löcher, durch die man nicht passt (ab Hard)
        if (d > 0.4) {
          const fakes = Math.round(rr(0, 2 + d * 5));
          for (let i = 0; i < fakes; i++) {
            const x = rr(-S + 1, S - 1), z = rr(-S + 1, S - 1);
            if (!freeOf(x, z, p, r * 1.6 + 1.2)) continue;
            holes.push({ x, z, shape: SHAPES[pick(['kreis', 'stern', 'quadrat'])], s: rr(0.2, 0.36), rot: rnd() * 6, fake: true });
          }
        }
        addPlate(y, S * 2, holes);
      },
      rotPlate(y, p, r, rho) {
        const sh = holeShape(), s = sizeFor(sh, r);
        const holes = [{ x: rho, z: 0, shape: sh, s, rot: 0 }];
        if (d < 0.75 && rnd() < 0.6) holes.push({ x: -rho, z: 0, shape: sh, s, rot: Math.PI });
        const size = Math.ceil((Math.hypot(p.x, p.z) + S * 1.45) * 2);
        const pl = addPlate(y, size, holes, { cx: p.x, cz: p.z, spin: (rnd() < 0.5 ? -1 : 1) * Math.min(rr(0.35, 0.55) * P.sp, 4.2 / Math.max(rho, 1)) });
        pl.rot = rnd() * 6.28;
      },
      staircase(y, p, r, q) { // 3 Platten kurz hintereinander, Löcher leicht versetzt
        const pts = [p];
        for (let i = 1; i < 3; i++) { const prev = pts[i - 1]; pts.push({ x: clamp(prev.x + rr(-1, 1) * (1 - d * 0.4), -lim(r), lim(r)), z: clamp(prev.z + rr(-1, 1) * (1 - d * 0.4), -lim(r), lim(r)) }); }
        const sh = holeShape(); const s = sizeFor(sh, r);
        pts.forEach((pt, i) => { addPlate(y - i * 3.2, S * 2, [{ x: pt.x, z: pt.z, shape: sh, s, rot: sh.emoji ? 0 : i * 0.5 }]); L.path.push({ x: pt.x, z: pt.z, y: y - i * 3.2, type: 'staircase', rho: 0, pl: null }); });
        q.x = pts[2].x; q.z = pts[2].z;
      },
      spinner(y, p, r) {
        // Mittelpunkt weit genug weg von p
        let c = null;
        for (let k = 0; k < 40 && !c; k++) { const x = rr(-6, 6), z = rr(-6, 6); if (Math.hypot(x - p.x, z - p.z) > r + 5) c = { x, z }; }
        if (!c) return false;
        const L2 = Math.hypot(c.x - p.x, c.z - p.z) - r - 0.6;
        const arms = d > 0.5 && rnd() < 0.5 ? 3 : 2;
        const spd = (rnd() < 0.5 ? -1 : 1) * rr(0.6, 1.0) * P.sp;
        const hub = PROPS[pick(th.props)]()[0]; hub.scale.setScalar(0.8); hub.position.set(c.x, y + 0.6, c.z); group.add(hub);
        for (let i = 0; i < arms; i++) {
          const base = (i * Math.PI) / arms;
          const m = grp(box(L2 * 2, 0.7, 0.8, th.plate[0]), box(L2 * 2, 0.2, 0.3, glowC, 0, 0.42, 0, glow(glowC, 0.6)));
          const o = addBox({ cx: c.x, cy: y, cz: c.z, hx: L2, hy: 0.35, hz: 0.4, rot: base }, m);
          L.dyn.push((t) => { o.rot = base + t * spd; m.rotation.y = o.rot; hub.rotation.y = o.rot; });
        }
        return true;
      },
      doors(y, p, r) {
        const ax = rnd() < 0.5 ? 'x' : 'z';
        const gc = ax === 'x' ? p.x : p.z;
        const spd = rr(0.7, 1.2) * P.sp, ph = rnd() * 6;
        const extra = rr(2, 5);
        const mk = (side) => {
          const m = grp(box(1, 1, 1, th.plate[0]), box(1.02, 0.2, 1.02, glowC, 0, 0.45, 0, glow(glowC, 0.4)));
          const o = addBox({ cx: 0, cy: y, cz: 0, hx: 1, hy: 0.6, hz: S }, m);
          L.dyn.push((t) => {
            const gap = r + 0.1 + extra * (0.5 + 0.5 * Math.sin(t * spd + ph));
            const inner = gc + side * gap, outer = side * (S + 0.2);
            const c = (inner + outer) / 2, h = Math.abs(outer - inner) / 2;
            if (ax === 'x') { o.cx = c; o.cz = 0; o.hx = h; o.hz = S; m.scale.set(h * 2, 1.2, S * 2); }
            else { o.cz = c; o.cx = 0; o.hz = h; o.hx = S; m.scale.set(S * 2, 1.2, h * 2); }
            m.position.set(o.cx, y, o.cz);
          });
        };
        mk(-1); mk(1);
        // Querbalken, damit man nicht seitlich vorbei kann
        return true;
      },
      lasers(y, p, r) {
        const n = Math.round(rr(3, 5 + d * 5));
        for (let i = 0; i < n; i++) {
          const along = rnd() < 0.5 ? 'x' : 'z';
          let off = 0, ok = false;
          for (let k = 0; k < 20 && !ok; k++) { off = rr(-S + 0.8, S - 0.8); ok = Math.abs(off - (along === 'x' ? p.z : p.x)) > r + 0.3; }
          if (!ok) continue;
          const yy = y - rr(0, 2.5);
          const blink = d > 0.35 && rnd() < 0.5;
          const mat = new T.MeshBasicMaterial({ color: '#ff1133', transparent: true, opacity: 0.95 }); mat.userData.own = true;
          const m = new T.Mesh(geo('laser', () => new T.CylinderGeometry(0.08, 0.08, 1, 6)), mat);
          if (along === 'x') m.rotation.z = Math.PI / 2; else m.rotation.x = Math.PI / 2;
          m.scale.y = S * 2;
          const o = { cx: along === 'x' ? 0 : off, cy: yy, cz: along === 'x' ? off : 0, hx: along === 'x' ? S : 0.1, hy: 0.1, hz: along === 'x' ? 0.1 : S };
          o.kind = curKind; m.position.set(o.cx, yy, o.cz); group.add(m); L.boxes.push(o);
          const em = box(0.6, 0.6, 0.6, '#343a40', along === 'x' ? -S + 0.3 : off, yy, along === 'x' ? off : -S + 0.3); group.add(em);
          const em2 = em.clone(); em2.position.set(along === 'x' ? S - 0.3 : off, yy, along === 'x' ? off : S - 0.3); group.add(em2);
          if (blink) {
            const per = rr(1.4, 2.4) / P.sp, ph = rnd() * per;
            L.dyn.push((t) => {
              const k = ((t + ph) % per) / per; // 0..1
              o.off = k > 0.55;
              mat.opacity = o.off ? 0.08 : k > 0.45 ? 0.4 + 0.5 * Math.round((t * 20) % 1) : 0.95;
            });
          }
        }
        return true;
      },
      bars(y, p, r) {
        const n = 1 + Math.round(rnd() * (d > 0.6 ? 1.6 : 0.8));
        for (let i = 0; i < n; i++) {
          const ax = rnd() < 0.5 ? 'x' : 'z', yy = y - i * 2.2;
          const spd = Math.min(rr(0.35, 0.6) * P.sp, 0.8), ph = rnd() * 6, amp = S - 1;
          const m = grp(box(S * 2, 0.8, 0.9, glowC, 0, 0, 0, glow(glowC, 0.35)), box(S * 2, 0.15, 0.95, '#212529', 0, 0, 0));
          const o = addBox({ cx: 0, cy: yy, cz: 0, hx: ax === 'x' ? S : 0.45, hy: 0.4, hz: ax === 'x' ? 0.45 : S }, m);
          if (ax === 'z') m.rotation.y = Math.PI / 2;
          L.dyn.push((t) => { const v = Math.sin(t * spd + ph) * amp; if (ax === 'x') o.cz = v; else o.cx = v; m.position.set(o.cx, yy, o.cz); });
        }
        return true;
      },
      field(y, p, r) {
        const n = Math.round(rr(5, 9 + d * 8));
        let placed = 0;
        for (let i = 0; i < n * 4 && placed < n; i++) {
          const kind = pick(th.props), s = rr(0.9, 1.5);
          const [g0, hx, , hz] = PROPS[kind](); void g0;
          const rad = Math.max(hx, hz) * s;
          const x = rr(-S + 1, S - 1), z = rr(-S + 1, S - 1);
          if (!freeOf(x, z, p, rad + r + 0.4)) continue;
          if (L.boxes.some((b) => b.prop && Math.abs(b.cy - y) < 4 && Math.hypot(b.cx - x, b.cz - z) < b.r + rad)) continue;
          addProp(kind, x, y - rr(0, 3), z, rnd() * 6.28, s); placed++;
        }
        return placed > 0;
      },
      movers(y, p, r) { // Modelle, die hin und her fliegen (an p vorbei)
        const n = Math.round(rr(2, 3 + d * 3));
        for (let i = 0; i < n; i++) {
          const kind = pick(th.props), s = rr(1, 1.4);
          const [g, hx, hy, hz] = PROPS[kind](); g.scale.setScalar(s);
          const rad = Math.max(hx, hz) * s * 0.86;
          const ax = rnd() < 0.5 ? 'x' : 'z';
          let off = 0, ok = false;
          for (let k = 0; k < 20 && !ok; k++) { off = rr(-S + rad, S - rad); ok = Math.abs(off - (ax === 'x' ? p.z : p.x)) > rad + r + 0.3; }
          if (!ok) continue;
          const yy = y - rr(0, 3), spd = Math.min(rr(0.5, 1) * P.sp, 1.1), ph = rnd() * 6, amp = S - rad;
          const o = addBox({ cx: 0, cy: yy, cz: 0, hx: rad, hy: hy * s * 0.9, hz: rad }, g);
          L.dyn.push((t) => { const v = Math.sin(t * spd + ph) * amp; if (ax === 'x') { o.cx = v; o.cz = off; } else { o.cz = v; o.cx = off; } g.position.set(o.cx, yy, o.cz); g.rotation.y = t * 0.8 + ph; });
        }
        return true;
      },
      orbit(y, p, r) {
        const n = Math.round(rr(2, 4));
        const kind = pick(th.props);
        const spd = (rnd() < 0.5 ? -1 : 1) * rr(0.8, 1.4) * P.sp;
        for (let i = 0; i < n; i++) {
          const s = rr(0.9, 1.2);
          const [g, hx, hy, hz] = PROPS[kind](); g.scale.setScalar(s);
          const rad = Math.max(hx, hz) * s * 0.86;
          const rho = r + rad + 0.5 + rr(0, 2);
          const ph = (i / n) * Math.PI * 2;
          const o = addBox({ cx: 0, cy: y, cz: 0, hx: rad, hy: hy * s * 0.9, hz: rad }, g);
          L.dyn.push((t) => { const a = t * spd + ph; o.cx = p.x + Math.cos(a) * rho; o.cz = p.z + Math.sin(a) * rho; g.position.set(o.cx, y, o.cz); g.rotation.y = -a; });
        }
        return true;
      },
      crushers(y, p, r) { // dicke Blöcke von beiden Seiten, mit Stacheln
        const ax = rnd() < 0.5 ? 'x' : 'z';
        const gc = ax === 'x' ? p.x : p.z;
        const spd = rr(1, 1.6) * P.sp, ph = rnd() * 6;
        for (const side of [-1, 1]) {
          const m = grp(box(1, 1, 1, '#495057'));
          const spikes = new T.Group();
          for (let k = -5; k <= 5; k++) { const c2 = cone(0.35, 0.8, '#ced4da', 0, 0, k * 2, 6); c2.rotation.z = side > 0 ? Math.PI / 2 : -Math.PI / 2; spikes.add(c2); }
          group.add(spikes);
          const o = addBox({ cx: 0, cy: y, cz: 0, hx: 1, hy: 1.5, hz: S }, m);
          L.dyn.push((t) => {
            const gap = r + 0.4 + 2.5 * (0.5 + 0.5 * Math.sin(t * spd + ph));
            const inner = gc + side * gap, outer = side * (S + 0.2);
            const c = (inner + outer) / 2, h = Math.abs(outer - inner) / 2;
            if (ax === 'x') { o.cx = c; o.cz = 0; o.hx = h; o.hz = S; m.scale.set(h * 2, 3, S * 2); spikes.position.set(inner - side * 0.1, y, 0); spikes.rotation.y = 0; }
            else { o.cz = c; o.cx = 0; o.hz = h; o.hx = S; m.scale.set(S * 2, 3, h * 2); spikes.position.set(0, y, inner - side * 0.1); spikes.rotation.y = -Math.PI / 2; }
            m.position.set(o.cx, y, o.cz);
          });
        }
        return true;
      },
    };

    // ---- Schicht für Schicht ----
    const types = [
      ['plate', 4], ['field', d < 0.25 ? 3 : 1.5], ['spinner', d > 0.08 ? 2 : 0], ['bars', d > 0.12 ? 1.4 : 0],
      ['doors', d > 0.2 ? 1.8 : 0], ['rotPlate', d > 0.24 ? 2 : 0], ['lasers', d > 0.28 ? 2 : 0], ['movers', d > 0.3 ? 1.8 : 0],
      ['orbit', d > 0.32 ? 1.4 : 0], ['staircase', d > 0.42 ? 1.3 : 0], ['crushers', d > 0.5 ? 1.5 : 0],
    ];
    const tot = types.reduce((a, b) => a + b[1], 0);
    const pickType = () => { let v = rnd() * tot; for (const [k, w] of types) { v -= w; if (v <= 0) return k; } return 'plate'; };
    // Nur Platten blockieren den ganzen Schacht; damit es ein echter Dropper ist, ist jede 2. Schicht mindestens eine Platte
    let p = { x: 0, z: 0 }, slack = 0, last = '';
    const r = P.rFree;
    const reachBase = MOVE * ((P.spacing - 2) / P.fall) * 0.72;
    for (let k = 0; k < P.layers; k++) {
      const y = H - 20 - k * P.spacing;
      L.layerYs.push(y);
      let type = pickType();
      if (type === last && type !== 'plate') type = 'plate';
      if (k === 0) type = d < 0.3 ? 'plate' : type;
      if (type === 'staircase' && k === P.layers - 1) type = 'plate';
      let rho = 0;
      if (type === 'rotPlate') rho = rnd() < 0.3 ? 0 : rr(1.2, Math.min(4, 1 + d * 4));
      const reach = Math.max(2, reachBase - slack - rho);
      const q = stepFrom(p, reach, r + rho);
      let ok = true; curKind = type;
      if (type === 'plate') B.plate(y, q, r);
      else if (type === 'rotPlate') B.rotPlate(y, q, r, rho);
      else if (type === 'staircase') B.staircase(y, q, r, q);
      else ok = B[type](y, q, r);
      if (ok === false) B.plate(y, q, r);
      // Kombi: auf höheren Stufen kommt eine zweite Gefahr dazu
      if (d > 0.55 && rnd() < (d - 0.45) * 0.9 && ['plate', 'field', 'lasers'].includes(type)) {
        const extra = pick(['lasers', 'orbit', 'bars', 'movers', 'field']);
        if (extra !== type) { curKind = 'x-' + extra; B[extra](y - 3.5, q, r); }
      }
      slack = rho; if (type !== 'staircase') L.path.push({ x: q.x, z: q.z, y, type, rho: type === 'rotPlate' ? rho : 0, pl: type === 'rotPlate' ? L.plates[L.plates.length - 1] : null });
      last = type; p = q;
    }
    // Ziel-Becken
    const qPool = stepFrom(p, Math.max(2, reachBase - slack), P.pool + 0.5);
    const pool = { x: qPool.x, z: qPool.z, hw: P.pool, move: d > 0.82 && rnd() < 0.45 ? { amp: Math.min(3, lim(P.pool) - Math.abs(qPool.x)), spd: 0.5 + d * 0.3 } : null, bx: qPool.x };
    if (pool.move && pool.move.amp < 0.8) pool.move = null;
    L.pool = pool;

    // ---- Schacht ----
    const wallH = H + 50;
    const wt = wallTex(th).clone(); wt.needsUpdate = true; wt.repeat.set(3, wallH / 8);
    const wm = new T.MeshLambertMaterial({ map: wt, side: T.BackSide }); wm.userData.own = true;
    const shaft = new T.Mesh(new T.BoxGeometry(S * 2, wallH, S * 2), wm); shaft.position.y = wallH / 2 - 6; group.add(shaft);
    // Leuchtstreifen
    const ringMat = new T.MeshBasicMaterial({ color: glowC });
    for (let y = 12; y < H + 20; y += 16) {
      for (const [x, z, w, dd] of [[0, -S + 0.08, S * 2, 0.16], [0, S - 0.08, S * 2, 0.16], [-S + 0.08, 0, 0.16, S * 2], [S - 0.08, 0, 0.16, S * 2]]) {
        const m = new T.Mesh(geo('ring' + w + dd, () => new T.BoxGeometry(w, 0.3, dd)), ringMat); m.position.set(x, y, z); group.add(m);
      }
    }
    ringMat.userData.own = true;
    // Deko an den Wänden (keine Kollision): Modelle kleben an der Wand
    const decoN = Math.floor(H / 9);
    for (let i = 0; i < decoN; i++) {
      const [g] = PROPS[pick(th.props)]();
      const side = Math.floor(rnd() * 4), t2 = rr(-S + 2, S - 2), y = rr(8, H + 10);
      g.scale.setScalar(0.55);
      if (side === 0) { g.position.set(t2, y, -S + 0.5); g.rotation.set(Math.PI / 2, 0, rnd() * 6); }
      else if (side === 1) { g.position.set(t2, y, S - 0.5); g.rotation.set(-Math.PI / 2, 0, rnd() * 6); }
      else if (side === 2) { g.position.set(-S + 0.5, y, t2); g.rotation.set(0, 0, -Math.PI / 2); g.rotateY(rnd() * 6); }
      else { g.position.set(S - 0.5, y, t2); g.rotation.set(0, 0, Math.PI / 2); g.rotateY(rnd() * 6); }
      group.add(g);
    }
    // Startplattform-Rahmen oben
    const lip = new T.Mesh(new T.BoxGeometry(S * 2, 0.5, 2), M('#212529')); lip.position.set(0, H + 4, -S + 1); group.add(lip);
    // Boden + Becken
    const floor = new T.Mesh(new T.BoxGeometry(S * 2, 1, S * 2), M(th.plate[1])); floor.position.y = -0.5; group.add(floor);
    for (let i = 0; i < 6; i++) {
      const [g] = PROPS[pick(th.props)]();
      const x = rr(-S + 2, S - 2), z = rr(-S + 2, S - 2);
      if (Math.abs(x - pool.x) < pool.hw + 3 && Math.abs(z - pool.z) < pool.hw + 3) continue;
      g.position.set(x, 0.6, z); g.rotation.y = rnd() * 6; group.add(g);
    }
    const water = new T.Mesh(new T.PlaneGeometry(pool.hw * 2, pool.hw * 2), new T.MeshBasicMaterial({ color: '#1fa2ff' }));
    water.rotation.x = -Math.PI / 2; water.position.set(pool.x, 0.06, pool.z); water.material.userData.own = true;
    const rim = new T.Mesh(new T.BoxGeometry(pool.hw * 2 + 0.7, 0.35, pool.hw * 2 + 0.7), M('#f8f9fa')); rim.position.set(pool.x, -0.06, pool.z);
    const beamM = new T.MeshBasicMaterial({ color: '#4dd4ff', transparent: true, opacity: 0.1, depthWrite: false }); beamM.userData.own = true;
    const beam = new T.Mesh(new T.BoxGeometry(pool.hw * 2, 26, pool.hw * 2), beamM); beam.position.set(pool.x, 13, pool.z);
    group.add(water, rim, beam);
    L.poolMeshes = [water, rim, beam];

    // Hintergrund / Nebel
    scene.fog.color.set(th.bg); scene.background.set(th.bg);
    scene.fog.far = 60 + 60 * (th.light || 1);
    hemi.intensity = 0.55 + 0.25 * (th.light || 1);
    level = L;
    return L;
  }

  // ---------- Kollision ----------
  function hitBox(o, px, py, pz, r) {
    if (o.off) return false;
    const dy = py - o.cy;
    if (Math.abs(dy) > o.hy + r) return false;
    let dx = px - o.cx, dz = pz - o.cz;
    if (o.rot) { const c = Math.cos(o.rot), s = Math.sin(o.rot); const lx = dx * c - dz * s, lz = dx * s + dz * c; dx = lx; dz = lz; }
    const qx = clamp(dx, -o.hx, o.hx), qy = clamp(dy, -o.hy, o.hy), qz = clamp(dz, -o.hz, o.hz);
    const ex = dx - qx, ey = dy - qy, ez = dz - qz;
    return ex * ex + ey * ey + ez * ez < r * r;
  }
  const SAMPLE = [[0, 0]].concat(Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6) * R * 0.92, Math.sin(i * Math.PI / 6) * R * 0.92]));
  function hitPlate(pl, px, py, pz) {
    const dy = py - pl.y;
    if (dy > pl.top + R || dy < pl.bot - R) return false;
    const c = Math.cos(pl.rot), s = Math.sin(pl.rot);
    for (const [ox, oz] of SAMPLE) {
      const dx = px + ox - pl.cx, dz = pz + oz - pl.cz;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      const u = Math.floor((lx / pl.size + 0.5) * pl.N), v = Math.floor((lz / pl.size + 0.5) * pl.N);
      if (u < 0 || v < 0 || u >= pl.N || v >= pl.N) return true;
      if (pl.mask[v * pl.N + u]) return true;
    }
    return false;
  }

  // ---------- Spieler: eigener Charakter aus „Viktors Apokalypse“ (alle Skins frei) ----------
  const CHAR_KEY = 'freifall-char';
  const player = new T.Group(); scene.add(player);
  const yawG = new T.Group(); yawG.rotation.y = Math.PI; player.add(yawG);
  const poseG = new T.Group(); poseG.rotation.x = Math.PI / 2; yawG.add(poseG);
  let rig = null, rigAnim = 0;
  function buildPlayer() {
    if (rig) poseG.remove(rig.root);
    if (!window.CP) return;
    rig = CP.build(CP.load(CHAR_KEY));
    CP.anim(rig, { mode: 'walk', phase: 0, speed: 0 });
    const b = new T.Box3().setFromObject(rig.root), h = Math.max(0.8, b.max.y - b.min.y), w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    const sc = Math.min(1.25 / h, 1.5 / Math.max(0.5, w));
    rig.root.scale.setScalar(sc);
    rig.root.position.set(0, -((b.max.y + b.min.y) / 2) * sc, 0);
    poseG.add(rig.root);
  }
  // Fallschirmspringer-Haltung: Arme und Beine gespreizt, flattern im Wind
  function posePlayer(t, dt, wind) {
    if (!rig) return;
    rigAnim += dt;
    CP.anim(rig, { mode: 'walk', phase: 0, speed: 0 });
    const A = rig.arms || [], Lg = rig.legs || [], f = Math.sin(t * 13) * 0.12 * (0.4 + wind);
    A.forEach((a, i) => { const s = i ? 1 : -1; a.arm.rotation.set(-0.25, 0, s * (1.35 + f)); a.elbow.rotation.set(-0.55 - f, 0, 0); });
    Lg.forEach((l, i) => { const s = i ? 1 : -1; l.leg.rotation.set(0.15, 0, s * (0.32 + f * 0.6)); l.knee.rotation.set(0.75 + f, 0, 0); });
    if (rig.neck) rig.neck.rotation.x = -0.5;
    CP.fx(rig, dt);
  }

  // ---------- Spuren (Shop + Adventskalender) ----------
  const TRAILS = [
    { id: '', name: 'Keine', icon: '🚫', price: 0 },
    { id: 'wind', name: 'Windstreifen', icon: '💨', price: 0, cols: ['#ffffff', '#cfe8ff'] },
    { id: 'feuer', name: 'Feuer', icon: '🔥', price: 150, cols: ['#ff4d00', '#ffb000', '#ffe066'] },
    { id: 'blasen', name: 'Blasen', icon: '🫧', price: 250, emo: '🫧' },
    { id: 'neon', name: 'Neon', icon: '⚡', price: 400, cols: ['#00f5ff', '#ff00e6', '#39ff14'] },
    { id: 'herzen', name: 'Herzen', icon: '💖', price: 600, emo: '💖' },
    { id: 'regenbogen', name: 'Regenbogen', icon: '🌈', price: 900, cols: ['#ff3b3b', '#ff9f1c', '#ffe600', '#2ee86a', '#2ec6ff', '#7b5cff'] },
    { id: 'geld', name: 'Geldregen', icon: '💸', price: 1500, emo: '💸' },
    { id: 'walross', name: 'Walross-Spur', icon: '🦭', price: 2500, emo: '🦭' },
    // nur aus dem Adventskalender
    { id: 'schnee', name: 'Schneeflocken', icon: '❄️', adv: true, emo: '❄️' },
    { id: 'kekse', name: 'Plätzchen', icon: '🍪', adv: true, emo: '🍪' },
    { id: 'geschenke', name: 'Geschenke', icon: '🎁', adv: true, emo: '🎁' },
    { id: 'glocken', name: 'Glöckchen', icon: '🔔', adv: true, emo: '🔔' },
    { id: 'nordlicht', name: 'Nordlicht', icon: '🌌', adv: true, cols: ['#3dff9a', '#2ee8ff', '#a66bff'] },
    { id: 'goldstern', name: 'Goldener Weihnachtsstern', icon: '🌟', adv: true, emo: '🌟', cols: ['#ffd700', '#fff3a0'] }
  ];
  const trailOf = (id) => TRAILS.find((x) => x.id === id) || TRAILS[0];
  const emoTex = {};
  function emoMat(e) {
    if (!emoTex[e]) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.font = '52px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 32, 36); emoTex[e] = new T.CanvasTexture(c); }
    return emoTex[e];
  }
  const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const TP = [];
  for (let i = 0; i < 70; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ color: '#fff', transparent: true, depthWrite: false })); sp.visible = false; scene.add(sp); TP.push({ sp, t: 0, life: 1 }); }
  let tpI = 0, tpAcc = 0;
  function updTrail(dt, on) {
    const tr = trailOf(save.trail);
    if (on && tr.id) {
      tpAcc += dt * (tr.emo ? 22 : 45);
      while (tpAcc > 1) {
        tpAcc--;
        const q = TP[tpI = (tpI + 1) % TP.length], m = q.sp.material;
        const useEmo = tr.emo && (!tr.cols || Math.random() < 0.6);
        m.map = useEmo ? emoMat(tr.emo) : dotTex; m.color.set(useEmo ? '#ffffff' : tr.cols[Math.floor(Math.random() * tr.cols.length)]); m.needsUpdate = true;
        q.sp.position.set(p.x + (Math.random() - 0.5) * 0.9, p.y + 0.4 + Math.random() * 0.4, p.z + (Math.random() - 0.5) * 0.9);
        q.t = 0; q.life = useEmo ? 1.1 : 0.7; q.s = useEmo ? 0.55 : 0.35 + Math.random() * 0.25; q.sp.visible = true;
      }
    }
    for (const q of TP) {
      if (!q.sp.visible) continue;
      q.t += dt; const k = q.t / q.life;
      if (k >= 1) { q.sp.visible = false; continue; }
      q.sp.material.opacity = 1 - k; q.sp.scale.setScalar(q.s * (1 - k * 0.4));
    }
  }

  // ---------- Spielstand ----------
  const SAVE_KEY = 'freifall-v2';
  const save = Object.assign({ done: [0, 0, 0], best: [{}, {}, {}], mode: 0, deaths: 0, coins: 0, trails: ['', 'wind'], trail: 'wind' }, store.get(SAVE_KEY, null) || {});
  delete save.stars; delete save.skin;
  if (!Array.isArray(save.trails)) save.trails = ['', 'wind'];
  const modeOpen = (mi) => mi === 0 || (mi === 1 && save.done[0] >= NLV) || (mi === 2 && save.done[0] >= NLV && save.done[1] >= NLV);
  const persist = () => store.set(SAVE_KEY, save);
  const COIN = [5, 8, 12];
  function showCoins() { for (const id of ['coinH', 'coinM', 'coinS']) { const e = $(id); if (e) e.textContent = '🪙 ' + save.coins; } }
  function addCoins(n) { save.coins += n; persist(); showCoins(); }

  // ---------- Zustand ----------
  const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  let state = 'menu', stateT = 0, levelT = 0, runT = 0, deaths = 0, playing = false;
  let curMode = save.mode || 0, cur = 0;
  if (!modeOpen(curMode)) curMode = 0;
  let page = Math.floor(Math.min(save.done[curMode], NLV - 1) / 50);

  function resetPlayer() {
    Object.assign(p, { x: 0, y: level.height + 6, z: 0, vx: 0, vy: 0, vz: 0 });
    player.visible = true; player.scale.setScalar(1);
  }
  function startLevel(mi, n, quick) {
    curMode = mi; cur = n;
    buildLevel(mi, n);
    resetPlayer();
    levelT = 0; runT = 0; deaths = 0;
    state = 'ready'; stateT = quick ? 0.7 : 1.1;
    const P = level.P;
    setBig(`${P.mega ? '🔥 MEGA 🔥<br>' : ''}STAGE ${n + 1}<small>${level.th.name}</small>`, true);
    updateHud();
  }
  function restartLevel() {
    resetPlayer(); levelT = 0; runT = 0;
    state = 'ready'; stateT = 0.35; setBig(''); updateHud();
  }
  function setBig(html, pop) { const b = $('big'); b.innerHTML = html; if (pop) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } }
  function flash(blue) {
    const f = $('flash'); f.classList.toggle('blue', !!blue); f.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on')));
  }
  function die() {
    state = 'dead'; stateT = 0.6; deaths++; save.deaths = (save.deaths || 0) + 1;
    flash(false); burst(0.35, 400, 0.6); setBig('<span class="bad">' + ['OOF! 💥', 'Daneben!', 'Autsch!', 'Nochmal!'][deaths % 4] + '</span>', true); setWind(0);
    spawnBits(p.x, p.y, p.z, '#ff6b6b');
    player.visible = false;
    updateHud();
  }
  function win() {
    // Unten angekommen = sofort das nächste Level
    state = 'won'; stateT = 0.55;
    flash(true); burst(0.5, 2000, 0.4); setWind(0);
    const b = save.best[curMode][cur];
    if (!b || runT < b) save.best[curMode][cur] = Math.round(runT * 10) / 10;
    if (cur + 1 > save.done[curMode]) save.done[curMode] = cur + 1;
    const c = COIN[curMode] * (level.P.mega ? 3 : 1); addCoins(c);
    persist();
    spawnBits(p.x, 0.4, p.z, '#4dd4ff', 30);
    setBig(`<span class="ok">✔ STAGE ${cur + 1}</span><small>+${c} 🪙</small>`, true);
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.15), i * 70));
  }
  const fmt = (t) => t.toFixed(1).replace('.', ',') + ' s';
  function updateHud() {
    if (!level) return;
    const md = MODES[curMode];
    $('modeH').textContent = md.name.toUpperCase(); $('modeH').style.color = md.col;
    $('lvl').textContent = `STAGE ${cur + 1}`;
    $('world').textContent = level.th.name + (level.P.mega ? ' · MEGA' : '');
    $('deaths').textContent = `💀 ${deaths}`;
    showCoins();
  }


  // Splitter
  const bits = [];
  function spawnBits(x, y, z, c, n = 24) {
    for (let i = 0; i < n; i++) {
      const m = box(0.18, 0.18, 0.18, c, x, y, z); scene.add(m);
      bits.push({ m, vx: (Math.random() - 0.5) * 10, vy: Math.random() * 8 + 2, vz: (Math.random() - 0.5) * 10, t: 1.2 });
    }
  }
  function updBits(dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.t -= dt; b.vy -= 18 * dt;
      b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; b.m.rotation.x += dt * 6;
      if (b.t <= 0) { scene.remove(b.m); bits.splice(i, 1); }
    }
  }

  // ---------- Eingabe ----------
  const keys = {};
  const botIn = { x: 0, z: 0 };
  const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Escape' && playing) pause();
    if (e.code === 'KeyR' && playing && state === 'fall') { restartLevel(); }
    if (playing && e.code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  canvas.addEventListener('pointerdown', (e) => {
    if (!playing || joy.id !== null) return;
    joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0;
    if (e.pointerType !== 'mouse') { const j = $('joy'); j.style.display = 'block'; j.style.left = e.clientX + 'px'; j.style.top = e.clientY + 'px'; $('knob').style.transform = ''; }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
    const len = Math.hypot(dx, dy), max = 50;
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    joy.x = dx / max; joy.y = dy / max;
    $('knob').style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const endJoy = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; $('joy').style.display = 'none'; };
  canvas.addEventListener('pointerup', endJoy);
  canvas.addEventListener('pointercancel', endJoy);
  $('tMenu').addEventListener('click', pause);
  $('tSkip').addEventListener('click', () => { if (playing && (state === 'fall' || state === 'ready')) restartLevel(); });

  // ---------- Menü (Roblox-Stil) ----------
  const openP = (id) => { for (const x of ['lvlPanel', 'shopPanel']) $(x).classList.toggle('hidden', x !== id); };
  document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => { $(b.dataset.close).classList.add('hidden'); beep(500, 0.05); }; });
  function renderMenu() {
    const mb = $('modes'); mb.textContent = '';
    MODES.forEach((md, i) => {
      const b = document.createElement('button');
      b.className = 'rbtn modeBtn' + (i === curMode ? ' sel' : '') + (modeOpen(i) ? '' : ' lock');
      b.style.setProperty('--c', md.col);
      b.innerHTML = `${modeOpen(i) ? '' : '🔒 '}${md.name}<small>${save.done[i]} / ${NLV}</small><div class="bar"><i style="width:${save.done[i] / NLV * 100}%"></i></div>`;
      b.onclick = () => {
        if (!modeOpen(i)) { $('playInfo').textContent = i === 1 ? '🔒 Erst alle 1000 Normal-Level schaffen!' : '🔒 Erst Normal UND Hard komplett schaffen!'; beep(200, 0.15); return; }
        curMode = i; save.mode = i; persist(); page = Math.floor(Math.min(save.done[i], NLV - 1) / 50); beep(700, 0.05); renderMenu();
      };
      mb.appendChild(b);
    });
    const nx = Math.min(save.done[curMode], NLV - 1);
    const resume = $('playBtn').dataset.resume === '1' && level && state !== 'menu' && level.mi === curMode;
    $('playBtn').textContent = resume ? '▶ WEITER' : '▶ SPIELEN';
    $('playInfo').textContent = resume ? `Stage ${cur + 1} · ${level.th.name}` : save.done[curMode] >= NLV ? '✅ Alle 1000 geschafft!' : `Stage ${nx + 1} · ${THEMES[themeOf(curMode, nx)].name}`;
    showCoins(); renderLevels(); renderShop();
  }
  function renderLevels() {
    $('pgLbl').textContent = `${page * 50 + 1} – ${page * 50 + 50}`;
    $('pgPrev').disabled = page <= 0; $('pgNext').disabled = page >= NLV / 50 - 1;
    const box2 = $('levels'); box2.textContent = '';
    for (let i = page * 50; i < page * 50 + 50; i++) {
      const b = document.createElement('button');
      const open = i <= save.done[curMode];
      b.className = 'rbtn lvlBtn' + (i < save.done[curMode] ? ' ok' : '') + ((i + 1) % 25 === 0 ? ' mega' : '') + (i === save.done[curMode] ? ' next' : '');
      b.disabled = !open;
      b.textContent = open ? i + 1 : '🔒';
      b.title = THEMES[themeOf(curMode, i)].name;
      b.onclick = () => { openP(null); play(curMode, i); };
      box2.appendChild(b);
    }
  }
  function renderShop() {
    const g = $('shopGrid'); g.textContent = '';
    for (const tr of TRAILS) {
      const own = save.trails.includes(tr.id), eq = save.trail === tr.id;
      if (tr.adv && !own) continue;
      const b = document.createElement('button');
      b.className = 'rbtn shopIt' + (own ? ' own' : '') + (eq ? ' eq' : '') + (tr.adv ? ' adv' : '');
      b.innerHTML = `<b>${tr.icon}</b>${tr.name}<small>${eq ? '✔ AUSGERÜSTET' : own ? 'Anziehen' : '🪙 ' + tr.price}</small>`;
      b.onclick = () => {
        if (!own) { if (save.coins < tr.price) { beep(180, 0.15); b.querySelector('small').textContent = '❌ zu wenig Münzen'; return; } save.coins -= tr.price; save.trails.push(tr.id); beep(880, 0.08); beep(1320, 0.12); }
        save.trail = tr.id; persist(); renderShop(); showCoins();
      };
      g.appendChild(b);
    }
    const n = TRAILS.filter((t) => t.adv && !save.trails.includes(t.id)).length;
    if (n) { const h = document.createElement('div'); h.className = 'rsub'; h.style.gridColumn = '1/-1'; h.textContent = `🎄 ${n} weitere Spuren gibt es nur im Adventskalender.`; g.appendChild(h); }
  }
  $('pgPrev').onclick = () => { page = Math.max(0, page - 1); renderLevels(); };
  $('pgNext').onclick = () => { page = Math.min(NLV / 50 - 1, page + 1); renderLevels(); };
  $('bLevels').onclick = () => { page = Math.floor(Math.min(save.done[curMode], NLV - 1) / 50); renderLevels(); openP('lvlPanel'); beep(600, 0.05); };
  $('bShop').onclick = () => { renderShop(); openP('shopPanel'); beep(600, 0.05); };
  $('bAvatar').onclick = () => {
    if (!window.CP) return; openP(null); beep(600, 0.05);
    $('menu').classList.add('hidden');
    CP.open({ key: CHAR_KEY, theme: 'roblox', title: '👕 Avatar', onClose: () => { buildPlayer(); $('menu').classList.remove('hidden'); } });
  };

  function play(mi, n) {
    audio(); startWind(); openP(null);
    $('menu').classList.add('hidden'); $('done').classList.add('hidden'); $('hud').classList.remove('hidden');
    $('playBtn').dataset.resume = '0';
    if (mi !== undefined) startLevel(mi, n);
    playing = true;
  }
  function pause() {
    playing = false; setWind(0);
    joy.id = null; joy.x = joy.y = 0; $('joy').style.display = 'none';
    $('playBtn').dataset.resume = '1';
    $('hud').classList.add('hidden'); $('menu').classList.remove('hidden');
    renderMenu();
  }
  $('playBtn').addEventListener('click', () => {
    if ($('playBtn').dataset.resume === '1' && level && state !== 'menu' && level.mi === curMode) play();
    else play(curMode, Math.min(save.done[curMode], NLV - 1));
  });
  $('doneBtn').addEventListener('click', () => { $('done').classList.add('hidden'); $('menu').classList.remove('hidden'); state = 'menu'; renderMenu(); });


  // ---------- Update ----------
  function updateWorld(t, dt) {
    for (const f of level.dyn) f(t);
    for (const pl of level.plates) if (pl.spin) { pl.rot = pl.spin * t + (pl.rot0 === undefined ? (pl.rot0 = pl.rot) : pl.rot0); pl.holder.rotation.y = pl.rot; }
    const pool = level.pool;
    if (pool.move) {
      pool.x = pool.bx + Math.sin(t * pool.move.spd) * pool.move.amp;
      for (const m of level.poolMeshes) m.position.x = pool.x;
    }
    level.poolMeshes[0].material.color.setHSL(0.56, 1, 0.5 + Math.sin(t * 3) * 0.06);
  }
  function whatHit() {
    for (const pl of level.plates) if (hitPlate(pl, p.x, p.y, p.z)) return 'plate@' + Math.round(pl.y) + (pl.spin ? 'rot' : '');
    for (const o of level.boxes) if (hitBox(o, p.x, p.y, p.z, R)) return (o.kind || '?') + (o.prop ? ':' + o.prop : '') + '@' + Math.round(o.cy);
    return 'boden';
  }
  function collide() {
    for (const pl of level.plates) if (hitPlate(pl, p.x, p.y, p.z)) return true;
    for (const o of level.boxes) if (hitBox(o, p.x, p.y, p.z, R)) return true;
    return false;
  }
  function update(dt) {
    levelT += dt;
    updateWorld(levelT, dt);
    updBits(dt);
    if (state === 'ready') { stateT -= dt; if (stateT <= 0) { state = 'fall'; setBig(''); } return; }
    if (state === 'dead') { stateT -= dt; if (stateT <= 0) restartLevel(); return; }
    if (state === 'won') {
      stateT -= dt;
      if (stateT <= 0) {
        if (cur + 1 < NLV) startLevel(curMode, cur + 1, true);
        else {
          state = 'menu'; playing = false; $('hud').classList.add('hidden');
          $('doneH').textContent = `🏆 ${MODES[curMode].name} geschafft!`;
          $('doneText').textContent = curMode === 0 ? 'Alle 1000 Normal-Level! HARD ist jetzt frei.' : curMode === 1 ? (save.done[0] >= NLV ? 'Alle 1000 Hard-Level! EXTREM ist jetzt frei.' : 'Alle 1000 Hard-Level!') : 'Du hast ALLE 3000 Level geschafft. Legende!';
          $('done').classList.remove('hidden');
        }
      }
      return;
    }
    if (state !== 'fall') return;
    runT += dt;
    const ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x + botIn.x;
    const iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y + botIn.z;
    const k = Math.min(1, dt * 9);
    let mx = clamp(ix, -1, 1), mz = clamp(iz, -1, 1); const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    p.vx += (mx * MOVE - p.vx) * k;
    p.vz += (mz * MOVE - p.vz) * k;
    const FALL = level.P.fall;
    p.vy = Math.max(p.vy - 40 * dt, -FALL);
    const steps = Math.max(1, Math.ceil((Math.abs(p.vy) * dt) / 0.25));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      p.x = clamp(p.x + p.vx * sdt, -S + R, S - R);
      p.z = clamp(p.z + p.vz * sdt, -S + R, S - R);
      p.y += p.vy * sdt;
      if (collide()) { die(); return; }
      if (p.y <= R) {
        const q = level.pool;
        const inPool = Math.abs(p.x - q.x) < q.hw && Math.abs(p.z - q.z) < q.hw;
        p.y = R;
        if (inPool) win(); else die();
        return;
      }
    }
    setWind(Math.abs(p.vy) / FALL);
    $('timer').textContent = fmt(runT);
    $('depthMark').style.top = clamp(1 - p.y / (level.height + 6), 0, 1) * 100 + '%';
  }

  let last = performance.now(), menuT = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (playing && level) update(dt);
    else if (level) {
      // im Menü langsam durch den Schacht schweben
      menuT += dt; levelT += dt; updateWorld(levelT, dt);
      p.y = level.height - ((menuT * 7) % level.height);
      p.x = Math.sin(menuT * 0.3) * 4; p.z = Math.cos(menuT * 0.25) * 4;
    }
    if (level) {
      const tt = performance.now() / 1000;
      player.position.set(p.x, p.y, p.z);
      player.rotation.z = clamp(-p.vx * 0.03, -0.4, 0.4); player.rotation.x = clamp(p.vz * 0.03, -0.4, 0.4);
      posePlayer(tt, dt, playing ? Math.abs(p.vy) / ((level.P && level.P.fall) || 25) : 0.6);
      updTrail(dt, player.visible && (!playing || state === 'fall'));
      const camH = 4.6;
      const off = playing || innerWidth < 760 ? 0 : -2.4;
      camera.position.set(p.x * 0.85 + off, p.y + camH, p.z * 0.85 + 1.2);
      camera.lookAt(p.x + off, p.y - 8, p.z - 0.6);
      lamp.position.set(p.x, p.y + 3, p.z);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  buildPlayer();
  buildLevel(curMode, Math.min(save.done[curMode], NLV - 1));
  renderMenu();
  requestAnimationFrame(loop);

  // Debug / Test
  window.FFX = { getCoins: () => save.coins, addCoins, owns: (id) => save.trails.includes(id), grant: (id) => { if (!save.trails.includes(id)) save.trails.push(id); persist(); renderShop(); }, equip: (id) => { save.trail = id; persist(); renderShop(); }, equipped: () => save.trail, TRAILS, pause: () => { if (playing) pause(); } };
  window.FF = { buildPlayer, whatHit, update, botIn, buildLevel, startLevel, params, save, p, get level() { return level; }, get state() { return state; }, set state(v) { state = v; }, play, collide, THEMES, MODES, renderMenu, camera, scene, renderer };
})();
