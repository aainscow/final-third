// How goalkeepers move: the ready stance, catching, diving, saving with a foot, holding the ball and getting up.
// The engine says where the hands are going (q[13] across the goal, q[14] up) and when the ball arrives; the body is built round that point.
{
const FT = globalThis.FT, T3 = globalThis.THREE, { clamp } = FT, S = Math.sin, C = Math.cos, PI = Math.PI, R = FT.Renderer.prototype, LAND = .35, ARM = [.285, .33];
const lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const keys = (t, L) => { let i = 0; while (i < L.length - 2 && t > L[i + 1][0]) i++; const [a, x] = L[i], [b, y] = L[i + 1]; return lerp(x, y, ss(a, b, t)); };
const v = new T3.Vector3(), a1 = new T3.Vector3(), n1 = new T3.Vector3(), b1 = new T3.Vector3(), M = new T3.Matrix4(), M2 = new T3.Matrix4(), E = new T3.Euler(), near = (a, b) => a - 2 * PI * Math.round((a - b) / (2 * PI));

// Puts a hand on a point in the world: bends the elbow to the right length, then turns the shoulder. w blends with the pose already set.
R.hand = function (m, left, x, y, z, w = 1) {
  if (w <= .01) return; const r = left ? m.aL : m.aR, [U, F] = ARM; m.G.updateMatrix(); m.B.updateMatrix(); m.T.updateMatrix(); M.multiplyMatrices(m.G.matrix, m.B.matrix).multiply(m.T.matrix); v.set(x, y, z).applyMatrix4(M2.copy(M).invert()).sub(r[0].position);
  const d = clamp(v.length(), .16, U + F - .004), e = PI - Math.acos(clamp((U * U + F * F - d * d) / (2 * U * F), -1, 1)); v.normalize();
  // the arm before it is turned: along a1, bending round z. Then the same two lines where they should end up.
  const hx = F * S(e), hy = -U - F * C(e), l = Math.hypot(hx, hy); a1.set(hx / l, hy / l, 0); n1.set(0, 0, 1); b1.crossVectors(n1, a1); M.makeBasis(a1, b1, n1); const out = left ? -1 : 1; n1.set(out * -.35 * (v.y > 0 ? 1 : -1), 0, 1); n1.addScaledVector(v, -n1.dot(v)); if (n1.lengthSq() < .05) { n1.set(-out, .3, 0); n1.addScaledVector(v, -n1.dot(v)); } n1.normalize(); b1.crossVectors(n1, v); M2.makeBasis(v, b1, n1).multiply(M.transpose());
  E.setFromRotationMatrix(M2, 'XYZ'); const p = m.last && m.last[left ? 3 : 5] || [0, 0, 0], A = [near(E.x, p[0]), near(E.y, p[1]), near(E.z, p[2])], B = [near(E.x + PI, p[0]), near(PI - E.y, p[1]), near(E.z + PI, p[2])], far = q => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]), Q = far(A) <= far(B) ? A : B, o = r[0].rotation;
  o.set(lerp(o.x, Q[0], w), lerp(o.y, Q[1], w), lerp(o.z, Q[2], w)); r[1].rotation.set(0, 0, lerp(r[1].rotation.z, e, w)); };
// both hands round the ball
R.hands = function (m, b, h, w = 1, g = .115) { const s = S(h) * g, c = C(h) * g; this.hand(m, true, b[0] + s, b[1], b[2] - c, w); this.hand(m, false, b[0] - s, b[1], b[2] + c, w); };

// Moves the body so the hips are at a height and place, with the body tipped sideways by a and forward by f.
const hips = (m, y, z, a, f = 0, x = 0) => { const B = m.B, H = FT.LEG.hip; B.rotation.set(a, 0, -f); /* turned about x after z */ const ux = S(f), uy = C(f) * C(a), uz = C(f) * S(a); B.position.set(x - ux * H, y - uy * H, z - uz * H); };
const leg = (l, side, u, k, f = -.25) => { l[0].rotation.set(side, 0, u); l[1].rotation.set(0, 0, k); l[2].rotation.set(0, 0, f); };

