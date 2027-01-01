// Skill replays cut like television: a plan of cameras for each kind of move, time slowing down at the key touch, a soft background, and the defender who was beaten.
{
const FT = globalThis.FT, { clamp } = FT, S = Math.sin, C = Math.cos, PI = Math.PI, T3 = globalThis.THREE, R = FT.Renderer.prototype, L = FT.Live.prototype, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, t) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }, bump = (t, a, b) => t <= a || t >= b ? 0 : S((t - a) / (b - a) * PI);

// ---------- the defender ----------
// trip: sent the wrong way, down on one hand, then up again. Otherwise a lunge towards where the ball was going.
const act = R.act; R.act = function (m, q) {
  if (q[4] !== 'trip') { m.tside = 0; return act.call(this, m, q); }
  if (!m.tside) m.tside = (m.hy || 0) > 0 ? 1 : -1; const t = clamp(1 - q[5] / 1.05, 0, 1), d = m.tside, go = ss(0, .22, t), sit = ss(.16, .42, t) * (1 - ss(.68, 1, t)), e = go * (1 - ss(.72, 1, t)), A = d > 0 ? m.lR : m.lL, O = d > 0 ? m.lL : m.lR, a = d > 0 ? m.aR : m.aL, o = d > 0 ? m.aL : m.aR;
  A[0].rotation.set(-d * lerp(.75, .5, sit) * e, 0, lerp(.25, 1.32, sit) * e); A[1].rotation.z = -lerp(.25, .5, sit) * e - .15; O[0].rotation.set(d * .1 * e, 0, lerp(.5, 1.62, sit) * e); O[1].rotation.z = -lerp(1, 2.05, sit) * e - .15;
  m.B.rotation.set(d * lerp(.28, .38, sit) * e, d * .35 * e, lerp(-.05, .38, sit) * e); m.B.position.y = 0; m.T.rotation.set(-d * .2 * e, -d * .5 * e, -.3 * sit); a[0].rotation.set(-d * lerp(.9, .55, sit) * e, 0, -.55 * sit); a[1].rotation.z = .25; o[0].rotation.set(d * 1.25 * e, 0, .5 * e); o[1].rotation.z = .6;
  this.plant(m); m.B.position.y -= .04 * sit; };
const pose = R.pose; R.pose = function (m, q, dt, giant, ball) {
  pose.call(this, m, q, dt, giant, ball); const w = m.bite = lerp(m.bite || 0, q[7] && q[4] === 'run' && !q[10] ? m.biteTo || 0 : 0, clamp(dt * 13, 0, 1)); if (w < .03 || !q[7]) return; const d = m.biteS || 1, A = d > 0 ? m.lR : m.lL, O = d > 0 ? m.lL : m.lR, mix = (j, x, y, z) => { const r = j.rotation; r.set(lerp(r.x, x, w), lerp(r.y, y, w), lerp(r.z, z, w)); };
  mix(A[0], -d * .62, 0, .3); mix(A[1], 0, 0, -.45); mix(O[0], d * .22, 0, .25); mix(O[1], 0, 0, -.95); mix(m.B, d * .26, d * .2, -.14); mix(m.T, -d * .12, -d * .35, -.22); mix(m.aL[0], .95, 0, .25); mix(m.aR[0], -.95, 0, .25); mix(m.aL[1], 0, 0, .6); mix(m.aR[1], 0, 0, .6); const y = m.B.position.y; this.plant(m); m.B.position.y = lerp(y, m.B.position.y, w); };
const draw = R.draw; R.draw = function (f, dt, o = {}) {
  this.dof = 0; const n = this.men.length; for (let i = 0; i < n; i++) if (this.men[i]) this.men[i].biteTo = 0;
  f.p.forEach((q, i) => { if (!q[10] || !q[7]) return; const k = near(f, i), d = k >= 0 && f.p[k]; if (!d || d[15] !== undefined || Math.hypot(d[0] - q[0], d[1] - q[1]) > 3 || !this.men[k]) return; const h = d[2], m = this.men[k], z = -(q[0] - d[0]) * S(h) + (q[1] - d[1]) * C(h); if (m.bite < .05 || !m.bite) m.biteS = z > 0 ? -1 : 1; m.biteTo = bump(q[11], .12, 1.15); });
  return draw.call(this, f, dt, o); };
