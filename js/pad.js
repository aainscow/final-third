// Game controllers: finds them, reads any layout, vibration, and moving round the menus.
{
const FT = globalThis.FT, clamp = FT.clamp;
// Buttons in the browser's standard order. Labels go by position, so A is the bottom button.
const NAMES = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'], ps: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'], nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS'] };
// the steps of the set-up, in order: [standard button, or stick direction, what to ask]
const STEPS = [[0, 'the bottom face button (A)'], [1, 'the right face button (B)'], [2, 'the left face button (X)'], [3, 'the top face button (Y)'], [4, 'the left bumper (LB)'], [5, 'the right bumper (RB)'], [6, 'the left trigger (LT)'], [7, 'the right trigger (RT)'], [9, 'the Menu or Start button'], [10, 'the left stick, clicked in'], ['x', 'the left stick, pushed right'], ['y', 'the left stick, pulled down']];
const P = FT.pad = { NAMES, STEPS, maps: {}, on: false, seen: {}, wiz: null, last: null, err: '',
  raw() { let L = []; try { L = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected !== false && g.buttons.length + g.axes.length > 1) : []; this.err = navigator.getGamepads ? '' : 'none'; } catch (e) { this.err = 'blocked'; } return L; },
  key: g => g.id.slice(0, 90),
  kind: g => /054c|dualshock|dualsense|playstation|sony/i.test(g.id) ? 'ps' : /057e|nintendo|pro controller|joy-con/i.test(g.id) ? 'nin' : 'xbox',
  label(i, g = this.last) { return NAMES[g ? this.kind(g) : 'xbox'][i]; },
  val(g, s) { if (s.b != null) { const b = g.buttons[s.b]; return b ? Math.max(b.value || 0, b.pressed ? 1 : 0) : 0; } return clamp(((g.axes[s.a] || 0) - s.r) * s.s / (Math.abs(s.r) > .5 ? 2 : 1), -1, 1); },
  // every controller comes out the same: sticks x y rx ry, and 17 buttons in the standard order
  read(g) {
    const m = this.maps[this.key(g)], b = Array(17).fill(false), ax = i => g.axes[i] || 0; let x = ax(0), y = ax(1), rx = ax(2), ry = ax(3); const std = g.mapping === 'standard'; for (let i = 0; i < 17; i++) { const q = g.buttons[i]; b[i] = !!q && (q.pressed || q.value > (i === 6 || i === 7 ? .25 : .5)); }
    if (!std) { rx = ry = 0; const h = g.axes[9]; if (h != null && Math.abs(h) <= 1.05 && Math.abs(h) > .01) { const n = Math.round((h + 1) * 3.5); b[12] = n === 0 || n === 1 || n === 7; b[15] = n >= 1 && n <= 3; b[13] = n >= 3 && n <= 5; b[14] = n >= 5; } else if (g.buttons.length < 16 && g.axes.length >= 8 && g.axes.length < 10) { b[14] = ax(6) < -.5; b[15] = ax(6) > .5; b[12] = ax(7) < -.5; b[13] = ax(7) > .5; } }
    if (m) { for (const k in m) if (k !== 'x' && k !== 'y') b[k] = this.val(g, m[k]) > .45; if (m.x) x = this.val(g, m.x); if (m.y) y = this.val(g, m.y); }
    const dz = (u, v) => { const l = Math.hypot(u, v); if (l < .2) return [0, 0]; const k = Math.min(1, (l - .2) / .72) / l; return [u * k, v * k]; };[x, y] = dz(x, y); [rx, ry] = dz(rx, ry); if (b[14] || b[15]) x = b[15] - b[14]; if (b[12] || b[13]) y = b[13] - b[12]; return { x, y, rx, ry, b }; },
  // controllers in use, the one touched most recently first, so a device that is only plugged in never takes over
  list() { const now = performance.now(); return this.raw().map(g => { const s = this.read(g), busy = s.b.some(Boolean) || Math.hypot(s.x, s.y) > .35 || Math.hypot(s.rx, s.ry) > .35, k = g.index; if (busy) { this.seen[k] = now; if (!this.on || !this.last || this.last.index !== k) { this.on = true; this.last = g; } } return { g, s, t: this.seen[k] || 0 }; }); },
  active() { return this.list().sort((a, b) => b.t - a.t); },
  needsSetup: g => g.mapping !== 'standard' && !P.maps[P.key(g)],
  rumble(strong, weak, ms) { if (!this.on || !this.last || FT.app && FT.app.cfg.rumble === false) return; const g = this.raw().find(q => q.index === this.last.index), v = g && g.vibrationActuator; try { if (v && v.playEffect) { const p = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); p && p.catch && p.catch(() => {}); } } catch (e) {} },
  // --- set-up: press each button when asked ---
  begin() { const g = (this.active()[0] || {}).g; if (!g) return false; this.wiz = { i: 0, id: this.key(g), idx: g.index, map: {}, rest: g.axes.slice(), wait: true, t: performance.now() }; return true; },
  next() { const w = this.wiz; w.i++; w.wait = true; if (w.i < STEPS.length) return false; this.maps[w.id] = w.map; this.wiz = null; return true; },
  // looks for the control that moved; returns true when the step was answered
  listen() { const w = this.wiz, g = w && this.raw().find(q => q.index === w.idx); if (!g) return false; let src = null; const st = typeof STEPS[w.i][0] === 'string'; g.axes.forEach((v, a) => { const d = v - w.rest[a]; if (Math.abs(d) > .6 && Math.abs(w.rest[a]) <= 1.05 && (!src || Math.abs(d) > src.d)) src = { a, r: Math.round(w.rest[a] * 100) / 100, s: Math.sign(d), d: Math.abs(d) }; }); if (!st) g.buttons.forEach((b, i) => { if (b.pressed || b.value > .6) src = { b: i }; }); const calm = !src && !g.buttons.some(b => b.pressed);
    if (w.wait) { if (calm) w.wait = false; return false; } if (!src) return false; delete src.d; w.map[STEPS[w.i][0]] = src; return true; } };
