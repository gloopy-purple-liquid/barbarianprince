// What the quest was for: the crown of the Northlands, lying on five hundred gold pieces.
const float GOLD = 1., COIN = 2., RUBY = 3., BLUE = 4., DARK = 5.;
const float R = .62, N = 8.;
float coins(vec3 p, float seed) {
  float d = 1e3;
  for (int i = 0; i < 3; i++) { vec3 q = p + vec3(.047, .0, .031) * float(i); vec2 id = floor(q.xz / .13); vec3 c = vec3((fract(q.xz / .13) - .5) * .13, q.y).xzy; float h = hash(vec3(id, seed + float(i)));
    if (length((id + .5) * .13) > .98 + .3 * fract(h * 13.)) { d = min(d, max(max(.06, p.y - .1), length(p.xz) - 1.4)); continue; }
    c.y -= (h - .5) * .07; c.yz *= rot((h - .5) * 1.7); c.xy *= rot((fract(h * 7.) - .5) * 1.5); d = min(d, max(drum(c, .078, .011, .004), -drum(c - vec3(0, .013, 0), .06, .004, .001))); }
  return d;
}
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0);
  float far = length(p.xz), heap = p.y - .36 * exp(-far * far * 1.5) - .03;
  PUT(max(coins(vec3(p.x, heap, p.z), 1.), -p.y) * .55, COIN)
  PUT(max(max(heap + .03, far - .95), -p.y) * .55, COIN)
  vec3 q = p - vec3(0, .34, 0); q.yz *= rot(-.13); q.xy *= rot(.1);
  float lean = q.y * .16, r = length(q.xz) - R - lean, a = atan(q.z, q.x) / 6.2831853 * N, i = floor(a), u = (fract(a) - .5) * 6.2831853 * (R + lean) / N, big = mod(i, 2.);
  // The hammered band, and a point for every eighth of it, tall and short by turns.
  float dent = (noise(q * 13.) - .5) * .012, s = abs(u), top = mix(.44, .62, big), side = s - mix(.215, .012, smoothstep(.2, top, q.y)) * mix(.9, 1., big);
  float leaf = max(max(side * .8, q.y - top), -q.y);
  PUT(smax(leaf, abs(r + dent) - .022, .02) * .6, GOLD)
  PUT(smax(abs(q.y - .13) - .13, abs(r + dent) - .03, .02) * .7, GOLD)
  for (int k = 0; k < 2; k++) { float y = k == 0 ? .0 : .26; vec3 c = vec3(u, q.y - y, r - .02); float twist = .008 * sin(a * 6.2831853 * 5.); PUT((length(c.yz - vec2(twist, 0)) - .034) * .7, GOLD) }
  // A bead on every tip, a stone in every setting.
  vec3 tip = vec3(u, q.y - top - .02, r); PUT((length(tip) - mix(.04, .055, big)) * .8, GOLD)
  vec3 g = vec3(u, q.y - .13, r - .035); float size_ = mix(.05, .075, big);
  PUT(egg(g, vec3(size_, size_ * 1.05, .05)) * .7, mix(BLUE, RUBY, big))
  PUT((length(vec2(length(g.xy) - size_ - .006, g.z)) - .014) * .7, GOLD)
  vec3 h = vec3(u, q.y - .4, r - .02); if (big > .5) { PUT(egg(h, vec3(.032, .045, .03)) * .7, BLUE) PUT((length(vec2(length(h.xy * vec2(1., .75)) - .038, h.z)) - .009) * .6, GOLD) }
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  if (m == GOLD) return Paint(mix(vec3(.95, .58, .16), vec3(1., .72, .27), noise(p * 9.)), .95, .8);
  if (m == COIN) return Paint(mix(vec3(.72, .42, .12), vec3(1., .68, .24), noise(p * 12.)), .9, .6);
  if (m == RUBY) return Paint(vec3(.72, .01, .06), .25, 1.);
  return Paint(vec3(.05, .16, .62), .25, 1.);
}
