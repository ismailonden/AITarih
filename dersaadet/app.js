if(window.THREE){(function(){
"use strict";
/* İstanbul 1900'ler — çekirdek: veri, arazi, su, gök */
const T = THREE, D = window.IST;
const Wm = (D.E - D.W) * D.KX, Hm = (D.N - D.S) * D.KY;
const DX = D.KX / 3600, DY = D.KY / 3600;
const EX = 1.5;          // arazi düşey abartısı
const SC = 1.45;         // yapı ölçek abartısı (uzaktan okunabilirlik)
const QIBLA = 151.6;
const b64 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
const Hg = b64(D.H), SDg = b64(D.SD), DENg = b64(D.DEN), GRNg = b64(D.GRN);
const ll = (lat, lon) => [(lon - D.W) * D.KX - Wm / 2, -((lat - D.S) * D.KY - Hm / 2)];
const u5 = (x5, y5) => [x5 * 5 - Wm / 2, -(y5 * 5 - Hm / 2)];   // OSM aktarım birimi (5 m)
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy); return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), ux), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), ux), uy); }
function fbm(x, y) { return vnoise(x, y) * 0.55 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * 0.15; }
function samp(A, C, R, fx, fy) {
  fx = clamp(fx, 0, C - 1.001); fy = clamp(fy, 0, R - 1.001);
  const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, i = y0 * C + x0;
  return (A[i] * (1 - tx) + A[i + 1] * tx) * (1 - ty) + (A[i + C] * (1 - tx) + A[i + C + 1] * tx) * ty;
}
const rawH = (x, z) => samp(Hg, D.C, D.R, (x + Wm / 2) / DX, (z + Hm / 2) / DY) - 16;
const hAt = (x, z) => { const v = rawH(x, z); return v > 0 ? v * EX : v; };
const sdAt = (x, z) => (samp(SDg, D.C, D.R, (x + Wm / 2) / DX, (z + Hm / 2) / DY) - 128) * 8;
const densAt = (x, z) => samp(DENg, D.GC, D.GR, (x + Wm / 2) / 60 - .5, (z + Hm / 2) / 60 - .5) / 255;
const PARKS = [[41.0149, 28.9842, 400], [41.0118, 28.9810, 230], [41.0098, 28.9836, 190], [41.0497, 29.0150, 360], [41.0405, 29.0005, 120]].map(p => { const lon = p[1], lat = p[0]; return [(lon - D.W) * D.KX - Wm / 2, -((lat - D.S) * D.KY - Hm / 2), p[2]]; });
const parkAt = (x, z) => { let m = 0; for (const p of PARKS) { const d = Math.hypot(x - p[0], z - p[1]); if (d < p[2]) m = Math.max(m, 1 - sstep(p[2] * .8, p[2], d)); } return m; };
const greenAt = (x, z) => Math.max(samp(GRNg, D.GC, D.GR, (x + Wm / 2) / 60 - .5, (z + Hm / 2) / 60 - .5) / 255, parkAt(x, z));
const inBox = (x, z) => Math.abs(x) < Wm / 2 && Math.abs(z) < Hm / 2;
const bearingDir = deg => { const r = deg * Math.PI / 180; return [Math.sin(r), -Math.cos(r)]; };

/* ---------- geometri birleştirici ---------- */
class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.w = []; this.win = 0; }
  add(geo, m, color) {
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    const nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), col = new T.Color(color);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(col.r, col.g, col.b); this.w.push(this.win);
    }
  }
  quad(a, b, c, d, color) {
    const col = new T.Color(color);
    for (const q of [a, b, c, a, c, d]) { this.p.push(q[0], q[1], q[2]); this.n.push(0, 1, 0); this.c.push(col.r, col.g, col.b); this.w.push(0); }
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('win', new T.Float32BufferAttribute(this.w, 1));
    return g;
  }
  mesh(mat) { const m = new T.Mesh(this.geometry(), mat); return m; }
}
const PRIM = (() => {
  const box = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0).toNonIndexed();
  const cyl = new T.CylinderGeometry(1, 1, 1, 10, 1).translate(0, .5, 0).toNonIndexed();
  const cyl6 = new T.CylinderGeometry(1, 1, 1, 6, 1).translate(0, .5, 0).toNonIndexed();
  const taper = new T.CylinderGeometry(.78, 1, 1, 10, 1).translate(0, .5, 0).toNonIndexed();
  const cone = new T.ConeGeometry(1, 1, 10, 1).translate(0, .5, 0).toNonIndexed();
  const pyr = new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, .5, 0).toNonIndexed();
  const dome = new T.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed();
  const prism = new T.CylinderGeometry(1, 1, 1, 3, 1).translate(0, .5, 0).toNonIndexed();
  // kırma çatı: taban 1x1, mahya x ekseninde
  const hp = [], r = .22;
  const A = [-.5, 0, -.5], B = [.5, 0, -.5], C = [.5, 0, .5], Dd = [-.5, 0, .5], E = [-r, 1, 0], F = [r, 1, 0];
  for (const tri of [[A, E, F], [A, F, B], [C, F, E], [C, E, Dd], [Dd, E, A], [B, F, C]]) for (const q of tri) hp.push(q[0], q[1], q[2]);
  const hip = new T.BufferGeometry(); hip.setAttribute('position', new T.Float32BufferAttribute(hp, 3)); hip.computeVertexNormals();
  for (const g of [box, cyl, cyl6, taper, cone, pyr, dome, prism]) g.computeVertexNormals();
  return { box, cyl, cyl6, taper, cone, pyr, dome, prism, hip };
})();
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler();
function frame(x, y, z, rotY) { return new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, rotY, 0)), new T.Vector3(1, 1, 1)); }
function part(b, fr, kind, sx, sy, sz, x, y, z, col, ry, rx, rz) {
  _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e);
  _m.compose(new T.Vector3(x, y, z), _q, new T.Vector3(sx, sy, sz)); _m.premultiply(fr);
  b.add(PRIM[kind], _m, col);
}

/* ---------- zemin dokusu ---------- */
function groundTexture() {
  const TW = 1408, TH = Math.round(TW * Hm / Wm), cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
  const cx = cv.getContext('2d'), im = cx.createImageData(TW, TH), d = im.data;
  for (let j = 0; j < TH; j++) {
    const z = (j + .5) / TH * Hm - Hm / 2;
    for (let i = 0; i < TW; i++) {
      const x = (i + .5) / TW * Wm - Wm / 2;
      const de = densAt(x, z), g = greenAt(x, z), sd = sdAt(x, z);
      const n = fbm(x / 70, z / 70), n2 = fbm(x / 650 + 4, z / 650 + 2), n3 = hash2(i, j);
      let r = lerp(152, 134, n2), gg = lerp(146, 140, n2), bb = lerp(104, 90, n2);     // kır / tarla
      const k = .82 + .32 * n; r *= k; gg *= k; bb *= k;
      const gt = sstep(.3, .7, g + (n - .5) * .25);
      r = lerp(r, 82 * (.8 + .4 * n), gt); gg = lerp(gg, 100 * (.8 + .4 * n), gt); bb = lerp(bb, 60 * (.8 + .4 * n), gt);
      const bt = sstep(.08, .55, de) * (1 - gt);
      const dk = 1 - .22 * de;
      r = lerp(r, 148 * dk, bt); gg = lerp(gg, 130 * dk, bt); bb = lerp(bb, 108 * dk, bt);
      const st = 1 - sstep(2, 20, sd);
      r = lerp(r, 172, st * .7); gg = lerp(gg, 162, st * .7); bb = lerp(bb, 140, st * .7);
      if (sd < 0) { const u = sstep(-60, 0, sd); r = lerp(38, 120, u); gg = lerp(74, 140, u); bb = lerp(88, 128, u); }
      const o = (j * TW + i) * 4, gn = (n3 - .5) * 10;
      d[o] = r + gn; d[o + 1] = gg + gn; d[o + 2] = bb + gn; d[o + 3] = 255;
    }
  }
  cx.putImageData(im, 0, 0);
  const tex = new T.CanvasTexture(cv); tex.anisotropy = 8; return tex;
}
function buildTerrain(scene) {
  const g = new T.PlaneGeometry(Wm, Hm, D.C - 1, D.R - 1); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = Hg[i] - 16; p.setY(i, v > 0 ? v * EX : v); }
  g.computeVertexNormals();
  const mesh = new T.Mesh(g, new T.MeshLambertMaterial({ map: groundTexture() }));
  scene.add(mesh);
  // kutunun dışı: ufka kadar süren kaba arazi
  const AW = 110000, seg = 180, a = new T.PlaneGeometry(AW, AW, seg, seg); a.rotateX(-Math.PI / 2);
  const ap = a.attributes.position;
  for (let i = 0; i < ap.count; i++) {
    const x = ap.getX(i), z = ap.getZ(i);
    const cxx = clamp(x, -Wm / 2 + 40, Wm / 2 - 40), czz = clamp(z, -Hm / 2 + 40, Hm / 2 - 40);
    const dist = Math.hypot(x - cxx, z - czz);
    let y;
    if (dist < 1 && Math.abs(x) < Wm / 2 - 320 && Math.abs(z) < Hm / 2 - 320) y = -80;
    else {
      const sea = sdAt(cxx, czz) < 0 || (z > Hm / 2 && x < 4200 && x > -30000) || (z > Hm / 2 + 6000 && x < 9000);
      if (sea) y = -12;
      else { const f = Math.exp(-dist / 5000); y = Math.max(1.5, hAt(cxx, czz) * f + (1 - f) * EX * (25 + 130 * fbm(x / 6000, z / 6000))) - 1.2; }
    }
    ap.setY(i, y);
  }
  a.computeVertexNormals();
  const apron = new T.Mesh(a, new T.MeshLambertMaterial({ color: 0x8e8c64 }));
  scene.add(apron);
  return mesh;
}

