'use strict';
// Charakter-Paket aus „Viktors Apokalypse“: eigener Charakter + alle Skins (auch Code- und Advents-Skins), automatisch erzeugt.
(function () {
  const L = window.L = window.L || {}, T = THREE;
  L.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  L.lerp = (a, b, t) => a + (b - a) * t;
  L.rand = (a, b) => a + Math.random() * (b - a);
  L.pick = (a) => a[Math.floor(Math.random() * a.length)];
  L.save = { char: null, settings: { quality: 'hoch' }, advSkins: [], heroKeys: {} };
  L.persist = () => {}; L.S = () => L.save.settings; L.msg = () => {};
  L.isTouch = 'ontouchstart' in window;
  L.player = {}; L.ITEMS = {}; L.CUSTOM_TYPES = {};
  const matCache = {};
  L.mat = function (color, o) {
    const key = color + '|' + (o ? JSON.stringify(o) : '');
    if (matCache[key]) return matCache[key];
    let m;
    if (o && o.basic) {
      m = new T.MeshBasicMaterial({ color, transparent: !!(o.opacity || o.add), opacity: o.opacity || 1, side: o.double ? T.DoubleSide : T.FrontSide });
      if (o.add) { m.blending = T.AdditiveBlending; m.depthWrite = false; }
    } else if (o && o.metal !== undefined) {
      m = new T.MeshStandardMaterial({ color, metalness: o.metal, roughness: o.rough || 0.5, emissive: o.emissive || 0x000000 });
    } else {
      m = new T.MeshLambertMaterial({ color });
      if (o && o.emissive) { m.emissive = new T.Color(o.emissive); m.emissiveIntensity = o.ei || 1; }
      if (o && o.opacity) { m.transparent = true; m.opacity = o.opacity; }
      if (o && o.double) m.side = T.DoubleSide;
    }
    matCache[key] = m; return m;
  };
  L.GEO = {
    box: new T.BoxGeometry(1, 1, 1), boxB: new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    sph: new T.SphereGeometry(1, 14, 10), cyl: new T.CylinderGeometry(1, 1, 1, 12),
    cylB: new T.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0), cone: new T.ConeGeometry(1, 1, 10)
  };
  L.textTex = function (text, w, h, bg, fg, font) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = font || 'bold ' + Math.floor(h * 0.6) + 'px Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2); return new T.CanvasTexture(c);
  };
  const RICHARD = { name: 'Richard', skin: '#d49e74', hair: 'undercut', hairColor: '#4a2f1c', eyes: '#2a6ac0', brows: 'dick', mouth: 'grinsen', nose: 'gross', beard: 'vollbart',
    glasses: 'keine', hat: 'stirnband', hatColor: '#c02a2a', top: 'tanktop', topColor: '#1a1a1a', pants: 'cargo', pantsColor: '#3a3a2a', shoeType: 'stiefel', shoes: '#4a2f1c', build: 'extrem', height: 'sehr_gross', scar: 'auge' };
  L.RICHARD_APP = RICHARD;
})();

