// The grounds. Clubs play in different places: a small park with trees behind it, four separate stands,
// a closed bowl, or a huge three-tier arena. Each one is built from the same pieces along a path round the pitch.
{
const FT = globalThis.FT, T3 = globalThis.THREE, R = FT.Renderer.prototype, { merge, at, lin, cv } = FT.gfx, { clamp } = FT, PI = Math.PI, col = new T3.Color(), { EX, EZ } = FT.PITCH;
const hash = t => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };

// ---------- which ground a team plays at ----------
FT.GROUNDS = { park: 'Small park', classic: 'Four stands', bowl: 'Bowl', arena: 'Giant arena' };
FT.venueFor = (name, kit) => {
  const club = FT.CLUBS.find(c => c.name === name), h = hash(club ? FT.CLUB0[club.id][0] : name), str = club ? club.str : 99, want = FT.groundPick, kind = want && FT.GROUNDS[want] ? want : str >= 81 ? 'arena' : str >= 76 ? 'bowl' : str >= 69 ? h % 3 ? 'classic' : 'bowl' : h % 3 ? 'park' : 'classic';
  return { kind, name, c1: kit.c1, c2: kit.c2, roof: ['#e9e6dd', '#3a3f49', '#c9d2da', '#5b6673'][h % 4], mow: kind === 'arena' && h % 5 === 0 ? 'rings' : ['stripes', 'cross', 'narrow', 'diagonal', 'wide'][(h >> 3) % 5], fill: kind === 'park' ? .8 : .95, seed: h };
};

// ---------- grass: how the pitch is cut ----------
FT.mow = (g, c, kind, PX, X, Z) => {
  const A = '#4c6f36', B = '#40622e', W = c.width, H = c.height; g.fillStyle = B; g.fillRect(0, 0, W, H); g.fillStyle = A; const w = { narrow: 3.5, wide: 7.5 }[kind] || 5.25;
  if (kind === 'diagonal') { g.save(); g.translate(X(0), Z(0)); g.rotate(.7); for (let i = -20; i < 20; i += 2) g.fillRect(i * 5 * PX, -W, 5 * PX, W * 2); g.restore(); }
  else if (kind === 'rings') { for (let i = 13; i >= 0; i--) { g.fillStyle = i % 2 ? A : B; g.beginPath(); g.arc(X(0), Z(0), (4.6 + i * 5) * PX, 0, 7); g.fill(); } }
  else for (let i = -12; i < 40; i += 2) g.fillRect(X(-FT.PITCH.X + i * w), 0, w * PX, H);
  if (kind === 'cross' || kind === 'wide') for (let j = 0; j < 17; j++) { g.fillStyle = j % 2 ? 'rgba(255,255,190,.05)' : 'rgba(0,20,0,.08)'; g.fillRect(0, Z(-FT.PITCH.Z + (j - 1) * 5.43), W, 5.43 * PX + 1); }
};