/* ---------- su ---------- */
function buildWater(scene, U) {
  const sdTex = new T.DataTexture(SDg, D.C, D.R, T.LuminanceFormat); sdTex.minFilter = sdTex.magFilter = T.LinearFilter; sdTex.needsUpdate = true;
  const mat = new T.ShaderMaterial({
    uniforms: Object.assign({ sdTex: { value: sdTex }, box: { value: new T.Vector2(Wm, Hm) } }, U),
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      precision highp float;
      varying vec3 vW; uniform float uTime; uniform vec3 sunDir,sunCol,zen,hor,deep,shallow,fogCol; uniform float fogNear,fogFar,sunI,night;
      uniform sampler2D sdTex; uniform vec2 box;
      float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 p=vW.xz; float dist=length(cameraPosition-vW);
        float att=1./(1.+dist/600.);
        vec2 g=vec2(0.);
        g+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))/9.+uTime*1.3)*.09;
        g+=vec2(-.5,.86)*cos(dot(p,vec2(-.5,.86))/15.+uTime*1.0)*.08;
        g+=vec2(.2,-.98)*cos(dot(p,vec2(.2,-.98))/27.+uTime*.8)*.07;
        g+=vec2(.95,-.3)*cos(dot(p,vec2(.95,-.3))/55.+uTime*.6)*.05;
        g+=(vec2(vn(p/6.+uTime*.25),vn(p/6.-uTime*.2+9.))-.5)*.22;
        g*=mix(.03,1.,att);
        g+=(vec2(vn(p/140.+uTime*.03),vn(p/140.+31.))-.5)*.07+(vec2(vn(p/31.+uTime*.08),vn(p/31.+17.))-.5)*.06*(1.-att);
        vec3 n=normalize(vec3(-g.x,1.,-g.y));
        vec3 V=normalize(cameraPosition-vW);
        float F=.03+.97*pow(1.-max(dot(n,V),0.),5.);
        vec3 R=reflect(-V,n); R.y=abs(R.y);
        vec3 sky=mix(hor,zen,pow(R.y,.55));
        vec2 uv=p/box+.5; float inb=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
        float sd=(texture2D(sdTex,uv).r*255.-128.)*8.;
        float sh=smoothstep(-220.,-6.,sd)*inb;
        vec3 base=mix(deep,shallow,sh*.75);
        base*=.86+.28*vn(p/900.+3.);
        vec3 col=mix(base,sky,clamp(F,0.,1.)*.92);
        float sp=pow(max(dot(R,sunDir),0.),260.)*2.2+pow(max(dot(R,sunDir),0.),28.)*.22;
        col+=sunCol*sp*sunI;
        float foam=smoothstep(-26.,-3.,sd)*inb*smoothstep(.45,.8,vn(p/5.+vec2(uTime*.5,0.)));
        col=mix(col,vec3(.92,.94,.93)*(1.-night*.6),foam*.45);
        col=mix(col,fogCol,smoothstep(fogNear,fogFar,dist));
        gl_FragColor=vec4(col,1.);
      }`
  });
  const m = new T.Mesh(new T.PlaneGeometry(120000, 120000).rotateX(-Math.PI / 2), mat); m.position.y = 0; m.renderOrder = 1;
  scene.add(m); return m;
}

/* ---------- gök ---------- */
function buildSky(scene, U) {
  const mat = new T.ShaderMaterial({
    uniforms: U, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      precision highp float; varying vec3 vD; uniform vec3 sunDir,sunCol,zen,hor,fogCol; uniform float uTime,sunI,night;
      float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+5.)*.25+vn(p*4.1+9.)*.125+vn(p*8.2)*.0625; }
      void main(){
        vec3 d=normalize(vD); float h=max(d.y,0.);
        vec3 col=mix(hor,zen,pow(h,.5));
        col=mix(col,fogCol,pow(1.-h,14.));
        float s=max(dot(d,sunDir),0.);
        col+=sunCol*(pow(s,900.)*4.+pow(s,60.)*.35+pow(s,6.)*.22)*sunI;
        vec2 cp=d.xz/(d.y+.22)*1.6+vec2(uTime*.004,0.);
        float c=smoothstep(.52,.86,fbm(cp*vec2(.7,1.6)))*smoothstep(.02,.3,d.y);
        vec3 cc=mix(hor,vec3(1.),.45)+sunCol*pow(s,3.)*.5*sunI;
        col=mix(col,cc,c*.55);
        float st=step(.9985,h21(floor(d.xz/(d.y+.4)*260.)))*night*smoothstep(.1,.5,d.y);
        col+=vec3(st)*.7;
        if(d.y<0.) col=mix(fogCol,col,.0);
        gl_FragColor=vec4(col,1.);
      }`
  });
  const m = new T.Mesh(new T.SphereGeometry(60000, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -1; scene.add(m); return m;
}

function windowMaterial(U) {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = sh => { sh.uniforms.uLit = U.lit;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float win; varying float vWin; varying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin=win; vWp=(modelMatrix*vec4(position,1.)).xyz; vWn=normalize(mat3(modelMatrix)*normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWin; varying vec3 vWp; varying vec3 vWn; uniform float uLit;').replace('#include <color_fragment>', `#include <color_fragment>
      float wm=0.; vec2 wg=vec2(0.);
      if(vWin>.5 && abs(vWn.y)<.4){ float u=dot(vWp.xz,vec2(-vWn.z,vWn.x)); wg=vec2(u/5.4,vWp.y/5.8); vec2 f=fract(wg); wm=step(.3,f.x)*step(f.x,.7)*step(.28,f.y)*step(f.y,.78); diffuseColor.rgb*=mix(1.,.45,wm); }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if(wm>.5){ float hsh=fract(sin(dot(floor(wg),vec2(12.9898,78.233)))*43758.5453); totalEmissiveRadiance+=vec3(1.,.72,.42)*step(.62,hsh)*uLit*.9; }`); };
  return m;
}

/* şehir dokusu: anıtlar, surlar, evler, ağaçlar */
const C_ = { LEAD: 0x77868b, LEADD: 0x56646a, STONE: 0xd6cdb8, STONE2: 0xc4b9a2, MIN: 0xe6e0d0, TILE: 0xa8573b, BRICK: 0xa5644a, WALL: 0x9c907a, WHITE: 0xe9e3d4, SLATE: 0x4d545c, WOOD: 0x5a4636, IRON: 0x3b3d40, OCHRE: 0xc9a26a };
const EXCL = new Map();
function excl(x, z, r) { const k0 = Math.floor((x - r) / 120), k1 = Math.floor((x + r) / 120), j0 = Math.floor((z - r) / 120), j1 = Math.floor((z + r) / 120); for (let i = k0; i <= k1; i++) for (let j = j0; j <= j1; j++) { const k = i + ',' + j; if (!EXCL.has(k)) EXCL.set(k, []); EXCL.get(k).push([x, z, r * r]); } }
function isExcl(x, z) { const a = EXCL.get(Math.floor(x / 120) + ',' + Math.floor(z / 120)); if (!a) return false; for (const e of a) { const dx = x - e[0], dz = z - e[1]; if (dx * dx + dz * dz < e[2]) return true; } return false; }
function exclRect(x, z, w, d, rot) { const c = Math.cos(rot), s = Math.sin(rot), st = 22; for (let a = -w / 2; a <= w / 2; a += st) for (let b = -d / 2; b <= d / 2; b += st) excl(x + a * c + b * s, z - a * s + b * c, 24); }
function ground(x, z, w, d, rot) { let lo = 1e9, hi = -1e9; const c = Math.cos(rot || 0), s = Math.sin(rot || 0); for (const [a, b] of [[0, 0], [-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { const h = hAt(x + a * w * c + b * d * s, z - a * w * s + b * d * c); lo = Math.min(lo, h); hi = Math.max(hi, h); } return [Math.max(lo, 1), Math.max(hi, 1.5)]; }
const LABELS = [];
function label(name, x, z, y, pri) { LABELS.push({ name, x, y, z, pri: pri || 1 }); }

function minaret(b, fr, x, z, h, y0) {
  const r = (h * .03 + .55) * 1.25;
  part(b, fr, 'box', r * 2.6, h * .16, r * 2.6, x, y0, z, C_.MIN);
  part(b, fr, 'taper', r, h * .68, r, x, y0 + h * .16, z, C_.MIN);
  part(b, fr, 'cyl', r * 1.55, h * .022, r * 1.55, x, y0 + h * .6, z, C_.STONE2);
  if (h > 50 * SC) part(b, fr, 'cyl', r * 1.5, h * .02, r * 1.5, x, y0 + h * .73, z, C_.STONE2);
  part(b, fr, 'cone', r * .95, h * .17, r * .95, x, y0 + h * .83, z, C_.LEADD);
}
function mosque(b, lat, lon, o) {
  const [x, z] = ll(lat, lon), K = SC, r = o.r * K, h = o.h * K, S = (o.hall || o.r * 4.2) * K;
  const rot = Math.PI - (o.bearing === undefined ? QIBLA : o.bearing) * Math.PI / 180;
  const [lo, hi] = ground(x, z, S, S * (o.court ? 1.9 : 1), rot), y0 = hi, fr = frame(x, y0, z, rot);
  const wc = o.wall || C_.STONE, wallH = h * .46, domeH = r * .85, baseY = h - domeH, tierTop = baseY - h * .07;
  part(b, fr, 'box', S * 1.06, (hi - lo) + 6, S * 1.06, 0, -(hi - lo) - 6, 0, C_.STONE2);
  b.win = 1; part(b, fr, 'box', S, wallH, S, 0, 0, 0, wc);
  part(b, fr, 'box', S * .7, tierTop - wallH, S * .7, 0, wallH, 0, wc); b.win = 0;
  part(b, fr, 'cyl', r * 1.05, baseY - tierTop + .5, r * 1.05, 0, tierTop, 0, wc);
  part(b, fr, 'dome', r, domeH, r, 0, baseY, 0, C_.LEAD);
  part(b, fr, 'cyl', r * .05, r * .28, r * .05, 0, h - 1, 0, 0xc9a94a);
  const sy = wallH + (tierTop - wallH) * .2, sr = r * .72;
  if (o.semi >= 2) for (const s of [-1, 1]) part(b, fr, 'dome', sr, sr * .8, sr, 0, sy, s * r * .98, C_.LEAD);
  if (o.semi >= 4) for (const s of [-1, 1]) part(b, fr, 'dome', sr, sr * .8, sr, s * r * .98, sy, 0, C_.LEAD);
  const cr = S * .11;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) part(b, fr, 'dome', cr, cr * .8, cr, sx * S * .37, wallH, sz * S * .37, C_.LEAD);
  if (o.butt) for (const sx of [-1, 1]) for (const sz of [-.3, .3]) part(b, fr, 'box', S * .16, h * .52, S * .2, sx * S * .56, 0, sz * S, o.butt);
  let cd = 0;
  if (o.court) {
    cd = S * .86; const ch = h * .2, t = S * .11;
    part(b, fr, 'box', S, ch, t, 0, 0, -S / 2 - cd + t / 2, wc);
    for (const sx of [-1, 1]) part(b, fr, 'box', t, ch, cd, sx * (S / 2 - t / 2), 0, -S / 2 - cd / 2, wc);
    const n = 5, dr = t * .48;
    for (let i = 0; i < n; i++) { const u = (i + .5) / n; part(b, fr, 'dome', dr, dr * .8, dr, (u - .5) * S, ch, -S / 2 - cd + t / 2, C_.LEAD); for (const sx of [-1, 1]) part(b, fr, 'dome', dr, dr * .8, dr, sx * (S / 2 - t / 2), ch, -S / 2 - u * cd, C_.LEAD); part(b, fr, 'dome', dr, dr * .8, dr, (u - .5) * S, wallH * .55, -S / 2 - t * .4, C_.LEAD); }
    part(b, fr, 'box', S * .98, wallH * .55, t * .8, 0, 0, -S / 2 - t * .4, wc);
  }
  const mh = o.min[1] * K, n = o.min[0], e = S / 2 + 1.5;
  let P = [];
  if (o.minPos === 'corners') P = [[-e, -e, 1], [e, -e, 1], [-e, e, 1], [e, e, 1]];
  else { if (n === 1) P = [[e, -S / 2, 1]]; if (n >= 2) P = [[-e, -S / 2, 1], [e, -S / 2, 1]]; if (n >= 4) P.push([-e, -S / 2 - cd, .76], [e, -S / 2 - cd, .76]); if (n >= 6) P.push([-e, S / 2, 1], [e, S / 2, 1]); }
  for (const q of P) minaret(b, fr, q[0], q[1], mh * q[2], 0);
  if (o.kul) for (const sx of [-1, 1]) { const kx = sx * S * 1.25, kl = S * 1.5, kw = S * .28, kh = h * .13; part(b, fr, 'box', kw, kh + 4, kl, kx, -4, -S * .2, C_.STONE2); for (let i = 0; i < 7; i++) part(b, fr, 'dome', kw * .36, kw * .3, kw * .36, kx, kh, -S * .2 + (i / 6 - .5) * kl * .9, C_.LEAD); }
  exclRect(x, z, S * (o.kul ? 2.9 : 1.12), S * 1.15 + cd * 2.1, -rot);
  if (o.name) label(o.name, x, z, y0 + h + mh * .25, o.pri);
}
function smallMosque(b, x, z, R) {
  const rot = Math.PI - QIBLA * Math.PI / 180, y0 = hAt(x, z), fr = frame(x, y0, z, rot), s = (10 + R() * 6) * SC, hh = (6.5 + R() * 3) * SC;
  part(b, fr, 'box', s, hh + 5, s, 0, -5, 0, C_.STONE);
  if (R() < .72) part(b, fr, 'dome', s * .47, s * .38, s * .47, 0, hh, 0, C_.LEAD); else part(b, fr, 'pyr', s * 1.12, s * .32, s * 1.12, 0, hh, 0, C_.TILE);
  minaret(b, fr, s / 2 + 1, -s / 2, (19 + R() * 9) * SC, 0); excl(x, z, s * .9);
}
function church(b, x, z, R) {
  const rot = R() * .5 + 1.2, y0 = hAt(x, z), fr = frame(x, y0, z, rot), L = (22 + R() * 12) * SC, w = L * .5, hh = (9 + R() * 4) * SC, c = R() < .5 ? 0xcabfa8 : 0xb9a48a;
  part(b, fr, 'box', w, hh + 5, L, 0, -5, 0, c); part(b, fr, 'hip', w * 1.04, hh * .45, L * 1.04, 0, hh, 0, C_.TILE, Math.PI / 2);
  if (R() < .6) { part(b, fr, 'box', w * .3, hh * 1.9, w * .3, w * .3, 0, -L * .5, c); part(b, fr, 'pyr', w * .34, hh * .5, w * .34, w * .3, hh * 1.9, -L * .5, C_.LEADD); }
  else { part(b, fr, 'cyl', w * .3, hh * .35, w * .3, 0, hh * 1.2, 0, c); part(b, fr, 'dome', w * .32, w * .26, w * .32, 0, hh * 1.55, 0, C_.LEAD); }
  excl(x, z, L * .7);
}
/* büyük kütle: kışla, saray, mektep */
function block(b, lat, lon, o) {
  const [x, z] = o.xz || ll(lat, lon), w = o.w * SC, d = o.d * SC, h = o.h * SC, rot = Math.PI - (o.bearing || 0) * Math.PI / 180;
  const [lo, hi] = ground(x, z, w, d, rot), y0 = (lo + hi) / 2, fr = frame(x, y0, z, rot), wc = o.col || C_.STONE, rc = o.roof === undefined ? C_.TILE : o.roof, pl = (hi - lo) / 2 + 5;
  const rh = o.rh === undefined ? h * .22 : o.rh * SC; b.win = 1;
  if (o.court) {
    const t = Math.min(w, d) * (o.t || .2);
    for (const s of [-1, 1]) { part(b, fr, 'box', w, h + pl, t, 0, -pl, s * (d / 2 - t / 2), wc); if (rc) part(b, fr, 'hip', w * 1.02, rh, t * 1.1, 0, h, s * (d / 2 - t / 2), rc); part(b, fr, 'box', t, h + pl, d - 2 * t, s * (w / 2 - t / 2), -pl, 0, wc); if (rc) part(b, fr, 'hip', (d - 2 * t) * 1.02, rh, t * 1.1, s * (w / 2 - t / 2), h, 0, rc, Math.PI / 2); }
  } else {
    part(b, fr, 'box', w, h + pl, d, 0, -pl, 0, wc);
    if (rc) { if (w >= d) part(b, fr, 'hip', w * 1.03, rh, d * 1.05, 0, h, 0, rc); else part(b, fr, 'hip', d * 1.03, rh, w * 1.05, 0, h, 0, rc, Math.PI / 2); }
  }
  if (o.towers) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const tw = o.towers.w * SC, th = o.towers.h * SC; part(b, fr, 'box', tw, th + pl, tw, sx * (w / 2 - tw * .3), -pl, sz * (d / 2 - tw * .3), wc); part(b, fr, 'pyr', tw * 1.1, th * (o.towers.sp || .35), tw * 1.1, sx * (w / 2 - tw * .3), th, sz * (d / 2 - tw * .3), o.towers.col || C_.LEADD); }
  if (o.mid) { const mw = w * o.mid.w, mh = h * o.mid.h; part(b, fr, 'box', mw, mh, d * 1.06, 0, 0, 0, wc); if (rc) part(b, fr, 'hip', mw * 1.04, rh * 1.2, d * 1.1, 0, mh, 0, rc); }
  b.win = 0;
  if (o.domes) for (let i = 0; i < o.domes; i++) { const u = (i + .5) / o.domes - .5, dr = Math.min(w / o.domes, d) * .42; part(b, fr, 'dome', dr, dr * .8, dr, u * w, h, 0, C_.LEAD); }
  exclRect(x, z, w * 1.02, d * 1.02, -rot);
  if (o.name) label(o.name, x, z, y0 + h * 1.6 + 14, o.pri);
  return { x, z, y0, fr, w, d, h };
}
function wallLine(b, pts, o) {
  const h = (o.h || 11) * SC, th = (o.th || 4.5) * SC; let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 34)), rot = Math.atan2(-(bz - az), bx - ax);
    for (let k = 0; k < n; k++) {
      const u0 = k / n, u1 = (k + 1) / n, mx = lerp(ax, bx, (u0 + u1) / 2), mz = lerp(az, bz, (u0 + u1) / 2);
      if (sdAt(mx, mz) < -4 && !o.sea) continue;
      const y = Math.max(.5, Math.min(hAt(lerp(ax, bx, u0), lerp(az, bz, u0)), hAt(lerp(ax, bx, u1), lerp(az, bz, u1))));
      const gap = o.ruin && hash2(mx, mz) < o.ruin;
      const fr = frame(mx, y - 4, mz, rot);
      part(b, fr, 'box', L / n + .6, (gap ? h * .45 : h) + 4, th, 0, 0, 0, o.col || C_.WALL);
      excl(mx, mz, 20);
      acc += L / n;
      if (acc >= (o.every || 62) * SC * .8) { acc = 0; const tw = (o.tw || 9) * SC, thh = (o.towerH || 17) * SC * (gap ? .7 : 1); part(b, fr, hash2(mz, mx) < .3 ? 'cyl6' : 'box', hash2(mz, mx) < .3 ? tw * .6 : tw, thh + 4, hash2(mz, mx) < .3 ? tw * .6 : tw * 1.1, 0, 0, o.side ? o.side * tw * .45 : 0, o.col || C_.WALL); }
    }
  }
}
function ribbon(b, pts, w, col, lift) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 28)), nx = -(bz - az) / L * w / 2, nz = (bx - ax) / L * w / 2;
    for (let k = 0; k < n; k++) {
      const x0 = lerp(ax, bx, k / n), z0 = lerp(az, bz, k / n), x1 = lerp(ax, bx, (k + 1) / n), z1 = lerp(az, bz, (k + 1) / n);
      if (!inBox(x0, z0)) continue;
      const y0 = Math.max(hAt(x0, z0), 1) + lift, y1 = Math.max(hAt(x1, z1), 1) + lift;
      b.quad([x0 - nx, y0, z0 - nz], [x0 + nx, y0, z0 + nz], [x1 + nx, y1, z1 + nz], [x1 - nx, y1, z1 - nz], col);
      excl((x0 + x1) / 2, (z0 + z1) / 2, 15);
    }
  }
}
function pontoonBridge(b, a, c, o) {
  // kıyıdan kıyıya: su üstünde kalan kısmı bul
  let [ax, az] = a, [bx, bz] = c; const L0 = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L0, uz = (bz - az) / L0;
  let s0 = 0, s1 = L0; for (let s = 0; s < L0; s += 4) { if (sdAt(ax + ux * s, az + uz * s) < 0) { s0 = s - 22; break; } } for (let s = L0; s > 0; s -= 4) { if (sdAt(ax + ux * s, az + uz * s) < 0) { s1 = s + 22; break; } }
  const L = s1 - s0, mx = ax + ux * (s0 + s1) / 2, mz = az + uz * (s0 + s1) / 2, rot = Math.atan2(-uz, ux), fr = frame(mx, 0, mz, rot), w = o.w * SC, dy = o.y || 5;
  part(b, fr, 'box', L, 1.1, w, 0, dy, 0, o.deck || 0x7a6650);
  for (const s of [-1, 1]) part(b, fr, 'box', L, 1.5, .7, 0, dy + 1.1, s * w / 2, C_.IRON);
  const n = Math.round(L / 34); for (let i = 0; i < n; i++) { const u = (i + .5) / n - .5; if (Math.abs(u) < .035) continue; part(b, fr, 'box', 12, dy + 1, w * 1.25, u * L, -1, 0, 0x2e3033); }
  if (o.kiosks) for (const u of [-.3, .3]) for (const s of [-1, 1]) { part(b, fr, 'box', 16, 5, 6, u * L, dy + 1, s * (w / 2 + 3), 0xcfc6ae); part(b, fr, 'hip', 17, 2.4, 7, u * L, dy + 6, s * (w / 2 + 3), 0x6c7478); }
  for (let i = 0; i <= 14; i++) for (const s of [-1, 1]) part(b, fr, 'cyl', .25, 7, .25, (i / 14 - .5) * L * .96, dy + 1, s * w * .47, C_.IRON);
  return { mx, mz, ux, uz, L, y: dy + 1.1, w };
}

/* ---------- anıtlar ---------- */
const RAIL_EU = [[-44, 255], [29, 328], [73, 389], [85, 409], [110, 442], [130, 457], [153, 464], [200, 458], [242, 448], [292, 438], [326, 452], [398, 497], [422, 522], [444, 558], [449, 576], [460, 606], [481, 632], [550, 672], [556, 675], [757, 721], [810, 731], [874, 723], [931, 705], [1010, 695], [1069, 689], [1114, 682], [1151, 677], [1247, 700], [1297, 737], [1320, 756], [1351, 791], [1371, 835], [1378, 873], [1376, 941], [1371, 961], [1353, 977], [1328, 983], [1306, 975], [1234, 956], [1205, 955]].map(p => u5(p[0], p[1]));
const RAIL_AS = [[1914, 542], [1971, 586], [2001, 607], [2037, 616], [2060, 614], [2081, 601], [2094, 581], [2129, 516], [2146, 490], [2161, 479], [2181, 465], [2226, 419], [2251, 386], [2285, 331], [2304, 287], [2310, 263], [2323, 219], [2337, 199], [2452, 130], [2492, 126], [2692, 165], [2727, 151], [2787, 98]].map(p => u5(p[0], p[1]));
const LANDWALL = [[255, 379], [263, 411], [283, 434], [286, 494], [272, 568], [259, 616], [261, 623], [260, 643], [274, 695], [283, 754], [288, 802], [297, 806], [298, 822], [292, 828], [295, 869], [285, 918], [287, 936], [295, 979], [326, 1050], [355, 1102], [405, 1160], [455, 1225], [488, 1260], [514, 1303], [583, 1359], [594, 1373], [578, 1434], [605, 1493], [622, 1510], [640, 1532]].map(p => u5(p[0], p[1]));
const SEAWALLS = [[[341, 418], [348, 436], [374, 453], [384, 466], [389, 480], [411, 507], [438, 523], [460, 573], [463, 600]], [[1353, 764], [1365, 797], [1365, 807], [1373, 820], [1385, 858], [1389, 899], [1380, 920], [1382, 942], [1376, 953]], [[1147, 728], [1146, 718], [1153, 710], [1163, 712], [1173, 723]], [[1182, 675], [1186, 673], [1189, 680], [1209, 675]], [[1255, 677], [1270, 685]]].map(a => a.map(p => u5(p[0], p[1])));
const BRIDGES = {};
function buildLandmarks(scene) {
  const b = new Builder();
  const M = (name, lat, lon, r, h, n, mh, extra) => mosque(b, lat, lon, Object.assign({ name, r, h, min: [n, mh] }, extra || {}));
  // selatin camileri (konum: OSM)
  M('Ayasofya', 41.00851, 28.98000, 15.5, 55.6, 4, 60, { hall: 74, semi: 2, bearing: 123, wall: 0xc79f6c, butt: 0xb9805c, minPos: 'corners', pri: 3 });
  M('Sultanahmet Camii', 41.00541, 28.97665, 11.75, 43, 6, 64, { hall: 53, semi: 4, court: 1, pri: 3 });
  M('Süleymaniye', 41.01624, 28.96382, 13.25, 53, 4, 72, { hall: 59, semi: 2, court: 1, kul: 1, pri: 3 });
  M('Fatih Camii', 41.01975, 28.94976, 13, 44, 2, 58, { hall: 52, semi: 4, court: 1, kul: 1, pri: 2 });
  M('Şehzade Camii', 41.01388, 28.95708, 9.5, 37, 2, 55, { hall: 40, semi: 4, court: 1 });
  M('Beyazıt Camii', 41.01028, 28.96528, 8.5, 40, 2, 52, { hall: 40, semi: 2, court: 1, pri: 2 });
  M('Yavuz Selim Camii', 41.02661, 28.95130, 12.25, 33, 2, 48, { hall: 38, court: 1, pri: 2 });
  M('Yeni Cami', 41.01695, 28.97208, 8.75, 36, 2, 52, { hall: 41, semi: 4, court: 1, pri: 3 });
  M('Nuruosmaniye', 41.01028, 28.97056, 12.5, 43, 2, 54, { hall: 36 });
  M('Laleli Camii', 41.01007, 28.95657, 6.25, 28, 2, 44, { hall: 28, court: 1 });
  M('Mihrimah Sultan', 41.0291, 28.9357, 10, 37, 1, 48, { hall: 34, court: 1 });
  M(null, 41.01768, 28.96872, 7.6, 24, 1, 38, { hall: 26 });                       // Rüstem Paşa
  M('Kılıç Ali Paşa', 41.02642, 28.98095, 6.3, 26, 1, 40, { hall: 28, semi: 2 });
  M('Nusretiye', 41.02740, 28.98310, 7.5, 33, 2, 52, { hall: 24 });
  M('Dolmabahçe Camii', 41.0366, 28.9955, 7.5, 30, 2, 46, { hall: 24 });
  M('Ortaköy Camii', 41.04731, 29.02679, 6, 26, 2, 40, { hall: 20 });
  M(null, 41.04941, 29.00998, 5, 24, 1, 34, { hall: 20 });                          // Yıldız Hamidiye
  M('Mihrimah (İskele) Camii', 41.02682, 29.01597, 5.7, 26, 2, 40, { hall: 28, semi: 2, pri: 2 });
  M('Yeni Valide Camii', 41.02478, 29.01504, 7.5, 30, 2, 44, { hall: 30, semi: 4, court: 1 });
  M(null, 41.01891, 29.02363, 6.3, 26, 2, 40, { hall: 28, court: 1 });              // Atik Valide
  M('Selimiye Camii', 41.00966, 29.01634, 7.4, 30, 2, 46, { hall: 26 });
  M(null, 41.02594, 29.01136, 4, 15, 1, 24, { hall: 14 });                          // Şemsi Paşa
  M('Eyüp Sultan', 41.04801, 28.93374, 8.75, 30, 2, 44, { hall: 30, semi: 4, court: 1 });
  M(null, 41.02505, 28.96781, 5.9, 24, 1, 38, { hall: 24 });                        // Azapkapı Sokollu
  M(null, 41.04456, 28.96600, 4.5, 18, 1, 36, { hall: 34 });                        // Piyale Paşa
  M(null, 41.00274, 28.97220, 8, 22, 1, 32, { hall: 28, wall: 0xb99a7a });          // Küçük Ayasofya
  M(null, 41.00619, 28.93502, 8.5, 28, 1, 42, { hall: 30 });                        // Hekimoğlu Ali Paşa
  M(null, 41.01003, 28.95289, 5, 26, 2, 40, { hall: 22 });                          // Aksaray Valide
  M(null, 41.01970, 28.95718, 6, 20, 1, 30, { hall: 34, wall: 0xb08a70 });          // Zeyrek
  M(null, 41.02908, 28.94640, 5, 18, 1, 28, { hall: 24, wall: 0xb08a70 });          // Fethiye
  M(null, 41.03121, 28.93904, 5, 17, 1, 26, { hall: 24, wall: 0xb08a70 });          // Kariye
  M(null, 41.00858, 28.94193, 5.6, 22, 1, 34, { hall: 24 });                        // Haseki
  M(null, 41.00771, 28.94506, 6, 24, 1, 36, { hall: 24 });                          // Cerrahpaşa

  // Aya İrini, Topkapı Sarayı
  { const [x, z] = ll(41.00983, 28.98095), y = hAt(x, z), fr = frame(x, y, z, Math.PI - 125 * Math.PI / 180); part(b, fr, 'box', 30 * SC, 17 * SC + 5, 44 * SC, 0, -5, 0, 0xb18a70); part(b, fr, 'cyl', 9 * SC, 5 * SC, 9 * SC, 0, 17 * SC, 4, 0xb18a70); part(b, fr, 'dome', 9.5 * SC, 7 * SC, 9.5 * SC, 0, 22 * SC, 4, C_.LEAD); exclRect(x, z, 50, 70, 0); }
  { const br = 28, A = (lat, lon, w, d, h, o) => block(b, lat, lon, Object.assign({ w, d, h, bearing: br, col: 0xd9d1bd, roof: C_.LEAD, rh: 2 }, o || {}));
    A(41.0109, 28.9838, 150, 14, 7); A(41.0122, 28.9831, 14, 150, 7); A(41.0116, 28.9853, 14, 120, 8); A(41.0131, 28.9847, 130, 14, 7); A(41.0138, 28.9852, 60, 40, 9, { roof: C_.LEAD, domes: 3 });
    A(41.0128, 28.9826, 70, 60, 10, { domes: 4 }); A(41.0134, 28.9833, 46, 40, 9, { domes: 3 });
    const [x, z] = ll(41.0124, 28.9834), y = hAt(x, z), fr = frame(x, y, z, 0); part(b, fr, 'box', 8 * SC, 34 * SC, 8 * SC, 0, 0, 0, 0xe0d9c8); part(b, fr, 'pyr', 9 * SC, 14 * SC, 9 * SC, 0, 34 * SC, 0, C_.LEADD);
    const [kx, kz] = ll(41.0111, 28.9856); for (let i = 0; i < 10; i++) { const fx = kx + Math.sin(br * Math.PI / 180) * (i - 4.5) * 14, fz = kz - Math.cos(br * Math.PI / 180) * (i - 4.5) * 14, f2 = frame(fx, hAt(fx, fz), fz, 0); part(b, f2, 'dome', 5.5, 5, 5.5, 0, 9 * SC, 0, C_.LEAD); part(b, f2, 'cyl', 1.2, 9, 1.2, 0, 13 * SC, 0, C_.STONE2); }
    label('Topkapı Sarayı', x, z, y + 90, 3);
    }
  // Beyazıt Yangın Kulesi + Harbiye Nezareti (bugünkü İÜ merkez bina) + kapı
  { const [x, z] = ll(41.01279, 28.96490), y = hAt(x, z), fr = frame(x, y, z, 0), H = 78 * SC;
    part(b, fr, 'taper', 4.6 * SC, H * .72, 4.6 * SC, 0, 0, 0, 0xe7e1d2); part(b, fr, 'cyl', 5.6 * SC, H * .06, 5.6 * SC, 0, H * .72, 0, 0xd6cdb8); part(b, fr, 'cyl', 3.6 * SC, H * .08, 3.6 * SC, 0, H * .78, 0, 0xe7e1d2); part(b, fr, 'cyl', 2.8 * SC, H * .05, 2.8 * SC, 0, H * .86, 0, 0xe7e1d2); part(b, fr, 'cone', 3.2 * SC, H * .1, 3.2 * SC, 0, H * .91, 0, C_.LEADD);
    label('Beyazıt Kulesi', x, z, y + H + 16, 2);
    block(b, 41.0133, 28.9637, { w: 170, d: 62, h: 22, bearing: 62, col: 0xd8ccb0, roof: C_.LEAD, rh: 4, mid: { w: .22, h: 1.25 }, name: 'Harbiye Nezareti', pri: 2 });
    const [px, pz] = ll(41.01090, 28.96367), py = hAt(px, pz), pf = frame(px, py, pz, Math.PI - 152 * Math.PI / 180);
    part(b, pf, 'box', 26, 20, 7, 0, 0, 0, 0xd8ccb0); for (const s of [-1, 1]) { part(b, pf, 'box', 10, 27, 10, s * 17, 0, 0, 0xd8ccb0); part(b, pf, 'pyr', 4, 6, 4, s * 17, 27, 0, 0xd8ccb0); }
    excl(px, pz, 110); const [mx, mz] = ll(41.0118, 28.9641); excl(mx, mz, 130);
  }
  // Kapalıçarşı, Mısır Çarşısı, hanlar
  { const [x, z] = ll(41.0107, 28.9680), y = hAt(x, z), fr = frame(x, y, z, Math.PI - 62 * Math.PI / 180), w = 250, d = 180; part(b, fr, 'box', w, 14, d, 0, -6, 0, 0xcfc4ac); for (let i = 0; i < 13; i++) for (let j = 0; j < 9; j++) part(b, fr, 'dome', 7.4, 4.6, 7.4, (i / 12 - .5) * w * .92, 8, (j / 8 - .5) * d * .9, C_.LEAD); exclRect(x, z, w * 1.1, d * 1.1, -(Math.PI - 62 * Math.PI / 180)); label('Kapalıçarşı', x, z, y + 40, 1); }
  { const [x, z] = ll(41.0166, 28.9706), y = hAt(x, z), fr = frame(x, y, z, Math.PI - 150 * Math.PI / 180); part(b, fr, 'box', 120, 15, 22, 0, -5, 0, 0xc9b79a); part(b, fr, 'box', 22, 15, 90, -49, -5, 50, 0xc9b79a); for (let i = 0; i < 9; i++) part(b, fr, 'dome', 5.5, 4, 5.5, (i / 8 - .5) * 108, 10, 0, C_.LEAD); for (let i = 0; i < 6; i++) part(b, fr, 'dome', 5.5, 4, 5.5, -49, 10, 14 + i * 14, C_.LEAD); excl(x, z, 90); }
  for (const [la, lo, w, d] of [[41.0138, 28.9682, 80, 60], [41.0150, 28.9700, 60, 60], [41.0126, 28.9702, 70, 50], [41.0158, 28.9668, 60, 44], [41.0236, 28.9715, 56, 44], [41.0229, 28.9702, 40, 40]]) block(b, la, lo, { w, d, h: 11, bearing: 60, court: 1, t: .26, col: 0xbfb39a, roof: C_.LEAD, rh: 2.5 });
  // Bab-ı Ali, Düyun-u Umumiye, Postane, Darülfünun (Adliye)
  block(b, 41.0115, 28.9778, { w: 110, d: 50, h: 15, bearing: 20, col: 0xd9cfb6 });
  block(b, 41.0137, 28.9755, { w: 100, d: 60, h: 20, bearing: 25, col: 0xcbbda0, roof: C_.LEAD, rh: 3, towers: { w: 12, h: 26, sp: .3 } });
  block(b, 41.0145, 28.9745, { w: 84, d: 50, h: 22, bearing: 115, col: 0xd5cab2, roof: C_.LEAD, rh: 3 });
  block(b, 41.0073, 28.9798, { w: 125, d: 46, h: 21, bearing: 35, col: 0xd9c9a5, roof: C_.TILE, mid: { w: .2, h: 1.2 } });
  // Sirkeci Garı
  block(b, 41.01525, 28.97703, { w: 120, d: 26, h: 12, bearing: 100, col: 0xd29a7a, roof: C_.SLATE, mid: { w: .22, h: 1.6 }, towers: { w: 7, h: 18, sp: .5 }, name: 'Sirkeci Garı', pri: 2 });
  // Valens / Bozdoğan Kemeri
  { const a = ll(41.0172, 28.9512), c = ll(41.0149, 28.9598), L = Math.hypot(c[0] - a[0], c[1] - a[1]), rot = Math.atan2(-(c[1] - a[1]), c[0] - a[0]); let top = 0; for (let s = 0; s <= 1; s += .05) top = Math.max(top, hAt(lerp(a[0], c[0], s), lerp(a[1], c[1], s))); top += 5;
    const n = Math.round(L / 13); for (let i = 0; i <= n; i++) { const x = lerp(a[0], c[0], i / n), z = lerp(a[1], c[1], i / n), y = hAt(x, z), fr = frame(x, y - 3, z, rot); if (top - y > 4) part(b, fr, 'box', 5.5, top - y + 3 - 3.5, 7.5, 0, 0, 0, 0xb3a58c); excl(x, z, 22); }
    part(b, frame((a[0] + c[0]) / 2, top - 4.5, (a[1] + c[1]) / 2, rot), 'box', L, 4.5, 7.5, 0, 0, 0, 0xb3a58c); label('Bozdoğan Kemeri', (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, top + 30, 1); }
  // surlar
  wallLine(b, LANDWALL, { h: 12, every: 58, towerH: 19, ruin: .22, side: -1 });
  for (const s of SEAWALLS) wallLine(b, s, { h: 9, every: 70, towerH: 14, ruin: .3 });
  { const P = [[292, 484], [309, 488], [322, 475], [318, 456], [294, 448]].map(p => u5(p[0], p[1])); wallLine(b, P.concat([P[0]]), { h: 13, every: 400, towerH: 13 }); for (const [x, z] of P) { const fr = frame(x, hAt(x, z) - 3, z, 0); part(b, fr, 'cyl', 10 * SC, 25 * SC, 10 * SC, 0, 0, 0, C_.WALL); part(b, fr, 'cone', 10.5 * SC, 9 * SC, 10.5 * SC, 0, 25 * SC, 0, 0x6b5a4a); } const c = u5(307, 470); excl(c[0], c[1], 150); label('Yedikule', c[0], c[1], hAt(c[0], c[1]) + 70, 2); }
  { const c = LANDWALL[23]; label('Edirnekapı', c[0], c[1], hAt(c[0], c[1]) + 60, 1); }
  // demiryolu
  ribbon(b, RAIL_EU, 9, 0x4b443c, .7); ribbon(b, RAIL_AS, 9, 0x4b443c, .7);
  // Galata Kulesi (1875-1965 arası külahsız, iki katlı üst yapı)
  { const [x, z] = ll(41.02563, 28.97421), y = hAt(x, z), fr = frame(x, y, z, 0), R = 8.3 * SC, H = 46 * SC;
    part(b, fr, 'taper', R, H, R, 0, -4, 0, 0xcfc6b0); part(b, fr, 'cyl', R * .95, 2.2 * SC, R * .95, 0, H - 4, 0, 0xb9ae98); part(b, fr, 'cyl', R * .72, 7 * SC, R * .72, 0, H - 4 + 2.2 * SC, 0, 0xd9d0bb); part(b, fr, 'cyl', R * .5, 5 * SC, R * .5, 0, H - 4 + 9.2 * SC, 0, 0xd9d0bb); part(b, fr, 'cone', R * .56, 3 * SC, R * .56, 0, H - 4 + 14.2 * SC, 0, C_.LEADD); part(b, fr, 'cyl', .35, 12 * SC, .35, 0, H - 4 + 17 * SC, 0, C_.IRON);
    excl(x, z, 34); label('Galata Kulesi', x, z, y + H + 50, 3); }
  // Kız Kulesi
  { const [x, z] = ll(41.02109, 29.00414), fr = frame(x, 0, z, .4); part(b, fr, 'cyl', 26, 3.2, 26, 0, -1, 0, 0x8d8474); part(b, fr, 'box', 22, 7, 16, 0, 2, 0, 0xe4dccb); part(b, fr, 'hip', 23, 3, 17, 0, 9, 0, C_.TILE); part(b, fr, 'box', 8.5, 20, 8.5, 5, 2, 0, 0xe4dccb); part(b, fr, 'cyl', 4.2, 4, 4.2, 5, 22, 0, 0xe4dccb); part(b, fr, 'cone', 5, 7, 5, 5, 26, 0, C_.LEADD); part(b, fr, 'cyl', .3, 9, .3, 5, 33, 0, C_.IRON); label('Kız Kulesi', x, z, 62, 3); }
  // köprüler
  BRIDGES.galata = pontoonBridge(b, ll(41.0176, 28.9716), ll(41.0229, 28.9744), { w: 25, kiosks: 1 });
  BRIDGES.unkapani = pontoonBridge(b, ll(41.0206, 28.9616), ll(41.0256, 28.9668), { w: 14, deck: 0x6a5846, y: 4 });
  label('Galata Köprüsü (1912)', BRIDGES.galata.mx, BRIDGES.galata.mz, 46, 3); label('Unkapanı Köprüsü', BRIDGES.unkapani.mx, BRIDGES.unkapani.mz, 40, 1);
  // Galata / Pera / Tophane
  block(b, 41.0271, 28.9810, { w: 80, d: 34, h: 13, bearing: 60, col: 0xc9bda3, roof: null, domes: 5, name: 'Tophane-i Amire' });
  { const [x, z] = ll(41.02671, 28.98288), fr = frame(x, hAt(x, z), z, 0); part(b, fr, 'box', 5, 17 * SC, 5, 0, 0, 0, 0xe2dccb); part(b, fr, 'pyr', 5.6, 5, 5.6, 0, 17 * SC, 0, C_.LEADD); }
  block(b, 41.0331, 28.9778, { w: 96, d: 52, h: 19, bearing: 20, col: 0xd9cdb0, name: 'Mekteb-i Sultani' });
  block(b, 41.0385, 28.9865, { w: 150, d: 150, h: 13, bearing: 30, court: 1, t: .12, col: 0xd5c5a2, towers: { w: 12, h: 22, sp: .7, col: 0x6f7c82 }, name: 'Taksim Topçu Kışlası', pri: 2 });
  block(b, 41.0412, 28.9893, { w: 150, d: 110, h: 20, bearing: 35, court: 1, t: .2, col: 0xbdb4a2, name: 'Taşkışla' });
  block(b, 41.0375, 28.9905, { w: 150, d: 40, h: 17, bearing: 40, col: 0xd9cfb9 });
  block(b, 41.0475, 28.9880, { w: 150, d: 70, h: 18, bearing: 15, col: 0xd9cfb9, mid: { w: .2, h: 1.25 }, name: 'Mekteb-i Harbiye' });
  block(b, 41.0360, 28.9838, { w: 60, d: 44, h: 20, bearing: 30, col: 0xcfc3ab });                                         // Alman Sefareti civarı
  block(b, 41.0312, 28.9752, { w: 70, d: 40, h: 22, bearing: 25, col: 0xd9d0bc });                                         // Pera Palas / Tepebaşı
  block(b, 41.0239, 28.9734, { w: 64, d: 30, h: 21, bearing: 70, col: 0xcbbfa6, roof: C_.LEAD, rh: 3, name: 'Bank-ı Osmani' });
  block(b, 41.0234, 28.9763, { w: 150, d: 22, h: 14, bearing: 62, col: 0xd3c8b0, roof: C_.SLATE });                         // Karaköy rıhtım hanları
  block(b, 41.0252, 28.9580, { w: 130, d: 70, h: 18, bearing: 130, court: 1, col: 0xc9b596, name: 'Cibali Tütün Fabrikası' });
  { const [x, z] = ll(41.0297, 28.9494), r = block(b, 41.0297, 28.9494, { w: 60, d: 50, h: 34, bearing: 20, col: 0xa64b3a, roof: 0x7a3a30, name: 'Fener Rum Mektebi', pri: 2 }); part(b, r.fr, 'cyl', 9, 12, 9, 0, 34 * SC, 0, 0xa64b3a); part(b, r.fr, 'dome', 9.5, 9, 9.5, 0, 34 * SC + 12, 0, 0x7a3a30); }
  // Tersane-i Amire
  for (let i = 0; i < 7; i++) { const la = 41.0296 + i * .0008, lo = 28.9652 - i * .0017; block(b, la, lo, { w: 80, d: 22, h: 10, bearing: 35, col: 0xb7ab95, roof: 0x7d6a5a }); }
  block(b, 41.0323, 28.9668, { w: 90, d: 40, h: 20, bearing: 125, col: 0xe1d9c8, roof: C_.LEAD, rh: 3, towers: { w: 9, h: 26, sp: .3 }, name: 'Bahriye Nezareti' });
  { const [x, z] = ll(41.0310, 28.9630); label('Tersane-i Amire', x, z, 60, 2); }
  // Boğaz kıyısı sarayları
  { const br = 58; block(b, 41.03786, 28.99736, { w: 90, d: 40, h: 17, bearing: br, col: C_.WHITE, roof: C_.LEAD, rh: 3 }); block(b, 41.03913, 29.00055, { w: 60, d: 60, h: 30, bearing: br, col: C_.WHITE, roof: C_.LEAD, rh: 5, name: 'Dolmabahçe Sarayı', pri: 3 }); block(b, 41.03979, 29.00190, { w: 110, d: 44, h: 17, bearing: br, col: C_.WHITE, roof: C_.LEAD, rh: 3 }); block(b, 41.0388, 28.9986, { w: 100, d: 36, h: 17, bearing: br, col: C_.WHITE, roof: C_.LEAD, rh: 3 });
    const [x, z] = ll(41.03766, 28.99636), fr = frame(x, hAt(x, z), z, 0); part(b, fr, 'box', 6.5, 24 * SC, 6.5, 0, 0, 0, 0xe4dccb); part(b, fr, 'pyr', 5, 8, 5, 0, 24 * SC, 0, C_.LEADD); }
  { const r = block(b, 41.04347, 29.01531, { w: 240, d: 44, h: 18, bearing: 62, col: 0xc9c0ac, roof: null, court: 1, t: .1, name: 'Çırağan (1910 yangını sonrası)', pri: 1 }); }
  { const [x, z] = ll(41.04232, 28.99392); for (let i = 0; i < 2; i++) { const fx = x + i * 46, fr = frame(fx, hAt(fx, z), z, 0); part(b, fr, 'cyl', 17, 16, 17, 0, 0, 0, 0x4b4e50); } const fr = frame(x + 20, hAt(x + 20, z + 34), z + 34, 0); part(b, fr, 'taper', 2.4, 42, 2.4, 0, 0, 0, 0x8a5a48); excl(x + 20, z, 70); CHIMNEYS.push([x + 20, hAt(x + 20, z + 34) + 44, z + 34]); }
  block(b, 41.0500, 29.0116, { w: 90, d: 40, h: 13, bearing: 30, col: C_.WHITE, name: 'Yıldız Sarayı' });
  block(b, 41.0427, 29.0400, { w: 80, d: 44, h: 16, bearing: 30, col: C_.WHITE, roof: C_.LEAD, rh: 3, name: 'Beylerbeyi Sarayı' });
  // Anadolu yakası
  block(b, 41.0073, 29.0153, { w: 268, d: 200, h: 17, bearing: 25, court: 1, t: .13, col: 0xdcd3bf, roof: C_.TILE, towers: { w: 15, h: 34, sp: .5 }, name: 'Selimiye Kışlası', pri: 3 });
  { const r = block(b, 41.0034, 29.0200, { w: 160, d: 90, h: 20, bearing: 25, court: 1, t: .2, col: 0xd2c3a0, roof: C_.TILE, towers: { w: 12, h: 32, sp: .6 }, name: 'Mekteb-i Tıbbiye-i Şahane', pri: 2 }); }
  { // Haydarpaşa Garı (1909): U planlı, dik arduvaz çatı, denize bakan iki kule
    const [x, z] = ll(40.99655, 29.01900), rot = Math.PI - 215 * Math.PI / 180, fr = frame(x, 2, z, rot), wc = 0xd8c39c, H = 21 * SC;
    part(b, fr, 'box', 120, H + 6, 24, 0, -6, 0, wc); part(b, fr, 'hip', 122, 14, 26, 0, H, 0, C_.SLATE);
    for (const s of [-1, 1]) { part(b, fr, 'box', 24, H + 6, 70, s * 48, -6, -44, wc); part(b, fr, 'hip', 72, 14, 26, s * 48, H, -44, C_.SLATE, Math.PI / 2); part(b, fr, 'cyl', 7.5, H + 12, 7.5, s * 60, -6, 12, wc); part(b, fr, 'cone', 8.4, 15, 8.4, s * 60, H + 6, 12, C_.SLATE); }
    exclRect(x, z, 190, 190, 0); label('Haydarpaşa Garı (1909)', x, z, 95, 3);
    const a = ll(40.9992, 29.0118), c = ll(40.9945, 29.0127), L = Math.hypot(c[0] - a[0], c[1] - a[1]); part(b, frame((a[0] + c[0]) / 2, -1, (a[1] + c[1]) / 2, Math.atan2(-(c[1] - a[1]), c[0] - a[0])), 'box', L, 4, 12, 0, 0, 0, 0x8f8676); }
  { const [x, z] = ll(41.0445, 28.9365); const r = block(b, 41.0445, 28.9365, { w: 120, d: 60, h: 11, bearing: 140, col: 0xc5b79c, name: 'Feshane' }); const fr = frame(x + 50, hAt(x + 50, z), z, 0); part(b, fr, 'taper', 2.2, 36, 2.2, 0, 0, 0, 0x8a5a48); CHIMNEYS.push([x + 50, hAt(x + 50, z) + 38, z]); }
  { const [x, z] = ll(41.03178, 28.94969), fr = frame(x, hAt(x, z), z, .9); part(b, fr, 'box', 16, 16, 30, 0, 0, 0, 0xe8e4da); part(b, fr, 'hip', 17, 6, 31, 0, 16, 0, 0x8c9499, Math.PI / 2); part(b, fr, 'box', 7, 34, 7, 0, 0, -16, 0xe8e4da); part(b, fr, 'pyr', 7.5, 10, 7.5, 0, 34, -16, 0x8c9499); excl(x, z, 40); }
  // küçük camiler ve kiliseler (OSM konumları; 1922 planında meskun görünen yerlerde)
  const R = rng(11), majors = []; for (const l of LABELS) majors.push([l.x, l.z]);
  let nm = 0;
  for (const [la, lo] of D.MQ) { const [x, z] = ll(la, lo); if (!inBox(x, z) || densAt(x, z) < .2 || sdAt(x, z) < 12 || isExcl(x, z)) continue; smallMosque(b, x, z, R); nm++; }
  for (const [la, lo] of D.CH) { const [x, z] = ll(la, lo); if (!inBox(x, z) || densAt(x, z) < .2 || sdAt(x, z) < 12 || isExcl(x, z)) continue; church(b, x, z, R); }
  const mesh = b.mesh(windowMaterial(LIT_U)); scene.add(mesh);
  return { mesh, nm };
}
const CHIMNEYS = [], LIT_U = { lit: { value: 0 } };

/* ---------- evler ---------- */
function wallTextures() {
  const mk = (lit) => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = lit ? '#000' : '#fff'; c.fillRect(0, 0, 128, 128); const R = rng(5);
    if (!lit) { for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(0,0,0,${R() * .06})`; c.fillRect(R() * 128, R() * 128, 2 + R() * 10, 1 + R() * 3); } c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(0, 0, 128, 4); for (const y of [44, 86]) { c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(0, y, 128, 2); } }
    for (let f = 0; f < 3; f++) for (let w = 0; w < 4; w++) { const x = 10 + w * 30, y = 12 + f * 42; if (lit) { if (R() < .32) { c.fillStyle = `rgba(255,${170 + R() * 50 | 0},${80 + R() * 50 | 0},${.6 + R() * .4})`; c.fillRect(x, y, 14, 22); } } else { c.fillStyle = '#3a3630'; c.fillRect(x, y, 14, 22); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x - 1, y - 1, 16, 1); } }
    const t = new T.CanvasTexture(cv); t.anisotropy = 4; return t; };
  return [mk(false), mk(true)];
}
const HOUSE = { wallMat: null };
function buildHouses(scene, quality) {
  const R = rng(1907), TILE_ = 230, list = [];
  const timber = [0x6b5442, 0x7c6652, 0x8a7764, 0x57483d, 0x97826b, 0x76604e, 0x8f7d6c, 0x66554a, 0xad926c, 0x8a5646, 0xc2b59f, 0x78838a, 0xa18c69, 0x5a4a3f];
  const stone = [0xd2c7b0, 0xc2b69f, 0xdad2c0, 0xab9f8a, 0xc9b69a, 0xcfc0a0, 0xb9b0a0, 0xd9c8a8];
  const roofs = [0xa2573d, 0x9a5c44, 0x8a4c3a, 0x93604c, 0xab6a4c, 0x7b4a3c, 0x9c5a40, 0x84584a, 0x70493d, 0xb06a48];
  const peraBox = (x, z) => { const lon = D.W + (x + Wm / 2) / D.KX, lat = D.S + (Hm / 2 - z) / D.KY; if (lon > 28.966 && lon < 28.996 && lat > 41.0205 && lat < 41.047) return .78; if (lon > 28.966 && lon < 28.981 && lat > 41.011 && lat < 41.019) return .6; if (lon > 29.018 && lon < 29.032 && lat > 40.983 && lat < 40.996) return .3; return .1; };
  const px = 17, rowD = 15.5, street = 9.5, blockN = 7, unit = 2 * rowD + street;
  for (let tz = -Hm / 2; tz < Hm / 2; tz += TILE_) for (let tx = -Wm / 2; tx < Wm / 2; tx += TILE_) {
    const cxx = tx + TILE_ / 2, czz = tz + TILE_ / 2; if (densAt(cxx, czz) < .02 && densAt(tx, tz) < .02 && densAt(tx + TILE_, tz + TILE_) < .02) continue;
    const pm = peraBox(cxx, czz), th = pm > .5 ? (hash2(Math.floor(tx / 900), Math.floor(tz / 900)) * .6 + .2) : hash2(tx * .013, tz * .017) * Math.PI, c = Math.cos(th), s = Math.sin(th), ext = TILE_ * .75;
    for (let a = -ext; a < ext; a += px) { if (Math.floor((a + 1e4) / px) % blockN === 0) continue;
      for (let v = -ext; v < ext; v += unit) for (let row = 0; row < 2; row++) {
        const bq = v + row * rowD + rowD / 2 + (R() - .5) * 3, aq = a + (R() - .5) * 3, x = cxx + aq * c + bq * s, z = czz - aq * s + bq * c;
        if (x < tx || x >= tx + TILE_ || z < tz || z >= tz + TILE_) continue;
        const d = densAt(x, z); let p = d >= .2 ? Math.min(.97, d * 1.08) : d * .5; p *= quality;
        if (R() > p) continue; if (sdAt(x, z) < 15 || greenAt(x, z) > .55 || isExcl(x, z)) continue;
        const mas = R() < pm * (.5 + d * .6), y = hAt(x, z);
        let w, dp, h, wc, rc, rh;
        if (mas) { w = px * (.86 + R() * .1); dp = rowD * (.9 + R() * .08); h = (13 + R() * 11) * SC * (pm > .5 ? 1 : .8); wc = stone[R() * stone.length | 0]; rc = R() < .25 ? 0x7f8689 : roofs[R() * roofs.length | 0]; rh = (2 + R() * 2) * SC; }
        else { w = px * (.62 + R() * .3); dp = rowD * (.62 + R() * .3); h = (6.5 + R() * 6) * SC * (.75 + d * .3); wc = timber[R() * timber.length | 0]; rc = roofs[R() * roofs.length | 0]; rh = (2.4 + R() * 2.2) * SC; }
        list.push(x, y, z, th + (R() - .5) * (mas ? .06 : .3) + (R() < .2 ? Math.PI / 2 : 0), w, h, dp, wc, rc, rh);
      } }
  }
  const N = list.length / 10, [tex, texLit] = wallTextures();
  const wallMat = new T.MeshLambertMaterial({ map: tex, emissiveMap: texLit, emissive: 0xffc27a, emissiveIntensity: 0 }), roofMat = new T.MeshLambertMaterial({});
  HOUSE.wallMat = wallMat;
  // bölgelere ayır (görüş dışı bölgeler çizilmesin)
  const GX = 6, GZ = 4, buckets = Array.from({ length: GX * GZ }, () => []);
  for (let i = 0; i < N; i++) { const x = list[i * 10], z = list[i * 10 + 2]; buckets[Math.min(GZ - 1, (z + Hm / 2) / Hm * GZ | 0) * GX + Math.min(GX - 1, (x + Wm / 2) / Wm * GX | 0)].push(i); }
  const boxG = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color();
  buckets.forEach((ids, bi) => { if (!ids.length) return;
    const gx = bi % GX, gz = bi / GX | 0, sph = new T.Sphere(new T.Vector3((gx + .5) / GX * Wm - Wm / 2, 60, (gz + .5) / GZ * Hm - Hm / 2), Math.hypot(Wm / GX, Hm / GZ) / 2 + 200);
    const wg = boxG.clone(), rg = PRIM.hip.clone(); wg.boundingSphere = sph; rg.boundingSphere = sph;
    const wm = new T.InstancedMesh(wg, wallMat, ids.length), rm = new T.InstancedMesh(rg, roofMat, ids.length);
    ids.forEach((id, k) => { const o = id * 10; e.set(0, list[o + 3], 0); q.setFromEuler(e);
      m4.compose(new T.Vector3(list[o], list[o + 1] - 3, list[o + 2]), q, new T.Vector3(list[o + 4], list[o + 5] + 3, list[o + 6])); wm.setMatrixAt(k, m4); wm.setColorAt(k, col.setHex(list[o + 7]));
      m4.compose(new T.Vector3(list[o], list[o + 1] + list[o + 5], list[o + 2]), q, new T.Vector3(list[o + 4] * 1.1, list[o + 9], list[o + 6] * 1.1)); rm.setMatrixAt(k, m4); rm.setColorAt(k, col.setHex(list[o + 8]).multiplyScalar(.85 + hash2(id, 3) * .3)); });
    scene.add(wm, rm); });
  return N;
}

