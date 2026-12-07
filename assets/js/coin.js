/* GRANIT — 3D-монета на главном экране (WebGL1, без библиотек).
   Модель — цилиндр: лицо с рельефом, ребро с насечкой, оборот. Рельеф — карты наклонов из tools/make_coin.py:
   assets/img/coin/gx.jpg, gy.jpg (наклон по x/y, 128 — ровно) и alb.jpg (цвет металла). Свет считается каждый кадр.
   CoinGL(canvas, { maps:{gx,gy,alb} | tex:'data:…', tilt, dist, fov, speed, ox, oy, spin:false, onReady })
     → { setPointer(x, y), setPaused(bool), destroy() } или null без WebGL.
   На file:// WebGL не может читать картинки — там вызывающий код не запускает монету и оставляет кадр-картинку. */
(function () {
  'use strict';

  var VERT = [
    'attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aUv; attribute float aPart;',
    'uniform mat4 uProj, uView, uModel;',
    'varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vPart;',
    'void main(){ vec4 w = uModel * vec4(aPos, 1.); vW = w.xyz; vN = mat3(uModel) * aNrm; vUv = aUv; vPart = aPart; gl_Position = uProj * uView * w; }',
  ].join('\n');

  var FRAG = [
    'precision highp float;',
    'uniform sampler2D uTex; uniform mat4 uModel; uniform vec3 uEye; uniform float uRelief; uniform vec3 uSpot; uniform float uBlur;',
    'varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vPart;',
    'float box(vec2 p, vec2 s, float k){ vec2 d = abs(p) - s; return 1. - smoothstep(0., k, length(max(d, 0.)) + min(max(d.x, d.y), 0.)); }',
    // студия: тёмная, большой софтбокс сверху-слева, узкая полоса справа, слабый тёплый свет снизу
    'vec3 env(vec3 r){',
    '  vec3 c = mix(vec3(.02), vec3(.09), smoothstep(-.5, .8, r.y));',
    '  vec2 top = r.xz / max(r.y, .05);',
    '  c += vec3(2.6, 2.5, 2.35) * box(top - vec2(-.5, .3), vec2(.6, .35), .35) * step(.05, r.y);',
    '  c += vec3(1.1) * box(vec2(r.x - .8, r.y - .1), vec2(.06, .55), .1) * step(0., r.z);',
    '  c += vec3(.35, .28, .2) * smoothstep(.2, .9, -r.y);',
    '  return c; }',
    // блик на кромке: направление в плоскости монеты, привязанное к экрану (не крутится вместе с ней) — по нему бежит насечка
    'float glint(vec3 N, vec3 Nf, vec3 d, float k){ vec3 g = normalize(d - dot(d, Nf) * Nf); return pow(max(dot(N, g), 0.), k); }',
    'void main(){',
    '  vec3 N = normalize(vN);',
    '  vec3 Nf = normalize(mat3(uModel) * vec3(0., 0., 1.));',   // нормаль лица — от вращения не зависит
    '  float alb, rough, rim = 0.;',
    '  if (vPart < .5) {',                                   // лицо: рельеф из текстуры
    '    vec2 p = vUv - .5; float r = length(p);',
    // сдвиг мип-уровня: лицо Медузы (из маленького исходника) сглажено — без ступенек и зерна под бликом;
    // кольцо с меандром и GRANIT нарисовано в полном разрешении — его почти не размываем
    '    vec4 t = texture2D(uTex, vUv, mix(uBlur, .25, smoothstep(.385, .4, r)));',
    '    vec2 g = (t.rg - .5) * uRelief;',
    '    rim = smoothstep(.478, .4985, r);',                  // фаска по краю лица — ловит блик, как ребро
    '    vec2 d = p / max(r, 1e-4);',
    '    N = normalize(mat3(uModel) * normalize(vec3(g.x, -g.y, 1.) + vec3(d.x, -d.y, 0.) * rim * 1.6));',   // в текстуре y вниз
    '    alb = t.b; rough = .35;',
    '    if (r > .4985) alb = .3;',
    '  } else if (vPart < 1.5) {',                            // ребро: мелкая насечка
    '    alb = .32 + .08 * step(.5, fract(vUv.x * 220.)); rough = .5; rim = .55 + .45 * step(.5, fract(vUv.x * 220.));',
    '  } else { alb = .2; rough = .6; }',
    '  vec3 V = normalize(uEye - vW);',
    '  vec3 R = reflect(-V, N);',
    '  vec3 L = normalize(vec3(-.5, .75, .6));',
    '  float diff = max(dot(N, L), 0.);',
    '  float fr = .55 + .45 * pow(1. - max(dot(N, V), 0.), 5.);',   // металл: отражение сильное всегда
    // монета в тени, в тон диска в меню (почти чёрный камень, рельеф читается тонкими бликами):
    // рассеянный свет и отражения сильно приглушены, резкий блик и блик на кромке оставлены
    '  vec3 metal = vec3(.8, .79, .77) * (.35 + alb * 1.5);',
    '  vec3 col = metal * (.012 + .09 * diff) * (.25 + alb);',
    '  col += metal * env(R) * fr * mix(.85, .4, rough) * (.45 + alb) * .07;',
    '  vec3 H = normalize(L + V);',
    '  col += vec3(1.) * pow(max(dot(N, H), 0.), mix(90., 30., rough)) * .3 * (.5 + alb);',
    // блики — на видимой (ближней) части ребра: у силуэта ребро видно торцом и блика не заметно
    '  float gl1 = glint(N, Nf, vec3(.64, -.54, .55), 28.) * 4. + glint(N, Nf, vec3(.64, -.54, .55), 6.) * .12;',   // главный — справа внизу + ореол
    '  float gl2 = glint(N, Nf, vec3(-.34, -.66, .68), 40.) * 1.8;',                                              // второй — внизу левее
    '  col += vec3(1., .97, .92) * (gl1 + gl2) * rim;',
    // световое пятно сверху справа (на телефоне — под строкой «−30%»): точечный свет над монетой, рельеф под ним вспыхивает
    '  vec3 Ls = uSpot - vW; float ds = length(Ls); Ls /= ds;',
    '  float att = exp(-ds * ds * 3.5);',
    '  float sp = pow(max(dot(N, normalize(Ls + V)), 0.), mix(40., 16., rough)) * 10. + max(dot(N, Ls), 0.) * .7;',
    '  col += vec3(1., .95, .88) * metal * sp * att;',
    '  col = col / (1. + col * .9);',
    '  col = pow(col, vec3(.88));',
    '  gl_FragColor = vec4(col, 1.);',
    '}',
  ].join('\n');

  function sh(gl, type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  // матрицы 4×4 по столбцам
  function persp(fov, asp, n, f) { var t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
  function mul(a, b) { var o = new Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
  function rx(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }
  function ry(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }
  function rz(a) { var c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function tr(x, y, z) { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]; }

  var BLUR = 1.75;  // размытие рельефа лица (сдвиг мип-уровня): 0 — как есть, 1 — вдвое мягче, 2 — вчетверо
  var SPOT = 1.3;   // угол светового пятна, рад от оси x против часовой (≈ «час дня» — верх справа, под строкой «−30%» на телефоне)

  // монета: радиус 1, толщина 2·HALF; лицо смотрит в +z
  function mesh(seg) {
    var HALF = .05, v = [];   // тоньше: при близкой камере перспектива и так раздувает ребро
    function push(x, y, z, nx, ny, nz, u, w, part) { v.push(x, y, z, nx, ny, nz, u, w, part); }
    for (var i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      var c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      push(0, 0, HALF, 0, 0, 1, .5, .5, 0);
      push(c0, s0, HALF, 0, 0, 1, .5 + c0 * .5, .5 - s0 * .5, 0);
      push(c1, s1, HALF, 0, 0, 1, .5 + c1 * .5, .5 - s1 * .5, 0);
      var u0 = i / seg, u1 = (i + 1) / seg;
      push(c0, s0, HALF, c0, s0, 0, u0, 0, 1); push(c0, s0, -HALF, c0, s0, 0, u0, 1, 1); push(c1, s1, HALF, c1, s1, 0, u1, 0, 1);
      push(c1, s1, HALF, c1, s1, 0, u1, 0, 1); push(c0, s0, -HALF, c0, s0, 0, u0, 1, 1); push(c1, s1, -HALF, c1, s1, 0, u1, 1, 1);
      push(0, 0, -HALF, 0, 0, -1, .5, .5, 2); push(c1, s1, -HALF, 0, 0, -1, 0, 0, 2); push(c0, s0, -HALF, 0, 0, -1, 0, 0, 2);
    }
    return new Float32Array(v);
  }

  // три серые карты → одна RGB на холсте 2048 (степень двойки — для мип-уровней в WebGL1)
  function loadMaps(maps, done) {
    var keys = ['gx', 'gy', 'alb'], imgs = {}, left = 3;
    keys.forEach(function (k) {
      var im = new Image();
      im.onload = function () { imgs[k] = im; if (--left === 0) merge(); };
      im.onerror = function () { done(null); };
      im.src = maps[k];
    });
    function merge() {
      var c;
      try {   // нехватка памяти на телефоне или «грязный» canvas — остаётся кадр-картинка
        c = document.createElement('canvas');
        c.width = c.height = 2048;
        var x = c.getContext('2d');
        var out = x.createImageData(2048, 2048);
        keys.forEach(function (k, ch) {
          x.clearRect(0, 0, 2048, 2048);
          x.drawImage(imgs[k], 0, 0, 2048, 2048);
          var d = x.getImageData(0, 0, 2048, 2048).data;
          for (var i = 0; i < d.length; i += 4) out.data[i + ch] = d[i];
        });
        for (var i = 3; i < out.data.length; i += 4) out.data[i] = 255;
        x.putImageData(out, 0, 0);
      } catch (e) { c = null; }
      imgs = null;
      done(c);
    }
  }
  function loadSingle(src, done) {
    var im = new Image();
    im.onload = function () {
      var c = document.createElement('canvas');
      c.width = c.height = 2048;
      c.getContext('2d').drawImage(im, 0, 0, 2048, 2048);
      done(c);
    };
    im.onerror = function () { done(null); };
    im.src = src;
  }

  // композиция главного экрана: крупная монета под наклоном, частично за краем (тот же расчёт — у кадров-заглушек tools/capture_coin)
  window.coinPlace = function (asp) {
    return asp < 1
      ? { tilt: .78, dist: 1.85, fov: .95, ox: -.24, oy: .34 }   // телефон: вверху слева, крупно, низ уходит под текст
      : { tilt: .82, dist: 1.95, fov: .72, ox: -.97, oy: .04 };   // ПК: слева, крупно, текст справа
  };

  window.CoinGL = function (canvas, opts) {
    opts = opts || {};
    // opaque — непрозрачный холст на чёрном (дешевле для телефона); fast — без программного WebGL (на CPU крутить дорого — лучше кадр)
    var gl = canvas.getContext('webgl', { antialias: true, alpha: !opts.opaque, premultipliedAlpha: true, failIfMajorPerformanceCaveat: !!opts.fast });
    if (!gl) return null;
    var prog = gl.createProgram();
    try {
      gl.attachShader(prog, sh(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl, gl.FRAGMENT_SHADER, FRAG));
    } catch (e) { return null; }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    var data = mesh(192);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [['aPos', 3, 0], ['aNrm', 3, 12], ['aUv', 2, 24], ['aPart', 1, 32]].forEach(function (a) {
      var l = gl.getAttribLocation(prog, a[0]);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, a[1], gl.FLOAT, false, 36, a[2]);
    });
    var U = {};
    ['uProj', 'uView', 'uModel', 'uEye', 'uTex', 'uRelief', 'uSpot', 'uBlur'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
    gl.enable(gl.DEPTH_TEST);

    var tex = gl.createTexture(), ready = false, paused = false, raf = 0, t0 = performance.now(), spinAt = 0;
    var pointer = [0, 0], cur = [0, 0];
    (opts.maps ? loadMaps : loadSingle)(opts.maps || opts.tex, function (c) {
      if (!c || gl.isContextLost()) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c); } catch (e) { return; }   // file:// — картинку читать нельзя
      c.width = 0;   // текстура уже в видеопамяти — холст 2048² больше не нужен
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      var an = gl.getExtension('EXT_texture_filter_anisotropic');   // резкость под наклоном
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      ready = true;
      t0 = performance.now(); spinAt = 0;   // вращение — с момента готовности: поза совпадает с кадром-заглушкой (spin = 0)
      draw(t0);
      if (opts.onReady) opts.onReady();
      if (opts.spin !== false) loop();
    });

    function draw(now) {
      var dpr = Math.min(window.devicePixelRatio || 1, opts.dpr || 2);
      var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, opts.opaque ? 1 : 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (var i = 0; i < 2; i++) cur[i] += (pointer[i] - cur[i]) * .06;
      var spin = opts.spin === false ? 0 : spinAt + (now - t0) / 1000 * (opts.speed == null ? .1 : opts.speed);
      var o = typeof opts.place === 'function' ? opts.place(w / h) : opts;   // композиция может зависеть от пропорций экрана
      var pose = mul(tr(o.ox || 0, o.oy || 0, 0), mul(rx(-(o.tilt == null ? .55 : o.tilt) + cur[1] * .3), ry(cur[0] * .4)));
      var model = mul(pose, rz(-spin));
      // точечный свет: над лицом на «час дня» у края (угол SPOT от оси x, высота .35) — вместе с наклоном, но не вращается
      var sp = [Math.cos(SPOT) * 1.05, Math.sin(SPOT) * 1.05, .3], spot = [0, 0, 0];   // чуть за краем: блик ложится ближе к зрителю, на кромку и меандр
      for (var r = 0; r < 3; r++) spot[r] = pose[r] * sp[0] + pose[4 + r] * sp[1] + pose[8 + r] * sp[2] + pose[12 + r];
      gl.uniform3f(U.uSpot, spot[0], spot[1], spot[2]);
      var eye = [0, 0, o.dist || 3.4];
      gl.uniformMatrix4fv(U.uProj, false, persp(o.fov || .62, w / h, .1, 30));
      gl.uniformMatrix4fv(U.uView, false, tr(-eye[0], -eye[1], -eye[2]));
      gl.uniformMatrix4fv(U.uModel, false, model);
      gl.uniform3f(U.uEye, eye[0], eye[1], eye[2]);
      gl.uniform1f(U.uRelief, opts.relief || 7);
      gl.uniform1f(U.uBlur, opts.blur == null ? BLUR : opts.blur);
      gl.uniform1i(U.uTex, 0);
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
    }
    function loop() {
      cancelAnimationFrame(raf);
      var last = 0;
      raf = requestAnimationFrame(function step(now) {
        if (paused || gl.isContextLost()) { raf = 0; return; }
        if (now - last > 30) { last = now; draw(now); }   // ~30 к/с: монета крутится медленно, 60–120 — лишний нагрев телефона
        raf = requestAnimationFrame(step);
      });
    }
    addEventListener('resize', function () { if (ready && (paused || opts.spin === false)) draw(performance.now()); });
    return {
      setPointer: function (x, y) { pointer = [x, y]; if (ready && opts.spin === false) draw(performance.now()); },
      setPaused: function (p) {
        if (p === paused) return;
        var now = performance.now();
        if (p) spinAt += (now - t0) / 1000 * (opts.speed == null ? .1 : opts.speed);   // запоминаем угол, после паузы — с того же места
        else t0 = now;
        paused = p;
        if (!p && ready && opts.spin !== false) loop();
      },
      destroy: function () { cancelAnimationFrame(raf); var e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); },
    };
  };
})();
