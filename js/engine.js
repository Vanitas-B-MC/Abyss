/*
 * Moteur 3D WebGL fait main pour les abysses :
 *  - couleur et émission (lumière propre) par sommet
 *  - projecteur du sous-marin + 8 lumières ponctuelles (plantes, créatures)
 *  - brouillard qui change avec la profondeur
 *  - particules additives (neige marine, bulles)
 */
window.GX = window.GX || {};
(function (GX) {
  'use strict';

  // ===================== maths =====================
  const M4 = {
    perspective(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
      return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    },
    lookAt(e, t, u) {
      let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
      let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
      let xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
      l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
        -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
    },
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    },
    trs(out, x, y, z, ry, rx, rz, sx, sy, sz) {
      const cy = Math.cos(ry), sy_ = Math.sin(ry), cx = Math.cos(rx), sx_ = Math.sin(rx), cz = Math.cos(rz), sz_ = Math.sin(rz);
      const r00 = cy * cz + sy_ * sx_ * sz_, r01 = -cy * sz_ + sy_ * sx_ * cz, r02 = sy_ * cx;
      const r10 = cx * sz_, r11 = cx * cz, r12 = -sx_;
      const r20 = -sy_ * cz + cy * sx_ * sz_, r21 = sy_ * sz_ + cy * sx_ * cz, r22 = cy * cx;
      out[0] = r00 * sx; out[1] = r10 * sx; out[2] = r20 * sx; out[3] = 0;
      out[4] = r01 * sy; out[5] = r11 * sy; out[6] = r21 * sy; out[7] = 0;
      out[8] = r02 * sz; out[9] = r12 * sz; out[10] = r22 * sz; out[11] = 0;
      out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
      return out;
    },
  };
  GX.M4 = M4;

  // ===================== formes (listes de triangles) =====================
  // Chaque forme renvoie une liste de sommets [x,y,z] groupés par 3.
  const S = {
    ico(jitter = 0, seed = 1) {
      const p = (1 + Math.sqrt(5)) / 2;
      let s = seed;
      const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      const v = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]]
        .map((q) => { const k = (1 + (rnd() - 0.5) * jitter) / Math.hypot(...q); return q.map((c) => c * k); });
      const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      const t = [];
      for (const [a, b, c] of f) t.push(v[a], v[b], v[c]);
      return t;
    },
    box() {
      const v = (x, y, z) => [x * 0.5, y * 0.5, z * 0.5];
      const q = (t, a, b, c, d) => t.push(a, b, c, a, c, d);
      const t = [];
      q(t, v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1));
      q(t, v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1));
      q(t, v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1));
      q(t, v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1));
      q(t, v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1));
      q(t, v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1));
      return t;
    },
    // cylindre / cône de y = 0 à y = 1
    cyl(n, rTop = 0.5, rBot = 0.5) {
      const t = [];
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        const b0 = [Math.cos(a0) * rBot, 0, Math.sin(a0) * rBot], b1 = [Math.cos(a1) * rBot, 0, Math.sin(a1) * rBot];
        const t0 = [Math.cos(a0) * rTop, 1, Math.sin(a0) * rTop], t1 = [Math.cos(a1) * rTop, 1, Math.sin(a1) * rTop];
        if (rTop > 0) { t.push(b0, t1, b1, b0, t0, t1, [0, 1, 0], t1, t0); } else t.push(b0, [0, 1, 0], b1);
        t.push([0, 0, 0], b0, b1);
      }
      return t;
    },
  };
  GX.Shape = S;

  /*
   * Ajoute des triangles dans un tableau de sommets (10 flottants : position, normale, couleur, émission).
   * opts.center : point intérieur pour orienter les faces vers l'extérieur
   * opts.inward : oriente au contraire les faces vers ce point (parois de la fosse)
   * opts.tf     : fonction de transformation des points
   */
  GX.append = (out, tris, color, em = 0, opts = {}) => {
    const tf = opts.tf || ((p) => p);
    const ref = opts.center || opts.inward || null;
    for (let i = 0; i < tris.length; i += 3) {
      let a = tf(tris[i]), b = tf(tris[i + 1]), c = tf(tris[i + 2]);
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const o = typeof ref === 'function' ? ref(a) : ref;
      if (o) {
        const mx = (a[0] + b[0] + c[0]) / 3 - o[0], my = (a[1] + b[1] + c[1]) / 3 - o[1], mz = (a[2] + b[2] + c[2]) / 3 - o[2];
        const outward = nx * mx + ny * my + nz * mz > 0;
        if (outward === !!opts.inward) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
      }
      const col = typeof color === 'function' ? color(a) : color;
      for (const p of [a, b, c]) out.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2], em);
    }
  };

  // ===================== shaders =====================
  const VS = `
attribute vec3 aPos; attribute vec3 aNormal; attribute vec3 aColor; attribute float aEm;
uniform mat4 uModel; uniform mat4 uVP; uniform vec3 uInvScale2;
varying vec3 vW; varying vec3 vN; varying vec3 vC; varying float vE;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vW = w.xyz; vC = aColor; vE = aEm;
  vN = (uModel * vec4(aNormal * uInvScale2, 0.0)).xyz;
  gl_Position = uVP * w;
}`;
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vW; varying vec3 vN; varying vec3 vC; varying float vE;
uniform vec3 uTint; uniform float uEm; uniform float uAlpha; uniform float uRim;
uniform vec3 uCam; uniform vec3 uAmbient; uniform vec3 uFog; uniform float uFogNear; uniform float uFogFar;
uniform vec3 uSpotPos; uniform vec3 uSpotDir; uniform float uSpotRange; uniform float uSpotOn; uniform vec3 uBeam;
uniform vec4 uLights[8]; uniform vec3 uLightCol[8]; uniform int uLightN;
void main() {
  vec3 n = normalize(vN);
  vec3 base = vC * uTint;
  vec3 light = uAmbient;
  // projecteurs : faisceau large et puissant (façon Subnautica)
  vec3 L = uSpotPos - vW;
  float d = length(L);
  vec3 l = L / d;
  float cone = smoothstep(0.6, 0.9, dot(-l, uSpotDir));
  float fall = clamp(1.0 - d / uSpotRange, 0.0, 1.0);
  float lit = uSpotOn * cone * fall * (0.5 + 0.5 * fall);
  light += vec3(0.88, 0.96, 1.0) * (lit * 5.5 + uSpotOn * 0.15 * fall * fall) * (0.35 + 0.65 * max(dot(n, l), 0.0));
  // lumières ponctuelles (bioluminescence)
  for (int i = 0; i < 8; i++) {
    if (i >= uLightN) break;
    vec3 P = uLights[i].xyz - vW;
    float dd = length(P);
    float a = max(0.0, 1.0 - dd / uLights[i].w);
    light += uLightCol[i] * a * a * (0.4 + 0.6 * max(dot(n, P / dd), 0.0));
  }
  light = min(light, vec3(2.0)); // évite de « brûler » les surfaces trop proches du projecteur
  vec3 col = base * light + base * (vE + uEm);
  // halo sur les bords (effet fantôme des créatures translucides)
  float rim = 1.0 - abs(dot(n, normalize(uCam - vW)));
  col += base * rim * rim * uRim;
  float f = smoothstep(uFogNear, uFogFar, length(uCam - vW));
  // les objets lumineux percent un peu mieux le brouillard
  f *= 1.0 - clamp(vE + uEm + uRim * 0.3, 0.0, 1.0) * 0.55;
  // ce que le projecteur éclaire se voit à travers l'eau trouble
  f *= 1.0 - clamp(lit * 1.7, 0.0, 0.88);
  // diffusion du faisceau dans l'eau : on voit les rayons de lumière
  float beam = 0.0;
  if (uSpotOn > 0.01) {
    vec3 rd = vW - uCam;
    float tl = min(length(rd), uSpotRange * 1.1);
    rd = normalize(rd);
    for (int i = 0; i < 8; i++) {
      vec3 q = uCam + rd * ((float(i) + 0.5) / 8.0 * tl) - uSpotPos;
      float dq = length(q) + 0.001;
      float c = smoothstep(0.72, 0.96, dot(q / dq, uSpotDir));
      float fq = clamp(1.0 - dq / uSpotRange, 0.0, 1.0);
      beam += c * fq * fq;
    }
    beam *= tl / 8.0 * 0.009 * uSpotOn;
  }
  if (uAlpha < 0.999) {
    // objets translucides : mélange additif qui s'efface dans le brouillard
    gl_FragColor = vec4(col * (1.0 - f), uAlpha);
  } else {
    gl_FragColor = vec4(mix(col, uFog, f) + uBeam * beam, 1.0);
  }
}`;
  const PVS = `