/* ---------- ağaçlar ---------- */
function buildTrees(scene, quality) {
  const R = rng(77), cyp = [], brd = [];
  const st = 21;
  for (let z = -Hm / 2 + 10; z < Hm / 2; z += st) for (let x = -Wm / 2 + 10; x < Wm / 2; x += st) {
    const xx = x + (R() - .5) * st, zz = z + (R() - .5) * st, g = greenAt(xx, zz), d = densAt(xx, zz);
    let p = 0; if (g > .5) p = Math.max(.5 * sstep(.25, .6, fbm(xx / 160, zz / 160) + .15), parkAt(xx, zz) * .42); else if (d > .15) p = .035 + (1 - d) * .05; else p = .02 * sstep(.45, .7, fbm(xx / 300 + 9, zz / 300));
    if (R() > p * quality) continue; if (sdAt(xx, zz) < 10 || isExcl(xx, zz)) continue;
    const y = hAt(xx, zz); if (g > .5 && parkAt(xx, zz) < .3 && fbm(xx / 420 + 3, zz / 420 + 8) > .47 || (g <= .5 && R() < .25)) cyp.push(xx, y, zz, R()); else brd.push(xx, y, zz, R());
  }
  const mk = (geo, arr, cols, sx, sy) => { const n = arr.length / 4, m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({}), n), m4 = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
    for (let i = 0; i < n; i++) { const r = arr[i * 4 + 3], s = sx[0] + r * sx[1], h = sy[0] + hash2(i, 9) * sy[1]; m4.compose(new T.Vector3(arr[i * 4], arr[i * 4 + 1] - 1, arr[i * 4 + 2]), q, new T.Vector3(s, h, s)); m.setMatrixAt(i, m4); m.setColorAt(i, c.setHex(cols[i % cols.length]).multiplyScalar(.8 + r * .4)); }
    m.frustumCulled = false; scene.add(m); return n; };
  const a = mk(new T.ConeGeometry(1, 1, 6, 1).translate(0, .5, 0), cyp, [0x2c3d2a, 0x34452d, 0x263626], [3.2, 2], [17, 13]);
  const b = mk(new T.IcosahedronGeometry(1, 0).translate(0, .75, 0), brd, [0x4f6539, 0x5e7041, 0x435a33, 0x6a7a45], [5.5, 4.5], [7, 6]);
  return a + b;
}

