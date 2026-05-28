// ── WEBGL UTILITIES ─────────────────────────────────
// Pure WebGL helpers — no libraries, raw GPU code

const GLUtils = {

  // Create and compile a shader
  compileShader(gl, src, type) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  },

  // Create a program from vert + frag source strings
  createProgram(gl, vertSrc, fragSrc) {
    const vert = this.compileShader(gl, vertSrc, gl.VERTEX_SHADER);
    const frag = this.compileShader(gl, fragSrc, gl.FRAGMENT_SHADER);
    if (!vert || !frag) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vert);
    gl.attachShader(prog, frag);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return prog;
  },

  // Create a fullscreen quad (2 triangles covering NDC -1..1)
  createQuad(gl) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1,-1,  1,-1,  -1,1,
      -1, 1,  1,-1,   1,1
    ]), gl.STATIC_DRAW);
    return buf;
  },

  // Bind quad and set position attribute
  bindQuad(gl, prog, buf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  },

  // Resize canvas to display size
  resizeCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio, 2);
    const w = canvas.clientWidth  * dpr | 0;
    const h = canvas.clientHeight * dpr | 0;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width  = w;
      canvas.height = h;
      return true;
    }
    return false;
  },

  // Init a GL context with alpha
  getGL(canvas, alpha = true) {
    return canvas.getContext('webgl', {
      alpha,
      antialias: false,
      premultipliedAlpha: false
    }) || canvas.getContext('experimental-webgl', { alpha });
  }
};