'use strict';
// 3D-Modelle und Animationen: Spieler/NPCs, Viktor, Daniel, Stelzer, Koloss, Fahrzeuge, Gegenstände
(function () {
  const L = window.L, T = THREE;
  const UP = new T.Vector3(0, 1, 0);
  const G = () => L.GEO;
  function part(geo, color, sx, sy, sz, x, y, z, parent, o) {
    const m = new T.Mesh(geo, L.mat(color, o));
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    m.castShadow = !(o && o.noShadow);
    if (parent) parent.add(m);
    return m;
  }
  const grp = (parent, x, y, z) => { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); if (parent) parent.add(g); return g; };
  function shade(hex, f) {
    const c = new T.Color(hex); c.multiplyScalar(f); c.r = Math.min(1, c.r); c.g = Math.min(1, c.g); c.b = Math.min(1, c.b);
    return '#' + c.getHexString();
  }

  // ---------- Aussehen ----------
  // Eine gemeinsame Farbpalette für alles Farbige (Haare, Augen, Kleidung, Hose, Schuhe, Kopfbedeckung, Brille)
  const PALETTE = ['#1a1a1a', '#f2f2f2', '#7a7a7a', '#4a2f1c', '#8a5a2b', '#d8b46a', '#a83a1c', '#c02a2a',
    '#e07020', '#e8c020', '#3a8a3a', '#2a6a6a', '#2a6ac0', '#1e2f5a', '#6a3a8a', '#d04a9a'];
  L.PALETTE = PALETTE;
  L.CHAR_OPTS = {
    skin: ['#f6dcc6', '#f1d2b6', '#e8c09c', '#e3b48f', '#d49e74', '#c98e65', '#b07a52', '#a46a45', '#7a4a2e', '#4e2f1e'],
    hair: ['kurz', 'fade', 'buzz', 'seitenscheitel', 'mittelscheitel', 'pony', 'tolle', 'zurueck', 'wuschel', 'stachel', 'undercut', 'irokese', 'kurzlocken', 'locken', 'wellig', 'lang', 'bob', 'wolfcut', 'mullet', 'emo', 'zopf', 'hoherzopf', 'flechtzopf', 'zoepfe', 'dutt', 'doppeldutt', 'manbun', 'cornrows', 'twists', 'dreads', 'glatze'],
    hairColor: PALETTE,
    eyes: PALETTE,
    brows: ['normal', 'duenn', 'dick', 'buschig', 'boese', 'hoch', 'traurig', 'gebogen'],
    mouth: ['normal', 'laecheln', 'grinsen', 'zaehne', 'ernst', 'schmollen', 'schief', 'offen', 'ueberrascht', 'traurig'],
    nose: ['klein', 'normal', 'gross', 'spitz', 'breit', 'stups', 'lang', 'knubbel'],
    beard: ['kein', 'stoppel', 'vollbart', 'langbart', 'schnurrbart', 'henkelbart', 'kinnbart', 'ziegenbart', 'koteletten', 'kinnstreifen'],
    glasses: ['keine', 'brille', 'rund', 'eckig', 'sonnenbrille', 'skibrille', 'monokel', 'augenklappe'],
    glassesColor: PALETTE,
    hat: ['keine', 'muetze', 'beanie', 'cap', 'cap_rueck', 'helm', 'stirnband', 'bandana', 'cowboy', 'zylinder', 'sonnenhut', 'krone'],
    hatColor: PALETTE,
    top: ['tshirt', 'oversize', 'tanktop', 'polo', 'hemd', 'flanell', 'pullover', 'hoodie', 'trainingsjacke', 'jacke', 'lederjacke', 'puffer', 'regenjacke', 'weste', 'mantel', 'anzug', 'trikot', 'kittel'],
    topColor: PALETTE,
    pants: ['jeans', 'baggy', 'baggycargo', 'skinny', 'kurz', 'cargoshorts', 'jogging', 'cargo', 'camo', 'karo', 'schlag', 'latzhose', 'zerrissen', 'anzughose', 'rock'],
    pantsColor: PALETTE,
    shoeType: ['sneaker', 'chunky', 'skate', 'hightop', 'stiefel', 'sandale', 'lackschuh', 'barfuss'],
    shoes: PALETTE,
    build: ['duenn', 'schmal', 'normal', 'kraeftig', 'muskuloes'],
    height: ['sehr_klein', 'klein', 'mittel', 'gross', 'sehr_gross'],
    scar: ['keine', 'wange', 'auge', 'stirn', 'kinn', 'kreuz']
  };
  L.DEFAULT_CHAR = {
    name: 'Überlebender', skin: '#e3b48f', hair: 'kurz', hairColor: '#4a2f1c', eyes: '#2a6ac0', brows: 'normal', mouth: 'normal', nose: 'normal',
    beard: 'kein', glasses: 'keine', glassesColor: '#1a1a1a', hat: 'keine', hatColor: '#c02a2a', top: 'jacke', topColor: '#1e2f5a',
    pants: 'jeans', pantsColor: '#1e2f5a', shoeType: 'sneaker', shoes: '#1a1a1a', build: 'normal', height: 'mittel', scar: 'keine'
  };
  L.randomAppearance = function () {
    const a = {}, O = L.CHAR_OPTS;
    for (const k in O) a[k] = L.pick(O[k]);
    if (Math.random() < 0.55) a.hat = 'keine';
    if (Math.random() < 0.6) a.glasses = 'keine';
    if (Math.random() < 0.5) a.beard = 'kein';
    if (Math.random() < 0.8) a.scar = 'keine';
    // natürliche Haar- und Augenfarben bei NPCs bevorzugen
    if (Math.random() < 0.75) a.hairColor = L.pick(['#1a1a1a', '#4a2f1c', '#8a5a2b', '#d8b46a', '#a83a1c', '#7a7a7a']);
    if (Math.random() < 0.8) a.eyes = L.pick(['#4a2f1c', '#2a6ac0', '#3a8a3a', '#7a7a7a', '#1a1a1a']);
    return a;
  };

  // Frisuren – mit Volumen, Strähnen und Farbschattierungen; „covered“ = Kopfbedeckung verdeckt den Oberkopf
  function buildHair(head, A, covered) {
    const box = G().box, sph = G().sph, cone = G().cone, cyl = G().cyl, hc = A.hairColor;
    const dk = shade(hc, 0.72), lt = '#' + new T.Color(hc).lerp(new T.Color('#ffffff'), 0.2).getHexString(), ns = { noShadow: true }, H0 = 0.295;
    const fadeC = '#' + new T.Color(hc).lerp(new T.Color(A.skin), 0.55).getHexString();
    let seed = 7; for (const ch of String(A.hair)) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const col = () => { const r = rnd(); return r < 0.5 ? hc : r < 0.8 ? dk : lt; };
    const B = (c, sx, sy, sz, x, y, z, rx, ry, rz, o) => { const m = part(box, c, sx, sy, sz, x, y, z, head, o); if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0); return m; };
    const S = (c, rx, ry, rz, x, y, z) => part(sph, c, rx, ry, rz, x, y, z, head);
    // Oberkopf: Grundmasse + viele kleine Strähnen-Büschel (gibt Struktur statt einer flachen Platte)
    const crown = (h, o = {}) => {
      if (covered) return;
      const w = o.w || 0.282, d = o.d || 0.292, zc = o.z || -0.004;
      B(hc, w, h, d, 0, H0 + h / 2 - 0.014, zc);
      B(hc, w - 0.05, 0.022, d - 0.05, 0, H0 + h - 0.006, zc);
      const n = o.n || 16;
      for (let i = 0; i < n; i++) {
        const x = (rnd() - 0.5) * (w - 0.07), z = zc + (rnd() - 0.5) * (d - 0.07);
        B(col(), 0.045 + rnd() * 0.04, 0.026 + rnd() * (o.messy || 0.012), 0.07 + rnd() * 0.06, x, H0 + h - 0.004 + rnd() * 0.01, z, (o.sweep || 0) + (rnd() - 0.5) * 0.35, (o.yaw || 0) + (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.35, ns);
      }
    };
    // Seiten über den Ohren (+ Koteletten vor dem Ohr)
    const sides = (len, o = {}) => {
      for (const s of [-1, 1]) {
        B(o.c || hc, 0.03, len, o.d || 0.215, s * 0.138, H0 - len / 2 + 0.006, o.z !== undefined ? o.z : -0.03);
        if (!o.noBurn) B(o.c || hc, 0.022, 0.08, 0.03, s * 0.135, H0 - len - 0.03, 0.07, 0, 0, 0, ns);
        if (o.strands) for (let k = 0; k < 4; k++) B(col(), 0.032, 0.04 + rnd() * 0.05, 0.045, s * 0.139, H0 - len - 0.005, -0.1 + k * 0.05, 0, 0, s * 0.08, ns);
      }
    };
    // Hinterkopf mit ungleichmäßigen Spitzen
    const back = (len, o = {}) => {
      B(o.c || hc, o.w || 0.284, len, 0.04, 0, H0 - len / 2 + 0.008, -0.142);
      if (o.jag !== false) for (let k = 0; k < 6; k++) B(o.c ? o.c : col(), 0.05, 0.03 + rnd() * 0.05, 0.042, -0.115 + k * 0.046, H0 - len - 0.004, -0.142, 0, 0, (rnd() - 0.5) * 0.3, ns);
    };
    // Stirnfransen aus einzelnen schrägen Strähnen
    const fringe = (len, o = {}) => {
      const n = o.n || 6, w = o.w || 0.26;
      for (let k = 0; k < n; k++) {
        const x = -w / 2 + (k + 0.5) * w / n + (o.shift || 0);
        B(k % 2 ? hc : col(), w / n + 0.012, len * (0.75 + rnd() * 0.35), 0.035, x, H0 - len / 2 + 0.01, 0.13 + (o.out || 0), -0.08, 0, (o.tilt || 0) + (rnd() - 0.5) * 0.2, ns);
      }
    };
    // Zopf / Strähne aus sich verjüngenden Gliedern (dir: [dx,dy,dz] je Glied)
    const tail = (x, y, z, n, w, dir, braid) => {
      for (let k = 0; k < n; k++) {
        const ww = w * (1 - k * 0.07);
        const m = B(braid ? (k % 2 ? hc : dk) : col(), ww, 0.07, ww * 0.9, x + dir[0] * k, y + dir[1] * k, z + dir[2] * k, braid ? 0 : (rnd() - 0.5) * 0.2, braid ? (k % 2 ? 0.5 : -0.5) : 0, braid ? (k % 2 ? 0.25 : -0.25) : 0);
        if (braid) m.scale.set(ww * 1.15, 0.075, ww * 0.95);
      }
      B(hc, w * 0.4, 0.06, w * 0.4, x + dir[0] * n, y + dir[1] * n + 0.01, z + dir[2] * n, 0, 0, 0, ns);
    };
    const tie = (x, y, z, c) => part(cyl, c || '#c02a2a', 0.035, 0.025, 0.035, x, y, z, head, ns);
    const curl = (x, y, z, r) => { S(col(), r, r * 1.1, r, x, y, z); S(dk, r * 0.55, r * 0.6, r * 0.55, x + r * 0.5, y - r * 0.4, z + r * 0.3); };
    const partLine = (x, len) => { if (!covered) B(shade(A.skin, 0.9), 0.008, 0.004, len, x, H0 + 0.05, 0.03, 0, 0, 0, ns); };
    switch (A.hair) {
      case 'kurz':
        crown(0.045); sides(0.12); back(0.17); fringe(0.04, { n: 6 });
        break;
      case 'buzz':
        B(dk, 0.262, 0.016, 0.272, 0, H0, -0.002, 0, 0, 0, ns);
        for (const s of [-1, 1]) B(dk, 0.008, 0.1, 0.2, s * 0.128, 0.245, -0.03, 0, 0, 0, ns);
        B(dk, 0.258, 0.13, 0.008, 0, 0.235, -0.133, 0, 0, 0, ns);
        B(dk, 0.2, 0.016, 0.008, 0, 0.283, 0.131, 0, 0, 0, ns);
        break;
      case 'fade':
        crown(0.055, { w: 0.262, d: 0.28, n: 14 }); fringe(0.035, { n: 5, w: 0.22 });
        for (const s of [-1, 1]) { B(hc, 0.012, 0.04, 0.22, s * 0.13, 0.275, -0.03, 0, 0, 0, ns); B(dk, 0.01, 0.04, 0.22, s * 0.128, 0.235, -0.03, 0, 0, 0, ns); B(fadeC, 0.008, 0.04, 0.2, s * 0.127, 0.198, -0.04, 0, 0, 0, ns); }
        B(hc, 0.26, 0.04, 0.012, 0, 0.275, -0.134, 0, 0, 0, ns); B(dk, 0.258, 0.04, 0.01, 0, 0.235, -0.132, 0, 0, 0, ns); B(fadeC, 0.256, 0.05, 0.008, 0, 0.19, -0.131, 0, 0, 0, ns);
        break;
      case 'seitenscheitel':
        crown(0.05, { yaw: 0.6 }); sides(0.13); back(0.17); partLine(-0.06, 0.2);
        if (!covered) { B(hc, 0.2, 0.05, 0.27, 0.035, H0 + 0.055, 0.005, 0, 0, -0.18); B(lt, 0.1, 0.02, 0.24, 0.05, H0 + 0.08, 0.01, 0, 0, -0.2, ns); }
        for (let k = 0; k < 4; k++) B(k % 2 ? hc : dk, 0.07, 0.05, 0.035, 0.09 - k * 0.055, H0 - 0.03 + k * 0.006, 0.135, -0.1, 0, -0.45, ns);
        break;
      case 'mittelscheitel':
        crown(0.05); sides(0.16, { strands: true }); back(0.2); partLine(0, 0.22);
        for (const s of [-1, 1]) { B(hc, 0.11, 0.09, 0.036, s * 0.068, H0 - 0.035, 0.134, -0.08, 0, s * 0.28, ns); B(dk, 0.04, 0.1, 0.038, s * 0.1, H0 - 0.05, 0.136, -0.08, 0, s * 0.2, ns); }
        break;
      case 'pony':
        crown(0.05); sides(0.15, { strands: true }); back(0.2);
        B(hc, 0.27, 0.06, 0.04, 0, 0.265, 0.13);
        for (let k = 0; k < 9; k++) B(k % 2 ? hc : dk, 0.034, 0.05 + rnd() * 0.025, 0.04, -0.12 + k * 0.03, 0.225, 0.133, -0.05, 0, 0, ns);
        break;
      case 'tolle':
        sides(0.1, { c: dk, d: 0.2 }); back(0.15, { c: dk, jag: false });
        if (!covered) {
          for (let k = 0; k < 5; k++) { const h = 0.05 + k * 0.022; B(k % 2 ? hc : lt, 0.25 - k * 0.012, h, 0.07, 0, H0 + h / 2 - 0.01, -0.12 + k * 0.06, -0.25 - k * 0.06); }
          B(lt, 0.2, 0.05, 0.06, 0.01, H0 + 0.13, 0.13, -0.6, 0, 0.05);
        } else fringe(0.03, { n: 5 });
        break;
      case 'zurueck':
        if (!covered) { B(hc, 0.278, 0.045, 0.29, 0, H0 + 0.008, -0.006); for (let k = -3; k <= 3; k++) B(k % 2 ? lt : dk, 0.012, 0.006, 0.27, k * 0.035, H0 + 0.032, -0.01, 0, 0, 0, ns); }
        sides(0.12, { noBurn: false }); back(0.2, { jag: false });
        B(hc, 0.24, 0.03, 0.03, 0, H0 - 0.005, 0.128, -0.5);
        break;
      case 'wuschel':
        crown(0.06, { n: 26, messy: 0.05 }); sides(0.15, { strands: true }); back(0.19);
        for (let k = 0; k < 7; k++) B(col(), 0.045, 0.06 + rnd() * 0.05, 0.035, -0.12 + k * 0.04, H0 - 0.035, 0.135, -0.15, 0, (rnd() - 0.5) * 0.7, ns);
        break;
      case 'stachel':
        sides(0.08); back(0.12);
        if (!covered) {
          B(hc, 0.27, 0.035, 0.28, 0, H0 + 0.01, 0);
          for (let i = 0; i < 18; i++) {
            const a = i * 2.39, r = 0.025 + Math.sqrt(i / 18) * 0.105, x = Math.cos(a) * r, z = Math.sin(a) * r - 0.01;
            const c = part(cone, i % 3 ? hc : lt, 0.032, 0.09 + rnd() * 0.05, 0.032, x, H0 + 0.07, z, head); c.rotation.set(z * 3.2, 0, -x * 3.2);
          }
        } else fringe(0.035);
        break;
      case 'undercut':
        B(dk, 0.258, 0.11, 0.268, 0, 0.235, 0, 0, 0, 0, ns);
        if (!covered) {
          B(hc, 0.21, 0.07, 0.29, 0.015, H0 + 0.03, 0.005, 0, 0, -0.06);
          for (let k = 0; k < 6; k++) B(col(), 0.05, 0.03, 0.26, -0.07 + k * 0.03, H0 + 0.07, 0.01, 0, 0, -0.15, ns);
          B(hc, 0.06, 0.14, 0.2, 0.135, 0.25, 0.04, 0, 0, -0.35);
        }
        break;
      case 'irokese':
        B(dk, 0.26, 0.012, 0.27, 0, H0, 0, 0, 0, 0, ns); for (const s of [-1, 1]) B(dk, 0.006, 0.1, 0.2, s * 0.127, 0.245, -0.03, 0, 0, 0, ns);
        if (!covered) for (let i = 0; i < 8; i++) { const h = 0.16 - Math.abs(i - 3) * 0.018; B(i % 2 ? hc : lt, 0.045, h, 0.05, 0, H0 + h / 2, 0.12 - i * 0.036, -0.25 + i * 0.07); }
        else B(hc, 0.05, 0.14, 0.05, 0, 0.2, -0.145);
        break;
      case 'kurzlocken':
        for (const s of [-1, 1]) { B(dk, 0.01, 0.06, 0.21, s * 0.129, 0.26, -0.03, 0, 0, 0, ns); B(fadeC, 0.008, 0.05, 0.2, s * 0.127, 0.2, -0.04, 0, 0, 0, ns); }
        B(dk, 0.258, 0.08, 0.01, 0, 0.25, -0.132, 0, 0, 0, ns);
        if (!covered) { B(hc, 0.25, 0.04, 0.26, 0, H0 + 0.005, 0); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { if (i * i + j * j > 11) continue; curl(i * 0.036 + (rnd() - 0.5) * 0.01, H0 + 0.035 + rnd() * 0.012, j * 0.037, 0.026); } }
        for (let k = -2; k <= 2; k++) curl(k * 0.045, 0.285, 0.128, 0.022);
        break;
      case 'locken':
        crown(0.04, { n: 0 }); B(hc, 0.282, 0.2, 0.05, 0, 0.2, -0.13);
        if (!covered) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { if (i * i + j * j > 12) continue; curl(i * 0.04, H0 + 0.035 + (3 - Math.abs(i)) * 0.004, j * 0.042, 0.032); }
        for (let k = -3; k <= 3; k++) curl(k * 0.04, 0.275, 0.128, 0.026);
        for (let i = 0; i < 12; i++) {
          const a = Math.PI * 0.42 + i * (Math.PI * 1.16 / 11), x = Math.sin(a) * 0.145, z = Math.cos(a) * 0.145 - 0.015;
          for (let k = 0; k < 5; k++) curl(x + Math.cos(k * 2) * 0.008, 0.265 - k * 0.05, z + Math.sin(k * 2) * 0.008, 0.032 - k * 0.002);
        }
        break;
      case 'wellig':
        crown(0.05); fringe(0.035, { n: 5 });
        for (let k = 0; k < 7; k++) B(k % 2 ? hc : dk, 0.284, 0.065, 0.05, (k % 2 ? 1 : -1) * 0.012, 0.29 - k * 0.058, -0.14 - (k % 2) * 0.01);
        for (const s of [-1, 1]) for (let k = 0; k < 6; k++) B(k % 2 ? hc : dk, 0.04, 0.065, 0.2, s * (0.14 + (k % 2) * 0.012), 0.28 - k * 0.058, -0.03);
        break;
      case 'lang':
        crown(0.05, { sweep: 0 }); partLine(0, 0.22);
        back(0.48); sides(0.34, { noBurn: true, strands: true });
        for (const s of [-1, 1]) { B(hc, 0.06, 0.24, 0.05, s * 0.115, 0.0, 0.085, 0, 0, s * 0.05); B(dk, 0.03, 0.2, 0.045, s * 0.09, -0.02, 0.1, 0, 0, s * 0.08, ns); }
        for (const s of [-1, 1]) B(hc, 0.08, 0.1, 0.035, s * 0.08, 0.25, 0.135, -0.08, 0, s * 0.6, ns);
        break;
      case 'bob':
        crown(0.06); back(0.25, { jag: false }); sides(0.26, { d: 0.235, noBurn: true });
        for (const s of [-1, 1]) B(dk, 0.05, 0.035, 0.235, s * 0.13, 0.045, -0.02, 0, 0, s * -0.4, ns);
        fringe(0.065, { n: 8 });
        break;
      case 'wolfcut':
        crown(0.06, { n: 24, messy: 0.04 }); fringe(0.07, { n: 7 });
        for (let k = 0; k < 3; k++) back(0.14 + k * 0.08, { w: 0.284 - k * 0.03 });
        sides(0.18, { strands: true, noBurn: true });
        break;
      case 'mullet':
        crown(0.045); sides(0.1, { c: dk }); fringe(0.035);
        B(hc, 0.24, 0.32, 0.05, 0, 0.16, -0.14); for (let k = 0; k < 5; k++) B(col(), 0.05, 0.06, 0.05, -0.1 + k * 0.05, -0.01, -0.145, 0, 0, (rnd() - 0.5) * 0.4, ns);
        break;
      case 'emo':
        crown(0.05, { yaw: -0.5 }); back(0.22); sides(0.18, { strands: true });
        B(hc, 0.2, 0.17, 0.04, 0.03, 0.2, 0.137, -0.05, 0, -0.2); B(dk, 0.06, 0.15, 0.042, 0.09, 0.17, 0.14, -0.05, 0, -0.15, ns);
        break;
      case 'zopf':
        crown(0.04, { n: 8, sweep: 0 }); sides(0.13, { noBurn: true }); back(0.15, { jag: false }); fringe(0.03, { n: 5 });
        tie(0, 0.2, -0.165); tail(0, 0.15, -0.18, 6, 0.07, [0, -0.055, -0.006]);
        break;
      case 'hoherzopf':
        crown(0.04, { n: 8 }); sides(0.13, { noBurn: true }); back(0.15, { jag: false });
        if (!covered) { tie(0, H0 + 0.04, -0.12); tail(0, H0 + 0.02, -0.16, 7, 0.07, [0, -0.05, -0.012]); } else { tie(0, 0.2, -0.165); tail(0, 0.15, -0.18, 6, 0.07, [0, -0.055, -0.006]); }
        break;
      case 'flechtzopf':
        crown(0.04, { n: 8 }); sides(0.13, { noBurn: true }); back(0.16, { jag: false }); fringe(0.03, { n: 5 });
        tail(0, 0.16, -0.17, 10, 0.065, [0, -0.052, -0.004], true); tie(0, 0.16 - 0.052 * 10 + 0.04, -0.17 - 0.04);
        break;
      case 'zoepfe':
        crown(0.04, { n: 8 }); partLine(0, 0.22); back(0.13); fringe(0.035, { n: 6 });
        for (const s of [-1, 1]) { tail(s * 0.145, 0.19, 0.0, 7, 0.055, [s * 0.004, -0.048, 0], true); tie(s * 0.15, 0.19 - 7 * 0.048 + 0.04, 0, '#2a6ac0'); }
        break;
      case 'dutt':
        crown(0.04, { n: 8 }); sides(0.12, { noBurn: true }); back(0.15, { jag: false }); fringe(0.03, { n: 5 });
        S(hc, 0.085, 0.075, 0.085, 0, covered ? 0.2 : H0 + 0.07, covered ? -0.17 : -0.09);
        for (let k = 0; k < 6; k++) { const a = k * 1.05; B(dk, 0.03, 0.02, 0.07, Math.cos(a) * 0.05, (covered ? 0.2 : H0 + 0.07) + 0.03, (covered ? -0.17 : -0.09) + Math.sin(a) * 0.05, 0, a, 0.4, ns); }
        break;
      case 'doppeldutt':
        crown(0.04, { n: 8 }); partLine(0, 0.22); sides(0.12, { noBurn: true }); back(0.15); fringe(0.035, { n: 6 });
        for (const s of [-1, 1]) { S(hc, 0.065, 0.06, 0.065, s * 0.1, covered ? 0.24 : H0 + 0.05, -0.04); S(dk, 0.04, 0.035, 0.04, s * 0.1, (covered ? 0.24 : H0 + 0.05) + 0.04, -0.04); }
        break;
      case 'manbun':
        B(dk, 0.258, 0.1, 0.268, 0, 0.24, 0, 0, 0, 0, ns);
        if (!covered) { B(hc, 0.23, 0.045, 0.28, 0, H0 + 0.012, -0.004); for (let k = -2; k <= 2; k++) B(lt, 0.012, 0.006, 0.26, k * 0.04, H0 + 0.036, -0.01, 0, 0, 0, ns); }
        S(hc, 0.06, 0.055, 0.06, 0, covered ? 0.21 : H0 + 0.03, covered ? -0.16 : -0.13); tie(0, (covered ? 0.21 : H0 + 0.03) - 0.01, covered ? -0.13 : -0.1, dk);
        break;
      case 'cornrows':
        B(dk, 0.258, 0.012, 0.268, 0, H0, 0, 0, 0, 0, ns);
        for (let k = -3; k <= 3; k++) { const m = B(k % 2 ? hc : lt, 0.022, 0.02, 0.29, k * 0.036, H0 + 0.01, -0.005, 0, 0, 0); m.rotation.z = 0; for (let j = 0; j < 6; j++) B(dk, 0.024, 0.008, 0.006, k * 0.036, H0 + 0.02, -0.12 + j * 0.05, 0, 0, 0, ns); }
        for (let k = -3; k <= 3; k++) B(k % 2 ? hc : dk, 0.022, 0.16, 0.022, k * 0.036, 0.2, -0.142, 0.1);
        break;
      case 'twists':
        crown(0.035, { n: 0 }); sides(0.1, { noBurn: true }); back(0.13, { jag: false });
        if (!covered) for (let i = 0; i < 26; i++) { const a = i * 2.39, r = 0.02 + Math.sqrt(i / 26) * 0.11, x = Math.cos(a) * r, z = Math.sin(a) * r - 0.01; const c = part(cyl, i % 2 ? hc : dk, 0.02, 0.085, 0.02, x, H0 + 0.06, z, head); c.rotation.set(z * 2.5, 0, -x * 2.5); }
        for (let k = -3; k <= 3; k++) { const c = part(cyl, k % 2 ? hc : dk, 0.02, 0.07, 0.02, k * 0.036, 0.275, 0.13, head); c.rotation.x = 0.6; }
        break;
      case 'dreads':
        crown(0.045, { n: 0 });
        for (let i = 0; i < 16; i++) {
          const a = Math.PI * 0.38 + i * (Math.PI * 1.24 / 15), x = Math.sin(a) * 0.148, z = Math.cos(a) * 0.148 - 0.015, len = 0.26 + rnd() * 0.12;
          const d = part(cyl, i % 3 === 0 ? lt : i % 2 ? hc : dk, 0.024, len, 0.024, x * 1.04, 0.29 - len / 2, z * 1.04, head); d.rotation.set(-z * 0.5, 0, x * 0.5);
          part(sph, dk, 0.026, 0.03, 0.026, x * 1.04 + x * 0.5 * len / 2 * -0.0, 0.29 - len, z * 1.04, head, ns);
        }
        if (!covered) for (let i = 0; i < 9; i++) { const a = i * 0.7; B(i % 2 ? hc : dk, 0.03, 0.025, 0.13, Math.cos(a) * 0.06, H0 + 0.045, Math.sin(a) * 0.06, 0, a, 0); }
        break;
      default: // Glatze: nur ein kleiner Glanzpunkt
        part(box, shade(A.skin, 1.12), 0.06, 0.004, 0.06, -0.03, 0.296, 0.02, head, ns);
    }
  }

  // Exklusive Skins: Der Wächter, Viktor, Daniel, Richard
  L.GUARD_APP = { name: 'Der Wächter', skin: '#c98e65', hair: 'kurz', hairColor: '#1a1a1a', top: 'anzug', topColor: '#1a1a24', pants: 'anzughose', pantsColor: '#1a1a24', shoeType: 'stiefel', shoes: '#1a1a1a', build: 'muskuloes', height: 'gross', glasses: 'skibrille', glassesColor: '#2a2a3a', hat: 'keine', beard: 'kein', mouth: 'ernst', brows: 'boese' };
  // Titan-Rüstung (eigener Entwurf, nur mit Code)
  L.ADVK = {"1lyhs3egh7x":"ns5cmbnea8","2eua4u5pmd3":"1b1u9rqzapu","1qyy18hg9g4":"6cboj95pl6","1btageg4jep":"23kj1r3t40","5l1a2rgjhh":"sce0utiwx","ny67xmzrrt":"14lo2z870cl","u50gz5uakp":"90ifr7ik6h","1emktb9fuah":"nwdwdus4tm","25jot3jw39e":"290q9mnxk1b"}; // Adventskalender: zweiter gültiger Code je Code-Skin
  L.keq = (h, K) => h === K || (!!L.ADVK[K] && h === L.ADVK[K]);
  const TK = '1lyhs3egh7x';
  L.titanOk = (app) => !!(app && typeof app.tk === 'string' && L.keq(L.hash53(app.tk), TK));
  L.titanToken = () => { const k = L.save && L.save.titanKey; return k && L.keq(L.hash53(L.hash53(k)), TK) ? L.hash53(k) : null; };
  L.titanCheck = (code) => L.keq(L.hash53(L.hash53(code)), TK);
  function buildTitan(app) {
    const r = L.buildHuman(Object.assign({}, L.DEFAULT_CHAR, { name: app.name, build: 'muskuloes', height: 'gross', hair: 'glatze', top: 'jacke', topColor: '#a0121a', pants: 'cargo', pantsColor: '#a0121a', shoeType: 'stiefel', shoes: '#a0121a', skin: '#a0121a' }));
    // rot-gold: rote glänzende Platten, goldenes Gesicht, goldene Oberarme/Oberschenkel, leuchtender Brust-Kern
    const RED = { metal: 0.35, rough: 0.35 }, GOLD = { metal: 0.3, rough: 0.35 };
    const metal = '#c0161e', dark = '#f0c040', glow = '#cfefff', blue = '#e8f8ff', ns = { noShadow: true };
    const pm = (geo, c, sx, sy, sz, x, y, z, par, o) => part(geo, c, sx, sy, sz, x, y, z, par, o || (c === metal ? RED : c === dark ? GOLD : undefined));
    const T0 = r.torso;
    pm(G().box, metal, 0.66, 0.66, 0.42, 0, 0.32, 0, T0); pm(G().box, dark, 0.5, 0.12, 0.44, 0, 0.12, 0, T0);
    pm(G().box, dark, 0.34, 0.2, 0.02, 0, 0.22, 0.212, T0);
    for (const s of [-1, 1]) pm(G().box, metal, 0.28, 0.16, 0.36, s * 0.33, 0.62, 0, T0);
    const core = part(G().cyl, '#bfefff', 0.075, 0.03, 0.075, 0, 0.46, 0.215, T0, { basic: true, noShadow: true }); core.rotation.x = Math.PI / 2;
    const coreR = part(G().cyl, '#8a8e98', 0.1, 0.02, 0.1, 0, 0.46, 0.208, T0, { metal: 0.8, rough: 0.3 }); coreR.rotation.x = Math.PI / 2;
    part(G().box, '#7a0c12', 0.36, 0.5, 0.18, 0, 0.32, -0.28, T0, RED);
    for (const s of [-1, 1]) part(G().cyl, '#222', 0.06, 0.2, 0.06, s * 0.1, 0.1, -0.36, T0);
    // Schulter-Minigun rechts
    const sc = new T.Group(); sc.position.set(-0.32, 0.78, -0.05); T0.add(sc);
    part(G().box, '#8a8e98', 0.14, 0.12, 0.2, 0, 0, 0, sc, { metal: 0.8, rough: 0.3 }); for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283, b = part(G().cyl, '#111', 0.02, 0.4, 0.02, Math.cos(a) * 0.04, Math.sin(a) * 0.04 + 0.03, 0.22, sc); b.rotation.x = Math.PI / 2; }
    r.scannon = sc;
    // Helm mit Visier
    pm(G().box, metal, 0.29, 0.33, 0.3, 0, 0.16, 0, r.head);
    pm(G().box, dark, 0.24, 0.26, 0.06, 0, 0.12, 0.165, r.head); // goldene Gesichtsplatte (deckt die Nase ab)
    for (const s of [-1, 1]) { const e = part(G().box, blue, 0.075, 0.026, 0.01, s * 0.055, 0.19, 0.198, r.head, { basic: true, noShadow: true }); e.rotation.z = s * 0.12; }
    part(G().box, '#5a4a20', 0.1, 0.01, 0.01, 0, 0.06, 0.198, r.head, ns);
    for (const a of r.arms) { pm(G().box, dark, 0.2, 0.36, 0.2, 0, -0.16, 0, a.arm); pm(G().box, metal, 0.19, 0.32, 0.19, 0, -0.15, 0, a.elbow); part(G().cyl, glow, 0.035, 0.02, 0.035, 0, -0.33, 0.085, a.elbow, { basic: true, noShadow: true }).rotation.x = Math.PI / 2; }
    for (const l of r.legs) { pm(G().box, dark, 0.25, 0.46, 0.25, 0, -0.22, 0, l.leg); pm(G().box, metal, 0.23, 0.44, 0.23, 0, -0.22, 0, l.knee); part(G().box, glow, 0.1, 0.03, 0.1, 0, -0.52, 0, l.knee, { basic: true, noShadow: true }); }
    r.app = Object.assign({}, r.app, { special: 'titan', tk: app.tk });
    return r;
  }
  L.SKINS = [['', '🙂 Eigener'], ['waechter', '🛡️ Der Wächter'], ['titan', '🤖 Titan-Rüstung'], ['viktor', '🧟 Viktor'], ['daniel', '👮 Daniel'], ['richard', '💪 Richard'], ['baer', '🧸 Pinker Bär']];
  // Pinker Kuschelbär mit genähten X-Augen (eigener Entwurf)
  function buildBear(app) {
    const pk = '#f4a6c8', dk = '#d87aa8', lt = '#ffd6e8', box = G().box, sph = G().sph, ns = { noShadow: true };
    const root = new T.Group(), body = grp(root), hips = grp(body, 0, 0.8, 0), legs = [], arms = [];
    let hand = null;
    for (const s of [-1, 1]) {
      const leg = grp(hips, s * 0.17, 0, 0); part(sph, pk, 0.17, 0.24, 0.18, 0, -0.17, 0, leg);
      const knee = grp(leg, 0, -0.36, 0); part(sph, pk, 0.15, 0.2, 0.16, 0, -0.12, 0, knee); part(sph, dk, 0.16, 0.09, 0.22, 0, -0.34, 0.05, knee); part(sph, lt, 0.1, 0.07, 0.03, 0, -0.34, 0.25, knee, ns);
      legs.push({ leg, knee });
    }
    const torso = grp(hips);
    part(sph, pk, 0.42, 0.42, 0.36, 0, 0.32, 0, torso);
    part(sph, lt, 0.3, 0.3, 0.1, 0, 0.27, 0.29, torso, ns);
    for (const s of [-1, 1]) part(sph, '#e0306a', 0.05, 0.05, 0.03, s * 0.035, 0.44, 0.38, torso, ns);
    { const hc = part(G().cone, '#e0306a', 0.06, 0.07, 0.03, 0, 0.395, 0.38, torso, ns); hc.rotation.x = Math.PI; }
    for (let k = 0; k < 6; k++) part(box, '#7a2a4a', 0.012, 0.035, 0.01, 0, 0.08 + k * 0.08, 0.37, torso, ns);
    const neck = grp(torso, 0, 0.68, 0), head = grp(neck, 0, 0.04, 0);
    part(sph, pk, 0.36, 0.33, 0.33, 0, 0.24, 0, head);
    for (const s of [-1, 1]) { part(sph, pk, 0.13, 0.13, 0.07, s * 0.27, 0.5, -0.02, head); part(sph, lt, 0.08, 0.08, 0.03, s * 0.27, 0.5, 0.04, head, ns); }
    part(sph, lt, 0.16, 0.12, 0.1, 0, 0.14, 0.27, head);
    part(sph, '#3a1a2a', 0.07, 0.05, 0.04, 0, 0.19, 0.36, head, ns);
    part(box, '#3a1a2a', 0.012, 0.06, 0.01, 0, 0.12, 0.37, head, ns); part(box, '#3a1a2a', 0.12, 0.012, 0.01, 0, 0.09, 0.365, head, ns);
    for (const s of [-1, 1]) for (const r of [0.785, -0.785]) { const e = part(box, '#111', 0.14, 0.028, 0.02, s * 0.13, 0.32, 0.31, head, ns); e.rotation.z = r; }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) part(box, '#7a2a4a', 0.03, 0.008, 0.01, s * 0.24, 0.2 + k * 0.06, 0.22, head, ns);
    for (const s of [-1, 1]) {
      const arm = grp(torso, s * 0.4, 0.5, 0); part(sph, pk, 0.13, 0.22, 0.14, 0, -0.15, 0, arm);
      const elbow = grp(arm, 0, -0.3, 0); part(sph, pk, 0.12, 0.18, 0.13, 0, -0.1, 0, elbow); part(sph, lt, 0.1, 0.08, 0.1, 0, -0.25, 0.02, elbow, ns);
      arms.push({ arm, elbow }); if (s === -1) hand = grp(elbow, 0, -0.3, 0.03);
    }
    root.traverse((o) => { if (o.isMesh && o.castShadow !== false) o.castShadow = true; });
    return { root, body, hips, torso, neck, head, legs, arms, hand, held: null, heldType: null, app: Object.assign({}, L.DEFAULT_CHAR, app, { special: 'baer' }), kind: 'human', hipY: 0.8 };
  }
  // Der Wächter-Skin ist gesperrt: nur wer den geheimen Freischalt-Link geöffnet hat, darf ihn tragen (auch online geprüft)
  L.hash53 = function (str) { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0, ch; i < str.length; i++) { ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };
  const WK = 'ofaw0xb94x';
  L.waechterOk = (app) => !!(app && typeof app.wk === 'string' && L.hash53(app.wk) === WK);
  L.waechterToken = () => { const k = L.save && L.save.skinKey; return k && L.hash53(L.hash53(k)) === WK ? L.hash53(k) : null; };
  // Bär: nur mit Code
  const BK = '2eua4u5pmd3';
  L.baerOk = (app) => !!(app && typeof app.bk === 'string' && L.keq(L.hash53(app.bk), BK));
  L.baerToken = () => { const k = L.save && L.save.baerKey; return k && L.keq(L.hash53(L.hash53(k)), BK) ? L.hash53(k) : null; };
  L.baerCheck = (code) => L.keq(L.hash53(L.hash53(code)), BK);
  function buildSpecial(app, force) {
    const sp = app.special;
    if (sp === 'baer') return (force || L.baerOk(app)) ? buildBear(app) : L.buildHuman(Object.assign({}, app, { special: '' }));
    if (sp === 'richard') { const r = L.buildHuman(Object.assign({}, L.RICHARD_APP || {}, { name: app.name })); r.app = Object.assign({}, r.app, { special: 'richard' }); return r; }
    if (sp === 'titan') return (force || L.titanOk(app)) ? buildTitan(app) : L.buildHuman(Object.assign({}, app, { special: '' }));
    if (sp === 'waechter' && !force && !L.waechterOk(app)) return L.buildHuman(Object.assign({}, app, { special: '' }));
    if (sp === 'waechter') {
      const r = L.buildHuman(Object.assign({}, L.GUARD_APP, { name: app.name }));
      // kompletter Umhang: hängt an den Schultern und reicht bis zu den Knöcheln
      const cape = grp(r.torso, 0, 0.6, -0.2), cc = '#5a0a14', ci = '#3a0610';
      part(G().box, cc, 0.6, 0.75, 0.03, 0, -0.375, 0, cape); part(G().box, ci, 0.58, 0.73, 0.01, 0, -0.375, 0.02, cape, { noShadow: true });
      part(G().box, cc, 0.72, 0.72, 0.03, 0, -1.1, -0.01, cape); part(G().box, ci, 0.7, 0.7, 0.01, 0, -1.1, 0.01, cape, { noShadow: true });
      for (let k = -2; k <= 2; k++) part(G().box, '#4a0812', 0.025, 1.4, 0.035, k * 0.13, -0.75, -0.012, cape, { noShadow: true });
      for (const s2 of [-1, 1]) { part(G().box, cc, 0.16, 0.06, 0.3, s2 * 0.25, 0.01, 0.12, cape); part(G().sph, '#ffd040', 0.04, 0.04, 0.02, s2 * 0.2, -0.02, 0.27, cape, { noShadow: true }); }
      r.torso.add(cape); r.cape = cape;
      const em = new T.Mesh(new T.CircleGeometry(0.1, 16), new T.MeshBasicMaterial({ color: 0xffd040 })); em.position.set(0, 0.45, 0.14); r.torso.add(em);
      r.app = Object.assign({}, r.app, { special: 'waechter' }); return r;
    }
    const r = sp === 'viktor' ? L.buildViktor('grey') : L.buildDaniel();
    r.hipY = r.hips.position.y;
    const hand = new T.Group(); hand.position.set(0, sp === 'viktor' ? -0.75 : -0.55, 0.05); r.arms[0].elbow.add(hand); r.hand = hand;
    r.held = null; r.heldType = null; r.app = Object.assign({}, L.DEFAULT_CHAR, app); r.monsterKind = r.kind; r.kind = 'human';
    r.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return r;
  }
  // Muster für Camo- und Karo-Hosen
  function patt(g, w, h, d, y, kind, s) {
    const c0 = L.mat; const pcs = [];
    if (kind === 'camo') for (let k = 0; k < 5; k++) { const yy = y + (k / 4 - 0.5) * h * 0.8, ww = w * (0.35 + ((k * 37 + (s > 0 ? 11 : 0)) % 5) * 0.08); pcs.push(part(G().box, k % 2 ? '#3a4a2a' : '#6a5a3a', ww, h * 0.14, d * 1.03, ((k * 13) % 3 - 1) * w * 0.2, yy, 0, g, { noShadow: true })); }
    else { for (let k = 0; k < 4; k++) part(G().box, '#1a1a1a', w * 1.03, 0.012, d * 1.03, 0, y + (k / 3 - 0.5) * h * 0.85, 0, g, { noShadow: true }); for (const xx of [-0.3, 0.3]) part(G().box, '#1a1a1a', 0.012, h, d * 1.03, xx * w, y, 0, g, { noShadow: true }); }
    return pcs;
  }
  L.buildHuman = function (app, force) {
    if (app && app.special && (app.special === 'viktor' || app.special === 'daniel' || app.special === 'richard' || app.special === 'waechter' || app.special === 'baer' || app.special === 'titan')) return buildSpecial(app, force);
    const A = Object.assign({}, L.DEFAULT_CHAR, app || {});
    const bw = { duenn: 0.75, schmal: 0.87, normal: 1, kraeftig: 1.2, muskuloes: 1.32, extrem: 1.8 }[A.build] || 1;
    const hs = { sehr_klein: 0.85, klein: 0.92, mittel: 1, gross: 1.08, sehr_gross: 1.15 }[A.height] || 1;
    const root = new T.Group(), body = grp(root), hips = grp(body, 0, 0.95, 0);
    const box = G().box, sph = G().sph, cyl = G().cyl, cone = G().cone;
    const skin = A.skin, hc = A.hairColor, tc = A.topColor, pc = A.pantsColor, sc = A.shoes, ns = { noShadow: true };
    const legs = [], arms = [];

    // ---- Beine, Hose, Schuhe ----
    for (const s of [-1, 1]) {
      const leg = grp(hips, s * 0.11 * bw, 0, 0);
      const PT = A.pants, baggy = PT === 'baggy' || PT === 'baggycargo', skinny = PT === 'skinny';
      const lw = baggy ? 1.5 : skinny ? 0.86 : 1;
      part(box, PT === 'rock' ? skin : pc, 0.16 * bw * lw, 0.46, 0.17 * bw * lw, 0, -0.23, 0, leg);
      if (PT === 'camo' || PT === 'karo') patt(leg, 0.16 * bw, 0.46, 0.17 * bw, -0.23, PT, s);
      if (PT === 'baggycargo') part(box, shade(pc, 0.72), 0.035, 0.14, 0.12, s * 0.108 * bw, -0.27, 0, leg);
      if (baggy) for (let k = 0; k < 3; k++) part(box, shade(pc, 0.82), 0.244 * bw, 0.012, 0.258 * bw, 0, -0.08 - k * 0.13, 0, leg, ns);
      if (A.pants === 'cargo') part(box, shade(pc, 0.72), 0.03, 0.12, 0.1, s * 0.085 * bw, -0.26, 0, leg);
      if (A.pants === 'jogging') part(box, '#f2f2f2', 0.012, 0.46, 0.02, s * 0.081 * bw, -0.23, 0, leg, ns);
      if (A.pants === 'anzughose') part(box, shade(pc, 0.7), 0.008, 0.46, 0.005, 0, -0.23, 0.086 * bw, leg, ns);
      const knee = grp(leg, 0, -0.46, 0);
      const shortP = A.pants === 'kurz' || A.pants === 'rock';
      part(box, shortP ? skin : pc, 0.14 * bw * lw, 0.44, 0.15 * bw * lw, 0, -0.22, 0, knee);
      if (A.pants === 'camo' || A.pants === 'karo') patt(knee, 0.14 * bw, 0.44, 0.15 * bw, -0.22, A.pants, s);
      if (A.pants === 'cargoshorts') { part(box, skin, 0.13 * bw, 0.3, 0.14 * bw, 0, -0.29, 0, knee); part(box, pc, 0.18 * bw, 0.16, 0.19 * bw, 0, -0.06, 0, knee); part(box, shade(pc, 0.72), 0.03, 0.08, 0.09, s * 0.095 * bw, -0.06, 0, knee); }
      if (baggy) { part(box, shade(pc, 0.85), 0.25 * bw, 0.08, 0.27 * bw, 0, -0.36, 0.01, knee); part(box, pc, 0.24 * bw, 0.06, 0.28 * bw, 0, -0.43, 0.025, knee); part(box, shade(pc, 0.8), 0.215 * bw, 0.012, 0.23 * bw, 0, -0.18, 0, knee, ns); part(box, shade(pc, 0.8), 0.215 * bw, 0.012, 0.23 * bw, 0, -0.28, 0, knee, ns); }
      if (A.pants === 'schlag') part(box, pc, 0.21 * bw, 0.14, 0.22 * bw, 0, -0.38, 0.01, knee);
      if (A.pants === 'kurz') part(box, pc, 0.15 * bw, 0.06, 0.16 * bw, 0, -0.01, 0, knee);
      if (A.pants === 'jogging') { part(box, shade(pc, 0.8), 0.15 * bw, 0.05, 0.16 * bw, 0, -0.41, 0, knee); part(box, '#f2f2f2', 0.012, 0.36, 0.02, s * 0.071 * bw, -0.2, 0, knee, ns); }
      if (A.pants === 'cargo') part(box, shade(pc, 0.72), 0.03, 0.1, 0.09, s * 0.075 * bw, -0.15, 0, knee);
      if (A.pants === 'zerrissen') { part(box, skin, 0.08, 0.05, 0.01, 0.01, -0.03, 0.077 * bw, knee, ns); part(box, skin, 0.05, 0.03, 0.01, -0.02, 0.18, 0.086 * bw, leg, ns); }
      const st = A.shoeType;
      if (st === 'barfuss') part(box, skin, 0.13 * bw, 0.07, 0.24, 0, -0.475, 0.05, knee);
      else if (st === 'sandale') { part(box, skin, 0.13 * bw, 0.06, 0.23, 0, -0.47, 0.05, knee); part(box, sc, 0.15 * bw, 0.025, 0.26, 0, -0.505, 0.05, knee); part(box, sc, 0.14 * bw, 0.02, 0.03, 0, -0.455, 0.09, knee, ns); }
      else if (st === 'stiefel') { part(box, sc, 0.155 * bw, 0.2, 0.17 * bw, 0, -0.39, 0, knee); part(box, sc, 0.15 * bw, 0.1, 0.28, 0, -0.47, 0.05, knee); part(box, shade(sc, 0.6), 0.16 * bw, 0.03, 0.29, 0, -0.51, 0.05, knee); }
      else if (st === 'hightop') { part(box, sc, 0.155 * bw, 0.16, 0.18 * bw, 0, -0.41, 0.01, knee); part(box, sc, 0.15 * bw, 0.1, 0.27, 0, -0.47, 0.05, knee); part(box, '#f2f2f2', 0.16 * bw, 0.03, 0.28, 0, -0.51, 0.05, knee); }
      else if (st === 'chunky') { part(box, sc, 0.16 * bw, 0.11, 0.29, 0, -0.46, 0.05, knee); part(box, '#f2f2f2', 0.175 * bw, 0.07, 0.31, 0, -0.52, 0.05, knee); part(box, shade(sc, 0.7), 0.165 * bw, 0.02, 0.1, 0, -0.42, 0.12, knee, ns); }
      else if (st === 'skate') { part(box, sc, 0.165 * bw, 0.09, 0.28, 0, -0.475, 0.05, knee); part(box, '#f2f2f2', 0.17 * bw, 0.035, 0.29, 0, -0.515, 0.05, knee); part(box, '#f2f2f2', 0.168 * bw, 0.02, 0.15, 0, -0.45, 0.0, knee, ns); }
      else if (st === 'lackschuh') { part(box, sc, 0.14 * bw, 0.08, 0.27, 0, -0.48, 0.05, knee); part(box, '#ffffff', 0.05, 0.01, 0.06, 0.02, -0.438, 0.12, knee, { basic: true, noShadow: true, opacity: 0.35 }); }
      else { part(box, sc, 0.15 * bw, 0.1, 0.27, 0, -0.47, 0.05, knee); part(box, '#f2f2f2', 0.16 * bw, 0.03, 0.28, 0, -0.51, 0.05, knee); }
      legs.push({ leg, knee });
    }

    if (A.pants === 'baggy' || A.pants === 'baggycargo') { part(box, pc, 0.48 * bw, 0.2, 0.26 * bw, 0, -0.06, 0, hips); part(box, '#f2f2f2', 0.43 * bw, 0.03, 0.24 * bw, 0, 0.035, 0, hips, ns); for (let k = -2; k <= 2; k++) part(box, '#2a6ac0', 0.02, 0.031, 0.245 * bw, k * 0.07 * bw, 0.035, 0, hips, ns); }
    if (A.pants === 'rock') { part(box, pc, 0.44 * bw, 0.32, 0.27 * bw, 0, -0.14, 0, hips); part(box, shade(pc, 0.8), 0.46 * bw, 0.04, 0.29 * bw, 0, -0.29, 0, hips); for (let k = -2; k <= 2; k++) part(box, shade(pc, 0.8), 0.01, 0.3, 0.275 * bw, k * 0.08 * bw, -0.14, 0, hips, ns); }
    // ---- Oberkörper ----
    const torso = grp(hips);
    const TP = A.top, fz = 0.126 * bw;
    const coat = TP === 'lederjacke' ? shade(tc, 0.85) : tc;
    const shirtUnder = '#e8e2d4';
    const big = TP === 'oversize' ? 1.12 : TP === 'puffer' ? 1.16 : 1;
    part(box, TP === 'weste' ? shirtUnder : coat, 0.44 * bw * big, TP === 'oversize' ? 0.68 : 0.6, 0.25 * bw * big, 0, TP === 'oversize' ? 0.27 : 0.31, 0, torso);
    part(box, '#1c1c1c', 0.45 * bw, 0.06, 0.26 * bw, 0, 0.03, 0, torso);
    if (A.build === 'muskuloes' && (TP === 'tanktop' || TP === 'tshirt' || TP === 'trikot')) for (const s of [-1, 1]) part(box, shade(coat, 0.85), 0.17 * bw, 0.1, 0.01, s * 0.1 * bw, 0.47, fz + 0.002, torso, ns);
    switch (TP) {
      case 'tshirt': part(box, shade(tc, 0.8), 0.14, 0.03, 0.01, 0, 0.59, fz + 0.002, torso, ns); break;
      case 'oversize':
        part(box, shade(tc, 0.8), 0.16, 0.03, 0.01, 0, 0.59, fz * 1.12 + 0.002, torso, ns);
        part(box, shade(tc, 1.2), 0.16, 0.14, 0.01, 0, 0.38, fz * 1.12 + 0.003, torso, ns);
        part(box, shade(tc, 0.7), 0.1, 0.06, 0.012, 0, 0.38, fz * 1.12 + 0.005, torso, ns);
        break;
      case 'polo':
        for (const s of [-1, 1]) { const c = part(box, shade(tc, 0.85), 0.09, 0.05, 0.02, s * 0.045, 0.59, fz + 0.005, torso, ns); c.rotation.z = s * 0.45; }
        for (let k = 0; k < 2; k++) part(box, '#f2f2f2', 0.014, 0.014, 0.01, 0, 0.53 - k * 0.06, fz + 0.004, torso, ns);
        part(box, '#f2f2f2', 0.04, 0.03, 0.006, 0.09 * bw, 0.47, fz + 0.003, torso, ns);
        break;
      case 'flanell':
        for (let k = 0; k < 5; k++) part(box, shade(tc, 0.6), 0.442 * bw, 0.025, 0.252 * bw, 0, 0.1 + k * 0.11, 0, torso, ns);
        for (let k = -2; k <= 2; k++) part(box, shade(tc, 0.6), 0.025, 0.6, 0.252 * bw, k * 0.085 * bw, 0.31, 0, torso, ns);
        for (const s of [-1, 1]) { const c = part(box, shade(tc, 1.15), 0.08, 0.05, 0.02, s * 0.04, 0.58, fz + 0.005, torso, ns); c.rotation.z = s * 0.5; }
        for (let k = 0; k < 4; k++) part(box, '#e8e2d4', 0.015, 0.015, 0.01, 0, 0.5 - k * 0.11, fz + 0.006, torso, ns);
        break;
      case 'trainingsjacke':
        part(box, '#c8c8c8', 0.012, 0.56, 0.01, 0, 0.32, fz + 0.002, torso, ns);
        part(box, shade(tc, 0.8), 0.2, 0.06, 0.27 * bw, 0, 0.6, 0, torso);
        for (const s of [-1, 1]) part(box, '#f2f2f2', 0.015, 0.6, 0.255 * bw, s * 0.205 * bw, 0.31, 0, torso, ns);
        break;
      case 'puffer':
        for (let k = 0; k < 5; k++) part(box, shade(tc, 0.78), 0.45 * bw * big, 0.015, 0.255 * bw * big, 0, 0.08 + k * 0.12, 0, torso, ns);
        part(box, shade(tc, 0.9), 0.3, 0.1, 0.3 * bw, 0, 0.62, 0, torso);
        part(box, '#c8c8c8', 0.012, 0.56, 0.01, 0, 0.32, fz * 1.16 + 0.003, torso, ns);
        break;
      case 'mantel':
        part(box, tc, 0.46 * bw, 0.42, 0.27 * bw, 0, -0.2, 0, hips);
        for (const s of [-1, 1]) { const l = part(box, shade(tc, 0.8), 0.07, 0.3, 0.012, s * 0.08, 0.45, fz + 0.005, torso, ns); l.rotation.z = s * 0.3; }
        for (let k = 0; k < 3; k++) for (const s of [-1, 1]) part(box, '#1a1a1a', 0.018, 0.018, 0.01, s * 0.06, 0.32 - k * 0.12, fz + 0.004, torso, ns);
        part(box, shade(tc, 0.7), 0.46 * bw, 0.04, 0.28 * bw, 0, 0.12, 0, torso);
        break;
      case 'tanktop':
        for (const s of [-1, 1]) part(box, skin, 0.1 * bw, 0.09, 0.26 * bw, s * 0.17 * bw, 0.565, 0, torso);
        part(box, skin, 0.12, 0.08, 0.01, 0, 0.56, fz + 0.002, torso, ns);
        break;
      case 'hemd':
        for (const s of [-1, 1]) { const c = part(box, shade(tc, 1.15), 0.08, 0.05, 0.02, s * 0.04, 0.58, fz + 0.005, torso, ns); c.rotation.z = s * 0.5; }
        for (let k = 0; k < 4; k++) part(box, '#f2f2f2', 0.015, 0.015, 0.01, 0, 0.5 - k * 0.11, fz + 0.004, torso, ns);
        part(box, shade(tc, 0.75), 0.008, 0.52, 0.006, 0, 0.32, fz + 0.002, torso, ns);
        break;
      case 'pullover':
        part(box, shade(tc, 0.75), 0.16, 0.035, 0.01, 0, 0.6, fz + 0.002, torso, ns);
        part(box, shade(tc, 0.75), 0.45 * bw, 0.06, 0.26 * bw, 0, 0.06, 0, torso);
        for (let k = -2; k <= 2; k++) part(box, shade(tc, 0.88), 0.012, 0.4, 0.004, k * 0.06 * bw, 0.33, fz + 0.002, torso, ns);
        break;
      case 'hoodie':
        part(box, shade(tc, 0.85), 0.3, 0.2, 0.12, 0, 0.62, -0.16 * bw, torso);
        part(box, shade(tc, 0.7), 0.24 * bw, 0.14, 0.02, 0, 0.18, fz + 0.002, torso);
        for (const s of [-1, 1]) part(box, '#f2f2f2', 0.008, 0.1, 0.008, s * 0.04, 0.52, fz + 0.006, torso, ns);
        break;
      case 'jacke':
        part(box, shade(tc, 0.6), 0.02, 0.56, 0.01, 0, 0.32, fz + 0.002, torso, ns);
        part(box, shade(tc, 0.8), 0.46 * bw, 0.07, 0.27 * bw, 0, 0.6, 0, torso);
        for (const s of [-1, 1]) part(box, shade(tc, 0.7), 0.08, 0.06, 0.01, s * 0.12 * bw, 0.2, fz + 0.003, torso, ns);
        break;
      case 'lederjacke':
        for (const s of [-1, 1]) { const l = part(box, shade(coat, 0.7), 0.1, 0.22, 0.015, s * 0.07, 0.5, fz + 0.004, torso, ns); l.rotation.z = s * 0.35; }
        { const z = part(box, '#c8c8c8', 0.01, 0.45, 0.008, 0.03, 0.3, fz + 0.006, torso, ns); z.rotation.z = 0.12; }
        break;
      case 'regenjacke':
        part(box, shade(tc, 0.85), 0.3, 0.1, 0.28 * bw, 0, 0.62, 0, torso);
        part(box, shade(tc, 0.6), 0.02, 0.5, 0.01, 0, 0.34, fz + 0.002, torso, ns);
        for (const s of [-1, 1]) { part(box, shade(tc, 0.75), 0.1, 0.08, 0.012, s * 0.12 * bw, 0.18, fz + 0.004, torso, ns); part(box, '#f2f2f2', 0.008, 0.1, 0.008, s * 0.04, 0.55, fz + 0.008, torso, ns); }
        break;
      case 'weste':
        for (const s of [-1, 1]) part(box, tc, 0.19 * bw, 0.55, 0.27 * bw, s * 0.125 * bw, 0.32, 0, torso);
        part(box, tc, 0.44 * bw, 0.55, 0.02, 0, 0.32, -0.125 * bw, torso);
        for (let k = 0; k < 3; k++) part(box, '#d8b46a', 0.015, 0.015, 0.01, 0.035, 0.42 - k * 0.1, fz + 0.012, torso, ns);
        break;
      case 'anzug':
        part(box, shirtUnder, 0.12, 0.3, 0.01, 0, 0.45, fz + 0.002, torso, ns);
        part(box, '#8a1a1a', 0.04, 0.28, 0.012, 0, 0.44, fz + 0.006, torso, ns);
        for (const s of [-1, 1]) { const l = part(box, shade(tc, 0.75), 0.06, 0.26, 0.012, s * 0.08, 0.46, fz + 0.005, torso, ns); l.rotation.z = s * 0.3; }
        for (let k = 0; k < 2; k++) part(box, '#1a1a1a', 0.015, 0.015, 0.01, 0.03, 0.22 - k * 0.08, fz + 0.004, torso, ns);
        break;
      case 'trikot':
        for (const s of [-1, 1]) part(box, '#f2f2f2', 0.035, 0.6, 0.256 * bw, s * 0.16 * bw, 0.31, 0, torso, ns);
        part(box, '#f2f2f2', 0.06, 0.12, 0.01, -0.035, 0.38, fz + 0.003, torso, ns);
        part(box, '#f2f2f2', 0.06, 0.12, 0.01, 0.045, 0.38, fz + 0.003, torso, ns);
        part(box, tc, 0.025, 0.08, 0.012, 0.045, 0.38, fz + 0.006, torso, ns);
        break;
      case 'kittel':
        part(box, tc, 0.46 * bw, 0.3, 0.27 * bw, 0, -0.13, 0, hips);
        part(box, shade(tc, 0.8), 0.015, 0.8, 0.006, 0, 0.17, fz + 0.004, torso, ns);
        for (let k = 0; k < 4; k++) part(box, shade(tc, 0.6), 0.016, 0.016, 0.01, 0.025, 0.5 - k * 0.14, fz + 0.006, torso, ns);
        for (const s of [-1, 1]) part(box, shade(tc, 0.85), 0.09, 0.07, 0.01, s * 0.12 * bw, 0.15, fz + 0.004, torso, ns);
        break;
    }

    if (A.pants === 'latzhose') {
      part(box, pc, 0.26 * bw, 0.3, 0.02, 0, 0.2, fz + 0.012, torso);
      part(box, shade(pc, 0.75), 0.1, 0.07, 0.01, 0, 0.24, fz + 0.024, torso, ns);
      for (const s of [-1, 1]) { part(box, pc, 0.045, 0.32, 0.02, s * 0.1 * bw, 0.46, fz + 0.012, torso); part(box, pc, 0.045, 0.62, 0.02, s * 0.1 * bw, 0.31, -0.126 * bw - 0.01, torso); part(box, '#d8b46a', 0.03, 0.03, 0.01, s * 0.1 * bw, 0.34, fz + 0.024, torso, ns); }
      part(box, pc, 0.45 * bw, 0.1, 0.26 * bw, 0, 0.06, 0, torso);
    }
    // ---- Arme mit passenden Ärmeln ----
    const sleeve = { tshirt: 'short', trikot: 'short', tanktop: 'none', weste: 'short', oversize: 'short', polo: 'short' }[TP] || 'long';
    const slc = TP === 'weste' ? shirtUnder : coat;
    let hand = null;
    for (const s of [-1, 1]) {
      const arm = grp(torso, s * (0.22 * bw + 0.06), 0.55, 0);
      if (sleeve === 'long') part(box, slc, 0.12 * bw, 0.32, 0.13 * bw, 0, -0.16, 0, arm);
      else if (sleeve === 'short') { part(box, slc, (TP === 'oversize' ? 0.16 : 0.125) * bw, TP === 'oversize' ? 0.27 : 0.15, (TP === 'oversize' ? 0.17 : 0.135) * bw, 0, TP === 'oversize' ? -0.12 : -0.075, 0, arm); part(box, skin, 0.105 * bw, 0.18, 0.115 * bw, 0, -0.23, 0, arm); }
      else part(box, skin, 0.105 * bw, 0.32, 0.115 * bw, 0, -0.16, 0, arm);
      const elbow = grp(arm, 0, -0.32, 0);
      part(box, sleeve === 'long' ? slc : skin, 0.11 * bw, 0.3, 0.12 * bw, 0, -0.15, 0, elbow);
      if (sleeve === 'long' && (TP === 'pullover' || TP === 'hoodie' || TP === 'regenjacke' || TP === 'trainingsjacke')) part(box, shade(slc, 0.75), 0.115 * bw, 0.04, 0.125 * bw, 0, -0.28, 0, elbow);
      if (TP === 'trainingsjacke') { part(box, '#f2f2f2', 0.016, 0.32, 0.13 * bw, s * 0.062 * bw, -0.16, 0, arm, ns); part(box, '#f2f2f2', 0.016, 0.26, 0.125 * bw, s * 0.057 * bw, -0.13, 0, elbow, ns); }
      if (TP === 'puffer') { part(box, slc, 0.15 * bw, 0.3, 0.16 * bw, 0, -0.16, 0, arm); for (let k = 0; k < 3; k++) part(box, shade(slc, 0.78), 0.155 * bw, 0.012, 0.165 * bw, 0, -0.05 - k * 0.1, 0, arm, ns); }
      if (TP === 'flanell') for (let k = 0; k < 3; k++) part(box, shade(slc, 0.6), 0.123 * bw, 0.02, 0.133 * bw, 0, -0.06 - k * 0.1, 0, arm, ns);
      part(box, skin, 0.09, 0.1, 0.1, 0, -0.34, 0, elbow);
      arms.push({ arm, elbow });
      if (s === -1) hand = grp(elbow, 0, -0.36, 0.03);
    }

    // extremer Muskel-Körperbau: Bizeps, Schultern, Brust, Nacken, Bauchmuskeln
    if (A.build === 'extrem') {
      for (const a of arms) {
        part(sph, sleeve === 'long' ? slc : skin, 0.11, 0.13, 0.12, 0, -0.14, 0.05, a.arm);
        part(sph, sleeve === 'long' ? slc : skin, 0.13, 0.12, 0.13, 0, -0.02, 0, a.arm);
        part(sph, skin, 0.09, 0.12, 0.09, 0, -0.08, 0.03, a.elbow);
      }
      const chest = TP === 'tanktop' ? coat : coat;
      for (const s2 of [-1, 1]) {
        part(sph, chest, 0.17 * bw * 0.6, 0.12, 0.08, s2 * 0.1 * bw, 0.45, fz + 0.02, torso);
        part(sph, skin, 0.09, 0.07, 0.12, s2 * 0.13 * bw, 0.62, -0.02, torso);
      }
      if (TP === 'tanktop') for (let k = 0; k < 3; k++) for (const s2 of [-1, 1]) part(box, shade(coat, 0.8), 0.07, 0.05, 0.02, s2 * 0.045, 0.28 - k * 0.08, fz + 0.012, torso, { noShadow: true });
    }
    // ---- Kopf und Gesicht ----
    const neck = grp(torso, 0, 0.62, 0);
    part(box, skin, 0.1, 0.08, 0.1, 0, 0.02, 0, neck);
    const head = grp(neck, 0, 0.04, 0);
    part(box, skin, 0.25, 0.29, 0.26, 0, 0.15, 0, head);
    for (const s of [-1, 1]) part(box, shade(skin, 0.9), 0.025, 0.06, 0.05, s * 0.135, 0.16, -0.01, head, ns);
    const fz2 = 0.131;
    for (const s of [-1, 1]) {
      part(box, '#f4f4f0', 0.06, 0.04, 0.01, s * 0.058, 0.18, fz2, head, ns);
      part(box, A.eyes, 0.03, 0.034, 0.012, s * 0.058, 0.18, fz2 + 0.004, head, ns);
      part(box, '#0a0a0a', 0.012, 0.016, 0.013, s * 0.058, 0.18, fz2 + 0.006, head, ns);
      const b = A.brows;
      const bh = { dick: 0.03, duenn: 0.008, buschig: 0.036 }[b] || 0.016, bwid = b === 'buschig' ? 0.082 : 0.07;
      const by = b === 'hoch' ? 0.237 : b === 'gebogen' ? 0.225 : 0.218;
      const br = part(box, b === 'buschig' ? shade(hc, 0.85) : hc, bwid, bh, 0.012, s * 0.058, by, fz2 + 0.004, head, ns);
      if (b === 'boese') br.rotation.z = s * 0.3;
      if (b === 'traurig') br.rotation.z = -s * 0.3;
      if (b === 'gebogen') { br.scale.x = 0.04; br.position.x = s * 0.048; const b2 = part(box, hc, 0.035, bh, 0.012, s * 0.08, by - 0.008, fz2 + 0.004, head, ns); b2.rotation.z = -s * 0.5; }
    }
    // Nase
    if (A.nose === 'knubbel') part(sph, shade(skin, 0.9), 0.034, 0.03, 0.032, 0, 0.13, fz2 + 0.02, head, ns);
    else {
      const n = { klein: [0.03, 0.04, 0.03, 0.135], normal: [0.04, 0.06, 0.04, 0.135], gross: [0.055, 0.08, 0.06, 0.13], spitz: [0.03, 0.07, 0.07, 0.135],
        breit: [0.07, 0.05, 0.04, 0.13], stups: [0.04, 0.035, 0.035, 0.13], lang: [0.035, 0.1, 0.05, 0.13] }[A.nose] || [0.04, 0.06, 0.04, 0.135];
      const np = part(box, shade(skin, 0.9), n[0], n[1], n[2], 0, n[3], fz2 + n[2] / 2 - 0.005, head, ns);
      if (A.nose === 'stups') np.rotation.x = -0.4;
    }
    // Mund
    const mc = '#6a2a2a', m = A.mouth;
    if (m === 'laecheln' || m === 'grinsen' || m === 'traurig') {
      part(box, mc, m === 'grinsen' ? 0.09 : 0.07, 0.016, 0.01, 0, 0.075, fz2, head, ns);
      for (const s of [-1, 1]) { const c = part(box, mc, 0.03, 0.014, 0.01, s * (m === 'grinsen' ? 0.055 : 0.045), m === 'traurig' ? 0.068 : 0.083, fz2, head, ns); c.rotation.z = (m === 'traurig' ? -1 : 1) * s * 0.5; }
      if (m === 'grinsen') part(box, '#f0f0f0', 0.075, 0.012, 0.012, 0, 0.08, fz2 + 0.002, head, ns);
    } else if (m === 'zaehne') { part(box, '#3a1010', 0.08, 0.035, 0.01, 0, 0.075, fz2, head, ns); part(box, '#f4f4f0', 0.07, 0.013, 0.012, 0, 0.085, fz2 + 0.002, head, ns); }
    else if (m === 'offen') part(box, '#3a1010', 0.06, 0.04, 0.01, 0, 0.075, fz2, head, ns);
    else if (m === 'ueberrascht') part(box, '#3a1010', 0.032, 0.045, 0.01, 0, 0.072, fz2, head, ns);
    else if (m === 'schmollen') part(box, shade('#b05050', 0.9), 0.05, 0.03, 0.02, 0, 0.075, fz2 + 0.004, head, ns);
    else if (m === 'schief') { const c = part(box, mc, 0.085, 0.016, 0.01, 0.01, 0.078, fz2, head, ns); c.rotation.z = 0.25; }
    else part(box, m === 'ernst' ? '#4a2020' : mc, 0.09, m === 'ernst' ? 0.011 : 0.016, 0.01, 0, 0.078, fz2, head, ns);
    // Bart
    const bd = A.beard;
    if (bd === 'stoppel') part(box, shade(skin, 0.72), 0.256, 0.1, 0.266, 0, 0.06, 0, head, ns);
    if (bd === 'vollbart' || bd === 'langbart') { part(box, hc, 0.27, 0.13, 0.28, 0, 0.055, 0.005, head); part(box, hc, 0.16, 0.08, 0.06, 0, 0.0, 0.12, head); }
    if (bd === 'langbart') part(box, shade(hc, 0.9), 0.13, 0.2, 0.06, 0, -0.12, 0.12, head);
    if (bd === 'schnurrbart' || bd === 'ziegenbart') part(box, hc, 0.11, 0.025, 0.02, 0, 0.1, fz2 + 0.006, head, ns);
    if (bd === 'henkelbart') { part(box, hc, 0.1, 0.022, 0.02, 0, 0.1, fz2 + 0.006, head, ns); for (const s of [-1, 1]) { const e = part(box, hc, 0.045, 0.018, 0.02, s * 0.065, 0.115, fz2 + 0.006, head, ns); e.rotation.z = s * 0.7; } }
    if (bd === 'kinnbart' || bd === 'ziegenbart') part(box, hc, 0.06, bd === 'ziegenbart' ? 0.1 : 0.07, 0.04, 0, bd === 'ziegenbart' ? 0.0 : 0.03, 0.12, head, ns);
    if (bd === 'kinnstreifen') part(box, hc, 0.018, 0.05, 0.015, 0, 0.04, fz2 + 0.004, head, ns);
    if (bd === 'koteletten') for (const s of [-1, 1]) part(box, hc, 0.03, 0.12, 0.05, s * 0.128, 0.16, 0.05, head, ns);
    // Narben
    const scarC = '#8a3a3a';
    if (A.scar === 'wange') part(box, scarC, 0.012, 0.07, 0.01, 0.08, 0.12, fz2 + 0.002, head, ns);
    if (A.scar === 'auge') part(box, scarC, 0.012, 0.1, 0.01, -0.058, 0.18, fz2 + 0.009, head, ns);
    if (A.scar === 'stirn') { const sc2 = part(box, scarC, 0.09, 0.012, 0.01, 0.02, 0.255, fz2 + 0.002, head, ns); sc2.rotation.z = 0.2; }
    if (A.scar === 'kinn') part(box, scarC, 0.04, 0.01, 0.01, 0.02, 0.03, fz2 + 0.002, head, ns);
    if (A.scar === 'kreuz') for (const r of [0.7, -0.7]) { const c = part(box, scarC, 0.012, 0.07, 0.01, -0.08, 0.12, fz2 + 0.003, head, ns); c.rotation.z = r; }
    // Brille
    const gc = A.glassesColor, gl = A.glasses;
    if (gl === 'brille' || gl === 'eckig' || gl === 'sonnenbrille') {
      const t = gl === 'eckig' ? 0.014 : 0.008;
      for (const s of [-1, 1]) {
        const x = s * 0.058, y = 0.18, z = fz2 + 0.014;
        part(box, gl === 'sonnenbrille' ? '#0a0a0a' : '#bfe3ff', 0.07, 0.048, 0.004, x, y, z, head, gl === 'sonnenbrille' ? ns : { noShadow: true, opacity: 0.35 });
        part(box, gc, 0.078, t, 0.008, x, y + 0.026, z, head, ns); part(box, gc, 0.078, t, 0.008, x, y - 0.026, z, head, ns);
        part(box, gc, t, 0.056, 0.008, x - 0.037, y, z, head, ns); part(box, gc, t, 0.056, 0.008, x + 0.037, y, z, head, ns);
        part(box, gc, 0.008, 0.008, 0.13, s * 0.128, y + 0.01, 0.07, head, ns);
      }
      part(box, gc, 0.04, 0.008, 0.008, 0, 0.19, fz2 + 0.014, head, ns);
    } else if (gl === 'rund' || gl === 'monokel') {
      const ring = L._ringGeo || (L._ringGeo = new T.TorusGeometry(0.032, 0.006, 6, 16));
      for (const s of (gl === 'monokel' ? [-1] : [-1, 1])) {
        const r = new T.Mesh(ring, L.mat(gc)); r.position.set(s * 0.058, 0.18, fz2 + 0.014); head.add(r);
        part(cyl, '#bfe3ff', 0.03, 0.003, 0.03, s * 0.058, 0.18, fz2 + 0.013, head, { noShadow: true, opacity: 0.35 }).rotation.x = Math.PI / 2;
        if (gl === 'rund') part(box, gc, 0.008, 0.008, 0.13, s * 0.128, 0.19, 0.07, head, ns);
      }
      if (gl === 'rund') part(box, gc, 0.05, 0.008, 0.008, 0, 0.19, fz2 + 0.014, head, ns);
      else part(box, gc, 0.006, 0.12, 0.006, -0.085, 0.11, fz2 + 0.01, head, ns);
    } else if (gl === 'skibrille') {
      part(box, '#f2a020', 0.2, 0.055, 0.01, 0, 0.185, fz2 + 0.014, head, { noShadow: true, opacity: 0.75 });
      part(box, gc, 0.21, 0.065, 0.012, 0, 0.185, fz2 + 0.008, head, ns);
      part(box, gc, 0.265, 0.03, 0.275, 0, 0.185, 0, head, ns);
    } else if (gl === 'augenklappe') {
      part(box, '#0a0a0a', 0.06, 0.05, 0.01, 0.058, 0.18, fz2 + 0.012, head, ns);
      const st = part(box, '#0a0a0a', 0.3, 0.01, 0.01, 0, 0.21, fz2 + 0.008, head, ns); st.rotation.z = -0.3;
      part(box, '#0a0a0a', 0.262, 0.01, 0.272, 0, 0.23, 0, head, ns);
    }
    // Kopfbedeckung und Frisur
    const hat = A.hat, hcol = A.hatColor;
    const covered = ['muetze', 'beanie', 'cap', 'cap_rueck', 'helm', 'bandana', 'cowboy', 'zylinder', 'sonnenhut'].includes(hat);
    buildHair(head, A, covered);
    if (hat === 'muetze' || hat === 'beanie') {
      part(box, hcol, 0.28, 0.13, 0.29, 0, 0.34, 0, head);
      part(box, shade(hcol, 0.75), 0.29, 0.045, 0.3, 0, 0.285, 0, head);
      if (hat === 'beanie') part(sph, '#f2f2f2', 0.05, 0.05, 0.05, 0, 0.43, 0, head);
    }
    if (hat === 'cap' || hat === 'cap_rueck') {
      part(box, hcol, 0.27, 0.07, 0.28, 0, 0.33, 0, head);
      part(box, hcol, 0.22, 0.02, 0.12, 0, 0.3, hat === 'cap' ? 0.18 : -0.18, head);
      part(box, shade(hcol, 0.7), 0.03, 0.015, 0.03, 0, 0.37, 0, head, ns);
    }
    if (hat === 'helm') { part(box, hcol, 0.31, 0.2, 0.32, 0, 0.3, 0, head); part(box, '#101820', 0.27, 0.09, 0.02, 0, 0.2, 0.155, head, { opacity: 0.75 }); }
    if (hat === 'stirnband') part(box, hcol, 0.265, 0.04, 0.275, 0, 0.27, 0, head);
    if (hat === 'bandana') {
      part(box, hcol, 0.27, 0.06, 0.28, 0, 0.32, 0, head); part(box, shade(hcol, 0.8), 0.272, 0.04, 0.282, 0, 0.28, 0, head);
      for (const s of [-1, 1]) { const t = part(box, hcol, 0.03, 0.09, 0.02, s * 0.02, 0.24, -0.15, head); t.rotation.z = s * 0.3; }
    }
    if (hat === 'cowboy') { part(cyl, hcol, 0.24, 0.015, 0.24, 0, 0.3, 0, head); part(box, hcol, 0.18, 0.12, 0.2, 0, 0.37, 0, head); part(box, shade(hcol, 0.5), 0.185, 0.025, 0.205, 0, 0.32, 0, head, ns); part(box, shade(hcol, 0.8), 0.02, 0.03, 0.2, 0, 0.43, 0, head, ns); }
    if (hat === 'zylinder') { part(cyl, hcol, 0.17, 0.012, 0.17, 0, 0.3, 0, head); part(cyl, hcol, 0.11, 0.22, 0.11, 0, 0.415, 0, head); part(cyl, shade(hcol, 0.5), 0.112, 0.03, 0.112, 0, 0.33, 0, head, ns); }
    if (hat === 'sonnenhut') { part(cyl, hcol, 0.27, 0.012, 0.27, 0, 0.3, 0, head); part(sph, hcol, 0.14, 0.08, 0.14, 0, 0.32, 0, head); part(cyl, shade(hcol, 0.6), 0.142, 0.025, 0.142, 0, 0.32, 0, head, ns); }
    if (hat === 'krone') {
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        part(box, hcol, 0.06, 0.04, 0.012, Math.sin(a) * 0.12, 0.31, Math.cos(a) * 0.12, head).rotation.y = a;
        part(cone, hcol, 0.02, 0.05, 0.02, Math.sin(a) * 0.12, 0.355, Math.cos(a) * 0.12, head);
      }
      part(sph, '#c02a2a', 0.015, 0.015, 0.015, 0, 0.31, 0.125, head, ns);
    }
    root.scale.setScalar(hs);
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return { root, body, hips, torso, neck, head, legs, arms, hand, held: null, heldType: null, app: A, kind: 'human' };
  };

  // was der Mensch in der Hand hält
  L.setHeld = function (rig, type) {
    if (rig.heldType === type) return;
    if (rig.held) { rig.hand.remove(rig.held); rig.held = null; }
    rig.heldType = type;
    if (!type || type === 'leer') return;
    const m = L.buildItem(type, true);
    if (!m) return;
    rig.hand.add(m); rig.held = m;
  };

  // Animation Mensch
  L.animHuman = function (r, s) {
    const legs = r.legs, arms = r.arms, ph = s.phase || 0, sp = s.speed || 0;
    r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
    const HY = (r.hipY || 0.95) - 0.95;
    if (r.cape) r.cape.rotation.x = 0.06 + (s.mode === 'run' ? 0.55 : s.mode === 'walk' ? 0.18 : 0.1) * Math.min(1, sp + 0.05) + Math.sin(ph * 2) * 0.04 * sp;
    r.hips.position.y = 0.95 + HY; r.torso.rotation.set(0, 0, 0); r.neck.rotation.set(0, 0, 0);
    for (const l of legs) { l.leg.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); }
    for (const a of arms) { a.arm.rotation.set(0, 0, 0); a.elbow.rotation.set(0, 0, 0); }
    const m = s.mode;
    if (m === 'dead') {
      r.body.rotation.x = -Math.PI / 2; r.body.position.set(0, 0.14, -0.95);
      arms[0].arm.rotation.z = 1.2; arms[1].arm.rotation.z = -1.4; legs[0].leg.rotation.z = 0.25; legs[1].leg.rotation.z = -0.2;
      return;
    }
    if (m === 'tumble') {
      r.body.rotation.x = s.tumble || 0; r.body.position.y = 0.4;
      arms[0].arm.rotation.z = 2; arms[1].arm.rotation.z = -2; legs[0].leg.rotation.x = -0.6; legs[1].leg.rotation.x = 0.5;
      return;
    }
    if (m === 'scooter') {
      legs[0].leg.rotation.x = -0.18; legs[1].leg.rotation.x = 0.22;
      legs[0].knee.rotation.x = 0.25; legs[1].knee.rotation.x = 0.15;
      for (const a of arms) { a.arm.rotation.x = -0.95; a.elbow.rotation.x = -0.35; }
      r.torso.rotation.x = 0.12;
      return;
    }
    if (m === 'sit' || m === 'ride') {
      r.hips.position.y = (m === 'ride' ? 0.75 : 0.55) + HY;
      for (const l of legs) { l.leg.rotation.x = m === 'ride' ? -1.1 : -1.45; l.knee.rotation.x = m === 'ride' ? 1.3 : 1.45; }
      legs[0].leg.rotation.z = m === 'ride' ? 0.25 : 0; legs[1].leg.rotation.z = m === 'ride' ? -0.25 : 0;
      for (const a of arms) { a.arm.rotation.x = -1.05; a.elbow.rotation.x = -0.35; }
      r.torso.rotation.x = m === 'ride' ? 0.3 : 0;
      return;
    }
    if (m === 'crawl') {
      r.body.rotation.x = Math.PI / 2 * 0.94; r.body.position.set(0, 0.2, -0.9);
      r.neck.rotation.x = -1.15;
      for (let i = 0; i < 2; i++) {
        const w = Math.sin(ph + i * Math.PI) * sp;
        arms[i].arm.rotation.x = -2.6 + w * 0.55; arms[i].elbow.rotation.x = -0.6 - Math.max(0, w) * 0.5;
        legs[i].leg.rotation.x = -w * 0.35; legs[i].knee.rotation.x = 0.3 + Math.max(0, -w) * 0.8;
        legs[i].leg.rotation.z = (i ? -1 : 1) * 0.12;
      }
    } else if (m === 'crouch') {
      r.hips.position.y = 0.62 + HY; r.torso.rotation.x = 0.4; r.neck.rotation.x = -0.3;
      for (let i = 0; i < 2; i++) {
        const w = Math.sin(ph + i * Math.PI) * sp;
        legs[i].leg.rotation.x = -1.05 + w * 0.4; legs[i].knee.rotation.x = 1.55 - w * 0.25;
        arms[i].arm.rotation.x = -0.4 - w * 0.3; arms[i].elbow.rotation.x = -0.7;
      }
    } else if (m === 'jump') {
      for (const l of legs) { l.leg.rotation.x = -0.6; l.knee.rotation.x = 1.0; }
      arms[0].arm.rotation.z = 0.5; arms[1].arm.rotation.z = -0.5; arms[0].arm.rotation.x = arms[1].arm.rotation.x = -0.6;
    } else {
      const run = m === 'run', amp = (run ? 0.95 : 0.55) * sp;
      r.hips.position.y = 0.95 + HY + (run ? Math.abs(Math.sin(ph)) * 0.06 : Math.abs(Math.sin(ph)) * 0.025 * sp);
      r.torso.rotation.x = run ? 0.25 : 0.03;
      for (let i = 0; i < 2; i++) {
        const w = Math.sin(ph + i * Math.PI);
        legs[i].leg.rotation.x = w * amp;
        legs[i].knee.rotation.x = Math.max(0, Math.sin(ph + i * Math.PI - 1.4)) * (run ? 1.5 : 0.8) * sp;
        arms[i].arm.rotation.x = -w * amp * 0.85;
        arms[i].elbow.rotation.x = run ? -1.3 : -0.2 * sp;
      }
      if (sp < 0.05) { const b = Math.sin(ph * 0.3) * 0.02; r.torso.rotation.x = b; arms[0].arm.rotation.z = 0.06; arms[1].arm.rotation.z = -0.06; }
    }
    // Oberkörper-Aktionen (rechter Arm = arms[0] hat die Hand)
    const ra = arms[0], la = arms[1];
    // Schusswaffen logisch halten: Lauf nach vorne (nicht hängend wie ein Schwert), lange Waffen mit beiden Händen
    { const ht = r.heldType, hd = ht && L.ITEMS && L.ITEMS[ht];
      if (hd && hd.slot === 'waffe' && (hd.range || 0) >= 30 && !hd.hero && !hd.gauntlet && !hd.admin && m !== 'crawl' && !s.aim && !(s.swing !== undefined && s.swing >= 0) && !s.eat) {
        const two = /gewehr|schrot|sniper|raketen|armbrust|flinte|mg|minigun|bazooka|laser/.test(ht);
        ra.arm.rotation.set(m === 'run' ? -0.35 : -0.55, 0, 0.05); ra.elbow.rotation.x = two ? -1.2 : -1.05;
        if (two) { la.arm.rotation.set(m === 'run' ? -0.75 : -0.95, 0, -0.55); la.elbow.rotation.x = -1.05; }
      } }
    if (s.aim) {
      ra.arm.rotation.set(-Math.PI / 2 - (s.pitch || 0), 0, 0); ra.elbow.rotation.x = 0;
      la.arm.rotation.set(-1.35 - (s.pitch || 0), 0, -0.55); la.elbow.rotation.x = -0.5;
    }
    if (s.swing !== undefined && s.swing >= 0) {
      const t = s.swing;
      ra.arm.rotation.x = t < 0.35 ? L.lerp(-0.3, -2.9, t / 0.35) : L.lerp(-2.9, -0.4, Math.min(1, (t - 0.35) / 0.2));
      ra.elbow.rotation.x = t < 0.35 ? -0.8 : -0.15;
    }
    if (s.eat) { ra.arm.rotation.x = -1.9 + Math.sin(ph * 4) * 0.08; ra.elbow.rotation.x = -1.9; ra.arm.rotation.z = 0.35; }
    if (s.throwT !== undefined && s.throwT >= 0) {
      const t = s.throwT;
      ra.arm.rotation.x = t < 0.4 ? L.lerp(0, -2.8, t / 0.4) : L.lerp(-2.8, -1.0, Math.min(1, (t - 0.4) / 0.2));
    }
    if (m === 'crawl' && (s.aim || s.swing >= 0)) { ra.arm.rotation.x -= 0.6; }
  };

  // ---------- Viktor (vier Varianten) ----------
  const VIK = {
    grey: { body: '#8a867d', dark: '#4b4842', face: '#d8d1c1', hat: true },
    red: { body: '#7b2a24', dark: '#40140f', face: '#cdbfae', scarf: true },
    blue: { body: '#3b4e68', dark: '#1c2738', face: '#c6cbd3', tilt: 0.35 },
    lange: { body: '#2c2925', dark: '#141210', face: '#ebe5d8' }
  };
  let badgeTex = null, danielTex = null;
  L.buildViktor = function (v) {
    const V = VIK[v] || VIK.grey, s = v === 'lange' ? 1.25 : 1;
    const box = G().box, sph = G().sph;
    const root = new T.Group(), body = grp(root), hips = grp(body, 0, 1.46 * s, 0);
    const legs = [], arms = [];
    for (const sd of [-1, 1]) {
      const leg = grp(hips, sd * 0.07 * s, 0, 0);
      part(box, V.body, 0.065 * s, 0.73 * s, 0.065 * s, 0, -0.365 * s, 0, leg);
      const knee = grp(leg, 0, -0.73 * s, 0);
      part(box, V.body, 0.055 * s, 0.73 * s, 0.055 * s, 0, -0.365 * s, 0, knee);
      part(box, V.dark, 0.07 * s, 0.04 * s, 0.22 * s, 0, -0.74 * s, 0.07 * s, knee);
      legs.push({ leg, knee });
    }
    const torso = grp(hips);
    part(box, V.body, 0.1 * s, 0.5 * s, 0.075 * s, 0, 0.25 * s, 0, torso);
    part(box, V.body, 0.19 * s, 0.42 * s, 0.085 * s, 0, 0.68 * s, 0, torso);
    for (let i = 0; i < 4; i++) part(box, V.dark, 0.12 * s, 0.014 * s, 0.087 * s, 0, (0.12 + i * 0.09) * s, 0, torso, { noShadow: true });
    if (!badgeTex) badgeTex = L.textTex('VIKTOR', 128, 40, '#d9d3c3', '#111', 'bold 26px monospace');
    const badge = new T.Mesh(new T.PlaneGeometry(0.17 * s, 0.055 * s), new T.MeshLambertMaterial({ map: badgeTex }));
    badge.position.set(0, 0.78 * s, 0.044 * s); torso.add(badge);
    const neck = grp(torso, 0, 0.9 * s, 0);
    part(box, V.face, 0.035 * s, 0.3 * s, 0.035 * s, 0, 0.15 * s, 0, neck);
    const head = grp(neck, 0, 0.29 * s, 0);
    part(sph, V.face, 0.075 * s, 0.19 * s, 0.08 * s, 0, 0.17 * s, 0, head);
    part(sph, shade(V.face, 0.75), 0.05 * s, 0.18 * s, 0.07 * s, 0.03 * s, 0.17 * s, -0.01 * s, head, { noShadow: true });
    for (const sd of [-1, 1]) {
      const sock = part(sph, '#050404', 0.022 * s, 0.052 * s, 0.014 * s, sd * 0.032 * s, 0.24 * s, 0.07 * s, head, { noShadow: true });
      sock.rotation.z = sd * 0.15;
      part(sph, '#fffae6', 0.008 * s, 0.008 * s, 0.006 * s, sd * 0.032 * s, 0.232 * s, 0.083 * s, head, { basic: true, noShadow: true });
    }
    const mouth = part(sph, '#050404', 0.02 * s, 0.02 * s, 0.012 * s, 0, 0.085 * s, 0.075 * s, head, { noShadow: true });
    const teeth = grp(head, 0, 0.085 * s, 0.085 * s);
    for (let k = -3; k <= 3; k++) part(box, '#e9e2cf', 0.006 * s, 0.014 * s, 0.004 * s, k * 0.009 * s, 0, 0, teeth, { noShadow: true });
    teeth.visible = false;
    if (V.hat) {
      part(G().cyl, '#121010', 0.11 * s, 0.012 * s, 0.11 * s, 0, 0.355 * s, 0, head);
      part(G().cyl, '#121010', 0.07 * s, 0.2 * s, 0.07 * s, 0, 0.46 * s, 0, head);
    }
    if (V.scarf) {
      part(box, '#4a120e', 0.1 * s, 0.07 * s, 0.1 * s, 0, 0.03 * s, 0, neck);
      part(box, '#4a120e', 0.04 * s, 0.32 * s, 0.02 * s, 0.035 * s, -0.12 * s, 0.05 * s, neck);
    }
    for (const sd of [-1, 1]) {
      const arm = grp(torso, sd * 0.11 * s, 0.88 * s, 0);
      part(box, V.body, 0.048 * s, 0.84 * s, 0.048 * s, 0, -0.42 * s, 0, arm);
      const elbow = grp(arm, 0, -0.84 * s, 0);
      part(box, V.body, 0.042 * s, 1.1 * s, 0.042 * s, 0, -0.55 * s, 0, elbow);
      const hand = grp(elbow, 0, -1.1 * s, 0);
      const fingers = [];
      for (let f = 0; f < 4; f++) {
        const fg = grp(hand, (f - 1.5) * 0.02 * s, 0, 0);
        part(box, V.body, 0.013 * s, 0.24 * s, 0.013 * s, 0, -0.12 * s, 0, fg);
        fg.rotation.z = (f - 1.5) * 0.1; fingers.push(fg);
      }
      arms.push({ arm, elbow, hand, fingers });
    }
    return { root, body, hips, torso, neck, head, legs, arms, mouth, teeth, s, tilt: V.tilt || 0, kind: 'viktor' };
  };
  L.animViktor = function (r, st) {
    const s = r.s, ph = st.phase || 0, m = st.mode;
    r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
    r.hips.position.y = 1.46 * s; r.torso.rotation.set(0, 0, 0); r.neck.rotation.set(0, 0, r.tilt);
    r.head.rotation.set(0, 0, 0);
    for (const l of r.legs) { l.leg.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); }
    for (const a of r.arms) { a.arm.rotation.set(0, 0, 0); a.elbow.rotation.set(0, 0, 0); for (const f of a.fingers) f.rotation.x = 0; }
    r.mouth.scale.set(0.02 * s, 0.02 * s, 0.012 * s); r.teeth.visible = false;
    if (m === 'dead') {
      r.body.rotation.x = -Math.PI / 2; r.body.position.set(0, 0.08, -1.4 * s);
      r.arms[0].arm.rotation.z = 1.4; r.arms[1].arm.rotation.z = -1.2; r.neck.rotation.z = 0.8;
      return;
    }
    if (m === 'crawl') {
      // Jagd-Sprint: weit vorgebeugt, riesige Schritte, lange Arme schleudern hinterher, Kopf zuckt
      const b = Math.abs(Math.sin(ph));
      r.hips.position.y = 1.4 * s + b * 0.14 * s;
      r.torso.rotation.x = 0.5 + Math.sin(ph * 2) * 0.05;
      r.body.rotation.z = Math.sin(ph) * 0.06;
      for (let i = 0; i < 2; i++) {
        const w = Math.sin(ph + i * Math.PI);
        r.legs[i].leg.rotation.x = -w * 0.85 - 0.1;
        r.legs[i].knee.rotation.x = 0.2 + Math.max(0, Math.sin(ph + i * Math.PI + 1.4)) * 1.8;
        r.arms[i].arm.rotation.x = w * 0.7 - 0.25;
        r.arms[i].arm.rotation.z = (i ? -1 : 1) * 0.28;
        r.arms[i].elbow.rotation.x = -0.35 - Math.max(0, -w) * 0.6;
        for (const f of r.arms[i].fingers) f.rotation.x = -0.7;
      }
      r.neck.rotation.set(-0.55 + Math.sin(ph * 2) * 0.08, Math.sin(ph * 0.9) * 0.15, r.tilt + Math.sin(ph * 3.7) * 0.2);
      r.mouth.scale.set(0.035 * s, 0.05 * s, 0.012 * s); r.teeth.visible = true;
      return;
    }
    if (m === 'alert') {
      // Kopf ruckt zum Geräusch, Arme spreizen sich, Maul auf
      r.neck.rotation.set(-0.25, 0, r.tilt + 0.65);
      r.torso.rotation.x = -0.08;
      r.arms[0].arm.rotation.set(-0.3, 0, 0.45); r.arms[1].arm.rotation.set(-0.3, 0, -0.45);
      for (const a of r.arms) for (const f of a.fingers) f.rotation.x = -0.5;
      r.mouth.scale.set(0.035 * s, 0.05 * s, 0.012 * s); r.teeth.visible = true;
      return;
    }
    const run = m === 'run', walk = m === 'walk';
    if (run || walk) {
      const amp = run ? 0.75 : 0.42;
      r.torso.rotation.x = run ? 0.3 : 0.08;
      r.hips.position.y = 1.46 * s + Math.abs(Math.sin(ph)) * 0.05 * s;
      for (let i = 0; i < 2; i++) {
        const w = Math.sin(ph + i * Math.PI);
        r.legs[i].leg.rotation.x = w * amp;
        r.legs[i].knee.rotation.x = Math.max(0, Math.sin(ph + i * Math.PI - 1.3)) * (run ? 1.2 : 0.6);
        r.arms[i].arm.rotation.x = -w * amp * 0.6 + (run ? -0.3 : 0);
        r.arms[i].arm.rotation.z = (i ? -1 : 1) * 0.08;
        r.arms[i].elbow.rotation.x = -0.15;
      }
      r.neck.rotation.x = Math.sin(ph * 0.5) * 0.1;
    } else if (m === 'search' || m === 'idle') {
      r.neck.rotation.y = Math.sin(ph * 0.6) * 0.9;
      r.neck.rotation.z = r.tilt + Math.sin(ph * 0.37) * 0.35;
      r.arms[0].arm.rotation.z = 0.08 + Math.sin(ph * 0.5) * 0.04; r.arms[1].arm.rotation.z = -0.08;
    }
    if (m === 'attack') {
      const t = st.atk || 0;
      r.torso.rotation.x = 0.3 + t * 0.3;
      for (const a of r.arms) { a.arm.rotation.x = L.lerp(-0.5, -1.9, Math.min(1, t * 2)); a.elbow.rotation.x = -0.2; for (const f of a.fingers) f.rotation.x = -0.4; }
      r.arms[0].arm.rotation.z = 0.25; r.arms[1].arm.rotation.z = -0.25;
      r.mouth.scale.set(0.04 * s, 0.06 * s, 0.012 * s); r.teeth.visible = true;
    }
  };

  // ---------- Roller-Viktor: Viktor auf einem E-Roller ----------
  L.buildRollerViktor = function () {
    const r = L.buildViktor(L.pick(['grey', 'red', 'blue'])), sc = grp(r.root);
    part(G().box, '#1a1a1a', 0.3, 0.1, 1.2, 0, 0.22, 0, sc); part(G().box, '#e03a2a', 0.31, 0.03, 1.2, 0, 0.17, 0, sc);
    const stem = part(G().box, '#2a2a2a', 0.07, 1.3, 0.07, 0, 0.85, 0.58, sc); stem.rotation.x = -0.15;
    part(G().box, '#2a2a2a', 0.7, 0.05, 0.05, 0, 1.48, 0.68, sc);
    const wg = new T.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2); r.wheels = [];
    for (const z of [0.6, -0.55]) { const w = new T.Mesh(wg, L.mat('#111')); w.scale.set(0.1, 0.17, 0.17); w.position.set(0, 0.17, z); sc.add(w); r.wheels.push(w); }
    r.scooter = sc; return r;
  };
  L.animRollerViktor = function (r, s) {
    const m = s.mode;
    L.animViktor(r, { mode: m === 'attack' || m === 'dead' || m === 'alert' ? m : 'walk', phase: 0, speed: 0, atk: s.atk });
    if (m !== 'dead') { r.body.position.y += 0.3; r.legs[0].leg.rotation.x = 0.05; r.legs[1].leg.rotation.x = -0.05; for (const a of r.arms) { a.arm.rotation.x = -1.2; } }
    const sp = m === 'run' || m === 'crawl' ? 1 : m === 'walk' ? 0.4 : 0;
    for (const w of r.wheels) w.rotation.x += sp * 0.6;
    r.scooter.visible = m !== 'dead';
  };
  // ---------- Capybara-Daniel: Daniel reitet ein Capybara ----------
  L.buildCapyDaniel = function () {
    const r = L.buildDaniel(), cap = grp(r.root), br = '#8a5a3a', dk = '#6a4228';
    part(G().sph, br, 0.75, 0.6, 1.15, 0, 0.9, 0, cap);
    const head = grp(cap, 0, 1.15, 1.05); part(G().box, br, 0.6, 0.55, 0.75, 0, 0, 0.1, head); part(G().box, dk, 0.5, 0.35, 0.2, 0, -0.08, 0.5, head);
    for (const s of [-1, 1]) { part(G().sph, '#111', 0.06, 0.06, 0.04, s * 0.22, 0.12, 0.35, head); part(G().sph, dk, 0.1, 0.1, 0.06, s * 0.24, 0.32, -0.15, head); }
    r.capLegs = [];
    for (const [x, z] of [[-0.45, 0.6], [0.45, 0.6], [-0.45, -0.6], [0.45, -0.6]]) { const l = grp(cap, x, 0.6, z); part(G().box, dk, 0.22, 0.6, 0.25, 0, -0.3, 0, l); r.capLegs.push(l); }
    r.capy = cap; return r;
  };
  L.animCapyDaniel = function (r, s) {
    const m = s.mode;
    L.animDaniel(r, { mode: m === 'attack' || m === 'dead' || m === 'alert' ? m : 'walk', phase: 0, speed: 0, atk: s.atk });
    if (m !== 'dead') { r.body.position.y += 1.0; for (const l of r.legs) { l.leg.rotation.x = -1.1; l.knee.rotation.x = 1.3; } r.legs[0].leg.rotation.z = 0.5; r.legs[1].leg.rotation.z = -0.5; }
    const sp = m === 'run' || m === 'crawl' ? 1 : m === 'walk' ? 0.5 : 0, ph = (s.phase || 0) * 2;
    r.capLegs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.6 * sp; });
    r.capy.position.y = Math.abs(Math.sin(ph)) * 0.08 * sp; r.capy.visible = m !== 'dead';
  };
  // ---------- Daniel ----------
  L.buildDaniel = function () {
    const box = G().box, sph = G().sph, sk = '#8f766a', sd = '#5c4840';
    const root = new T.Group(), body = grp(root), hips = grp(body, 0, 1.15, 0);
    const legs = [], arms = [];
    for (const s of [-1, 1]) {
      const leg = grp(hips, s * 0.23, 0, 0);
      part(box, sk, 0.34, 0.6, 0.38, 0, -0.3, 0, leg);
      part(box, '#24252a', 0.4, 0.38, 0.44, 0, -0.14, 0, leg);
      const knee = grp(leg, 0, -0.6, 0);
      part(box, sk, 0.28, 0.5, 0.3, 0, -0.25, 0, knee);
      part(box, '#161311', 0.3, 0.1, 0.44, 0, -0.52, 0.06, knee);
      legs.push({ leg, knee });
    }
    const torso = grp(hips);
    part(box, sk, 0.78, 0.42, 0.5, 0, 0.21, 0, torso);
    part(box, '#121214', 0.82, 0.13, 0.54, 0, 0.02, 0, torso);
    if (!danielTex) danielTex = L.textTex('DANIEL', 128, 32, '#121214', '#d2b46a', 'bold 24px monospace');
    const plate = new T.Mesh(new T.PlaneGeometry(0.4, 0.1), new T.MeshLambertMaterial({ map: danielTex }));
    plate.position.set(0, 0.02, 0.272); torso.add(plate);
    part(box, sk, 1.2, 0.62, 0.64, 0, 0.72, 0, torso);
    for (const s of [-1, 1]) part(box, sd, 0.5, 0.24, 0.1, s * 0.27, 0.8, 0.31, torso);
    for (let r = 0; r < 3; r++) for (const s of [-1, 1]) part(box, sd, 0.13, 0.09, 0.06, s * 0.08, 0.34 + r * 0.11, 0.25, torso, { noShadow: true });
    part(box, sk, 0.62, 0.22, 0.42, 0, 1.08, -0.03, torso);
    for (const s of [-1, 1]) part(sph, sk, 0.32, 0.3, 0.32, s * 0.64, 0.95, 0, torso);
    const neck = grp(torso, 0, 1.12, 0);
    const head = grp(neck, 0, 0, 0.04);
    part(box, sk, 0.3, 0.36, 0.32, 0, 0.2, 0, head);
    part(box, '#2e221e', 0.32, 0.07, 0.34, 0, 0.4, 0, head);
    part(box, '#2e221e', 0.3, 0.035, 0.03, 0, 0.27, 0.165, head, { noShadow: true });
    for (const s of [-1, 1]) part(sph, '#ff3a20', 0.025, 0.02, 0.01, s * 0.07, 0.24, 0.165, head, { basic: true, noShadow: true });
    const mouth = part(box, '#080505', 0.08, 0.02, 0.01, 0, 0.1, 0.165, head, { noShadow: true });
    for (const s of [-1, 1]) {
      const arm = grp(torso, s * 0.74, 0.9, 0);
      part(sph, sk, 0.22, 0.36, 0.22, 0, -0.3, 0, arm);
      part(box, 'rgb(110,50,55)', 0.02, 0.4, 0.02, s * 0.12, -0.3, 0.12, arm, { noShadow: true });
      const elbow = grp(arm, 0, -0.6, 0);
      part(sph, sk, 0.18, 0.32, 0.18, 0, -0.28, 0, elbow);
      part(box, sd, 0.26, 0.24, 0.26, 0, -0.62, 0, elbow);
      arms.push({ arm, elbow });
    }
    return { root, body, hips, torso, neck, head, legs, arms, mouth, kind: 'daniel' };
  };
  L.animDaniel = function (r, st) {
    const ph = st.phase || 0, m = st.mode;
    r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
    r.hips.position.y = 1.15; r.torso.rotation.set(0, 0, 0); r.neck.rotation.set(0, 0, 0);
    for (const l of r.legs) { l.leg.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); }
    for (let i = 0; i < 2; i++) { r.arms[i].arm.rotation.set(0, 0, (i ? -1 : 1) * 0.35); r.arms[i].elbow.rotation.set(-0.3, 0, 0); }
    r.mouth.scale.y = 0.02;
    if (m === 'dead') { r.body.rotation.x = -Math.PI / 2; r.body.position.set(0, 0.3, -1.1); return; }
    if (m === 'alert') {
      // Daniel richtet sich auf, ballt die Fäuste und brüllt
      r.torso.rotation.x = -0.12; r.neck.rotation.set(-0.2, 0, 0);
      for (let i = 0; i < 2; i++) { r.arms[i].arm.rotation.set(-0.7, 0, (i ? -1 : 1) * 0.6); r.arms[i].elbow.rotation.x = -1.4; }
      r.mouth.scale.y = 0.06;
      return;
    }
    if (m === 'run') {
      // Sprint mit Brust raus, Knie bis zum Bauch, Arme pumpen wie verrückt, großes Federn
      const b = Math.abs(Math.sin(ph));
      r.hips.position.y = 1.15 + b * 0.16;
      r.torso.rotation.x = -0.06; r.body.rotation.z = Math.sin(ph) * 0.09;
      for (let i = 0; i < 2; i++) {
        const w = Math.sin(ph + i * Math.PI);
        r.legs[i].leg.rotation.x = w > 0 ? -w * 1.7 : -w * 0.45;
        r.legs[i].knee.rotation.x = w > 0 ? w * 1.9 : -w * 0.2;
        r.arms[i].arm.rotation.x = w > 0 ? w * 0.9 : w * 2.3;
        r.arms[i].arm.rotation.z = (i ? -1 : 1) * 0.22;
        r.arms[i].elbow.rotation.x = -1.7;
      }
      r.neck.rotation.set(Math.sin(ph * 2) * 0.18, 0, Math.sin(ph) * 0.1);
      r.mouth.scale.y = 0.055;
    } else if (m === 'walk') {
      const run = false, amp = 0.38;
      r.torso.rotation.x = run ? 0.32 : 0.05;
      r.body.rotation.z = Math.sin(ph) * (run ? 0.04 : 0.07);
      r.hips.position.y = 1.15 + Math.abs(Math.sin(ph)) * (run ? 0.08 : 0.03);
      for (let i = 0; i < 2; i++) {
        const w = Math.sin(ph + i * Math.PI);
        r.legs[i].leg.rotation.x = w * amp; r.legs[i].knee.rotation.x = Math.max(0, Math.sin(ph + i * Math.PI - 1.3)) * (run ? 1.2 : 0.6);
        r.arms[i].arm.rotation.x = -w * amp * 0.7; r.arms[i].elbow.rotation.x = run ? -1.2 : -0.4;
      }
      if (run) r.mouth.scale.y = 0.05;
    } else if (m === 'search' || m === 'idle') {
      r.neck.rotation.y = Math.sin(ph * 0.5) * 0.7;
      r.torso.scale.x = 1 + Math.sin(ph * 1.5) * 0.015;
    }
    if (m === 'attack') {
      const t = st.atk || 0, up = t < 0.5;
      for (const a of r.arms) { a.arm.rotation.x = up ? L.lerp(-0.3, -2.9, t * 2) : L.lerp(-2.9, -0.6, Math.min(1, (t - 0.5) * 4)); a.elbow.rotation.x = -0.3; }
      r.torso.rotation.x = up ? -0.15 : 0.4;
      r.mouth.scale.y = 0.06;
    }
  };

  // ---------- Stelzer (Alien-Läufer) und Koloss ----------
  const _d = new T.Vector3(), _b = new T.Vector3(), _o = new T.Vector3();
  L.ik = function (hip, foot, a, b, out, outward) {
    _d.subVectors(foot, hip);
    let len = _d.length();
    len = L.clamp(len, Math.abs(a - b) + 0.01, a + b - 0.01);
    _d.normalize();
    const along = (a * a - b * b + len * len) / (2 * len), h = Math.sqrt(Math.max(0, a * a - along * along));
    _b.copy(outward).multiplyScalar(0.35).add(UP).normalize();
    _b.addScaledVector(_d, -_b.dot(_d)).normalize();
    out.copy(hip).addScaledVector(_d, along).addScaledVector(_b, h);
  };
  L.seg = function (m, a, b) {
    _o.subVectors(b, a);
    const len = _o.length();
    m.position.copy(a).addScaledVector(_o, 0.5);
    m.quaternion.setFromUnitVectors(UP, _o.normalize());
    m.scale.y = len;
  };
  function alienLegs(root, n, r1, r2, mat) {
    const legs = [];
    for (let i = 0; i < n; i++) {
      const up = part(G().cyl, mat, r1, 1, r1, 0, 0, 0, root, { metal: 0.7, rough: 0.45 });
      const low = part(G().cyl, mat, r2, 1, r2, 0, 0, 0, root, { metal: 0.7, rough: 0.45 });
      const knee = part(G().sph, '#2a2018', r1 * 1.7, r1 * 1.7, r1 * 1.7, 0, 0, 0, root, { metal: 0.6, rough: 0.5 });
      const foot = part(G().cyl, '#2a2018', r1 * 2.4, r1 * 0.8, r1 * 2.4, 0, 0, 0, root, { metal: 0.6, rough: 0.5 });
      const glow = part(G().sph, '#ff6a20', r1 * 0.9, r1 * 0.9, r1 * 0.9, 0, 0, 0, root, { basic: true, noShadow: true });
      legs.push({ up, low, knee, foot, glow, angle: i / n * Math.PI * 2, footPos: new T.Vector3(), from: new T.Vector3(), to: new T.Vector3(), t: 1, hip: new T.Vector3(), kneePos: new T.Vector3() });
    }
    return legs;
  }
  L.buildWalker = function () {
    const root = new T.Group(), hull = grp(root);
    const metal = '#4a3b2c';
    part(G().sph, metal, 7, 1.9, 7, 0, 0, 0, hull, { metal: 0.75, rough: 0.4 });
    part(G().sph, '#5a4836', 4.2, 2.3, 4.2, 0, 1.1, -0.5, hull, { metal: 0.7, rough: 0.35 });
    part(G().cyl, '#ff5a1e', 7.06, 0.22, 7.06, 0, -0.1, 0, hull, { basic: true, noShadow: true });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const fin = part(G().box, '#3a2c20', 0.3, 0.9, 2.4, Math.sin(a) * 5.6, 1.2, Math.cos(a) * 5.6, hull, { metal: 0.7, rough: 0.4 });
      fin.rotation.y = a;
    }
    const housing = part(G().cyl, '#2a2018', 1.5, 1.4, 1.5, 0, -0.3, 6.3, hull, { metal: 0.8, rough: 0.3 });
    housing.rotation.x = Math.PI / 2;
    const eye = part(G().sph, '#ff2a10', 1.05, 1.05, 0.55, 0, -0.3, 7.05, hull, { basic: true, noShadow: true });
    const cables = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, piv = grp(hull, Math.sin(a) * 2.5, -1.5, Math.cos(a) * 2.5);
      const len = 4 + Math.random() * 6;
      part(G().cyl, '#2a221a', 0.12, len, 0.12, 0, -len / 2, 0, piv, { noShadow: true });
      part(G().sph, '#ff6a20', 0.22, 0.22, 0.22, 0, -len, 0, piv, { basic: true, noShadow: true });
      cables.push(piv);
    }
    const legs = alienLegs(root, 3, 0.55, 0.4, '#3d3024');
    const cone = new T.Mesh(new T.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0), new T.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    root.add(cone);
    const spot = new T.Mesh(new T.CircleGeometry(1, 28), new T.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false }));
    spot.rotation.x = -Math.PI / 2; root.add(spot);
    const beam = beamMesh(); root.add(beam.g);
    return { root, hull, eye, legs, cone, spot, beam, cables, legA: 14, legB: 15, hipR: 4.5, footR: 13 };
  };
  function beamMesh() {
    const g = new T.Group();
    const outer = new T.Mesh(G().cyl, new T.MeshBasicMaterial({ color: 0xff6a20, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
    const core = new T.Mesh(G().cyl, new T.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }));
    g.add(outer); g.add(core); g.visible = false;
    return { g, outer, core };
  }
  L.setBeam = function (bm, a, b, width) {
    L.seg(bm.outer, a, b); L.seg(bm.core, a, b);
    bm.outer.scale.x = bm.outer.scale.z = width;
    bm.core.scale.x = bm.core.scale.z = width * 0.35;
  };
  // Der Koloss: Daniels Körper, Viktors Kopf und Spinnenarme, auf drei Alien-Beinen
  L.buildKoloss = function () {
    const root = new T.Group(), pelvis = grp(root);
    const sk = '#8f766a', sd = '#5c4840', box = G().box, sph = G().sph;
    part(sph, '#3d2f22', 6.5, 3.2, 6.5, 0, 0, 0, pelvis, { metal: 0.75, rough: 0.4 });
    part(G().cyl, '#ff3010', 6.6, 0.4, 6.6, 0, -0.4, 0, pelvis, { basic: true, noShadow: true });
    const torso = grp(pelvis, 0, 2.5, 0);
    part(box, sk, 6.5, 4.5, 4.6, 0, 2.2, 0, torso);
    part(box, '#121214', 7, 1.1, 5, 0, 0.6, 0, torso);
    if (!danielTex) danielTex = L.textTex('DANIEL', 128, 32, '#121214', '#d2b46a', 'bold 24px monospace');
    const plate = new T.Mesh(new T.PlaneGeometry(3.6, 0.9), new T.MeshLambertMaterial({ map: danielTex })); plate.position.set(0, 0.6, 2.52); torso.add(plate);
    part(box, sk, 11, 6, 6, 0, 7.4, 0, torso);
    for (const s of [-1, 1]) part(box, sd, 4.6, 2.2, 0.8, s * 2.5, 8.3, 3, torso);
    for (let r = 0; r < 3; r++) for (const s of [-1, 1]) part(box, sd, 1.2, 0.9, 0.6, s * 0.75, 3.4 + r * 1.05, 2.35, torso, { noShadow: true });
    const core = part(sph, '#ff2200', 1.5, 1.5, 0.8, 0, 6.3, 3.05, torso, { basic: true, noShadow: true });
    if (!badgeTex) badgeTex = L.textTex('VIKTOR', 128, 40, '#d9d3c3', '#111', 'bold 26px monospace');
    const badge = new T.Mesh(new T.PlaneGeometry(2.4, 0.75), new T.MeshLambertMaterial({ map: badgeTex })); badge.position.set(-3.2, 9.6, 3.02); torso.add(badge);
    part(box, sk, 6, 2.2, 4, 0, 10.9, -0.3, torso);
    for (const s of [-1, 1]) part(sph, sk, 3, 2.8, 3, s * 6, 9.4, 0, torso);
    const arms = [], thin = [];
    for (const s of [-1, 1]) {
      const arm = grp(torso, s * 6.8, 8.8, 0);
      part(sph, sk, 2.1, 3.4, 2.1, 0, -2.8, 0, arm);
      const elbow = grp(arm, 0, -5.6, 0);
      part(sph, sk, 1.7, 3, 1.7, 0, -2.6, 0, elbow);
      part(box, sd, 2.4, 2.2, 2.4, 0, -5.7, 0, elbow);
      arms.push({ arm, elbow });
      const ta = grp(torso, s * 3.6, 10.5, -2.3);
      part(box, '#2c2925', 0.45, 9, 0.45, 0, -4.5, 0, ta);
      const te = grp(ta, 0, -9, 0);
      part(box, '#2c2925', 0.38, 11, 0.38, 0, -5.5, 0, te);
      const th = grp(te, 0, -11, 0);
      for (let f = 0; f < 4; f++) { const fg = grp(th, (f - 1.5) * 0.25, 0, 0); part(box, '#2c2925', 0.13, 2.6, 0.13, 0, -1.3, 0, fg); fg.rotation.z = (f - 1.5) * 0.15; }
      thin.push({ arm: ta, elbow: te });
    }
    const neck = grp(torso, 0, 11.6, 0);
    part(box, '#ebe5d8', 0.45, 4, 0.45, 0, 2, 0, neck);
    const head = grp(neck, 0, 4, 0);
    part(sph, '#ebe5d8', 1.1, 2.7, 1.15, 0, 2.4, 0, head);
    for (const s of [-1, 1]) {
      part(sph, '#050404', 0.32, 0.72, 0.2, s * 0.45, 3.4, 1.0, head, { noShadow: true });
      part(sph, '#ff3a20', 0.13, 0.13, 0.08, s * 0.45, 3.3, 1.17, head, { basic: true, noShadow: true });
    }
    const mouth = part(sph, '#050404', 0.35, 0.3, 0.2, 0, 1.2, 1.0, head, { noShadow: true });
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2, sp = part(G().cone, '#4a3b2c', 0.25, 1.6, 0.25, Math.sin(a) * 0.9, 5.2, Math.cos(a) * 0.9, head, { metal: 0.7, rough: 0.4 });
      sp.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35);
    }
    part(G().cyl, '#ff5a1e', 1.05, 0.15, 1.05, 0, 4.6, 0, head, { basic: true, noShadow: true });
    const legs = alienLegs(root, 3, 1.0, 0.75, '#3d3024');
    const beam = beamMesh(); root.add(beam.g);
    return { root, hull: pelvis, torso, arms, thin, neck, head, mouth, core, legs, beam, legA: 19, legB: 21, hipR: 5, footR: 17 };
  };

  // ---------- GIGA-CAPY: riesiges, aufrecht stehendes Capybara, das GROSSE MAMA in die Tiefe zieht ----------
  L.buildGigaCapy = function () {
    const root = new T.Group(), sph = G().sph, box = G().box, cone = G().cone;
    const FUR = '#7d5434', DARK = '#5a3a22', LIGHT = '#a07450', NOSE = '#3a2416', PLATE = '#3e2a1c';
    const body = grp(root);
    // Säulenbeine mit dicken Oberschenkeln und Krallenfüßen
    for (const s of [-1, 1]) {
      part(sph, DARK, 11, 15, 12, s * 10, 18, -2, body);
      part(sph, DARK, 7.5, 11, 8, s * 11, 7, 0, body);
      part(box, DARK, 9, 3.5, 14, s * 11, 1.6, 4, body);
      for (let k = -1; k <= 1; k++) part(cone, '#20140c', 1.3, 3, 1.3, s * 11 + k * 3, 1.5, 11.5, body, { noShadow: true }).rotation.x = Math.PI / 2;
    }
    // langer, schwerer Schwanz, der hinten über den Boden schleift
    const tail = grp(body, 0, 16, -10);
    let ty = 0, tz = 0;
    for (let i = 0; i < 8; i++) {
      const r = 9 - i * 0.95;
      part(sph, i % 2 ? FUR : DARK, r, r * 0.9, r * 1.4, 0, ty, tz, tail);
      part(cone, PLATE, r * 0.35, r * 0.9, r * 0.12, 0, ty + r * 0.95, tz, tail, { noShadow: true });
      tz -= r * 1.9; ty -= 1.7;
    }
    // aufrechter, massiger Oberkörper, leicht nach vorne gebeugt
    const torso = grp(body, 0, 0, 0);
    part(sph, FUR, 17, 25, 15, 0, 36, 0, torso);
    part(sph, LIGHT, 12, 20, 6, 0, 33, 10, torso, { noShadow: true });
    for (let k = 0; k < 6; k++) part(box, DARK, 13 - k * 0.6, 0.6, 1, 0, 22 + k * 4.2, 15.4 - Math.abs(k - 2.5) * 0.4, torso, { noShadow: true });
    // gezackte Rückenplatten in drei Reihen
    for (let i = 0; i < 9; i++) {
      const y = 18 + i * 4.6, h = 4 + Math.sin(i / 8 * Math.PI) * 5;
      for (const x of [-3.5, 0, 3.5]) {
        const p = part(cone, PLATE, 1.6, h * (x === 0 ? 1.25 : 0.85), 0.5, x, y, -13.5 - h * 0.25, torso, { noShadow: true });
        p.rotation.x = -0.9;
      }
    }
    // dicker Hals, Capybara-Kopf weit vorne
    part(sph, FUR, 11, 10, 11, 0, 56, 3, torso);
    const head = grp(torso, 0, 62, 9);
    part(sph, FUR, 12, 11, 13, 0, 0, 0, head);
    part(box, FUR, 15, 12, 12, 0, -2, 9, head);
    part(box, NOSE, 13, 6, 2, 0, -2, 15.2, head, { noShadow: true });
    for (const s of [-1, 1]) part(box, '#120a06', 2, 2.6, 1, s * 3.2, -1.5, 16.4, head, { noShadow: true });
    part(box, '#2a1a10', 6, 1.2, 1, 0, -6.5, 15.2, head, { noShadow: true });
    for (let k = -2; k <= 2; k++) part(box, '#f0e6d0', 1.6, 2.4, 0.8, k * 2.2, -6.2, 15.6, head, { noShadow: true });
    for (const s of [-1, 1]) {
      part(sph, '#120a06', 1.6, 1.8, 1.2, s * 7.2, 3.5, 6.5, head, { noShadow: true });
      part(sph, '#ffdd55', 0.55, 0.55, 0.3, s * 7.4, 4.0, 7.6, head, { basic: true, noShadow: true });
      part(sph, DARK, 2.8, 2.2, 1.6, s * 7.5, 9.5, -3, head);
    }
    part(sph, '#f2a81d', 3.6, 3.4, 3.6, 0, 12.5, 1, head);
    part(box, '#3d7a2a', 2.6, 0.5, 1.4, 1.2, 16, 1, head, { noShadow: true });
    // kräftige Arme mit Krallen
    const arms = [];
    for (const s of [-1, 1]) {
      const arm = grp(torso, s * 15.5, 49, 5);
      part(sph, FUR, 6, 12, 6, 0, -10, 0, arm);
      const elbow = grp(arm, 0, -20, 0);
      part(sph, FUR, 5, 10, 5, 0, -9, 0, elbow);
      part(box, DARK, 7, 5, 7.5, 0, -19.5, 1, elbow);
      for (let k = -1; k <= 1; k++) part(cone, '#1a0f08', 1, 3.6, 1, k * 2.3, -23, 3, elbow, { noShadow: true }).rotation.x = Math.PI;
      arms.push({ arm, elbow });
    }
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return { root, body, torso, head, arms, tail };
  };

  // ---------- Fahrzeuge ----------
  L.VTYPES = {
    kleinwagen: { name: 'Kleinwagen', vmax: 140, acc: 6.5, hp: 100, kind: 'car', len: 3.8, wid: 1.7, off: 0.6, h: 1.45 },
    limousine: { name: 'Limousine', vmax: 185, acc: 7.5, hp: 120, kind: 'car', len: 4.8, wid: 1.85, off: 0.55, h: 1.45 },
    sportwagen: { name: 'Sportwagen', vmax: 260, acc: 12, hp: 90, kind: 'car', len: 4.4, wid: 1.9, off: 0.45, h: 1.2 },
    pickup: { name: 'Pickup', vmax: 165, acc: 6.8, hp: 160, kind: 'car', len: 5.2, wid: 2.0, off: 0.85, h: 1.8 },
    jeep: { name: 'Militär-Jeep', vmax: 135, acc: 7, hp: 230, kind: 'car', len: 4.3, wid: 2.0, off: 0.95, h: 1.7 },
    motorrad: { name: 'Motorrad', vmax: 220, acc: 12.5, hp: 60, kind: 'bike', len: 2.1, wid: 0.8, off: 0.6, wheelie: true },
    cross: { name: 'Crossmaschine', vmax: 150, acc: 10, hp: 60, kind: 'bike', len: 2.0, wid: 0.8, off: 0.95, wheelie: true },
    lkw: { name: 'Lastwagen', vmax: 120, acc: 4.5, hp: 400, kind: 'car', big: true, len: 8.5, wid: 2.5, off: 0.7, h: 3.2, wr: 0.55, body: '#2a4a8a' },
    bus: { name: 'Bus', vmax: 110, acc: 4, hp: 380, kind: 'car', big: true, len: 10, wid: 2.6, off: 0.6, h: 3.1, wr: 0.5, body: '#e8c020' },
    van: { name: 'Kleinbus', vmax: 160, acc: 6, hp: 160, kind: 'car', big: true, len: 5.2, wid: 2.0, off: 0.7, h: 2.2, wr: 0.38 },
    monstertruck: { name: 'Monstertruck', vmax: 190, acc: 9, hp: 300, kind: 'car', big: true, len: 5, wid: 2.8, off: 1, h: 2.6, wr: 1.0, lift: 1.0 },
    buggy: { name: 'Strandbuggy', vmax: 170, acc: 11, hp: 110, kind: 'car', big: true, len: 3.4, wid: 1.8, off: 1, h: 1.2, wr: 0.48, open: true },
    gokart: { name: 'Gokart', vmax: 130, acc: 12, hp: 60, kind: 'car', big: true, len: 2.2, wid: 1.3, off: 0.6, h: 0.5, wr: 0.2, open: true },
    traktor: { name: 'Traktor', vmax: 45, acc: 3.5, hp: 300, kind: 'car', big: true, len: 4, wid: 2.2, off: 1, h: 2.6, wr: 0.75, body: '#2a8a3a' },
    cabrio: { name: 'Cabrio', vmax: 230, acc: 10.5, hp: 95, kind: 'car', big: true, len: 4.4, wid: 1.85, off: 0.5, h: 1.1, wr: 0.36, open: true },
    mondrover: { name: 'Mond-Rover', vmax: 140, acc: 8, hp: 250, kind: 'car', big: true, open: true, len: 4.6, wid: 2.6, off: 1, h: 2.0, wr: 0.7, body: '#e8e8ec' },
    mondbuggy: { name: 'Mond-Buggy', vmax: 180, acc: 11, hp: 160, kind: 'car', big: true, open: true, len: 3.6, wid: 2.0, off: 1, h: 1.4, wr: 0.55, body: '#c8c8d0' },
    quad: { name: 'Straßen-Quad', vmax: 275, acc: 22, hp: 110, kind: 'bike', quad: true, wheelie: true, len: 2.9, wid: 1.5, off: 0.75 },
    atv: { name: 'Gelände-ATV', vmax: 400, acc: 27, hp: 180, kind: 'bike', quad: true, wheelie: true, len: 3.4, wid: 2.2, off: 1 },
    // Polizei (unzerstörbar, nur KI): 500 km/h
    polizei_auto: { name: 'Polizeiauto', vmax: 500, acc: 30, hp: 99999, kind: 'car', len: 4.8, wid: 1.85, off: 0.85, h: 1.45, model: 'limousine', police: true },
    polizei_sport: { name: 'Polizei-Sportwagen', vmax: 500, acc: 34, hp: 99999, kind: 'car', len: 4.4, wid: 1.9, off: 0.8, h: 1.2, model: 'sportwagen', police: true },
    polizei_suv: { name: 'Polizei-Pickup', vmax: 500, acc: 28, hp: 99999, kind: 'car', len: 5.2, wid: 2.0, off: 0.95, h: 1.8, model: 'pickup', police: true },
    polizei_motorrad: { name: 'Polizei-Motorrad', vmax: 500, acc: 34, hp: 99999, kind: 'bike', len: 2.1, wid: 0.8, off: 0.8, model: 'motorrad', police: true },
    polizei_quad: { name: 'Polizei-Quad', vmax: 500, acc: 30, hp: 99999, kind: 'bike', quad: true, len: 2.9, wid: 1.5, off: 0.95, model: 'quad', police: true },
    polizei_cross: { name: 'Polizei-Crossmaschine', vmax: 500, acc: 32, hp: 99999, kind: 'bike', len: 2.0, wid: 0.8, off: 1, model: 'cross', police: true },
    roller: { name: 'Roller', vmax: 75, acc: 5, hp: 40, kind: 'bike', len: 1.8, wid: 0.7, off: 0.5, wheelie: true },
    jetski: { name: 'Jetski', vmax: 110, acc: 13, hp: 60, kind: 'bike', boat: true, len: 3, wid: 1.2, off: 1 },
    motorboot: { name: 'Motorboot', vmax: 85, acc: 7, hp: 140, kind: 'car', boat: true, len: 7, wid: 2.6, off: 1, h: 2 },
    kutter: { name: 'Fischkutter', vmax: 50, acc: 3.5, hp: 300, kind: 'car', boat: true, len: 14, wid: 4.6, off: 1, h: 6 },
    heli: { name: 'Hubschrauber', vmax: 260, acc: 11, hp: 180, kind: 'car', fly: true, heli: true, len: 9, wid: 2.4, off: 1, h: 3 },
    uboot: { name: 'U-Boot', vmax: 110, acc: 7, hp: 240, kind: 'car', sub: true, len: 10, wid: 2.8, off: 1, h: 3 },
    flugzeug: { name: 'Flugzeug', vmax: 330, acc: 8, hp: 160, kind: 'car', plane: true, len: 9, wid: 2.2, off: 0.8, h: 2.2 },
    joyort10: { name: 'JOYOR T10', vmax: 500, acc: 34, hp: 45, kind: 'bike', scooter: true, electric: true, fly: true, len: 1.3, wid: 0.6, off: 0.55, wheelie: true },
    nachtfalke: { name: 'Nachtfalke', vmax: 1000, acc: 70, hp: 400, kind: 'car', len: 5.6, wid: 2.4, off: 0.8, h: 1.3, special: true, jetFly: true, jetInf: true, waterOk: true },
    schattenrad: { name: 'Schattenrad', vmax: 700, acc: 52, hp: 160, kind: 'bike', len: 2.8, wid: 1.0, off: 0.75, special: true, wheelie: true, jetFly: true, waterOk: true },
    joyort6e: { name: 'JOYOR T6E Pro', vmax: 300, acc: 24, hp: 50, kind: 'bike', scooter: true, electric: true, teleport: true, len: 1.3, wid: 0.65, off: 0.65, wheelie: true }
  };
  const CAR_COLORS = ['#b02a2a', '#2a4a8a', '#e8e8e8', '#1a1a1a', '#7a7a7a', '#c0a020', '#2a6a3a', '#5a2a6a', '#d06a20'];
  // Polizei-Look: weiß, blaue Streifen, Schriftzug, Blaulicht (rot/blau)
  function policeLook(rig, t) {
    const root = rig.root;
    if (L.tintRig) L.tintRig(root, '#f4f6f8', 0.82);
    const bb = new T.Box3().setFromObject(root), top = bb.max.y, w = bb.max.x - bb.min.x, len = bb.max.z - bb.min.z, bike = t.kind === 'bike';
    const bar = new T.Group(); bar.position.set(0, top + 0.07, bike ? -len * 0.3 : -0.1); root.add(bar);
    const bw = bike ? 0.24 : Math.min(1.2, w * 0.6);
    part(G().box, '#222', bw + 0.06, 0.06, 0.26, 0, -0.04, 0, bar, { noShadow: true });
    const mr = new T.Mesh(G().box, new T.MeshBasicMaterial({ color: 0xff2020 })); mr.scale.set(bw / 2, 0.13, 0.22); mr.position.x = -bw / 4; bar.add(mr);
    const mb = new T.Mesh(G().box, new T.MeshBasicMaterial({ color: 0x2050ff })); mb.scale.set(bw / 2, 0.13, 0.22); mb.position.x = bw / 4; bar.add(mb);
    root.userData.siren = { mr, mb };
    if (!bike) for (const s of [-1, 1]) {
      part(G().box, '#1e3a8a', 0.02, 0.16, len * 0.86, s * (w / 2 + 0.01), top * 0.42, 0, root, { noShadow: true });
      const tx = new T.Mesh(new T.PlaneGeometry(1.6, 0.3), new T.MeshBasicMaterial({ map: L.textTex('POLIZEI', 256, 48, '#1e3a8a', '#ffffff', 'bold 36px Arial'), side: T.DoubleSide }));
      tx.position.set(s * (w / 2 + 0.025), top * 0.62, 0); tx.rotation.y = s * Math.PI / 2; root.add(tx);
    }
  }
  L.buildVehicle = function (type, cust) {
    const tt = L.VTYPES[type];
    if (tt && tt.model) { const rig = L.buildVehicle(tt.model, cust); policeLook(rig, tt); return rig; }
    if (L.CUSTOM_TYPES && L.CUSTOM_TYPES[type] && L.buildCustomVehicle) return L.buildCustomVehicle(type, cust);
    const t = L.VTYPES[type], root = new T.Group(), box = G().box;
    const color = type === 'jeep' ? '#4a5a3a' : L.pick(CAR_COLORS);
    const wheels = [], steer = [];
    const wheelGeo = new T.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2);
    const mkWheel = (x, y, z, r, w, parent) => {
      const piv = grp(parent || root, x, y, z);
      const wm = new T.Mesh(wheelGeo, L.mat('#151515')); wm.scale.set(w, r, r); wm.castShadow = true; piv.add(wm);
      const rim = new T.Mesh(wheelGeo, L.mat('#9a9a9a')); rim.scale.set(w * 1.05, r * 0.5, r * 0.5); piv.add(rim);
      wheels.push(wm); return piv;
    };
    let seat, seats, glassZ = 0;
    if (t.boat) {
      // Boote: Rumpf, Aufbau, Sitze, Motor hinten
      const hc = type === 'jetski' ? L.pick(['#e03a2a', '#2a8ae0', '#e8c020']) : type === 'kutter' ? '#b03028' : '#f2f2f2', L2 = t.len, W = t.wid;
      part(box, hc, W, 0.8, L2 * 0.8, 0, 0.4, -L2 * 0.05, root);
      const bow = part(G().cone, hc, W * 0.5, L2 * 0.3, 0.8, 0, 0.45, L2 * 0.42, root); bow.rotation.x = Math.PI / 2; bow.scale.set(W * 0.5, L2 * 0.3, 0.8);
      part(box, '#1a2a3a', W * 1.02, 0.12, L2 * 0.8, 0, 0.05, -L2 * 0.05, root);
      if (type === 'jetski') { part(box, '#1a1a1a', 0.5, 0.25, 1.2, 0, 0.9, -0.3, root); part(box, '#333', 0.8, 0.06, 0.06, 0, 1.25, 0.5, root); part(box, '#333', 0.06, 0.45, 0.06, 0, 1.0, 0.45, root); }
      else if (type === 'motorboot') { part(box, '#1d2228', W * 0.8, 0.6, 0.1, 0, 1.1, L2 * 0.12, root, { opacity: 0.7 }); for (const z2 of [0, -L2 * 0.25]) part(box, '#d8d0c0', W * 0.8, 0.4, 0.9, 0, 0.95, z2, root); part(box, '#3a3a3a', 0.5, 0.7, 0.5, 0, 0.9, -L2 * 0.45, root); }
      else { part(box, '#f2f2f2', W * 0.7, 2.4, L2 * 0.28, 0, 1.6, -L2 * 0.12, root); part(box, '#1d2228', W * 0.72, 0.6, 0.1, 0, 2.3, L2 * 0.02 + 0.05, root); part(G().cyl, '#5a3a20', 0.12, 7, 0.12, 0, 0.8, L2 * 0.2, root); part(box, '#5a3a20', W * 0.9, 0.12, 0.12, 0, 5, L2 * 0.2, root); for (let k = 0; k < 4; k++) part(box, '#c8a040', 0.6, 0.4, 0.6, (k % 2 - 0.5) * 1.6, 1.0, -L2 * 0.38 + Math.floor(k / 2) * 0.8, root); }
      const pp = grp(root, 0, 0.2, -L2 * 0.47); pp.rotation.y = Math.PI / 2; const prop = grp(pp); part(box, '#222', 0.06, 0.6, 0.15, 0, 0, 0, prop); part(box, '#222', 0.06, 0.15, 0.6, 0, 0, 0, prop); wheels.push(prop);
      if (type === 'jetski') { seat = { x: 0, y: 0.75, z: -0.3 }; seats = [seat, { x: 0, y: 0.75, z: -0.9 }]; }
      else if (type === 'motorboot') { seat = { x: 0.5, y: 0.6, z: 0 }; seats = [seat, { x: -0.5, y: 0.6, z: 0 }, { x: 0.5, y: 0.6, z: -L2 * 0.25 }, { x: -0.5, y: 0.6, z: -L2 * 0.25 }]; }
      else { seat = { x: 0.6, y: 0.9, z: -L2 * 0.12 }; seats = [seat, { x: -0.6, y: 0.9, z: -L2 * 0.12 }, { x: 0.8, y: 0.9, z: -L2 * 0.35 }, { x: -0.8, y: 0.9, z: -L2 * 0.35 }]; }
    } else if (t.heli) {
      // Hubschrauber: Kanzel, Heckausleger, Kufen, Haupt- und Heckrotor
      const hc = L.pick(['#c02a2a', '#2a4a8a', '#3a4a30', '#e8e8e8']);
      part(G().sph, hc, 1.4, 1.3, 2.2, 0, 1.9, 0.6, root);
      part(G().sph, '#1d2228', 1.2, 1.0, 1.4, 0, 2.1, 1.6, root, { opacity: 0.8 });
      part(box, hc, 0.4, 0.4, 5, 0, 2.2, -3.4, root); part(box, hc, 0.15, 1.4, 1, 0, 2.8, -5.8, root);
      for (const s2 of [-1, 1]) { part(box, '#2a2a2a', 0.12, 0.12, 4, s2 * 1.1, 0.25, 0.4, root); part(box, '#2a2a2a', 0.1, 0.8, 0.1, s2 * 1.0, 0.65, 1.2, root); part(box, '#2a2a2a', 0.1, 0.8, 0.1, s2 * 1.0, 0.65, -0.6, root); }
      const rot = grp(root, 0, 3.3, 0.4); part(box, '#1a1a1a', 0.3, 0.3, 0.3, 0, 0, 0, rot); part(box, '#222', 11, 0.06, 0.4, 0, 0.15, 0, rot); part(box, '#222', 0.4, 0.06, 11, 0, 0.15, 0, rot);
      const tr = grp(root, 0.2, 2.8, -5.8); part(box, '#222', 0.05, 1.8, 0.2, 0, 0, 0, tr);
      root.userData.rotor = rot; root.userData.tail = tr;
      seat = { x: 0.4, y: 1.0, z: 1.0 };
      seats = [seat, { x: -0.4, y: 1.0, z: 1.0 }, { x: 0.4, y: 1.0, z: -0.1 }, { x: -0.4, y: 1.0, z: -0.1 }];
    } else if (t.sub) {
      // U-Boot: gelber Rumpf, Turm mit Periskop, Bullaugen, Scheinwerfer, Propeller hinten
      const yc = '#e8c020';
      part(G().cyl, yc, 1.4, 8, 1.4, 0, 1.4, 0, root).rotation.x = Math.PI / 2;
      part(G().sph, yc, 1.4, 1.4, 1.6, 0, 1.4, 4, root); part(G().sph, yc, 1.4, 1.4, 1.8, 0, 1.4, -4, root);
      part(box, yc, 1.2, 1.4, 2.6, 0, 3.0, 0.5, root); part(box, '#c8a010', 1.3, 0.2, 2.7, 0, 3.75, 0.5, root);
      part(G().cyl, '#555', 0.08, 1.6, 0.08, 0.3, 4.6, 1.2, root); part(box, '#555', 0.12, 0.12, 0.5, 0.3, 5.4, 1.4, root);
      for (const s2 of [-1, 1]) { for (let k = -1; k <= 1; k++) part(G().sph, '#8fd8ff', 0.28, 0.28, 0.12, s2 * 1.38, 1.6, k * 2, root, { basic: true, noShadow: true }); part(box, yc, 0.15, 0.6, 1.6, s2 * 1.6, 1.4, -3.5, root); }
      part(box, yc, 3.6, 0.15, 1.2, 0, 1.4, -4.6, root);
      for (const s2 of [-1, 1]) part(G().sph, '#fff8d0', 0.3, 0.3, 0.2, s2 * 0.6, 1.2, 5.4, root, { basic: true, noShadow: true });
      const pp = grp(root, 0, 1.4, -5.9); pp.rotation.y = Math.PI / 2;
      const prop = grp(pp); part(box, '#3a3a3a', 0.1, 1.6, 0.3, 0, 0, 0, prop); part(box, '#3a3a3a', 0.1, 0.3, 1.6, 0, 0, 0, prop);
      wheels.push(prop);
      seat = { x: 0.4, y: 0.9, z: 1.5 };
      seats = [seat, { x: -0.4, y: 0.9, z: 1.5 }, { x: 0.4, y: 0.9, z: -0.5 }, { x: -0.4, y: 0.9, z: -0.5 }];
      glassZ = 0;
    } else if (t.plane) {
      // kleines Propellerflugzeug: Rumpf, Flügel, Leitwerk, Propeller, drei Räder, vier Sitze
      const pc = L.pick(['#e8e8e8', '#c02a2a', '#2a6ac0', '#e8c020']);
      part(G().cyl, pc, 0.95, 8, 0.95, 0, 1.5, 0, root).rotation.x = Math.PI / 2;
      part(G().sph, pc, 0.95, 0.95, 1.3, 0, 1.5, 4, root);
      part(G().sph, pc, 0.6, 0.6, 1.6, 0, 1.6, -4.2, root);
      part(box, '#1d2228', 1.3, 0.6, 2.6, 0, 2.3, 1.2, root, { opacity: 0.8 });
      part(box, pc, 11, 0.16, 1.7, 0, 2.1, 0.8, root);
      for (const s of [-1, 1]) part(box, '#c01010', 0.4, 0.17, 1.7, s * 5.4, 2.1, 0.8, root, { basic: true, noShadow: true });
      part(box, pc, 3.6, 0.12, 1, 0, 1.8, -4.4, root);
      part(box, pc, 0.14, 1.6, 1.2, 0, 2.5, -4.4, root);
      part(box, '#c01010', 0.16, 0.5, 0.6, 0, 3.1, -4.6, root, { noShadow: true });
      // Propeller (dreht sich mit dem Tempo)
      const pp = grp(root, 0, 1.5, 5.25); pp.rotation.y = Math.PI / 2;
      const prop = grp(pp); part(box, '#222', 0.08, 2.6, 0.25, 0, 0, 0, prop); part(box, '#222', 0.08, 0.25, 2.6, 0, 0, 0, prop);
      wheels.push(prop);
      steer.push(mkWheel(0, 0.32, 3.2, 0.32, 0.18));
      for (const s of [-1, 1]) mkWheel(s * 1.4, 0.38, 0.2, 0.38, 0.22);
      seat = { x: 0.35, y: 1.05, z: 1.8 };
      seats = [seat, { x: -0.35, y: 1.05, z: 1.8 }, { x: 0.35, y: 1.05, z: 0.5 }, { x: -0.35, y: 1.05, z: 0.5 }];
      glassZ = 2.5;
    } else if (type === 'nachtfalke') {
      // Nachtfalke (eigener Entwurf): flacher, gepanzerter Schwarzwagen mit Flügel-Finnen und Düsentriebwerk
      const bk = '#141418', gd = '#ffc030', L2 = t.len, W = t.wid;
      part(box, bk, W, 0.5, L2, 0, 0.6, 0, root);
      part(box, bk, W * 0.8, 0.3, L2 * 0.35, 0, 0.5, L2 * 0.55, root).rotation.x = 0.18;
      part(box, '#0a0a0e', W * 0.62, 0.42, L2 * 0.3, 0, 1.05, -L2 * 0.02, root, { opacity: 0.85 });
      part(box, bk, W * 0.66, 0.08, L2 * 0.32, 0, 1.28, -L2 * 0.04, root);
      for (const s of [-1, 1]) {
        const fin = part(box, bk, 0.1, 1.1, 1.6, s * W * 0.42, 1.2, -L2 * 0.4, root); fin.rotation.x = -0.5; fin.rotation.z = s * 0.25;
        part(box, gd, 0.12, 0.08, 1.4, s * W * 0.42, 1.55, -L2 * 0.47, root, { basic: true, noShadow: true });
        part(box, bk, 0.5, 0.35, L2 * 0.9, s * W * 0.55, 0.45, 0, root);
        part(box, gd, 0.04, 0.05, L2 * 0.8, s * W * 0.81, 0.62, 0, root, { basic: true, noShadow: true });
        part(box, '#ffe9a0', 0.35, 0.08, 0.05, s * W * 0.3, 0.6, L2 / 2 + 0.25, root, { basic: true, noShadow: true });
      }
      part(G().cyl, '#2a2a30', 0.45, 0.6, 0.45, 0, 0.7, -L2 / 2 - 0.1, root).rotation.x = Math.PI / 2;
      const flame = part(G().cone, '#ff7a20', 0.35, 1.4, 0.35, 0, 0.7, -L2 / 2 - 0.9, root, { basic: true, noShadow: true }); flame.rotation.x = -Math.PI / 2; root.userData.flame = flame;
      const r = 0.5, wz = L2 * 0.33;
      for (const s of [-1, 1]) { steer.push(mkWheel(s * W * 0.5, r, wz, r, 0.4)); mkWheel(s * W * 0.5, r + 0.08, -wz, r + 0.08, 0.5); }
      seat = { x: 0.35, y: 0.3, z: -L2 * 0.03 };
      seats = [seat, { x: -0.35, y: 0.3, z: -L2 * 0.03 }];
      glassZ = L2 * 0.12;
    } else if (type === 'schattenrad') {
      // Schattenrad (eigener Entwurf): breites Panzer-Motorrad mit Riesenreifen und goldenen Streifen
      const bk = '#141418', gd = '#ffc030';
      part(box, bk, 0.55, 0.45, 1.8, 0, 0.75, 0, root);
      part(box, bk, 0.7, 0.3, 0.7, 0, 1.0, 0.55, root).rotation.x = -0.25;
      part(box, '#0a0a0e', 0.5, 0.25, 0.08, 0, 1.25, 0.85, root, { opacity: 0.8 });
      part(box, '#111', 0.42, 0.14, 0.8, 0, 1.0, -0.4, root);
      for (const s of [-1, 1]) part(box, gd, 0.03, 0.05, 1.7, s * 0.29, 0.8, 0, root, { basic: true, noShadow: true });
      part(box, '#888', 0.9, 0.05, 0.05, 0, 1.3, 0.75, root);
      part(box, '#ffe9a0', 0.3, 0.08, 0.06, 0, 0.95, 1.12, root, { basic: true, noShadow: true });
      part(box, '#ff3010', 0.3, 0.06, 0.05, 0, 0.95, -1.2, root, { basic: true, noShadow: true });
      steer.push(mkWheel(0, 0.48, 1.05, 0.48, 0.42));
      mkWheel(0, 0.5, -1.0, 0.5, 0.5);
      seat = { x: 0, y: 0.25, z: -0.35 };
      seats = [seat, { x: 0, y: 0.32, z: -0.85 }];
    } else if (t.big) {
      // neue Fahrzeuge (Lastwagen, Bus, Kleinbus, Monstertruck, Buggy, Gokart, Traktor, Cabrio)
      const L2 = t.len, W = t.wid, wr = t.wr, lift = (t.lift || 0) + wr * 0.6, c = t.body || color, bh = Math.max(0.35, t.h - wr - (t.lift || 0) - 0.2);
      if (t.open) {
        part(box, c, W, 0.45, L2, 0, lift + 0.25, 0, root);
        if (type === 'buggy') { for (const s of [-1, 1]) { part(box, '#222', 0.08, 1.1, 0.08, s * W * 0.42, lift + 1.0, -L2 * 0.1, root); part(box, '#222', 0.08, 1.1, 0.08, s * W * 0.42, lift + 1.0, L2 * 0.2, root); } part(box, '#222', W * 0.9, 0.08, L2 * 0.35, 0, lift + 1.55, L2 * 0.05, root); }
        if (type === 'cabrio') part(box, '#1d2228', W * 0.85, 0.35, 0.06, 0, lift + 0.7, L2 * 0.1, root, { opacity: 0.7 });
      } else if (type === 'lkw') {
        part(box, c, W, 1.6, L2 * 0.28, 0, lift + 1.1, L2 * 0.34, root); part(box, '#1d2228', W * 0.9, 0.6, 0.06, 0, lift + 1.4, L2 * 0.48, root, { opacity: 0.8 });
        part(box, '#d8d8d8', W, 2.3, L2 * 0.66, 0, lift + 1.45, -L2 * 0.15, root); part(box, '#c02a2a', W * 1.01, 0.3, L2 * 0.66, 0, lift + 0.6, -L2 * 0.15, root);
      } else if (type === 'traktor') {
        part(box, c, W * 0.7, 1.0, L2 * 0.5, 0, lift + 0.6, L2 * 0.2, root); part(box, '#1d2228', W * 0.75, 1.0, L2 * 0.32, 0, lift + 1.6, -L2 * 0.12, root, { opacity: 0.6 }); part(box, c, W * 0.8, 0.08, L2 * 0.36, 0, lift + 2.15, -L2 * 0.12, root);
        part(G().cyl, '#333', 0.08, 1.0, 0.08, W * 0.2, lift + 1.6, L2 * 0.35, root);
      } else {
        part(box, c, W, bh, L2, 0, lift + bh / 2 + 0.1, 0, root);
        const nW = type === 'bus' ? Math.floor(L2 / 1.4) : 3;
        for (const s of [-1, 1]) for (let k = 0; k < nW; k++) part(box, '#1d2228', 0.03, bh * 0.35, L2 / nW * 0.7, s * (W / 2 + 0.005), lift + bh * 0.72, -L2 / 2 + (k + 0.5) * L2 / nW, root, { noShadow: true });
        part(box, '#1d2228', W * 0.85, bh * 0.4, 0.04, 0, lift + bh * 0.7, L2 / 2 + 0.01, root, { opacity: 0.8 });
      }
      for (const s of [-1, 1]) { part(box, '#fff8d0', 0.25, 0.14, 0.05, s * W * 0.32, lift + 0.4, L2 / 2 + 0.02, root, { basic: true, noShadow: true }); part(box, '#c01010', 0.25, 0.12, 0.05, s * W * 0.34, lift + 0.4, -L2 / 2 - 0.02, root, { basic: true, noShadow: true }); }
      const wz = L2 * 0.33, ww = wr * (type === 'monstertruck' ? 0.9 : 0.6);
      for (const s of [-1, 1]) { steer.push(mkWheel(s * W * 0.5, wr, wz, wr, ww)); mkWheel(s * W * 0.5, type === 'traktor' ? wr * 1.5 : wr, -wz, type === 'traktor' ? wr * 1.5 : wr, ww * (type === 'traktor' ? 1.4 : 1)); }
      const sy = lift + 0.2 - 0.45;
      seat = { x: W * 0.22, y: sy, z: L2 * 0.15 };
      seats = [seat, { x: -W * 0.22, y: sy, z: L2 * 0.15 }];
      if (type === 'bus' || type === 'van' || type === 'lkw') seats.push({ x: W * 0.22, y: sy, z: -L2 * 0.1 }, { x: -W * 0.22, y: sy, z: -L2 * 0.1 });
      glassZ = L2 * 0.3;
    } else if (t.kind === 'car') {
      const L2 = t.len, W = t.wid, low = type === 'sportwagen';
      part(box, color, W, low ? 0.55 : 0.7, L2, 0, low ? 0.55 : 0.7, 0, root);
      if (type === 'pickup') {
        part(box, '#1d2228', W * 0.92, 0.7, L2 * 0.38, 0, 1.4, L2 * 0.08, root);
        part(box, color, W * 0.94, 0.08, L2 * 0.36, 0, 1.78, L2 * 0.08, root);
        for (const s of [-1, 1]) part(box, color, 0.08, 0.5, L2 * 0.4, s * W * 0.46, 1.25, -L2 * 0.27, root);
        part(box, color, W, 0.5, 0.08, 0, 1.25, -L2 * 0.48, root);
        glassZ = L2 * 0.28;
      } else if (type === 'jeep') {
        part(box, '#2a2a2a', W * 0.9, 0.08, 0.06, 0, 1.75, L2 * 0.12, root);
        for (const s of [-1, 1]) { part(box, '#2a2a2a', 0.08, 0.75, 0.08, s * W * 0.44, 1.4, L2 * 0.12, root); part(box, '#2a2a2a', 0.08, 0.9, 0.08, s * W * 0.44, 1.45, -L2 * 0.3, root); }
        part(box, '#2a2a2a', W * 0.9, 0.08, L2 * 0.42, 0, 1.88, -L2 * 0.09, root);
        part(box, '#5a6a4a', 0.5, 0.5, 0.25, 0, 1.0, -L2 * 0.5, root);
        glassZ = L2 * 0.12;
      } else {
        const ch = low ? 0.45 : 0.6, cl = L2 * (low ? 0.42 : 0.5);
        part(box, '#1d2228', W * 0.9, ch, cl, 0, (low ? 0.8 : 1.05) + ch / 2, -L2 * 0.05, root, { opacity: 0.85 });
        part(box, color, W * 0.92, 0.07, cl * 0.92, 0, (low ? 0.8 : 1.05) + ch + 0.03, -L2 * 0.05, root);
        glassZ = cl / 2 - L2 * 0.05;
      }
      for (const s of [-1, 1]) {
        part(box, '#fff8d0', 0.3, 0.14, 0.05, s * W * 0.33, low ? 0.65 : 0.8, L2 / 2 + 0.01, root, { basic: true, noShadow: true });
        part(box, '#c01010', 0.3, 0.12, 0.05, s * W * 0.35, low ? 0.65 : 0.85, -L2 / 2 - 0.01, root, { basic: true, noShadow: true });
      }
      const r = 0.36, wz = L2 * 0.33;
      for (const s of [-1, 1]) {
        steer.push(mkWheel(s * W * 0.46, r, wz, r, 0.25));
        mkWheel(s * W * 0.46, r, -wz, r, 0.25);
      }
      seat = { x: W * 0.22, y: 0.25, z: -L2 * 0.03 };
      // Fahrer, Beifahrer, zwei Rücksitze (Sportwagen nur zwei Sitze; beim Pickup sitzt man hinten auf der Ladefläche)
      const back = type === 'pickup' ? { y: 0.6, z: -L2 * 0.32 } : { y: 0.25, z: -L2 * 0.27 };
      seats = [seat, { x: -W * 0.22, y: 0.25, z: -L2 * 0.03 }];
      if (type !== 'sportwagen') seats.push({ x: W * 0.22, y: back.y, z: back.z }, { x: -W * 0.22, y: back.y, z: back.z });
    } else if (t.scooter) {
      // E-Roller: Trittbrett, Lenkstange, kleine Räder, Schriftzug
      const t10 = type === 'joyort10';
      const col = t10 ? '#1a1a1a' : '#2a2c33', acc = t10 ? '#e03a2a' : '#2a8ae0';
      const dw = t10 ? 0.22 : 0.27, wr = t10 ? 0.14 : 0.17;
      part(box, col, dw, 0.08, 1.0, 0, 0.22, 0, root);
      part(box, '#0e0e0e', dw * 0.9, 0.012, 0.88, 0, 0.265, 0, root);
      part(box, acc, dw + 0.01, 0.02, 1.0, 0, 0.2, 0, root);
      const stem = part(box, col, 0.06, 1.05, 0.06, 0, 0.75, 0.5, root);
      stem.rotation.x = -0.12;
      if (!t10) { for (const s of [-1, 1]) part(box, '#888', 0.04, 0.3, 0.04, s * 0.07, 0.34, 0.47, root); }
      part(box, '#222', 0.6, 0.04, 0.04, 0, 1.25, 0.57, root);
      for (const s of [-1, 1]) part(box, acc, 0.12, 0.05, 0.05, s * 0.26, 1.25, 0.57, root);
      part(box, '#fff8d0', 0.09, 0.06, 0.04, 0, 1.05, 0.6, root, { basic: true, noShadow: true });
      part(box, '#c01010', 0.12, 0.04, 0.03, 0, 0.3, -0.52, root, { basic: true, noShadow: true });
      const label = new T.Mesh(new T.PlaneGeometry(0.85, 0.075), new T.MeshLambertMaterial({ map: L.textTex(t.name, 512, 46, col, '#ffffff', 'bold 34px Arial'), side: T.DoubleSide }));
      label.rotation.y = Math.PI / 2; label.position.set(dw / 2 + 0.006, 0.22, 0); root.add(label);
      steer.push(mkWheel(0, wr, 0.55, wr, t10 ? 0.07 : 0.09));
      mkWheel(0, wr, -0.5, wr, t10 ? 0.07 : 0.09);
      seat = { x: 0, y: 0.27, z: -0.05 };
      seats = [seat, { x: 0, y: 0.27, z: -0.42 }];
    } else {
      const cc = type === 'cross' ? '#e0a020' : type === 'roller' ? '#6ab0d0' : color;
      part(box, '#2a2a2a', 0.18, 0.25, t.len * 0.6, 0, 0.55, 0, root);
      part(box, cc, 0.36, 0.3, 0.6, 0, 0.85, 0.25, root);
      part(box, '#111', 0.3, 0.12, 0.6, 0, 0.92, -0.3, root);
      part(box, '#888', 0.7, 0.05, 0.05, 0, 1.15, 0.65, root);
      part(box, '#fff8d0', 0.15, 0.15, 0.06, 0, 0.95, 0.78, root, { basic: true, noShadow: true });
      const r = type === 'roller' ? 0.26 : 0.34;
      steer.push(mkWheel(0, r, t.len * 0.4, r, 0.14));
      mkWheel(0, r, -t.len * 0.38, r, 0.16);
      seat = { x: 0, y: 0.15, z: -0.25 };
      seats = [seat, { x: 0, y: 0.22, z: -0.72 }];
    }
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return { root, wheels, steer, seat, seats, glassZ, color };
  };
  L.buildHeli = function (color) {
    const root = new T.Group(), box = G().box;
    part(G().sph, color, 1.8, 1.6, 3.2, 0, 2, 0, root);
    part(box, '#1d2228', 1.6, 1, 1.4, 0, 2.4, 1.9, root, { opacity: 0.85 });
    part(box, color, 0.5, 0.6, 6, 0, 2.4, -4.5, root);
    part(box, color, 0.15, 1.6, 1, 0, 3.2, -7.3, root);
    for (const s of [-1, 1]) part(box, '#222', 0.12, 0.12, 4.5, s * 1.3, 0.3, 0, root);
    const rotor = grp(root, 0, 3.8, 0);
    part(box, '#1a1a1a', 0.4, 0.06, 13, 0, 0, 0, rotor); part(box, '#1a1a1a', 13, 0.06, 0.4, 0, 0, 0, rotor);
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return { root, rotor };
  };

  // ---------- Gegenstände ----------
  L.buildItem = function (type, inHand) {
    const g = new T.Group(), box = G().box, cyl = G().cyl, sph = G().sph;
    const d = L.ITEMS[type] || {};
    const gun = (len, h, col, mag) => {
      part(box, col, 0.06, 0.08, len, 0, 0, len / 2 - 0.05, g);
      part(box, col, 0.05, 0.13, 0.06, 0, -0.08, 0, g).rotation.x = -0.2;
      if (mag) part(box, '#1a1a1a', 0.04, 0.12, 0.05, 0, -0.08, len * 0.4, g);
      part(box, '#111', 0.03, 0.03, 0.12, 0, 0.02, len, g);
    };
    switch (type) {
      case 'donneraxt': { part(cyl, '#5a3a20', 0.045, 0.75, 0.045, 0, 0, 0.3, g).rotation.x = Math.PI / 2; const hd = part(box, '#9aa8b8', 0.05, 0.3, 0.22, 0, 0.1, 0.62, g); part(box, '#40c8ff', 0.052, 0.04, 0.24, 0, 0.18, 0.62, g, { basic: true }); part(G().cone, '#c0d0e0', 0.04, 0.16, 0.04, 0, 0.3, 0.62, g); hd.rotation.x = 0; break; }
      case 'hammer':
        part(box, '#8a5a2b', 0.035, 0.36, 0.035, 0, -0.12, 0, g);
        part(box, '#7a7a80', 0.06, 0.07, 0.17, 0, -0.32, 0.02, g);
        break;
      case 'minipistole': gun(0.16, 0.1, '#2a2a2a'); break;
      case 'taschenpistole': gun(0.12, 0.08, '#8a8a90'); break;
      case 'revolver': gun(0.28, 0.12, '#5a5a62'); part(cyl, '#3a3a40', 0.06, 0.08, 0.06, 0, 0.0, 0.08, g).rotation.x = Math.PI / 2; break;
      case 'mp': gun(0.42, 0.1, '#2a2a2e', true); break;
      case 'pumpgun': gun(0.8, 0.1, '#1a1a1a'); part(box, '#3a2a1a', 0.07, 0.07, 0.25, 0, -0.06, 0.4, g); break;
      case 'sniper': gun(1.05, 0.1, '#3a4a30', true); part(cyl, '#111', 0.04, 0.32, 0.04, 0, 0.09, 0.3, g).rotation.x = Math.PI / 2; part(box, '#3a4a30', 0.06, 0.12, 0.3, 0, -0.02, -0.18, g); break;
      case 'minigun': { part(box, '#3a3a40', 0.18, 0.18, 0.4, 0, 0, 0.1, g); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; const b = part(cyl, '#222', 0.025, 0.6, 0.025, Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0.55, g); b.rotation.x = Math.PI / 2; } part(box, '#c8a020', 0.06, 0.12, 0.2, 0.12, -0.08, 0.05, g); break; }
      case 'lmg': gun(0.95, 0.12, '#2a3a28', true); part(box, '#222', 0.1, 0.1, 0.12, 0, -0.1, 0.2, g); break;
      case 'armbrust': { gun(0.55, 0.08, '#5a3a1a'); const bow = part(box, '#3a2a1a', 0.7, 0.04, 0.05, 0, 0.02, 0.5, g); bow.rotation.y = 0; break; }
      case 'raketenwerfer': { const tb = part(cyl, '#4a5a3a', 0.09, 1.1, 0.09, 0, 0.05, 0.25, g); tb.rotation.x = Math.PI / 2; part(box, '#2a2a2a', 0.05, 0.14, 0.06, 0, -0.08, 0.1, g); break; }
      case 'flammenwerfer': { gun(0.7, 0.1, '#5a4a30'); part(cyl, '#c02a2a', 0.07, 0.3, 0.07, 0, -0.1, -0.05, g); break; }
      case 'blendgranate': part(cyl, '#d8d8d8', 0.05, 0.12, 0.05, 0, 0, 0, g); break;
      case 'rauchgranate': part(cyl, '#5a7a5a', 0.05, 0.12, 0.05, 0, 0, 0, g); break;
      case 'molotow': part(cyl, '#3a7a3a', 0.04, 0.18, 0.04, 0, 0, 0, g, { opacity: 0.8 }); part(box, '#e8e0c0', 0.02, 0.06, 0.02, 0, 0.12, 0, g); break;
      case 'repulsor': case 'schulterkanone': case 'minirakete': case 'brustlaser': part(sph, '#40e0ff', 0.06, 0.06, 0.06, 0, 0, 0.05, g, { basic: true }); break;
      case 'pistole': gun(0.22, 0.12, '#1a1a1a'); break;
      case 'schrotflinte': gun(0.85, 0.1, '#5a3a1a'); part(box, '#3a2a1a', 0.06, 0.12, 0.25, 0, -0.03, -0.15, g); break;
      case 'gewehr': gun(0.75, 0.1, '#2f3a28', true); part(box, '#2f3a28', 0.06, 0.12, 0.22, 0, -0.02, -0.14, g); break;
      case 'granate': part(sph, '#3d4a2a', 0.06, 0.075, 0.06, 0, 0, 0, g); part(box, '#999', 0.02, 0.06, 0.02, 0.02, 0.07, 0, g); break;
      case 'konserve': part(cyl, '#b8b8b8', 0.05, 0.1, 0.05, 0, 0, 0, g); part(cyl, '#c03a2a', 0.052, 0.06, 0.052, 0, 0, 0, g); break;
      case 'brot': part(box, '#b07a3a', 0.12, 0.08, 0.22, 0, 0, 0, g); break;
      case 'apfel': part(sph, '#c02a1a', 0.05, 0.05, 0.05, 0, 0, 0, g); break;
      case 'riegel': part(box, '#4a2a1a', 0.04, 0.02, 0.12, 0, 0, 0, g); break;
      case 'wasser': part(cyl, '#7ab8e8', 0.035, 0.22, 0.035, 0, 0, 0, g, { opacity: 0.8 }); part(cyl, '#2a6ac0', 0.02, 0.03, 0.02, 0, 0.12, 0, g); break;
      case 'cola': part(cyl, '#c01010', 0.035, 0.12, 0.035, 0, 0, 0, g); break;
      case 'saft': part(box, '#e8a020', 0.06, 0.14, 0.04, 0, 0, 0, g); break;
      case 'verband': part(box, '#f0f0f0', 0.1, 0.06, 0.1, 0, 0, 0, g); break;
      case 'bandage': part(box, '#f4efe0', 0.08, 0.05, 0.08, 0, 0, 0, g); part(cyl, '#e8e0cc', 0.05, 0.06, 0.05, 0, 0.0, 0, g).rotation.z = Math.PI / 2; break;
      case 'tabletten': part(cyl, '#f2f2f2', 0.05, 0.1, 0.05, 0, 0, 0, g); part(cyl, '#2a8ae0', 0.052, 0.03, 0.052, 0, 0.06, 0, g); break;
      case 'spritze': { const s = part(cyl, '#bfe3ff', 0.025, 0.16, 0.025, 0, 0, 0, g, { opacity: 0.7 }); s.rotation.z = Math.PI / 2; part(box, '#d02a2a', 0.1, 0.03, 0.03, 0, 0, 0, g); const n = part(cyl, '#c8c8c8', 0.006, 0.06, 0.006, 0.11, 0, 0, g); n.rotation.z = Math.PI / 2; break; }
      case 'erstehilfe': part(box, '#2a8a3a', 0.26, 0.17, 0.12, 0, 0, 0, g); part(box, '#f2f2f2', 0.13, 0.035, 0.121, 0, 0, 0, g); part(box, '#f2f2f2', 0.035, 0.13, 0.121, 0, 0, 0, g); part(box, '#1a1a1a', 0.1, 0.02, 0.03, 0, 0.1, 0, g); break;
      case 'medkit': part(box, '#f0f0f0', 0.22, 0.14, 0.16, 0, 0, 0, g); part(box, '#c01010', 0.12, 0.03, 0.161, 0, 0, 0, g); part(box, '#c01010', 0.03, 0.12, 0.161, 0, 0, 0, g); break;
      case '9mm': part(box, '#c0a020', 0.12, 0.08, 0.08, 0, 0, 0, g); break;
      case 'schrot': part(box, '#c03020', 0.12, 0.08, 0.08, 0, 0, 0, g); break;
      case 'gewehrmuni': part(box, '#6a5030', 0.14, 0.09, 0.1, 0, 0, 0, g); break;
      case 'sicherung': part(box, '#e0c020', 0.08, 0.14, 0.05, 0, 0, 0, g); part(box, '#111', 0.081, 0.04, 0.051, 0, 0, 0, g); break;
      case 'gold': part(box, '#e8c040', 0.16, 0.06, 0.08, 0, 0, 0, g, { emissive: '#604010' }); break;
      case 'uhr': part(cyl, '#d8b040', 0.05, 0.015, 0.05, 0, 0, 0, g, { emissive: '#302008' }); break;
      case 'artefakt': part(new T.OctahedronGeometry(1), '#a040ff', 0.08, 0.12, 0.08, 0, 0, 0, g, { basic: true }); break;
      case 'note': part(box, '#f4f0e0', 0.2, 0.005, 0.27, 0, 0, 0, g, { emissive: '#606050' }); break;
      default: part(box, '#888', 0.1, 0.1, 0.1, 0, 0, 0, g);
    }
    if (inHand) {
      if (d.slot === 'waffe') g.rotation.x = Math.PI / 2;
      if (type === 'hammer') g.rotation.x = 0;
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return g;
  };
})();