/* hareket: gemiler, tren, duman; kamera; arayüz */
function toWater(x, z, depth) { // noktayı en yakın suya it
  for (let i = 0; i < 80 && sdAt(x, z) > -depth; i++) { const e = 12, gx = sdAt(x + e, z) - sdAt(x - e, z), gz = sdAt(x, z + e) - sdAt(x, z - e), l = Math.hypot(gx, gz) || 1; x -= gx / l * 10; z -= gz / l * 10; }
  return [x, z];
}
function shipGeo(kind) {
  const b = new Builder(), f = frame(0, 0, 0, 0);
  if (kind === 'ferry') { // Şirket-i Hayriye yandan çarklı vapuru
    part(b, f, 'box', 40, 3.4, 8.6, 0, -.6, 0, 0x23211f); part(b, f, 'prism', 5, 3.4, 5, 22.4, -.6, 0, 0x23211f, Math.PI / 2); part(b, f, 'box', 40, .5, 8.8, 0, 2.6, 0, 0x8a3028);
    part(b, f, 'box', 28, 3, 7.4, -1, 3.1, 0, 0xe9e4d6); part(b, f, 'box', 31, .4, 9, -1, 6.1, 0, 0xd9d0b8);
    for (const s of [-1, 1]) part(b, f, 'box', 8, 4.4, 1.8, 1, 1.2, s * 5, 0xe9e4d6);
    part(b, f, 'cyl', 1.5, 8.5, 1.5, 2, 6.2, 0, 0x1c1b1a); part(b, f, 'cyl', 1.56, 1.2, 1.56, 2, 12, 0, 0xb23a2a);
    for (const x of [-14, 14]) part(b, f, 'cyl', .22, 9, .22, x, 6, 0, 0x4a3a2a);
  } else if (kind === 'sail') {
    part(b, f, 'box', 22, 2.8, 6.4, 0, -.6, 0, 0x3d2c20); part(b, f, 'prism', 3.7, 2.8, 3.7, 12.6, -.6, 0, 0x3d2c20, Math.PI / 2); part(b, f, 'box', 22, .3, 6, 0, 2.2, 0, 0x8b7355);
    for (const [x, h] of [[5, 25], [-5, 21]]) { part(b, f, 'cyl', .3, h, .3, x, 2, 0, 0x4a3a2a); part(b, f, 'box', .25, h * .62, 11, x + .4, h * .32, 0, 0xe8dfc6, .25); part(b, f, 'box', .25, h * .2, 8, x + .4, h * .82 + 2, 0, 0xe2d8bc, .25); }
    part(b, f, 'cyl', .2, 9, .2, 15, 2.6, 0, 0x4a3a2a, 0, 0, -1.25);
  } else if (kind === 'kayik') {
    const m = new T.Matrix4().compose(new T.Vector3(0, .1, 0), new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 4, 0)), new T.Vector3(1, 1, 1));
    part(b, f, 'box', 7, .8, 1.5, 0, -.1, 0, 0x3a2a1e); part(b, f, 'prism', .9, .8, .9, 3.9, -.1, 0, 0x3a2a1e, Math.PI / 2); part(b, f, 'prism', .9, .8, .9, -3.9, -.1, 0, 0x3a2a1e, -Math.PI / 2); part(b, f, 'box', 6, .15, 1.1, 0, .7, 0, 0xb59a70); part(b, f, 'box', .5, 1.3, .5, -1.5, .7, 0, 0x2a2a30); part(b, f, 'box', .5, 1.2, .5, 1.2, .7, 0, 0x7a2f2a);
  } else if (kind === 'liner') {
    part(b, f, 'box', 84, 7, 12.5, 0, -1, 0, 0x1b1a1a); part(b, f, 'prism', 7.2, 7, 7.2, 45.6, -1, 0, 0x1b1a1a, Math.PI / 2); part(b, f, 'box', 84, .8, 12.7, 0, 1.2, 0, 0x7a2a24);
    part(b, f, 'box', 40, 4.5, 10, -2, 6, 0, 0xe6e0d0); part(b, f, 'box', 24, 2.6, 8, -2, 10.5, 0, 0xe6e0d0);
    for (const x of [-7, 4]) { part(b, f, 'cyl', 2.3, 11, 2.3, x, 13, 0, 0xc9a25a); part(b, f, 'cyl', 2.36, 2.4, 2.36, x, 22, 0, 0x1b1a1a); }
    for (const x of [-30, 30]) part(b, f, 'cyl', .35, 22, .35, x, 6, 0, 0x4a3a2a);
  } else if (kind === 'war') { // Haliç'te bağlı eski zırhlılar
    part(b, f, 'box', 88, 6.5, 16, 0, -1, 0, 0x6f7376); part(b, f, 'prism', 9.2, 6.5, 9.2, 48.6, -1, 0, 0x6f7376, Math.PI / 2); part(b, f, 'box', 34, 4.5, 11, 0, 5.5, 0, 0x8a8e90);
    for (const x of [-6, 6]) part(b, f, 'cyl', 2.2, 12, 2.2, x, 10, 0, 0x4a4c4e); for (const x of [-26, 26]) { part(b, f, 'cyl', 5, 3, 5, x, 5.5, 0, 0x7b7f82); part(b, f, 'cyl', .4, 26, .4, x * .75, 5.5, 0, 0x3d3f41); }
  }
  return b.geometry();
}
function buildShips(scene) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), R = rng(31), st = { ferries: [], bob: [] };
  const inst = (kind, pts, scale) => { const g = shipGeo(kind), m = new T.InstancedMesh(g, mat, pts.length), m4 = new T.Matrix4(), q = new T.Quaternion(); pts.forEach((p, i) => { q.setFromEuler(new T.Euler(0, p[2], 0)); m4.compose(new T.Vector3(p[0], 0, p[1]), q, new T.Vector3(scale, scale, scale)); m.setMatrixAt(i, m4); }); m.frustumCulled = false; scene.add(m); return m; };
  const scatter = (n, box, depth, tries) => { const out = []; for (let i = 0; i < (tries || n * 30) && out.length < n; i++) { const [x, z] = ll(lerp(box[0], box[1], R()), lerp(box[2], box[3], R())); if (inBox(x, z) && sdAt(x, z) < -depth) out.push([x, z, R() * 6.28]); } return out; };
  // kayıklar: Haliç, köprü çevresi, Boğaz kıyıları
  let ky = scatter(150, [41.014, 41.034, 28.950, 28.990], 12).concat(scatter(70, [41.020, 41.046, 28.985, 29.030], 15)).concat(scatter(40, [40.990, 41.012, 28.95, 29.02], 20));
  st.kayik = inst('kayik', ky, 1.6);
  st.sail = inst('sail', scatter(16, [41.000, 41.022, 28.975, 29.012], 90).concat(scatter(16, [40.976, 41.004, 28.93, 29.01], 150)).concat(scatter(14, [41.018, 41.030, 28.953, 28.972], 45)), 1.25);
  // rıhtıma bağlı vapurlar: Galata–Tophane, Sirkeci, Haydarpaşa
  const quay = []; for (const [la, lo] of [[41.0222, 28.9768], [41.0234, 28.9790], [41.0248, 28.9815], [41.0166, 28.9790], [41.0172, 28.9762], [40.9984, 29.0170], [41.0262, 28.9843]]) { const [x0, z0] = ll(la, lo), [x, z] = toWater(x0, z0, 22); const e = 14, gx = sdAt(x + e, z) - sdAt(x - e, z), gz = sdAt(x, z + e) - sdAt(x, z - e); quay.push([x, z, Math.atan2(-gx, -gz)]); }
  st.liner = inst('liner', quay.concat(scatter(3, [41.004, 41.016, 28.990, 29.004], 250)), 1.15);
  st.war = inst('war', [[41.0282, 28.9628, 1.0], [41.0292, 28.9606, .9], [41.0302, 28.9583, .85], [41.0313, 28.9560, .8], [41.0268, 28.9650, 1.1]].map(p => { const [x, z] = toWater(...ll(p[0], p[1]), 60); return [x, z, p[2] + .5]; }), 1.1);
  // seyir halindeki şehir hattı vapurları
  const routes = [
    [[41.0189, 28.9752], [41.0205, 28.9850], [41.0240, 29.0000], [41.0266, 29.0128]],
    [[41.0186, 28.9756], [41.0182, 28.9900], [41.0080, 29.0020], [40.9985, 29.0130], [40.9925, 29.0195]],
    [[41.0192, 28.9750], [41.0235, 28.9880], [41.0330, 28.9945], [41.0400, 29.0075], [41.0455, 29.0250], [41.0570, 29.0420]],
    [[41.0202, 28.9708], [41.0238, 28.9650], [41.0282, 28.9600], [41.0318, 28.9520], [41.0375, 28.9460], [41.0440, 28.9395]],
    [[41.0272, 29.0125], [41.0340, 29.0080], [41.0400, 29.0080]],
    [[40.9760, 28.9400], [40.9960, 28.9800], [41.0100, 28.9960], [41.0200, 28.9950]],
    [[41.0188, 28.9756], [41.0210, 28.9950], [41.0380, 29.0200], [41.0570, 29.0460]],
  ];
  const fg = shipGeo('ferry');
  routes.forEach((r, i) => { const pts = r.map(p => ll(p[0], p[1])).map(p => sdAt(p[0], p[1]) > -18 ? toWater(p[0], p[1], 20) : p); const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const m = new T.Mesh(fg, mat); m.scale.setScalar(1.35); scene.add(m);
    const wake = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(-.5, 0, 0), st.wakeMat || (st.wakeMat = new T.MeshBasicMaterial({ map: wakeTex(), transparent: true, depthWrite: false, opacity: .55 }))); wake.scale.set(170, 1, 36); wake.position.y = .25; wake.renderOrder = 2; scene.add(wake);
    st.ferries.push({ m, wake, pts, cum, L: cum[cum.length - 1], u: R() * cum[cum.length - 1], dir: i % 2 ? 1 : -1, wait: 0, v: 16 + R() * 5, hd: 0 }); });
  return st;
}
function wakeTex() { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.9)'); c.fillStyle = g; c.beginPath(); c.moveTo(128, 13); c.lineTo(0, 0); c.lineTo(0, 32); c.lineTo(128, 19); c.fill(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.75)'; c.beginPath(); c.moveTo(118, 16); c.lineTo(0, 9); c.lineTo(0, 23); c.fill(); return new T.CanvasTexture(cv); }
function pathAt(pts, cum, u) { let k = 1; while (k < cum.length - 1 && cum[k] < u) k++; const t = clamp((u - cum[k - 1]) / (cum[k] - cum[k - 1] || 1), 0, 1); return [lerp(pts[k - 1][0], pts[k][0], t), lerp(pts[k - 1][1], pts[k][1], t), Math.atan2(-(pts[k][1] - pts[k - 1][1]), pts[k][0] - pts[k - 1][0])]; }
function buildTrains(scene) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), mk = (pts) => { const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); const cars = []; for (let i = 0; i < 6; i++) { const b = new Builder(), f = frame(0, 0, 0, 0); if (i === 0) { part(b, f, 'box', 13, 3.4, 4.2, 0, 1, 0, 0x191919); part(b, f, 'cyl', 1.5, 9, 1.5, 3.5, 2.6, 0, 0x191919, 0, 0, -Math.PI / 2); part(b, f, 'cyl', .7, 3, .7, 5, 4.2, 0, 0x191919); part(b, f, 'box', 4, 3, 4.4, -4, 4.2, 0, 0x202020); } else { part(b, f, 'box', 15, 4.2, 4.2, 0, 1, 0, i < 3 ? 0x3d4a36 : 0x5a3a2a); part(b, f, 'box', 15.4, .5, 4.6, 0, 5.2, 0, 0xb9b3a4); } const m = b.mesh(mat); m.scale.setScalar(1.5); scene.add(m); cars.push(m); } return { pts, cum, L: cum[cum.length - 1], cars, u: 0, dir: 1, wait: 0 }; };
  const eu = RAIL_EU.filter(p => inBox(p[0], p[1])), as = RAIL_AS.filter(p => inBox(p[0], p[1]));
  const a = mk(eu), b2 = mk(as); a.u = a.L * .5; a.dir = 1; b2.u = b2.L * .2; return [a, b2];
}
class Smoke {
  constructor(scene, n) { this.n = n; this.pos = new Float32Array(n * 3); this.dat = new Float32Array(n * 3); this.vel = new Float32Array(n * 3); this.i = 0;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('dat', new T.BufferAttribute(this.dat, 3));
    for (let i = 0; i < n; i++) this.dat[i * 3] = 9;
    this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 1 }, tint: { value: new T.Color(1, 1, 1) } },
      vertexShader: `attribute vec3 dat; varying float vA; varying float vK; uniform float px; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); float a=clamp(dat.x,0.,1.); vA=sin(a*3.1416)*(1.-a*.3)*step(dat.x,1.); vK=dat.z; gl_PointSize=px*dat.y*(.5+a*1.6)/max(-mv.z,1.); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying float vA; varying float vK; uniform vec3 tint; void main(){ vec2 c=gl_PointCoord-.5; float d=1.-smoothstep(.15,.5,length(c)); vec3 col=mix(vec3(.16,.15,.15),vec3(.86,.86,.84),vK)*tint; gl_FragColor=vec4(col,d*vA*.5); }` });
    this.pts = new T.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 3; scene.add(this.pts); }
  emit(x, y, z, size, kind) { const i = this.i = (this.i + 1) % this.n; this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.dat[i * 3] = 0; this.dat[i * 3 + 1] = size; this.dat[i * 3 + 2] = kind; this.vel[i * 3] = 2.2 + Math.random(); this.vel[i * 3 + 1] = 2.2 + Math.random() * 1.5; this.vel[i * 3 + 2] = -1.2 + Math.random() * .8; }
  step(dt) { for (let i = 0; i < this.n; i++) { if (this.dat[i * 3] > 1) continue; this.dat[i * 3] += dt / 9; this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt; } this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.dat.needsUpdate = true; }
}