attribute vec3 aPos;
uniform mat4 uVP; uniform float uSize; uniform vec3 uCam;
varying float vD;
void main() {
  gl_Position = uVP * vec4(aPos, 1.0);
  vD = length(aPos - uCam);
  gl_PointSize = clamp(uSize / gl_Position.w, 1.0, 6.0);
}`;
  const PFS = `
precision mediump float;
uniform vec3 uColor; uniform float uFar;
varying float vD;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  if (dot(c, c) > 0.25) discard;
  gl_FragColor = vec4(uColor * (1.0 - smoothstep(uFar * 0.4, uFar, vD)), 1.0);
}`;

  function program(gl, vs, fs) {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  GX.Renderer = class {
    constructor(canvas) {
      const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
      if (!gl) throw new Error('WebGL n’est pas disponible sur ce navigateur.');
      this.gl = gl;
      this.canvas = canvas;
      this.p = program(gl, VS, FS);
      this.pp = program(gl, PVS, PFS);
      this.u = {};
      for (const n of ['uModel', 'uVP', 'uInvScale2', 'uTint', 'uEm', 'uAlpha', 'uRim', 'uCam', 'uAmbient', 'uFog', 'uFogNear', 'uFogFar', 'uSpotPos', 'uSpotDir', 'uSpotRange', 'uSpotOn', 'uBeam', 'uLights', 'uLightCol', 'uLightN']) this.u[n] = gl.getUniformLocation(this.p, n);
      this.a = ['aPos', 'aNormal', 'aColor', 'aEm'].map((n) => gl.getAttribLocation(this.p, n));
      this.pu = {};
      for (const n of ['uVP', 'uSize', 'uCam', 'uColor', 'uFar']) this.pu[n] = gl.getUniformLocation(this.pp, n);
      this.pa = gl.getAttribLocation(this.pp, 'aPos');
      this.pbuf = gl.createBuffer();
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
      this.model = new Float32Array(16);
    }

    mesh(data) {
      const gl = this.gl;
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STATIC_DRAW);
      return { buf, count: data.length / 10 };
    }

    // Raccourci : forme simple blanche (la couleur vient de tint)
    shape(tris, center = [0, 0, 0]) {
      const out = [];
      GX.append(out, tris, [1, 1, 1], 0, { center });
      return this.mesh(out);
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.floor((this.canvas.clientWidth || 800) * dpr), h = Math.floor((this.canvas.clientHeight || 600) * dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
      this.gl.viewport(0, 0, w, h);
      this.aspect = w / h;
    }

    begin(s) {
      const gl = this.gl;
      this.resize();
      gl.useProgram(this.p);
      this.vp = M4.mul(M4.perspective(s.fov, this.aspect, s.zfar ? 1 : 0.3, s.zfar || 1600), M4.lookAt(s.eye, s.target, [0, 1, 0]));
      this.eye = s.eye;
      gl.uniformMatrix4fv(this.u.uVP, false, this.vp);
      gl.uniform3fv(this.u.uCam, s.eye);
      gl.uniform3fv(this.u.uAmbient, s.ambient);
      gl.uniform3fv(this.u.uFog, s.fog);
      gl.uniform1f(this.u.uFogNear, s.fogNear);
      gl.uniform1f(this.u.uFogFar, s.fogFar);
      gl.uniform3fv(this.u.uSpotPos, s.spot.pos);
      gl.uniform3fv(this.u.uSpotDir, s.spot.dir);
      gl.uniform1f(this.u.uSpotRange, s.spot.range);
      gl.uniform1f(this.u.uSpotOn, s.spot.on);
      gl.uniform3fv(this.u.uBeam, s.beam || [0.4, 0.5, 0.55]);
      const L = s.lights.slice(0, 8);
      const pos = new Float32Array(32), col = new Float32Array(24);
      L.forEach((l, i) => { pos.set([l.x, l.y, l.z, l.r], i * 4); col.set(l.col, i * 3); });
      gl.uniform4fv(this.u.uLights, pos);
      gl.uniform3fv(this.u.uLightCol, col);
      gl.uniform1i(this.u.uLightN, L.length);
      gl.clearColor(s.fog[0], s.fog[1], s.fog[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.cur = null;
      this.fogFar = s.fogFar;
      gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); this.blending = false;
    }

    draw(mesh, o = {}) {
      const gl = this.gl;
      if (this.cur !== mesh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
        const sizes = [3, 3, 3, 1], offs = [0, 12, 24, 36];
        this.a.forEach((loc, i) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, sizes[i], gl.FLOAT, false, 40, offs[i]); });
        this.cur = mesh;
      }
      const s = o.s ?? 1, sx = o.sx ?? s, sy = o.sy ?? s, sz = o.sz ?? s;
      M4.trs(this.model, o.x || 0, o.y || 0, o.z || 0, o.ry || 0, o.rx || 0, o.rz || 0, sx, sy, sz);
      gl.uniformMatrix4fv(this.u.uModel, false, this.model);
      gl.uniform3f(this.u.uInvScale2, 1 / (sx * sx), 1 / (sy * sy), 1 / (sz * sz));
      gl.uniform3fv(this.u.uTint, o.color || [1, 1, 1]);
      gl.uniform1f(this.u.uEm, o.em || 0);
      gl.uniform1f(this.u.uRim, o.rim || 0);
      const a = o.alpha ?? 1;
      gl.uniform1f(this.u.uAlpha, a);
      if (a < 0.999) {
        if (!this.blending) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE); this.blending = true; }
      } else if (this.blending) { gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); this.blending = false; }
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    // Fond d'eau autour de la caméra (sans écrire la profondeur) : reçoit les rayons du projecteur
    background(mesh, pos, scale) {
      const gl = this.gl;
      gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
      this.draw(mesh, { x: pos[0], y: pos[1], z: pos[2], s: scale });
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    }

    // Particules additives (points)
    points(arr, color, size) {
      const gl = this.gl;
      gl.useProgram(this.pp);
      this.a.forEach((loc) => gl.disableVertexAttribArray(loc));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(this.pa);
      gl.vertexAttribPointer(this.pa, 3, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(this.pu.uVP, false, this.vp);
      gl.uniform1f(this.pu.uSize, size * this.canvas.height / 600);
      gl.uniform3fv(this.pu.uCam, this.eye);
      gl.uniform3fv(this.pu.uColor, color);
      gl.uniform1f(this.pu.uFar, Math.max(20, this.fogFar));
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, arr.length / 3);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disableVertexAttribArray(this.pa);
      gl.useProgram(this.p);
      gl.enable(gl.CULL_FACE);
      this.blending = false;
      this.cur = null;
    }
  };
})(window.GX);
