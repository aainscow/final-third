// Ultimate XI promos: a new themed team of boosted cards every week, with its own packs, goals, swaps and player picks.
// Card keys (pm-<promo>-<number>) are kept in saves, so never reorder a promo's list or change how its players are chosen.
{
const FT = globalThis.FT, U = FT.UT, { clamp } = FT, WEEK = 6048e5, START = Date.UTC(2026, 11, 25, 18); // each promo runs from Friday 18:00 UTC for a week
const L = U.PROMOS = [
  { id: 'frost', n: 'Frostbite', d: 'Ice-cold winter form. Every player is quicker.', up: [0, 3], col: ['#e9fbff', '#5fc8ef', '#1c5fa8'], ok: p => p.ovr >= 76 && p.ovr <= 86 },
  { id: 'fire', n: 'Firestarters', d: 'Forwards who cannot stop scoring.', up: [1, 0], col: ['#ffd25a', '#ff5a1f', '#8f1206'], ok: p => p.ovr >= 75 && ['ST', 'LW', 'RW', 'CAM'].includes(p.pos), max: 5 },
  { id: 'wall', n: 'Iron Wall', d: 'Defenders and keepers nobody gets past.', up: [4, 5], col: ['#e3e8ec', '#7d8b97', '#26313b'], ok: p => p.ovr >= 74 && ['CB', 'LB', 'RB', 'CDM', 'GK'].includes(p.pos), max: 4 },
  { id: 'future', n: 'Future Kings', d: 'Young players as good as they could one day become.', up: [3, 0], col: ['#c8ffd9', '#23c47a', '#0a4a3c'], ok: p => p.age <= 22 && p.ovr >= 66 },
  { id: 'neon', n: 'Night Shift', d: 'Midfielders who own the pitch under the lights.', up: [2, 3], col: ['#ff8af3', '#8a3dff', '#1a1050'], ok: p => p.ovr >= 75 && ['CM', 'CAM', 'CDM', 'LM', 'RM', 'LW', 'RW'].includes(p.pos), max: 4 },
  { id: 'fiesta', n: 'Carnival', d: 'Flair from all over the world. No two from the same nation.', up: [3, 2], col: ['#fff27a', '#ff3f9a', '#0c8f9c'], ok: p => p.ovr >= 76 && p.ovr <= 86, nat: true }];
const OVR = [95, 93, 92, 91, 90, 90, 89, 88, 88, 87, 87, 86, 86, 85, 91]; // the last one is only won by finishing every promo goal
const init = U.init; U.init = function () { if (this.pool) return; init.call(this); const base = this.pool.filter(p => p.key[0] === 'b'), used = new Set();
  L.forEach((m, n) => { const r = FT.rng(7100 + n * 17), C = base.filter(p => m.ok(p) && !used.has(p.id)).map(p => [p.ovr + r() * 9, p]).sort((a, b) => b[0] - a[0]).map(q => q[1]), pos = {}, nat = {}, out = []; for (const p of C) { if (out.length === OVR.length) break; if ((pos[p.pos] || 0) >= (m.max || 2) || m.nat && nat[p.nat]) continue; pos[p.pos] = (pos[p.pos] || 0) + 1; nat[p.nat] = 1; out.push(p); used.add(p.id); } for (const p of C) if (out.length < OVR.length && !out.includes(p)) { out.push(p); used.add(p.id); }
    m.keys = out.map((p, i) => { const a = [...p.a], o = Math.max(OVR[i], Math.min(96, p.ovr + 3)); if (p.pos !== 'GK') m.up.forEach((k, j) => a[k] = Math.min(97, a[k] + 8 - j * 3)); FT.fitAttrs(p.pos, a, o); if (p.pos !== 'GK') m.up.forEach(k => a[k] = Math.min(98, a[k] + 3)); const q = { ...p, key: `pm-${m.id}-${i}`, ovr: o, a, tier: 'promo', pm: m.id, prize: i === OVR.length - 1 }; this.pool.push(q); this.map.set(q.key, q); return q.key; }); }); };
Object.assign(U, {
  promo(id) { return L.find(m => m.id === id); },
  week(t = Date.now()) { return Math.floor((t - START) / WEEK); },
  live(w = this.week()) { return L[(w % L.length + L.length) % L.length]; },
  ends(w = this.week()) { return START + (w + 1) * WEEK; },
  // what a card or pack is called on screen, and the classes that colour it
  kind(p) { return p.tier === 'promo' ? this.promo(p.pm).n : this.TIERS[p.tier]; },
  look(p) { return p.tier === 'promo' ? 'promo pm-' + p.pm : p.tier; },
  promoPacks(m = this.live()) { const o = (k, n, c, sz, odds, x) => ({ k: k + ':' + m.id, n: m.n + ' ' + n, c, sz, odds, pm: m.id, cl: 'promo pm-' + m.id, ...x }); return [o('pa', 'pack', 15000, 6, { silver: 10, gold: 80, star: 4, promo: 5.7, legend: .3 }), o('pb', 'premium pack', 40000, 8, { gold: 80, star: 7, promo: 12, legend: 1 }), o('pc', 'mega pack', 100000, 10, { gold: 70, star: 12, promo: 15, legend: 3 }, { sure: 1 })]; },
  pack(k) { const [a, b] = k.split(':'); return b ? this.promoPacks(this.promo(b) || L[0]).find(p => p.k === k) : this.shop().find(p => p.k === k); },
  // while a promo runs, the better ordinary packs can hold its cards too
  shop() { const x = { gold: 1, prem: 2, elite: 6 }, m = this.live(); return this.PACKS.map(p => x[p.k] ? { ...p, pm: m.id, odds: { ...p.odds, gold: p.odds.gold - x[p.k], promo: x[p.k] } } : p); },
  inPlay(p) { return p.tier !== 'promo' || !p.prize && p.pm === this.live().id; }, // cards that packs, the market and opponents can have this week
  GOALS: [{ k: 'p', n: 'Play 2 matches', t: 2, r: 'pa', rn: 'Promo pack' }, { k: 'g', n: 'Score 8 goals', t: 8, r: 'pb', rn: 'Premium promo pack' }, { k: 'w', n: 'Win 4 matches', t: 4, r: 'pick', rn: 'Pick 1 of 3 promo players' }, { k: 'gp', n: 'Score 5 goals with promo players', t: 5, r: 'pc', rn: 'Mega promo pack' }],
  // this week's progress. Rewards that were earned but not collected are handed over when the week changes.
  run(S) { const w = this.week(); let q = S.promo; if (!q || q.w !== w) { if (q) this.GOALS.forEach((g, i) => { if (!q.done[i] && (q.s[g.k] || 0) >= g.t) this.claim(S, i, true); }); q = S.promo = { w, s: {}, done: {}, all: 0 }; } return q; },
  claim(S, i, late) { const q = late ? S.promo : this.run(S), g = this.GOALS[i], m = this.live(q.w); if (!g || q.done[i] || (q.s[g.k] || 0) < g.t) return false; q.done[i] = 1; g.r === 'pick' ? this.addPick(S, m) : S.packs.push(g.r + ':' + m.id); if (!q.all && this.GOALS.every((_, j) => q.done[j])) { q.all = 1; S.cards.push({ i: S.nid++, k: m.keys[m.keys.length - 1], g: 0, m: 0 }); return m.keys[m.keys.length - 1]; } return true; },
  addPick(S, m, top) { const K = m.keys.slice(0, top ? 6 : -1), out = []; while (out.length < 3) { const k = K[Math.floor(Math.random() * K.length)]; if (!out.includes(k)) out.push(k); } (S.picks = S.picks || []).push({ m: m.id, k: out }); },
  tally(S, gf, won, ga, by) { const s = this.run(S).s, add = (k, v) => s[k] = (s[k] || 0) + v; add('p', 1); add('g', gf); if (won > 0) add('w', 1); add('gp', by || 0); }
});
const gold = p => p.ovr >= 75;
U.SWAPS.push({ k: 'pg', pm: 1, n: 'Promo upgrade', d: 'Any 8 golds, stars or promo players', sz: 8, rep: 1, r: 'pb', ok: S => S.every(gold), can: gold }, { k: 'pp', pm: 1, n: 'Promo pick', d: '10 players rated 75 or more, average 80 or more. Pick 1 of 3', sz: 10, rep: 1, r: 'pick', ok: S => S.every(gold) && S.reduce((a, p) => a + p.ovr, 0) / 10 >= 80, can: gold }, { k: 'ph', pm: 1, n: 'Star trade', d: '3 promo players or matchday stars. Pick 1 of 3 from the six best', sz: 3, rep: 1, r: 'best', ok: S => S.every(p => p.tier === 'promo' || p.tier === 'star'), can: p => p.tier === 'promo' || p.tier === 'star' });
}