/* ---------- zaman / ışık ---------- */
const TIMES = {
  sabah: { az: 98, el: 15, sun: 0xfff0d2, sunI: 1.0, dirI: .82, hemiSky: 0xcfdbe6, hemiGnd: 0x8a8068, hemiI: .56, zen: 0x6d9dcc, hor: 0xe6e3d8, fog: 0xd6dad6, fogNear: 2200, fogFar: 26000, deep: 0x2b5f7c, shallow: 0x5fa0a4, lit: 0, night: 0 },
  ogle: { az: 200, el: 48, sun: 0xfffaf0, sunI: .8, dirI: .8, hemiSky: 0xd8e6f2, hemiGnd: 0x988c70, hemiI: .52, zen: 0x4a84c4, hor: 0xcfdde6, fog: 0xc4d2da, fogNear: 3000, fogFar: 30000, deep: 0x1f5f8c, shallow: 0x4aa3b2, lit: 0, night: 0 },
  gunbatimi: { az: 278, el: 9, sun: 0xffc994, sunI: 1.25, dirI: .78, hemiSky: 0xc4c6d8, hemiGnd: 0x80705f, hemiI: .66, zen: 0x4f6aa6, hor: 0xf3c9a0, fog: 0xdfc0a6, fogNear: 2000, fogFar: 24000, deep: 0x2c4d74, shallow: 0x6f8f9c, lit: .15, night: 0 },
  mavi: { az: 296, el: -5, sun: 0xff8f5a, sunI: .5, dirI: .18, hemiSky: 0x5a6f9c, hemiGnd: 0x2a2c3a, hemiI: .55, zen: 0x14244c, hor: 0x5c5f86, fog: 0x3b4468, fogNear: 1800, fogFar: 24000, deep: 0x0f2140, shallow: 0x23406a, lit: 1.0, night: 1 },
};
const VIEWS = {
  panorama: { n: 'Panorama', at: [41.0152, 28.9790], az: -62, pol: 76, dist: 3500, h: 30 },
  kopru: { n: 'Köprü', at: [41.0188, 28.9722], az: 18, pol: 83, dist: 900, h: 25 },
  pera: { n: 'Galata\'dan', at: [41.0162, 28.9668], az: -148, pol: 79, dist: 1750, h: 50 },
  halic: { n: 'Haliç', at: [41.0262, 28.9620], az: -50, pol: 70, dist: 2300, h: 20 },
  sarayburnu: { n: 'Sarayburnu', at: [41.0105, 28.9805], az: 108, pol: 82, dist: 2100, h: 40 },
  beyazit: { n: 'Beyazıt', at: [41.0138, 28.9640], az: -20, pol: 68, dist: 950, h: 70 },
  uskudar: { n: 'Üsküdar', at: [41.0215, 29.0050], az: 95, pol: 80, dist: 1500, h: 20 },
  haydarpasa: { n: 'Haydarpaşa', at: [41.0000, 29.0170], az: -120, pol: 74, dist: 1500, h: 20 },
  surlar: { n: 'Surlar', at: [41.0010, 28.9235], az: -135, pol: 66, dist: 1600, h: 30 },
  kus: { n: 'Kuşbakışı', at: [41.0170, 28.9850], az: 0, pol: 12, dist: 11500, h: 0 },
};