'use strict';
// Avatar: Mann oder Frau. Bei „Frau“ gibt es Kleider, Blusen, Croptops, Lippenstift und einen weiblichen Körperbau.
// Für alle: Taschen (Handtasche, Umhängetasche, Clutch, Rucksack) und Schmuck (Kette, Perlen, Ohrringe, Armbänder).
(function () {
  const L = window.L, T = THREE;
  const G = () => L.GEO;
  const PAL = L.PALETTE;
  const DRESS = { kleid: 1, sommerkleid: 1, ballkleid: 1 }, FEM_TOP = { bluse: 1, croptop: 1, kleid: 1, sommerkleid: 1, ballkleid: 1 };
  // Optionen: „Körper“ ganz nach vorn, die neuen ans Ende
  L.CHAR_OPTS = Object.assign({ koerper: ['mann', 'frau'] }, L.CHAR_OPTS, {
    lippen: ['natur', 'rosa', 'rot', 'pink', 'dunkel'],
    tasche: ['keine', 'handtasche', 'umhaengetasche', 'clutch', 'rucksack'], taschenFarbe: PAL,
    schmuck: ['kein', 'kette', 'perlen', 'ohrringe', 'armbaender', 'alles'], schmuckFarbe: ['#f0c850', '#d8d8e0', '#ffb0c8', '#1a1a1a']
  });
  L.CHAR_OPTS.top = L.CHAR_OPTS.top.concat(['bluse', 'croptop', 'kleid', 'sommerkleid', 'ballkleid']);
  Object.assign(L.DEFAULT_CHAR, { koerper: 'mann', lippen: 'natur', tasche: 'keine', taschenFarbe: '#c02a2a', schmuck: 'kein', schmuckFarbe: '#f0c850' });
  L.CHAR_LABELS_X = { koerper: '🚻 Körper', lippen: '💄 Lippen', tasche: '👜 Tasche', taschenFarbe: 'Farbe Tasche', schmuck: '💍 Schmuck', schmuckFarbe: 'Farbe Schmuck' };
  L.WORDS_X = { mann: '👨 Mann', frau: '👩 Frau', natur: 'natürlich', rosa: 'Rosa', rot: 'Rot', pink: 'Pink', dunkel: 'Dunkel', keine: 'keine', handtasche: 'Handtasche', umhaengetasche: 'Umhängetasche', clutch: 'Clutch', rucksack: 'Rucksack',
    kein: 'kein', kette: 'Kette', perlen: 'Perlenkette', ohrringe: 'Ohrringe', armbaender: 'Armbänder', alles: 'alles', bluse: 'Bluse', croptop: 'Croptop', kleid: 'Kleid', sommerkleid: 'Sommerkleid', ballkleid: 'Ballkleid' };
  // Was im Menü sichtbar ist: Kleider/Lippen nur bei Frauen, Bart nur bei Männern
  L.charKeyOk = (key, app) => { const f = app.koerper === 'frau'; if (key === 'beard') return !f; if (key === 'lippen') return f; if (key === 'taschenFarbe') return app.tasche && app.tasche !== 'keine'; if (key === 'schmuckFarbe') return app.schmuck && app.schmuck !== 'kein'; return true; };
  L.charOptOk = (key, v, app) => !(key === 'top' && FEM_TOP[v] && app.koerper !== 'frau');
  L.charOptChanged = (key, v, app) => {
    if (key !== 'koerper') return;
    if (v === 'frau') { app.beard = 'kein'; if (['kurz', 'fade', 'buzz', 'glatze', 'undercut', 'stachel', 'irokese'].includes(app.hair)) app.hair = 'lang'; if (app.top === 'anzug' || app.top === 'kittel') app.top = 'bluse'; }
    else { if (FEM_TOP[app.top]) app.top = 'tshirt'; app.lippen = 'natur'; }
  };
  // NPCs: Frauen bekommen auch Kleider und keinen Bart
  const ora = L.randomAppearance;
  L.randomAppearance = function () {
    const a = ora();
    if (a.koerper === 'frau') { a.beard = 'kein'; if (Math.random() < 0.6) a.hair = L.pick(['lang', 'wellig', 'locken', 'bob', 'zopf', 'hoherzopf', 'dutt', 'flechtzopf']); if (Math.random() < 0.6) a.lippen = 'natur'; }
    else { if (FEM_TOP[a.top]) a.top = L.pick(['tshirt', 'hoodie', 'jacke', 'hemd']); a.lippen = 'natur'; }
    if (Math.random() < 0.6) a.tasche = 'keine'; if (Math.random() < 0.5) a.schmuck = 'kein';
    return a;
  };
  // ---------- Aussehen ----------
  const P3 = (geo, m, sx, sy, sz, x, y, z, par) => { const o = new T.Mesh(geo, typeof m === 'string' ? L.mat(m) : m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  const metal = (c) => new T.MeshStandardMaterial({ color: new T.Color(c), metalness: c === '#1a1a1a' ? 0.3 : 0.85, roughness: 0.3 });
  const obh = L.buildHuman;
  L.buildHuman = function (app, force) {
    if (!app || app.special || app.monsterKind) return obh(app, force);
    const A = Object.assign({}, L.DEFAULT_CHAR, app), fem = A.koerper === 'frau';
    // Grundfigur: Kleider/Bluse/Croptop auf vorhandene Teile abbilden
    const base = Object.assign({}, A);
    if (DRESS[A.top]) { base.top = A.top === 'kleid' ? 'tshirt' : 'tanktop'; base.pants = 'rock'; base.pantsColor = A.topColor; }
    else if (A.top === 'bluse') base.top = 'hemd'; else if (A.top === 'croptop') base.top = 'tanktop';
    if (fem) base.beard = 'kein';
    const rig = obh(base, force);
    rig.app = Object.assign({}, rig.app, A);
    if (!rig.torso || !rig.head || !rig.hips) return rig;
    const topM = L.mat(A.topColor), skin = L.mat(A.skin);
    if (fem) {
      // weibliche Figur: Brust, Taille, Hüfte, Wimpern, Lippen
      P3(G().sph, topM, 0.15, 0.06, 0.045, 0, 0.42, 0.1, rig.torso);
      P3(G().sph, DRESS[A.top] ? topM : L.mat(A.pantsColor), 0.2, 0.11, 0.14, 0, -0.04, 0, rig.hips);
      for (const sd of [-1, 1]) P3(G().box, '#1a0e08', 0.068, 0.01, 0.012, sd * 0.058, 0.205, 0.139, rig.head);
      const LIP = { rosa: '#e88a9a', rot: '#c01a2a', pink: '#ff4aa0', dunkel: '#6a1a2a' }[A.lippen];
      if (LIP) P3(G().box, LIP, 0.062, 0.02, 0.008, 0, 0.083, 0.134, rig.head);
      if (A.top === 'croptop') P3(G().box, skin, 0.33, 0.1, 0.2, 0, 0.06, 0.005, rig.torso);
      if (A.top === 'bluse') { P3(G().box, '#ffffff', 0.14, 0.05, 0.02, 0, 0.6, 0.12, rig.torso); for (let k = 0; k < 4; k++) P3(G().sph, '#f4f0e8', 0.01, 0.01, 0.01, 0, 0.5 - k * 0.1, 0.122, rig.torso); }
    }
    // Kleider
    if (DRESS[A.top]) {
      const long = A.top === 'ballkleid', short = A.top === 'sommerkleid', len = long ? 0.98 : short ? 0.42 : 0.55, rB = long ? 0.5 : short ? 0.34 : 0.3;
      P3(new T.CylinderGeometry(0.18, rB, len, 18, 1, true), new T.MeshLambertMaterial({ color: new T.Color(A.topColor), side: T.DoubleSide }), 1, 1, 1, 0, -len / 2 + 0.02, 0, rig.hips);
      if (long) { P3(G().box, metal('#f0c850'), 0.34, 0.04, 0.22, 0, 0.02, 0, rig.torso); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, f = P3(G().box, L.mat('#ffffff'), 0.04, 0.8, 0.015, Math.sin(a) * 0.33, -0.5, Math.cos(a) * 0.33, rig.hips); f.rotation.y = a; f.rotation.x = -Math.cos(a) * 0.3; f.rotation.z = Math.sin(a) * 0.3; f.material = new T.MeshLambertMaterial({ color: new T.Color(A.topColor).lerp(new T.Color('#ffffff'), 0.35) }); } }
      if (short) for (let k = 0; k < 10; k++) P3(G().sph, ['#ffffff', '#ffe070', '#ff90c0'][k % 3], 0.025, 0.025, 0.01, Math.sin(k * 0.63) * 0.25, -0.15 - (k % 3) * 0.08, Math.cos(k * 0.63) * 0.25, rig.hips);
    }
    // Schmuck
    const S = A.schmuck, jm = metal(A.schmuckFarbe || '#f0c850'), all = S === 'alles';
    if (S === 'kette' || all) { P3(new T.TorusGeometry(0.085, 0.006, 6, 24), jm, 1, 1, 1, 0, 0.6, 0.035, rig.torso).rotation.x = 1.25; P3(G().sph, jm, 0.018, 0.022, 0.012, 0, 0.53, 0.115, rig.torso); }
    if (S === 'perlen' || all) for (let k = 0; k < 16; k++) { const a = -1.5 + k * 0.2; P3(G().sph, '#f8f6f0', 0.013, 0.013, 0.013, Math.sin(a) * 0.09, 0.575 - Math.cos(a) * 0.035 * 0 + (Math.abs(a) < 1 ? -0.02 * Math.cos(a) : 0), Math.cos(a) * 0.09 + 0.02, rig.torso); }
    if (S === 'ohrringe' || all) for (const sd of [-1, 1]) { P3(new T.TorusGeometry(0.02, 0.004, 6, 14), jm, 1, 1, 1, sd * 0.137, 0.07, 0.0, rig.head).rotation.y = Math.PI / 2; }
    if (S === 'armbaender' || all) for (const a of rig.arms || []) P3(new T.TorusGeometry(0.06, 0.008, 6, 16), jm, 1, 1, 1, 0, -0.27, 0, a.elbow).rotation.x = Math.PI / 2;
    // Taschen
    const B = A.tasche, bm = L.mat(A.taschenFarbe || '#c02a2a'), gm = metal('#f0c850');
    const left = rig.arms && rig.arms[1];
    if (B === 'handtasche' && left) { const t = new T.Group(); t.position.set(0.04, -0.2, 0.02); left.elbow.add(t); P3(G().box, bm, 0.08, 0.17, 0.24, 0.03, -0.12, 0, t); P3(new T.TorusGeometry(0.07, 0.008, 6, 14, Math.PI), gm, 1, 1, 1, 0.03, -0.035, 0, t).rotation.y = Math.PI / 2; P3(G().box, gm, 0.085, 0.02, 0.04, 0.03, -0.06, 0, t); }
    if (B === 'clutch' && left) { const t = new T.Group(); t.position.set(0.05, -0.33, 0.06); left.elbow.add(t); P3(G().box, bm, 0.05, 0.1, 0.2, 0, 0, 0, t); P3(G().box, gm, 0.055, 0.015, 0.2, 0, 0.04, 0, t); }
    if (B === 'umhaengetasche') { const st = P3(G().box, bm, 0.03, 0.75, 0.02, 0, 0.32, 0.12, rig.torso); st.rotation.z = -0.62; const st2 = P3(G().box, bm, 0.03, 0.75, 0.02, 0, 0.32, -0.12, rig.torso); st2.rotation.z = -0.62; P3(G().box, bm, 0.08, 0.2, 0.26, -0.24, -0.02, 0, rig.torso); P3(G().box, gm, 0.085, 0.03, 0.06, -0.24, 0.05, 0.1, rig.torso); }
    if (B === 'rucksack') { P3(G().box, bm, 0.3, 0.36, 0.14, 0, 0.32, -0.19, rig.torso); P3(G().box, L.mat('#2a2a2a'), 0.26, 0.12, 0.04, 0, 0.22, -0.27, rig.torso); for (const sd of [-1, 1]) P3(G().box, '#2a2a2a', 0.03, 0.4, 0.02, sd * 0.1, 0.38, 0.11, rig.torso); }
    rig.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return rig;
  };
})();

'use strict';
// Realistischere Kleidung für alle Figuren: Stoff-Struktur je nach Kleidungsstück (Strick, Jeans, Baumwolle, Leder, Anzug),
// Falten an Ellbogen/Knien/Bund und Nähte. Wird nach dem Bau jeder Figur angewendet.
(function () {
  const L = window.L, T = THREE;
  const texC = {};
  function tex(kind) {
    if (texC[kind]) return texC[kind];
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
    const px = (x, y, a, dark) => { g.fillStyle = (dark ? 'rgba(0,0,0,' : 'rgba(255,255,255,') + a + ')'; g.fillRect(x, y, 1, 1); };
    if (kind === 'denim') { for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const d = ((x + y) % 4 < 2); px(x, y, d ? 0.16 : 0.04, d); } for (let i = 0; i < 260; i++) px(Math.random() * 128 | 0, Math.random() * 128 | 0, 0.35, false); }
    else if (kind === 'knit') { for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(x + 2, y + 2, 1.4, 2, 0.5 * ((x / 4) % 2 ? 1 : -1), 0, 6.3); g.fill(); } }
    else if (kind === 'leather') { for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(0,0,0,' + (Math.random() * 0.12).toFixed(2) + ')'; g.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 3, 1); } }
    else if (kind === 'suit') { for (let x = 0; x < 128; x += 3) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(x, 0, 1, 128); } }
    else if (kind === 'puffer') { for (let y = 0; y < 128; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, 'rgba(0,0,0,0.25)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = gr; g.fillRect(0, y, 128, 16); } }
    else { for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if ((x * 7 + y * 13) % 5 === 0) px(x, y, 0.06, true); for (let i = 0; i < 300; i++) px(Math.random() * 128 | 0, Math.random() * 128 | 0, 0.08, true); }
    // sanfte Stoff-Unregelmäßigkeit
    for (let i = 0; i < 18; i++) { const gr = g.createRadialGradient(Math.random() * 128, Math.random() * 128, 0, 64, 64, 90); gr.addColorStop(0, 'rgba(0,0,0,0.03)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(kind === 'denim' ? 3 : 2, kind === 'denim' ? 3 : 2); texC[kind] = t; return t;
  }
  const matC = {};
  function fabricMat(hex, kind) {
    const k = hex + kind; if (matC[k]) return matC[k];
    const shiny = kind === 'leather';
    const m = shiny ? new T.MeshStandardMaterial({ color: hex, map: tex(kind), roughness: 0.45, metalness: 0.1 }) : new T.MeshLambertMaterial({ color: hex, map: tex(kind) });
    matC[k] = m; return m;
  }
  const TOPK = { hoodie: 'knit', pullover: 'knit', trainingsjacke: 'cotton', lederjacke: 'leather', anzug: 'suit', mantel: 'suit', puffer: 'puffer', regenjacke: 'leather', weste: 'suit', flanell: 'cotton' };
  const PANTK = { jeans: 'denim', baggy: 'denim', skinny: 'denim', zerrissen: 'denim', schlag: 'denim', kurz: 'denim', anzughose: 'suit', latzhose: 'denim', jogging: 'knit' };
  const hexOf = (c) => { try { return new T.Color(c).getHex(); } catch (e) { return -1; } };
  const shade = (hex, f) => { const c = new T.Color(hex); c.multiplyScalar(f); return c.getHex(); };
  function biggest(group, hex) { let best = null; group.children.forEach((o) => { if (o.isMesh && o.material && o.material.color && o.material.color.getHex() === hex && (!best || o.scale.y * o.scale.x > best.scale.y * best.scale.x)) best = o; }); return best; }
  function crease(par, ref, hex, ys, tilt) {
    if (!ref) return; const m = L.mat('#' + new T.Color(shade(hex, 0.72)).getHexString());
    ys.forEach((dy, i) => { const o = new T.Mesh(L.GEO.box, m); o.scale.set(ref.scale.x * 1.04, 0.009, ref.scale.z * 1.04); o.position.set(ref.position.x, ref.position.y + dy, ref.position.z); o.rotation.z = (i % 2 ? -1 : 1) * tilt; par.add(o); });
  }
  function seam(par, ref, hex, side) {
    if (!ref) return; const m = L.mat('#' + new T.Color(shade(hex, 0.6)).getHexString());
    const o = new T.Mesh(L.GEO.box, m); o.scale.set(0.006, ref.scale.y * 0.96, 0.006); o.position.set(ref.position.x + side * ref.scale.x * 0.505, ref.position.y, ref.position.z); par.add(o);
  }
  function dress(r) {
    const A = r.app || {}; if (!r.torso || !r.arms || !r.legs) return;
    const top = hexOf(A.topColor), pant = hexOf(A.pantsColor), skin = hexOf(A.skin);
    const tk = TOPK[A.top] || 'cotton', pk = PANTK[A.pants] || 'cotton';
    // Stoff-Struktur auf Oberteil und Hose (Kopf und Haut bleiben)
    const skip = new Set(); if (r.head) r.head.traverse((o) => skip.add(o));
    const apply = (root, hex, kind) => root.traverse((o) => { if (!o.isMesh || skip.has(o) || !o.material || !o.material.color || o.material.map || o.material.isMeshBasicMaterial) return; const h = o.material.color.getHex(); if (h === skin) return; if (h === hex) o.material = fabricMat(h, kind); });
    if (top >= 0 && top !== skin) { apply(r.torso, top, tk); r.arms.forEach((a) => apply(a.arm, top, tk)); }
    if (pant >= 0 && pant !== skin) { if (r.hips) r.hips.children.forEach((c) => { if (c.isMesh) apply(c, pant, pk); }); r.legs.forEach((l) => { apply(l.leg, pant, pk); apply(l.knee, pant, pk); }); }
    // Falten an den Ellbogen (lange Ärmel) und Knien, Nähte an der Hose
    r.arms.forEach((a) => { const ref = biggest(a.elbow, top); if (ref) crease(a.elbow, ref, top, [ref.scale.y * 0.42, ref.scale.y * 0.3], 0.12); const up = biggest(a.arm, top); if (up) crease(a.arm, up, top, [-up.scale.y * 0.42], 0.08); });
    r.legs.forEach((l, i) => { const k = biggest(l.knee, pant); if (k) { crease(l.knee, k, pant, [k.scale.y * 0.42, k.scale.y * 0.3, -k.scale.y * 0.45], 0.1); seam(l.knee, k, pant, i ? 1 : -1); } const th = biggest(l.leg, pant); if (th) { seam(l.leg, th, pant, i ? 1 : -1); crease(l.leg, th, pant, [th.scale.y * 0.35], 0.15); } });
    // Bund-Falten am Oberteil
    const tb = biggest(r.torso, top); if (tb && tk !== 'suit') crease(r.torso, tb, top, [-tb.scale.y * 0.43], 0.04);
  }
  const obh = L.buildHuman;
  L.buildHuman = function (app, force) {
    const r = obh(app, force);
    try { if (r && r.kind === 'human' && !(L.isTouch && L.S && L.S().quality === 'niedrig')) dress(r); } catch (e) { /* Kleidung bleibt einfach */ }
    return r;
  };
})();

'use strict';
// Helden-Skins (nur mit Geheimcode): Der grüne Koloss, Der Netzläufer, Thor, Loki und das Walross.
// Eigene Entwürfe (Thor und Loki nach der nordischen Sage). Jeder Held hat eigene Werte (Leben, Tempo, Sprung),
// eigene Fähigkeiten in der Schnellleiste und eigene Animationen.
(function () {
  const L = window.L, T = THREE, P = L.player, I = L.ITEMS;
  const V = () => new T.Vector3();
  // ---------- Codes (gespeichert wird nur ein Hash) ----------
  const HK = { koloss: '1qyy18hg9g4', netz: '1btageg4jep', thor: '5l1a2rgjhh', loki: 'ny67xmzrrt', walross: 'u50gz5uakp', stern: '1t4ebvufyzb' };
  const NAMES = { koloss: '💚 Der grüne Koloss', netz: '🕸️ Der Netzläufer', thor: '⚡ Thor', loki: '🐍 Loki', walross: '🦭 Walross', stern: '⭐ Der Sternenschild' };
  const keyOf = (sp) => (typeof sp === 'string' && sp.startsWith('h_') ? sp.slice(2) : null);
  L.heroToken = (id) => { const k = L.save && L.save.heroKeys && L.save.heroKeys[id]; return k && L.keq(L.hash53(L.hash53(k)), HK[id]) ? L.hash53(k) : null; };
  L.heroCheck = (code) => { for (const id in HK) if (L.keq(L.hash53(L.hash53(code)), HK[id])) return id; return null; };
  L.heroUnlock = (id, code) => { L.save.heroKeys = L.save.heroKeys || {}; L.save.heroKeys[id] = code; L.persist(); };
  for (const id in NAMES) L.SKINS.push(['h_' + id, NAMES[id]]);
  const heroOk = (app, id) => !!(app && typeof app.hk === 'string' && L.keq(L.hash53(app.hk), HK[id]));
  L.heroId = () => { const id = P.rig && P.rig.app && keyOf(P.rig.app.special); return id && L.heroToken(id) ? id : null; };

  // ---------- Werte ----------
  const STATS = {
    koloss: { dmg: 0.3, spd: 2.1, jump: 3.4, noFall: true, regen: 3, items: ['kolossfaust', 'donnerklatscher', 'erdbebensprung'] },
    netz: { dmg: 0.75, spd: 1.35, jump: 2.1, noFall: true, regen: 0.5, slot0: 'spinnenschlag', items: ['netzschuss', 'netzschwinger', 'netzzug', 'netzbombe'] },
    thor: { dmg: 0.45, spd: 1.15, jump: 1.5, noFall: true, regen: 1, fly: true, items: ['thorhammer', 'sturmaxt', 'gewitter'] },
    loki: { dmg: 0.8, spd: 1.2, jump: 1.3, noFall: false, regen: 0.5, items: ['lokidolch', 'lokizepter', 'illusion', 'tarnung'] },
    stern: { dmg: 0.6, spd: 1.3, jump: 1.6, noFall: true, regen: 1, items: ['schildwurf', 'schildstoss', 'sternensprung'] },
    walross: { dmg: 0.55, spd: 0.85, jump: 0.9, noFall: false, regen: 1, swim: 3.5, items: ['stosszahn', 'bauchplatscher', 'walrossbruell'] }
  };
  const st = () => { const id = L.heroId(); return id ? STATS[id] : null; };
  // Koloss: je wütender, desto größer und stärker (bis Turmhöhe), nach 1 Minute Ruhe schrumpft er wieder
  const RG = { f: 1, show: 1, calm: 0, msgT: 0, ph: 0 }, FMAX = 62 / 2.8;
  const isK = () => L.heroId() === 'koloss';
  L.heroSize = () => (isK() ? RG.show : 1);
  L.heroHurt = function (raw) { if (!isK() || !(raw > 0)) return; RG.f = Math.min(FMAX, RG.f * (1 + Math.min(0.25, raw / 250)) + 0.06); RG.calm = 0; rageMsg(); };
  function rageUp() { if (!isK()) return; RG.f = Math.min(FMAX, RG.f * 1.035 + 0.01); RG.calm = 0; }
  function rageMsg() { if (RG.msgT > 0) return; RG.msgT = 6; L.msg(RG.f >= FMAX - 0.01 ? '💢 MAXIMALE WUT – so groß wie der Turm!' : '💢 Der Koloss wird wütender – er wächst! (' + Math.round(2.8 * RG.f) + ' m)', 2500); }
  const kPow = () => Math.pow(RG.show, 0.8), kRad = () => Math.pow(RG.show, 0.6);
  L.heroDmgMul = () => { const s = st(); return s ? s.dmg / (isK() ? Math.sqrt(RG.show) : 1) : 1; };
  L.heroSpeed = () => { const s = st(); return s ? s.spd * (isK() ? Math.pow(RG.show, 0.4) : 1) : 1; };
  L.heroSwim = () => { const s = st(); return s && s.swim ? s.swim : 1; };
  L.heroJump = () => { const s = st(); return s ? s.jump * (isK() ? Math.pow(RG.show, 0.3) : 1) : 1; };
  L.heroNoFall = () => { const s = st(); return !!(s && s.noFall); };
  L.heroFly = () => { const s = st(); return !!(s && s.fly); };
  L.heroInvis = () => H.invisT > 0;
  // Thor fliegt immer mit Hammer oder Axt in der Hand
  L.heldOverride = (st) => (P.flying && L.heroId() === 'thor' && st !== 'thorhammer' && st !== 'sturmaxt' ? 'thorhammer' : st);

  // ---------- Fähigkeiten als Gegenstände ----------
  const A = (name, icon, rate, extra) => Object.assign({ name, slot: 'waffe', icon, dmg: 0, rate, noise: 30, range: 120, ammo: null, mag: 1, spread: 0, energy: true, hero: true }, extra || {});
  Object.assign(I, {
    kolossfaust: A('Koloss-Faust', '👊', 0.6, { noise: 50 }),
    donnerklatscher: A('Donnerklatscher', '👏', 3, { noise: 120 }),
    erdbebensprung: A('Erdbeben-Sprung', '💥', 4, { noise: 120 }),
    netzschuss: A('Netzschuss', '🕸️', 0.35),
    netzschwinger: A('Netzschwinger', '🧗', 0.9),
    netzbombe: A('Netzbombe', '🕷️', 2.5),
    gewitter: A('Gewitter', '🌩️', 5, { noise: 140 }),
    lokizepter: A('Zepter', '🔱', 0.5, { noise: 40 }),
    illusion: A('Illusionen', '👥', 12),
    tarnung: A('Tarnung', '🫥', 25, { noise: 0 }),
    stosszahn: A('Stoßzahn-Angriff', '🦷', 1.5, { noise: 60 }),
    sturmaxt: A('Sturmaxt', '🪓', 1.1, { noise: 90, range: 120 }),
    spinnenschlag: A('Spinnen-Kombo', '🥋', 0.32, { noise: 25 }),
    netzzug: A('Netz-Zug', '🪢', 1.3, { noise: 30, range: 60 }),
    bauchplatscher: A('Bauchplatscher', '🌊', 4, { noise: 100 }),
    walrossbruell: A('Walross-Gebrüll', '📢', 15, { noise: 150 }),
    schildwurf: A('Schildwurf', '🛡️', 1.1, { noise: 40, range: 60 }),
    schildstoss: A('Schildstoß', '💥', 0.7, { noise: 50 }),
    sternensprung: A('Sternensprung', '⭐', 4, { noise: 100 })
  });
  const HERO_ITEMS = new Set(Object.keys(I).filter((k) => I[k].hero));
  // Modelle in der Hand
  const obi = L.buildItem;
  L.buildItem = function (type) {
    if (type === 'lokizepter') { const g = new T.Group(); const s = new T.Mesh(L.GEO.cyl, L.mat('#c8a030')); s.scale.set(0.025, 1.1, 0.025); s.position.y = 0.2; g.add(s); const gem = new T.Mesh(L.GEO.sph, L.mat('#40ffa0', { basic: true })); gem.scale.setScalar(0.07); gem.position.y = 0.78; g.add(gem); for (const sd of [-1, 1]) { const b = new T.Mesh(L.GEO.cone, L.mat('#c8a030')); b.scale.set(0.02, 0.2, 0.02); b.position.set(sd * 0.06, 0.82, 0); b.rotation.z = -sd * 0.5; g.add(b); } return g; }
    if (type === 'sturmaxt') {
      const g = new T.Group(); const h = new T.Mesh(L.GEO.cyl, L.mat('#5a3a1e')); h.scale.set(0.03, 0.85, 0.03); h.position.y = 0.2; g.add(h);
      const bl = new T.Mesh(L.GEO.box, L.mat('#c8ccd6', { metal: 0.9, rough: 0.25 })); bl.scale.set(0.035, 0.32, 0.26); bl.position.set(0, 0.52, 0.14); g.add(bl);
      const ed = new T.Mesh(L.GEO.box, L.mat('#60c8ff', { basic: true })); ed.scale.set(0.04, 0.3, 0.02); ed.position.set(0, 0.52, 0.28); g.add(ed);
      const bk = new T.Mesh(L.GEO.box, L.mat('#8a8e98', { metal: 0.8, rough: 0.3 })); bk.scale.set(0.08, 0.12, 0.1); bk.position.set(0, 0.52, -0.06); g.add(bk);
      return g;
    }
    if (type === 'schildwurf' || type === 'schildstoss' || type === 'sternensprung') return sternSchild(0.22);
    if (HERO_ITEMS.has(type)) return new T.Group(); // Fäuste, Netze, Zähne: nichts in der Hand
    return obi(type);
  };
  // Sternenschild: sechseckiger Schild, silberblau mit Goldrand und weißem Stern (eigener Entwurf)
  function sternSchild(r) {
    const g = new T.Group();
    const plate = new T.Mesh(new T.CylinderGeometry(r, r, r * .14, 6), L.mat('#5a78a8', { metal: 0.75, rough: 0.3 })); plate.rotation.x = Math.PI / 2; g.add(plate);
    const rim = new T.Mesh(new T.TorusGeometry(r * 1.0, r * .08, 6, 6), L.mat('#d4af37', { metal: 0.8, rough: 0.3 })); rim.rotation.z = Math.PI / 6; g.add(rim);
    const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * .22 : r * .55; if (i) st.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else st.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const star = new T.Mesh(new T.ShapeGeometry(st), new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })); star.position.z = r * .08; g.add(star);
    const st2 = star.clone(); st2.position.z = -r * .08; g.add(st2);
    return g;
  }
  L.sternSchild = sternSchild;
  // fliegende Schilde (Schildwurf): fliegen nach vorn und kommen zurück
  const SHIELDS = [];
  function updShields(dt) {
    for (let i = SHIELDS.length - 1; i >= 0; i--) {
      const q = SHIELDS[i]; q.t += dt; const out = q.t < 0.55;
      if (out) q.pos.addScaledVector(q.dir, 48 * dt);
      else { const hp = handPos(); const v = hp.sub(q.pos); const d = v.length(); if (d < 1.2 || q.t > 2.5) { L.scene.remove(q.m); SHIELDS.splice(i, 1); continue; } q.pos.addScaledVector(v.normalize(), Math.min(d, 52 * dt)); }
      q.m.position.copy(q.pos); q.m.rotation.y += dt * 25;
      hitArea(q.pos.x, q.pos.y, q.pos.z, 1.6, 150 * (L.heroDmgMul ? 1 : 1), 3, 0.6, q.hit);
      if (Math.random() < dt * 30) L.fx('#a8c8ff', q.pos.x, q.pos.y, q.pos.z, 1, 1, { basic: true, size: 0.15, life: 0.3 });
    }
  }
  const oueS = L.updateEnv;
  L.updateEnv = function (dt, c, fo, p) { oueS(dt, c, fo, p); if (!p && SHIELDS.length) updShields(dt); };

  // Start der Runde: Fähigkeiten in die Schnellleiste
  L.heroStart = function () {
    for (let k = 0; k < P.hot.length; k++) if (P.hot[k] && HERO_ITEMS.has(P.hot[k].type)) P.hot[k] = null;
    const s = st(); if (!s) return;
    s.items.forEach((t, k) => { P.hot[k + 1] = { type: t, count: 1, mag: 1 }; });
    if (s.slot0) P.hot[0] = { type: s.slot0, count: 1, mag: 1 };
    P.sel = 1;
    L.msg(NAMES[L.heroId()] + ': Fähigkeiten auf den Tasten ' + (s.slot0 ? '1' : '2') + '–' + (s.items.length + 1) + '.' + (s.fly ? ' V = fliegen (mit Hammer oder Axt).' : ''), 7000);
  };

  // ---------- Aussehen ----------
  const part = (geo, c, sx, sy, sz, x, y, z, par, o) => { const m = new T.Mesh(geo, typeof c === 'string' ? L.mat(c, o) : c); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; };
  const webTex = (() => { let t = null; return () => t || (t = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#0c0c12'; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(70,72,88,0.9)'; g.lineWidth = 1.5; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 90, 64 + Math.sin(a) * 90); g.stroke(); } for (let r = 10; r < 90; r += 12) { g.beginPath(); for (let k = 0; k <= 12; k++) { const a = k / 12 * 6.283; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.stroke(); } return new T.CanvasTexture(c); })()); })();
  function cape(r, col) { const c = new T.Group(); c.position.set(0, 0.6, -0.2); r.torso.add(c); part(L.GEO.box, col, 0.62, 1.35, 0.03, 0, -0.68, 0, c); r.cape = c; return c; }
  function build(app, id) {
    const base = { name: app.name };
    let r;
    if (id === 'koloss') {
      r = L.buildHuman(Object.assign({}, L.DEFAULT_CHAR, base, { skin: '#5a9a3a', hair: 'kurz', hairColor: '#141414', brows: 'boese', mouth: 'zaehne', eyes: '#2a6a1a', top: 'tanktop', topColor: '#5a9a3a', pants: 'zerrissen', pantsColor: '#5a2a7a', shoeType: 'barfuss', shoes: '#5a9a3a', build: 'extrem', height: 'sehr_gross' }));
      for (const a of r.arms) { part(L.GEO.sph, '#4e8c32', 0.17, 0.2, 0.17, 0, -0.12, 0, a.arm); part(L.GEO.sph, '#4e8c32', 0.15, 0.17, 0.15, 0, -0.12, 0, a.elbow); }
      part(L.GEO.sph, '#4e8c32', 0.42, 0.3, 0.26, 0, 0.42, 0.04, r.torso);
      r.root.scale.setScalar(1.55);
    } else if (id === 'netz') {
      r = L.buildHuman(Object.assign({}, L.DEFAULT_CHAR, base, { hair: 'glatze', top: 'trikot', topColor: '#123a52', pants: 'skinny', pantsColor: '#123a52', shoeType: 'sneaker', shoes: '#0a1a2a', build: 'schmal', height: 'mittel', beard: 'kein', glasses: 'keine', hat: 'keine' }));
      const wm = new T.MeshPhongMaterial({ map: webTex(), shininess: 60, specular: 0x404050 });
      r.head.children.forEach((c) => { c.visible = false; });
      r.root.traverse((o) => { if (o.isMesh) o.material = wm; });
      // runder Kopf mit Maske und großen weißen Augenlinsen
      part(L.GEO.sph, wm, 0.165, 0.2, 0.175, 0, 0.13, 0.01, r.head);
      part(L.GEO.sph, wm, 0.11, 0.07, 0.12, 0, 0.02, 0.03, r.head);
      for (const s of [-1, 1]) { const rim = part(L.GEO.sph, '#050507', 0.066, 0.05, 0.02, s * 0.068, 0.15, 0.158, r.head); rim.rotation.z = s * 0.45; const e = part(L.GEO.sph, '#f4f8ff', 0.056, 0.04, 0.021, s * 0.068, 0.15, 0.162, r.head, { basic: true }); e.rotation.z = s * 0.45; }
      // glatte, runde Arme, Beine und Oberkörper über den eckigen Grundformen
      for (const a of r.arms) { part(L.GEO.sph, wm, 0.085, 0.18, 0.085, 0, -0.14, 0, a.arm); part(L.GEO.sph, wm, 0.075, 0.17, 0.075, 0, -0.14, 0, a.elbow); part(L.GEO.sph, wm, 0.06, 0.07, 0.05, 0, -0.32, 0.01, a.elbow); }
      for (const l of r.legs) { part(L.GEO.sph, wm, 0.1, 0.24, 0.1, 0, -0.2, 0, l.leg); part(L.GEO.sph, wm, 0.085, 0.24, 0.085, 0, -0.2, 0, l.knee); }
      part(L.GEO.sph, wm, 0.27, 0.36, 0.17, 0, 0.3, 0.01, r.torso);
      part(L.GEO.sph, wm, 0.22, 0.13, 0.15, 0, 0.0, 0, r.hips);
    } else if (id === 'thor') {
      r = L.buildHuman(Object.assign({}, L.DEFAULT_CHAR, base, { skin: '#e8c0a0', hair: 'lang', hairColor: '#e0b850', beard: 'vollbart', eyes: '#3a7ad0', brows: 'dick', top: 'weste', topColor: '#30323a', pants: 'anzughose', pantsColor: '#24262c', shoeType: 'stiefel', shoes: '#3a3030', build: 'muskuloes', height: 'gross' }));
      cape(r, '#a01818');
      for (let k = 0; k < 6; k++) part(L.GEO.cyl, '#c8ccd4', 0.07, 0.02, 0.07, (k % 2 ? 0.1 : -0.1), 0.48 - Math.floor(k / 2) * 0.13, 0.17, r.torso, { metal: 0.8, rough: 0.3 }).rotation.x = Math.PI / 2;
    } else if (id === 'stern') {
      r = L.buildHuman(Object.assign({}, L.DEFAULT_CHAR, base, { skin: '#e8c0a0', hair: 'kurz', hairColor: '#c8a050', eyes: '#3a6ad0', brows: 'dick', top: 'tshirt', topColor: '#1e3a8a', pants: 'anzughose', pantsColor: '#18264a', shoeType: 'stiefel', shoes: '#5a3a20', build: 'muskuloes' }));
      for (let k = 0; k < 4; k++) part(L.GEO.box, k % 2 ? '#f2f2f2' : '#b01818', 0.42, 0.05, 0.03, 0, 0.12 + k * 0.06, 0.155, r.torso);
      { const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.035 : 0.09; if (i) st.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else st.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } const star = new T.Mesh(new T.ShapeGeometry(st), new T.MeshBasicMaterial({ color: 0xffffff })); star.position.set(0, 0.45, 0.17); r.torso.add(star); }
      const helm = part(L.GEO.sph, '#1e3a8a', 0.2, 0.17, 0.2, 0, 0.18, 0, r.head, { metal: 0.4, rough: 0.4 }); helm.scale.set(0.21, 0.15, 0.22);
      for (const sx of [-1, 1]) { const wing = part(L.GEO.box, '#f2f2f2', 0.02, 0.06, 0.08, sx * 0.2, 0.18, 0.02, r.head); wing.rotation.z = sx * 0.4; }
      const sh = sternSchild(0.32); sh.position.set(0, 0.35, -0.2); r.torso.add(sh);
    } else if (id === 'loki') {
      r = L.buildHuman(Object.assign({}, L.DEFAULT_CHAR, base, { skin: '#e8d0c0', hair: 'lang', hairColor: '#141414', brows: 'gebogen', mouth: 'grinsen', eyes: '#3a8a4a', top: 'mantel', topColor: '#1a4a2a', pants: 'anzughose', pantsColor: '#141414', shoeType: 'stiefel', shoes: '#141414', build: 'schmal', height: 'gross' }));
      cape(r, '#1a5a2a');
      for (const s of [-1, 1]) { const h = new T.Group(); h.position.set(s * 0.08, 0.3, 0.06); r.head.add(h); for (let k = 0; k < 4; k++) { const c = part(L.GEO.cone, '#d8b040', 0.03 - k * 0.005, 0.12, 0.03 - k * 0.005, s * k * 0.015, 0.05 + k * 0.08, -k * 0.05, h, { metal: 0.7, rough: 0.3 }); c.rotation.x = -0.6 - k * 0.15; } }
      part(L.GEO.box, '#d8b040', 0.2, 0.05, 0.05, 0, 0.26, 0.12, r.head, { metal: 0.7, rough: 0.3 });
    } else {
      r = L.buildHuman(Object.assign({}, L.DEFAULT_CHAR, base, { skin: '#8a5a3a', hair: 'glatze', top: 'tshirt', topColor: '#8a5a3a', pants: 'kurz', pantsColor: '#8a5a3a', shoeType: 'barfuss', shoes: '#6a4428', build: 'extrem', height: 'gross' }));
      r.head.children.forEach((c) => { c.visible = false; });
      const br = '#7a4a2e', dk = '#5a3420';
      part(L.GEO.sph, br, 0.6, 0.56, 0.52, 0, -0.04, 0.04, r.torso); r.head.position.z += 0.07; r.head.position.y += 0.04; r.root.scale.setScalar(1.5);
      part(L.GEO.sph, br, 0.3, 0.14, 0.28, 0, -0.06, 0, r.head); // Nackenfalte
      part(L.GEO.sph, br, 0.26, 0.24, 0.27, 0, 0.1, 0.02, r.head); // Kopf
      part(L.GEO.sph, '#8a5838', 0.2, 0.13, 0.14, 0, 0.04, 0.16, r.head); // Schnauze
      part(L.GEO.sph, dk, 0.05, 0.02, 0.02, 0, 0.12, 0.27, r.head);
      for (const s of [-1, 1]) {
        part(L.GEO.sph, '#9a6a48', 0.1, 0.09, 0.08, s * 0.07, 0.02, 0.24, r.head); // Barthaar-Polster
        part(L.GEO.sph, '#141414', 0.022, 0.024, 0.015, s * 0.12, 0.2, 0.2, r.head, { basic: true }); // Auge
        part(L.GEO.sph, '#141414', 0.012, 0.02, 0.01, s * 0.025, 0.1, 0.29, r.head, { basic: true }); // Nasenloch
        const tusk = part(L.GEO.cone, '#f4ecd8', 0.028, 0.48, 0.028, s * 0.06, -0.24, 0.24, r.head, { metal: 0.1, rough: 0.6 }); tusk.rotation.set(Math.PI - 0.12, 0, -s * 0.06);
        for (let k = 0; k < 18; k++) { const hr = part(L.GEO.cyl, '#e8d8b0', 0.004, 0.08, 0.004, s * (0.03 + (k % 6) * 0.017), -0.02 + Math.floor(k / 6) * 0.03, 0.3, r.head); hr.rotation.set(1.3 + Math.floor(k / 6) * 0.15, 0, s * (0.2 + (k % 6) * 0.08)); }
        for (let k = 0; k < 4; k++) { const hr = part(L.GEO.cyl, '#c8b890', 0.004, 0.07, 0.004, s * (0.08 + k * 0.03), 0.3, 0.06 - k * 0.04, r.head); hr.rotation.z = -s * 0.4; }
      }
      for (const a of r.arms) { part(L.GEO.sph, dk, 0.1, 0.05, 0.22, 0, -0.32, 0.08, a.elbow); }
    }
    r.app = Object.assign({}, r.app, { special: 'h_' + id, hk: app.hk, name: app.name });
    r.heroId = id;
    return r;
  }
  const obh = L.buildHuman;
  L.buildHuman = function (app, force) {
    const id = app && keyOf(app.special);
    if (id && HK[id]) {
      if (!force && !heroOk(app, id)) return obh(Object.assign({}, app, { special: '' }), force);
      return build(app, id);
    }
    return obh(app, force);
  };
})();

'use strict';
// Code-Skin „🩼 Marlon“: groß, moderner Mullet (braun), Baggy-Old-Money-Look, Knieorthese aus Vibranium & Adamantium (rechtes Knie),
// zwei Unterarmkrücken mit je drei Unendlichkeits-Steinen. Eigene Humpel-Animation (Kreuzband + Meniskus).
// Waffe „Stein-Krücken“: Strahl aus den Steinen – schadet auch dem Infinity-Omnitron voll.
(function () {
  const L = window.L, T = THREE, P = L.player;
  const ID = 'marlon', PK = '1emktb9fuah';
  const ok = (app) => !!(app && typeof app.hk === 'string' && L.keq(L.hash53(app.hk), PK));
  const oTok = L.heroToken, oChk = L.heroCheck;
  L.heroToken = (id) => { if (id !== ID) return oTok ? oTok(id) : null; const k = L.save && L.save.heroKeys && L.save.heroKeys[ID]; return k && L.keq(L.hash53(L.hash53(k)), PK) ? L.hash53(k) : null; };
  L.heroCheck = (code) => (L.keq(L.hash53(L.hash53(code)), PK) ? ID : oChk ? oChk(code) : null);
  L.SKINS.push(['h_' + ID, '🩼 Krücken-Kämpfer aus Sina Sina']);
  const STONES = [0xff2a2a, 0xffd020, 0x2a7aff, 0x30e070, 0xa040ff, 0xff8a20];
  const LOOK = { name: 'Krücken-Kämpfer', koerper: 'mann', skin: '#e3b48f', hair: 'mullet', hairColor: '#5a3a22', eyes: '#4a2f1c', brows: 'normal', mouth: 'laecheln', nose: 'normal', beard: 'kein',
    top: 'hoodie', topColor: '#c3c4c8', pants: 'jogging', pantsColor: '#3b3c41', shoeType: 'sandale', shoes: '#111111', build: 'muskuloes', height: 'sehr_gross', schmuck: 'kein' };
  // Texturen: Vibranium (dunkles Sechseck-Gitter, lila Adern) und Adamantium (gebürsteter Stahl)
  let vibT = null, adaT = null;
  function vibTex() { if (vibT) return vibT; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#17131f'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#7a4ad0'; g.lineWidth = 2; const r = 10; for (let y = 0; y < 150; y += r * 1.5) for (let x = 0; x < 150; x += r * 1.732) { const ox = x + ((y / (r * 1.5)) % 2 ? r * 0.866 : 0); g.beginPath(); for (let k = 0; k < 7; k++) { const an = Math.PI / 3 * k + Math.PI / 6; g.lineTo(ox + Math.cos(an) * r, y + Math.sin(an) * r); } g.stroke(); } vibT = new T.CanvasTexture(c); vibT.wrapS = vibT.wrapT = T.RepeatWrapping; vibT.repeat.set(2, 2); return vibT; }
  function adaTex() { if (adaT) return adaT; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let y = 0; y < 128; y++) { const v = 170 + Math.floor(Math.random() * 60); g.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 10) + ')'; g.fillRect(0, y, 128, 1); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(Math.random() * 128, Math.random() * 128, 20 + Math.random() * 60, 1); } adaT = new T.CanvasTexture(c); adaT.wrapS = adaT.wrapT = T.RepeatWrapping; return adaT; }
  let sdT = null, sgT = null;
  function sidePaint(g, glow) {
    g.clearRect(0, 0, 128, 150); g.fillStyle = glow ? '#000' : '#8a9098'; g.fillRect(0, 0, 128, 150);
    if (!glow) { const gr = g.createLinearGradient(0, 0, 128, 150); gr.addColorStop(0, '#b8bec6'); gr.addColorStop(0.5, '#7a8088'); gr.addColorStop(1, '#a4aab2'); g.fillStyle = gr; g.beginPath(); g.moveTo(64, 6); g.lineTo(122, 40); g.lineTo(122, 110); g.lineTo(64, 144); g.lineTo(6, 110); g.lineTo(6, 40); g.closePath(); g.fill(); g.strokeStyle = '#4a4e56'; g.lineWidth = 4; g.stroke(); }
    g.strokeStyle = glow ? '#b080ff' : '#3e4249'; g.lineWidth = glow ? 3 : 5; g.beginPath(); g.moveTo(64, 20); g.lineTo(96, 58); g.lineTo(74, 75); g.lineTo(100, 128); g.moveTo(64, 20); g.lineTo(32, 58); g.lineTo(54, 75); g.lineTo(28, 128); g.stroke();
    g.beginPath(); g.ellipse(52, 75, 12, 8, 0, 0, 6.3); g.ellipse(76, 75, 12, 8, 0, 0, 6.3); g.stroke();
  }
  function sideTex() { if (sdT) return sdT; const c = document.createElement('canvas'); c.width = 128; c.height = 150; sidePaint(c.getContext('2d'), false); sdT = new T.CanvasTexture(c); return sdT; }
  function sideGlow() { if (sgT) return sgT; const c = document.createElement('canvas'); c.width = 128; c.height = 150; sidePaint(c.getContext('2d'), true); sgT = new T.CanvasTexture(c); return sgT; }
  const obh = L.buildHuman;
  L.buildHuman = function (app, force) {
    if (!app || app.special !== 'h_' + ID) return obh(app, force);
    if (!force && !ok(app)) return obh(Object.assign({}, app, { special: '' }), force);
    const r = obh(Object.assign({}, app, LOOK, { special: '' }), force);
    r.app = Object.assign({}, r.app, app); r.marlon = true;
    const SM = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o || {}));
    const vib = SM(0x2a2238, { map: vibTex(), emissive: 0x3a1870, emissiveMap: vibTex(), emissiveIntensity: 0.7, metalness: 0.75, roughness: 0.3 });
    const ada = SM(0xe0e4ea, { map: adaTex(), metalness: 1, roughness: 0.22 });
    const hood = SM(0xb6b7bc, { roughness: 0.95 }), hoodD = SM(0x9c9da2, { roughness: 0.95 }), tee = SM(0xf4f4f2), pant = SM(0x3b3c41, { roughness: 0.95 }), pantD = SM(0x2c2d31, { roughness: 0.95 });
    const blk = SM(0x111111, { roughness: 0.6 }), sock = SM(0xf2f2f2, { roughness: 1 }), grey = SM(0x9a9ca2, { metalness: 0.6, roughness: 0.35 }), zip = SM(0xcfd2d8, { metalness: 0.9, roughness: 0.3 });
    const G = L.GEO;
    const P3 = (geo, m, sx, sy, sz, x, y, z, par) => { const o = new T.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
    const fz = 0.18;
    // --- Athletischer Sleeper-Build: breite Schultern, Rücken, Schlüsselbeine (unter dem Hoodie) ---
    P3(G.box, hood, 0.68, 0.2, 0.3, 0, 0.5, 0, r.torso);
    P3(G.box, hood, 0.62, 0.14, 0.3, 0, 0.36, 0, r.torso);
    P3(G.box, hood, 0.42, 0.24, 0.3, 0, 0.18, 0, r.torso);
    for (const sd of [-1, 1]) { const cl = P3(G.box, hoodD, 0.16, 0.012, 0.012, sd * 0.1, 0.6, fz + 0.005, r.torso); cl.rotation.z = sd * -0.18; }
    // Reißverschluss weit offen: echtes V (oben breit, unten spitz) bis fast zum Bauch – weißes T-Shirt gut sichtbar
    {
      const TOPY = 0.66, BOT = 0.27, HW = 0.115, ang = Math.atan2(HW, TOPY - BOT), len = Math.hypot(HW, TOPY - BOT);
      const sh = new T.Shape(); sh.moveTo(-HW, TOPY); sh.lineTo(HW, TOPY); sh.lineTo(0, BOT); sh.lineTo(-HW, TOPY);
      const teeV = new T.Mesh(new T.ShapeGeometry(sh), tee); teeV.position.z = fz + 0.004; r.torso.add(teeV);
      // T-Shirt-Kragen (Rundhals) oben im V
      P3(new T.TorusGeometry(0.06, 0.008, 6, 16, Math.PI), tee, 1, 0.8, 1, 0, TOPY - 0.005, fz + 0.006, r.torso).rotation.z = Math.PI;
      for (const sd of [-1, 1]) {
        const mx = sd * HW / 2, my = (TOPY + BOT) / 2;
        // offene Hoodie-Ränder entlang des V (umgeschlagen) + Reißverschluss-Zähne
        const lap = P3(G.box, hood, 0.05, len + 0.02, 0.016, mx + sd * 0.022, my, fz + 0.009, r.torso); lap.rotation.z = -sd * ang;
        const teeth = P3(G.box, zip, 0.008, len, 0.008, mx + sd * 0.004, my, fz + 0.017, r.torso); teeth.rotation.z = -sd * ang;
        // Stehkragen links/rechts, nach außen geklappt
        const col = P3(G.box, hood, 0.085, 0.085, 0.035, sd * (HW + 0.03), TOPY + 0.01, 0.1, r.torso); col.rotation.z = sd * 0.55;
      }
      // unten geschlossener Reißverschluss bis zum Bund + Zipper an der Spitze des V
      P3(G.box, zip, 0.008, BOT - 0.06, 0.008, 0, (BOT + 0.06) / 2, fz + 0.007, r.torso);
      P3(G.box, zip, 0.026, 0.04, 0.009, 0, BOT - 0.01, fz + 0.015, r.torso); P3(G.box, SM(0x222222), 0.013, 0.036, 0.006, 0, BOT - 0.045, fz + 0.017, r.torso);
    }
    // Kapuze: fällt sauber nach hinten bis zu den Schultern
    { const hb = P3(G.box, hood, 0.4, 0.26, 0.07, 0, 0.5, -0.2, r.torso); hb.rotation.x = -0.18; const rl = P3(G.cyl, hood, 0.075, 0.42, 0.06, 0, 0.64, -0.17, r.torso); rl.rotation.z = Math.PI / 2; P3(G.box, hoodD, 0.3, 0.16, 0.012, 0, 0.53, -0.162, r.torso).rotation.x = -0.18; P3(G.sph, hoodD, 0.2, 0.08, 0.05, 0, 0.38, -0.21, r.torso);
      for (const sd of [-1, 1]) { const dr = P3(G.box, hood, 0.08, 0.05, 0.22, sd * 0.19, 0.65, -0.06, r.torso); dr.rotation.set(0, sd * -0.25, sd * -0.35); } }
    // Kängurutasche verdecken, zwei normale Seitentaschen
    P3(G.box, hood, 0.4, 0.24, 0.012, 0, 0.18, fz + 0.002, r.torso); P3(G.box, hood, 0.5, 0.36, 0.01, 0, 0.4, fz - 0.004, r.torso);
    for (const sd of [-1, 1]) { const p = P3(G.box, hoodD, 0.012, 0.13, 0.01, sd * 0.2, 0.2, fz + 0.016, r.torso); p.rotation.z = sd * 0.35; }
    P3(G.box, hoodD, 0.42, 0.05, 0.27, 0, 0.06, 0, r.torso);
    // Ärmel: oversized, Bündchen fallen über die Hände
    (r.arms || []).forEach((a2) => {
      P3(G.sph, hood, 0.105, 0.095, 0.11, 0, -0.03, 0, a2.arm);
      P3(G.box, hood, 0.145, 0.32, 0.155, 0, -0.16, 0, a2.arm);
      P3(G.box, hood, 0.14, 0.3, 0.15, 0, -0.15, 0, a2.elbow);
      P3(G.box, hoodD, 0.135, 0.09, 0.145, 0, -0.33, 0, a2.elbow);
    });
    // Lockere dunkelgraue Jogginghose, weiße Socken, schwarze Slides
    (r.legs || []).forEach((lg) => {
      P3(G.box, pant, 0.17, 0.44, 0.18, 0, -0.22, 0, lg.leg);
      P3(G.box, pant, 0.165, 0.34, 0.175, 0, -0.18, 0, lg.knee);
      P3(G.box, pantD, 0.16, 0.06, 0.17, 0, -0.37, 0, lg.knee);
      P3(G.box, sock, 0.13, 0.08, 0.125, 0, -0.42, 0, lg.knee);
      P3(G.box, sock, 0.135, 0.06, 0.24, 0, -0.465, 0.05, lg.knee);
      P3(G.box, blk, 0.16, 0.05, 0.29, 0, -0.505, 0.05, lg.knee);
      P3(G.box, blk, 0.155, 0.055, 0.12, 0, -0.455, 0.11, lg.knee);
      for (let k = 0; k < 3; k++) P3(G.box, SM(0x2a2a2a), 0.157, 0.006, 0.02, 0, -0.44 - k * 0.015, 0.11, lg.knee);
    });
    // Knieorthese rechts – doppelt so groß, über der Hose, mittig am Knie, Grautöne + Seiten-Design
    const lg = r.legs && r.legs[0];
    if (lg) {
      const g1 = SM(0x6a6e76, { map: vibTex(), metalness: 0.8, roughness: 0.32, emissive: 0x2a1a48, emissiveMap: vibTex(), emissiveIntensity: 0.35 });
      const g2 = SM(0x8e939c, { map: adaTex(), metalness: 1, roughness: 0.25 }), g3 = SM(0x44474e, { metalness: 0.7, roughness: 0.4 }), g4 = SM(0xb8bcc4, { map: adaTex(), metalness: 1, roughness: 0.18 });
      const side = SM(0x9aa0a8, { map: sideTex(), metalness: 0.85, roughness: 0.3, emissive: 0x6040c0, emissiveMap: sideGlow(), emissiveIntensity: 0.9, transparent: true });
      const cuff = (par, y, h) => { const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 22, 1, true), g1); m.scale.set(0.118, h, 0.118); m.position.set(0, y, 0); m.material.side = T.DoubleSide; m.castShadow = true; par.add(m); P3(G.box, g3, 0.245, 0.03, 0.245, 0, y + h / 2 - 0.015, 0, par); P3(G.box, g3, 0.245, 0.03, 0.245, 0, y - h / 2 + 0.015, 0, par); return m; };
      cuff(lg.leg, -0.3, 0.22); cuff(lg.knee, -0.17, 0.22);
      for (const sd of [-1, 1]) {
        P3(G.box, g2, 0.03, 0.4, 0.06, sd * 0.125, -0.27, 0, lg.leg);
        P3(G.box, g2, 0.03, 0.36, 0.06, sd * 0.125, -0.14, 0, lg.knee);
        P3(G.box, g4, 0.012, 0.36, 0.02, sd * 0.142, -0.27, 0.02, lg.leg);
        const h = P3(G.cyl, g4, 0.09, 0.04, 0.09, sd * 0.13, 0.0, 0, lg.knee); h.rotation.z = Math.PI / 2;
        const h2 = P3(G.cyl, g3, 0.055, 0.046, 0.055, sd * 0.135, 0.0, 0, lg.knee); h2.rotation.z = Math.PI / 2;
        const h3 = P3(G.cyl, g1, 0.03, 0.05, 0.03, sd * 0.14, 0.0, 0, lg.knee); h3.rotation.z = Math.PI / 2;
        // cooles Seiten-Design: Platten mit eingeprägtem Muster und leuchtender Linie
        for (const [par, y] of [[lg.leg, -0.3], [lg.knee, -0.17]]) { const pl = new T.Mesh(new T.PlaneGeometry(0.17, 0.2), side); pl.position.set(sd * 0.158, y, 0); pl.rotation.y = sd * Math.PI / 2; par.add(pl); }
      }
      P3(G.sph, g4, 0.13, 0.14, 0.06, 0, 0.0, 0.11, lg.knee);
      P3(new T.TorusGeometry(0.13, 0.016, 6, 24), g3, 1, 1.08, 1, 0, 0, 0.115, lg.knee);
      for (let k = 0; k < 3; k++) P3(G.box, g3, 0.2 - k * 0.04, 0.012, 0.01, 0, 0.06 - k * 0.06, 0.17, lg.knee);
    }
    // Krücken: grau, schwarze Griffe und Stopper, Steine kreisen um den Griff
    r.crutches = (r.arms || []).map((a2, i) => {
      const c = new T.Group(); c.position.set(i ? 0.05 : -0.05, -0.35, 0.02); a2.elbow.add(c);
      const tor = P3(new T.TorusGeometry(0.098, 0.016, 8, 18, Math.PI * 1.35), grey, 1, 1, 1, i ? -0.05 : 0.05, 0.34, -0.01, c); tor.rotation.set(Math.PI / 2, 0, Math.PI * 0.85);
      P3(G.cyl, grey, 0.022, 0.36, 0.022, 0, 0.16, -0.035, c);
      P3(G.cyl, grey, 0.024, 1.04, 0.024, 0, -0.52, -0.035, c);
      const gp = P3(G.cyl, blk, 0.03, 0.2, 0.03, 0, 0, 0.06, c); gp.rotation.x = Math.PI / 2;
      P3(G.cyl, blk, 0.045, 0.09, 0.045, 0, -1.08, -0.035, c);
      const orb = new T.Group(); orb.position.set(0, 0, 0.19); c.add(orb); c.userData.orb = orb;
      for (let k = 0; k < 6; k++) { const an = k / 6 * 6.283, st = new T.Mesh(new T.OctahedronGeometry(0.022), new T.MeshBasicMaterial({ color: STONES[(k + i * 3) % 6] })); st.scale.y = 1.4; st.position.set(Math.cos(an) * 0.075, Math.sin(an) * 0.075, 0); orb.add(st); }
      return c;
    });
    return r;
  };
})();