R.keeperPose = function (m, q, ball) {
  const [x, z, h, sp, st, sT] = q, az = q[13], ay = q[14], got = q[15], sz = m.G.scale.y, out = x < 0 ? 0 : PI, co = x < 0 ? 1 : -1, bd = ball ? Math.hypot(ball[0] - x, ball[2] - z) : 99;
  if (st === 'dive') {
    const r = sT - LAND, e = m.gt || 0, u = r > 0 ? clamp(e / (e + r), 0, 1) : 1, w = clamp(-r / LAND, 0, 1), d = (q[8] || 1) * co, Y = ay / sz, lift = clamp(.22 + Y * .5, .25, 1.3), full = Math.acos(clamp((Y - lift) / 1.25, -.12, 1));
    // step, push, fly, land on the side and slide
    const tip = keys(u, [[0, .05], [.22, .24], [.6, full * .74], [1, full]]) + (1.5 - full) * ss(0, .85, w), top = keys(u, [[0, .82], [.24, .68], [.6, lerp(.8, lift, .6)], [1, lift]]), hy = lerp(top, .155, w * w);
    // the hips are put where the hands will reach the ball exactly, however far the run took him
    const gap = Math.sqrt(Math.max(.04, 1.56 - Math.min(1.5, Math.abs(Y - lift)) ** 2)), want = (az - z) * co / sz - d * gap; if (r > 0 || m.gz == null) m.gz = clamp(want, -.75, .75); const hz = m.gz * ss(.1, 1, u);
    m.G.rotation.y = -out; hips(m, hy, hz, d * tip, keys(u, [[0, .2], [.5, .06], [1, 0]])); m.T.rotation.set(d * keys(u, [[0, .1], [.5, -.12], [1, .1]]) - d * .16 * w, d * lerp(0, -.28, u) * (1 - w * .5), -.12 * (1 - u) - .1 * w);
    const lo = d > 0 ? m.lR : m.lL, hi = d > 0 ? m.lL : m.lR; // the leg nearest the ball drives off the grass, the other knee comes up
    leg(lo, 0, keys(u, [[0, .62], [.24, .75], [.55, -.12], [1, -.22]]) + .3 * w, keys(u, [[0, -1.05], [.24, -1.3], [.55, -.06], [1, -.45]]) - .35 * w, keys(u, [[0, .35], [.55, -.6], [1, -.5]]));
    leg(hi, d * keys(u, [[0, 0], [.5, .22], [1, .1]]), keys(u, [[0, .5], [.3, .55], [.7, 1.05], [1, .8]]) - .25 * w, keys(u, [[0, -.8], [.3, -.8], [.7, -1.5], [1, -1.05]]) + .2 * w, -.4);
    m.aL[0].rotation.set(.5, 0, .7); m.aR[0].rotation.set(-.5, 0, .7); m.aL[1].rotation.z = m.aR[1].rotation.z = .8;
    const reach = ss(.12, .82, u), one = !got && (ay > 1.75 || Math.abs(m.gz) > .45) , near = d > 0, bx = x + co * .16;
    if (got && ball) this.hands(m, ball, out); else if (w <= 0) { const Z = az, W = .085; this.hand(m, !near, bx, ay + (one ? -.1 : W * .8), Z - (q[8] || 1) * (one ? .34 : .05), reach); this.hand(m, near, bx, ay - (one ? 0 : W * .5), Z, reach); m.hk = [az - z, ay, 0]; }
    else if (m.hk) { const k = ss(0, 1, w), Z = z + m.hk[0] + (q[8] || 1) * .12 * k, y2 = lerp(m.hk[1], .1, w * w); this.hand(m, true, bx + co * .12 * k, y2 + (near ? .12 : 0), Z - .06, 1); this.hand(m, false, bx + co * .12 * k, y2 + (near ? 0 : .12), Z + .06, 1); }
    m.hy = 0; m.H.rotation.set(-d * .25, 0, .12); return true; }
  if (st === 'up') { // from the side on to a knee, then up
    const t = 1 - clamp(sT / (got ? .75 : .5), 0, 1), d = (q[8] || 1) * co, tilt = keys(t, [[0, 1.5], [.4, .5], [.75, .08], [1, 0]]), y = keys(t, [[0, .155], [.38, .4], [.75, .74], [1, .87]]); m.G.rotation.y = -(out + clamp(near(h, out) - out, -PI, PI) * ss(.5, 1, t)); hips(m, y, (m.gz || 0) * (1 - ss(0, .8, t)), d * tilt, keys(t, [[0, 0], [.45, .5], [.8, .3], [1, .04]]));
    const lo = d > 0 ? m.lR : m.lL, hi = d > 0 ? m.lL : m.lR; leg(hi, 0, keys(t, [[0, .55], [.4, 1.5], [.8, .75], [1, .15]]), keys(t, [[0, -.85], [.4, -1.6], [.8, -.85], [1, -.2]]), -.05); leg(lo, 0, keys(t, [[0, .1], [.4, .55], [.75, -.1], [1, .05]]), keys(t, [[0, -.8], [.4, -1.75], [.75, -.8], [1, -.15]]), -.2); m.T.rotation.set(-d * .25 * (1 - t), 0, keys(t, [[0, -.1], [.5, -.35], [1, -.1]]));
    m.aL[0].rotation.set(.4, 0, .5); m.aR[0].rotation.set(-.4, 0, .5); m.aL[1].rotation.z = m.aR[1].rotation.z = .7; if (got && ball) this.hands(m, ball, out); else { const s = d > 0, k = 1 - ss(.45, .7, t); this.hand(m, !s, x + co * .3, .07, z + (q[8] || 1) * .55, k); } return true; }
  if (st === 'claim' || st === 'foot') {
    const r = sT - .2, e = m.gt || 0, u = r > 0 ? clamp(e / (e + r), 0, 1) : 1, w = clamp(-r / .2, 0, 1), k = ss(0, .8, u) * (1 - ss(.5, 1, w) * (got ? 1 : .9)), c = C(h), s = S(h), lz = (az - z) * c / sz, Y = ay / sz;
    if (st === 'foot') { const d = lz > 0 ? 1 : -1, l = d > 0 ? m.lR : m.lL, o = d > 0 ? m.lL : m.lR; hips(m, lerp(.84, .5, k), -d * .12 * k, -d * .22 * k, .12); leg(l, -d * 1.12 * k, .25, -.12 * k, .1); leg(o, d * .25 * k, .75 * k, -1.75 * k, .4 * k); m.T.rotation.set(d * .4 * k, 0, -.3 * k); m.aL[0].rotation.set(.75 + .4 * k, 0, .35); m.aR[0].rotation.set(-.75 - .4 * k, 0, .35); m.aL[1].rotation.z = m.aR[1].rotation.z = .5; return true; }
    const low = clamp((.85 - Y) / .7, 0, 1), jump = Math.max(0, Y - 1.98), air = jump * (r > 0 ? S(PI / 2 * u ** 1.6) : 1 - w * w), crouch = jump ? .2 * S(PI * clamp(u * 1.6, 0, 1)) * (u < .62 ? 1 : 0) : 0, y = .85 - low * .37 * k - crouch + air;
    hips(m, y, clamp(lz, -.5, .5) * .3 * k, clamp(lz, -.6, .6) * .5 * k, .06 + low * .62 * k); m.T.rotation.set(0, 0, -.12 - low * .55 * k + (jump ? .12 * k : 0));
    if (jump) { leg(m.lL, 0, .1, -.3 * k, -.7 * k); leg(m.lR, 0, .15 + 1.05 * k, -.25 - 1.15 * k, -.3); } else { leg(m.lL, .1, .32 + low * 1.0 * k, -.5 - low * 1.0 * k, .18); leg(m.lR, -.1, .32 + low * .55 * k, -.5 - low * 1.35 * k, .18 + low * .5 * k); if (!low || k < .5) this.plant(m); }
    m.aL[0].rotation.set(.45, 0, .65); m.aR[0].rotation.set(-.45, 0, .65); m.aL[1].rotation.z = m.aR[1].rotation.z = .8; if (got && ball) this.hands(m, ball, h); else { const f = clamp(ball && bd < 1 ? (ball[0] - x) * c + (ball[2] - z) * s : .36, .18, .5) * sz; const p = [x + c * f - s * lz * sz, ay, z + s * f + c * lz * sz]; this.hands(m, p, h, k, .1); } return true; }
  if (st !== 'run' || q[10]) return false;
  if (got && ball) { const V = Math.min(1, sp / 4); m.T.rotation.z -= .05; this.hands(m, ball, h, ss(0, .2, (m.gt || 0) + .1)); m.hz = lerp(m.hz, .05, .1); return V >= 0; }
  if (sp < 4.5) { // on the toes, knees bent, gloves out in front, lower and wider as the ball comes near
    const k = 1 - ss(16, 40, bd), g = m.set = lerp(m.set || 0, k, .06), go = 1 - ss(3, 4.5, sp), hop = Math.abs(S(m.id * 5.2)) * .03 * g * (sp < 1.2 ? 1 : 0); m.B.position.y -= .07 * g * go - hop; const l = [m.lL, m.lR]; if (sp < 1) l.forEach((q, i) => { q[0].rotation.x += (i ? -1 : 1) * .1 * g; q[0].rotation.z += .18 * g; q[1].rotation.z -= .36 * g; q[2].rotation.z += .18 * g; }); m.T.rotation.z -= (.1 + .16 * g) * go;
    const X = lerp(.18, .5, g), Z = lerp(.2, .72, g), K = lerp(.45, .95, g) + S(m.id * 2.6) * .05 * g; [[m.aL, 1], [m.aR, -1]].forEach(([r, o]) => { r[0].rotation.x = lerp(r[0].rotation.x, o * X, go); r[0].rotation.z = lerp(r[0].rotation.z, Z, go); r[1].rotation.z = lerp(r[1].rotation.z, K, go); }); if (sp < 1) this.plant(m); return true; }
  return false; };
}