/* ---------- ana ---------- */
function start() {
  const $ = id => document.getElementById(id), cvs = $('gl');
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('load').innerHTML = '<b>3D görünüm açılamadı.</b><br>Tarayıcınızda WebGL kapalı görünüyor.'; return; }
  const small = Math.min(innerWidth, innerHeight) < 620 || (navigator.maxTouchPoints > 1 && innerWidth < 1000);
  const quality = small ? .55 : 1;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, 10, 150000);
  scene.fog = new T.Fog(0xffffff, 2000, 26000);
  const hemi = new T.HemisphereLight(0xffffff, 0x888888, .6), sun = new T.DirectionalLight(0xffffff, 1); scene.add(hemi, sun);
  const U = { uTime: { value: 0 }, sunDir: { value: new T.Vector3() }, sunCol: { value: new T.Color() }, zen: { value: new T.Color() }, hor: { value: new T.Color() }, deep: { value: new T.Color() }, shallow: { value: new T.Color() }, fogCol: { value: new T.Color() }, fogNear: { value: 2000 }, fogFar: { value: 26000 }, sunI: { value: 1 }, night: { value: 0 } };
  const cur = {}; let tgtTime = null;
  function applyTime(p) { const d = bearingDir(p.az), el = p.el * Math.PI / 180; U.sunDir.value.set(d[0] * Math.cos(el), Math.sin(el), d[1] * Math.cos(el)).normalize(); sun.position.copy(U.sunDir.value).multiplyScalar(1000); if (p.el < 0) sun.position.y = 300;
    U.sunCol.value.setHex(0).copy(p._sun); sun.color.copy(p._sun); sun.intensity = p.dirI; hemi.color.copy(p._hs); hemi.groundColor.copy(p._hg); hemi.intensity = p.hemiI; U.zen.value.copy(p._zen); U.hor.value.copy(p._hor); U.fogCol.value.copy(p._fog); scene.fog.color.copy(p._fog); scene.fog.near = U.fogNear.value = p.fogNear; scene.fog.far = U.fogFar.value = p.fogFar; U.deep.value.copy(p._deep); U.shallow.value.copy(p._sh); U.sunI.value = p.sunI; U.night.value = p.night; if (HOUSE.wallMat) HOUSE.wallMat.emissiveIntensity = p.lit; LIT_U.lit.value = p.lit; if (smoke) smoke.mat.uniforms.tint.value.setScalar(1 - p.night * .55); renderer.setClearColor(p._fog); }
  const prep = t => ({ az: t.az, el: t.el, sunI: t.sunI, dirI: t.dirI, hemiI: t.hemiI, fogNear: t.fogNear, fogFar: t.fogFar, lit: t.lit, night: t.night, _sun: new T.Color(t.sun), _hs: new T.Color(t.hemiSky), _hg: new T.Color(t.hemiGnd), _zen: new T.Color(t.zen), _hor: new T.Color(t.hor), _fog: new T.Color(t.fog), _deep: new T.Color(t.deep), _sh: new T.Color(t.shallow) });
  const mixT = (a, b, k) => { const o = {}; for (const key in a) { if (key[0] === '_') o[key] = a[key].clone().lerp(b[key], k); else o[key] = lerp(a[key], b[key], k); } let da = b.az - a.az; o.az = a.az + da * k; return o; };
  let smoke = null, timeFrom = prep(TIMES.gunbatimi), timeTo = timeFrom, timeK = 1, timeNow = timeFrom;
  applyTime(timeFrom);

  /* kamera */
  const view = { tx: 0, ty: 30, tz: 0, az: 0, pol: 1.2, dist: 3000 }, goal = Object.assign({}, view); let tween = 0, auto = !matchMedia('(prefers-reduced-motion: reduce)').matches, tour = false, tourT = 0, lastInput = -99, tNow = 0;
  function setView(k, instant) { const v = VIEWS[k], [x, z] = ll(v.at[0], v.at[1]); Object.assign(goal, { tx: x, tz: z, ty: Math.max(hAt(x, z), 0) + v.h, az: v.az * Math.PI / 180, pol: v.pol * Math.PI / 180, dist: v.dist * (innerWidth < innerHeight ? 1.25 : 1) });
    let d = goal.az - view.az; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; goal.az = view.az + d; if (instant) { Object.assign(view, goal); tween = 0; } else tween = 1; document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === k)); }
  /* --- gezinme: Google Earth benzeri ---
     sol sürükle: zemini tutup kaydır · sağ sürükle / Ctrl / Alt: döndür ve eğ · tekerlek: imlecin altındaki noktaya yakınlaş
     çift tık: oraya in · iki parmak: sıkıştır-yakınlaş, çevir-döndür, birlikte kaydır-eğ · klavye: WASD/oklar, Q/E, R/F, +/− */
  let interacted = false, tyFollow = false, zoomAcc = 0, zoomAnchor = null; const vel = { x: 0, z: 0 }, held = new Set(), keys = new Set();
  const groundY = (x, z) => inBox(x, z) ? Math.max(hAt(x, z), 0) : 0;
  function place() {
    view.pol = clamp(view.pol, .12, 1.52); view.dist = clamp(view.dist, 140, 26000);
    view.tx = clamp(view.tx, -Wm / 2 - 1500, Wm / 2 + 1500); view.tz = clamp(view.tz, -Hm / 2 - 1500, Hm / 2 + 1500);
    const sp = Math.sin(view.pol), x = view.tx + view.dist * sp * Math.sin(view.az), z = view.tz + view.dist * sp * Math.cos(view.az); let y = view.ty + view.dist * Math.cos(view.pol);
    const gy = groundY(x, z); if (y < gy + 14) y = gy + 14;
    cam.position.set(x, y, z); cam.lookAt(view.tx, view.ty, view.tz);
    cam.near = clamp((y - gy) * .12, 3, 80); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  const rc = new T.Raycaster(), ndc = new T.Vector2(), _p = new T.Vector3();
  function pick(cx, cy, planeY) {
    const r = cvs.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    rc.setFromCamera(ndc, cam); const o = rc.ray.origin, d = rc.ray.direction;
    if (planeY !== undefined) { if (d.y > -.02) return null; const t = (planeY - o.y) / d.y; return t > 0 ? o.clone().addScaledVector(d, t) : null; }
    let prev = 0, step = 25;
    for (let t = 0; t < 70000; t += step) {
      _p.copy(o).addScaledVector(d, t);
      if (_p.y <= groundY(_p.x, _p.z)) { let a = prev, b = t; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; _p.copy(o).addScaledVector(d, m); if (_p.y <= groundY(_p.x, _p.z)) b = m; else a = m; } return o.clone().addScaledVector(d, b); }
      prev = t; step = Math.max(20, t * .015);
    }
    return null;
  }
  function stopAuto() { interacted = true; lastInput = tNow; tween = 0; if (tour) { tour = false; $('tour').setAttribute('aria-pressed', 'false'); } document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', 'false')); }
  function zoomBy(logF, anchor) { const nd = clamp(view.dist * Math.exp(logF), 140, 26000), f = nd / view.dist; if (anchor) { view.tx += (anchor.x - view.tx) * (1 - f); view.tz += (anchor.z - view.tz) * (1 - f); } view.dist = nd; tyFollow = true; }
  function panScreen(dx, dy) { const k = view.dist * .0011, c = Math.cos(view.az), s = Math.sin(view.az); view.tx += (-dx * c - dy * s) * k; view.tz += (dx * s - dy * c) * k; tyFollow = true; }
  function camUpdate(dt) {
    if (tween > 0) { const k = 1 - Math.exp(-dt * 2.6); for (const key in goal) view[key] += (goal[key] - view[key]) * k; if (Math.abs(goal.dist - view.dist) < 2 && Math.abs(goal.az - view.az) < .002 && Math.abs(goal.tx - view.tx) < 2) tween = 0; }
    else {
      if (auto && !interacted && !tour) view.az += dt * .012;
      if (!drag && (vel.x || vel.z)) { view.tx += vel.x * dt; view.tz += vel.z * dt; const k = Math.exp(-dt * 3.2); vel.x *= k; vel.z *= k; if (Math.hypot(vel.x, vel.z) < view.dist * .01) vel.x = vel.z = 0; }
      if (Math.abs(zoomAcc) > 1e-4) { const st = zoomAcc * (1 - Math.exp(-dt * 13)); zoomAcc -= st; zoomBy(st, zoomAnchor); }
      const ks = (a, b) => (keys.has(a) || held.has(a) ? 1 : 0) - (keys.has(b) || held.has(b) ? 1 : 0);
      const px = ks('right', 'left'), py = ks('down', 'up'), rz = ks('rotr', 'rotl'), tl = ks('tiltup', 'tiltdn'), zm = ks('out', 'in');
      if (px || py) panScreen(px * dt * 620, py * dt * 620);
      if (rz) view.az += rz * dt * 1.1; if (tl) view.pol += tl * dt * .7; if (zm) zoomBy(zm * dt * 1.6, null);
      if (tyFollow) view.ty += (groundY(view.tx, view.tz) + 20 - view.ty) * (1 - Math.exp(-dt * 4));
    }
    place();
  }
  function flyTo(x, z, dist) { goal.tx = x; goal.tz = z; goal.ty = Math.max(hAt(x, z), 0) + 30; goal.dist = dist; goal.az = view.az; goal.pol = clamp(view.pol, .9, 1.32); vel.x = vel.z = 0; zoomAcc = 0; tween = 1; interacted = true; tour = false; $('tour').setAttribute('aria-pressed', 'false'); document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', 'false')); }
  let photos = null;

  const ptr = new Map(); let drag = null, two = null, hist = [];
  const setCur = c => { cvs.style.cursor = c; };
  cvs.addEventListener('pointerdown', e => {
    cvs.focus({ preventScroll: true }); cvs.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); stopAuto(); vel.x = vel.z = 0; zoomAcc = 0;
    if (ptr.size === 1) {
      const rot = e.button === 2 || e.button === 1 || e.ctrlKey || e.altKey || e.metaKey;
      if (rot) { drag = { mode: 'rot' }; setCur('move'); }
      else { const a = pick(e.clientX, e.clientY); drag = a ? { mode: 'grab', a } : { mode: 'screen' }; setCur('grabbing'); hist = [[performance.now(), view.tx, view.tz]]; }
    } else if (ptr.size === 2) { drag = null; const [p, q] = [...ptr.values()]; two = { d: Math.hypot(p.x - q.x, p.y - q.y), ang: Math.atan2(q.y - p.y, q.x - p.x), my: (p.y + q.y) / 2, mx: (p.x + q.x) / 2 }; }
  });
  const endPtr = e => { if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId);
    if (drag && drag.mode === 'grab' && hist.length > 1) { const a = hist[0], b = hist[hist.length - 1], tt = (b[0] - a[0]) / 1000; if (tt > .01 && performance.now() - b[0] < 90) { vel.x = (b[1] - a[1]) / tt; vel.z = (b[2] - a[2]) / tt; const m = Math.hypot(vel.x, vel.z), mx = view.dist * 3; if (m > mx) { vel.x *= mx / m; vel.z *= mx / m; } } }
    if (ptr.size < 2) two = null; if (!ptr.size) { drag = null; setCur('grab'); } else if (ptr.size === 1) { const p = [...ptr.values()][0], a = pick(p.x, p.y); drag = a ? { mode: 'grab', a } : { mode: 'screen' }; hist = []; } };
  cvs.addEventListener('pointerup', endPtr); cvs.addEventListener('pointercancel', endPtr);
  cvs.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; lastInput = tNow;
    if (two && ptr.size >= 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const anc = pick(mx, my); zoomBy(Math.log(two.d / Math.max(d, 1)), anc);
      let da = ang - two.ang; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; view.az -= da;
      view.pol -= (my - two.my) * .004; panScreen(-(mx - two.mx) * .6, 0);
      Object.assign(two, { d, ang, mx, my }); place(); return;
    }
    if (!drag) return;
    if (drag.mode === 'rot') { view.az -= dx * .005; view.pol -= dy * .004; place(); return; }
    if (drag.mode === 'grab') {
      const P = pick(e.clientX, e.clientY, drag.a.y);
      if (P) { let ox = drag.a.x - P.x, oz = drag.a.z - P.z; const m = Math.hypot(ox, oz), lim = view.dist * .6; if (m > lim) { ox *= lim / m; oz *= lim / m; } view.tx += ox; view.tz += oz; }
      else panScreen(-dx, -dy);
    } else panScreen(-dx, -dy);
    tyFollow = true; place(); hist.push([performance.now(), view.tx, view.tz]); if (hist.length > 6) hist.shift();
  });
  cvs.addEventListener('wheel', e => { e.preventDefault(); stopAuto(); vel.x = vel.z = 0;
    let dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1); if (e.ctrlKey) dy *= 2.5;
    zoomAcc = clamp(zoomAcc + clamp(dy, -300, 300) * .0017, -2.5, 2.5); zoomAnchor = pick(e.clientX, e.clientY) || zoomAnchor; }, { passive: false });
  cvs.addEventListener('dblclick', e => { const p = pick(e.clientX, e.clientY); if (p) flyTo(p.x, p.z, Math.max(view.dist * .42, 260)); });
  cvs.addEventListener('contextmenu', e => e.preventDefault());
  setCur('grab');
  const KEYMAP = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', q: 'rotl', e: 'rotr', r: 'tiltup', f: 'tiltdn', '+': 'in', '=': 'in', '-': 'out', _: 'out' };
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (!$('photo') || $('photo').hidden || t === cvs || !/^Arrow/.test(e.key)) { const k = KEYMAP[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) { if (!keys.has(k)) stopAuto(); keys.add(k); if (t === cvs || /^Arrow/.test(e.key)) e.preventDefault(); } } });
  addEventListener('keyup', e => { const k = KEYMAP[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) keys.delete(k); });
  addEventListener('blur', () => { keys.clear(); held.clear(); });
  // ekrandaki kumandalar: basılı tutunca sürekli
  document.querySelectorAll('[data-nav]').forEach(b => { const k = b.dataset.nav;
    b.addEventListener('pointerdown', e => { e.preventDefault(); stopAuto(); held.add(k); b.setPointerCapture(e.pointerId); });
    const up = () => held.delete(k); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stopAuto(); held.add(k); setTimeout(() => held.delete(k), 220); } }); });
  const rose = $('rose'); if (rose) rose.onclick = () => { stopAuto(); goal.tx = view.tx; goal.tz = view.tz; goal.ty = view.ty; goal.dist = view.dist; goal.pol = view.pol; let d = -view.az; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; goal.az = view.az + d; tween = 1; };

  /* arayüz */
  const vb = $('views'); for (const k in VIEWS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = VIEWS[k].n; b.dataset.view = k; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { tour = false; $('tour').setAttribute('aria-pressed', 'false'); lastInput = tNow; setView(k); }; vb.appendChild(b); }
  document.querySelectorAll('[data-time]').forEach(b => b.onclick = () => { timeFrom = timeNow; timeTo = prep(TIMES[b.dataset.time]); timeK = 0; document.querySelectorAll('[data-time]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  const tog = (id, fn, init) => { const b = $(id); let on = init; b.setAttribute('aria-pressed', on); b.onclick = () => { on = !on; b.setAttribute('aria-pressed', on); fn(on); }; fn(on); };
  tog('sepia', on => document.body.classList.toggle('sepia', on), false);
  tog('labels', on => { $('lab').hidden = !on; }, true);
  $('tour').onclick = () => { tour = !tour; $('tour').setAttribute('aria-pressed', tour); tourT = 0; lastInput = -99; };
  $('src').onclick = () => { $('sheet').hidden = false; $('close').focus(); }; $('close').onclick = () => { $('sheet').hidden = true; $('src').focus(); };
  addEventListener('keydown', e => { if (e.key === 'Escape') $('sheet').hidden = true; });

  /* kurulum: adım adım, ekrana ilerleme yazarak */
  const steps = [], say = s => { $('loadmsg').textContent = s; };
  let ships, trains, water, sky, info = {};
  steps.push(['Arazi ve kıyı işleniyor', () => { buildTerrain(scene); water = buildWater(scene, U); sky = buildSky(scene, U); }]);
  steps.push(['Camiler, saraylar, surlar yerleştiriliyor', () => { info.lm = buildLandmarks(scene); }]);
  steps.push(['Mahalleler kuruluyor', () => { info.houses = buildHouses(scene, quality); }]);
  steps.push(['Bahçeler ve mezarlıklar ağaçlandırılıyor', () => { info.trees = buildTrees(scene, quality); }]);
  steps.push(['Vapurlar ve kayıklar suya iniyor', () => { ships = buildShips(scene); trains = buildTrains(scene); smoke = new Smoke(scene, small ? 500 : 900); buildLabels(); applyTime(timeNow); if (window.PHOTOS && document.getElementById('pins')) photos = initPhotos({ cam, cvs, flyTo, dist: () => view.dist }); }]);
  const tourOrder = ['panorama', 'kopru', 'pera', 'beyazit', 'sarayburnu', 'uskudar', 'haydarpasa', 'halic', 'surlar'];
  let labEls = [];
  function buildLabels() { const host = $('lab'); LABELS.sort((a, b) => b.pri - a.pri); for (const l of LABELS) { const d = document.createElement('div'); d.className = 'lb p' + l.pri; d.textContent = l.name; host.appendChild(d); labEls.push({ l, d, v: new T.Vector3(l.x, l.y, l.z), w: 0 }); } }
  const pv = new T.Vector3();
  function labelUpdate() { if ($('lab').hidden) return; const W = cvs.clientWidth, H = cvs.clientHeight, used = [[0, 0, Math.min(360, W * .62), W < 640 ? 96 : 200], [0, H - (document.getElementById('filters') ? 156 : 112), W, H], [W - 84, 0, W, 84]];
    for (const o of labEls) { pv.copy(o.v).project(cam); const dist = cam.position.distanceTo(o.v); let show = pv.z < 1 && pv.z > -1 && Math.abs(pv.x) < 1.05 && Math.abs(pv.y) < 1.05 && dist < (o.l.pri === 3 ? 11000 : o.l.pri === 2 ? 5200 : 2600);
      const sx = (pv.x * .5 + .5) * W, sy = (-pv.y * .5 + .5) * H; if (show) { if (!o.w) o.w = o.d.offsetWidth || 90; const r = [sx - o.w / 2 - 4, sy - 22, sx + o.w / 2 + 4, sy + 4]; for (const u of used) if (r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]) { show = false; break; } if (show) used.push(r); }
      o.d.style.opacity = show ? 1 : 0; if (show) o.d.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`; } }
  function resize() { const w = cvs.clientWidth, h = cvs.clientHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 46 : 36; cam.updateProjectionMatrix(); for (const o of labEls) o.w = 0; }
  addEventListener('resize', resize);
  let last = performance.now(), ready = false, emitAcc = 0;
  function tick(now) { requestAnimationFrame(tick); if (!ready || document.hidden) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; tNow += dt; U.uTime.value = tNow;
    if (timeK < 1) { timeK = Math.min(1, timeK + dt / 2.2); const k = timeK * timeK * (3 - 2 * timeK); timeNow = mixT(timeFrom, timeTo, k); if (timeK >= 1) timeNow = timeTo; applyTime(timeNow); }
    if (tour) { tourT -= dt; if (tourT <= 0) { tourT = 11; setView(tourOrder[(tour = (tour === true ? 1 : tour + 1)) % tourOrder.length]); } view.az += dt * .02; goal.az += dt * .02; }
    camUpdate(dt); sky.position.copy(cam.position);
    emitAcc += dt; const em = emitAcc > .22; if (em) emitAcc = 0;
    for (const f of ships.ferries) { if (f.wait > 0) { f.wait -= dt; } else { f.u += f.dir * f.v * dt; if (f.u >= f.L) { f.u = f.L; f.dir = -1; f.wait = 5; } if (f.u <= 0) { f.u = 0; f.dir = 1; f.wait = 5; } }
      const p = pathAt(f.pts, f.cum, f.u); let hd = p[2] + (f.dir < 0 ? Math.PI : 0), d = hd - f.hd; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; f.hd += d * Math.min(1, dt * 1.5);
      f.m.position.set(p[0], Math.sin(tNow * 1.3 + f.L) * .25, p[1]); f.m.rotation.y = f.hd; f.wake.position.set(p[0] - Math.cos(f.hd) * 20, .3, p[1] + Math.sin(f.hd) * 20); f.wake.rotation.y = f.hd; f.wake.visible = f.wait <= 0;
      if (em) smoke.emit(p[0] + Math.cos(f.hd) * 2.7, 19, p[1] - Math.sin(f.hd) * 2.7, 10, .12); }
    for (const t of trains) { if (t.wait > 0) t.wait -= dt; else { t.u += t.dir * 26 * dt; if (t.u > t.L - 5) { t.dir = -1; t.wait = 8; } if (t.u < 150) { t.dir = 1; t.wait = 8; } }
      t.cars.forEach((c, i) => { const p = pathAt(t.pts, t.cum, clamp(t.u - t.dir * i * 24, 0, t.L)); c.position.set(p[0], Math.max(hAt(p[0], p[1]), 1) + .9, p[1]); c.rotation.y = p[2] + (t.dir < 0 ? Math.PI : 0); if (i === 0 && em && t.wait <= 0) smoke.emit(p[0], c.position.y + 12, p[1], 9, .8); }); }
    if (em) for (const c of CHIMNEYS) smoke.emit(c[0], c[1], c[2], 15, .2);
    smoke.mat.uniforms.px.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360)); smoke.step(dt);
    renderer.render(scene, cam); labelUpdate(); if (photos) photos.update();
    const n = $('needle'); if (n) n.style.transform = `rotate(${(view.az * 180 / Math.PI).toFixed(1)}deg)`;
  }
  let si = 0; function next() { if (si < steps.length) { say(steps[si][0] + '…'); setTimeout(() => { steps[si][1](); si++; next(); }, 30); } else { resize(); setView('panorama', true); ready = true; $('load').classList.add('done'); setTimeout(() => $('load').hidden = true, 900); const st = $('stats'), nf = n => n.toLocaleString('tr-TR'); st.innerHTML = `<dt>Ev</dt><dd>${nf(info.houses)}</dd><dt>Mahalle camii</dt><dd>${nf(info.lm.nm)}</dd><dt>Ağaç</dt><dd>${nf(info.trees)}</dd><dt>Alan</dt><dd>13,4 × 9,6 km</dd>`; window.__ready = true; window.__info = info; window.__dbg = { view, setView, cam, scene, renderer, go: k => { timeTo = prep(TIMES[k]); timeNow = timeTo; timeK = 1; applyTime(timeTo); } }; } }
  requestAnimationFrame(tick); next();
}
/* fotoğraf ve video noktaları, hikaye paneli */
function initPhotos(app) {
  const $ = id => document.getElementById(id), P = window.PHOTOS, COL = window.COLLECTIONS, host = $('pins'), panel = $('photo');
  const src = (f, w) => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(f) + '?width=' + w;
  const page = p => p.v === 'yt' ? 'https://www.youtube.com/watch?v=' + p.yt : 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.f.replace(/ /g, '_'));
  const thumb = p => p.v === 'yt' ? 'https://i.ytimg.com/vi/' + p.yt + '/mqdefault.jpg' : src(p.f, 120);
  const embed = p => p.v === 'yt' ? 'https://www.youtube-nocookie.com/embed/' + p.yt + '?rel=0&modestbranding=1&playsinline=1' : 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(p.f.replace(/ /g, '_')) + '?embedplayer=yes';
  const active = new Set(Object.keys(COL)); let cur = -1;
  const pins = P.map((p, i) => {
    const [x, z] = ll(p.lat, p.lon), air = p.c === 'zep', vid = !!p.v, y = Math.max(hAt(x, z), 0) + (air ? 420 : vid ? 95 : 70);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pin' + (air ? ' air' : '') + (vid ? ' vid' : ''); b.style.setProperty('--c', COL[p.c].col);
    b.setAttribute('aria-label', (vid ? 'Video: ' : '') + p.t + ', ' + p.y); b.title = (vid ? '▶ ' : '') + p.t + ' · ' + p.y;
    const im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.referrerPolicy = 'no-referrer'; im.src = thumb(p); im.onerror = () => { im.remove(); b.classList.add('noimg'); };
    b.appendChild(im);
    const cnt = document.createElement('span'); cnt.className = 'cnt'; cnt.hidden = true; b.appendChild(cnt);
    b.onclick = e => { e.stopPropagation(); if (e.target === cnt) { app.flyTo(x, z, Math.max(app.dist() * .4, 300)); return; } open(i, true); }; host.appendChild(b);
    return { p, b, cnt, v: new T.Vector3(x, y, z), x, z, n: 0 };
  });
  // koleksiyon süzgeci
  const fb = $('filters'), keysAll = Object.keys(COL);
  const mk = (k, label, col, isVid) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (isVid ? ' vchip' : ''); b.dataset.k = k; b.setAttribute('aria-pressed', 'true'); b.innerHTML = (isVid ? '<i class="tri"></i>' : col ? '<i style="background:' + col + '"></i>' : '') + label; fb.appendChild(b); return b; };
  const nPh = P.filter(p => !p.v).length, nV = P.length - nPh;
  mk('*', 'Tümü · ' + nPh + ' fotoğraf, ' + nV + ' video');
  for (const k of keysAll.filter(k => COL[k].video)) mk(k, COL[k].n + ' · ' + P.filter(p => p.c === k).length, COL[k].col, true);
  for (const k of keysAll.filter(k => !COL[k].video)) mk(k, COL[k].n + ' · ' + P.filter(p => p.c === k).length, COL[k].col);
  fb.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k;
    if (k === '*') { const on = active.size < keysAll.length; active.clear(); if (on) keysAll.forEach(c => active.add(c)); }
    else if (active.size === keysAll.length) { active.clear(); active.add(k); }
    else { active.has(k) ? active.delete(k) : active.add(k); if (!active.size) keysAll.forEach(c => active.add(c)); }
    fb.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === '*' ? active.size === keysAll.length : active.has(x.dataset.k))); });
  const order = () => P.map((p, i) => i).filter(i => active.has(P[i].c));
  function stopVideo() { const v = $('ph-vid'); v.innerHTML = ''; v.hidden = true; }
  function open(i, fly) {
    cur = i; const p = P[i], c = COL[p.c], vid = !!p.v;
    $('ph-col').textContent = vid ? (p.v === 'yt' ? 'Video · YouTube' : 'Video · Wikimedia Commons') : c.n; $('ph-col').style.setProperty('--c', vid ? 'var(--paper)' : c.col);
    $('ph-title').textContent = p.t; $('ph-meta').textContent = p.y + ' · ' + p.a + (p.dur ? ' · ' + p.dur : '');
    $('ph-story').textContent = p.s; $('ph-approx').hidden = !p.approx; $('ph-lic').textContent = p.lic;
    const a = $('ph-link'); a.href = page(p); a.textContent = p.v === 'yt' ? 'YouTube\'da aç' : 'Wikimedia Commons\'ta aç';
    stopVideo();
    if (vid) {
      $('ph-fig').hidden = true; const v = $('ph-vid'); v.hidden = false;
      const f = document.createElement('iframe'); f.src = embed(p); f.title = p.t; f.loading = 'lazy'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
      v.appendChild(f);
    } else {
      $('ph-fig').hidden = false; $('ph-imglink').href = page(p);
      const im = $('ph-img'); im.classList.remove('err'); $('ph-fig').classList.add('loading'); im.alt = p.t + ' (' + p.y + ')';
      im.onload = () => $('ph-fig').classList.remove('loading'); im.onerror = () => { $('ph-fig').classList.remove('loading'); im.classList.add('err'); };
      im.src = src(p.f, innerWidth < 700 ? 960 : 1280);
    }
    panel.hidden = false; document.body.classList.add('has-photo'); panel.scrollTop = 0;
    pins.forEach((q, k) => q.b.classList.toggle('sel', k === i));
    if (fly) app.flyTo(pins[i].x, pins[i].z, p.c === 'zep' ? 5200 : 1150);
    try { history.replaceState(null, '', '#' + p.id); } catch (e) {}
  }
  function close() { stopVideo(); panel.hidden = true; cur = -1; document.body.classList.remove('has-photo'); pins.forEach(q => q.b.classList.remove('sel')); try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  function step(d) { const o = order(); if (!o.length) return; let k = o.indexOf(cur); k = k < 0 ? 0 : (k + d + o.length) % o.length; open(o[k], true); }
  $('ph-close').onclick = close; $('ph-prev').onclick = () => step(-1); $('ph-next').onclick = () => step(1); $('ph-fly').onclick = () => { if (cur >= 0) app.flyTo(pins[cur].x, pins[cur].z, P[cur].c === 'zep' ? 5200 : 700); };
  addEventListener('keydown', e => { if (panel.hidden) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight' && document.activeElement !== app.cvs) step(1); if (e.key === 'ArrowLeft' && document.activeElement !== app.cvs) step(-1); });
  const pv = new T.Vector3(), vis = [];
  function update() {
    const W = app.cvs.clientWidth, H = app.cvs.clientHeight, cam = app.cam; vis.length = 0;
    for (const q of pins) {
      let show = active.has(q.p.c);
      if (show) { pv.copy(q.v).project(cam); show = pv.z < 1 && pv.z > -1 && Math.abs(pv.x) < 1.08 && Math.abs(pv.y) < 1.12; }
      if (!show) { if (q.on !== false) { q.b.style.display = 'none'; q.on = false; } continue; }
      q.d = cam.position.distanceTo(q.v); q.s = clamp(1900 / q.d, .62, 1.2); q.sx = (pv.x * .5 + .5) * W; q.sy = (-pv.y * .5 + .5) * H; q.n = 0; q.lead = null; vis.push(q);
    }
    // ekranda üst üste binenleri topla: yakındaki (ya da seçili) nokta öne çıkar, ötekiler sayıya dönüşür
    vis.sort((a, b) => (b.b.classList.contains('sel') - a.b.classList.contains('sel')) || a.d - b.d);
    const leads = [];
    for (const q of vis) {
      const r = 30 * q.s; let L = null;
      for (const l of leads) { const dx = l.sx - q.sx, dy = l.sy - q.sy; if (dx * dx + dy * dy < r * r) { L = l; break; } }
      if (L && !q.b.classList.contains('sel')) { L.n++; q.lead = L; } else leads.push(q);
    }
    for (const q of vis) {
      if (q.lead) { if (q.on !== false) { q.b.style.display = 'none'; q.on = false; } continue; }
      if (q.on !== true) { q.b.style.display = ''; q.on = true; }
      q.b.style.transform = `translate(${q.sx.toFixed(1)}px,${q.sy.toFixed(1)}px) translate(-50%,-100%) scale(${q.s.toFixed(3)})`; q.b.style.zIndex = String(100000 - Math.round(q.d / 4));
      if (q.n) { q.cnt.hidden = false; if (q.cnt.textContent !== '+' + q.n) { q.cnt.textContent = '+' + q.n; q.cnt.title = q.n + ' kayıt daha; yaklaşmak için tıklayın'; } } else if (!q.cnt.hidden) q.cnt.hidden = true;
    }
  }
  const h0 = location.hash.replace('#', ''), i0 = P.findIndex(p => p.id === h0); if (i0 >= 0) setTimeout(() => open(i0, true), 900);
  return { update, open, close, count: P.length };
}

start();

})();}
