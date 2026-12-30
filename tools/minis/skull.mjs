// Renders the skull for a lost game to public/minis/skull.webp.
// The model is "Skull - Realistic" from Blender Studio's Human Base Meshes, by Dan Ulrich, Paul Kotelevets, Tonatiuh de San Julián and Julien Kaspar,
// dedicated to the public domain (CC0). It is 300 MB, so it is not kept here:
// https://commons.wikimedia.org/wiki/File:Skull_-_Realistic_by_Paul_Kotelevets,_Tonatiuh_de_San_Juli%C3%A1n_(CC0).stl
// Run: node tools/minis/skull.mjs path/to/skull.stl [output.webp]
import { chromium } from '@playwright/test';
import { createReadStream, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const [model, output = new URL('../../public/minis/skull.webp', import.meta.url)] = process.argv.slice(2);
if (!model) throw new Error('Which model? See the top of this file.');
const server = createServer((q, r) => { if (q.url === '/skull.stl') createReadStream(model).pipe(r); else r.setHeader('content-type', 'text/html').end('<body>'); });
await new Promise(go => server.listen(0, '127.0.0.1', go));
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const { url, box } = await page.evaluate(async () => {
  const W = 1000, H = 1240, OVER = 2, w = W * OVER, h = H * OVER, MAP = 4096;
  // The triangles, stood upright, with the face towards +z and two units tall.
  const file = new DataView(await (await fetch('/skull.stl')).arrayBuffer()), n = file.getUint32(80, true), at = new Float32Array(n * 9), low = [1e9, 1e9, 1e9], high = [-1e9, -1e9, -1e9];
  for (let i = 0, k = 0; i < n; i++) for (let v = 0; v < 3; v++) for (let a = 0; a < 3; a++, k++) { const x = at[k] = file.getFloat32(84 + i * 50 + 12 + v * 12 + a * 4, true); if (x < low[a]) low[a] = x; if (x > high[a]) high[a] = x; }
  const mid = low.map((x, a) => (x + high[a]) / 2), size = 2 / (high[2] - low[2]);
  for (let k = 0; k < at.length; k += 3) { const x = (at[k] - mid[0]) * size, y = (at[k + 1] - mid[1]) * size, z = (at[k + 2] - mid[2]) * size; at[k] = x; at[k + 1] = z; at[k + 2] = -y; }
  const c = new OffscreenCanvas(w, h), gl = c.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
  const program = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float; precision highp sampler2D;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
  const texture = (format, a, b, kind, type) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, format, a, b, 0, kind, type, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const target = (colours, a, b, depth) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); colours.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(colours.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  const depthOf = (a, b) => texture(gl.DEPTH_COMPONENT32F, a, b, gl.DEPTH_COMPONENT, gl.FLOAT), float = () => texture(gl.RGBA32F, w, h, gl.RGBA, gl.FLOAT);
  const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  const set = (p, name, ...v) => { const l = gl.getUniformLocation(p, name); if (v.length === 1) gl.uniform1f(l, v[0]); else gl[`uniform${v.length}f`](l, ...v); };
  const bind = (p, name, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(gl.getUniformLocation(p, name), unit); };

  // What the camera sees: a place and a direction for every pixel.
  const place = float(), normal = float(), seen = target([place, normal], w, h, depthOf(w, h));
  const look = program('layout(location=0) in vec3 p; out vec3 q; void main() { q = p; float far = 6.5 - p.z; gl_Position = vec4(p.x * 6.5 / far * SX, p.y * 6.5 / far * SY, (far - 6.5) * .4, 1); }'.replace('SX', (1 / 1.24 * H / W).toFixed(5)).replace('SY', (1 / 1.24).toFixed(5)),
    'in vec3 q; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main() { vec3 n = normalize(cross(dFdx(q), dFdy(q))); a = vec4(q, 1); b = vec4(n, 1); }');
  gl.enable(gl.DEPTH_TEST); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(look); gl.drawArrays(gl.TRIANGLES, 0, n * 3);

  // Light from many sides, each with its own shadows: a torch, a red glow from behind on both sides, and a dim room.
  const lights = [], R = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, disc = (dir, spread, count, colour) => { for (let i = 0; i < count; i++) { const r = spread * Math.sqrt((i + .5) / count), t = i * 2.39996; const [x, y, z] = R(dir), u = R([z, 0, -x]), v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]]; lights.push([R([x, y, z].map((d, k) => d + r * (Math.cos(t) * u[k] + Math.sin(t) * v[k]))), colour.map(q => q / count)]); } };
  disc([-.75, 1.15, .62], .14, 36, [1.16, .97, .72]); disc([1, .15, -.75], .3, 20, [.5, .055, .025]); disc([-1, -.15, -.8], .3, 14, [.3, .025, .012]);
  for (let i = 0; i < 90; i++) { const y = 1 - 2 * (i + .5) / 90, r = Math.sqrt(1 - y * y), t = i * 2.39996; lights.push([[r * Math.cos(t), y, r * Math.sin(t)], [.14, .11, .11].map(q => q * (.75 + .5 * y) * 2 / 90)]); }
  const map = depthOf(MAP, MAP), none = target([], MAP, MAP, map), sum = float(), open = float(), gather = target([sum, open], w, h, null);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const cast = program('layout(location=0) in vec3 p; uniform vec3 u, v, l; void main() { gl_Position = vec4(dot(p, u) / 1.6, dot(p, v) / 1.6, -dot(p, l) / 1.6, 1); }', 'void main() {}');
  const FULL = 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }';
  const add = program(FULL, `uniform sampler2D place, normal, map; uniform vec3 u, v, l, colour; layout(location=0) out vec4 a; layout(location=1) out vec4 b; void main() {
    ivec2 i = ivec2(gl_FragCoord.xy); vec4 p = texelFetch(place, i, 0); if (p.w < .5) discard; vec3 n = normalize(texelFetch(normal, i, 0).xyz); float d = dot(n, l); vec3 q = p.xyz + n * .005;
    float z = -dot(q, l) / 1.6 * .5 + .5, s = texture(map, vec2(dot(q, u), dot(q, v)) / 1.6 * .5 + .5).r, lit = step(z - .0012, s) * max(d, 0.); vec3 e = normalize(vec3(0, 0, 6.5) - p.xyz + 0.); float g = pow(max(dot(n, normalize(l + e)), 0.), 34.) * step(z - .0012, s) * step(0., d);
    a = vec4(colour * (lit + g * .22), 0); b = vec4(lit, 0, 0, 0); }`);
  for (const [l, colour] of lights) {
    const u = R(Math.abs(l[1]) > .95 ? [1, 0, 0].map((x, k) => x - l[0] * l[k]) : [l[2], 0, -l[0]]), v = [l[1] * u[2] - l[2] * u[1], l[2] * u[0] - l[0] * u[2], l[0] * u[1] - l[1] * u[0]];
    gl.bindFramebuffer(gl.FRAMEBUFFER, none); gl.viewport(0, 0, MAP, MAP); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(cast); set(cast, 'u', ...u); set(cast, 'v', ...v); set(cast, 'l', ...l); gl.drawArrays(gl.TRIANGLES, 0, n * 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gather); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(add); set(add, 'u', ...u); set(add, 'v', ...v); set(add, 'l', ...l); set(add, 'colour', ...colour); bind(add, 'place', 0, place); bind(add, 'normal', 1, normal); bind(add, 'map', 2, map); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
  }
  // Old bone.
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT);
  const paint = program(FULL, `uniform sampler2D place, sum, open; uniform float count; out vec4 o;
    float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); vec2 e = vec2(0, 1); return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y), mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + 1.), f.x), f.y), f.z); }
    float layers(vec3 p) { return .5 * noise(p) + .25 * noise(p * 2.1 + 3.) + .15 * noise(p * 4.3 + 7.) + .1 * noise(p * 9. + 1.); }
    void main() { ivec2 i = ivec2(gl_FragCoord.xy); vec4 p = texelFetch(place, i, 0); if (p.w < .5) { o = vec4(0); return; } vec3 q = p.xyz; float air = clamp(texelFetch(open, i, 0).r / count * 4., 0., 1.);
      float a = layers(q * 4.), b = layers(q * 17. + 5.); vec3 c = mix(vec3(.4, .29, .16), vec3(.72, .63, .46), smoothstep(.22, .72, a * .5 + b * .5)); c = mix(c, vec3(.2, .11, .05), smoothstep(.5, .72, layers(q * 2.6 + 11.)) * .55); c *= mix(vec3(.34, .22, .15), vec3(1), smoothstep(.12, .62, air)) * (.88 + .24 * noise(q * 70.));
      vec3 l = c * texelFetch(sum, i, 0).rgb * 1.05; l = l * (2.51 * l + .03) / (l * (2.43 * l + .59) + .14); o = vec4(pow(clamp(l, 0., 1.), vec3(1. / 2.2)), 1); }`);
  gl.useProgram(paint); bind(paint, 'place', 0, place); bind(paint, 'sum', 1, sum); bind(paint, 'open', 2, open); set(paint, 'count', lights.length); gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (gl.getError()) throw new Error('WebGL gave up');
  const out = new OffscreenCanvas(W, H), o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, W, H);
  const blob = await out.convertToBlob({ type: 'image/webp', quality: .9 });
  return { box: { n, low, high }, url: await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); }) };
});
const bytes = Buffer.from(url.split(',')[1], 'base64');
writeFileSync(output, bytes);
console.log(`skull ${Math.round(bytes.length / 1024)} KB`, JSON.stringify(box));
await browser.close();
server.close();