// ---------- right-stick skill moves ----------
// Directions are compared with the way the player faces: F ahead, B behind, L and R the sides.
// A gesture is one or two strokes from the centre; a stroke is the list of directions it passed through.
FT.GESTURES = [['feint', 'Flick left or right', 'flick'], ['stepover', 'Forward, then round to the side', 'quarter'], ['revstep', 'Side, then round to forward', 'revq'], ['ballroll', 'Hold left or right', 'hold'], ['heelflick', 'Flick forward, then back', 'fb'], ['roulette', 'Spin the stick from back, most of the way round', 'spin'], ['dragback', '{4} + {5}, then flick the left stick back. Or hold the right stick back', 'back'],
  ['chop', 'Cristiano Ronaldo’s chop. Hold {6}, press {1} or {2}, then {0} with the left stick to the side', 'btn'], ['fakego', 'Half circle through the front', 'halff'], ['stutter', '{6}, flick to one side, then the other', 'lr'], ['stopgo', '{6}, flick back, then forward', 'bf'], ['heeltoe', '{4}, flick to one side, then the other', 'lr'], ['feintturn', 'Flick back twice', 'bb'],
  ['rainbow', 'Flick back, then forward', 'bf'], ['elastico', 'Half circle through the back, right to left', 'half'], ['revela', 'Half circle through the back, left to right', 'halfr'], ['turnspin', 'Flick forward, then to a side', 'fs'], ['dragturn', 'Flick back, then to a side', 'bs'], ['hocus', 'Back, round to the left, then all the way round to the right', 'hocus'], ['triple', 'Back, round to the right, then all the way round to the left', 'hocusr'], ['flickover', 'Hold forward', 'fhold'],
  ['lane', '{4}, hold left or right', 'hold'], ['nutmeg', '{4} + {5}, flick any way', 'any'], ['dragheel', '{4}, flick back, then to a side', 'bs'], ['rolldrag', '{4}, flick forward, then to a side', 'fs'], ['heelroll', '{4}, flick forward, then back', 'fb'], ['flairoul', '{4}, spin the stick', 'spin'], ['three', '{6}, flick back, then to a side', 'bs'], ['fourtouch', '{6}, flick back twice', 'bb'], ['bridge', '{6}, flick forward, then back', 'fb'],
  ['tornado', '{6} + {5}, flick forward, then to a side', 'fs'], ['elachop', '{6} + {5}, half circle through the back', 'half'], ['rabfake', 'Hold {6}, press {1} or {2}, then {0} with the left stick back', 'btn']];