'use strict';
// Code-Skin „🔮 Der Mystiker“: eigener Zauberer (eigener Entwurf) – violetter Schwebe-Umhang, Amulett, orange Runenkreise.
// 1 Runen-Schild · 2 Feuerpeitsche · 3 Portal · 4 Bann-Kreis · 5 Astral-Stoß · V = schweben (Umhang).
(function () {
  const L = window.L, T = THREE, P = L.player;
  const ID = 'mystiker', PK = '25jot3jw39e';
  const ok = (app) => !!(app && typeof app.hk === 'string' && L.keq(L.hash53(app.hk), PK));
  const oTok = L.heroToken, oChk = L.heroCheck;
  L.heroToken = (id) => { if (id !== ID) return oTok ? oTok(id) : null; const k = L.save && L.save.heroKeys && L.save.heroKeys[ID]; return k && L.keq(L.hash53(L.hash53(k)), PK) ? L.hash53(k) : null; };
  L.heroCheck = (code) => (L.keq(L.hash53(L.hash53(code)), PK) ? ID : oChk ? oChk(code) : null);
  L.SKINS.push(['h_' + ID, '🔮 Der Mystiker']);
  const isMy = () => !!(P.rig && P.rig.mystiker);
  const LOOK = { name: 'Mystiker', koerper: 'mann', skin: '#e3b48f', hair: 'zurueck', hairColor: '#2a2420', eyes: '#3a6a8a', brows: 'normal', mouth: 'ernst', nose: 'normal', beard: 'kinnbart',
    top: 'mantel', topColor: '#1d3550', pants: 'anzughose', pantsColor: '#1a1c24', shoeType: 'stiefel', shoes: '#2a1c14', build: 'normal', height: 'gross', schmuck: 'kein' };

  // ---------- Runen-Textur (selbst gezeichnet) ----------
  let runeT = null;
  function runeTex() {
    if (runeT) return runeT;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128);
    g.strokeStyle = '#ffb040'; g.shadowColor = '#ff7a10'; g.shadowBlur = 10; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 118, 0, 6.283); g.stroke();
    g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 100, 0, 6.283); g.stroke(); g.beginPath(); g.arc(0, 0, 56, 0, 6.283); g.stroke(); g.beginPath(); g.arc(0, 0, 20, 0, 6.283); g.stroke();
    for (let k = 0; k < 2; k++) { g.save(); g.rotate(k * Math.PI / 4); g.strokeRect(-70, -70, 140, 140); g.restore(); }
    g.beginPath(); for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 - Math.PI / 2; g.lineTo(Math.cos(a) * 56, Math.sin(a) * 56); } g.closePath(); g.stroke();
    g.beginPath(); for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283 + Math.PI / 2; g.lineTo(Math.cos(a) * 56, Math.sin(a) * 56); } g.closePath(); g.stroke();
    // kleine Zeichen im Ring
    g.lineWidth = 2; for (let k = 0; k < 28; k++) { g.save(); g.rotate(k / 28 * 6.283); g.beginPath(); const v = k % 4; g.moveTo(0, -103); g.lineTo(0, -115); if (v === 0) { g.moveTo(-4, -112); g.lineTo(4, -106); } if (v === 1) { g.moveTo(-4, -109); g.lineTo(4, -109); } if (v === 2) { g.moveTo(0, -110); g.lineTo(5, -114); } g.stroke(); g.restore(); }
    runeT = new T.CanvasTexture(c); return runeT;
  }
  const runeMat = (op) => new T.MeshBasicMaterial({ map: runeTex(), color: 0xff9a40, transparent: true, opacity: op == null ? 1 : op, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const glowMat = (c, op) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? 1 : op, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });

  // ---------- Modell ----------
  const obh = L.buildHuman;
  L.buildHuman = function (app, force) {
    if (!app || app.special !== 'h_' + ID) return obh(app, force);
    if (!force && !ok(app)) return obh(Object.assign({}, app, { special: '' }), force);
    const r = obh(Object.assign({}, app, LOOK, { special: '' }), force);
    r.app = Object.assign({}, r.app, app); r.mystiker = true;
    const SM = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o || {}));
    const box = (m, w, h, d, x, y, z, par) => { const o = new T.Mesh(L.GEO.box, m); o.scale.set(w, h, d); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
    const vio = SM(0x4a1a6a), vioD = SM(0x2e0e44), gold = SM(0xd8a838, { metalness: 0.8, roughness: 0.3, emissive: 0x3a2400, emissiveIntensity: 0.4 });
    // Schwebe-Umhang (violett, Goldrand, hoher Kragen)
    const cape = new T.Group(); cape.position.set(0, 0.62, -0.2); r.torso.add(cape);
    box(vio, 0.5, 0.6, 0.03, 0, -0.3, 0, cape); box(vioD, 0.48, 0.58, 0.01, 0, -0.3, 0.02, cape);
    const low = new T.Group(); low.position.y = -0.58; cape.add(low); low.rotation.x = 0.08;
    box(vio, 0.6, 0.5, 0.03, 0, -0.25, 0, low); box(vioD, 0.58, 0.48, 0.01, 0, -0.25, 0.02, low);
    for (let k = -2; k <= 2; k++) box(vioD, 0.03, 0.95, 0.035, k * 0.1, -0.05, -0.015, k ? low : low).position.y = -0.2;
    box(gold, 0.62, 0.035, 0.035, 0, -0.5, -0.01, low); for (const s of [-1, 1]) { box(gold, 0.03, 0.6, 0.035, s * 0.25, -0.3, -0.01, cape); box(gold, 0.03, 0.5, 0.035, s * 0.3, -0.25, -0.01, low); }
    for (const s of [-1, 1]) { const col = box(vio, 0.2, 0.3, 0.03, s * 0.22, 0.12, 0.06, cape); col.rotation.set(-0.2, s * 0.5, s * 0.25); }
    r.cape = cape;
    // Amulett (Gold, violetter Stein) + Gürtel mit Runen
    const am = new T.Group(); am.position.set(0, 0.43, 0.16); r.torso.add(am);
    const disc = new T.Mesh(new T.CylinderGeometry(0.075, 0.075, 0.02, 20), gold); disc.rotation.x = Math.PI / 2; am.add(disc);
    const gem = new T.Mesh(new T.OctahedronGeometry(0.035), glowMat(0xb050ff)); gem.position.z = 0.02; am.add(gem);
    const ring = new T.Mesh(new T.TorusGeometry(0.075, 0.01, 6, 20), gold); am.add(ring);
    box(SM(0x6a3a1a), 0.44, 0.06, 0.32, 0, 0.0, 0, r.torso);
    r.mystGem = gem;
    // Runen an den Händen (nur beim Zaubern sichtbar)
    r.mystRunes = (r.arms || []).map((a) => { const m = new T.Mesh(new T.PlaneGeometry(0.42, 0.42), runeMat(0.95)); m.position.set(0, -0.62, 0.12); m.visible = false; a.elbow.add(m); return m; });
    return r;
  };
})();