const near = (f, i) => { let b = -1, bd = 4; const t = i >= 22 ? -1 : i < 11 ? 0 : 1, q = f.p[i]; f.p.forEach((w, j) => { if (j === i || !w[7] || j >= 22 || (j < 11 ? 0 : 1) === t) return; const d = Math.hypot(w[0] - q[0], w[1] - q[1]); if (d < bd) { bd = d; b = j; } }); return b; };

// ---------- the plan ----------
// 13 by the feet, 14 in front, 15 swinging behind, 16 over the defender's shoulder, 17 flying round the player, 18 the player's face, 19 on the grass behind the defender, 20 low and looking up, 21 from above, 22 the beaten defender
const KIND = { roulette: 'spin', tornado: 'spin', three: 'spin', flairoul: 'spin', turnspin: 'spin', fourtouch: 'spin', rainbow: 'air', flickover: 'air', heelflick: 'air', nutmeg: 'meg', bridge: 'meg' };
const ramp = (k, lo, hi, w = 7) => i => lerp(lo, hi, ss(1, w, Math.abs(i - k)));
L.skillCuts = function (s, g, lead, q, sk) {
  const K = FT.SKILLS[q.k], kd = KIND[q.k] || 'turn', k = sk.k, v = this.reelV = ((this.reelV ?? Math.floor(Math.random() * 3)) + 1) % 3, who = sk.d >= 0; if (lead) return [[kd === 'air' ? 20 : kd === 'spin' ? 17 : 13, s - 4, g + 6, ramp(k, .22, .6)]];
  const end = []; if (sk.trip) end.push([22, k + 2, k + 30, .62]); if (sk.hero) end.push([18, g + 6, g + 30, .6]);
  const plan = (...c) => [...(sk.trip ? c.slice(0, 2) : c), ...end], open = who && v !== 1 ? [16, s - 21, s, .85] : [14, s - 22, s + 3, .85], feet = [13, s - 3, g + 4, ramp(k, .13, .5)], orbit = [17, k - 5, k + 5, .2];
  if (K.tier === 1 && q.k !== 'chop' && q.k !== 'roulette') return [feet, ...end.slice(0, 1)];
  if (kd === 'spin') return plan(open, [17, s - 1, g + 1, ramp(k, .17, .4, 10)], [v ? 13 : 21, s - 2, g + 5, .45]);
  if (kd === 'air') return plan(open, [20, s - 2, g + 4, ramp(s + (g - s) * .5, .17, .5, 10)], [v ? 21 : 15, s - 2, g + 8, .6]);
  if (kd === 'meg') return plan(open, [19, s - 4, g + 1, ramp(k, .15, .5)], [v ? 21 : 13, s - 2, g + 5, .45]);
  return plan(open, feet, v === 2 ? [15, s - 2, g + 12, .55] : orbit); };

const TAIL = 44;
L.skillCine = function (q, lead) {
  const B = this.buf, base = (this.fN || 0) - B.length, a = q.n - q.len - 26 - base, e = Math.min(B.length, q.n + TAIL - base); if (a < 0 || e - a < q.len + 30) return null; const f = B.slice(a, e), s = 25, g = 25 + q.len, p0 = f[0].p[q.p], p1 = f[s].p[q.p]; if (!p0 || !p1) return null; let ux = p1[0] - p0[0], uz = p1[1] - p0[1], l = Math.hypot(ux, uz); if (l < .5) { ux = C(p1[2]); uz = S(p1[2]); l = 1; } const u = [ux / l, uz / l], K = FT.SKILLS[q.k], k = s + Math.round(q.len * (K.late || .45)), m = f[Math.min(f.length - 1, k)];
  const room = d => Math.min(...m.p.map((w, i) => i === q.p || !w[7] ? 99 : Math.hypot(w[0] - m.p[q.p][0] + u[1] * d * 2.5, w[1] - m.p[q.p][1] - u[0] * d * 2.5))), sd = room(1) > room(-1) ? 1 : -1, d = near(m, q.p), last = f[Math.min(f.length - 1, g + 24)], lb = last.b, lp = last.p[q.p], mid = f[Math.min(f.length - 1, g + 4)].p[q.p]; let hx = lp[0] - mid[0], hz = lp[1] - mid[1], hl = Math.hypot(hx, hz); if (hl < .6) { hx = C(lp[2]); hz = S(lp[2]); hl = 1; }
  const sk = { p: q.p, s, e: g, k, u, sd, d, v: [hx / hl, hz / hl], trip: d >= 0 && f.some((w, i) => i >= s && w.p[d][4] === 'trip'), hero: f.length > g + 16 && Math.hypot(lb[0] - lp[0], lb[2] - lp[1]) < 2.4 && lp[4] !== 'fall' };
  const cuts = this.skillCuts(s, g, lead, q, sk).map(c => [c[0], Math.max(0, c[1]), Math.min(f.length - 2, c[2]), c[3]]).filter(c => c[2] - c[1] > 5); if (!cuts.length) return null; return { t: 0, f, gs: Math.sign(u[0]) || 1, cn: { k: s, g, p: q.p, at: [p1[0], p1[1]], gz: 0, u, v: u, cuts, c: 0, i: cuts[0][1], sk } }; };
