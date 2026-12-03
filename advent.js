'use strict';
// Freifall Adventskalender: Münzen + 6 exklusive Spuren (nur hier), Hauptgeschenk am 24.: Goldener Weihnachtsstern.
(function () {
  const E = window.FFX; if (!E || !window.Advent) return;
  const TR = (id) => E.TRAILS.find((t) => t.id === id);
  const ex = (id, desc) => ({ t: 'skin', kind: 'exklusiv', id, icon: TR(id).icon, name: TR(id).name + '-Spur', desc });
  const R = [
    { t: 'coins', n: 50 }, { t: 'coins', n: 75 }, ex('schnee', 'Hinter dir rieseln Schneeflocken durch den Schacht.'),
    { t: 'coins', n: 100 }, { t: 'coins', n: 120 }, { t: 'coins', n: 300, icon: '💰', desc: 'Nikolaus! Ein ganzer Stiefel voller Münzen.' },
    { t: 'coins', n: 140 }, ex('kekse', 'Du verlierst beim Fallen lauter Plätzchen.'), { t: 'coins', n: 160 },
    { t: 'coins', n: 180 }, ex('glocken', 'Bei jedem Sprung klingelt es hinter dir.'), { t: 'coins', n: 200 },
    { t: 'coins', n: 220 }, { t: 'coins', n: 250 }, ex('geschenke', 'Eine Spur aus kleinen Geschenken.'),
    { t: 'coins', n: 270 }, { t: 'coins', n: 300 }, ex('nordlicht', 'Grün-blau-violettes Nordlicht hinter dir.'), { t: 'coins', n: 360 },
    { t: 'coins', n: 400, icon: '💰' }, { t: 'coins', n: 450 }, { t: 'coins', n: 500 }, { t: 'coins', n: 600, icon: '💰' },
    ex('goldstern', 'Das Hauptgeschenk: goldene Sterne und Funken – die schönste Spur im ganzen Spiel.')
  ];
  function bgFx(g, t, W, H) {
    // ein Schacht mit fallendem Springer
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(W * .38, 0, W * .24, H);
    for (let i = 0; i < 6; i++) { const y = ((i * 140 - t * 30) % (H + 60) + H + 60) % (H + 60) - 30; g.fillRect(W * .38, y, W * .24 * (i % 2 ? .6 : .4), 8); }
    const y = (t * 90) % (H + 40) - 20, x = W * .5 + Math.sin(t * 1.3) * W * .05;
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(x, y, 7, 0, 6.3); g.fill(); g.fillStyle = '#3b82f6'; g.fillRect(x - 12, y + 6, 24, 6);
  }
  const A = Advent.create({
    key: 'freifall', title: 'FREIFALL ADVENT', coinName: 'Münzen', coinIcon: '🪙',
    fontUrl: 'https://fonts.googleapis.com/css2?family=Fredoka:wght@500;700&display=swap',
    theme: { style: 'toy', particles: 'snow', music: 'happy', bg: 'linear-gradient(180deg,#0f1a3a,#1d3270 55%,#2a4fa8)', bgSolid: '#0f1a3a', text: '#ffffff', acc: '#facc15', acc2: '#22c55e', door: '#ef4444', door2: '#22c55e', inside: 'radial-gradient(circle,#ffffff,#facc15 70%,#b45309)', num: '#ffffff', font: 'Fredoka,system-ui,sans-serif', tfont: 'Fredoka,system-ui,sans-serif', nfont: 'Fredoka,system-ui,sans-serif', rad: '16px', card: 'linear-gradient(170deg,#1d3270,#0f1a3a)', ray: 'rgba(250,204,21,.35)', deco: ['🪂', '🎄', '🌊'], burst: ['#facc15', '#ef4444', '#22c55e', '#ffffff'], count: 120, bgFx },
    rewards: R, shop: [], shopTitle: '',
    getCoins: E.getCoins, addCoins: E.addCoins, grant: E.grant, equip: E.equip, equipped: E.equipped, owns: E.owns,
    buy: () => false,
    ownedList: () => E.TRAILS.filter((t) => t.adv && E.owns(t.id)).map((t) => ({ id: t.id, icon: t.icon, name: t.name })),
    invTitle: '🎄 Deine Advents-Spuren', equipBtn: '✨ Jetzt benutzen', equipText: ' ist jetzt aktiv!', invNote: 'Antippen zum Benutzen – du findest sie auch im Shop.',
    invEmpty: 'Noch keine Spuren – öffne Türchen!',
    onToggle: (on) => { if (on) E.pause(); }
  });
  const b = A.button('<b>🎄</b>Advent', 'rbtn tile');
  b.style.cssText = '--b:#dc2626;--s:#7f1d1d';
  const slot = document.getElementById('advSlot'); if (slot) slot.appendChild(b);
})();
