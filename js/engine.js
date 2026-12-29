// Match simulation: physics, rules, AI and human control. No drawing here.
// World axes in metres: x along the pitch, z across it, y up. Each team attacks along +x * dir.
{
const FT = globalThis.FT, { clamp } = FT, HX = 52.5, HZ = 34, GW = 3.66, GH = 2.44, BR = .13, LAND = .35;
const hyp = Math.hypot, sgn = Math.sign, rand = Math.random, lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283185; while (d < -Math.PI) d += 6.283185; return d; };
const segDist = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-6, t = clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1); return [hyp(px - ax - dx * t, pz - az - dz * t), t]; };
FT.DIFF = [
 { n:'Beginner', think:.7, spd:.87, tkl:.4, err:2.5, gk:-14, mark:.45 }, { n:'Amateur', think:.5, spd:.93, tkl:.65, err:1.7, gk:-7, mark:.65 },
 { n:'Professional', think:.3, spd:.99, tkl:1.05, err:1.05, gk:0, mark:.85 }, { n:'World class', think:.22, spd:1.02, tkl:1.3, err:.85, gk:5, mark:1 }, { n:'Legendary', think:.16, spd:1.05, tkl:1.6, err:.65, gk:10, mark:1.1 }];
const NEUTRAL = { ...FT.DIFF[2], tkl:.95 };

// Skill moves. Simple ones come off about 95% of the time, complex ones about 80%.
// turn: heading change relative to the stick; spd: speed during the move; lag: how long a beaten defender is slow.
FT.SKILLS = {
  stepover:  { n:'Stepover', tier:1, dur:.5, spd:.95, lag:.45 }, roulette: { n:'Roulette', tier:1, dur:.68, spd:.85, lag:.6 }, dragback: { n:'Drag back', tier:1, dur:.42, spd:.55, lag:.6 },
  rainbow:   { n:'Rainbow flick', tier:2, dur:.95, spd:1, lag:1 }, elastico: { n:'Elastico', tier:2, dur:.5, spd:1.1, lag:.95 }, tornado: { n:'Tornado spin', tier:2, dur:.72, spd:1, lag:.95 },
  feint:     { n:'Body feint', tier:1, dur:.36, spd:1, lag:.4 }, ballroll: { n:'Ball roll', tier:1, dur:.44, spd:.7, lag:.45 }, heelflick: { n:'Heel flick', tier:1, dur:.42, spd:1.15, lag:.5 }, flickover: { n:'Flick over', tier:2, dur:.7, spd:1.05, lag:.95 },
  fakeshot:  { n:'Fake shot', tier:1, dur:.4, spd:.75, lag:.55 }, turnspin: { n:'Turn and spin', tier:2, dur:.56, spd:.95, lag:.9 } };
// right-stick moves: where the player ends up, compared with the way they face (times the side the stick went)
const EXIT = { stepover: .45, feint: -.55, ballroll: 1.35, elastico: .7, tornado: 1.15, dragback: Math.PI, turnspin: Math.PI / 2 };
// Shot types and the buttons held with shoot: E finesse, Q chip, F low, E and Q together power, E and F together a skill shot.
// A skill shot becomes one of FT.FLAIR, from the way the player faces and the height of the ball.
FT.SHOTS = { fin: 'Finesse', chip: 'Chip', low: 'Low drive', power: 'Power shot', flair: 'Skill shot' };
FT.FLAIR = { trivela: 'outside of the foot', rabona: 'rabona', heel: 'back heel', overhead: 'overhead kick' };
// On a controller (M) the shoulder buttons work as in FC: L2, which is F, means flair.
FT.shotType = i => i.M && i.F ? 'flair' : i.F && i.E ? 'flair' : i.F ? 'low' : i.E && i.Q ? 'power' : i.Q ? 'chip' : i.E ? 'fin' : '';
FT.SKILLK = Object.keys(FT.SKILLS);
FT.skillRate = (tier, dri) => clamp((tier === 2 ? .8 : .95) + (dri - 75) * .0012, tier === 2 ? .75 : .92, tier === 2 ? .85 : .98);