L.skillClip = function () { const q = this.skn; if (!q || this.fN < q.n + TAIL - 2) return; this.skn = null; const old = this.skc; if (old && old.q.big && !q.big && old.t < 25) return; const r = this.skillCine(q); if (r) this.skc = { r, q, t: 0 }; };
const seen = L.skillSeen; L.skillSeen = function (d) { const was = this.skn; seen.call(this, d); if (!d.ok || this.ff || this.guest || !this.cfg.rep || !d.beat) return; const s = FT.SKILLS[d.k], big = d.tier === 2 || d.k === 'chop'; if (big) { this.skn.big = 1; return; } if (was && was.big) return; this.skn = { n: this.fN || 0, len: Math.round(s.dur * 30), p: this.m.ps.indexOf(d.p), t: d.p.team, k: d.k, name: FT.short(d.p.name) }; };
// a replay waits for the next stoppage, up to three quarters of a minute
L.skillDue = function (dt) { const c = this.skc, m = this.m; if (!c || this.rep || this.star != null || this.invOn || this.intro || this.party > 0 || this.done || this.jn > 0) return; c.t += dt; if (c.t > 45 || m.phase === 'over') { this.skc = null; return; } if (this.svG < 10 || m.phase === 'play' && !(m.held > .5) || m.phase === 'set' && m.sp.type === 'penalty' || this.svc || this.chc) return; this.skc = null; this.svG = 0; this.skip = false; this.rep = c.r; this.cut = true; if (c.q.title) return this.say(c.q.title, c.q.sub, 9); const s = c.r.cn.sk, o = s.d >= 0 && m.ps[s.d]; this.say(FT.SKILLS[c.q.k].n, o ? s.trip ? c.q.name + ' puts ' + FT.short(o.name) + ' on the floor' : c.q.name + ' leaves ' + FT.short(o.name) + ' behind' : c.q.name, 9); };

// ---------- each step: sound and grass at the key touch ----------
const step = L.cineStep; L.cineStep = function (dt, opt) {
  const c = this.rep.cn, s = c.sk, a = c.i, was = c.c, S0 = FT.Snd; c.a = c.cuts[c.c][1]; const fr = step.call(this, dt, opt); if (!s) return fr; if (!fr || opt.rv < 13) return fr;
  const cut = c.cuts[c.c]; c.pr = clamp((c.i - cut[1]) / (cut[2] - cut[1]), 0, 1); if (was !== c.c || opt.cut) S0.whoosh(.5); if (was === c.c && a < s.k - 5 && c.i >= s.k - 5 && cut[3].call) S0.sink(); if (was === c.c && a < s.k && c.i >= s.k) { const q = r0(this.rep.f, s.k, s.p); this.R.turfUp(q, opt.rv === 13 || opt.rv === 19 ? 16 : 10); s.tk ? S0.thud(.8) : S0.touch(); if (!s.oo) { s.oo = 1; S0.level(.42, .1); S0.ooh(); } } return fr; };