// What a stick movement becomes while L1, L2 or L2 and R1 are held.
const WITH = { l1: { sides: 'heeltoe', ballroll: 'lane', bs: 'dragheel', roulette: 'flairoul', heelflick: 'heelroll', fs: 'rolldrag' }, l2: { sides: 'stutter', rainbow: 'stopgo', bs: 'three', bb: 'fourtouch', heelflick: 'bridge' }, l2r1: { fs: 'tornado', elastico: 'elachop', revela: 'elachop' }, no: {} }, PLAIN = { sides: 'feint', bs: 'dragturn', bb: 'feintturn', fs: 'turnspin' };
class Gesture {
  constructor() { this.strokes = 0; this.cur = null; this.first = null; this.lock = false; this.idle = 0; this.n = 0; this.out = null; this.pm = 0; this.mod = [0, 0, 0, 0]; }
  static sec(a) { const q = Math.round(a / (Math.PI / 2)); return q === 0 ? 'F' : q === 1 ? 'R' : q === -1 ? 'L' : 'B'; }
  fire(k, side, now) { const [l1, r1, l2, r2] = this.mod, W = WITH[l2 ? r1 ? 'l2r1' : 'l2' : l1 && !r1 ? 'l1' : 'no']; if (l1 && r1 && !l2 && k !== 'lsback') k = 'nutmeg'; else if (k === 'lsback') k = 'dragback'; k = W[k] || PLAIN[k] || k; if (r2 && (k === 'flickover' || k === 'ahead')) k = 'knock'; if (k === 'ahead') k = 'stepover'; this.first = this.cur = null; this.lock = true; this.out = { k, s: side || 1, n: ++this.n, at: now }; }
  // angle and heading in radians, mag 0 to 1, now in ms
  feed(angle, mag, heading, now) {
    const W = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)); if (mag < .35) { this.lock = false; if (this.cur) this.end(now); if (this.first && now - this.first.t > (this.mod[3] ? 150 : 230)) { const f = this.first; this.first = null; this.fire(f.s === 'F' ? 'ahead' : f.s === 'B' ? 'dragback' : 'feint', f.s === 'L' ? -1 : 1, now); this.lock = false; } return this.take(now); }
    if (this.lock || mag < .6 && !this.cur) return this.take(now); if (!this.cur && !this.first) this.h = heading; const a = W(angle - this.h), s = Gesture.sec(a);
    if (this.cur && Math.abs(W(a - this.cur.a)) > 2.2) { this.end(now); if (this.lock) return this.take(now); } /* the stick crossed the centre between two readings */
    if (!this.cur) { this.cur = { a, rot: 0, L: [s], t: now, still: now, sa: a }; if (this.first) { const f = this.first.s; const q = s === 'L' ? -1 : 1, side = s === 'L' || s === 'R'; if (f === 'F') this.fire(s === 'B' ? 'heelflick' : s === 'F' ? 'flickover' : 'fs', q, now); else if (f === 'B') this.fire(s === 'F' ? 'rainbow' : side ? 'bs' : 'bb', q, now); else if (side && s !== f) this.fire('sides', q, now); else if (side) this.fire('feint', q, now); else this.fire(s === 'F' ? 'revstep' : 'dragback', f === 'L' ? -1 : 1, now); } return this.take(now); }
    const c = this.cur, d = W(a - c.a); c.rot += d; c.a = a; if (c.L[c.L.length - 1] !== s) c.L.push(s); if (Math.abs(W(a - c.sa)) > .35) { c.sa = a; c.still = now; }
    if (Math.abs(c.rot) > 3.75) this.fire('roulette', Math.sign(c.rot), now); else if (now - c.still > 270) { const l = c.L; if (l.length === 1) this.fire(s === 'F' ? 'flickover' : s === 'B' ? 'dragback' : 'ballroll', s === 'L' ? -1 : 1, now); else this.end(now, true); } return this.take(now); }
  end(now, held) { const c = this.cur, l = c.L, a = l[0], z = l[l.length - 1], sd = z === 'L' ? -1 : 1; this.cur = null; if (l.length === 1) { if (a === 'F' || a === 'B' || (this.mod[0] || this.mod[2]) && !this.mod[1]) this.first = { s: a, t: now }; else this.fire('feint', sd, now); }
    else if (a === 'B' && l.includes('L') && l.includes('R')) this.fire(z === 'L' ? 'triple' : 'hocus', sd, now);
    else if ((a === 'L' && z === 'R' || a === 'R' && z === 'L') && Math.abs(c.rot) > 2) this.fire(l.includes('F') ? 'fakego' : z === 'L' ? 'elastico' : 'revela', sd, now); else if (a === 'F' && (z === 'L' || z === 'R')) this.fire('stepover', sd, now); else if (z === 'F' && (a === 'L' || a === 'R')) this.fire('revstep', a === 'L' ? -1 : 1, now); else if (a === 'F' && z === 'B') this.fire('dragback', 1, now); else this.fire(Math.abs(c.rot) > 1 ? 'roulette' : 'dragback', Math.sign(c.rot) || 1, now); if (!held) this.lock = false; }
  take(now) { return this.out && now - this.out.at < 260 ? this.out : null; }
}
FT.Gesture = Gesture; const G = [];
// the skill the right stick has just made for player n, or null. h is the player's heading, w turns the stick into a pitch direction
FT.stickSkill = (n, s, h, w) => { const g = G[n] = G[n] || new Gesture(), m = Math.hypot(s.rx, s.ry), [x, z] = w(s.rx, s.ry); g.mod = [s.b[4], s.b[5], s.b[6], s.b[7]];
  const [lx, lz] = w(s.x, s.y), back = s.b[4] && s.b[5] && !s.b[0] && !s.b[1] && !s.b[2] && !s.b[3] && Math.hypot(lx, lz) > .6 && Math.cos(Math.atan2(lz, lx) - h) < -.6; if (back && !g.back) g.fire('lsback', 1, performance.now()); g.back = back;
  return g.feed(Math.atan2(z, x), m, h, performance.now()); };