// Strengths a player gets from high attributes, and how they pick up speed: explosive players are quick off the mark,
// lengthy ones are slower to start but keep building.
FT.STYLES = { quick: 'Quick Step', rapid: 'Rapid', fin: 'Finesse Shot', power: 'Power Shot', low: 'Low Driven', pass: 'Incisive Pass', tech: 'Technical', cut: 'Intercept', jock: 'Jockey', head: 'Precision Header', strong: 'Bruiser', far: 'Far Reach' };
FT.stylesOf = (p, gk) => { if (gk) return p.gr >= 80 ? ['far'] : []; const L = [['quick', p.pac - 84 + (p.dri - p.phy) * .1], ['rapid', p.pac * .5 + p.dri * .5 - 83], ['fin', p.sho * .7 + p.dri * .3 - 81], ['power', p.sho * .7 + p.phy * .3 - 81], ['low', p.sho * .8 + p.pac * .2 - 83], ['pass', p.pas - 81], ['tech', p.dri - 83], ['cut', p.def * .8 + p.pas * .2 - 78], ['jock', p.def * .7 + p.pac * .3 - 78], ['head', p.phy * .6 + Math.max(p.sho, p.def) * .4 - 81], ['strong', p.phy - 83]]; return L.filter(q => q[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(q => q[0]); };

class Match {
  constructor(o) {
    this.o = o; this.half = o.halfLen || 180; this.rules = Object.assign({ fouls:true, offside:true, cards:true, walls:false, power:false, big:false, low:false, long2:false, hit:false }, o.rules);
    this.br = this.rules.big ? .34 : BR; this.g = this.rules.low ? 4.2 : 9.8;
    this.on = o.on || (() => {}); this.t = 0; this.clock = 0; this.period = 1; this.added = 0; this.score = [0, 0]; this.pens = [[], []]; this.goals = [];
    this.humans = (o.humans || []).map(h => ({ team: h.team, lock: h.lock ?? null, sel: null, ch: null, buf: null, prev: {}, swT: 0 }));
    this.teams = [o.home, o.away].map((t, i) => { const human = this.humans.some(h => h.team === i);
      return { i, name: t.name, dir: i ? -1 : 1, fm: t.fm, ment: t.ment || 0, press: t.press ?? 1, human, ai: human ? NEUTRAL : FT.DIFF[o.diff ?? 2], bench: (t.bench || []).slice(), subs: 0, fx: {},
        st: { shots:0, on:0, xg:0, pass:0, comp:0, tack:0, foul:0, corn:0, yel:0, red:0, off:0, save:0, poss:0, sk:0, skok:0 } }; });
    this.ps = []; [o.home, o.away].forEach((t, i) => t.xi.forEach((e, k) => this.ps.push(this.mk(e, i, k))));
    this.humans.forEach(h => { h.lock = h.lock == null ? null : this.ps.find(p => p.id === h.lock) || null; }); this.ball = { x:0, y:this.br, z:0, vx:0, vy:0, vz:0, cur:0 }; this.owner = null; this.last = null; this.kick = { id:0, by:null, to:null, off:new Set(), t:-9 };
    this.poss = 0; this.pred = []; this.predT = 0; this.orbs = []; this.orbT = 6; this.kickTeam = 0; this.setup('kickoff', 0, 0, 0);
  }
  // Ratings are spread out before they are used on the pitch, so a 90 feels far better than a 75 and a 60 far worse.
  wide(v) { return clamp(74 + (v - 74) * 1.8, 10, 112); }
  mk(e, team, k) {
    const p = e.p, own = p.pos, pen = FT.posPen(own, e.slot.pos), gk = e.slot.pos === 'GK', a = p.a.map(v => v - pen * .8 + (p.boost || 0));
    const s = own === 'GK' ? [48, 25, 45, 35, 25, 60] : a; const gr = own === 'GK' ? p.ovr + (p.boost || 0) : 30;
    const at = { pac:s[0], sho:s[1], pas:s[2], dri:s[3], def:s[4], phy:s[5], gr };
    const w = own === 'GK' ? s : s.map(v => this.wide(v)); return { ps: new Set(FT.stylesOf(at, gk)), ac: s[3] > s[5] + 7 ? 1 : s[5] > s[3] + 7 ? -1 : 0, src:p, id:p.id, name:p.n, num:p.num, team, k, slot:e.slot, gk, gr: own === 'GK' ? this.wide(gr) : gr, pac:w[0], sho:w[1], pas:w[2], dri:w[3], def:w[4], phy:w[5], fit:p.fit ?? 100, x:0, z:0, y:0, vx:0, vz:0, h:0, st:'run', stT:0, stun:0, cd:0, tcd:0, scd:0, skill:0, tx:0, tz:0, spr:false, th:rand() * .3, run:0, act:0, tried:-1, on:true, yel:0,
      m:{ g:0, as:0, sh:0, pa:0, pc:0, tk:0, sv:0, r:6.3 } };
  }
  T(t) { return this.teams[t]; }
  side(t) { return this.ps.filter(p => p.team === t && p.on); }
  keeper(t) { return this.ps.find(p => p.team === t && p.on && p.gk) || this.side(t)[0]; }
  // Your team mates hold their shape and leave the tackling to you. In a player career they defend for themselves.
  smart(t) { return this.handsOff(1 - t) && (this.o.diff ?? 2) > 1; } // the computer's team moves the ball earlier and runs more against someone defending by hand
  handsOff(t) { return this.T(t).human && this.humans.some(h => h.team === t && !h.lock && !h.off); }
  spd(p, sprint) { const f = .82 + .18 * p.fit / 100, tm = this.T(p.team); let v = sprint ? 6.5 + p.pac * .027 : 5.3 + p.pac * .006; if (p.slow > 0) v *= .45; if (p.off > 0) v *= .36; if (tm.fx.turbo > 0) v *= 1.35; if (tm.fx.ice > 0) v *= .55; if (tm.human) return v * f * (this.isSel(p) ? 1.02 : 1); return v * f * tm.ai.spd; }
  isSel(p) { return this.humans.some(h => h.sel === p); }
  humanOf(p) { return this.humans.find(h => h.sel === p); }
  nearOpp(p, x = p.x, z = p.z) { let b = 99, q = null; for (const o of this.ps) if (o.on && o.team !== p.team && o.stun <= 0) { const d = hyp(o.x - x, o.z - z); if (d < b) { b = d; q = o; } } return [b, q]; }

  // ---------- set pieces ----------
  dead(type, team, x, z, wait = 1.3) { if (this.phase === 'dead' || this.phase === 'over') return; this.phase = 'dead'; this.next = [type, team, x, z]; this.deadT = wait; }
  setup(type, team, x, z) {
    const b = this.ball, T = this.T(team), dir = T.dir; this.owner = null; this.inNet = false; Object.assign(b, { vx:0, vy:0, vz:0, cur:0, y:this.br }); this.orbs = [];
    if (type === 'corner') { x = dir * (HX - .4); z = sgn(z || 1) * (HZ - .4); } if (type === 'goalkick') { x = -dir * (HX - 5.5); z = sgn(z || 1) * 4; }
    if (type === 'throwin') { z = sgn(z) * HZ; x = clamp(x, -HX + 1, HX - 1); } if (type === 'penalty') { x = dir * (HX - 11); z = 0; } if (type === 'freekick') { x = clamp(x, -HX + 1, HX - 1); z = clamp(z, -HZ + 1, HZ - 1); }
    b.x = x; b.z = z; const shoot = type === 'penalty' && this.period === 5;
    for (const p of this.ps) { if (!p.on) continue; p.stun = p.y = p.skill = p.act = p.run = 0; p.st = 'run'; p.vx = p.vz = 0; const d = this.T(p.team).dir, mine = p.team === team; let [u, w] = this.home(p, mine, true);
      if (type === 'kickoff') { u = p.gk ? -50 : Math.min(-1.5, -46 + p.slot.x * 52); w = p.slot.z * 27; if (!mine && hyp(u, w) < 9.6) { const s = 9.8 / (hyp(u, w) || 1); u = u ? Math.min(-9, u * s) : -9.8; } }
      if (type === 'corner' && !p.gk) { if (mine) { if (p.slot.x > .42 || (p.slot.pos === 'CB')) { u = 38 + rand() * 10; w = (rand() - .5) * 17; } } else { u = p.slot.x > .9 ? -16 : -49 + rand() * 10; w = (rand() - .5) * 17; } }
      if (type === 'penalty' && !(p.gk && !mine)) { u = (mine ? 1 : -1) * (shoot ? 8 : 33 + rand() * 2); w = (p.k - 5) * (shoot ? 1.3 : 2.4) + (shoot ? 0 : p.k > 5 ? 5 : -5); if (p.gk && mine) { u = -45; w = 0; } }
      p.x = d * u; p.z = d * w; p.h = d > 0 ? 0 : Math.PI;
      if (type === 'penalty' && p.gk && !mine) { p.x = dir * (HX - .3); p.z = 0; p.h = dir > 0 ? Math.PI : 0; }
      if (!mine && !p.gk && type !== 'penalty' && type !== 'kickoff') { const r = type === 'throwin' ? 4 : 9.5, dd = hyp(p.x - x, p.z - z); if (dd < r) { const gx = -dir * 0 + (this.T(p.team).dir * -HX) - x, gz = -z, l = hyp(gx, gz) || 1; p.x = x + gx / l * r; p.z = z + gz / l * r + (p.k - 5) * .75; } } }
    if (type === 'freekick' && dir * x > 22 && Math.abs(z) < 24) { let n = 0; const gx = dir * HX - x, gz = -z, l = hyp(gx, gz); for (const p of this.side(1 - team)) if (!p.gk && n < 4 && p.slot.x > .3) { const off = (n - 1.5) * .62; p.x = x + gx / l * 9.2 - gz / l * off; p.z = z + gz / l * 9.2 + gx / l * off; p.wall = 1; n++; } }
    let tk; const mates = this.side(team).filter(p => !p.gk);
    if (type === 'goalkick') tk = this.keeper(team);
    else if (type === 'penalty') { const n = shoot ? this.pens[team].length : 0; tk = [...mates].sort((a, c) => c.sho - a.sho)[n % Math.max(1, mates.length)]; const lk = this.humans.find(h => h.team === team && h.lock); if (lk && !shoot && lk.lock.sho > tk.sho - 12) tk = lk.lock; }
    else if (type === 'freekick' && dir * x > 15 || type === 'corner') tk = [...mates].sort((a, c) => (c.pas + c.sho * .6 + c.dri * .3) - (a.pas + a.sho * .6 + a.dri * .3))[0];
    else tk = mates.reduce((m, p) => type === 'kickoff' ? (p.slot.x - Math.abs(p.slot.z) > m.slot.x - Math.abs(m.slot.z) ? p : m) : hyp(p.x - x, p.z - z) < hyp(m.x - x, m.z - z) ? p : m, mates[0]);
    const face = type === 'throwin' ? Math.atan2(-sgn(z), 0) : type === 'kickoff' ? (dir > 0 ? Math.PI : 0) : type === 'corner' ? Math.atan2(-sgn(z), 0) : Math.atan2(-z, dir * HX - x);
    tk.x = x - Math.cos(face) * .55; tk.z = z - Math.sin(face) * .55; tk.h = face;
    this.cnr = null; if (type === 'corner') this.cornerPlan(team, tk, sgn(z));
    if (type === 'kickoff') for (const q of mates) if (q !== tk && hyp(q.x - tk.x, q.z - tk.z) < 5) { q.x = -dir * 1.6; q.z = 6 * sgn(q.z || q.k - 5 || 1); while (mates.some(o => o !== q && o !== tk && hyp(o.x - q.x, o.z - q.z) < 2)) q.z += 2.2 * sgn(q.z); }
    if (type === 'kickoff') for (const q of this.ps) if (q.on && q !== tk) { let n = 0; while (n++ < 12 && this.ps.some(o => o !== q && o !== tk && o.on && hyp(o.x - q.x, o.z - q.z) < 1.6)) q.z += 1.7 * sgn(q.z || q.k - 5 || 1); }
    this.owner = tk; this.last = tk; this.poss = team; this.phase = 'set'; this.sp = { type, team, tk, t:0, aim: face, y:0, x, z, mv:0 }; this.kick.to = null; this.kick.off.clear();
    for (const h of this.humans) { h.ch = h.buf = null; h.sel = h.lock || (h.team === team ? (this.humans.some(g => g !== h && g.sel === tk && this.humans.indexOf(g) < this.humans.indexOf(h)) ? mates.filter(q => q !== tk).sort((a, c) => hyp(a.x - x, a.z - z) - hyp(c.x - x, c.z - z))[0] || tk : tk) : type === 'penalty' ? this.keeper(h.team) : this.bestSel(h.team)); }
    this.on('set', this.sp);
  }
  // Corners: attackers wait in the box. Each defender marks one of them, and the spare ones guard the near post, the six-yard box and the edge.
  cornerPlan(team, tk, s) {
    const A = this.side(team).filter(p => p !== tk && !p.gk && (p.slot.x > .42 || p.slot.pos === 'CB')), da = this.T(team).dir, L = this.side(1 - team).filter(p => !p.gk && p.slot.x <= .9), free = [...L].sort((a, b) => b.def - a.def), zones = [[-50.6, 3.2], [-46.8, 0], [-35, 1], [-43, 12], [-49.5, -4]]; this.cnr = { team, t: 0 }; this.ps.forEach(p => p.cn = null);
    A.forEach(a => a.cn = { u: da * a.x, w: da * a.z }); const order = [...A].sort((a, b) => da * b.x - da * a.x), extra = Math.max(2, free.length - order.length); while (free.length > extra && order.length) { const a = order.shift(), m = free.reduce((x, y) => y.def - hyp(y.x - a.x, y.z - a.z) * 2 > x.def - hyp(x.x - a.x, x.z - a.z) * 2 ? y : x); free.splice(free.indexOf(m), 1); m.cn = { m: a }; }
    free.forEach((p, i) => { const q = zones[i % zones.length], d = -da; p.cn = { u: q[0], w: q[1] * s * d }; }); for (const p of L) { const q = this.cornerSpot(p); p.x = q[0]; p.z = q[1]; p.h = Math.atan2(this.ball.z - p.z, this.ball.x - p.x); }
  }
  cornerSpot(p) { const c = p.cn, d = this.T(p.team).dir; if (!c.m) return [d * c.u, d * c.w]; const a = c.m, gx = -d * HX - a.x, l = hyp(gx, a.z) || 1; return [clamp(a.x + gx / l * .95 + a.vx * .15, -HX + .6, HX - .6), a.z - a.z / l * .95 + sgn(this.ball.z - a.z) * .3 + a.vz * .15]; } // goal side, touch tight
  // It lasts until the ball is cleared, the defenders have it under control, or a few seconds after the kick.
  cornerOn() { const c = this.cnr; if (!c) return false; if (this.phase === 'set') return true; if (!c.k) c.k = this.t; if (this.phase !== 'play' || this.t - c.k > 6 || this.T(c.team).dir * this.ball.x < 31 || this.owner && this.owner.team !== c.team && this.t - c.k > .3) { this.cnr = null; return false; } return true; }
  runSet(dt) {
    const s = this.sp, tk = s.tk; s.t += dt; tk.vx = tk.vz = 0; const th = s.type === 'throwin'; tk.st = th ? 'throw' : 'run';
    // the ball stays on its spot and the taker walks round it (a throw-in is held, so there the ball follows the hands)
    const place = () => { if (th) { this.ball.x = tk.x + Math.cos(tk.h) * .5; this.ball.z = tk.z + Math.sin(tk.h) * .5; this.ball.y = 2.15; } else { this.ball.x = s.x; this.ball.z = s.z; this.ball.y = this.br; tk.x = s.x - Math.cos(tk.h) * .55; tk.z = s.z - Math.sin(tk.h) * .55; } }; place();
    const h = this.humanOf(tk);
    if (h) { const i = h.in; if (hyp(i.x, i.z) > .3) { const want = Math.atan2(i.z, i.x); if (s.type !== 'penalty') { tk.h += clamp(angDiff(want, tk.h), -2.6 * dt, 2.6 * dt); place(); } }
      // at kick-off, moving also starts play: the taker taps it to a team-mate. It starts by itself if nothing is pressed.
      if (s.type === 'kickoff' && !h.ch) { const mv = hyp(i.x, i.z) > .3; s.mv = mv ? s.mv + dt : 0; if (s.t > .6 && s.mv > .3) return this.tapOff(tk, Math.atan2(i.z, i.x)); if (s.t > 4) return this.tapOff(tk, this.T(tk.team).dir > 0 ? Math.PI : 0); }
      if (s.t > 14) this.aiSet(tk, s); return; }
    if (s.t > (s.type === 'penalty' ? 1.6 : s.type === 'kickoff' ? .9 : 1.1)) this.aiSet(tk, s);
  }
  // before the kick-off everyone stays in their own half, and opponents stay out of the circle
  keepHalves() { for (const p of this.ps) { if (!p.on || p === this.sp.tk) continue; const d = this.T(p.team).dir; if (d * p.x > -.4) p.x = -d * .4; if (p.team !== this.sp.team) { const l = hyp(p.x, p.z); if (l < 9.15) { p.x *= 9.15 / l; p.z *= 9.15 / l; } } } }
  tapOff(p, a) { // a safe pass, leaning towards the way the player pushes
    let q = null, bs = 1e9; const opp = this.side(1 - p.team), b = this.ball; for (const m of this.side(p.team)) { if (m === p || m.gk) continue; const dx = m.x - b.x, dz = m.z - b.z, l = hyp(dx, dz); let near = 99, lane = 99; for (const o of opp) { near = Math.min(near, hyp(o.x - m.x, o.z - m.z)); const u = clamp(((o.x - b.x) * dx + (o.z - b.z) * dz) / (l * l || 1), 0, 1); lane = Math.min(lane, hyp(o.x - b.x - dx * u, o.z - b.z - dz * u)); }
      const v = l * .8 + Math.abs(angDiff(Math.atan2(dz, dx), a)) * 3 + Math.max(0, 9 - near) * 3 + Math.max(0, 6 - lane) * 5; if (v < bs) { bs = v; q = m; } } this.pass(p, q, 'g'); }
  aiSet(p, s) {
    const T = this.T(p.team), d = T.dir, gx = d * HX;
    if (s.type === 'penalty') return this.shoot(p, { z: (rand() < .5 ? -1 : 1) * (1.2 + rand() * 1.9), pow: .35 + rand() * .4 });
    if (s.type === 'freekick' && d * p.x > 24 && Math.abs(p.z) < 18 && rand() < .75) return this.shoot(p, { z: (rand() < .5 ? -1 : 1) * 2.7, pow: .62, type: 'fin' });
    if (s.type === 'corner' || (s.type === 'freekick' && d * p.x > 24)) return this.cross(p, .5);
    if (s.type === 'goalkick' && rand() < .5) return this.lob(p, null, .75);
    const o = this.passOpt(p, s.type === 'throwin' ? 20 : 34); if (o) this.pass(p, o.q, 'g'); else this.lob(p, null, .6);
  }

  // ---------- kicks ----------
  launch(p, vx, vy, vz, cur = 0, to = null) {
    const b = this.ball, th = this.phase === 'set' && this.sp.type === 'throwin', setT = this.phase === 'set' ? this.sp.type : null; if (this.owner && this.owner !== p) return;
    Object.assign(b, { vx, vy, vz, cur }); if (b.y < this.br) b.y = this.br; this.owner = null; this.held = 0; this.last = p; this.poss = p.team; p.cd = .38; p.act = .3; p.st = 'kick'; p.stT = .28;
    if (th) p.st = 'throw'; const sp = hyp(vx, vz); if (sp > 1) p.h = Math.atan2(vz, vx);
    const k = this.kick = { id: this.kick.id + 1, by: p, to, off: new Set(), t: this.t, shot: false, set: setT };
    if (this.rules.offside && !['throwin', 'corner', 'goalkick'].includes(setT)) { const d = this.T(p.team).dir, line = Math.max(this.offLine(p.team), d * b.x, 0); for (const q of this.side(p.team)) if (q !== p && d * q.x > line + .35) k.off.add(q); }
    if (this.phase === 'set') { this.phase = 'play'; this.ps.forEach(q => q.wall = 0); }
    this.predict(); this.on('kick', { p, s: hyp(vx, vy, vz) });
    if (to) { to.recv = this.t; for (const h of this.humans) if (h.team === p.team && !h.lock) { h.sel = to; h.ch = null; } }
    return k;
  }
  offLine(team) { const d = this.T(team).dir; let a = -99, b = -99; for (const o of this.ps) if (o.on && o.team !== team) { const u = d * o.x; if (u > a) { b = a; a = u; } else if (u > b) b = u; } return b; }
  pass(p, q, kind, pow = .4, M = {}) { // M.E is a driven pass (or a precise through ball), M.F adds flair
    const b = this.ball, T = this.T(p.team), d = T.dir; let tx = q.x, tz = q.z, v, di; const wk = (120 - p.pas) / 100 * (T.human ? .55 : .75 * T.ai.err) * (p.ps.has('pass') ? .8 : 1) * (M.F ? 1.35 : M.E ? kind === 't' ? .35 : 1.2 : 1), dv = M.E && kind !== 't' ? 1.35 : 1;
    for (let i = 0; i < 3; i++) { di = hyp(tx - b.x, tz - b.z); v = clamp(((kind === 't' ? 4 : 6) + di * .52 + di * .1) * dv, 8, 27 * Math.min(1.12, dv)); const tm = di / Math.max(5, v - di * .26);
      if (kind === 't') { const run = 5 + pow * 9; tx = q.x + d * run * .9 + q.vx * .3; tz = q.z * (d * q.x > 30 ? .82 : .96) + q.vz * tm * .4; } else { tx = q.x + q.vx * tm * .75; tz = q.z + q.vz * tm * .75; } }
    if (M.a != null && kind === 't') { /* the ball goes where the stick points, as far as the power says; the runner has to meet it */ const a0 = Math.atan2(tz - b.z, tx - b.x), a1 = a0 + angDiff(M.a, a0) * M.w, L = M.w === 1 ? lerp(di, 9 + pow * 34, .65) : di; tx = b.x + Math.cos(a1) * L; tz = b.z + Math.sin(a1) * L; v = clamp(4 + L * .62, 8, 27); }
    if ((this.humanOf(p) || (this.o.diff ?? 2) > 1) && this.phase === 'play' && di > 3) [tx, tz, v] = this.thread(p, q, tx, tz, v, kind === 't', M);
    tx = clamp(tx, -HX + 1.5, HX - 2); tz = clamp(tz, -HZ + 1.2, HZ - 1.2); di = hyp(tx - b.x, tz - b.z);
    const a = Math.atan2(tz - b.z, tx - b.x) + (rand() - .5) * .13 * wk * (this.nearOpp(p)[0] < 1.6 ? 1.7 : 1); this.stat(p, 'pass'); p.m.pa++;
    if (kind === 't') q.run = 2.2; const h0 = p.h, k = this.launch(p, Math.cos(a) * v, this.sp && this.phase === 'set' && this.sp.type === 'throwin' ? 1.5 : .3, Math.sin(a) * v, 0, q); if (k) { k.pass = true; q.tx = tx; q.tz = tz; if (M.F) this.flair(p, h0, a); } }
  // ---------- help for a pass someone plays by hand ----------
  roll(v, t) { const e = 1 - Math.exp(-.42 * t); return (v + 2.62) * e / .42 - 2.62 * t; } // how far a ball rolls in t seconds
  // Seconds to spare before an opponent could reach the ball on its way to (x, z), and when it gets there.
  spare(p, x, z, v) { const b = this.ball, L = hyp(x - b.x, z - b.z) || .1, ux = (x - b.x) / L, uz = (z - b.z) / L, near = []; for (const o of this.ps) if (o.on && o.team !== p.team && o.stun <= 0) { const u = clamp((o.x - b.x) * ux + (o.z - b.z) * uz, 0, L + 3); if (hyp(o.x - b.x - ux * u, o.z - b.z - uz * u) < 9) near.push(o); }
    let m = .8, t = 0, l = 0; while (l < L && t < 3) { t += .07; const n = this.roll(v, t); if (n <= l + .05) return [-1, 9]; l = n; const X = b.x + ux * Math.min(l, L), Z = b.z + uz * Math.min(l, L); for (const o of near) { const e = clamp(t - .2, 0, .5); m = Math.min(m, .15 + (hyp(o.x + o.vx * e - X, o.z + o.vz * e - Z) - 1) / 7 - t); } } return [m, t]; }
  // Where to land a lifted pass: near where it was asked for, where the receiver is first to it.
  drop(p, q, tx, tz, hg) { const b = this.ball, v = this.spd(q, true); let best = [tx, tz], bs = -1e9; for (let i = 0; i < 25; i++) { const r = i ? i < 9 ? 2 : i < 17 ? 4 : 6 : 0, a = i * .785, x = tx + Math.cos(a) * r, z = tz + Math.sin(a) * r; if (Math.abs(x) > HX - 3 || Math.abs(z) > HZ - 2) continue; const T = (.85 + hyp(x - b.x, z - b.z) / 27) * hg * .9; let o = 9; for (const e of this.ps) if (e.on && e.team !== p.team && !e.gk) o = Math.min(o, (hyp(e.x + e.vx * .4 - x, e.z + e.vz * .4 - z) - .8) / 7); const me = Math.max(0, hyp(q.x + q.vx * .3 - x, q.z + q.vz * .3 - z) - .8) / v, s = Math.min(1, o - Math.max(me, .15)) * 5 - Math.max(0, me - T + .15) * 9 - r * .3; if (s > bs) { bs = s; best = [x, z]; } } return best; }
  // Tries a few lines and weights close to what was asked for, and plays the safest one the receiver can reach.
  thread(p, q, tx, tz, v, through, M) {
    const b = this.ball, a0 = Math.atan2(tz - b.z, tx - b.x), l0 = hyp(tx - b.x, tz - b.z), top = this.spd(q, through); let best = [tx, tz, v], bs = -1e9;
    for (const da of [0, .07, -.07, .15, -.15, .24, -.24]) for (const dl of through ? [0, -3, 3, -6] : [0, -1.6, 1.4]) for (const k of [1.12, 1.3, 1.5]) {
      const l = l0 + dl; if (l < 3 || Math.abs(da) * l > (through ? 5 : 2.6)) continue; const x = b.x + Math.cos(a0 + da) * l, z = b.z + Math.sin(a0 + da) * l, V = clamp(v * k, 9, M.E ? 30 : 25); if (Math.abs(x) > HX - 1.5 || Math.abs(z) > HZ - 1) continue;
      const [m, t] = this.spare(p, x, z, V); if (t > 5) continue; const e = Math.min(t, .3), late = Math.max(0, hyp(x - q.x - q.vx * e, z - q.z - q.vz * e) - .9 - Math.max(0, t - .1) * top), end = (V + 2.62) * Math.exp(-.42 * t) - 2.62;
      const s = Math.min(m, .4) * 9 - late * 3 - Math.abs(da) * (through && M.w === 1 ? 9 : 5) - Math.abs(dl) * .12 - Math.max(0, end - (through ? 11 : 14)) * .25 - Math.abs(k - 1.3) * .8; if (s > bs) { bs = s; best = [x, z, V]; } }
    return best; }
  flair(p, h0, a) { const off = Math.abs(angDiff(a, h0)); p.st = off > 2 ? 'heel' : off > .7 ? 'rabona' : 'stab'; p.stT = .4; if (off > 2) p.h = h0; }
  arc(p, tx, tz, T, to, cur = 0) { const b = this.ball, er = (115 - p.pas) / 100 * hyp(tx - b.x, tz - b.z) * .05 * (this.aim ?? 1); tx += (rand() - .5) * er * 2; tz += (rand() - .5) * er * 2; const k = this.launch(p, (tx - b.x) / T, this.g * T / 2 - (b.y - .2) / T, (tz - b.z) / T, cur, to); if (k) { k.pass = true; k.high = true; } return k; }
  hang(M) { this.aim = M.E && !M.Q ? .3 : M.F ? 1.3 : 1; return M.E && M.Q ? .7 : M.Q ? 1.3 : 1; } // driven, high or precise
  lob(p, dirA, pow, M = {}) {
    const d = this.T(p.team).dir, b = this.ball, a = dirA ?? (d > 0 ? 0 : Math.PI), want = 14 + pow * 36; let best = null, bs = -1e9;
    for (const q of this.side(p.team)) { if (q === p || q.gk) continue; const di = hyp(q.x - b.x, q.z - b.z), an = Math.abs(angDiff(Math.atan2(q.z - b.z, q.x - b.x), a)); if (di < 9 || an > .9) continue; const s = -an * 22 - Math.abs(di - want) * .7 + Math.min(6, this.nearOpp(q)[0]) * (this.humanOf(p) ? 1.5 : 1) - (this.humanOf(p) && this.offside(q) ? 8 : 0); if (s > bs) { bs = s; best = q; } }
    this.stat(p, 'pass'); p.m.pa++; const th = this.phase === 'set' && this.sp.type === 'throwin';
    let tx = b.x + Math.cos(a) * want, tz = b.z + Math.sin(a) * want; if (best) { const tm = .9 + hyp(best.x - b.x, best.z - b.z) / 28; tx = best.x + best.vx * tm * .8 + d * 1.5; tz = best.z + best.vz * tm * .8; }
    if (th) { const l = hyp(tx - b.x, tz - b.z), m = Math.min(l, 24); tx = b.x + (tx - b.x) / l * m; tz = b.z + (tz - b.z) / l * m; }
    tx = clamp(tx, -HX + 2, HX - 2); tz = clamp(tz, -HZ + 2, HZ - 2); const hg = this.hang(M), h0 = p.h; let hu = 1; if (best && !th && this.humanOf(p) && this.phase === 'play') { [tx, tz] = this.drop(p, best, tx, tz, hg); hu = .9; } this.arc(p, tx, tz, (.85 + hyp(tx - b.x, tz - b.z) / 27) * hg * hu, best); this.aim = 1; if (M.F) this.flair(p, h0, Math.atan2(tz - b.z, tx - b.x)); }
  cross(p, pow, M = {}) {
    const d = this.T(p.team).dir, b = this.ball, box = this.side(p.team).filter(q => q !== p && !q.gk && d * q.x > 32 && Math.abs(q.z) < 15); this.stat(p, 'pass'); p.m.pa++;
    const near = sgn(b.z) * 3, far = -sgn(b.z) * 5, want = lerp(near, far, pow); const q = box.sort((m, n) => Math.abs(m.z - want) - Math.abs(n.z - want))[0], hu = !!this.humanOf(p), tx = d * (HX - 7.5 + rand() * 1.5), tz = q ? lerp(q.z, want, hu ? .7 : .5) : want, T = (.8 + hyp(tx - b.x, tz - b.z) / 30) * this.hang(M), h0 = p.h;
    const k = this.arc(p, tx + d * .8, tz - sgn(b.z) * 1.2, T, q || null); this.aim = 1; if (k && M.F) this.flair(p, h0, Math.atan2(tz - b.z, tx - b.x)); if (k && q) { q.tx = tx; q.tz = tz; q.run = 1.6; } }
  // ---------- how good a chance is, for a player someone controls ----------
  // 1 is a clean strike; more means the shot will spray. The aim marker shows the same number.
  spray(p, z, pow, ty) { const b = this.ball, d = this.T(p.team).dir, off = Math.abs(angDiff(p.h, Math.atan2((z || 0) - b.z, d * HX - b.x))), v = hyp(p.vx, p.vz), near = this.nearOpp(p)[0]; let q = .76; if (ty !== 'flair' && ty !== 'heel' && ty !== 'rabona') q += clamp((off - .75) / 1.2, 0, 1) * 1.05; q += clamp((v - 6.8) / 2, 0, 1) * .12 + clamp((2 - near) / 1.2, 0, 1) * .42; if (ty !== 'low' && ty !== 'chip') q += clamp((pow - .74) / .2, 0, 1) * .5 + clamp((.2 - pow) / .15, 0, 1) * .12; return q * lerp(1.3, .82, clamp((p.sho - 55) / 38, 0, 1)); }
  lift(di) { return 2 + clamp((di - 8) / 14, 0, 1) * 1.15; } // how high full power goes: up to the roof of the net close in, over the bar from range
  // where a shot would go if the button were let go now
  aimShot(p, i, pow, ty) { const b = this.ball, T = this.T(p.team), d = T.dir, gk = this.keeper(1 - p.team), dx = d * HX - b.x, st = hyp(i.x, i.z) > .3 && Math.abs(i.z) > .25, pen = this.phase === 'set' && this.sp.type === 'penalty', z = (st ? clamp(i.z * 1.15, -1, 1) * 2.95 : pen ? 0 : ty === 'chip' ? 0 : (gk && gk.z > b.z * .3 ? -1 : 1) * 2.3) * (ty === 'chip' ? .8 : 1), di = hyp(dx, b.z - z), off = pow - clamp((di - 6) / 26, .12, .9), y = ty === 'low' ? .25 : ty === 'chip' ? clamp(1.35 + (Math.abs(off) < .12 ? 0 : off) * 3.1, .2, 4) : .15 + pow * pow * this.lift(di), far = Math.max(0, di - 17), wide = pen ? .5 : (this.spray(p, z, pow, ty) + ({ fin: -.12, power: .3 }[ty] || 0)) * (.6 + di / 24) * (1 + far * .08); return { x: d * HX, y, z, di, wide, best: ty === 'chip' ? clamp((di - 6) / 26, .12, .9) : null, d: d * b.x }; }
  shoot(p, o = {}) { // o.z aim across goal, o.pow 0..1, o.head, o.type one of FT.SHOTS
    const b = this.ball, T = this.T(p.team), d = T.dir, gx = d * HX, dx = gx - b.x, di = hyp(dx, b.z - (o.z || 0)), pen = this.phase === 'set' && this.sp.type === 'penalty', gk = this.keeper(1 - p.team), ty = o.head ? '' : o.type !== 'flair' ? o.type || '' : o.air ? 'overhead' : (q => q > 2 ? 'heel' : q > .85 ? 'rabona' : 'trivela')(Math.abs(angDiff(p.h, Math.atan2(-b.z, dx)))), h0 = p.h, chip = ty === 'chip', low = ty === 'low';
    const hu = !o.head && !pen && o.hu; let z = o.z; if (z == null && hu) z = this.aimShot(p, { x: 0, z: 0 }, .5, ty).z / (chip ? .8 : 1); if (z == null) z = chip ? (rand() - .5) * 3 : (gk.z > b.z * .3 ? -1 : 1) * (1.6 + rand() * 1.6); if (chip) z *= .8; const pow = clamp(o.pow ?? .5, .05, 1), rk = T.fx.rocket > 0;
    let sp = (o.head ? 13 : 20) + pow * (o.head ? 7 : 12) + p.sho * .06; sp *= { fin: .82, low: 1.02, power: 1.22, trivela: .9, rabona: .84, heel: .72, overhead: 1 }[ty] || 1; if (o.head && !o.clean) sp *= .8; if (rk) sp *= 1.5;
    const far = pen ? 0 : Math.max(0, di - 17) * (rk ? .5 : 1); sp *= 1 - Math.min(.3, far * .013); // from range: less accurate, and slower to arrive
    const press = this.nearOpp(p)[0] < 1.8 || this.t - (gk.rushT ?? -9) < .3 && hyp(gk.x - p.x, gk.z - p.z) < 7 ? 1.5 : 1, skill = clamp((o.head ? p.phy * .5 + p.sho * .5 : p.sho), 25, 99), er = (1.75 - skill / 100) * ({ fin: .7, low: 1.02, power: 1.45, trivela: 1, rabona: 1.2, heel: 1.25, overhead: 1.75 }[ty] || 1) * (p.ps.has(ty) ? .85 : 1) * (hu ? 1 : press) * (pen ? .45 : 1) * (o.head ? o.clean ? 1.15 : 2.1 : 1) * (T.human ? hu ? .8 * this.spray(p, z, o.pow ?? .5, ty) : .8 : T.ai.err) * (.6 + di / 24) * (!hu && pow > .85 && !low && !chip ? 1.5 : 1) * (1 + far * .08);
    let hgt = clamp(.15 + pow * pow * (hu ? this.lift(di) : 2.9) + (rand() - .4) * er * 1.5, .1, 9), tm = Math.max(.12, di / sp); z += (rand() - .5) * er * (chip ? 3 : 4.2);
    if (low) hgt = .12 + rand() * .3; /* stays down however hard it is hit */
    if (chip) { const off = pow - clamp((di - 6) / 26, .12, .9); tm = clamp(1.05 + di * .035, 1.15, 2) * (1 + Math.min(0, off) * .5); sp = di / tm; hgt = clamp(1.35 + (Math.abs(off) < .12 ? 0 : off) * 3.1 + (rand() - .5) * er * 1.5, .1, 9); } /* more power for a longer chip, too much goes over */
    const a = Math.atan2(z - b.z, dx), bend = ty === 'fin' ? 5.5 : ty === 'trivela' ? -6.5 : 0, cur = -sgn(z - b.z * .2 || 1) * d * bend, cz = bend ? -.5 * cur * d * tm * tm : 0; this.stat(p, 'shots'); p.m.sh++;
    const an = Math.abs(Math.atan2(GW - b.z, Math.abs(dx)) - Math.atan2(-GW - b.z, Math.abs(dx))), xg = pen ? .76 : clamp(an * .75 * Math.exp(-di / 22) * (o.head ? .6 : 1) + (di < 8 ? .12 : 0), .01, .85); T.st.xg += xg; p.m.r += xg * .4;
    let vy = (hgt - b.y) / tm + this.g * tm / 2; if (low) vy = Math.min(vy, 2.3);
    const k = this.launch(p, Math.cos(a) * sp, vy, Math.sin(a) * sp + cz / tm, cur * d); if (k) { if (chip) { p.st = 'stab'; const o = HX - Math.abs(gk.x); if (o > 2.6 && rand() > .22 + gk.gr * .0016) { gk.slow = 1.3; gk.tried = k.id; } } /* the keeper is caught coming out */ if (ty === 'power') { p.st = 'blast'; p.stT = .4; } if (FT.FLAIR[ty] && ty !== 'trivela') { p.st = ty; p.stT = ty === 'overhead' ? .7 : .4; if (ty !== 'rabona') p.h = ty === 'heel' ? h0 : p.h + Math.PI; if (ty === 'overhead') { p.act = .7; p.cd = .7; } } k.shot = true; k.hu = !!hu; k.type = ty; k.head = !!o.head; k.z = z; k.y = hgt; k.dist = di; k.far = far; k.on = Math.abs(z) < GW && hgt < GH; if (k.on) T.st.on++; k.pen = pen; this.on('shot', { p, di, type: ty }); } }
  clear(p) { const d = this.T(p.team).dir; const a = Math.atan2((sgn(p.z || rand() - .5)) * (6 + rand() * 8), d * 30); this.arc(p, this.ball.x + Math.cos(a) * 34, clamp(this.ball.z + Math.sin(a) * 34, -36, 36), 2, null); }
  stat(p, k) { this.T(p.team).st[k]++; }

  // ---------- main step ----------
  step(dt, inputs = []) {
    if (this.phase === 'over') return; this.t += dt; const P = this.phase;
    this.humans.forEach((h, i) => { h.in = Object.assign({ x:0, z:0 }, inputs[i]); });
    if (P === 'dead') { this.deadT -= dt; if (this.deadT <= 0) { this.phase = 'x'; const [ty, ...a] = this.next; if (ty === 'half') this.halfTime(); else if (ty === 'pens') this.nextPen(); else this.setup(ty, ...a); this.on('cut'); } }
    if (this.phase === 'set') this.runSet(dt);
    this.humans.forEach(h => this.human(h, dt)); this.pressers(dt);
    for (const p of this.ps) if (p.on) this.move(p, dt);
    this.separate(); if (this.phase === 'set' && this.sp.type === 'kickoff') this.keepHalves(); this.moveBall(dt); if (this.phase === 'play') { this.touches(dt); if (this.rules.power) this.powerups(dt); }
    for (const T of this.teams) for (const k in T.fx) if (T.fx[k] > 0) T.fx[k] -= dt;
    if (this.period < 5) { const ph = this.phase; if ((ph !== 'dead' || this.next[0] !== 'half') && !(ph === 'set' && this.sp.type === 'kickoff')) this.clock += dt * (this.period > 2 ? 15 : 45) / (this.period > 2 ? this.half / 3 : this.half); if (ph === 'play') this.T(this.poss).st.poss += dt; this.checkTime(); }
    else if (this.phase === 'play' && this.t - this.kick.t > 2.6 && this.penOpen) this.penDone(false);
  }
  get base() { return [0, 0, 45, 90, 105][this.period]; }
  get endMin() { return [0, 45, 90, 105, 120, 999][this.period]; }
  checkTime() { const e = this.endMin; if (this.clock < e || this.phase !== 'play') return; if (!this.added) { this.added = 1 + Math.floor(rand() * 4); this.on('added', this.added); }
    const over = this.clock - e - this.added; if (over > 0 && (Math.abs(this.ball.x) < 30 || over > 1.5)) { this.on('whistle', 2); this.dead('half', 0, 0, 0, 1.6); } }
  halfTime() { const p = this.period, lev = this.score[0] === this.score[1]; const agg = this.o.knockout && lev; this.added = 0; this.clock = this.endMin;
    if (p === 1) { this.period = 2; this.flip(); this.on('half', 1); this.setup('kickoff', 1, 0, 0); } else if (p === 2 && agg) { this.period = 3; this.flip(); this.on('half', 2); this.setup('kickoff', 0, 0, 0); } else if (p === 3) { this.period = 4; this.flip(); this.on('half', 3); this.setup('kickoff', 1, 0, 0); }
    else if (p === 4 && agg) { this.period = 5; this.on('half', 4); this.teams[0].dir = 1; this.teams[1].dir = 1; this.nextPen(); } else this.finish(); }
  flip() { this.teams.forEach(t => t.dir *= -1); this.ps.forEach(p => p.fit = Math.min(100, p.fit + 6)); }
  nextPen() { const [a, b] = this.pens, t = a.length > b.length ? 1 : 0; this.teams[t].dir = 1; this.teams[1 - t].dir = -1; this.setup('penalty', t, 0, 0); this.penOpen = true; }
  penDone(ok) { if (!this.penOpen) return; this.penOpen = false; const t = this.kick.by.team; this.pens[t].push(ok); this.on('pen', ok); const [a, b] = this.pens, s = x => x.filter(Boolean).length, sa = s(a), sb = s(b);
    const la = Math.max(0, 5 - a.length), lb = Math.max(0, 5 - b.length); if ((a.length <= 5 && b.length <= 5 && (sa > sb + lb || sb > sa + la)) || (a.length >= 5 && a.length === b.length && sa !== sb)) { this.phase = 'dead'; this.next = ['x']; this.finish(); } else { this.phase = 'dead'; this.deadT = 1.8; this.next = ['pens']; } }
  finish() { this.phase = 'over'; this.ps.forEach(p => { if (p.gk && !this.score[1 - p.team]) p.m.r += .8; const w = this.score[p.team] - this.score[1 - p.team]; p.m.r += clamp(w, -2, 2) * .2 + p.m.pc * .015; p.m.r = clamp(p.m.r, 3, 10); }); this.on('full'); }
  winner() { const [a, b] = this.score; if (a !== b) return a > b ? 0 : 1; const s = x => x.filter(Boolean).length, p = s(this.pens[0]) - s(this.pens[1]); return p ? (p > 0 ? 0 : 1) : -1; }

  // ---------- human control ----------
  bestSel(team, not = null, dir = null) { if (dir != null && not) { let m = null, bs = 1e9; for (const p of this.side(team)) { if (p.gk || p === not || p.stun > .4) continue; const an = Math.abs(angDiff(Math.atan2(p.z - not.z, p.x - not.x), dir)), s = hyp(p.x - not.x, p.z - not.z) + an * 14; if (an < 1.2 && s < bs) { bs = s; m = p; } } if (m) return m; } const b = this.ball, d = this.T(team).dir; let m = null, bs = 1e9; for (const p of this.side(team)) { if (p.gk || p === not || p.stun > .4) continue; let px = b.x, pz = b.z; if (!this.owner && this.pred.length) { const c = this.pred[Math.min(6, this.pred.length - 1)]; px = c.x; pz = c.z; } let s = hyp(p.x - px, p.z - pz); if (this.owner && this.owner.team !== team && d * p.x > d * b.x) s += 3.5; if (s < bs) { bs = s; m = p; } } return m || this.side(team)[0]; }
  marker(team, q) { const d = this.T(team).dir; let m = null, bs = 1e9; for (const p of this.side(team)) { if (p.gk || p.stun > .3) continue; const x = q.tx ?? q.x, z = q.tz ?? q.z, s = hyp(p.x - x, p.z - z) + (d * p.x > d * x ? 4 : 0); if (s < bs) { bs = s; m = p; } } return m; } // who should close down a player about to receive
  human(h, dt) {
    const i = h.in, pr = h.prev, T = this.T(h.team), press = k => i[k] && !pr[k]; let s = h.sel;
    if (h.lock) { s = h.sel = h.lock; if (!s.on) { h.prev = i; return; } }
    else if (this.phase === 'play') { h.swT -= dt; const own = this.owner; if (own && own.team === h.team) { if (s !== own) { h.sel = s = own; } } else { const best = this.bestSel(h.team); if (press('Q') && !i.B && !h.ch || (press('A') && own)) { h.sel = s = this.bestSel(h.team, s, press('Q') && typeof i.R === 'number' ? i.R : null); h.swT = 1.2; h.prev = { ...i }; return; }
      const kk = this.kick; if (kk.id !== h.kid) { h.kid = kk.id; if (!own && kk.to && kk.by.team !== h.team && h.swT <= .5 && !h.ch && s && s.on) { const m = this.marker(h.team, kk.to), g = q => hyp(q.x - (kk.to.tx ?? kk.to.x), q.z - (kk.to.tz ?? kk.to.z)); if (m && m !== s && g(s) > g(m) + 3) { h.sel = s = m; h.swT = .9; } } }
      if (!s || !s.on || s.gk || s.stun > .5) h.sel = s = best; else if (h.swT <= 0 && s !== best && this.kick.to !== s && hyp(s.x - this.ball.x, s.z - this.ball.z) > hyp(best.x - this.ball.x, best.z - this.ball.z) + 5) { h.sel = s = best; h.swT = .8; h.ch = null; } } }
    if (!s || !s.on) { h.sel = this.bestSel(h.team); h.prev = { ...i }; return; }
    if (h.wind) { /* the moment between letting go of the button and striking the ball */
      const w = h.wind; h.ch = null; h.pow = w.pow; if (this.owner !== w.s || this.phase !== 'play' || w.s.stun > 0) h.wind = null; else if (w.k && press('A')) { h.wind = null; this.fake(s, i); } else { if (w.k && press(w.k)) w.two = true; if ((w.t -= dt) <= 0) { h.wind = null; w.go(); h.tap = w.k ? { k: w.k, id: this.kick.id, t: this.t } : null; if (w.two) this.second(h); } } h.prev = { ...i }; return; }
    if (h.tap) { if (this.t - h.tap.t > .28 || this.kick.id !== h.tap.id || this.owner) h.tap = null; else if (press(h.tap.k)) { this.second(h); h.prev = { ...i }; return; } }
    const has = this.owner === s, loose = !this.owner, stick = hyp(i.x, i.z) > .3; if (h.buf && (h.buf.t -= dt) <= 0) h.buf = null;
    const near = hyp(s.x - this.ball.x, s.z - this.ball.z), canCharge = has || (loose && (this.kick.to === s || near < 9));
    // your player is locked: ask team mates for the ball
    if (h.lock && this.owner && this.owner.team === h.team && !has && this.phase === 'play' && (press('A') || press('C') || press('D'))) { const kind = i.C ? 't' : i.D ? 'l' : 'g', o = this.owner; if (!this.offside(s) && near < 45) { s.call = this.t; this.on('call', s); this.callFor = { s, kind, t: .25 }; } }
    if (this.callFor && this.callFor.s === s) { this.callFor.t -= dt; if (this.callFor.t <= 0) { const o = this.owner, k = this.callFor.kind; this.callFor = null; if (o && o.team === h.team && o !== s && this.phase === 'play') { k === 'l' ? this.lob(o, Math.atan2(s.z - o.z, s.x - o.x), clamp((near - 14) / 36, 0, 1)) : this.pass(o, s, k); } } }
    if (this.phase === 'set' && this.sp.type === 'penalty' && !has) { h.pen = stick ? sgn(i.z) * (Math.abs(i.z) > .35 ? 1 : 0) : 0; h.prev = { ...i }; return; }
    if (has && this.held && (s.st === 'dive' || s.st === 'up')) { h.ch = null; h.prev = { ...i }; return; } /* on the ground with the ball: up first */
    if (this.phase === 'set' && this.sp.type === 'kickoff' && this.sp.t < .35) { h.ch = null; h.prev = { ...i }; return; } /* buttons still held from skipping a replay must not take the kick */
    if (h.ch) { h.ch.t += dt; for (const q of 'EQFM') if (i[q]) h.ch[q] = true; if (h.ch.M && has && this.phase === 'play' && 'BD'.includes(h.ch.k) && press('A')) { h.ch = null; this.fake(s, i); h.prev = { ...i }; return; } if (!i[h.ch.k] || h.ch.t > 1) { const c = h.ch; h.ch = null; if (has && !s.sk) { const ty = FT.shotType(c), go = (ii, st) => this.act(s, c.k, clamp(c.t / .85, 0, 1), ii, st, ty, c); if (c.M && this.phase === 'play' && (c.k === 'D' || c.k === 'B' && ty !== 'power')) h.wind = { s, t: .1, k: c.k, pow: clamp(c.t / .85, 0, 1), go: () => go(h.in, hyp(h.in.x, h.in.z) > .3) }; else { go(i, stick); if (c.M && this.phase === 'play') h.tap = { k: c.k, id: this.kick.id, t: this.t }; } } else h.buf = { k: c.k, ty: FT.shotType(c), m: c, pow: clamp(c.t / .85, .15, 1), t: .8 }; } else if (!canCharge && this.owner) h.ch = null; }
    else if (canCharge) for (const k of ['A', 'B', 'C', 'D']) if (press(k) && !(k === 'D' && this.poss !== h.team && this.phase === 'play' && near > 4)) { h.ch = { k, t: 0 }; break; }
    if (this.phase === 'play' && !has) { if (!canCharge || near < 2 && this.owner) { if (press('B')) this.tackle(s, i.P); if (press('C')) this.slide(s, i, stick, i.P); } h.rush = !!i.D && this.poss !== h.team; }
    if (has && !h.ch && i.M && (press('Q') || press('E') && i.Q) && this.phase === 'play') this.sendRun(s, stick ? Math.atan2(i.z, i.x) : null, !!i.E);
    if (has && !h.ch) { if (press('F') && !i.N) this.skillMove(s, i, stick, 2); else if (press('E') && !i.N) this.skillMove(s, i, stick, 1); }
    if (i.K && i.K.n !== h.kn) { h.kn = i.K.n; h.kq = { ...i.K, t: .35 }; } if (h.kq) { if ((h.kq.t -= dt) < 0) h.kq = null; else if (has && !h.ch && (h.kq.k === 'knock' ? this.knock(s) : this.skillMove(s, i, false, 0, h.kq))) h.kq = null; } if (this.rules.hit && press('H')) this.hit(s);
    h.pow = h.ch ? clamp(h.ch.t / .85, 0, 1) : 0; h.prev = { ...i };
  }
  // ---------- controller extras ----------
  second(h) { // the same button twice: a low drive, a lifted pass or a cross along the ground
    const k = h.tap && h.tap.k, b = this.ball, q = this.kick; h.tap = null; if (this.owner || !k) return;
    if (k === 'B') { if (!q.shot || q.head || q.type || q.pen) return; const tm = Math.max(.1, (sgn(b.vx) * HX - b.x) / (b.vx || 1)); b.vy = Math.min(b.vy, (.25 - b.y) / tm + this.g * tm / 2, 1.6); if (!q.on && q.y >= GH && Math.abs(q.z) < GW) { q.on = true; this.T(q.by.team).st.on++; } q.y = Math.min(q.y, .3); q.type = 'low'; }
    else if (k === 'D') { const l = this.landing(), dx = l.x - b.x, dz = l.z - b.z, di = hyp(dx, dz) || 1, v = clamp(9 + di * .55, 10, 24); b.vx = dx / di * v; b.vz = dz / di * v; b.vy = Math.min(b.vy, .4); q.high = false; }
    else { const o = q.to; if (!o) return; const di = hyp(o.tx - b.x, o.tz - b.z), T = .65 + di / 25; b.vx = (o.tx - b.x) / T; b.vz = (o.tz - b.z) / T; b.vy = this.g * T / 2 - (b.y - .2) / T; q.high = true; }
    this.predict(); }
  fake(p, i) { const m = hyp(i.x, i.z) > .3, a = m ? Math.atan2(i.z, i.x) : p.h; p.scd = 0; this.skillMove(p, i, false, 0, { k: 'fakeshot', s: angDiff(a, p.h) < 0 ? -1 : 1, a }); }
  knock(p) { if (this.phase !== 'play' || p.sk || this.held) return false; const v = Math.max(5, hyp(p.vx, p.vz)) + 4.5; this.launch(p, Math.cos(p.h) * v, .3, Math.sin(p.h) * v); p.cd = .3; p.act = 0; p.st = 'run'; p.stT = 0; return true; }
  // A run bends towards open space. One you ask for ends after a set distance, so ask again to keep it going.
  go(m, t, asked, curve) { const d = this.T(m.team).dir, sp = s => this.nearOpp(m, m.x + d * 9, m.z + s * 9)[0]; m.run = t; m.r0 = m.x; m.asked = !!asked; m.rc = (Math.abs(m.z) > 20 ? -sgn(m.z) : sp(1) > sp(-1) ? 1 : -1) * (curve ? 1.5 : 1); }
  sendRun(p, a, curve) { const d = this.T(p.team).dir; let m = null, bs = 1e9; for (const q of this.side(p.team)) { if (q === p || q.gk || q.run > 0 || q.stun > 0) continue; const di = hyp(q.x - p.x, q.z - p.z), an = Math.abs(angDiff(Math.atan2(q.z - p.z, q.x - p.x), a ?? (d > 0 ? 0 : Math.PI))), s = di + an * 16 - d * (q.x - p.x) * .4; if (di < 45 && s < bs) { bs = s; m = q; } } if (m) this.go(m, curve ? 3.6 : 2.6, true, curve); }
  act(p, k, pow, i, stick, ty = FT.shotType(i), c = i) {
    const M = c.M && this.phase === 'play' ? c : {};
    const T = this.T(p.team), d = T.dir, a = stick ? Math.atan2(i.z, i.x) : p.h, b = this.ball;
    if (k === 'B') { const st = this.phase === 'set' ? this.sp.type : ''; if (st === 'throwin') k = 'A'; else { const h = this.humanOf(p), o = { z: stick && (st === 'penalty' || Math.abs(i.z) > .25) ? clamp(i.z * 1.15, -1, 1) * (st === 'penalty' ? 3.05 : 2.95) : st === 'penalty' ? 0 : null, pow, type: ty, hu: !!h }; if (ty === 'power' && h && this.phase === 'play' && this.owner === p) { h.wind = { s: p, t: .3, pow, go: () => this.shoot(p, o) }; p.st = 'wind'; p.stT = .32; p.slow = .32; return; } return this.shoot(p, o); } }
    if (k === 'C' && this.phase === 'set' && this.sp.type === 'kickoff') k = 'A'; /* everyone is behind the ball */
    if (k === 'D') return Math.abs(b.z) > 14 && d * b.x > 30 ? this.cross(p, pow, M) : this.lob(p, a, pow, M);
    const o = this.aimPass(p, a, pow, k); if (o) { const W = { ...M, a: stick && this.phase === 'play' ? a : null, w: M.M ? 1 : .5 }; if (k === 'C' && M.Q) this.lobThrough(p, o, pow, W); else this.pass(p, o, k === 'C' ? 't' : 'g', pow, W); if (k === 'A' && M.Q) this.go(p, M.E ? 3.6 : 2.6, true, M.E); /* pass and go */ } else { const v = 10 + pow * 14; this.stat(p, 'pass'); p.m.pa++; this.launch(p, Math.cos(a) * v, .3, Math.sin(a) * v); } }
  lobThrough(p, q, pow, W = {}) { const d = this.T(p.team).dir, b = this.ball; let tx = q.x + d * (7 + pow * 11), tz = q.z * .92; if (W.a != null) { const a0 = Math.atan2(tz - b.z, tx - b.x), a1 = a0 + angDiff(W.a, a0) * W.w, L = 12 + pow * 34; tx = b.x + Math.cos(a1) * L; tz = b.z + Math.sin(a1) * L; } tx = clamp(tx, -HX + 2, HX - 5); tz = clamp(tz, -HZ + 2, HZ - 2); this.stat(p, 'pass'); p.m.pa++; q.run = 2.4; const k = this.arc(p, tx, tz, .85 + hyp(tx - b.x, tz - b.z) / 25, q); if (k) { q.tx = tx; q.tz = tz; } }
  aimPass(p, a, pow, k) { // the stick decides; distance, a clear line and space settle it between players close together
    let best = null, bs = -1e9; const b = this.ball, d = this.T(p.team).dir, want = 8 + pow * 34; for (const q of this.side(p.team)) { if (q === p) continue; const x = q.x + q.vx * .3, z = q.z + q.vz * .3, di = hyp(x - b.x, z - b.z), an = Math.abs(angDiff(Math.atan2(z - b.z, x - b.x), a)); if (an > 1.15 || di < 2.5) continue;
      const ln = this.lane(p.team, b.x, b.z, x, z); let s = -Math.max(0, an - .1) * 28 - Math.max(0, an - .5) * 14 - Math.abs(di - want) * (pow > .3 ? .5 : .22) + clamp(ln, -.5, 2) * 4 + Math.min(6, this.nearOpp(q)[0]) * .7; if (k === 'C') s += d * (q.x - b.x) * .15 + (q.run > 0 ? 3 : 0); if (this.offside(q)) s -= 7; if (q.gk) s -= 5; if (s > bs) { bs = s; best = q; } } return best; }
  offside(q) { if (!this.rules.offside) return false; const d = this.T(q.team).dir; return d * q.x > Math.max(this.offLine(q.team), d * this.ball.x, 0) + .3; }
  lane(team, ax, az, bx, bz) { let m = 9; for (const o of this.ps) if (o.on && o.team !== team && o.stun <= 0) { const [d, t] = segDist(o.x, o.z, ax, az, bx, bz); if (t > .04) m = Math.min(m, d - t * 1.1); } return m; }

  // ---------- duels ----------
  skillMove(p, i, stick, tier = 1, mv = null) {
    if (p.scd > 0 || p.sk || this.phase !== 'play' || this.held) return false; if (mv) tier = FT.SKILLS[mv.k].tier; const a = mv && mv.a != null ? mv.a : mv ? p.h + (EXIT[mv.k] || 0) * mv.s : stick ? Math.atan2(i.z, i.x) : p.h, off = Math.abs(angDiff(a, p.h)), way = off < .8 ? 0 : off < 2.3 ? 1 : 2;
    const k = mv ? mv.k : tier === 2 ? ['rainbow', 'elastico', 'tornado'][way] : ['stepover', 'roulette', 'dragback'][way], K = FT.SKILLS[k], ok = rand() < FT.skillRate(tier, p.dri), v = this.spd(p, true) * K.spd * (ok ? 1 : .8);
    p.sk = { k, t: 0, dur: K.dur, ok, tier, h0: p.h, side: mv ? mv.s : angDiff(a, p.h) < 0 ? -1 : 1 }; p.skill = ok ? K.dur : 0; p.scd = K.dur + (mv ? tier === 2 ? .8 : .25 : tier === 2 ? 1.5 : .8); p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; if (k !== 'ballroll') p.h = a; p.st = 'skill'; p.stT = K.dur + .05; this.stat(p, 'sk');
    if (ok) { this.stat(p, 'skok'); for (const q of this.ps) if (q.on && q.team !== p.team && !q.gk && hyp(q.x - p.x, q.z - p.z) < 3.4) { q.slow = Math.max(q.slow || 0, K.lag); q.tcd = Math.max(q.tcd, K.lag); } } this.on('trick', { p, k, tier }); return true; }
  runSkill(p, dt) {
    const s = p.sk; if (this.owner !== p) { p.sk = null; p.skill = 0; if (!s.ok) this.on('skill', { p, k: s.k, tier: s.tier, ok: false }); return; } s.t += dt; const h = this.humanOf(p);
    if (!s.ok && s.t > s.dur * .55) { // the touch gets away
      const b = this.ball, a = p.h + (rand() - .5) * 1.6, v = 5 + rand() * 3; p.sk = null; this.owner = null; p.cd = .55; p.slow = .7; Object.assign(b, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: s.k === 'rainbow' || s.k === 'flickover' ? 2.5 : .8, cur: 0 }); this.kick = { id: this.kick.id + 1, by: p, to: null, off: new Set(), t: this.t }; this.predict(); p.m.r -= .04; this.on('skill', { p, k: s.k, tier: s.tier, ok: false }); return; }
    if (s.t >= s.dur) { p.sk = null; p.skill = 0; p.m.r += s.tier === 2 ? .1 : .04; this.on('skill', { p, k: s.k, tier: s.tier, ok: true, beat: this.nearOpp(p)[0] < 4 }); if (h && h.buf && this.phase === 'play') { const f = h.buf; h.buf = null; this.act(p, f.k, f.pow, h.in, hyp(h.in.x, h.in.z) > .3, f.ty, f.m); } } }
  tackle(p, hard) { if (p.tcd > 0 || p.stun > 0 || this.phase !== 'play') return; p.tcd = .75; p.st = 'kick'; p.stT = .25; const o = this.owner, b = this.ball, d = hyp(p.x - b.x, p.z - b.z); const hu = this.humanOf(p); if (!o || o.team === p.team || d > (hu ? 2.4 : 2) || this.held) return; if (hu && d > 1.1) { const l = 2.6 / d; p.vx += (b.x - p.x) * l; p.vz += (b.z - p.z) * l; } this.duel(p, o, 0, hard); }
  slide(p, i, stick, hard) { if (p.tcd > 0 || p.stun > 0 || this.phase !== 'play') return; p.tcd = 1.5; p.st = 'slide'; p.stT = .75; const b = this.ball, a = stick ? Math.atan2(i.z, i.x) : Math.atan2(b.z - p.z, b.x - p.x), v = Math.max(8, hyp(p.vx, p.vz) * 1.15); p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.h = a; p.sl = true; p.hard = !!hard; }
  // how open the ball is to a standing tackle from p: out of reach behind the body it is safe, on a long touch it is not
  open(p, o) { if (!this.humanOf(o)) return 1; const b = this.ball, db = hyp(p.x - b.x, p.z - b.z), d = hyp(p.x - o.x, p.z - o.z); return p.off > 0 ? 0 : db > 1.7 ? .2 : (db < d ? 1 : .45) * (o.spr ? 2 : 1.4) * (this.t - (o.cutAt ?? -9) < .9 ? .45 : 1); }
  duel(p, o, sl, hard) { // a hard tackle wins the ball more often and gives away more fouls
    const T = this.T(p.team), b = this.ball, behind = Math.cos(angDiff(p.h, o.h)) > .55 && hyp(p.x - o.x, p.z - o.z) < hyp(b.x - p.x, b.z - p.z) + .3; let c = (sl ? .62 : T.human ? this.humanOf(p) ? .52 - Math.max(0, hyp(p.x - b.x, p.z - b.z) - 1.5) * .25 : .55 : this.rules.fouls ? .58 : .5) + (p.def - o.dri) * .009 - (o.phy - p.phy) * .002 - (behind ? .22 : 0) + (o.spr ? .1 : this.humanOf(o) ? .02 : 0) - (o.skill > 0 ? .9 : 0) + (hard ? .14 : 0) - (o.shield ? .2 : 0); c *= T.human ? 1 : T.ai.tkl;
    if (rand() < c) { this.stat(p, 'tack'); p.m.tk++; p.m.r += .12; this.last = p; if (sl || rand() < .45) { this.owner = null; const a = p.h + (rand() - .5) * 1.2, v = 5 + rand() * 5; Object.assign(b, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand() * 1.5, cur: 0 }); this.kick = { id: this.kick.id + 1, by: p, to: null, off: new Set(), t: this.t }; this.predict(); o.cd = .55; if (sl) { o.stun = .7; o.st = 'fall'; o.stT = .7; } } else { o.cd = .6; this.give(p); } this.poss = p.team; this.on('tackle', p, o); return true; }
    const fp = this.rules.fouls && !this.humanOf(p) ? (sl ? .2 : .025) + (behind ? .05 : 0) : (sl ? .42 : .1) + (behind ? .28 : 0) + (hard ? .17 : 0); /* players nobody controls tackle cleanly */ if (rand() < fp) { o.stun = 1.3; o.st = 'fall'; o.stT = 1.3; if (this.rules.fouls) this.foul(p, o, sl, behind); else { this.owner = null; b.vx = o.vx * .5; b.vz = o.vz * .5; this.predict(); this.on('hit', o); } return true; }
    if (!o.skill) { const keep = o.dri * .7 + o.phy * .3, a = Math.atan2(o.z - p.z, o.x - p.x); const kn = this.humanOf(o) && !o.spr ? .9 : 1.8; o.vx += Math.cos(a) * kn; o.vz += Math.sin(a) * kn; o.slow = Math.max(o.slow || 0, keep > 76 ? .1 : keep > 66 ? .2 : .35); o.wob = .6; if (keep < 66 && rand() < .4) { this.owner = null; o.cd = .25; Object.assign(b, { vx: o.vx * 1.2 + (rand() - .5) * 4, vz: o.vz * 1.2 + (rand() - .5) * 4, vy: .4, cur: 0 }); this.kick = { id: this.kick.id + 1, by: o, to: null, off: new Set(), t: this.t }; this.predict(); } }
    if (!sl) { p.stun = this.humanOf(p) ? .36 : this.humanOf(o) ? .32 : .28; p.st = 'run'; } return false; }
  // A sharp change of direction with the ball. Defenders who are close and committed get caught on the wrong foot.
  // Better dribblers do it more often, a sprint makes it harder, and cutting again and again stops working.
  cut(p, a) { const v = hyp(p.vx, p.vz); if (v < 2.6 || p.cutT > 0 || Math.abs(angDiff(a, Math.atan2(p.vz, p.vx))) < 1) return; p.cutN = this.t - (p.cutAt ?? -9) < 1.6 ? (p.cutN || 0) + 1 : 0; p.cutAt = this.t; p.cutT = .4; p.tq = 1; /* a touch to take it the new way */
    const [D, q] = this.nearOpp(p); if (!q || q.gk || this.humanOf(q) || q.stun > 0 || D > 3.4 || this.t - (p.got ?? -9) < .7) return; /* turning as the pass arrives fools nobody */
    const cl = -((q.vx - p.vx) * (q.x - p.x) + (q.vz - p.vz) * (q.z - p.z)) / (D || 1), c = (.36 + (p.dri - q.def) * .013 + clamp(cl * .05, 0, .2) - (p.spr ? .22 : 0) + (p.ps.has('tech') ? .06 : 0)) * .62 ** p.cutN / (this.T(q.team).ai.tkl || 1); if (rand() < clamp(c, .05, .92)) { q.off = .58 + clamp((p.dri - 60) * .008, 0, .28); p.burst = .8; q.tcd = Math.max(q.tcd, q.off + .1); } }
  foul(p, o, sl, behind) {
    const T = this.T(p.team), d = T.dir, inBox = d * o.x < -36 && Math.abs(o.z) < 20.2; T.st.foul++; p.m.r -= .15; let card = null; const u = this.T(o.team).dir * o.x, dogso = u > 28 && Math.abs(o.z) < 16 && !this.side(p.team).some(q => q !== p && !q.gk && d * q.x < d * o.x - 1);
    if (this.rules.cards) { const r = rand(); if ((sl && behind && r < .12) || (dogso && !inBox && r < .7)) card = 'red'; else if (r < (sl ? .38 : .1) + (behind ? .12 : 0) || dogso) card = 'yellow'; if (card === 'yellow') { p.yel++; T.st.yel++; p.m.r -= .3; if (p.yel > 1) card = 'second'; } if (card === 'red' || card === 'second') { T.st.red++; p.m.r -= 1.5; p.m.red = 1; } }
    this.on('whistle', 1); this.on('foul', { p, o, card, pen: inBox }); this.owner = null; this.ball.vx *= .2; this.ball.vz *= .2; this.dead(inBox ? 'penalty' : 'freekick', o.team, o.x, o.z, card ? 2.3 : 1.5);
    if (card === 'red' || card === 'second') { p.on = false; if (p.gk) { const s = this.side(p.team).sort((a, b) => a.slot.x - b.slot.x)[0]; if (s) s.gk = true; } } }
  hit(p) { if (p.tcd > 0 || p.stun > 0) return; p.tcd = .8; p.st = 'punch'; p.stT = .35; let m = null, bd = 2.1; for (const o of this.ps) if (o.on && o.team !== p.team && o.stun <= 0) { const d = hyp(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; m = o; } } if (!m) return; const a = Math.atan2(m.z - p.z, m.x - p.x); p.h = a; m.stun = 2.4; m.st = 'fall'; m.stT = 2.4; m.vx = Math.cos(a) * 6; m.vz = Math.sin(a) * 6; if (this.owner === m) { this.owner = null; this.held = 0; Object.assign(this.ball, { vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, vy: 2 }); this.predict(); } this.on('hit', m); }
  powerups(dt) { this.orbT -= dt; if (this.orbT <= 0 && this.orbs.length < 3) { this.orbT = 7; this.orbs.push({ k: ['turbo', 'ice', 'rocket', 'giant'][Math.floor(rand() * 4)], x: (rand() - .5) * 80, z: (rand() - .5) * 54 }); }
    this.orbs = this.orbs.filter(o => { const p = this.ps.find(p => p.on && p.stun <= 0 && hyp(p.x - o.x, p.z - o.z) < 1.5); if (!p) return true; const T = this.T(o.k === 'ice' ? 1 - p.team : p.team); T.fx[o.k] = o.k === 'ice' ? 4 : 10; this.on('orb', { k: o.k, p }); return false; }); }

  // ---------- team brain ----------
  home(p, att, still) { // resting spot in team space, before duties
    const T = this.T(p.team), d = T.dir, bu = d * this.ball.x, bw = d * this.ball.z, s = p.slot;
    if (p.gk) return this.gkSpot(p, bu, bw); const c = clamp(bu * .62 + (att ? 7 : -9) + T.ment * 4.5, -27, 24), L = att ? 46 : 33; let u = c + (s.x - .53) * L, w = s.z * (att ? 29 : 21) + bw * (att ? .14 : .3);
    if (s.x < .3) u = Math.min(u, att ? 14 + (Math.abs(s.z) > .6 ? 22 : 0) : bu - 3 < -30 ? -38 : 8); if (att && bu > 22 && s.x > .6) u = Math.max(u, 34 + (s.x - .6) * 30); if (att && bu > 25 && s.x > .8) w *= .62;
    return [clamp(u, -46, 47), clamp(w, -31.5, 31.5)]; }
  gkSpot(p, bu, bw) { const dx = bu + HX, dist = hyp(dx, bw), o = this.owner; let out = clamp(dist * .1, .8, 5.5) + (bu > 5 ? 6 : 0); if (dist < 12) out = Math.min(out + 1, dist * .5); const a = Math.atan2(bw, dx || .1); return [-HX + Math.max(.6, Math.cos(a) * out), clamp(Math.sin(a) * out, -3.2, 3.2)]; }
  predict() { const b = { ...this.ball }; this.pred = []; this.predT = .2; const dt = .1; for (let i = 0; i < 30; i++) { this.phys(b, dt); this.pred.push({ x: b.x, y: b.y, z: b.z }); } }
  intercept(p) { const v = this.spd(p, true); for (let i = 0; i < this.pred.length; i++) { const q = this.pred[i]; if (q.y < 2.2 && hyp(p.x - q.x, p.z - q.z) < v * (i + 1) * .1 * .92 + .5) return [i * .1, q]; } const q = this.pred[this.pred.length - 1] || this.ball; return [3 + hyp(p.x - q.x, p.z - q.z) / v, q]; }
  pressers(dt) {
    this.predT -= dt; if (!this.owner && this.predT <= 0) this.predict(); this.pT = (this.pT || 0) - dt; if (this.pT > 0) return; this.pT = .12;
    for (const T of this.teams) { T.chase = T.second = T.pr = null; const o = this.owner, L = this.side(T.i).filter(p => !p.gk && p.stun <= 0); if (this.phase !== 'play') continue;
      if (!o && this.kick.pass && this.kick.by.team !== T.i && !T.human && this.T(1 - T.i).human && this.t - this.kick.t < [.42, .34, .26, .2, .14][this.o.diff ?? 2] * (this.kick.high ? 2 : 1)) continue; /* it takes a moment to read a pass */
      if (!o) { L.forEach(p => p._i = this.intercept(p)); L.sort((a, b) => a._i[0] - b._i[0]); T.chase = this.kick.to && this.kick.to.team === T.i && this.kick.to.on && !this.kick.to.stun ? this.kick.to : L[0]; if (T.chase && !T.chase._i) T.chase._i = this.intercept(T.chase); }
      else if (o.team !== T.i) { const d = T.dir, sc = p => hyp(p.x - o.x, p.z - o.z) + (d * p.x > d * o.x ? 3 : 0); L.sort((a, b) => sc(a) - sc(b)); T.chase = L[0]; T.second = L[1]; T.pr = T.human && this.humans.some(h => h.team === T.i && h.in && h.in.P) ? L.find(p => !this.humanOf(p)) : null; } }
  }
  think(p, dt) {
    const T = this.T(p.team), d = T.dir, b = this.ball, o = this.owner, bu = d * b.x, bw = d * b.z, att = this.poss === p.team; let [u, w] = this.home(p, att); p.spr = false;
    if (p.gk) return this.gkThink(p, u, w, dt);
    if (T.chase === p && !o) { const q = (p._i || this.intercept(p))[1]; p.tx = q.x; p.tz = q.z; p.spr = true; if (this.kick.to === p && this.kick.high && this.t - this.kick.t < 1) { p.tx = this.pred.length ? this.landing().x : q.x; p.tz = this.landing().z; } return; }
    if (p.cn && this.cnr && this.cornerOn() && !(o && o.team !== p.team && this.phase === 'play' && (T.chase === p || T.second === p || T.pr === p))) { const [x, z] = this.cornerSpot(p); p.tx = x; p.tz = z; if (this.phase === 'play' && p.team === this.cnr.team && !o) { const l = this.landing(); p.tx = lerp(p.tx, l.x, .6); p.tz = lerp(p.tz, l.z, .6); } p.spr = hyp(p.x - p.tx, p.z - p.tz) > 1.6; return; }
    if (this.phase === 'play' && o && o.team !== p.team) {
      const gu = -HX, ou = d * o.x, ow = d * o.z, hs = T.human && this.humans.find(h => h.team === p.team), far = !hs || !hs.sel || hyp(hs.sel.x - o.x, hs.sel.z - o.z) > 6, humanPress = T.human && !far && ou > -22 && (this.o.diff ?? 2) > 1 ? .4 : 1;
      if (T.pr === p) { const l = hyp(gu - ou, -ow) || 1, dst = hyp(p.x - o.x, p.z - o.z), ld = Math.min(1, dst / 9); const g1 = this.handsOff(p.team) ? 2.2 : .8; u = ou + d * o.vx * ld + (gu - ou) / l * g1; w = ow + d * o.vz * ld - ow / l * g1; p.spr = dst > g1 + .6; if (g1 < 1 && dst < 1.8 && p.tcd <= 0 && !this.held && rand() < .12) this.tackle(p); } /* the player asked a team mate to press */
      else if (T.chase === p) { const dst = hyp(p.x - o.x, p.z - o.z), l = hyp(gu - ou, -ow) || 1, help = this.handsOff(p.team) && far && ou < -8, gap = help ? 1.4 : this.handsOff(p.team) ? 2.7 : (humanPress < 1 ? 2.8 : dst < 3 ? .8 : 2) - (T.press > 1 ? .5 : 0); u = ou + d * o.vx * .25 + (gu - ou) / l * gap; w = ow + d * o.vz * .25 - ow / l * gap; p.spr = dst > 2.4 || o.spr; if (help && dst < 1.7 && p.tcd <= 0 && !this.held && rand() < .07) this.tackle(p); else if (this.handsOff(p.team)) { if (dst < 1 && p.tcd <= 0 && !this.held && Math.abs(angDiff(o.h, Math.atan2(p.z - o.z, p.x - o.x))) < .7 && rand() < .3) this.tackle(p); /* the dribbler ran straight into him */ } else if (humanPress === 1 && dst < 1.9 && p.tcd <= 0 && !this.held && rand() < (this.smart(p.team) ? .19 : .16) * T.ai.tkl * this.open(p, o) * (T.press ? 1 : .6)) { const back = this.rules.fouls && Math.cos(angDiff(Math.atan2(o.z - p.z, o.x - p.x), o.h)) > .55; if ((d * o.x < -30 && rand() < .5) || (back && rand() < .7)) {} else if (rand() < .04 && dst > 1.2 && !back) this.slide(p, {}, false); else this.tackle(p); } }
      else if (T.second === p && (T.press > 0 || ou < -15)) { const l = hyp(gu - ou, -ow) || 1; const cv = !T.human && this.humanOf(o) && ou < -14 ? 3.3 : 5.5; /* double up on a dribbler near goal */ if (cv < 5 && p.tcd <= 0 && !(p.stun > 0) && !this.held && hyp(p.x - o.x, p.z - o.z) < 1.8 && rand() < .15 * T.ai.tkl * this.open(p, o)) this.tackle(p); u = ou + (gu - ou) / l * cv; w = ow - ow / l * cv + (p.slot.z > ow / HZ ? 2 : -2); p.spr = hyp(d * p.x - u, d * p.z - w) > 6; if (T.human && !this.handsOff(p.team) && p.tcd <= 0 && !this.held && hyp(p.x - o.x, p.z - o.z) < 1.8 && rand() < [.12, .1, .06, .03, .02][this.o.diff ?? 2]) this.tackle(p); }
      else { let m = null, bd = 13; for (const q of this.ps) if (q.on && q.team !== p.team && !q.gk && q !== o) { const qu = d * q.x, qw = d * q.z, dd = hyp(qu - u, qw - w) - (qu < -25 ? 3 : 0); if (dd < bd) { bd = dd; m = [qu, qw]; } } if (m) { const l = hyp(gu - m[0], -m[1]) || 1, k = clamp((m[0] < -22 ? .8 : .28) * (T.human ? .85 : T.ai.mark), 0, .95); u = lerp(u, m[0] + (gu - m[0]) / l * 1.6, k); w = lerp(w, m[1] - m[1] / l * 1.6, k); } p.spr = hyp(d * p.x - u, d * p.z - w) > 7; } }
    else if (att && this.phase === 'play') { const line = this.offLine(p.team);
      if (p.run > 0 && p.asked && d * (p.x - p.r0) > 22) p.run = 0; if (p.run > 0) { const held = o && d * p.x > Math.max(line, bu) - 2.5; u = Math.min(47, d * p.x + 12); w = d * p.z * (d * p.x > 30 ? .8 : .95) + d * (p.rc || 0) * (held ? 7 : this.kick.pass && !o ? 1 : 3.5) * clamp(.3 + d * (p.x - (p.r0 ?? p.x)) / 11, .3, 1); p.spr = true; if (o && d * p.x > Math.max(line, bu) - .4 && !this.kick.pass) u = Math.max(line, bu) - .6; if (o) u = Math.min(u, Math.max(line, bu) + (this.rules.offside ? -.3 : 9)); }
      else { if (o && o !== p && p.slot.x > (bu > 15 ? .42 : .55) && rand() < (bu > 12 ? .12 : .06) * (this.smart(p.team) ? 1.4 : 1) && bu > -25 && line - d * p.x < 16) this.go(p, 1.8 + rand()); const dd = hyp(p.x - b.x, p.z - b.z); if (o && dd < 7) { const l = dd || 1; u = d * p.x + d * (p.x - b.x) / l * 5; w = d * p.z + d * (p.z - b.z) / l * 5; } if (this.rules.offside) u = Math.min(u, Math.max(line, bu, 0) - .8); if (T.human && o && o !== p && dd > 7 && dd < 28) [u, w] = this.show(p, u, w); p.spr = hyp(d * p.x - u, d * p.z - w) > (T.human && dd < 28 ? 5 : 9); } }
    p.tx = d * clamp(u, -51, 50); p.tz = d * clamp(w, -33, 33); }
  show(p, u, w) { // steps out from behind a defender so that the player on the ball can pass
    const b = this.ball, d = this.T(p.team).dir; let best = [u, w], bs = -1e9; for (const [a, c] of [[0, 0], [0, 3.5], [0, -3.5], [-3, 2.5], [-3, -2.5], [2.5, 3], [2.5, -3], [0, 6.5], [0, -6.5]]) { const x = d * (u + a), z = d * (w + c); if (Math.abs(z) > HZ - 1.5) continue; let n = 6; for (const o of this.ps) if (o.on && o.team !== p.team) n = Math.min(n, hyp(o.x - x, o.z - z)); const s = clamp(this.lane(p.team, b.x, b.z, x, z), -1, 2.5) * 1.5 + n * .7 - hyp(a, c) * .16 - hyp(x - p.x, z - p.z) * .08; if (s > bs) { bs = s; best = [u + a, w + c]; } } return best; }
  landing() { for (const q of this.pred) if (q.y < 1.9 && q !== this.pred[0]) return q; return this.pred[this.pred.length - 1] || this.ball; }
  gkRush(p) { // the player holds the keeper button: off the line, towards the ball or into its path
    const T = this.T(p.team), d = T.dir, b = this.ball, o = this.owner, bu = d * b.x; p.spr = true; p.rushT = this.t;
    if (bu > -18) { const a = Math.atan2(d * b.z, bu + HX); p.tx = d * (-HX + Math.cos(a) * 15); p.tz = d * Math.sin(a) * 15; if (hyp(p.x - p.tx, p.z - p.tz) < 1) p.spr = false; return; }
    if (!o) { const q = this.intercept(p)[1]; p.tx = q.x; p.tz = q.z; return; }
    p.tx = b.x - d * .3; p.tz = b.z * .96; if (hyp(b.x - p.x, b.z - p.z) < 1.7 && p.tcd <= 0 && !(bu < -37 && Math.abs(b.z) < 19)) this.tackle(p); /* outside the box: feet only */
  }
  gkThink(p, u, w) {
    const T = this.T(p.team), d = T.dir, b = this.ball, o = this.owner; p.tx = d * u; p.tz = d * w; const bd = hyp(b.x - p.x, b.z - p.z), inBox = d * b.x < -37 && Math.abs(b.z) < 19, hr = this.humans.some(h => h.team === p.team && h.rush);
    if (this.phase !== 'play' || o === p) return; if (hr && !(this.kick.shot && !o) && !(o && o.team === p.team)) { this.gkRush(p); if (!o || !inBox) return; } if (!o && inBox && !this.kick.shot) { const me = this.intercept(p)[0]; let op = 9; for (const q of this.ps) if (q.on && q.team !== p.team && q.stun <= 0) op = Math.min(op, this.intercept(q)[0]); if (me < op - .05 && me < 2) { const q = this.intercept(p)[1]; p.tx = q.x; p.tz = q.z; p.spr = true; } }
    if (o && o.team !== p.team && (d * o.x < -30 || hr)) { const cover = this.side(p.team).some(q => q !== p && d * q.x < d * o.x && hyp(q.x - o.x, q.z - o.z) < 5); if ((hr || (!cover && bd < 13)) && d * o.x < -20) { p.tx = b.x - d * .4; p.tz = b.z * .92; p.spr = true; if (bd < 1.7 && p.tcd <= 0 && inBox) { p.tcd = .9; const g = p.gr + (T.human ? 0 : T.ai.gk); if (rand() < .36 + (g - o.dri) * .006 - (o.skill > 0 ? .3 : 0)) { this.give(p); this.held = .01; p.m.sv++; } else { p.stun = .7; p.st = 'fall'; p.stT = .7; } } } } }

  pick(p, dg, d) { const g = this.keeper(1 - p.team), out = HX - Math.abs(g.x), r = rand(); return out > 5 && dg > 9 && hyp(g.x - p.x, g.z - p.z) > 2.5 && r < .3 ? 'chip' : dg > 12 && dg < 22 && r < .35 ? 'fin' : dg < 16 && r > .8 ? 'low' : ''; }
  onBall(p, dt) { // AI in possession
    const T = this.T(p.team), d = T.dir, b = this.ball, A = T.human ? NEUTRAL : T.ai, u = d * p.x, w = d * p.z, dg = hyp(HX - u, w), [od, op] = this.nearOpp(p); p.th -= dt; p.hold = (p.hold || 0) + dt; if (p.sk) return;
    if (this.held) { if (p.st === 'dive' || p.st === 'up') return; this.held += dt; p.tx = p.x; p.tz = p.z; const hu = this.humanOf(p); if (this.held > (T.human ? 2.6 : 1.4)) { const q = this.passOpt(p, 30, true); q && rand() < .6 ? this.pass(p, q.q, 'g') : this.lob(p, null, .7); } return; }
    if (p.th > 0) { return; } p.th = A.think * (.7 + rand() * .6);
    const ang = Math.atan2(GW - w, HX - u) - Math.atan2(-GW - w, HX - u); const blk = this.lane(p.team, b.x, b.z, d * HX, 0); let sh = 0; if (dg < 28 && ang > .17) sh = clamp((ang - .12) * 1.3 + (28 - dg) * .045, 0, 1) * (blk < .5 ? .45 : 1) * (dg > 19 ? .75 * (p.sho / 75) : 1); if (dg < 10 && ang > .5) sh = .95;
    if (p.gk) sh = 0; const hum = this.humans.find(h => h.team === p.team && h.lock); if (rand() < sh) return this.shoot(p, { pow: .3 + rand() * .38 + (dg > 18 ? .12 : 0), type: this.pick(p, dg, d) });
    if (Math.abs(w) > 15 && u > 34 && rand() < .55 && this.side(p.team).some(q => q !== p && d * q.x > 34 && Math.abs(q.z) < 13)) return this.cross(p, rand());
    const line = this.offLine(p.team); if (u > -22 && line < 41 && line - u < 22 && od > 1.3 && p.hold > .35 && rand() < (this.smart(p.team) ? .42 : .32)) { let tb = null, ts = .45; for (const q of this.side(p.team)) { if (q === p || q.slot.x < .55 || this.offside(q) || line - d * q.x > 7 || d * q.x < u - 2) continue; const ex = q.x + d * 9, ez = q.z * .9; let ln = 9; for (const e of this.ps) if (e.on && !e.gk && e.team !== p.team) { const [q1, t] = segDist(e.x, e.z, b.x, b.z, ex, ez); if (t > .05) ln = Math.min(ln, q1 - .7); } const s = ln + (d * q.vx > 2 ? .6 : 0); if (s > ts) { ts = s; tb = q; } } if (tb) return this.pass(p, tb, 't', .3 + rand() * .3); }
    const pres = od < 3.2; if (u < -32 && od < 2 && rand() < .5) return this.clear(p); const opt = this.passOpt(p, 38);
    if (opt && (p.hold > (u > 14 ? 1.1 : .7) || od < 1.7) && (opt.s > (od < 2 ? 2 : pres ? (this.smart(p.team) ? 4 : 5.2) - p.hold * 1.2 : 9.5 - p.hold * 1.1) || (p.gk))) { const thr = opt.q.run > 0 || (opt.q.slot.x > .55 && rand() < .28); return this.pass(p, opt.q, thr && d * (opt.q.x - p.x) > -2 && opt.q.x * d < 40 ? 't' : 'g', .3); }
    let ba = d > 0 ? 0 : Math.PI, bs = -1e9; const goalA = Math.atan2(-p.z * (u > 20 ? 1 : .2), d * HX - p.x); for (let k = -4; k < 5; k++) { const a = goalA + k * .42, fx = p.x + Math.cos(a) * 6, fz = p.z + Math.sin(a) * 6; if (Math.abs(fz) > HZ - 1 || Math.abs(fx) > HX - 1) continue; const s = Math.min(8, this.nearOpp(p, fx, fz)[0]) * 1.1 + Math.min(5, this.nearOpp(p, p.x + Math.cos(a) * 3, p.z + Math.sin(a) * 3)[0]) - Math.abs(k) * 1.5; if (s > bs) { bs = s; ba = a; } }
    p.tx = p.x + Math.cos(ba) * 9; p.tz = p.z + Math.sin(ba) * 9; p.spr = od > 4 || (u > 15 && od > 2.2); if (od < 1.9 && rand() < (p.dri - 58) * .005) this.skillMove(p, { x: Math.cos(ba), z: Math.sin(ba) }, true, p.dri > 80 && u > 5 && rand() < .3 ? 2 : 1); }
  passOpt(p, max, safe) { const T = this.T(p.team), d = T.dir, b = this.ball; let best = null, bs = -1e9; for (const q of this.side(p.team)) { if (q === p || (q.gk && d * p.x > -20)) continue; const di = hyp(q.x - b.x, q.z - b.z); if (di < 4 || di > max || this.offside(q)) continue; const ln = this.lane(p.team, b.x, b.z, q.x + q.vx * .5, q.z + q.vz * .5); if (ln < 1.05) continue; const op = Math.min(8, this.nearOpp(q)[0]), prog = d * (q.x - p.x), s = Math.min(4, ln) * 1.1 + op * .4 + prog * (safe ? .05 : prog < 0 ? .22 : .27) - di * .05 + (d * q.x > 30 ? 4 : 0) - (q.gk ? 3 : 0) + rand() * 2.2 * (T.human ? 1 : T.ai.err) + (this.humans.some(h => h.lock === q) ? 1.5 : 0); if (s > bs) { bs = s; best = q; } } return best && { q: best, s: bs }; }

  // ---------- movement ----------
  move(p, dt) {
    p.cd -= dt; p.tcd -= dt; p.scd -= dt; if (p.off > 0) p.off -= dt; if (p.cutT > 0) p.cutT -= dt; if (p.burst > 0) p.burst -= dt; if (p.slow > 0) p.slow -= dt; if (p.sk) this.runSkill(p, dt); if (p.skill > 0) p.skill -= dt; if (p.run > 0) p.run -= dt; if (p.stT > 0) { p.stT -= dt; if (p.stT <= 0) { if (p.st === 'slide') p.stun = .35; if (p.st === 'dive') { p.st = 'up'; p.stT = p.dT = this.owner === p ? .75 : .5; p.vz *= .3; } else p.st = 'run'; p.sl = false; p.y = 0; } }
    if (p.stun > 0) { p.stun -= dt; const f = Math.exp(-5 * dt); p.vx *= f; p.vz *= f; p.x += p.vx * dt; p.z += p.vz * dt; return this.keepIn(p); }
    if (p.st === 'dive') { const r = p.stT - LAND; if (r < 0) p.vz *= Math.exp(-5 * dt); p.x += p.vx * dt; p.z += p.vz * dt; p.y = r > 0 ? p.dy * Math.sin(Math.PI / 2 * clamp(1 - r / (p.dT - LAND), 0, 1)) : Math.max(0, p.dy * (1 - (r / LAND) ** 2)); return this.keepIn(p); }
    if (p.st === 'up') { const f = Math.exp(-7 * dt); p.vx *= f; p.vz *= f; p.x += p.vx * dt; p.z += p.vz * dt; return this.keepIn(p); }
    if (p.st === 'slide') { const f = Math.exp(-1.5 * dt); p.vx *= f; p.vz *= f; p.x += p.vx * dt; p.z += p.vz * dt; const o = this.owner, b = this.ball; if (p.sl && hyp(p.x + Math.cos(p.h) * .6 - b.x, p.z + Math.sin(p.h) * .6 - b.z) < 1.15 && b.y < .8) { p.sl = false; if (o && o.team !== p.team && !this.held) this.duel(p, o, 1, p.hard); else if (!o) { b.vx = Math.cos(p.h) * 9; b.vz = Math.sin(p.h) * 9; this.last = p; this.kick = { id: this.kick.id + 1, by: p, to: null, off: new Set(), t: this.t }; this.predict(); } } return this.keepIn(p); }
    if (p.st === 'jump') p.y = Math.max(0, .55 * Math.sin(Math.PI * clamp(1 - p.stT / .5, 0, 1)));
    if (this.phase === 'set' && this.sp.tk === p) return;
    const h = this.humanOf(p), has = this.owner === p; let wx, wz, sp;
    p.shield = false;
    if (h && this.phase !== 'dead' && !(this.held && has) && !(this.phase === 'set' && p.gk)) { const i = h.in, m = Math.min(1, hyp(i.x, i.z)); p.spr = !!i.S && m > .3 && p.fit > 3;
      const ko = this.kick.set === 'kickoff' && this.kick.to === p; /* the first pass always finds its man, whichever way the stick is held */
      if ((m < .25 && !(this.kick.set === 'corner' && i.M && hyp(this.ball.x - p.x, this.ball.z - p.z) > 4) || ko || this.meet(p, h, m)) && !has && !this.owner && (this.kick.to === p || this.T(p.team).chase === p) && this.phase === 'play') { const q = m > .4 && this.kick.pass ? this.meetAt(p, i) : this.intercept(p)[1]; const D = hyp(q.x - p.x, q.z - p.z); sp = D > .3 ? this.spd(p, D > 3) : 0; wx = (q.x - p.x) / (D || 1) * sp; wz = (q.z - p.z) / (D || 1) * sp; }
      else { const a = Math.atan2(i.z, i.x); sp = m < .25 ? 0 : this.spd(p, p.spr) * (p.spr ? 1 : Math.max(.55, m)); const opp = this.owner && this.owner.team !== p.team ? this.owner : null; if (opp && i.G) { /* contain: stay goal-side of the ball carrier */ const gx = -this.T(p.team).dir * HX, l = hyp(gx - opp.x, opp.z) || 1, tx = opp.x + (gx - opp.x) / l * 2.1 + opp.vx * .25 - p.x, tz = opp.z - opp.z / l * 2.1 + opp.vz * .25 - p.z, dt2 = hyp(tx, tz); p.jock = dt2 < 4; sp = Math.min(this.spd(p, dt2 > 4 || p.spr) * (p.jock ? .92 : 1), dt2 * 5); wx = tx / (dt2 || 1) * sp; wz = tz / (dt2 || 1) * sp; } else {
        if (has && i.M && !h.ch && !h.wind && this.phase === 'play' && m > .25 && !p.spr) { if (i.F) { p.shield = true; sp *= .55; } else if (i.E && !i.Q) sp *= 1.14; } else if (has && i.M && i.F && !h.ch && !h.wind) p.shield = true;
        if (opp && (i.M ? i.F : i.E)) { sp = m < .25 ? 0 : this.spd(p, p.spr) * (p.spr ? .82 : .92) * (p.ps.has('jock') ? 1.05 : 1); p.jock = true; } else p.jock = false; if (has && m > .4 && !p.shield && !p.sk && !h.ch && !h.wind && this.phase === 'play') this.cut(p, a); wx = Math.cos(a) * sp; wz = Math.sin(a) * sp; } } }
    else { if (has && this.phase === 'play') { if (h && this.held) { this.held += dt; if (this.held > 5) this.lob(p, null, .7); } else this.onBall(p, dt); } else { p.hold = 0; p.th -= dt; if (this.phase === 'dead' && this.next[0] !== 'half') { p.tx = p.x + p.vx * .3; p.tz = p.z + p.vz * .3; p.th = 0; } else if (p.wall) { p.tx = p.x; p.tz = p.z; } else if (this.phase === 'set' && (this.sp.type === 'penalty' || this.sp.type === 'kickoff')) { p.tx = p.x; p.tz = p.z; } else if (p.th <= 0) { p.th = .1 + rand() * .08; this.think(p, dt); } }
      const dx = p.tx - p.x, dz = p.tz - p.z, D = hyp(dx, dz); sp = D < .25 ? 0 : Math.min(this.spd(p, p.spr), D * 3); if (p.gk && !p.spr) sp = Math.min(sp, 4.6); wx = dx / (D || 1) * sp; wz = dz / (D || 1) * sp; }
    if (this.phase === 'set' && p.team !== this.sp.team && !p.gk) { const b = this.ball, r = this.sp.type === 'throwin' ? 3 : 9.15, D = hyp(p.x - b.x, p.z - b.z); if (D < r && !p.wall) { wx = (p.x - b.x) / (D || 1) * 3; wz = (p.z - b.z) / (D || 1) * 3; } }
    if (has) { const q = .9 + p.dri * (h ? .0008 : .0007) + (p.ps.has('rapid') ? .02 : 0); sp *= h && p.spr ? p.burst > 0 ? .98 : .935 : .93; wx *= q; wz *= q; } if (p.wob > 0) p.wob -= dt; const ac = (p.sk ? 2 : has ? h ? (p.spr ? 8 : 10.5) + p.dri * .075 + (h.ch ? -4 : p.cutT > .1 || p.burst > 0 ? 6 : 0) : 7 + p.dri * .05 : p.off > 0 ? 6 : 11 + p.pac * .03) * dt, ex = wx - p.vx, ez = wz - p.vz, e = hyp(ex, ez); const v0 = hyp(p.vx, p.vz), grip = (1.6 - Math.max(0, v0 - 5) * (has && h && !p.spr ? .05 : .13)) * (p.ac ? v0 < 4.5 ? 1 + p.ac * .16 : 1 - p.ac * .1 : 1) * (p.ps.has('quick') && v0 < 6 ? 1.12 : 1) * (has && p.ps.has('tech') ? 1.12 : 1); /* fast players need longer to turn or stop */ if (e <= ac * grip) { p.vx = wx; p.vz = wz; } else { p.vx += ex / e * ac * grip; p.vz += ez / e * ac * grip; }
    p.x += p.vx * dt; p.z += p.vz * dt; const v = hyp(p.vx, p.vz); if (p.jock || (p.gk && !has && !p.spr && this.phase !== 'dead')) { p.h += clamp(angDiff(Math.atan2(this.ball.z - p.z, this.ball.x - p.x), p.h), -9 * dt, 9 * dt); } else if (p.shield && has && !p.sk && this.nearOpp(p)[0] < 2.6) { const q = this.nearOpp(p)[1]; p.h += clamp(angDiff(Math.atan2(p.z - q.z, p.x - q.x), p.h), -7 * dt, 7 * dt); } /* body between the ball and the defender */ else if (v > .6 && p.act <= 0 && !p.sk) p.h += clamp(angDiff(Math.atan2(p.vz, p.vx), p.h), -11 * dt, 11 * dt); else if (v <= .6 && !has && this.phase !== 'dead') p.h += clamp(angDiff(Math.atan2(this.ball.z - p.z, this.ball.x - p.x), p.h), -5 * dt, 5 * dt); if (p.act > 0) p.act -= dt;
    const mins = dt * 45 / this.half; p.fit = clamp(p.fit - mins * (v > 6.6 ? .85 : v > 3 ? .33 : .12) * (1.35 - p.phy / 160), 1, 100); this.keepIn(p); }
  // A player waiting for a pass keeps going to the ball until the stick is let go and pushed again, so holding it down never loses the pass.
  meet(p, h, m) { const k = this.kick; if (k.to !== p || !k.pass || this.owner || k.by.team !== p.team) return false; if (h.mid !== k.id) { h.mid = k.id; h.free = false; } if (m < .25) h.free = true; return !h.free || hyp(this.ball.x - p.x, this.ball.z - p.z) < 5; }
  meetAt(p, i) { const v = this.spd(p, true), L = this.pred, l = hyp(i.x, i.z) || 1; let best = null, bs = -1e9; for (let n = 0; n < L.length; n++) { const q = L[n], D = hyp(p.x - q.x, p.z - q.z); if (q.y > 1.9 || Math.abs(q.z) > HZ - .6 || Math.abs(q.x) > HX - .6 || D > v * (n + 1) * .1 * .92 + .5) continue; let safe = 9; for (const o of this.ps) if (o.on && o.team !== p.team && o.stun <= 0) safe = Math.min(safe, (hyp(o.x - q.x, o.z - q.z) - .9) / 7 - n * .1); const s = Math.min(safe, .3) * 14 + ((q.x - p.x) * i.x + (q.z - p.z) * i.z) / l * .55 - n * .22; if (s > bs) { bs = s; best = q; } } return best || this.intercept(p)[1]; } // which point on its path: safe first, then the way the stick points
  keepIn(p) { const mx = this.rules.walls ? HX + (Math.abs(p.z) < GW - .3 ? .1 : -.4) : HX + 1.6, mz = this.rules.walls ? HZ - .4 : HZ + 1.2; p.x = clamp(p.x, -mx, mx); p.z = clamp(p.z, -mz, mz); }
  dodge(p) { const h = this.humanOf(p); return !!(h && h.in && h.in.M && h.in.E); } // slipping through the crowd at a corner
  separate() { const L = this.ps; for (let i = 0; i < L.length; i++) { const p = L[i]; if (!p.on) continue; for (let j = i + 1; j < L.length; j++) { const q = L[j]; if (!q.on) continue; const dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz; if (d2 < .49 && d2 > 1e-6 && p.st !== 'slide' && q.st !== 'slide' && p.st !== 'dive' && q.st !== 'dive') { if (this.kick.set === 'corner' && !this.owner && (this.dodge(p) || this.dodge(q))) continue; const d = Math.sqrt(d2), k = (.7 - d) / d / 2, own = p.team !== q.team && (this.owner === p || this.owner === q), sh = own ? clamp((q.phy - p.phy) * .012 + (q.ps.has('strong') ? .15 : 0) - (p.ps.has('strong') ? .15 : 0), -.6, .6) : 0; const lp = this.phase === 'set' && this.sp.tk === p, lq = this.phase === 'set' && this.sp.tk === q; if (!lp) { p.x -= dx * k * (1 + sh); p.z -= dz * k * (1 + sh); } if (!lq) { q.x += dx * k * (1 - sh); q.z += dz * k * (1 - sh); } } } } }

  // ---------- ball ----------
  phys(b, dt) { b.vy -= this.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz += b.cur * dt; if (b.y > this.br + .05 && !b.lob) { const q = Math.exp(-.035 * dt); b.vx *= q; b.vz *= q; } if (b.y < this.br) { b.y = this.br; b.vy = b.vy < -1.1 ? -b.vy * (this.rules.big ? .72 : .55) : 0; b.cur *= .5; const s = hyp(b.vx, b.vz), n = Math.max(0, s - (.42 * s + 1.1) * dt); if (s > 0) { b.vx *= n / s; b.vz *= n / s; } } }
  moveBall(dt) {
    const b = this.ball, o = this.owner; if (this.phase === 'set') return; const ox = b.x, oz = b.z, oy = b.y;
    if (o) { if (this.held) return this.gkHold(o, dt);
      if (o.sk) { o.ba = null; this.skillBall(o, b, dt); if (this.phase === 'play') this.bounds(b, ox, oy, oz); return; } /* a trick over the line is a goal too */ /* one touch per stride: the ball runs on ahead and the player catches it up. Touches get longer at a sprint and shorter for a better dribbler */
      const v = hyp(o.vx, o.vz), run = v > 6.6, cad = .78 + .175 * v; if (o.ba == null || hyp(b.x - o.x, b.z - o.z) > 2.2) { o.ba = o.h; o.tq = 1; } o.tq = (o.tq || 0) + dt * cad * (run ? 1 : 2); if (o.tq >= 1) { o.tq = 0; o.tl = v < 1.2 ? 0 : run ? clamp(1.42 - o.dri * .0085, .55, 1.1) * (.85 + rand() * .3) : .3 + clamp((75 - o.dri) * .006, -.08, .15); if (v > 1.2) this.taps = (this.taps || 0) + 1; }
      o.ba += clamp(angDiff(o.h, o.ba), -1, 1) * (1 - Math.exp(-(o.tq < .2 ? 26 : run ? 7 : 14) * dt)); const r = .5 + o.tl * Math.sin(Math.PI * Math.pow(o.tq, .72)), tx = o.x + Math.cos(o.ba) * r + o.vx * dt, tz = o.z + Math.sin(o.ba) * r + o.vz * dt, k = 1 - Math.exp(-20 * dt); b.vx = (tx - b.x) * k / dt; b.vz = (tz - b.z) * k / dt; b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.y = Math.max(this.br, b.y - 6 * dt); }
    else { this.phys(b, dt); if (!this.inNet) this.frame(b, ox, oy, oz); if (this.phase === 'play') this.keeperReact(dt); }
    if (this.inNet) { const s = sgn(b.x); b.x = s * clamp(Math.abs(b.x), HX + .2, HX + 1.75); b.z = clamp(b.z, -GW + .2, GW - .2); if (b.y > GH - .2) { b.y = GH - .2; b.vy = 0; } b.vx *= .9; b.vz *= .93; if (this.phase !== 'dead') this.inNet = false; return; }
    if (this.phase === 'play' || (this.phase === 'dead' && !o)) this.bounds(b, ox, oy, oz); }
  skillBall(o, b, dt) { // where the ball sits during each move
    const s = o.sk, t = clamp(s.t / s.dur, 0, 1), c = Math.cos(o.h), n = Math.sin(o.h); let f = .6, l = 0, y = this.br;
    if (s.k === 'rainbow') { f = t < .25 ? lerp(.35, -.35, t / .25) : lerp(-.35, .9, (t - .25) / .75) + Math.sin((t - .25) / .75 * Math.PI) * .9; y = t < .25 ? this.br : this.br + Math.sin(clamp((t - .25) / .7, 0, 1) * Math.PI) * 2.7; }
    if (s.k === 'roulette' || s.k === 'tornado') { const a = t * Math.PI * 2 * s.side; f = .15 + Math.cos(a) * .4; l = Math.sin(a) * .4; if (s.k === 'tornado') y += Math.sin(t * Math.PI) * .45; }
    if (s.k === 'elastico') { f = .55; l = -s.side * Math.sin(t * Math.PI * 1.5) * .55; } if (s.k === 'feint') { f = .55; l = -s.side * Math.sin(t * Math.PI) * .12; } if (s.k === 'ballroll') { f = .45; l = s.side * Math.sin(t * Math.PI) * .4; } if (s.k === 'fakeshot') f = t < .5 ? .55 : lerp(.3, .6, (t - .5) * 2); if (s.k === 'turnspin') { const a = Math.sin(t * Math.PI) * 1.4 * s.side; f = .15 + Math.cos(a) * .4; l = Math.sin(a) * .4; } if (s.k === 'heelflick') f = t < .45 ? lerp(.5, -.25, t / .45) : lerp(-.25, .85, (t - .45) / .55); if (s.k === 'flickover') { f = .5 + Math.sin(t * Math.PI) * .9; y += Math.sin(t * Math.PI) * 1.7; } if (s.k === 'dragback') f = lerp(-.5, .6, t); if (s.k === 'stepover') f = .55 + t * .2;
    const tx = o.x + c * f - n * l, tz = o.z + n * f + c * l, k = 1 - Math.exp(-26 * dt); b.vx = (tx - b.x) * k / dt; b.vz = (tz - b.z) * k / dt; b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.y += (Math.max(this.br, y) - b.y) * k; b.vy = 0; }
  frame(b, ox, oy, oz) { for (const s of [-1, 1]) { const gx = s * HX; if (Math.abs(b.x - gx) > 1.6) continue; const r = this.br + .07; for (const pz of [-GW, GW]) { const dx = b.x - gx, dz = b.z - pz, d = hyp(dx, dz); if (d < r && b.y < GH) { const nx = dx / (d || 1), nz = dz / (d || 1), vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vz -= 1.7 * vn * nz; b.x = gx + nx * r; b.z = pz + nz * r; this.on('post'); this.predict(); } } }
      const dx = b.x - gx, dy = b.y - GH, d = hyp(dx, dy); if (d < r && Math.abs(b.z) < GW) { const nx = dx / (d || 1), ny = dy / (d || 1), vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vy -= 1.7 * vn * ny; b.x = gx + nx * r; b.y = GH + ny * r; this.on('post'); this.predict(); } } } }
  bounds(b, ox, oy, oz) {
    const ax = Math.abs(b.x), s = sgn(b.x), lim = HX + this.br; if (this.phase === 'dead') { if (ax > HX + 7) b.vx = 0; if (Math.abs(b.z) > HZ + 5) b.vz = 0; return; }
    const o = this.owner, run = o && !this.held && (this.T(o.team).dir === s || (this.humanOf(o) && !o.gk)); /* carried over the line at a player's feet */
    if (ax > lim && (!o || run) && Math.abs(ox) <= lim) { const f = (lim - Math.abs(ox)) / (ax - Math.abs(ox) || 1), z = lerp(oz, b.z, f), y = run && o.sk ? this.br : lerp(oy, b.y, f); if (Math.abs(z) < GW && y < GH) { if (run) { this.last = o; this.kick = { id: this.kick.id + 1, by: o, to: null, off: new Set(), t: this.t }; } return this.goal(this.teams[0].dir === s ? 0 : 1); } }
    if (this.rules.walls && this.period < 5) { if (ax > HX - .1 && !(Math.abs(b.z) < GW && b.y < GH)) { b.x = s * (HX - .12); b.vx *= -.75; this.on('wall'); this.predict(); } if (Math.abs(b.z) > HZ - .1) { b.z = sgn(b.z) * (HZ - .12); b.vz *= -.75; this.on('wall'); this.predict(); } return; }
    if (ax > lim + (this.owner ? .5 : 0)) { if (this.period === 5) return this.penDone(false); const def = this.teams[0].dir === s ? 1 : 0, lt = this.last ? this.last.team : def; if (this.kick.shot && !this.kick.res && this.kick.by.team !== def) { this.kick.res = 'off'; this.on('miss', this.kick); } this.owner = null; if (lt === def) { this.T(1 - def).st.corn++; this.on('corner', 1 - def); this.dead('corner', 1 - def, b.x, b.z); } else this.dead('goalkick', def, b.x, b.z); return; }
    if (Math.abs(b.z) > HZ + this.br + (this.owner ? .4 : 0)) { if (this.period === 5) return this.penDone(false); const t = 1 - (this.last ? this.last.team : 0); this.owner = null; this.dead('throwin', t, b.x, b.z, .9); } }
  goal(t) {
    this.inNet = true; const k = this.kick; if (this.period === 5) { this.penDone(t === k.by.team); return; } const l = this.last && this.last.team === t ? this.last : k.by && k.by.team === t ? k.by : null, og = !l; const sc = og ? this.last || k.by : l; const pts = this.rules.long2 && k.shot && k.dist > 20 ? 2 : 1; this.score[t] += pts;
    let as = null; if (!og) { sc.m.g++; sc.m.r += 1.1; as = this.assist && this.assist.team === t && this.assist !== sc && this.t - this.assistT < 12 ? this.assist : null; if (as) { as.m.as++; as.m.r += .7; } } else sc.m.r -= .8; const g = { t, p: sc, og, as, min: Math.min(Math.floor(this.clock) + 1, 120), pts, pen: k.pen, type: k.shot && !og && k.by === sc ? k.type : '' }; this.goals.push(g);
    if (k.shot && !k.on) this.T(t).st.on++; this.side(1 - t).forEach(p => { if (p.gk || p.slot.x < .3) p.m.r -= .18; }); sc.st = 'celebrate'; sc.stT = 3; this.owner = null; this.on('goal', g); this.phase = 'dead'; this.next = ['kickoff', 1 - t, 0, 0]; this.deadT = 3.2; if (!og) for (const p of this.side(t)) if (!p.gk) { p.tx = sc.x; p.tz = sc.z; } }
  // ---------- goalkeepers ----------
  // One roll of the dice decides each shot, before the keeper moves, so a beaten keeper is seen to be late, short or
  // too high, and a save is made with the hands (or a foot) where the ball really is. p.az and p.ay are where the hands are going.
  gkLift(y) { return clamp(.22 + y * .5, .25, 1.3); } // how high the hips are when the hands meet a ball at this height
  gkGap(y) { return clamp(Math.sqrt(Math.max(.2, 1.56 - (y - this.gkLift(y)) ** 2)), .5, 1.25); } // from the hips to the hands, sideways, at full stretch
  gkOdds(g, k, sp, rem, far0) { const T = this.T(g.team), gr = g.gr + (T.human ? -Math.min(0, FT.DIFF[this.o.diff ?? 2].gk) * .7 : T.ai.gk), chip = k.shot && k.type === 'chip', rush = this.t - (g.rushT ?? -9) < .8;
    return clamp(.355 + gr * .0052 - (sp - 20) * .013 - far0 * .035 - Math.max(0, rem - 1.3) * .3 - (k.dist < 8 ? .1 : 0) + (k.shot ? Math.min(.7, (k.far || 0) * .034) : 0) + (k.pen ? .1 : 0) + (T.fx.giant > 0 ? .3 : 0) + (g.ps.has('far') ? .02 : 0) - (k.type === 'low' || k.type === 'fin' ? .05 : 0) + (!chip && rush ? .2 : 0), .12, .97); }
  keeperReact(dt) {
    const b = this.ball, k = this.kick; if (!k.by) return;
    for (const T of this.teams) {
      const g = this.keeper(T.i), s = -T.dir, gx = s * (HX - .1); if (!g || g.stun > 0) continue; if (!k.shot) this.gkReady(g, s); if (b.vx * s < 5 || Math.abs(gx - b.x) > 40) continue;
      const tg = (gx - b.x) / b.vx; if (tg > 1.6 || tg < 0) continue; const gz = b.z + b.vz * tg + .5 * b.cur * tg * tg; if (Math.abs(gz) > GW + 1.2) continue;
      const big = T.fx.giant > 0 ? 1.8 : 1, hu = this.humanOf(g), gr = g.gr + (T.human ? -Math.min(0, FT.DIFF[this.o.diff ?? 2].gk) * .7 : T.ai.gk), rt = .3 - gr * .0015 - (k.hu && !k.far ? .085 : 0), sp = hyp(b.vx, b.vy, b.vz);
      const at = x => { const t = Math.max(.02, (x - b.x) / b.vx); return { t, z: b.z + b.vz * t + .5 * b.cur * t * t, y: Math.max(.1, b.y + b.vy * t - this.g * t * t / 2) }; }, c0 = at(g.x - s * .3), dz = c0.z - g.z, a = Math.abs(dz);
      if (g.st !== 'dive' && g.st !== 'foot' && this.t - k.t > rt) {
        if (k.pen) { if (!g.pd) { const guess = hu && hu.pen != null ? hu.pen : rand() < .42 + gr * .002 ? sgn(k.z) : [-1, 0, 1][Math.floor(rand() * 3)]; g.pd = 1; if (guess) this.dive(g, guess * 2.6, clamp(k.y, .2, 1.8), .6, k, sp, dz); else this.ready(g, 0, k.y, .5, 'claim'); } }
        else if (c0.y > 3) { /* well over: he watches it go */ }
        else if (a > .55 && c0.t < .62) { if (c0.t < .3 && a < 1.15 && c0.y < .75 && sp > 17) this.ready(g, dz, c0.y, c0.t, 'foot', k, sp); else this.dive(g, clamp(dz, -3.4, 3.4), c0.y, Math.max(.32, c0.t), k, sp, dz); }
        else { g.z += clamp(dz, -5.2 * dt, 5.2 * dt); if (c0.t < .34 && g.st !== 'claim') this.ready(g, dz, c0.y, c0.t, 'claim', k, sp); } }
      else if (g.st === 'dive' && !g.beat && g.stT > LAND && k.id === g.dk && sgn(dz) === g.dd) { g.az = c0.z; g.ay = Math.min(c0.y, 2.75); } // the eyes stay on the ball
      const chip = k.shot && k.type === 'chip', dive = g.st === 'dive', out = clamp((HX - Math.abs(g.x) - 1) / 4, 0, 1); /* near the line a keeper has time to jump for a chip; off it, the ball goes over */
      const reach = ((dive ? 1.8 : g.st === 'foot' ? 1.2 : .62) + (k.shot ? Math.min(.5, (k.far || 0) * .03) : 0) + (chip ? .8 * (1 - out) : out > .3 && this.t - (g.rushT ?? -9) < .8 ? .95 : 0)) * big, sd = (g.x - b.x) * s, rem = Math.abs(b.z - g.z), top = (2.5 + (k.shot && k.far ? Math.min(.45, k.far * .05) : 0) + (chip ? 1.1 - out * 2.1 : 0)) * big;
      if (!(sd < .75 && sd > -.75 && sd - Math.abs(b.vx) * dt < .3) || rem > reach || b.y > top || g.cd > 0 || k.gkTry === k.id || dive && sgn(b.z - g.z) !== g.dd && rem > .5) continue;
      k.gkTry = k.id; const from = dive ? g.d0 : rem, c = this.gkOdds(g, k, sp, rem, from); if (this.gkLuck(k) >= c) { g.cd = .5; continue; }
      this.gkSave(g, k, s, sp, from, c); return; } }
  gkLuck(k) { if (k.luckId !== k.id) { k.luckId = k.id; k.luck = rand(); } return k.luck; }
  gkSave(g, k, s, sp, from, c) { // what the keeper does with it: hold it, tip it over, push it round the post or beat it away
    const b = this.ball, dive = g.st === 'dive', foot = g.st === 'foot', hi = b.y, out = sgn(b.z - g.z || rand() - .5); this.last = g; g.beat = false; g.az = b.z; g.ay = b.y; if (!dive && !foot) { g.st = 'claim'; g.stT = Math.max(g.stT, .2); }
    let how = foot ? 'foot' : '', vx, vz, vy; const hold = foot ? 0 : clamp(1.42 - sp * .033 - (dive ? .1 + from * .11 : 0) - (hi > 2.1 ? .2 : 0) + (g.gr - 75) * .006, .03, .94);
    if (!how && rand() < hold) how = 'catch';
    else { const wall = HX - Math.abs(b.x);
      if (!foot && hi > 1.45 && rand() < .8) { const v = 5 + rand() * 3, t = (wall + .2) / v, up = (GH + .55 - hi) / t + this.g * t / 2; if (up < 9.5) { how = 'tip'; vx = s * v; vy = Math.max(up, 2.5); vz = b.vz * .25 + out * rand() * 1.5; } } /* over the bar */
      if (!how || foot) { if (!foot && rand() < .6 || foot && rand() < .3) { const v = 6 + rand() * 4, need = (GW + .7 - Math.abs(b.z)) * v / Math.max(.2, wall); if (need < 15 && out * b.z > 0) { how = foot ? 'foot' : 'post'; vx = s * v; vz = sgn(b.z) * Math.max(4 + rand() * 6, need); vy = .8 + rand() * 2.2; } } /* round the post, never into the net */
        if (vx == null) { how = how || 'parry'; vx = -s * (3.5 + rand() * 6); vz = out * (4 + rand() * 7); vy = foot ? .5 + rand() * 3.5 : 1 + rand() * (hi > 1.2 ? 3.4 : 2.2); } } }
    if (k.shot && !k.res) { k.res = 'save'; this.stat(g, 'save'); if (!k.on) this.T(k.by.team).st.on++; g.m.sv++; g.m.r += .35; this.on('save', { p: g, k, how, big: k.on && (k.pen || c < (how === 'catch' ? .56 : .68) || dive && from > 2 || how === 'tip' && from > .8 || k.dist < 8) ? 1 : 0 }); }
    if (how === 'catch') { if (this.period === 5) { this.penDone(false); if (this.phase !== 'play') return; } g.cz = b.z - g.z; g.cy = b.y; this.give(g); this.held = .01; return; }
    b.vx = vx; b.vz = vz; b.vy = vy; b.cur = 0; g.cd = .7; if (this.period === 5) return this.penDone(false); this.kick = { id: k.id + 1, by: g, to: null, off: new Set(), t: this.t }; this.predict(); }
  dive(g, dz, y, T, k, sp, real = dz) { // hips to the ball, hands to the ball; the ground comes LAND seconds after the hands get there
    const a = Math.abs(dz), d = sgn(dz), gap = this.gkGap(y), vm = 7.4 + g.gr * .025; g.st = 'dive'; g.stT = g.dT = T + LAND; g.d0 = Math.abs(real); g.dk = this.kick.id; g.dd = d; const go = clamp((a - gap) / T, -.3, vm); g.vz = d * go; g.vx = 0; g.dy = clamp(this.gkLift(y) - .35, 0, .95); g.az = g.z + dz; g.ay = Math.min(y, 2.75); g.beat = false;
    if (k && k.shot) { const rem = a - go * T, wrong = sgn(real) !== d; if (!wrong && this.gkLuck(k) >= this.gkOdds(g, k, sp, rem, a)) { g.beat = true; const u = rand(); if (y < .7 && u < .4) g.ay = y + .4 + rand() * .3; /* over the top of it */ else { const short = .3 + rand() * .35; g.az -= d * short; g.vz = d * Math.max(-.3, go - short / T); g.ay = Math.max(.15, y - (y > 1.2 ? .25 : 0)); } } } }
  ready(g, dz, y, t, st, k, sp) { // on the feet: hands behind the ball, a jump for a high one, a foot for a low one struck from close in
    g.st = st; g.h = Math.atan2(this.ball.z - g.z, this.ball.x - g.x); g.stT = g.dT = Math.max(.05, t) + .2; g.dd = sgn(dz || 1); g.az = g.z + clamp(dz, -1.1, 1.1); g.ay = y; g.beat = false; if (k && k.shot && this.gkLuck(k) >= this.gkOdds(g, k, sp, Math.abs(dz), Math.abs(dz))) { g.beat = true; if (st === 'foot') g.az -= sgn(dz) * .4; else g.ay = y > 1.3 ? y - .4 : y < .5 ? y + .45 : y + (rand() < .5 ? .4 : -.4); } }
  gkReady(g, s) { // a cross or a loose ball dropping near the keeper: the hands go up to it before it arrives
    const b = this.ball, k = this.kick; if (this.owner || g.st !== 'run' || g.cd > 0 || b.x * s < 36 || Math.abs(b.z) > 20 || k.by && k.by.team === g.team && k.pass && !k.high) return; const rx = b.x - g.x, rz = b.z - g.z, wx = b.vx - g.vx, wz = b.vz - g.vz, v2 = wx * wx + wz * wz, t = v2 < 1 ? 0 : clamp(-(rx * wx + rz * wz) / v2, 0, .4), y = b.y + b.vy * t - this.g * t * t / 2; if (hyp(rx + wx * t, rz + wz * t) > 1.05 || y > 2.9 || t <= 0) return; this.ready(g, b.z + b.vz * t - g.z, Math.max(.13, y), t, 'claim'); }
  gkHold(o, dt) { // the ball in a keeper's hands: down with him, then in to the chest as he gets up
    const b = this.ball, s = sgn(o.x), c = Math.cos(o.h), n = Math.sin(o.h); let x = o.x + c * .3, y = 1.13, z = o.z + n * .3, k = 1 - Math.exp(-11 * dt);
    if (o.st === 'dive') { const w = clamp((LAND - o.stT) / LAND, 0, 1); x = o.x - s * .22; z = o.z + o.cz; y = lerp(o.cy, .17, w * w); k = 1 - Math.exp(-30 * dt); } else if (o.st === 'up') { const t = clamp(1 - o.stT / o.dT, 0, 1), q = t * t * (3 - 2 * t); x = o.x - s * .3; z = o.z + (o.cz || 0) * Math.max(0, 1 - q * 1.5); y = lerp(.17, 1.1, q); k = 1 - Math.exp(-20 * dt); }
    b.x += (x - b.x) * k; b.y += (y - b.y) * k; b.z += (z - b.z) * k; b.vx = b.vz = b.vy = 0; }
  give(p) { // p takes possession
    const k = this.kick; if (k.by && k.by.team === p.team && k.by !== p) { if (k.pass && !k.done) { this.stat(k.by, 'comp'); k.by.m.pc++; } this.assist = k.by; this.assistT = this.t; } else if (!k.by || k.by.team !== p.team) this.assist = null; k.done = true; this.owner = p; this.last = p; this.poss = p.team; this.held = 0; p.th = .12 + rand() * .25; p.hold = 0; p.ba = null; p.got = this.t; this.ball.cur = 0; p.pd = 0; const h = this.humanOf(p); this.kick.to = null; k.shot = false;
    for (const q of this.humans) if (q.team === p.team && !q.lock && q.sel !== p && !(p.gk && 0)) { q.sel = p; q.ch = null; if (q.buf && q.buf.t < .1) q.buf = null; }
    const hu = this.humanOf(p); if (hu && hu.buf) { const f = hu.buf; hu.buf = null; if (this.phase === 'play') this.act(p, f.k, f.pow, hu.in, hyp(hu.in.x, hu.in.z) > .3, f.ty, f.m); } }
  touches(dt) {
    const b = this.ball; if (this.owner) return; const k = this.kick, sp = hyp(b.vx, b.vz); let best = null, bd = 9; for (const p of this.ps) { if (!p.on || p.stun > 0 || p.cd > 0 || p.st === 'slide' || p.st === 'dive') continue; const d = hyp(p.x - b.x, p.z - b.z), r = (k.to === p ? 1.15 : k.by && k.by.team !== p.team ? (this.isSel(p) ? 1.2 : this.handsOff(p.team) ? .86 : .97) + (p.ps.has('cut') ? .12 : 0) : .95) + (this.rules.big ? .25 : 0); if (d < r && b.y < (p.gk ? 2.9 : 2.65) && d < bd) { bd = d; best = p; } } if (!best) return; const p = best;
    const T = this.T(p.team), d = T.dir, u = d * b.x, w = d * b.z, mine = k.by && k.by.team === p.team;
    if (k.off.has(p) && mine) { T.st.off++; this.on('offside', p); this.on('whistle', 1); return this.dead('freekick', 1 - p.team, p.x, p.z, 1.6); }
    if (p.gk && u < -36 && Math.abs(w) < 20 && !(mine && k.pass && !k.high)) { if (k.shot && p.tried === k.id) return; p.tried = k.id; if (sp > 16 && k.shot) return; p.cz = b.z - p.z; p.cy = b.y; if (p.st !== 'up') { if (p.st !== 'claim') { p.st = 'claim'; p.dT = .2; p.az = b.z; p.ay = b.y; } p.stT = Math.max(.2, Math.min(p.stT, .3)); } this.give(p); this.held = .01; if (!mine && k.shot && !k.res) { k.res = 'save'; p.m.sv++; p.m.r += .2; this.stat(p, 'save'); } this.on('catch', p); return; }
    if (p.tried === k.id && !(k.to === p)) { if (this.t - (p.trT || 0) < .45) return; } p.tried = k.id; p.trT = this.t;
    if (b.y > 1.05 && b.y < 2 && mine && k.pass && !(p.gk) && this.humanOf(p) && !this.humanOf(p).buf && this.nearOpp(p)[0] > 1.3) return this.give(p); /* chest it down */
    if (b.y > 1.05) { p.st = 'jump'; p.stT = .5; // aerial
      const riv = this.nearOpp(p); if (riv[0] < 1.4 && riv[1].cd <= 0 && b.y > 1.4) { const o = riv[1]; if (rand() < .5 + (o.phy - p.phy) * .008) { p.cd = .5; o.st = 'jump'; o.stT = .5; return this.header(o); } riv[1].cd = .4; } return this.header(p); }
    if (!mine && sp > 13) { const c = (k.shot ? .5 : (this.isSel(p) ? .3 : .2) + p.def * .0045 + (p.ps.has('cut') ? .1 : 0)) - (sp - 13) * .02; if (rand() > c) return; if (k.shot || sp > 21) { this.last = p; b.vx = -b.vx * .25 + (rand() - .5) * 6; b.vz = b.vz * .3 + (rand() - .5) * 9; b.vy = rand() * 4; p.cd = .3; k.shot = false; this.kick = { id: k.id + 1, by: p, to: null, off: new Set(), t: this.t }; this.predict(); this.on('block', p); return; } }
    if (sp > 15 && rand() < (sp - 15) * .035 * (1.35 - p.dri / 100) * (k.to === p ? this.humanOf(p) ? .2 : .5 : 1)) { b.vx *= .4; b.vz *= .4; this.last = p; p.cd = .12; this.predict(); return; }
    this.give(p); }
  header(p) {
    const b = this.ball, T = this.T(p.team), d = T.dir, u = d * b.x, w = d * b.z, h = this.humanOf(p), f = h && h.buf, k = this.kick; if (k.off.has(p) && k.by.team === p.team) { T.st.off++; this.on('offside', p); this.on('whistle', 1); return this.dead('freekick', 1 - p.team, p.x, p.z, 1.6); }
    if (k.by && k.by.team === p.team && k.pass && !k.done) { this.stat(k.by, 'comp'); k.by.m.pc++; k.done = true; this.assist = k.by; this.assistT = this.t; } this.last = p; this.poss = p.team; this.on('head', p);
    if (h) h.buf = null; if (f ? f.k === 'B' : (u > 38 && Math.abs(w) < 13 && !(h && b.y < 1.5))) return this.shoot(p, { clean: rand() < .3 + p.phy * .004 + (p.ps.has('head') ? .15 : 0) - (this.nearOpp(p)[0] < 1.5 ? .22 : 0) + (f ? .08 : 0), head: b.y > 1.3 && !(f && f.ty === 'flair'), air: b.y > .9, type: f ? f.ty : '', pow: f ? f.pow : .2 + rand() * .3, z: f && Math.abs(h.in.z) > .3 ? sgn(h.in.z) * 2.7 : null });
    if (f || (!h && b.y > 1.4 && u > -30)) { const q = f ? this.aimPass(p, hyp(h.in.x, h.in.z) > .3 ? Math.atan2(h.in.z, h.in.x) : p.h, .2, 'A') : this.passOpt(p, 16)?.q; if (q) { const di = hyp(q.x - b.x, q.z - b.z), tm = di / 11; const kk = this.launch(p, (q.x - b.x) / tm, clamp((-b.y) / tm + this.g * tm / 2, -4, 4), (q.z - b.z) / tm, 0, q); if (kk) { kk.pass = true; this.stat(p, 'pass'); p.m.pa++; } return; } }
    if (u < -30 && Math.abs(w) < 20 && !h) { const a = Math.atan2(d * (w > 0 ? 1 : -1) * (6 + rand() * 8), d * 16); this.launch(p, Math.cos(a) * 13, 5, Math.sin(a) * 13); return; }
    b.vx = p.vx * .7 + d * .5; b.vz = p.vz * .7; b.vy = -1; b.cur = 0; p.cd = 0; if (b.y < 1.6) { b.y = .9; this.give(p); } else { this.kick = { id: k.id + 1, by: p, to: p, off: new Set(), t: this.t }; b.y = Math.min(b.y, 1.5); b.vy = -2.5; p.cd = .22; this.predict(); } }

  sub(team, p, src) { const T = this.T(team), i = T.bench.findIndex(q => q.id === src.id); if (i < 0 || T.subs >= 5 || !p.on) return false; T.bench.splice(i, 1); T.subs++; const n = this.mk({ p: src, slot: p.slot }, team, p.k); n.x = p.x; n.z = p.z; n.h = p.h; n.gk = p.gk; n.sub = true; (this.offs = this.offs || []).push(p); this.ps[this.ps.indexOf(p)] = n; if (this.owner === p) this.owner = n; if (this.sp && this.sp.tk === p) this.sp.tk = n; if (this.last === p) this.last = n; if (this.kick.to === p) this.kick.to = null; this.humans.forEach(h => { if (h.sel === p) h.sel = n; }); this.on('sub', { on: n, off: p }); return true; }
  setForm(team, fm, list) { const s = FT.FORMS[fm]; this.T(team).fm = fm; const L = this.ps.filter(p => p.team === team); L.forEach((p, i) => { const e = (list || L.map((q, j) => j))[i]; p.slot = s[e]; }); }
  all() { return this.ps.concat(this.offs || []); }
  snap() { const b = this.ball; return { b: [b.x, b.y, b.z], p: this.ps.map(p => [p.x, p.z, p.h, hyp(p.vx, p.vz), p.st, p.stT, p.y, p.on ? 1 : 0, p.dd || 0, p.jock ? 1 : 0, p.sk ? FT.SKILLK.indexOf(p.sk.k) + 1 : 0, p.sk ? p.sk.t / p.sk.dur : 0, p.sk ? p.sk.side : 1, ...(p.gk ? [p.az || 0, p.ay || 0, this.held && this.owner === p ? 1 : 0] : [])]) }; }
}
FT.Match = Match;
}
