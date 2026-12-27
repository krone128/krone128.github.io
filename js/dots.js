// Background: a dot grid lit by soft glows that travel as the page scrolls.
// Draws only while the scroll position is settling, so an idle page costs nothing.
(() => {
  const canvas = document.getElementById('dots');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return; // the plain CSS background stays

  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform vec2 size;    // CSS pixels
    uniform float dpr, scroll;

    const float CELL = 26.;
    const vec3 BASE = vec3(.035, .039, .063);
    const vec3 BLUE = vec3(.20, .71, .90);
    const vec3 VIOLET = vec3(.49, .40, .95);

    float glow(vec2 at, vec2 center, float radius) {
      vec2 d = (at - center) / radius;
      return exp(-dot(d, d) * 2.);
    }

    void main() {
      vec2 at = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;

      // The grid drifts slower than the page
      vec2 grid = vec2(at.x - size.x * .5, at.y + mod(scroll * .25, CELL));
      vec2 cell = mod(grid, CELL) - CELL * .5;
      vec2 dot_ = at - cell; // light a dot evenly, by its center

      float turn = scroll / 1100.;
      float reach = max(size.x, size.y) * .55;
      float a = glow(dot_, size * vec2(.5 + .42 * cos(turn), .5 + .38 * sin(turn * 1.3)), reach);
      float b = glow(dot_, size * vec2(.5 - .42 * cos(turn * .8), .5 - .40 * sin(turn)), reach);
      float light = min(a + b, 1.);
      vec3 tint = (BLUE * a + VIOLET * b) / max(a + b, .001);

      float radius = mix(.8, 1.5, light);
      float mark = 1. - smoothstep(radius - .5, radius + .5, length(cell));
      vec3 color = BASE + tint * light * .035;
      color = mix(color, tint, mark * mix(.10, .48, light));

      float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      gl_FragColor = vec4(color + (noise - .5) / 255., 1.); // noise hides banding
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const uniform = name => gl.getUniformLocation(program, name);
  const size = uniform('size'), dpr = uniform('dpr'), scroll = uniform('scroll');

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shown = still ? 0 : scrollY, frame = 0, last = 0;

  function draw(now) {
    const target = still ? 0 : scrollY;
    const dt = last ? Math.min(now - last, 50) : 16;
    shown += (target - shown) * (1 - Math.exp(-dt / 140));
    const settled = Math.abs(target - shown) < .2;
    if (settled) shown = target;
    gl.uniform1f(scroll, shown);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    last = settled ? 0 : now;
    frame = settled ? 0 : requestAnimationFrame(draw);
  }
  const wake = () => { frame ||= requestAnimationFrame(draw); };

  function resize() {
    const ratio = Math.min(devicePixelRatio, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, w, h);
    gl.uniform1f(dpr, ratio);
    wake();
  }
  new ResizeObserver(resize).observe(canvas);
  if (!still) addEventListener('scroll', wake, { passive: true });
})();
