// The chest at the Prince's feet on the cover: iron-bound, brim-full, half dug into the ground.
const float EARTH = 1., WOOD = 2., IRON = 3., GOLD = 4., GEM = 5., GREENGEM = 6., STONE = 7.;
float coins(vec3 p, float seed) {
  float d = 1e3;
  for (int i = 0; i < 2; i++) { vec3 q = p + vec3(.037, .0, .041) * float(i); vec2 id = floor(q.xz / .085); vec3 c = vec3((fract(q.xz / .085) - .5) * .085, q.y).xzy; float h = hash(vec3(id, seed + float(i)));
    c.y -= (h - .5) * .05; c.yz *= rot((h - .5) * 1.5); c.xy *= rot((fract(h * 7.) - .5) * 1.3); d = min(d, drum(c, .05, .008, .004)); }
  return d;
}
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0);
  float ground = noise(p * 8.) * .05 + noise(p * 27.) * .016, r = length(p.xz * vec2(.78, 1.));
  PUT(max((length(vec2(max(r - .42, 0.), p.y * 2.4)) - .2) * .42 - ground * .4, -p.y), EARTH)
  PUT(egg(p - vec3(-.64, .1, .2), vec3(.12, .1, .1)) - ground * .3, STONE) PUT(egg(p - vec3(.6, .09, .3), vec3(.1, .08, .11)) - ground * .3, STONE)
  p.y -= .08; p.xz *= rot(.28); p.xy *= rot(-.06);
  vec3 b = p - vec3(0, .22, 0); float plank = .007 * smoothstep(.4, .5, abs(fract(b.y * 9.) - .5));
  float hull = box(b, vec3(.42, .2, .27), .02); PUT(max(hull + plank, -box(b - vec3(0, .08, 0), vec3(.385, .2, .235), .01)), WOOD)
  vec3 e = vec3(abs(b.x), b.y, b.z); PUT(max(abs(box(b, vec3(.425, .205, .275), .02)) - .012, min(abs(e.x - .26) - .03, max(.365 - e.x, .215 - abs(b.z)))), IRON) PUT(max(box(b, vec3(.436, .205, .286), .02), max(.17 - b.y, -box(b, vec3(.385, .4, .235), .01))), IRON)
  for (int i = -1; i < 2; i++) PUT(length(vec3(e.x - .26, b.y + .12 * float(i), b.z - .285)) - .014, GOLD)
  PUT(box(b - vec3(0, .1, .285), vec3(.06, .075, .02), .015), GOLD) PUT(max(length(vec2(length(b.xy - vec2(0, .02)) - .035, b.z - .31)) - .01, b.y - .03), IRON)
  // Lid, thrown open.
  vec3 l = p - vec3(0, .42, -.27); l.yz *= rot(1.85); l.z -= .27; float arch = length(vec2(l.y * 1.25, l.z)) - .27, lid = max(max(arch, -l.y), abs(l.x) - .42); float slat = .007 * smoothstep(.4, .5, abs(fract(atan(l.y, l.z) * 2.6) - .5));
  PUT(max(lid + slat, -max(arch + .035, abs(l.x) - .385)) * .8, WOOD) PUT(max(max(abs(arch) - .014, -l.y), min(abs(abs(l.x) - .26) - .03, abs(abs(l.x) - .405) - .025)) * .8, IRON)
  // What is in it, heaped and spilling over.
  float heap = p.y - (.42 + .13 * exp(-dot(p.xz * vec2(1.8, 2.6), p.xz * vec2(1.8, 2.6))) ); float in_ = box(p - vec3(0, .4, 0), vec3(.38, .3, .23), .02);
  PUT(max(min(heap + .02, coins(vec3(p.x, heap, p.z), 1.)), in_) * .6, GOLD)
  vec3 s = p - vec3(.2, .02, .42); float pile = s.y - .1 * exp(-dot(s.xz, s.xz) * 22.); PUT(max(min(pile + .02, coins(vec3(s.x, pile, s.z), 5.)), max(length(s.xz * vec2(.8, 1.2)) - .22, -.06 - s.y)) * .55, GOLD)
  PUT(egg(p - vec3(-.16, .56, .1), vec3(.055, .045, .055)), GEM) PUT(egg(p - vec3(.22, .5, .13), vec3(.04)), GREENGEM) PUT(egg(p - vec3(.36, .06, .5), vec3(.04)), GEM)
  vec3 g = p - vec3(.02, .57, -.02); g.xy *= rot(.5); float cup = min(max(abs(length(g - vec3(0, .1, 0)) - .085) - .012, g.y - .12), limb(g, vec3(0, -.06, 0), vec3(0, .03, 0), .022, .02)); PUT(min(cup, drum(g + vec3(0, .07, 0), .06, .01, .005)), GOLD)
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  if (m == EARTH) return Paint(mix(vec3(.2, .14, .08), vec3(.34, .24, .14), noise(p * 15.)), 0., .02);
  if (m == STONE) return Paint(mix(vec3(.24, .25, .26), vec3(.4, .4, .37), noise(p * 14.)), 0., .02);
  if (m == WOOD) return Paint(mix(vec3(.22, .09, .04), vec3(.42, .2, .09), noise(p * vec3(6., 50., 50.))), 0., .15);
  if (m == IRON) return Paint(vec3(.34, .35, .4), .9, .5);
  if (m == GOLD) return Paint(vec3(1., .68, .2), .95, .8);
  if (m == GEM) return Paint(vec3(.7, .02, .08), .2, 1.);
  return Paint(vec3(.04, .5, .2), .2, 1.);
}