const r0 = (f, i, p) => f[Math.min(f.length - 1, Math.round(i))].p[p];
R.turfUp = function (q, n) { if (!this.tb) return; for (let j = 0; j < n; j++) { const a = Math.random() * PI * 2, v = .5 + Math.random() * 1.8, w = this.wet && j % 2; this.tb.push({ x: q[0] + C(a) * .2, y: .03, z: q[1] + S(a) * .2, vx: C(a) * v, vy: .8 + Math.random() * 1.7, vz: S(a) * v, r: Math.random() * 6, w: 5 + Math.random() * 12, t: .8 + Math.random() * .5, s: .6 + Math.random() * .8, c: w ? '#dbe9f5' : ['#5f8f35', '#7fae48', '#466e27', '#6b5a35'][j % 4] }); } };
Object.assign(FT.Snd, {
  whoosh(v) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(300, t); b.frequency.exponentialRampToValueAtTime(1900, t + .16); b.frequency.exponentialRampToValueAtTime(260, t + .42); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(v, t + .15); g.gain.exponentialRampToValueAtTime(.001, t + .44); n.connect(b).connect(g).connect(this.out); n.start(t, Math.random() * 4, .5); },
  sink() { this.tone(88, .9, .4, 'sine', 34); } });

// ---------- the cameras ----------
const cam = R.cineCam; R.cineCam = function (o, f, dt, P, A) {
  const w = o.rv; if (w < 13) return cam.call(this, o, f, dt, P, A); const c = o.cn, s = c.sk, q = f.p[s.p], [bx, by, bz] = f.b, port = this.cam.aspect < 1 ? 1.45 : 1, [ux, uz] = s.u, [vx, vz] = s.v, sd = s.sd, e = o.cut || !s.c ? 1 : 1 - Math.exp(-18 * dt), pr = c.pr || 0, n = [-uz * sd, ux * sd], D = s.d >= 0 ? f.p[s.d] : null; let fov = 34, x, z, foc = null;
  s.c = s.c || [q[0], q[1]]; s.c[0] = lerp(s.c[0], lerp(q[0], bx, .25), e); s.c[1] = lerp(s.c[1], lerp(q[1], bz, .25), e); [x, z] = s.c;
  if (w === 16 && D) { let dx = D[0] - q[0], dz = D[1] - q[1], l = Math.hypot(dx, dz) || 1; if (o.cut || !s.o) s.o = [dx / l, dz / l]; [dx, dz] = s.o; P.set(D[0] + dx * 2.3 - dz * 1.35 * sd, 1.6, D[1] + dz * 2.3 + dx * 1.35 * sd); A.set(x, .95, z); fov = lerp(37, 31, pr); }
  else if (w === 17) { const a = Math.atan2(uz, ux) + sd * lerp(.25, 2.5, ss(-.15, 1.15, pr)); P.set(x + C(a) * 3.5, lerp(.7, 1.45, pr), z + S(a) * 3.5); A.set(x, .84 + Math.max(0, by - .8) * .3, z); fov = 42; }
  else if (w === 18) { P.set(q[0] + vx * 3.1 - vz * .8 * sd, 1.5, q[1] + vz * 3.1 + vx * .8 * sd); A.set(q[0], 1.36, q[1]); fov = lerp(31, 26, pr); foc = [q[0], 1.5, q[1]]; }
  else if (w === 19) { const al = (X, Z) => X * ux + Z * uz; if (o.cut || s.g == null) s.g = -1e9; s.g = Math.max(s.g, Math.max(D ? al(D[0], D[1]) : -1e9, al(bx, bz)) + 3.4); const k = s.g - al(x, z); P.set(x + ux * k + n[0] * 1.15, .24, z + uz * k + n[1] * 1.15); A.set(lerp(x, bx, .4), .74, lerp(z, bz, .4)); fov = 37; foc = [bx, by, bz]; }
  else if (w === 20) { P.set(x + n[0] * 3.4 + ux * 1.9, .28, z + n[1] * 3.4 + uz * 1.9); A.set(x, 1 + Math.max(0, by - .5) * .34, z); fov = 55; }
  else if (w === 21) { const a = Math.atan2(uz, ux) + PI - sd * lerp(.5, .9, pr); P.set(x + C(a) * 4.4, lerp(6.4, 4.2, pr), z + S(a) * 4.4); A.set(x + ux * .5, .5, z + uz * .5); fov = 36; }
  else if (w === 22 && D) { const tx = q[0] - D[0], tz = q[1] - D[1], l = Math.hypot(tx, tz) || 1; if (o.cut || !s.w) s.w = Math.atan2(tz, tx) + .9 * sd; P.set(D[0] + C(s.w + pr * .25) * 3.3, .75, D[1] + S(s.w + pr * .25) * 3.3); A.set(D[0] + tx / l * .3, .72, D[1] + tz / l * .3); fov = 39; foc = [D[0], .7, D[1]]; }
  else if (w === 14 || w === 16) { P.set(x + ux * 5.6 + n[0] * 1.7, 1.15, z + uz * 5.6 + n[1] * 1.7); A.set(x - ux * .4, .95, z - uz * .4); fov = lerp(35, 30, pr); }
  else if (w === 15) { const a = Math.atan2(uz, ux) + PI - sd * lerp(-.5, 1.15, pr); P.set(x + C(a) * 4.9, 1.9, z + S(a) * 4.9); A.set(x + ux * .6, .8, z + uz * .6); fov = 38; }
  else { const g = lerp(1.5, .5, pr); P.set(x + n[0] * 2.9 + ux * g, lerp(.34, .5, pr), z + n[1] * 2.9 + uz * g); A.set(x, .74 + Math.max(0, by - .6) * .4, z); fov = lerp(42, 38, pr); }
  foc = foc || [q[0], .9, q[1]]; this.dof = Math.hypot(P.x - foc[0], P.y - foc[1], P.z - foc[2]); this.f.set(x, 0, z); return fov * port; };
