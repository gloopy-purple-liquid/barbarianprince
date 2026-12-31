// Draws the wooden table the game lies on, to public/table.webp. Run: node tools/table.mjs
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const code = `#version 300 es
precision highp float; out vec4 c; const vec2 size = vec2(1800., 1200.);
float h(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float f(vec2 p) { return n(p) * .5 + n(p * 2.1 + 7.) * .28 + n(p * 4.3 + 3.) * .22; }
void main() {
  vec2 p = gl_FragCoord.xy; float wide = 200., k = floor(p.y / wide), v = fract(p.y / wide), id = h(vec2(k, 3.));
  vec2 q = vec2(p.x + id * 5000., p.y);
  // Rings cut lengthwise, bent around by slow noise, and the fine pores along them.
  float bend = f(q * vec2(.0011, .009) + id * 40.) * 9. + (v - .5) * 1.6, rings = .5 + .5 * sin(bend * 6.2832 * 1.3), pores = smoothstep(.55, .85, n(q * vec2(.018, .75))), fine = f(q * vec2(.006, .22));
  vec3 wood = mix(vec3(.150, .078, .043), vec3(.270, .150, .083), fine * .65 + rings * .35);
  wood *= .84 + .3 * id; wood *= 1. - .32 * pores;
  float gap = min(v, 1. - v) * wide; wood *= .22 + .78 * smoothstep(.8, 4., gap); wood += vec3(.035, .024, .014) * smoothstep(4., 6., gap) * smoothstep(11., 6., gap);
  wood *= 1.05 - .35 * dot((p / size - .5), (p / size - .5)) * 1.6;
  c = vec4(wood + (h(p) - .5) * .012, 1);
}`;
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), page = await browser.newPage();
const url = await page.evaluate(async code => {
  const c = Object.assign(document.createElement('canvas'), { width: 1800, height: 1200 }), gl = c.getContext('webgl2', { preserveDrawingBuffer: true }), p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }'], [gl.FRAGMENT_SHADER, code]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
  gl.linkProgram(p); gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3);
  return c.toDataURL('image/webp', .78);
}, code);
writeFileSync(new URL('../public/table.webp', import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
