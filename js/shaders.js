// ── ALL GLSL SHADERS ────────────────────────────────
// Vertex shader shared by all fullscreen effects

const VERT = `
attribute vec2 a_pos;
varying   vec2 v_uv;
void main(){
  v_uv        = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// ── HERO: Metallic Fluid Marble ──────────────────────
// Dark liquid metal that reacts to mouse — Lusion-style
const FRAG_HERO = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2  u_res;
uniform vec2  u_mouse;

#define PI  3.14159265
#define TAU 6.28318530

// Smooth noise
float hash(vec2 p){
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f*f*(3.0-2.0*f);
  float a = hash(i);
  float b = hash(i + vec2(1,0));
  float c = hash(i + vec2(0,1));
  float d = hash(i + vec2(1,1));
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}

// Fractal Brownian Motion
float fbm(vec2 p){
  float v=0.0, a=0.5;
  for(int i=0;i<6;i++){
    v += a * noise(p);
    p  = p * 2.0 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// Domain-warped fbm (the key to liquid look)
float warpedFbm(vec2 p, float t){
  vec2 q = vec2(fbm(p + vec2(0.0, 0.0) + t*0.15),
                fbm(p + vec2(5.2, 1.3) + t*0.12));
  vec2 r = vec2(fbm(p + 4.0*q + vec2(1.7, 9.2) + t*0.08),
                fbm(p + 4.0*q + vec2(8.3, 2.8) + t*0.06));
  return fbm(p + 4.0*r);
}

void main(){
  vec2 uv = v_uv;
  vec2 res = u_res;
  float asp = res.x / res.y;
  uv.x *= asp;

  // Mouse influence
  vec2 m = u_mouse;
  m.x *= asp;
  float dist = length(uv - m);
  float mInfluence = smoothstep(0.5, 0.0, dist) * 0.3;

  float t = u_time * 0.4;

  // Main fluid pattern
  float f = warpedFbm(uv * 1.8 + mInfluence, t);

  // Colour palette — dark metal with gold veins
  vec3 col1 = vec3(0.04, 0.04, 0.06);   // near-black
  vec3 col2 = vec3(0.08, 0.07, 0.05);   // dark bronze
  vec3 col3 = vec3(0.79, 0.67, 0.43);   // gold
  vec3 col4 = vec3(0.95, 0.87, 0.72);   // light gold

  float v = clamp(f, 0.0, 1.0);

  // Gold veins — sharp ridges in the noise
  float vein = pow(abs(sin(f * PI * 5.0 + t * 0.5)), 12.0);
  float vein2 = pow(abs(sin(f * PI * 11.0 - t * 0.3)), 18.0);

  vec3 base = mix(col1, col2, smoothstep(0.3, 0.7, v));
  base = mix(base, col3, vein  * 0.7);
  base = mix(base, col4, vein2 * 0.5);

  // Mouse glow
  base += vec3(0.79, 0.67, 0.43) * mInfluence * 0.4;

  // Vignette
  vec2 vig_uv = v_uv * 2.0 - 1.0;
  float vig = 1.0 - dot(vig_uv * 0.6, vig_uv * 0.6);
  base *= smoothstep(0.0, 0.6, vig);

  gl_FragColor = vec4(base, 1.0);
}
`;

// ── ABOUT: Organic Blob ──────────────────────────────
// Morphing metallic blob on transparent bg
const FRAG_BLOB = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2  u_res;
uniform vec2  u_mouse;

float sdf_sphere(vec3 p, float r){ return length(p) - r; }

float hash3(vec3 p){
  p = fract(p * vec3(443.8975, 397.2973, 491.1871));
  p += dot(p.zxy, p.yxz + 19.27);
  return fract(p.x * p.y * p.z);
}
float noise3(vec3 p){
  vec3 i=floor(p); vec3 f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(
    mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),
        mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),
        mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
}

// SDF of animated blob
float blob(vec3 p, float t){
  float base = length(p) - 0.85;
  float bump = 0.0;
  bump += 0.12 * noise3(p * 2.5 + t * 0.4);
  bump += 0.07 * noise3(p * 5.0 - t * 0.3);
  bump += 0.04 * noise3(p * 9.0 + t * 0.6);
  return base + bump;
}

