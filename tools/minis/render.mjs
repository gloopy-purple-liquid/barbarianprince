// Renders the miniatures to public/minis. They are sculpted as formulas (see the .glsl files), so there is no model file.
// Run: npm run minis            all of them
//      npm run minis -- prince  one, and with a second argument a file to write a large picture to
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const here = new URL('./', import.meta.url), glsl = name => readFileSync(new URL(name + '.glsl', here), 'utf8');
/** The size in pixels, how much of the model's world fits in the height, where to look, and from which side. */
const SHOTS = {
  prince: { model: 'prince', w: 440, h: 480, scale: 2.5, look: [-.02, .98, 0], yaw: -.12, pitch: .46 },
  'caravan-right': { model: 'caravan', w: 640, h: 440, scale: 2.05, look: [.2, .52, 0], yaw: -.3, pitch: .52 },
  'caravan-left': { model: 'caravan', w: 640, h: 440, scale: 2.05, look: [.2, .52, 0], yaw: Math.PI + .3, pitch: .52 },
  // A row for each face, blank first: one whole turn in 16 steps, which begins and ends with that face up.
  dice: { model: 'dice', w: 112, h: 112, scale: 2.05, look: [0, .62, 0], yaw: 0, pitch: 1.02, rows: 7, columns: 16 },
  chest: { model: 'chest', w: 360, h: 320, scale: 1.75, look: [0, .38, 0], yaw: .1, pitch: .6 },
};
const [only, big] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
mkdirSync(new URL('../../public/minis/', here), { recursive: true });
for (const [name, shot] of Object.entries(SHOTS)) {
  if (only && only !== name) continue;
  const started = Date.now(), code = glsl('common') + glsl(shot.model) + glsl('light');
  const url = await page.evaluate(async ({ code, shot, more }) => {
    const over = 3, W = shot.w * more * over, H = shot.h * more * over, tile = 240;
    const c = Object.assign(document.createElement('canvas'), { width: tile, height: tile }), gl = c.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true });
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }'));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, code.replace('uniform vec2 size;', 'uniform vec2 size, corner;').replaceAll('gl_FragCoord.xy', '(gl_FragCoord.xy + corner)')));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.disable(gl.BLEND);
    const at = n => gl.getUniformLocation(p, n), { rows = 1, columns = 1 } = shot;
    gl.uniform2f(at('size'), W, H); gl.uniform1f(at('yaw'), shot.yaw); gl.uniform1f(at('pitch'), shot.pitch); gl.uniform1f(at('scale'), shot.scale); gl.uniform3fv(at('look'), shot.look);
    const out = new OffscreenCanvas(shot.w * more * columns, shot.h * more * rows), o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
    // For dice: 3x3 matrices as lists of columns, the way GLSL wants them.
    const times = (a, b) => [0, 1, 2].flatMap(c => [0, 1, 2].map(r => [0, 1, 2].reduce((n, k) => n + a[k * 3 + r] * b[c * 3 + k], 0)));
    const turn = ([x, y, z], t) => { const c = Math.cos(t), s = Math.sin(t), k = 1 - c; return [c + x * x * k, y * x * k + z * s, z * x * k - y * s, x * y * k - z * s, c + y * y * k, z * y * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k]; };
    const q = Math.PI / 2, UP = [turn([1, 0, 0], 0), turn([1, 0, 0], 0), turn([1, 0, 0], -q), turn([0, 0, 1], q), turn([0, 0, 1], -q), turn([1, 0, 0], q), turn([1, 0, 0], 2 * q)];
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      if (rows > 1) {
        const lean = row * 1.9, axis = [Math.cos(lean) * .8, .6 * (row % 2 ? 1 : -1), Math.sin(lean) * .8];
        gl.uniformMatrix3fv(at('pose'), false, times(turn(axis, column / columns * 2 * Math.PI), times(turn([0, 1, 0], .35 + (row % 3) * .22), UP[row]))); gl.uniform1f(at('blank'), row ? 0 : 1);
      }
      const whole = new OffscreenCanvas(W, H), g = whole.getContext('2d');
      for (let y = 0; y < H; y += tile) for (let x = 0; x < W; x += tile) {
        gl.uniform2f(at('corner'), x, H - y - tile); gl.viewport(0, 0, tile, tile); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
        g.drawImage(c, x, y);
      }
      o.drawImage(whole, column * shot.w * more, row * shot.h * more, shot.w * more, shot.h * more);
    }
    const blob = await out.convertToBlob({ type: 'image/webp', quality: .92 });
    return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
  }, { code, shot, more: big ? 2 : 1 });
  const bytes = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(big ?? new URL(`../../public/minis/${name}.webp`, here), bytes);
  console.log(name, `${Math.round(bytes.length / 1024)} KB`, `${Date.now() - started} ms`);
}
await browser.close();
