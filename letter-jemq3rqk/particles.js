(function () {
  "use strict";

  const TAU = Math.PI * 2;
  const GROWTH_START = 3.4;
  const GROWTH_DURATION = 7;
  const DONE = GROWTH_START + GROWTH_DURATION;
  const SKIP_AT = GROWTH_START + 3;
  const LIMIT = 3100;
  const GOLD = [1, .67, .32];
  const IVORY = [1, .87, .61];
  const BLUE = [.52, .72, .96];
  const GREEN = [.26, .66, .48];
  const PINK = [1, .43, .46];
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, amount) => a + (b - a) * amount;
  const ease = (value) => {
    const t = clamp(value);
    return t * t * (3 - 2 * t);
  };
  const spread = () => Math.random() * 2 - 1;

  function createThreeRenderer(canvas, batch) {
    const three = window.WinterThree;
    if (!three) return null;
    const options = { alpha: true, antialias: false, powerPreference: "low-power", premultipliedAlpha: true };
    const context = canvas.getContext("webgl2", options) || canvas.getContext("webgl", options) ||
      canvas.getContext("experimental-webgl", options);
    if (!context) return null;
    const renderer = new three.WebGLRenderer({ canvas, context, ...options });
    renderer.setClearColor(0x000000, 0);
    const scene = new three.Scene();
    const camera = new three.OrthographicCamera(-1, 1, 1, -1, .1, 5);
    camera.position.z = 2;
    const geometry = new three.BufferGeometry();
    const position = new three.BufferAttribute(batch.position, 3).setUsage(three.DynamicDrawUsage);
    const color = new three.BufferAttribute(batch.color, 4).setUsage(three.DynamicDrawUsage);
    const size = new three.BufferAttribute(batch.size, 1).setUsage(three.DynamicDrawUsage);
    geometry.setAttribute("position", position);
    geometry.setAttribute("tint", color);
    geometry.setAttribute("diameter", size);
    const material = new three.ShaderMaterial({
      transparent: true,
      blending: three.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      uniforms: { density: { value: 1 } },
      vertexShader: [
        "attribute vec4 tint; attribute float diameter; uniform float density;",
        "varying vec4 light;",
        "void main() {",
        "  light = tint; gl_PointSize = diameter * density;",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "varying vec4 light;",
        "void main() {",
        "  float radius = length(gl_PointCoord - vec2(0.5)) * 2.0;",
        "  float halo = pow(max(1.0 - radius, 0.0), 1.7) * 0.62;",
        "  float core = 1.0 - smoothstep(0.04, 0.28, radius);",
        "  gl_FragColor = vec4(light.rgb, light.a * min(1.0, halo + core * 0.64));",
        "}"
      ].join("\n")
    });
    const points = new three.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);
    return {
      name: context === canvas.getContext("webgl2") ? "three-webgl2" : "three-webgl1",
      resize(width, height, density) {
        material.uniforms.density.value = density;
        renderer.setPixelRatio(density);
        renderer.setSize(width, height, false);
        camera.right = width;
        camera.bottom = -height;
        camera.top = camera.left = 0;
        camera.updateProjectionMatrix();
      },
      draw(count) {
        geometry.setDrawRange(0, count);
        position.needsUpdate = color.needsUpdate = size.needsUpdate = true;
        renderer.render(scene, camera);
      }
    };
  }

  function createCanvasRenderer(canvas, batch) {
    const context = canvas.getContext("2d");
    const sprites = new Map();
    let width = 1;
    let height = 1;
    if (!context) return null;
    return {
      name: "canvas2d",
      resize(w, h, density) {
        width = w;
        height = h;
        canvas.width = Math.round(w * density);
        canvas.height = Math.round(h * density);
        context.setTransform(density, 0, 0, density, 0, 0);
        context.globalCompositeOperation = "lighter";
      },
      draw(count) {
        context.clearRect(0, 0, width, height);
        const step = count > 950 ? 2 : 1;
        for (let i = 0; i < count; i += step) {
          const alpha = batch.color[i * 4 + 3];
          if (alpha < .025) continue;
          const offset = i * 4;
          const red = Math.round(batch.color[offset] * 255);
          const green = Math.round(batch.color[offset + 1] * 255);
          const blue = Math.round(batch.color[offset + 2] * 255);
          const key = red * 65536 + green * 256 + blue;
          let dot = sprites.get(key);
          if (!dot) {
            const tint = [red, green, blue].join(",");
            dot = document.createElement("canvas");
            dot.width = dot.height = 24;
            const paint = dot.getContext("2d");
            const gradient = paint.createRadialGradient(12, 12, 0, 12, 12, 12);
            gradient.addColorStop(0, "rgb(" + tint + ")");
            gradient.addColorStop(.34, "rgba(" + tint + ",.58)");
            gradient.addColorStop(1, "rgba(" + tint + ",0)");
            paint.fillStyle = gradient;
            paint.fillRect(0, 0, 24, 24);
            sprites.set(key, dot);
          }
          context.globalAlpha = alpha;
          const s = batch.size[i];
          context.drawImage(dot, batch.position[i * 3] - s / 2, -batch.position[i * 3 + 1] - s / 2, s, s);
        }
      }
    };
  }

  function sampleText(text) {
    const canvas = document.createElement("canvas");
    canvas.width = 820;
    canvas.height = 136;
    const context = canvas.getContext("2d");
    context.font = '700 100px "PingFang SC", "Microsoft YaHei", sans-serif';
    const width = Math.min(780, Math.ceil(context.measureText(text).width) + 12);
    context.fillStyle = "white";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, 410, 68, 770);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const dots = [];
    for (let y = 8; y < 128; y += 3) {
      for (let x = Math.floor((820 - width) / 2); x < (820 + width) / 2; x += 3) {
        if (pixels[(y * 820 + x) * 4 + 3] > 140) {
          dots.push({ x: (x - 410 + spread() * .85) / width, y: (y - 68 + spread() * .85) / width });
        }
      }
    }
    if (!dots.length) dots.push({ x: 0, y: 0 });
    return dots;
  }

  function createTree() {
    return Array.from({ length: 1540 }, (_, index) => {
      const band = index % 5 === 0;
      const y = Math.random();
      return {
        y, phase: Math.random() * TAU, appear: clamp((1 - y) * .94 + spread() * .09),
        radius: band ? .95 + spread() * .11 : .2 + Math.sqrt(Math.random()) * .77,
        offset: spread(), band,
        speed: .5 + Math.random() * 1.6,
        size: band ? 3.4 + Math.random() * 5.8 : 1.8 + Math.random() * 4.1,
        color: band ? (index % 4 === 0 ? PINK : GOLD) : (index % 3 === 0 ? IVORY : GREEN)
      };
    });
  }

  function makeFireworks() {
    return [
      [.50, .29, .68, GOLD], [.28, .35, 1.36, PINK], [.72, .25, 1.87, BLUE],
      [.51, .19, 2.58, IVORY], [.76, .38, 3.39, GOLD], [.23, .23, 4.3, BLUE],
      [.51, .30, 5.20, PINK], [.36, .19, 5.68, GOLD], [.68, .21, 5.85, IVORY]
    ].map(([x, y, time, color], index) => ({
      x, y, time, color, start: x + spread() * .22,
      sparks: Array.from({ length: 84 }, (_, spark) => ({
        angle: spark / 84 * TAU + spread() * .07, speed: .36 + Math.random() * .65,
        size: 3.7 + Math.random() * 4.3, twinkle: Math.random() * TAU, inner: (index + spark) % 6 === 0
      }))
    }));
  }

  function createParticles(firstCanvas) {
    let canvas = firstCanvas;
    const batch = {
      position: new Float32Array(LIMIT * 3),
      color: new Float32Array(LIMIT * 4),
      size: new Float32Array(LIMIT)
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer;
    try {
      renderer = createThreeRenderer(canvas, batch);
    } catch (_) {
      // Continue with the same choreography on devices where WebGL cannot initialize.
    }
    let width = 1, height = 1, count = 0, time = 0, previous = 0, frame = 0;
    let act = "envelope", seal = null, treePos = null, treeStatus = null, treePhase = "";
    let textDots = [], wanderers = [], tree = [], fireworks = [];
    const snow = Array.from({ length: 95 }, (_, index) => ({
      x: Math.random(), y: Math.random(), drift: spread() * 13, size: 1.4 + Math.random() * 3.9,
      speed: 10 + Math.random() * 30, phase: Math.random() * TAU, alpha: .21 + Math.random() * .46,
      color: index % 5 === 0 ? IVORY : BLUE
    }));

    function useCanvas() {
      const replacement = canvas.cloneNode();
      canvas.parentNode.replaceChild(replacement, canvas);
      canvas = replacement;
      renderer = createCanvasRenderer(canvas, batch);
    }

    if (renderer) {
      canvas.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        useCanvas();
        resize();
      });
    } else {
      useCanvas();
    }

    function resize() {
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      canvas.dataset.renderer = renderer ? renderer.name : "unavailable";
      if (renderer) renderer.resize(width, height, Math.min(window.devicePixelRatio || 1, 1.45));
    }

    function dot(x, y, size, color, alpha) {
      if (alpha < .018 || count >= LIMIT) return;
      const p = count * 3;
      const c = count * 4;
      batch.position[p] = x;
      batch.position[p + 1] = -y;
      batch.color[c] = color[0];
      batch.color[c + 1] = color[1];
      batch.color[c + 2] = color[2];
      batch.color[c + 3] = clamp(alpha);
      batch.size[count] = size;
      count++;
    }

    function drawSnow(elapsed, opacity) {
      for (const flake of snow) {
        const x = flake.x * width + Math.sin(elapsed * .7 + flake.phase) * flake.drift;
        const y = (flake.y * height + flake.speed * elapsed) % (height + 14) - 7;
        dot(x, y, flake.size, flake.color, flake.alpha * opacity);
      }
    }

    function drawSeal() {
      if (!seal) return;
      const t = time - seal.start;
      if (t > 1.06) { seal = null; return; }
      const fade = 1 - t / 1.06;
      for (const spark of seal.sparks) {
        const distance = Math.pow(t, .74) * spark.speed;
        const x = seal.x + Math.cos(spark.angle) * distance;
        const y = seal.y + Math.sin(spark.angle) * distance + t * t * 51;
        dot(x, y, 2 + spark.size * fade, spark.color, fade * fade);
      }
    }

    function drawName() {
      const focus = ease((time - .08) / 1.45);
      const scatter = ease((time - 2.65) / .75);
      const span = Math.min(width * .8, height * 1.07, 515);
      for (let i = 0; i < wanderers.length; i++) {
        const mote = wanderers[i];
        const target = textDots[mote.target];
        const x = treePos.x + lerp(mote.x * span, target.x * span, focus) +
          scatter * mote.outX * span * .54 + Math.sin(time * 2 + mote.phase) * .85;
        const y = treePos.y + lerp(mote.y * span, target.y * span, focus) +
          scatter * mote.outY * span * .42 + Math.cos(time * 2 + mote.phase) * .75;
        dot(x, y, mote.size + focus * .82, mote.color, (.30 + focus * .57) * (1 - scatter));
      }
    }

    function drawTree() {
      const age = time - GROWTH_START;
      const progress = clamp(age / GROWTH_DURATION);
      const tall = Math.min(height * .48, width * .96, 440);
      const wide = tall * .39;
      const bottom = treePos.y + tall * .54;
      const top = bottom - tall;
      for (const mote of tree) {
        const settled = ease((progress - mote.appear) / .12);
        if (!settled) continue;
        const branch = wide * Math.pow(1 - mote.y, .87) * mote.radius;
        const ring = mote.y * 8 * TAU;
        const spin = time * .51;
        const turn = mote.band ? ring + spin + mote.offset * .28 : mote.phase + spin;
        const depth = Math.sin(turn);
        const x = treePos.x + Math.cos(turn) * branch + mote.offset * (1 - settled) * 42;
        const y = bottom - mote.y * tall + depth * branch * .16 - (1 - settled) * 37;
        const glow = .74 + Math.cos(mote.phase + time * mote.speed) * .16 + depth * .10;
        dot(x, y, mote.size, mote.color, settled * glow);
      }
      for (let index = 0; index < 84; index++) {
        const tail = index * .006;
        const offset = clamp(progress - tail * .16);
        const angle = offset * 7 * TAU + time * .51;
        const radius = wide * Math.pow(offset, .87);
        const blend = ease((progress - .90) / .10);
        const x = treePos.x + Math.cos(angle) * radius * (1 - blend);
        const y = lerp(top + offset * tall + Math.sin(angle) * radius * .16, top - 5, blend);
        const visible = ease(age / .4) * (1 - blend * .99);
        dot(x, y, index === 0 ? 45 : 14 - tail * 18, index % 3 ? GOLD : IVORY, visible * (1 - tail));
        if (index === 0 && progress < .99) drawStar(x, y, 13, visible);
      }
      if (progress > .89) {
        const shine = ease((progress - .89) / .11) * (.88 + Math.sin(time * 2) * .12);
        drawStar(treePos.x, top - 5, 15, shine);
        if (!reduced) dot(treePos.x, top - 5, 54, GOLD, shine * .51);
      }
    }

    function drawStar(x, y, size, alpha) {
      dot(x, y, 12, IVORY, alpha);
      for (let i = 1; i < 8; i++) {
        const distance = i / 8 * size;
        const light = alpha * (1 - i / 10);
        dot(x, y + distance, 6 - i * .4, IVORY, light);
        dot(x, y - distance, 6 - i * .4, IVORY, light);
        dot(x + distance * .72, y, 6 - i * .4, GOLD, light);
        dot(x - distance * .72, y, 6 - i * .4, GOLD, light);
      }
    }

    function drawFireworks() {
      const span = Math.min(width, height * .87, 640);
      const left = (width - span) / 2;
      const yScale = Math.min(height, 980);
      const cycle = time % 7.9;
      for (const firework of fireworks) {
        const age = cycle - firework.time;
        if (age < -.66 || age > 1.86) continue;
        const x = left + firework.x * span;
        const y = firework.y * yScale + Math.max(0, (height - yScale) * .46);
        if (age < 0) {
          for (let i = 0; i < 19; i++) {
            const progress = clamp(1 + age / .66 - i * .024);
            dot(lerp(left + firework.start * span, x, progress), lerp(height * .61, y, ease(progress)),
              2 + (19 - i) * .28, i % 3 ? firework.color : IVORY, 1 - i / 20);
          }
          continue;
        }
        dot(x, y, 70 * (1 - ease(age / .5)), IVORY, .65 * (1 - ease(age / .33)));
        for (const spark of firework.sparks) {
          for (let i = 0; i < 4; i++) {
            const lifetime = age - i * .033;
            if (lifetime <= 0) continue;
            const radius = (1 - Math.exp(-2.15 * lifetime)) * spark.speed * span * (spark.inner ? .15 : .27);
            const px = x + Math.cos(spark.angle) * radius;
            const py = y + Math.sin(spark.angle) * radius * .93 + lifetime * lifetime * span * .055;
            const shimmer = .76 + Math.cos(lifetime * 21 + spark.twinkle) * .23;
            const fade = clamp(1 - age / 1.86) * (1 - i * .22);
            dot(px, py, spark.size - i * .8, spark.inner ? IVORY : firework.color, fade * shimmer);
          }
        }
      }
    }

    function step(now) {
      const delta = previous ? Math.min(.12, (now - previous) / 1000) : 0;
      previous = now;
      time += delta;
      count = 0;
      if (act === "envelope" || act === "letter") {
        drawSnow(reduced ? 0 : time, act === "envelope" ? 1 : .38);
        drawSeal();
      }
      if (act === "tree") {
        const landscape = width > height * 1.32 && height <= 520;
        treePos = { x: width * (landscape ? .36 : .5), y: height * (landscape ? .48 : .43) };
        drawSnow(reduced ? 0 : time * .63, .43);
        if (time < GROWTH_START) drawName();
        else drawTree();
        const nextPhase = time >= DONE ? "done" : time >= SKIP_AT ? "skip" : time >= GROWTH_START ? "growing" : "name";
        if (nextPhase !== treePhase) {
          treePhase = nextPhase;
          treeStatus(nextPhase);
        }
      }
      if (act === "finale") {
        drawSnow(reduced ? 0 : time * .3, .45);
        drawFireworks();
      }
      if (renderer) renderer.draw(count);
      frame = requestAnimationFrame(step);
    }

    function pause() {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    }

    function resume() {
      if (!frame && !document.hidden && act !== "room") frame = requestAnimationFrame(step);
    }

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", () => document.hidden ? pause() : resume());
    resize();
    resume();
    return {
      scene(next) {
        act = next;
        time = 0;
        previous = 0;
        if (act === "room") {
          pause();
          if (renderer) renderer.draw(0);
        } else {
          if (act === "finale") fireworks = makeFireworks();
          resume();
        }
      },
      open(x, y) {
        if (reduced) return;
        seal = {
          x, y, start: time,
          sparks: Array.from({ length: 110 }, (_, index) => ({
            angle: Math.random() * TAU, speed: 28 + Math.random() * 100, size: 3 + Math.random() * 8,
            color: index % 3 === 0 ? PINK : GOLD
          }))
        };
      },
      name(text, onPhase) {
        textDots = sampleText(text);
        const size = Math.min(1830, Math.max(710, textDots.length));
        wanderers = Array.from({ length: size }, (_, index) => ({
          x: spread() * .65, y: spread() * .54, outX: spread(), outY: spread(),
          phase: Math.random() * TAU, size: 2 + Math.random() * 3.55,
          target: Math.floor(index * textDots.length / size),
          color: index % 7 < 4 ? IVORY : index % 2 === 0 ? GOLD : BLUE
        }));
        tree = createTree();
        treePhase = "";
        treeStatus = onPhase;
        this.scene("tree");
      },
      skip() {
        if (act === "tree" && time >= SKIP_AT && time < DONE) time = DONE;
      }
    };
  }

  window.createLetterParticles = createParticles;
}());