const hide = R.cineHide; R.cineHide = function (o, f) { if (o.rv < 13) return hide.call(this, o, f); const s = o.cn.sk, c = this.cam.position, me = o.rv === 22 ? s.d : s.p, a = f.p[me], keep = o.rv === 16 || o.rv === 19 ? s.d : -1; f.p.forEach((q, i) => { const m = this.men[i]; if (!m || !q[7] || i === me || i === keep) return; if (Math.hypot(q[0] - c.x, q[1] - c.z) < 1.5 || this.between2(c, a, q) && Math.hypot(q[0] - a[0], q[1] - a[1]) > .5) m.G.visible = false; }); };

// ---------- a soft background, like a long lens ----------
// the scene is drawn once more, smaller, to learn how far away everything is; then whatever is away from the player is blurred
R.focus = function (X) {
  if (!this.dof || this.slow > 2) return X.a; const r = this.r, w = X.w >> 1, h = X.h >> 1; if (!X.dm) X.dm = new T3.ShaderMaterial({ uniforms: { t: { value: null }, z: { value: null }, px: { value: new T3.Vector2() }, f: { value: 4 }, n: { value: .5 }, r: { value: 420 }, k: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 v; uniform sampler2D t, z; uniform vec2 px; uniform float f, n, r, k;\nfloat ds(vec2 p) { float d = texture2D(z, p).x; return n * r / (r - d * (r - n)); } float co(float d) { return d > f ? clamp((1. - f / d) * 1.5 - .22, 0., 1.) : clamp((f / d - 1.) * .9 - .25, 0., .8); }\nvoid main() { float c0 = co(ds(v)); vec3 c = texture2D(t, v).rgb; float W = 1.; if (c0 > .02) { float a = fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453) * 6.283; for (int i = 1; i < 30; i++) { float q = sqrt(float(i) / 30.); a += 2.39996; vec2 p = v + vec2(cos(a), sin(a)) * px * q * c0; float s = co(ds(p)), w = smoothstep(0., 1., s / max(.02, c0 * q)); c += texture2D(t, p).rgb * w; W += w; } } gl_FragColor = vec4(c / W, 1.); }' });
  if (!X.z || X.zw !== w || X.zh !== h) { if (X.z) { X.z.depthTexture.dispose(); X.z.dispose(); X.o.dispose(); } X.zw = w; X.zh = h; X.z = new T3.WebGLRenderTarget(w, h); X.z.depthTexture = new T3.DepthTexture(w, h, T3.UnsignedIntType); X.o = new T3.WebGLRenderTarget(X.w, X.h, { depthBuffer: false }); }
  r.setRenderTarget(X.z); r.render(this.s, this.cam); const U = X.dm.uniforms; U.t.value = X.a.texture; U.z.value = X.z.depthTexture; U.px.value.set(.0125 * X.h / X.w, .0125); U.f.value = this.dof; U.n.value = this.cam.near; U.r.value = this.cam.far; X.quad.material = X.dm; r.setRenderTarget(X.o); r.render(X.sc, X.cam); return X.o; };
}