// Simple raymarcher
vec3 raymarch(vec2 uv, float t, vec2 mouse){
  float asp = u_res.x / u_res.y;
  vec3 ro = vec3(0.0, 0.0, 2.5);

  // Camera tilt from mouse
  float rx = (mouse.y - 0.5) * 0.6;
  float ry = (mouse.x - 0.5) * 0.8;
  vec3 rd = normalize(vec3(uv.x * asp + ry * 0.3, uv.y + rx * 0.3, -1.5));

  float d = 0.0;
  bool hit = false;
  for(int i = 0; i < 80; i++){
    vec3 p = ro + rd * d;
    float sdf = blob(p, t);
    if(sdf < 0.002){ hit = true; break; }
    if(d > 5.0) break;
    d += sdf * 0.6;
  }

  if(!hit) return vec3(0.0);

  vec3 p = ro + rd * d;

  // Normal via central differences
  vec2 e = vec2(0.001, 0.0);
  vec3 n = normalize(vec3(
    blob(p+e.xyy,t) - blob(p-e.xyy,t),
    blob(p+e.yxy,t) - blob(p-e.yxy,t),
    blob(p+e.yyx,t) - blob(p-e.yyx,t)
  ));

  // Lighting
  vec3 light1 = normalize(vec3( 2.0, 3.0, 3.0));
  vec3 light2 = normalize(vec3(-3.0,-1.0, 2.0));
  vec3 viewDir = normalize(ro - p);

  float diff1 = max(dot(n, light1), 0.0);
  float diff2 = max(dot(n, light2), 0.0) * 0.4;

  // Fresnel rim
  float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 4.0);

  // Specular
  vec3 refl = reflect(-light1, n);
  float spec = pow(max(dot(refl, viewDir), 0.0), 64.0);

  vec3 baseCol = vec3(0.06, 0.06, 0.08);
  vec3 goldCol  = vec3(0.79, 0.67, 0.43);
  vec3 rimCol   = vec3(0.23, 0.35, 0.90);

  vec3 col = baseCol;
  col += goldCol * (diff1 * 0.5 + spec * 0.8);
  col += vec3(0.1, 0.08, 0.05) * diff2;
  col += goldCol * fresnel * 0.6;
  col += rimCol  * fresnel * 0.3;

  // Edge fade
  float edge = smoothstep(0.0, 0.15, d - 0.0);
  return col * edge;
}

void main(){
  vec2 uv = (v_uv * 2.0 - 1.0);
  float t = u_time * 0.5;
  vec3 col = raymarch(uv, t, u_mouse);
  float alpha = length(col) > 0.0 ? 1.0 : 0.0;
  gl_FragColor = vec4(col, alpha);
}
`;

// ── PROJECT CARDS ─────────────────────────────────────

// Fluid lava / molten gold
const FRAG_FLUID = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2  u_res;
uniform vec2  u_mouse;

float hash(vec2 p){ p=fract(p*vec2(127.1,311.7)); p+=dot(p,p+23.5); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<5;i++){v+=a*noise(p);p*=2.01+vec2(i);a*=0.5;} return v; }

void main(){
  vec2 uv = v_uv;
  float asp = u_res.x/u_res.y;
  uv.x *= asp;
  float t = u_time*0.3;
  vec2 m = u_mouse; m.x *= asp;
  float md = smoothstep(0.6,0.0,length(uv-m));

  vec2 q = vec2(fbm(uv+t*0.2), fbm(uv+vec2(5.2,1.3)-t*0.15));
  float f = fbm(uv + 3.5*q + md*0.2);

  vec3 a = vec3(0.03,0.02,0.01);
  vec3 b = vec3(0.6, 0.4, 0.1);
  vec3 c = vec3(0.9, 0.75,0.4);

  float v = clamp(f*1.2,0.0,1.0);
  vec3 col = mix(a, b, v);
  col = mix(col, c, pow(v,2.5));
  col += c * md * 0.3;

  vec2 vu = v_uv*2.0-1.0;
  col *= 1.0 - dot(vu*0.5,vu*0.5);
  gl_FragColor = vec4(col,1.0);
}
`;

// Electric plasma
const FRAG_PLASMA = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2  u_res;
uniform vec2  u_mouse;

void main(){
  vec2 uv = v_uv*2.0-1.0;
  float asp = u_res.x/u_res.y;
  uv.x *= asp;
  float t = u_time*0.5;
  vec2 m = (u_mouse*2.0-1.0); m.x*=asp;

  float d = length(uv-m*0.5);
  float f = sin(uv.x*6.0+t)*sin(uv.y*5.0-t*0.7)
           +sin(length(uv)*8.0-t*1.2)
           +sin((uv.x+uv.y)*4.0+t*0.8)
           +cos(d*10.0-t*2.0)*0.5;

  f = f*0.25+0.5;

  vec3 c1 = vec3(0.1,0.2,0.8);
  vec3 c2 = vec3(0.0,0.6,0.9);
  vec3 c3 = vec3(0.8,0.9,1.0);

  float v = clamp(f,0.0,1.0);
  vec3 col = mix(c1,c2,v);
  col = mix(col,c3,pow(v,3.0)*0.5);
  col *= 0.8;

  vec2 vu = v_uv*2.0-1.0;
  col *= 1.0-dot(vu*0.45,vu*0.45);
  gl_FragColor = vec4(col,1.0);
}
`;

// Ocean waves
const FRAG_WAVE = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2  u_res;
uniform vec2  u_mouse;

float wave(vec2 uv, float freq, float speed, float amp){
  return sin(uv.x*freq + u_time*speed) * amp;
}

void main(){
  vec2 uv = v_uv;
  float asp = u_res.x/u_res.y;
  uv.x *= asp;
  float t = u_time;
  vec2 m = u_mouse; m.x*=asp;
  float md = smoothstep(0.5,0.0,length(uv-m));

  float wY = uv.y;
  wY += wave(uv, 8.0, 0.8, 0.03);
  wY += wave(uv, 5.0, -0.5, 0.04);
  wY += wave(uv*1.5, 12.0, 1.2, 0.015);
  wY += md * 0.05;

  float band = smoothstep(0.005,0.0,abs(wY-0.5));
  float band2 = smoothstep(0.08,0.0,abs(wY-0.5))*0.3;

  vec3 dark = vec3(0.03,0.05,0.08);
  vec3 mid  = vec3(0.05,0.25,0.55);
  vec3 bright=vec3(0.4, 0.75,0.95);
  vec3 white =vec3(0.85,0.93,1.0);

  vec3 col = mix(dark, mid, smoothstep(0.8,0.2,wY));
  col = mix(col, bright, band2);
  col = mix(col, white,  band);
  col += bright*md*0.2;

  vec2 vu = v_uv*2.0-1.0;
  col *= 1.0-dot(vu*0.4,vu*0.4);
  gl_FragColor = vec4(col,1.0);
}
`;