// ---------- one spectator, shared by every ground ----------
R.crowdStuff = function () {
  const cu = this.cu = { uT: { value: 0 }, uC: { value: 0 } };
  // shirt 0, skin 1, hair 2, trousers 3; arms are tagged +10 so the shader can raise them
  const ic = new T3.IcosahedronGeometry(1, 0), oc = new T3.OctahedronGeometry(1, 0), tb = new T3.CylinderGeometry(.21, .15, .5, 6, 1, true), tb4 = new T3.CylinderGeometry(.22, .16, .5, 4, 1, true), fa = new T3.CylinderGeometry(.055, .045, .4, 4, 1, true), legs = new T3.BoxGeometry(.34, .2, .4);
  const strip = g => { g.deleteAttribute('color'); return g; }, fan = strip(merge([[at(tb, 0, .3, 0, 1, 1, .62), '#fff', 0], [at(oc, 0, .55, 0, .21, .12, .13), '#fff', 0], [at(ic, 0, .76, .01, .1, .135, .11), '#fff', 1], [at(oc, 0, .815, -.045, .125, .125, .115), '#fff', 2], [at(fa, -.235, .34, .04), '#fff', 10], [at(fa, .235, .34, .04), '#fff', 10], [at(oc, -.235, .12, .05, .06), '#fff', 11], [at(oc, .235, .12, .05, .06), '#fff', 11], [at(legs, 0, 0, .1), '#fff', 3]]));
  const far = strip(merge([[at(tb4, 0, .3, 0, 1, 1, .62), '#fff', 0], [at(oc, 0, .76, .01, .11, .15, .12), '#fff', 1], [at(oc, 0, .83, -.035, .125, .11, .115), '#fff', 2]])); // upper tiers are far away
  const seatG = new T3.BoxGeometry(.44, .42, .08); seatG.translate(0, .2, -.2);
  const fanM = new T3.MeshLambertMaterial({ color: '#fff' }); fanM.onBeforeCompile = h => { h.uniforms.uT = cu.uT; h.uniforms.uC = cu.uC; h.fragmentShader = 'varying float vFs;\n' + h.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vFs;'); h.vertexShader = 'varying float vFs; uniform float uT, uC; attribute float aTag, iPh; attribute vec3 iSkin;\n' + h.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
 float tg = mod(aTag, 10.), hr = fract(iPh * 7.); if (tg > 2.5) vColor.xyz = vec3(.02, .025, .045); else if (tg > 1.5) vColor.xyz = vec3(.02 + hr * hr * .09, .012 + hr * hr * .045, .01); else if (tg > .5) vColor.xyz = iSkin; else if (position.y > .42 && fract(iPh * 17.) > .72) vColor.xyz = mix(vColor.xyz, vec3(.8), .75);`).replace('#include <begin_vertex>', `vec3 transformed = position; float ex = clamp(uC * 1.5 - iPh * .45, 0., 1.), id = step(.93, iPh) * .8, up = max(ex, id) * (.82 + .18 * sin(uT * 8. + iPh * 40.));
 if (aTag > 9.5) { transformed.y = mix(position.y, 1.06 - position.y, up); transformed.x *= 1. + .25 * up; } transformed.x += sin(uT * (1.1 + iPh) + iPh * 50.) * .035 * position.y; transformed.z += sin(uT * .7 + iPh * 31.) * .03 * position.y;
 float dep = max(0., max(abs(instanceMatrix[3].x) - ${60 + EX}, abs(instanceMatrix[3].z) - ${41 + EZ}.)); vFs = clamp(1.06 - .02 * dep, .5, 1.) * (.62 + .5 * fract(iPh * 13.)); transformed.y += ex * abs(sin(uT * (6. + iPh * 2.) + iPh * 6.)) * .3;`); };
  this.crowdM = { fan, far, fanM, seatG }; this.fans = [];
};

// ---------- the path round the pitch ----------
// Each piece gives a point and the direction away from the pitch for u from 0 to 1.
const line = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l; return { len: l, n: 1, at: u => [x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, nx, nz] }; };
const bend = (cx, cz, r, a0) => ({ len: r * PI / 2 + 12, n: 8, corner: true, at: u => { const a = a0 + u * PI / 2, c = Math.cos(a), s = Math.sin(a); return [cx + c * r, cz + s * r, c, s]; } });
const SIDES = closed => { const e = (closed ? 54 : 52) + EX, f = (closed ? 35 : 33) + EZ, r = 6, X = 60 + EX, Z = 41 + EZ; return [['far', line(-e, -Z, e, -Z)], ['east', line(X, -f, X, f)], ['near', line(e, Z, -e, Z)], ['west', line(-X, f, -X, -f)], ...(closed ? [['far', bend(e, -f, r, -PI / 2)], ['near', bend(e, f, r, 0)], ['near', bend(-e, f, r, PI / 2)], ['far', bend(-e, -f, r, PI)]] : [])]; };
// A strip of surface following the path, from a cross-section of [distance back, height] points.
const sweep = (P, sec, vU) => { const pos = [], uv = [], n = P.n; for (let i = 0; i < n; i++) for (let k = 0; k < sec.length - 1; k++) { const p = [i / n, (i + 1) / n].map(u => P.at(u)), q = (a, s) => [a[0] + a[2] * s[0], s[1], a[1] + a[3] * s[0]], A = q(p[0], sec[k]), B = q(p[1], sec[k]), C = q(p[1], sec[k + 1]), D = q(p[0], sec[k + 1]); pos.push(...A, ...B, ...C, ...A, ...C, ...D); const u0 = i / n * P.len / (vU || 1), u1 = (i + 1) / n * P.len / (vU || 1); uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };

const PLAN = { // tiers are [distance back, height of the first row, rows, rise per row]
  park: { tiers: [[0, .9, 9, .42]], ends: [[0, .9, 6, .42]], roof: [6.4, 9.2], pylons: true, trees: true },
  classic: { tiers: [[0, 1.2, 14, .5], [14.5, 11, 13, .62]], ends: [[0, 1.2, 17, .52]], roof: [25.2, 27.5], endRoof: [14.5, 19], pylons: true },
  bowl: { tiers: [[0, 1.2, 14, .5], [14.5, 11, 13, .62]], closed: true, roof: [24.5, 27.5], ring: true },
  arena: { tiers: [[0, 1.2, 14, .48], [13.2, 9.6, 8, .56], [20.6, 17, 17, .72]], closed: true, roof: [34.5, 37], ring: true, screens: true },
};

R.ground = function (v) {
  const key = [v.kind, v.c1, v.c2, v.name, v.roof, v.mow, v.fill, this.hi].join('|'); if (this.gkey === key) return; this.gkey = key; this.venue = v;
  for (const g of [this.gA, this.gB]) if (g) { g.parent.remove(g); g.traverse(o => { if (o.geometry && !o.keep) o.geometry.dispose(); if (o.material && !o.keepM) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } if (o.dispose) o.dispose(); }); }
  const A = this.gA = new T3.Group(), Bn = this.gB = new T3.Group(), pl = PLAN[v.kind] || PLAN.classic; this.s.add(A); this.near.add(Bn); this.fans = []; this.paintPitch(v.mow);
  const dull = FT.lum(v.c1) > .8 ? v.c2 : v.c1, L = (c, o) => lin(new T3.MeshLambertMaterial({ color: c, side: T3.DoubleSide, ...o })), conc = L('#4a4e58'), dark = L('#22252d'), roofM = L(v.roof, v.roof === '#e9e6dd' ? { emissive: '#1c1b19' } : {}), trim = L(dull), seatM = lin(new T3.MeshLambertMaterial({ color: new T3.Color(dull).lerp(new T3.Color('#141821'), .35) })), light = new T3.MeshBasicMaterial({ color: '#f4f7ff', fog: false, side: T3.DoubleSide });
  // boards between the tiers with the name of the ground's team
  const bc = cv(1024, 64), bg = bc.getContext('2d'); bg.fillStyle = v.c1; bg.fillRect(0, 0, 1024, 64); bg.fillStyle = FT.lum(v.c1) > .55 ? '#14161c' : '#fff'; bg.font = '800 38px Archivo,Arial'; bg.textAlign = 'center'; const nm = String(v.name || 'Final Third').toUpperCase(); bg.fillText(nm, 256, 46); bg.fillStyle = v.c2; bg.fillRect(512, 0, 512, 64); bg.fillStyle = FT.lum(v.c2) > .55 ? '#14161c' : '#fff'; bg.fillText(nm, 768, 46); const bt = new T3.CanvasTexture(bc); bt.encoding = T3.sRGBEncoding; bt.wrapS = T3.RepeatWrapping; bt.anisotropy = 4; const ribbon = new T3.MeshBasicMaterial({ map: bt, side: T3.DoubleSide, color: '#d8d8d8' });
  const dummy = new T3.Object3D(), C = this.crowdM, add = (G, g, m, cast) => { const o = new T3.Mesh(g, m); o.castShadow = false; G.add(o); return o; };
  for (const [side, P] of SIDES(pl.closed)) {
    const G = side === 'near' ? Bn : A, end = side === 'east' || side === 'west', T = end && pl.ends || pl.tiers, rf = end && pl.endRoof || (end && pl.ends ? null : pl.roof); let back = 0, topY = 0;
    T.forEach(([z0, y0, n, sl], ti) => {
      const d = n * .92; back = z0 + d; topY = y0 + n * sl; add(G, sweep(P, [[z0, ti ? y0 - 2.6 : -1], [z0, y0 + .55], [z0 + .12, y0 + .55], [z0 + .12, y0], [z0 + d, y0 + n * sl]]), conc); if (ti) { add(G, sweep(P, [[z0 - .05, y0 - .75], [z0 - .05, y0 + .5]], 22), ribbon); add(G, sweep(P, [[z0, y0 - 2.6], [z0 + 6, y0 - 1.6]]), dark); }
      const pit = (this.hi ? .62 : 1.05) * (ti > 1 ? 1.12 : 1), pos = [], aisle = Math.round(18 / pit);
      for (let r = 0; r < n; r++) { const [a, b] = [P.at(0), P.at(1)], off = z0 + (r + .5) * .92 + .1, len = P.corner ? (6 + off) * PI / 2 : P.len, cnt = Math.floor(len / pit); for (let i = 0; i < cnt; i++) { if (P.corner ? i === 0 || i === cnt - 1 : i % aisle < 2) continue; const u = (i + .5) / cnt, [x, z, nx, nz] = P.at(u); pos.push([x + nx * off, y0 + (r + .5) * sl + .28, z + nz * off, Math.atan2(-nx, -nz), u]); } }
      const who = pos.filter(q => Math.random() < v.fill * (ti > 1 ? .97 : 1)), set = (im, i, x, y, z, ry, s) => { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); };
      const seats = new T3.InstancedMesh(C.seatG, seatM, pos.length); seats.keep = true; pos.forEach((q, i) => set(seats, i, q[0], q[1], q[2], q[4 - 1], 1)); seats.frustumCulled = false;
      const g = (ti > 1 || ti && (side !== 'far' || P.corner) || !this.hi ? C.far : C.fan).clone(), im = new T3.InstancedMesh(g, C.fanM, who.length), sk = new Float32Array(who.length * 3), ph = new Float32Array(who.length), cat = []; im.keepM = true;
      who.forEach((q, i) => { set(im, i, q[0] + (Math.random() - .5) * .1, q[1] + Math.random() * .1, q[2] + (Math.random() - .5) * .08, q[3] + (Math.random() - .5) * .7, .93 + Math.random() * .17); col.set(FT.SKINS[Math.min(5, Math.random() * Math.random() * 7 | 0)]).convertSRGBToLinear(); sk.set([col.r, col.g, col.b], i * 3); ph[i] = Math.random(); cat.push([Math.random(), q[4], side === 'east' && !ti]); });
      g.setAttribute('iSkin', new T3.InstancedBufferAttribute(sk, 3)); g.setAttribute('iPh', new T3.InstancedBufferAttribute(ph, 1)); const m = P.at(.5), off = z0 + d / 2; g.boundingSphere = new T3.Sphere(new T3.Vector3(m[0] + m[2] * off, y0 + n * sl / 2, m[1] + m[3] * off), Math.hypot(P.len / 2, n * sl / 2, d / 2) + 4); G.add(seats, im); this.fans.push([im, cat]); });
    // back wall, roof, lights and roof beams
    add(G, sweep(P, [[back + .2, -1], [back + .2, rf ? rf[1] : topY + 1.4]]), dark);
    if (rf) { const front = pl.closed ? 5 : v.kind === 'park' ? 1 : 3.5, [y0, y1] = rf; add(G, sweep(P, [[front, y0], [back + 1, y1], [back + 1, y1 + .7], [front, y0 + .9], [front, y0]]), roofM); add(G, sweep(P, [[front - .06, y0 - .25], [front - .06, y0 + 1.2]]), trim); if (v.kind !== 'park') add(G, sweep(P, [[front + .4, y0 - .12], [front + 1.1, y0 - .06]]), light);
      const beams = [], N = P.corner ? 4 : Math.round(P.len / 13); for (let i = 0; i <= N; i++) { const [x, z, nx, nz] = P.at(i / N), l = back - front, b = new T3.BoxGeometry(.32, .7, l); b.rotateX(Math.atan2(y0 - y1, l)); b.rotateY(Math.atan2(nx, nz)); b.translate(x + nx * (front + l / 2), (y0 + y1) / 2 - .5, z + nz * (front + l / 2)); beams.push([b, '#fff']); if (v.kind === 'park' && side !== 'near') { const c = new T3.BoxGeometry(.16, y0, .16); c.translate(x + nx * 1.4, y0 / 2, z + nz * 1.4); beams.push([c, '#fff']); } } add(G, merge(beams), dark); }
  }
  if (!pl.closed && v.kind !== 'park') for (const q of [-1, 1]) for (const e of [-1, 1]) for (const [h, y, m, t] of [[9, 4.5, dark, .6], [1, 9.3, trim, .8]]) { const w = new T3.Mesh(new T3.BoxGeometry(17, h, t), m); w.position.set(q * (61 + EX), y, e * (43 + EZ)); w.rotation.y = q * e * PI / 4; (e > 0 ? Bn : A).add(w); }
  this.floor.color.set(pl.trees ? '#3c4a2c' : '#33373f').convertSRGBToLinear(); if (pl.trees) this.trees(A, Bn, v); this.screens(A, pl.screens ? [[-47 - EX, 24.5, -50 - EZ, .42], [47 + EX, 24.5, -50 - EZ, -.42]] : []);
  this.pyl.visible = !!pl.pylons; const top = pl.roof[0] - 1; this.glow.children.forEach((g, i) => { const a = i < 2 ? -1 : 1, b = i % 2 ? 1 : -1; pl.pylons ? g.position.set(a * (65 + EX), 41, b * (51 + EZ)) : g.position.set(a * (48 + EX), top, b * (46 + EZ)); g.scale.set(pl.pylons ? 38 : 22, pl.pylons ? 38 : 22, 1); });
  this.standFlags(A, pl.tiers[0][2], end => end && pl.ends ? pl.ends[0] : pl.tiers[0]); this.flashes(A, pl.tiers);
};

// Trees and roofs behind a small ground.
R.trees = function (A, Bn, v) { const ic = new T3.IcosahedronGeometry(1, 1), tr = new T3.CylinderGeometry(.18, .3, 3, 5), F = [], N = [], r = FT.rng(v.seed + 5), rn = () => r() , put = (x, z) => { const h = 5 + rn() * 5, G = ['#1f3519', '#273f1c', '#1a301c', '#33461f'][Math.floor(rn() * 4)], L = z > 30 + EZ ? N : F; L.push([at(tr, x, 1.5, z), '#4a3a2a']); for (let i = 0; i < 4; i++) L.push([at(ic, x + (rn() - .5) * 2.6, 3 + h * (.25 + i * .2), z + (rn() - .5) * 2.6, 2.6 - i * .35, 2.2 - i * .25, 2.6 - i * .35), G]); };
  for (let i = 0; i < 60; i++) put((i / 59 - .5) * (184 + EX * 2) + rn() * 2, -60 - EZ - rn() * 16); for (let i = 0; i < 20; i++) for (const q of [-1, 1]) put(q * (76 + EX + rn() * 14), (i / 19 - .5) * (104 + EZ * 2) + rn() * 3);
  const hs = new T3.BoxGeometry(1, 1, 1), rf = new T3.ConeGeometry(.75, 1, 4); rf.rotateY(PI / 4); for (let i = 0; i < 17; i++) { const x = (i / 16 - .5) * (192 + EX * 2) + rn() * 4, z = -80 - EZ - rn() * 6, w = 9 + rn() * 3; F.push([at(hs, x, 3.6, z, w, 7.2, 7), ['#5e3d2e', '#7c705f', '#654d3e', '#726e68'][i % 4]]); F.push([at(rf, x, 9.1, z, w * 1.05, 4, 7.6), '#4b3f3c']); }
  for (const [L, G] of [[F, A], [N, Bn]]) if (L.length) G.add(new T3.Mesh(merge(L), new T3.MeshLambertMaterial({ vertexColors: true }))); };

// Big screens showing the score.
R.screens = function (G, L) { this.scr = null; if (!L.length) return; const c = cv(512, 288), t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; const m = new T3.MeshBasicMaterial({ map: t, fog: false }), fr = lin(new T3.MeshLambertMaterial({ color: '#15171d' })); for (const [x, y, z, ry] of L) { const s = new T3.Mesh(new T3.PlaneGeometry(15, 8.4), m), b = new T3.Mesh(new T3.BoxGeometry(15.8, 9.2, .5), fr); s.position.set(x, y, z); s.rotation.y = b.rotation.y = ry; b.position.set(x - Math.sin(ry) * .32, y, z - Math.cos(ry) * .32); G.add(s, b); } this.scr = { c, t }; this.score(); };
R.score = function (o) { if (o) this.sc = o; const S = this.scr, q = this.sc || { a: 'FINAL', b: 'THIRD', x: 0, y: 0, t: '0:00' }; if (!S) return; const k = JSON.stringify(q); if (S.k === k) return; S.k = k; const g = S.c.getContext('2d'), K = this.kits || [{ c1: '#1d2330' }, { c1: '#1d2330' }]; g.fillStyle = '#0c0e14'; g.fillRect(0, 0, 512, 288); g.fillStyle = K[0].c1; g.fillRect(0, 0, 256, 14); g.fillStyle = K[1].c1; g.fillRect(256, 0, 256, 14); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 64px Archivo,Arial'; g.fillText(q.a, 118, 96); g.fillText(q.b, 394, 96); g.font = '800 118px Archivo,Arial'; g.fillText(q.x, 118, 214); g.fillText(q.y, 394, 214); g.font = '700 44px Archivo,Arial'; g.fillStyle = '#ffc53d'; g.fillText(q.t, 256, 270); S.t.needsUpdate = true; };

// Flags waving in the lower rows, and phone lights and camera flashes at night.
R.standFlags = function (G, rows, plan) { const uT = this.cu.uT, dummy = new T3.Object3D(), fg = new T3.PlaneGeometry(2.2, 1.4, 10, 2); fg.translate(1.1, 1.9, 0); const fm = new T3.MeshLambertMaterial({ color: '#fff', side: T3.DoubleSide }); fm.onBeforeCompile = h => { h.uniforms.uT = uT; h.vertexShader = 'uniform float uT;\n' + h.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; float fp = instanceMatrix[3].x * 1.7; transformed.z += sin(position.x * 3.2 - uT * 5. + fp) * .22 * position.x; transformed.y += sin(uT * 1.6 + fp) * .25;'); };
  const fc = cv(64, 40), q = fc.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, 64, 40); q.fillStyle = '#c9c9c9'; q.fillRect(0, 14, 64, 12); q.fillStyle = '#777'; q.fillRect(0, 36, 64, 4); fm.map = new T3.CanvasTexture(fc); fm.map.encoding = T3.sRGBEncoding;
  const f = this.flags = new T3.InstancedMesh(fg, fm, 34); f.frustumCulled = false; for (let i = 0; i < 34; i++) { const end = i % 2, [, y0, n, sl] = plan(end), r = Math.floor(Math.random() * Math.min(12, n)), sd = i % 4 < 2 ? 1 : -1; end ? dummy.position.set(sd * (60.5 + EX + r * .92), y0 + .4 + r * sl, (Math.random() - .5) * 62) : dummy.position.set((Math.random() - .5) * 100, y0 + .4 + r * sl, -41.5 - EZ - r * .92); dummy.rotation.set(0, end ? -sd * PI / 2 : 0, 0); dummy.scale.setScalar(i % 3 ? 0 : .6 + Math.random() * .4); dummy.updateMatrix(); f.setMatrixAt(i, dummy.matrix); f.setColorAt(i, col.set('#c8102e')); } G.add(f); };
R.flashes = function (G, tiers) { const uT = this.cu.uT, n = 90, pp = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const [z0, y0, rows, sl] = tiers[i % tiers.length], r = Math.random() * rows; pp.set([(Math.random() - .5) * 104, y0 + 1.2 + r * sl, -42 - EZ - z0 - r * .92], i * 3); } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pp, 3)); const c = cv(32, 32), x = c.getContext('2d'), w = x.createRadialGradient(16, 16, 0, 16, 16, 16); w.addColorStop(0, '#fff'); w.addColorStop(.3, 'rgba(255,255,255,.8)'); w.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = w; x.fillRect(0, 0, 32, 32);
  const m = new T3.PointsMaterial({ map: new T3.CanvasTexture(c), size: 1.1, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, fog: false }); m.onBeforeCompile = h => { h.uniforms.uT = uT; h.vertexShader = 'uniform float uT;\n' + h.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n gl_PointSize *= pow(max(0., sin(uT * 1.3 + position.x * 91.7 + position.y * 37.)), 60.);'); }; this.flash = new T3.Points(g, m); this.flash.frustumCulled = false; G.add(this.flash); };

// Most of the ground wears the home colours; the away fans have one end of one stand.
R.crowdKit = function (kits) { const N = ['#1c222e', '#e6e3da', '#5b6470', '#2d3a55', '#7a2f35', '#3d4a3a', '#b9b3a4', '#101217']; for (const [im, cat] of this.fans) { cat.forEach(([r, u, away], i) => { const k = kits[away && u < .5 ? 1 : 0]; im.setColorAt(i, col.set(r < .5 ? k.c1 : r < .64 ? k.c2 : N[Math.floor(r * 97) % 8]).convertSRGBToLinear()); }); im.instanceColor.needsUpdate = true; } if (this.flags) { for (let i = 0; i < 34; i++) this.flags.setColorAt(i, col.set(kits[i % 4 === 1 ? 1 : 0].c1).convertSRGBToLinear()); this.flags.instanceColor.needsUpdate = true; } };
}