'use strict';
// Adventskalender für Viktors Apokalypse: am Anfang Münzen, danach exklusive Weihnachts-Skins und Code-Skins.
(function () {
  const L = window.L, T = THREE, P = L.player;
  
  const G = () => L.GEO;

  // ---------- Code-Skins (zweiter, nur über den Kalender vergebener Code) ----------
  const ADV_CODE = { titan: 'XMAS-7HNT-Y4DWR', baer: 'XMAS-THQQ-G6Q8D', koloss: 'XMAS-26FE-DFN5Z', netz: 'XMAS-GGJ3-KMS8B', thor: 'XMAS-A5DN-9JYA8', loki: 'XMAS-H22N-7JSVL', walross: 'XMAS-33QB-VNYHW', marlon: 'XMAS-YDDQ-FMAX9', mystiker: 'XMAS-2PKC-ZN46B' };

  // ---------- Exklusive Weihnachts-Skins ----------
  const M = (c, o) => L.mat(c, o);
  function add(geo, col, sx, sy, sz, x, y, z, par, o) { const m = new T.Mesh(geo, M(col, o)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; }
  const BASE = { brows: 'normal', nose: 'normal', glasses: 'keine', scar: 'keine', height: 'mittel', build: 'normal', beard: 'kein', hat: 'keine' };
  const XS = {
    schneemann: { name: '☃️ Schneemann Frosti', look: { skin: '#f2f5fa', hair: 'buzz', hairColor: '#f2f5fa', eyes: '#111111', mouth: 'laecheln', hat: 'zylinder', hatColor: '#151515', top: 'puffer', topColor: '#f4f6fb', pants: 'jogging', pantsColor: '#eef1f6', shoeType: 'stiefel', shoes: '#2a2a2a', build: 'kraeftig' },
      deco(r) { const h = r.head, t = r.torso, g = G();
        const nose = add(g.cone, '#ff7a1a', 0.03, 0.14, 0.03, 0, 0.14, 0.2, h); nose.rotation.x = Math.PI / 2;
        for (let i = 0; i < 3; i++) add(g.sph, '#111111', 0.035, 0.035, 0.02, 0, 0.42 - i * 0.14, 0.17, t);
        add(g.box, '#c41a1a', 0.46, 0.08, 0.34, 0, 0.6, 0, t); const end = add(g.box, '#c41a1a', 0.09, 0.28, 0.04, 0.12, 0.45, 0.18, t); end.rotation.z = 0.15;
        add(g.box, '#2a8a3a', 0.2, 0.03, 0.2, 0, 0.33, 0, h);
        r.advOrb = []; for (let i = 0; i < 3; i++) r.advOrb.push(add(g.sph, '#ffffff', 0.03, 0.03, 0.03, 0, 0.5, 0, h, { emissive: 0xffffff, ei: 0.8 })); },
      fx(r, t) { if (r.advOrb) r.advOrb.forEach((o, i) => { const a = t * 1.8 + i * 2.1; o.position.set(Math.cos(a) * 0.28, 0.48 + Math.sin(t * 3 + i) * 0.05, Math.sin(a) * 0.28); }); } },
    elf: { name: '🧝 Weihnachtself Flinki', look: { skin: '#f1d2b6', hair: 'pony', hairColor: '#c0702a', eyes: '#2a8a4a', mouth: 'grinsen', hat: 'muetze', hatColor: '#1f8a3a', top: 'pullover', topColor: '#1f8a3a', pants: 'skinny', pantsColor: '#c01a1a', shoeType: 'stiefel', shoes: '#1f8a3a', height: 'klein', build: 'schmal' },
      deco(r) { const h = r.head, t = r.torso, g = G();
        for (const s of [-1, 1]) { const e = add(g.cone, '#f1d2b6', 0.035, 0.14, 0.03, s * 0.17, 0.2, 0, h); e.rotation.z = -s * 1.15; }
        const tip = add(g.cone, '#1f8a3a', 0.12, 0.32, 0.12, 0, 0.55, -0.04, h); tip.rotation.x = -0.35;
        r.advBell = add(g.sph, '#ffd23a', 0.045, 0.045, 0.045, 0, 0.7, -0.12, h, { metal: 0.9, rough: 0.2, emissive: 0x553300 });
        add(g.box, '#111111', 0.4, 0.06, 0.32, 0, 0.08, 0, t); add(g.box, '#ffd23a', 0.08, 0.07, 0.02, 0, 0.08, 0.165, t, { metal: 0.9, rough: 0.2 });
        for (let i = 0; i < 4; i++) add(g.box, i % 2 ? '#c01a1a' : '#ffffff', 0.42, 0.035, 0.33, 0, 0.5 - i * 0.04, 0, t); },
      fx(r, t) { if (r.advBell) r.advBell.position.x = Math.sin(t * 6) * 0.03; } },
    lebkuchen: { name: '🍪 Lebkuchen-Lukas', look: { skin: '#a8652e', hair: 'buzz', hairColor: '#8a4f22', eyes: '#ffffff', mouth: 'grinsen', top: 'tshirt', topColor: '#a8652e', pants: 'jogging', pantsColor: '#a8652e', shoeType: 'barfuss', shoes: '#a8652e', build: 'kraeftig' },
      deco(r) { const h = r.head, t = r.torso, g = G();
        for (let i = 0; i < 7; i++) { const z = add(g.box, '#ffffff', 0.08, 0.02, 0.02, -0.18 + i * 0.06, 0.55 + (i % 2) * 0.03, 0.165, t); z.rotation.z = i % 2 ? 0.5 : -0.5; }
        ['#e01a2a', '#2ab04a', '#ffffff'].forEach((c, i) => add(g.sph, c, 0.04, 0.04, 0.025, 0, 0.4 - i * 0.12, 0.17, t, { emissive: c === '#ffffff' ? 0x333333 : 0x220000 }));
        for (let i = 0; i < 5; i++) { const z = add(g.box, '#ffffff', 0.06, 0.015, 0.015, -0.12 + i * 0.06, 0.06 + (i % 2) * 0.02, 0.135, h); z.rotation.z = i % 2 ? 0.5 : -0.5; }
        add(g.sph, '#ff9ab0', 0.03, 0.02, 0.01, -0.09, 0.11, 0.135, h); add(g.sph, '#ff9ab0', 0.03, 0.02, 0.01, 0.09, 0.11, 0.135, h); } },
    rentier: { name: '🦌 Rentier Blitzer', look: { skin: '#8a5a3a', hair: 'buzz', hairColor: '#6a4028', eyes: '#1a0a05', mouth: 'laecheln', top: 'puffer', topColor: '#7a4a2a', pants: 'cargo', pantsColor: '#5a3820', shoeType: 'stiefel', shoes: '#2a1a10' },
      deco(r) { const h = r.head, g = G(), an = '#d8c08a';
        for (const s of [-1, 1]) { const a = add(g.box, an, 0.03, 0.26, 0.03, s * 0.12, 0.44, 0, h); a.rotation.z = -s * 0.35;
          for (let k = 0; k < 3; k++) { const b = add(g.box, an, 0.025, 0.1, 0.025, s * (0.15 + k * 0.03), 0.42 + k * 0.07, 0.03, h); b.rotation.z = -s * 1.1; } }
        for (const s of [-1, 1]) { const e = add(g.sph, '#7a4a2a', 0.05, 0.03, 0.02, s * 0.17, 0.24, 0, h); e.rotation.z = s * 0.6; }
        r.advNose = add(g.sph, '#ff1a1a', 0.045, 0.045, 0.045, 0, 0.13, 0.16, h, { emissive: 0xff0000, ei: 1 });
        add(g.box, '#c01a1a', 0.44, 0.06, 0.34, 0, 0.6, 0, r.torso); add(g.sph, '#ffd23a', 0.04, 0.04, 0.04, 0, 0.52, 0.18, r.torso, { metal: 0.9, rough: 0.2 }); },
      fx(r, t) { if (r.advNose) { const k = 0.85 + Math.sin(t * 5) * 0.25; r.advNose.scale.setScalar(0.045 * k); } } },
    zombiesanta: { name: '🎅 Zombie-Weihnachtsmann', look: { skin: '#8fa27a', hair: 'lang', hairColor: '#e8e8e8', eyes: '#ff2020', mouth: 'zaehne', beard: 'langbart', hat: 'muetze', hatColor: '#b01010', top: 'mantel', topColor: '#b01010', pants: 'jogging', pantsColor: '#b01010', shoeType: 'stiefel', shoes: '#111111', scar: 'kreuz', build: 'kraeftig', brows: 'boese' },
      deco(r) { const h = r.head, t = r.torso, g = G();
        add(g.box, '#ffffff', 0.3, 0.06, 0.31, 0, 0.29, 0, h); const tip = add(g.cone, '#b01010', 0.11, 0.25, 0.11, 0.05, 0.5, -0.06, h); tip.rotation.z = -0.5;
        add(g.sph, '#ffffff', 0.05, 0.05, 0.05, 0.16, 0.58, -0.08, h);
        add(g.box, '#111111', 0.44, 0.07, 0.34, 0, 0.1, 0, t); add(g.box, '#ffd23a', 0.1, 0.08, 0.02, 0, 0.1, 0.175, t, { metal: 0.9, rough: 0.2 });
        add(g.box, '#ffffff', 0.07, 0.5, 0.02, 0, 0.36, 0.172, t);
        add(g.box, '#5a0000', 0.06, 0.12, 0.02, 0.1, 0.3, 0.175, t); add(g.box, '#5a0000', 0.03, 0.04, 0.01, -0.06, 0.06, 0.14, h); } },
    krampus: { name: '👹 Krampus', look: { skin: '#4a2a22', hair: 'wuschel', hairColor: '#1a1010', eyes: '#ff0000', mouth: 'zaehne', brows: 'boese', beard: 'ziegenbart', top: 'mantel', topColor: '#1a1210', pants: 'cargo', pantsColor: '#1a1210', shoeType: 'stiefel', shoes: '#000000', height: 'sehr_gross', build: 'muskuloes' },
      deco(r) { const h = r.head, t = r.torso, g = G();
        for (const s of [-1, 1]) { let x = s * 0.1, y = 0.36, rz = -s * 0.5; for (let k = 0; k < 5; k++) { const sc = 0.06 - k * 0.009; const c = add(g.cone, k === 4 ? '#c8b89a' : '#2a1a14', sc, 0.12, sc, x, y, -0.02 - k * 0.015, h); c.rotation.z = rz; x += Math.sin(-rz) * 0.09; y += Math.cos(rz) * 0.09; rz -= s * 0.32; } }
        r.advEyes = []; for (const s of [-1, 1]) r.advEyes.push(add(g.sph, '#ff2000', 0.022, 0.022, 0.012, s * 0.058, 0.18, 0.14, h, { emissive: 0xff2000, ei: 2 }));
        for (let i = 0; i < 6; i++) { const c = add(g.box, '#b8a060', 0.05, 0.03, 0.05, -0.2 + i * 0.08, 0.55 - i * 0.08, 0.17, t, { metal: 0.8, rough: 0.3 }); c.rotation.z = 0.8; }
        const tg = add(g.box, '#c0304a', 0.05, 0.16, 0.02, 0, 0.0, 0.15, h); tg.rotation.x = 0.3;
        r.advFur = []; for (let i = 0; i < 10; i++) r.advFur.push(add(g.box, '#120c0a', 0.05, 0.12, 0.05, Math.cos(i / 10 * 6.28) * 0.22, 0.62, Math.sin(i / 10 * 6.28) * 0.16, t)); },
      fx(r, t) { if (r.advEyes) r.advEyes.forEach(e => { e.material.emissiveIntensity = 1.5 + Math.sin(t * 7) * 1; }); } }
  };
  const XKEYS = Object.keys(XS);
  XKEYS.forEach(k => L.SKINS.push(['x_' + k, XS[k].name]));
  L.save.advSkins = L.save.advSkins || [];
  L.advOwns = (sp) => typeof sp === 'string' && sp.startsWith('x_') && L.save.advSkins.includes(sp.slice(2));
  const obh = L.buildHuman;
  L.buildHuman = function (app, force) {
    const sp = app && app.special;
    if (typeof sp !== 'string' || !sp.startsWith('x_') || !XS[sp.slice(2)]) return obh(app, force);
    const X = XS[sp.slice(2)];
    const r = obh(Object.assign({}, app, BASE, X.look, { special: '', name: app.name }), force);
    try { X.deco(r); } catch (e) { /* Deko optional */ }
    r.app = Object.assign({}, r.app, app); r.advX = X;
    return r;
  };
  let tt = 0; const oapa = L.afterPlayerAnim;
  L.afterPlayerAnim = function (r, dt) { if (oapa) oapa(r, dt); if (r && r.advX && r.advX.fx) { tt += dt || 0.016; r.advX.fx(r, tt); } };
})();

'use strict';
// Eigene Animation pro Skin in der Charakter-Vorschau (nicht für den eigenen Charakter und nicht für den Krücken-Skin).
(function () {
  const L = window.L;
  const cl = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => { v = cl(v); return v * v * (3 - 2 * v); };
  function base(r) {
    if (r.arms) r.arms.forEach((a, i) => { a.arm.rotation.set(0, 0, (i ? 1 : -1) * 0.08); a.elbow.rotation.set(0, 0, 0); });
    if (r.legs) r.legs.forEach((l) => { l.leg.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); });
    if (r.torso) r.torso.rotation.set(0, 0, 0); if (r.head) r.head.rotation.set(0, 0, 0); if (r.body) r.body.position.y = 0;
  }
  const A = {
    // grüner Koloss: Arme hoch, Sprung, SMASH in den Boden
    h_koloss(r, p, R, Lf, root) { const up = ease(p / 1.1), jump = p > 1.1 && p < 1.7 ? Math.sin((p - 1.1) / 0.6 * Math.PI) : 0, smash = p >= 1.6 && p < 2.6 ? 1 - ease((p - 2.2) / 0.4) : 0;
      const ra = smash ? -0.8 : -2.9 * up; R.arm.rotation.x = Lf.arm.rotation.x = ra; R.elbow.rotation.x = Lf.elbow.rotation.x = smash ? 0 : -0.4 * up; root.position.y = jump * 0.6; if (r.torso) r.torso.rotation.x = smash * 0.55; if (r.legs) r.legs.forEach((l) => { l.leg.rotation.x = -smash * 0.7; l.knee.rotation.x = smash * 1.1; }); root.position.y -= smash * 0.18; },
    // Netzläufer: Hocke, Netz schießen, kleine Sprünge
    h_netz(r, p, R, Lf, root) { const sh = Math.sin(p * 3.14) ; R.arm.rotation.set(-1.5, 0, -0.2); R.elbow.rotation.x = 0; Lf.arm.rotation.x = -0.6; if (r.legs) r.legs.forEach((l) => { l.leg.rotation.x = -0.6; l.knee.rotation.x = 1.0; }); root.position.y = -0.2 + Math.max(0, sh) * 0.25; if (r.torso) r.torso.rotation.x = 0.3; R.arm.rotation.z = -0.2 + Math.sin(p * 12) * 0.05; },
    // Thor: Hammer hochreißen, Blitz-Pose
    h_thor(r, p, R, Lf) { const up = ease(p / 0.8) * (1 - ease((p - 3) / 0.6)); R.arm.rotation.x = -3 * up; R.arm.rotation.z = -0.1; Lf.arm.rotation.z = 0.4 * up; if (r.head) r.head.rotation.x = -0.35 * up; R.elbow.rotation.x = -0.1; },
    // Loki: Verbeugung, dann Zauber-Geste
    h_loki(r, p, R, Lf) { const bow = p < 1.6 ? Math.sin(p / 1.6 * Math.PI) : 0, mag = p > 1.8 ? Math.sin((p - 1.8) * 4) : 0; if (r.torso) r.torso.rotation.x = bow * 0.6; R.arm.rotation.set(-0.6 * bow - 1.2 * (p > 1.8 ? 1 : 0), 0, -0.6 * bow); Lf.arm.rotation.set(-1.2 * (p > 1.8 ? 1 : 0), 0, 0.5 + mag * 0.2); R.elbow.rotation.x = -1.2 * bow; },
    // Walross: Bauch wackeln und klatschen
    h_walross(r, p, R, Lf, root) { const c = Math.sin(p * 9); R.arm.rotation.set(-1.2, 0, -0.5 + c * 0.35); Lf.arm.rotation.set(-1.2, 0, 0.5 - c * 0.35); root.position.y = Math.abs(Math.sin(p * 4.5)) * 0.08; if (r.torso) r.torso.rotation.z = Math.sin(p * 4.5) * 0.08; },
    // Wächter: Wache, dann Axt-Hieb von oben
    waechter(r, p, R, Lf) { const up = p < 1.5 ? ease((p - 0.5)) : 0, hit = p >= 1.5 && p < 2.4 ? 1 : 0; R.arm.rotation.x = hit ? -0.4 : -3 * up; if (r.torso) r.torso.rotation.x = hit * 0.35; Lf.arm.rotation.set(-0.8, 0, 0.3); R.elbow.rotation.x = -0.2; },
    // Titan-Rüstung: Repulsor-Schüsse abwechselnd, leichtes Schweben
    titan(r, p, R, Lf, root) { const a = Math.floor(p * 1.5) % 2; R.arm.rotation.x = a ? -1.55 : -0.3; Lf.arm.rotation.x = a ? -0.3 : -1.55; R.elbow.rotation.x = Lf.elbow.rotation.x = 0; root.position.y = 0.12 + Math.sin(p * 3) * 0.05; },
    // Viktor: unheimliches Zucken, Kopf schief, Krabbel-Haltung
    viktor(r, p, R, Lf, root) { const tw = Math.sin(p * 37) * (Math.sin(p * 2.3) > 0.6 ? 0.25 : 0.02); if (r.head) { r.head.rotation.z = 0.5 + tw; r.head.rotation.x = 0.2; } R.arm.rotation.x = -0.9 + tw; Lf.arm.rotation.x = -0.7 - tw; if (r.torso) r.torso.rotation.x = 0.4; if (r.legs) r.legs.forEach((l) => { l.leg.rotation.x = -0.5; l.knee.rotation.x = 0.9; }); root.position.y = -0.15; },
    // Daniel: schwerer Stampfer + Brust trommeln
    daniel(r, p, R, Lf, root) { const st = Math.sin(p * 3.14); if (r.legs) r.legs[p % 2 < 1 ? 0 : 1].leg.rotation.x = -Math.max(0, st) * 0.7; R.arm.rotation.set(-1.4, 0, 0.6 + Math.sin(p * 14) * 0.15); Lf.arm.rotation.set(-1.4, 0, -0.6 - Math.sin(p * 14 + 1) * 0.15); R.elbow.rotation.x = Lf.elbow.rotation.x = -1.3; root.position.y = -Math.max(0, -st) * 0.04; },
    // Richard: Bizeps zeigen
    richard(r, p, R, Lf) { const f = ease(p / 0.6) * (1 - ease((p - 3.2) / 0.5)); R.arm.rotation.set(0, 0, -1.5 * f); Lf.arm.rotation.set(0, 0, 1.5 * f); R.elbow.rotation.x = Lf.elbow.rotation.x = -1.9 * f + Math.sin(p * 8) * 0.05 * f; if (r.torso) r.torso.rotation.x = -0.1 * f; },
    // Pinker Bär: winken und tanzen
    baer(r, p, R, Lf, root) { R.arm.rotation.set(-2.6, 0, -0.3 + Math.sin(p * 8) * 0.4); R.elbow.rotation.x = -0.4; Lf.arm.rotation.z = 0.3 + Math.sin(p * 4) * 0.2; root.position.y = Math.abs(Math.sin(p * 4)) * 0.1; if (r.torso) r.torso.rotation.z = Math.sin(p * 4) * 0.12; }
  };
  L.menuAnim = function (r, sp, t) {
    if (!r || !r.root || !sp || sp === 'h_marlon') return false;
    const f = A[sp]; if (!f || !r.arms || r.arms.length < 2) return false;
    base(r); r.root.position.y = 0; r.root.rotation.y = Math.sin(t * 0.5) * 0.35;
    try { f(r, t % 4, r.arms[0], r.arms[1], r.root); } catch (e) { return false; }
    return true;
  };
})();