// Deep space nebula
const FRAG_NEBULA = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2  u_res;
uniform vec2  u_mouse;

float hash(vec2 p){p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<6;i++){v+=a*noise(p);p*=2.0;a*=0.5;}return v;}

// Star field
float stars(vec2 uv, float density){
  vec2 g = floor(uv*density);
  float h = hash(g);
  float s = step(0.97, h);
  vec2 center = (g + 0.5)/density;
  float r = length(uv - center)*density;
  return s * smoothstep(0.4, 0.0, r) * (0.5+h*0.5);
}

void main(){
  vec2 uv = v_uv;
  float asp = u_res.x/u_res.y;
  uv.x *= asp;
  float t = u_time*0.12;
  vec2 m = u_mouse; m.x*=asp;
  float md = smoothstep(0.7,0.0,length(uv-m));

  vec2 q = vec2(fbm(uv+t), fbm(uv+vec2(1.5)));
  float f = fbm(uv + 2.5*q);
  float f2 = fbm(uv*1.8 - 2.5*q + t*0.5);

  vec3 space = vec3(0.01,0.01,0.03);
  vec3 nebA  = vec3(0.5, 0.1, 0.6);
  vec3 nebB  = vec3(0.1, 0.3, 0.8);
  vec3 gold  = vec3(0.79,0.67,0.43);

  float v1 = clamp(f,0.0,1.0);
  float v2 = clamp(f2,0.0,1.0);

  vec3 col = space;
  col = mix(col, nebA, v1*0.5);
  col = mix(col, nebB, v2*0.35);
  col += gold * pow(f*f2,3.0)*1.5;
  col += gold * md * 0.25;

  // Stars
  float st = stars(v_uv, 60.0) + stars(v_uv*1.5+0.2, 80.0)*0.5;
  col += vec3(0.9,0.92,1.0) * st;

  vec2 vu = v_uv*2.0-1.0;
  col *= 1.0-dot(vu*0.3,vu*0.3);
  gl_FragColor = vec4(col,1.0);
}
`;

// ── CONTACT: Spinning golden rings ───────────────────
const FRAG_CONTACT = `
precision highp float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2  u_res;
uniform vec2  u_mouse;

float ring(vec2 uv, float r, float w){
  return smoothstep(w,0.0,abs(length(uv)-r));
}

void main(){
  vec2 uv = (v_uv*2.0-1.0);
  float asp = u_res.x/u_res.y;
  uv.x *= asp;
  float t = u_time*0.3;
  vec2 m = (u_mouse*2.0-1.0); m.x*=asp;

  // Rotate UV
  float angle = t*0.4 + length(m)*0.3;
  float ca=cos(angle),sa=sin(angle);
  vec2 ruv = vec2(ca*uv.x-sa*uv.y, sa*uv.x+ca*uv.y);

  vec3 col = vec3(0.0);
  vec3 gold = vec3(0.79,0.67,0.43);

  // Concentric rings
  for(int i=1;i<=5;i++){
    float fi = float(i);
    float r = 0.18 * fi;
    float w = 0.002 + 0.001*fi;
    float speed = t * (fi%2==0 ? 1.0 : -1.0) * 0.3;
    vec2 tuv = vec2(cos(speed)*ruv.x-sin(speed)*ruv.y,
                    sin(speed)*ruv.x+cos(speed)*ruv.y);
    float rg = ring(tuv, r, w);
    col += gold * rg * (1.0 - 0.12*fi);
  }

  // Mouse attractor glow
  float md = smoothstep(0.6,0.0,length(uv-m*0.8));
  col += gold * md * 0.3;

  gl_FragColor = vec4(col, length(col)*0.6);
}
`;

// Export all shaders
const Shaders = { VERT, FRAG_HERO, FRAG_BLOB, FRAG_FLUID, FRAG_PLASMA, FRAG_WAVE, FRAG_NEBULA, FRAG_CONTACT };