// Player input for a match, laid out like FC on a console. The buttons mean:
// with the ball: E finesse, driven or precise, Q chip, lobbed or runs, F flair or shield. M says the input is from a controller.
// without it: G contain, P a team mate presses (and hard tackles), F jockey, D keeper out, C slide.
FT.pads = () => P.active().map(q => q.g);
const held = [];
FT.padIn = (s, att, def, opp, n = 0) => {
  if (P.block) { if (s.b.some((v, i) => v && i < 12)) return { x: s.x, y: s.y, N: true }; P.block = false; } const b = s.b, r = Math.hypot(s.rx, s.ry) > .6, any = b.some(Boolean) || Math.hypot(s.x, s.y) > .1 || r;
  if (!b[0]) held[n] = false; else if (opp && b[0]) held[n] = true; /* pass becomes contain, and stays contain until it is let go */
  return { x: s.x, y: s.y, A: b[0] && !held[n], G: held[n] && b[0], B: b[1], D: b[def ? 3 : 2], C: b[def ? 2 : 3], Q: b[4] || r && !att, E: b[5], P: def && b[5], F: b[6], N: any, M: any, S: b[7], H: b[10] || b[11], sw: r && !att && !b[4] }; };

// ---------- menus ----------
let nT = 0, dirP = 0, prev = Array(17).fill(true), rootP = null; const RECT = e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r }; };
P.menu = (now, o) => { // o: root, inMatch, back(), start(), test, tab(dir)
  const q = P.active()[0]; if (!q) return; const b = q.s.b, hit = i => b[i] && !prev[i], keep = () => { prev = b.slice(); };
  if (o.inMatch) { if (b.some((v, i) => v && !prev[i] && i !== 9)) o.skip(); if (hit(9)) o.start(); rootP = null; return keep(); }
  P.block = true; /* a button still held from the menu must not act in the match */
  const fresh = rootP !== o.key; rootP = o.key; if (fresh) { nT = now + 150; return keep(); } if (o.test) { if (hit(9)) o.start(); return keep(); }
  const L = [...o.root.querySelectorAll('button:not(:disabled),select,input,tr[data-a]')].filter(e => e.getClientRects().length), cur = L.includes(document.activeElement) ? document.activeElement : null, d = q.s.y < -.5 ? 'u' : q.s.y > .5 ? 'd' : q.s.x < -.5 ? 'l' : q.s.x > .5 ? 'r' : 0;
  if (d && (d !== dirP || now > nT)) { nT = now + (d !== dirP ? 340 : 120); if (!cur) L[0] && L[0].focus(); else if (cur.tagName === 'SELECT' && (d === 'l' || d === 'r')) { const n = clamp(cur.selectedIndex + (d === 'r' ? 1 : -1), 0, cur.options.length - 1); if (n !== cur.selectedIndex) { cur.selectedIndex = n; cur.dispatchEvent(new Event('change', { bubbles: true })); } } else { const c = RECT(cur); let best = null, bs = 1e9; for (const e of L) { if (e === cur) continue; const k = RECT(e), dx = k.x - c.x, dy = k.y - c.y, v = d === 'u' || d === 'd', main = v ? (d === 'd' ? k.r.top - c.r.bottom : c.r.top - k.r.bottom) : (d === 'r' ? k.r.left - c.r.right : c.r.left - k.r.right); if (main < -6) continue; const side = v ? Math.max(0, k.r.left - c.r.right, c.r.left - k.r.right) + Math.abs(dx) * .15 : Math.max(0, k.r.top - c.r.bottom, c.r.top - k.r.bottom) * 6 + Math.abs(dy) * .3; const s = Math.max(0, main) + side * 1.4; if (s < bs) { bs = s; best = e; } } if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); } } } dirP = d;
  if (Math.abs(q.s.ry) > .2) (o.root.firstElementChild && o.root.id === 'modal' ? o.root.firstElementChild : o.root).scrollBy(0, q.s.ry * 16);
  if (hit(0)) { const e = cur || L[0]; if (e) { if (!cur) e.focus(); else if (e.tagName !== 'SELECT') e.click(); } } else if (hit(1)) o.back(); else if (hit(9)) o.start(); else if (hit(4)) o.tab(-1); else if (hit(5)) o.tab(1); keep(); };
}