// ---------- CP: einfache Schnittstelle + Charakter-Menü ----------
(function () {
  const L = window.L, T = THREE;
  const CP = window.CP = {};
  const LABELS = {
    name: 'Name', skin: 'Hautfarbe', hair: 'Frisur', hairColor: 'Haarfarbe', eyes: 'Augenfarbe', brows: 'Augenbrauen', mouth: 'Mund', nose: 'Nase',
    beard: 'Bart', glasses: 'Brille', glassesColor: 'Farbe Brille', hat: 'Kopfbedeckung', hatColor: 'Farbe Kopfbedeckung',
    top: 'Oberteil', topColor: 'Farbe Oberteil', pants: 'Hose', pantsColor: 'Farbe Hose', shoeType: 'Schuhe', shoes: 'Farbe Schuhe', build: 'Statur', height: 'Größe', scar: 'Narbe'
  };
  const WORDS = { fade: 'Fade', mittelscheitel: 'Mittelscheitel', tolle: 'Tolle', zurueck: 'zurückgegelt', wuschel: 'wuschelig', kurzlocken: 'kurze Locken', wolfcut: 'Wolfcut', mullet: 'Vokuhila', emo: 'Emo-Pony', hoherzopf: 'hoher Zopf', flechtzopf: 'Flechtzopf', doppeldutt: 'zwei Dutts', manbun: 'Männerdutt', cornrows: 'Cornrows', twists: 'Twists',
    oversize: 'Oversize-Shirt', polo: 'Polo', flanell: 'Karohemd', trainingsjacke: 'Trainingsjacke', puffer: 'Daunenjacke', mantel: 'Mantel',
    baggy: 'Baggy', baggycargo: 'Baggy-Cargo', skinny: 'Skinny', cargoshorts: 'Cargo-Shorts', camo: 'Camo', karo: 'Karo', schlag: 'Schlaghose', latzhose: 'Latzhose', rock: 'Rock', chunky: 'Chunky Sneaker', skate: 'Skaterschuhe', kurz: 'kurz', seitenscheitel: 'Scheitel', pony: 'Pony', buzz: 'Buzzcut', stachel: 'Stacheln', undercut: 'Undercut', irokese: 'Irokese', locken: 'Locken', wellig: 'wellig', lang: 'lang', bob: 'Bob', zopf: 'Pferdeschwanz', zoepfe: 'Zöpfe', dutt: 'Dutt', dreads: 'Dreads', glatze: 'Glatze',
    normal: 'normal', duenn: 'dünn', dick: 'dick', buschig: 'buschig', boese: 'böse', hoch: 'hoch', traurig: 'traurig', gebogen: 'gebogen',
    laecheln: 'Lächeln', grinsen: 'Grinsen', zaehne: 'Zähne', ernst: 'ernst', schmollen: 'Schmollmund', schief: 'schief', offen: 'offen', ueberrascht: 'überrascht',
    klein: 'klein', gross: 'groß', spitz: 'spitz', breit: 'breit', stups: 'Stupsnase', knubbel: 'Knubbel',
    kein: 'kein', stoppel: 'Stoppeln', vollbart: 'Vollbart', langbart: 'langer Bart', schnurrbart: 'Schnurrbart', henkelbart: 'Henkelbart', kinnbart: 'Kinnbart', ziegenbart: 'Ziegenbart', koteletten: 'Koteletten', kinnstreifen: 'Kinnstreifen',
    keine: 'keine', brille: 'Brille', rund: 'rund', eckig: 'eckig', sonnenbrille: 'Sonnenbrille', skibrille: 'Skibrille', monokel: 'Monokel', augenklappe: 'Augenklappe',
    muetze: 'Mütze', beanie: 'Bommelmütze', cap: 'Cap', cap_rueck: 'Cap rückwärts', helm: 'Helm', stirnband: 'Stirnband', bandana: 'Bandana', cowboy: 'Cowboyhut', zylinder: 'Zylinder', sonnenhut: 'Sonnenhut', krone: 'Krone',
    tshirt: 'T-Shirt', tanktop: 'Tanktop', hemd: 'Hemd', pullover: 'Pullover', hoodie: 'Hoodie', jacke: 'Jacke', lederjacke: 'Lederjacke', regenjacke: 'Regenjacke', weste: 'Weste', anzug: 'Anzug', trikot: 'Trikot', kittel: 'Kittel',
    jeans: 'Jeans', jogging: 'Jogginghose', cargo: 'Cargohose', zerrissen: 'zerrissen', anzughose: 'Anzughose',
    sneaker: 'Sneaker', hightop: 'High-Tops', stiefel: 'Stiefel', sandale: 'Sandalen', lackschuh: 'Lackschuhe', barfuss: 'barfuß',
    schmal: 'schmal', kraeftig: 'kräftig', muskuloes: 'muskulös', sehr_klein: 'sehr klein', mittel: 'mittel', sehr_gross: 'sehr groß',
    wange: 'Wange', auge: 'Auge', stirn: 'Stirn', kinn: 'Kinn', kreuz: 'Kreuz' };
  // Alle Skins – auch die Code-Skins – sind hier frei. Prinzessin Beyza gibt es hier nicht.
  CP.SKINS = L.SKINS.filter(([k, n]) => !/beyza|princess|prinzessin/i.test(k + n));
  const skinOk = (k) => CP.SKINS.some((s) => s[0] === k);
  const emo = (n) => { const m = n.match(/^(\S+)\s+(.*)$/); return m ? [m[1], m[2]] : ['🙂', n]; };
  CP.load = function (key) {
    let a = null; try { a = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { a = null; }
    a = Object.assign({}, L.DEFAULT_CHAR, { name: 'Spieler' }, a || {});
    if (a.special && !skinOk(a.special)) a.special = '';
    return a;
  };
  CP.store = (key, app) => { try { localStorage.setItem(key, JSON.stringify(app)); } catch (e) { /* privat */ } };
  CP.build = function (app) {
    const a = Object.assign({}, L.DEFAULT_CHAR, app || {});
    if (a.special && !skinOk(a.special)) a.special = '';
    const r = L.buildHuman(a, true);
    r.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    return r;
  };
  CP.anim = (r, s) => { try { L.animHuman(r, s); } catch (e) { /* Spezialfigur */ } };
  CP.fx = (r, dt) => { if (L.afterPlayerAnim) try { L.afterPlayerAnim(r, dt); } catch (e) { /* egal */ } };
  CP.skinName = (app) => { const s = CP.SKINS.find((x) => x[0] === (app.special || '')); return s && s[0] ? s[1] : (app.name || 'Eigener Charakter'); };

  // ---------- Menü ----------
  const CSS = `
#cpOv{position:fixed;inset:0;z-index:200;display:flex;flex-direction:column;background:var(--cp-bg);color:#fff;font-family:var(--cp-font);user-select:none;-webkit-user-select:none}
#cpOv *{box-sizing:border-box}
#cpTop{display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--cp-bar)}
#cpTop h2{flex:1;margin:0;font-size:24px;letter-spacing:1px;font-family:var(--cp-head)}
.cpB{border:none;border-radius:var(--cp-r);padding:10px 16px;font:800 16px var(--cp-font);color:#fff;background:var(--cp-btn);cursor:pointer;box-shadow:0 4px 0 var(--cp-btnS);transition:transform .08s}
.cpB:active{transform:translateY(3px);box-shadow:0 1px 0 var(--cp-btnS)}
.cpB.go{background:var(--cp-acc);box-shadow:0 4px 0 var(--cp-accS)}
#cpMain{flex:1;display:flex;min-height:0}
#cpPrevW{position:relative;flex:0 0 42%;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--cp-prev)}
#cpPrev{width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#cpNm{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);padding:6px 16px;border-radius:999px;background:rgba(0,0,0,.55);font-weight:800;font-size:17px;white-space:nowrap}
#cpSide{flex:1;display:flex;flex-direction:column;min-width:0;background:var(--cp-panel)}
#cpTabs{display:flex;gap:8px;padding:10px 12px 0}
.cpT{flex:1;padding:11px 6px;border:none;border-radius:var(--cp-r) var(--cp-r) 0 0;font:800 16px var(--cp-font);color:#ddd;background:rgba(255,255,255,.07);cursor:pointer}
.cpT.on{background:var(--cp-acc);color:#fff}
#cpBody{flex:1;overflow-y:auto;padding:12px;border-top:3px solid var(--cp-acc)}
#cpGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px}
.cpS{position:relative;padding:12px 6px 10px;border:3px solid transparent;border-radius:var(--cp-r);background:rgba(255,255,255,.08);color:#fff;font:700 13px var(--cp-font);cursor:pointer;text-align:center;line-height:1.2}
.cpS b{display:block;font-size:34px;margin-bottom:6px}
.cpS.sel{border-color:var(--cp-acc);background:rgba(255,255,255,.16)}
.cpS i{position:absolute;top:5px;right:6px;font-style:normal;font-size:10px;padding:2px 5px;border-radius:6px;background:var(--cp-acc)}
.cpO{margin-bottom:12px}
.cpO label{display:block;font-weight:800;font-size:13px;margin-bottom:5px;color:rgba(255,255,255,.8)}
.cpC{display:flex;flex-wrap:wrap;gap:5px}
.cpC button{padding:6px 10px;border:2px solid transparent;border-radius:8px;background:rgba(255,255,255,.1);color:#fff;font:600 13px var(--cp-font);cursor:pointer}
.cpC button.sel{border-color:var(--cp-acc);background:rgba(255,255,255,.22)}
.cpC button.sw{width:28px;height:28px;padding:0;border-radius:50%;border:2px solid rgba(255,255,255,.25)}
.cpC button.sw.sel{border:3px solid #fff;box-shadow:0 0 0 2px var(--cp-acc)}
#cpOv input{width:100%;max-width:280px;padding:9px 12px;border-radius:8px;border:2px solid rgba(255,255,255,.2);background:rgba(0,0,0,.35);color:#fff;font:700 15px var(--cp-font)}
#cpHint{font-size:12px;color:rgba(255,255,255,.6);margin:0 0 10px}
@media (max-width:700px),(max-height:500px) and (orientation:landscape){
 #cpMain{flex-direction:column}#cpPrevW{flex:0 0 36%}
 @media (orientation:landscape){#cpMain{flex-direction:row}#cpPrevW{flex:0 0 36%}}
 #cpTop h2{font-size:18px}.cpB{padding:8px 11px;font-size:14px}#cpGrid{grid-template-columns:repeat(auto-fill,minmax(92px,1fr))}.cpS b{font-size:26px}
}`;
  const THEMES = {
    roblox: { '--cp-bg': '#1b1f2e', '--cp-bar': '#232a40', '--cp-panel': '#232a40', '--cp-prev': 'radial-gradient(circle at 50% 40%,#5ab0ff,#2a5aa8)', '--cp-acc': '#00b06f', '--cp-accS': '#007a4c', '--cp-btn': '#3a4466', '--cp-btnS': '#252c44', '--cp-r': '12px', '--cp-font': '"Segoe UI",system-ui,sans-serif', '--cp-head': '"Arial Black","Segoe UI",sans-serif' },
    horror: { '--cp-bg': '#0b0506', '--cp-bar': '#150709', '--cp-panel': '#120709', '--cp-prev': 'radial-gradient(circle at 50% 40%,#3a1216,#07030a)', '--cp-acc': '#c01a22', '--cp-accS': '#6a0a10', '--cp-btn': '#2a1418', '--cp-btnS': '#160a0c', '--cp-r': '8px', '--cp-font': 'system-ui,"Segoe UI",sans-serif', '--cp-head': 'Impact,"Arial Black",sans-serif' }
  };
  let prev = null, cur = null, ov = null, tab = 'skins', opts = null;
  CP.isOpen = () => !!ov;
  CP.open = function (o) {
    opts = o; cur = CP.load(o.key);
    if (!document.getElementById('cpCss')) { const st = document.createElement('style'); st.id = 'cpCss'; st.textContent = CSS; document.head.appendChild(st); }
    ov = document.createElement('div'); ov.id = 'cpOv';
    const th = THEMES[o.theme] || THEMES.roblox; for (const k in th) ov.style.setProperty(k, th[k]);
    ov.innerHTML = `<div id="cpTop"><h2>${o.title || '👕 Charakter & Skins'}</h2><button class="cpB" id="cpRnd">🎲 Zufall</button><button class="cpB go" id="cpOk">✔ Fertig</button></div>
      <div id="cpMain"><div id="cpPrevW"><canvas id="cpPrev"></canvas><div id="cpNm"></div></div>
      <div id="cpSide"><div id="cpTabs"><button class="cpT" data-t="skins">⭐ Skins</button><button class="cpT" data-t="look">🎨 Aussehen</button></div><div id="cpBody"></div></div></div>`;
    document.body.appendChild(ov);
    ov.querySelectorAll('.cpT').forEach((b) => { b.onclick = () => { tab = b.dataset.t; render(); }; });
    ov.querySelector('#cpRnd').onclick = () => { const n = cur.name; cur = Object.assign(L.randomAppearance(), { name: n, special: '' }); tab = 'look'; render(); rebuild(); };
    ov.querySelector('#cpOk').onclick = close;
    ov.addEventListener('keydown', (e) => e.stopPropagation());
    initPrev(); render(); rebuild();
  };
  function close() {
    CP.store(opts.key, cur);
    if (prev) { prev.on = false; if (prev.rig) prev.s.remove(prev.rig.root); prev.r.dispose(); prev = null; }
    ov.remove(); ov = null;
    if (opts.onClose) opts.onClose(Object.assign({}, cur));
  }
  function initPrev() {
    const cv = ov.querySelector('#cpPrev');
    const r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    const s = new T.Scene();
    const cam = new T.PerspectiveCamera(30, 1, 0.1, 50);
    s.add(new T.HemisphereLight(0xffffff, 0x50505a, 0.95));
    const dl = new T.DirectionalLight(0xffffff, 0.85); dl.position.set(2, 4, 3); s.add(dl);
    const rim = new T.DirectionalLight(opts.theme === 'horror' ? 0xff4040 : 0x9ad0ff, 0.5); rim.position.set(-3, 2, -3); s.add(rim);
    const floor = new T.Mesh(new T.CylinderGeometry(1.1, 1.2, 0.12, 40), new T.MeshLambertMaterial({ color: opts.theme === 'horror' ? '#2a1013' : '#e8eef8' })); floor.position.y = -0.06; s.add(floor);
    prev = { r, s, cam, rig: null, on: true, rot: 0.4, drag: null, t0: performance.now() };
    cv.addEventListener('pointerdown', (e) => { prev.drag = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { if (prev && prev.drag != null) { prev.rot += (e.clientX - prev.drag) * 0.012; prev.drag = e.clientX; } });
    cv.addEventListener('pointerup', () => { if (prev) prev.drag = null; });
    let last = performance.now();
    const loop = () => {
      if (!prev || !prev.on) return;
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
      const w = cv.clientWidth || 300, h = cv.clientHeight || 300;
      if (cv.width !== Math.floor(w * r.getPixelRatio()) || cv.height !== Math.floor(h * r.getPixelRatio())) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      if (prev.rig) {
        const t = (now - prev.t0) / 1000;
        if (prev.drag == null) prev.rot += dt * 0.35;
        prev.rig.root.rotation.y = prev.rot;
        CP.anim(prev.rig, { mode: 'walk', phase: t * 1.5, speed: 0.02 });
        let used = false; if (L.menuAnim) try { used = L.menuAnim(prev.rig, cur.special, t); } catch (e) { /* egal */ } if (used) prev.rig.root.rotation.y += prev.rot;
        CP.fx(prev.rig, dt);
      }
      r.render(s, cam);
      requestAnimationFrame(loop);
    };
    loop();
  }
  function rebuild() {
    if (!prev) return;
    if (prev.rig) prev.s.remove(prev.rig.root);
    prev.rig = CP.build(cur); prev.s.add(prev.rig.root);
    // Kamera an die Größe der Figur anpassen
    const b = new T.Box3().setFromObject(prev.rig.root), hgt = Math.max(1.2, b.max.y), wid = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    const d = Math.max(hgt, wid * 0.9) * 2.4 + 0.6;
    prev.cam.position.set(0, hgt * 0.62, d); prev.cam.lookAt(0, hgt * 0.47, 0);
    ov.querySelector('#cpNm').textContent = CP.skinName(cur);
  }
  function render() {
    ov.querySelectorAll('.cpT').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const body = ov.querySelector('#cpBody'); body.innerHTML = '';
    if (tab === 'skins') {
      body.innerHTML = '<p id="cpHint">Alle Skins sind frei – auch die Code-Skins. Tippe einen an.</p>';
      const g = document.createElement('div'); g.id = 'cpGrid';
      for (const [k, nm] of CP.SKINS) {
        const [e, n] = k ? emo(nm) : ['🙂', 'Eigener Charakter'];
        const b = document.createElement('button'); b.className = 'cpS' + ((cur.special || '') === k ? ' sel' : '');
        const tag = k.startsWith('x_') ? '<i>ADVENT</i>' : (k === 'titan' || k === 'baer' || k === 'waechter' || k.startsWith('h_')) ? '<i>CODE</i>' : '';
        b.innerHTML = `${tag}<b>${e}</b>${n}`;
        b.onclick = () => { cur.special = k; render(); rebuild(); };
        g.appendChild(b);
      }
      body.appendChild(g);
      return;
    }
    const nd = document.createElement('div'); nd.className = 'cpO'; nd.innerHTML = '<label>Name</label>';
    const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 18; inp.value = cur.name || '';
    inp.oninput = () => { cur.name = inp.value; if (prev) ov.querySelector('#cpNm').textContent = CP.skinName(cur); };
    nd.appendChild(inp); body.appendChild(nd);
    if (cur.special) { const p = document.createElement('p'); p.id = 'cpHint'; p.textContent = 'Du trägst gerade einen Skin. Wenn du hier etwas änderst, wird wieder dein eigener Charakter angezogen.'; body.appendChild(p); }
    for (const key in L.CHAR_OPTS) {
      if (L.charKeyOk && !L.charKeyOk(key, cur)) continue;
      const d = document.createElement('div'); d.className = 'cpO';
      d.innerHTML = `<label>${LABELS[key] || (L.CHAR_LABELS_X || {})[key] || key}</label>`;
      const ch = document.createElement('div'); ch.className = 'cpC';
      for (const v of L.CHAR_OPTS[key]) {
        if (L.charOptOk && !L.charOptOk(key, v, cur)) continue;
        const b = document.createElement('button');
        if (v[0] === '#') { b.className = 'sw'; b.style.background = v; } else b.textContent = WORDS[v] || (L.WORDS_X || {})[v] || v;
        if (cur[key] === v) b.classList.add('sel');
        b.onclick = () => { const top = body.scrollTop; cur[key] = v; cur.special = ''; if (L.charOptChanged) L.charOptChanged(key, v, cur); render(); body.scrollTop = top; rebuild(); };
        ch.appendChild(b);
      }
      d.appendChild(ch); body.appendChild(d);
    }
  }
})();
