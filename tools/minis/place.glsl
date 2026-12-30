// What you find on your way, or leave behind: it stands on the map as a small model.
// 1 elven town  2 elven castle  3 halfling town  4 hidden temple  5 wizard's tower  6 goblin keep  7 arch of travel  8 gateway to darkness  9 eagle lair  10 mines  11 treasure to look for  12 no way back  13 raft  14 ruins  15 town
#define IS(a) (KIND == a)
const float STONE = 50., ROOF = 51., LEAF = 52., GLOW = 53., VOID = 54., TURF = 55., STRAW = 56., DOOR = 57., MARBLE = 58., EGG = 59.;
float cone(vec3 p, float h, float r) { float s = length(vec2(h, r)); return max(dot(vec2(length(p.xz), p.y), vec2(h, r) / s) - r * h / s, -p.y); }
/** An elven roof: a cone whose sides curve in, with a flared brim. */
float spire(vec3 p, float h, float r) { float k = clamp(p.y / h, 0., 1.), R = r * (pow(1. - k, 1.7) * .92 + .08 * (1. - k)); return max(length(p.xz) - R, max(-p.y, p.y - h)) * .6; }
float gable(vec3 p, float w, float h, float d) { float s = length(vec2(h, w)); return max(max(dot(vec2(abs(p.x), p.y), vec2(h, w) / s) - w * h / s, abs(p.z) - d), -p.y); }
/** Courses of stone, a little uneven. */
float courses(vec3 p, float n) { float y = p.y * n, row = floor(y), a = atan(p.x, p.z) * 5. + .5 * mod(row, 2.); return .008 * (1. - smoothstep(.0, .12, min(abs(fract(y) - .5) * -1. + .5, abs(fract(a) - .5) * -1. + .5))); }
float tower(vec3 p, float h, float r) { return max(length(p.xz) - r * mix(1.08, .94, clamp(p.y / h, 0., 1.)), max(-p.y, p.y - h)) + courses(p, 16.); }
/** Battlements in a ring. */
float teeth(vec3 p, float r, float n) { float a = atan(p.x, p.z) / 6.2832 * n; float cut = (abs(fract(a) - .5) - .27) * 6.2832 * r / n; return max(max(abs(length(p.xz) - r) - .02, abs(p.y) - .04), cut); }
float slit(vec3 p, float w, float h) { return max(length(vec2(p.x, max(p.y - h, 0.))) - w, -p.y); }
void tree(vec3 p, float s, inout vec2 o) { p /= s; vec2 k = vec2(1e3, 0); { vec2 o = k; PUT(limb(p, vec3(0), vec3(.03, .5, 0), .05, .025), WOOD) PUT(limb(p, vec3(.02, .32, 0), vec3(.16, .52, .04), .02, .012), WOOD) float leaf = min(min(ball(p, vec3(.02, .66, 0), .2), ball(p, vec3(.17, .56, .05), .14)), min(ball(p, vec3(-.13, .54, .06), .15), ball(p, vec3(.02, .55, -.14), .14))); PUT((leaf + .11 * (noise(p * 21.) - .5) + .05 * (noise(p * 47.) - .5)) * .55, LEAF) k = o; } k.x *= s; if (k.x < o.x) o = k; }
void elfHouse(vec3 p, float h, float r, inout vec2 o) {
  PUT(max(length(p.xz) - r * (1. - .25 * smoothstep(0., h, p.y)), max(-p.y, p.y - h)) * .9, MARBLE) PUT(spire(p - vec3(0, h - .02, 0), h * 1.5 + .12, r * 1.5), ROOF) PUT(limb(p, vec3(0, h * 2.5 + .06, 0), vec3(0, h * 2.5 + .16, 0), .009, .002), GOLD) PUT(ball(p, vec3(0, h * 2.5 + .1, 0), .017), GOLD)
  PUT(length(vec2(length(p.xz) - r * .8, p.y - h + .03)) - .014, GOLD) for (int i = 0; i < 3; i++) { vec3 q = p; q.xz *= rot(float(i) * 2.1 - .5); PUT(max(slit(q - vec3(0, i == 0 ? .0 : h * .45, 0), .034, i == 0 ? .12 : .07), max(q.y - 1., abs(length(p.xz) - r * (1. - .25 * smoothstep(0., h, p.y))) - .008) + step(q.z, 0.)), i == 0 ? DOOR : GLOW) }
}
void burrow(vec3 p, float r, inout vec2 o) {
  float hill = egg(p, vec3(r, r * .82, r * .9)); PUT((max(hill, -(length((p - vec3(0, r * .3, r * .95)).xy) - r * .42 + step(p.z, r * .5))) - .018 * noise(p * 40.) - .02 * noise(p * 14.)) * .75, TURF)
  vec3 d = p - vec3(0, r * .33, r * .76); PUT(length(vec3(d.xy, 0)) > 9. ? 1. : max(length(d.xy) - r * .34, abs(d.z) - .02), DOOR) PUT(length(vec2(length(d.xy) - r * .36, d.z - .015)) - .022, WOOD) PUT(ball(d, vec3(r * .12, 0, .03), .014), GOLD)
  for (float s = -1.; s < 2.; s += 2.) { vec3 w = p - vec3(s * r * .56, r * .36, r * .62); w.xz *= rot(s * .62); PUT(max(length(w.xy) - r * .13, abs(w.z) - .03), GLOW) PUT(length(vec2(length(w.xy) - r * .14, w.z - .03)) - .012, WOOD) }
  PUT(box(p - vec3(r * .32, r * .85, -r * .15), vec3(.035, .13, .035), .01), STONE)
}
void crag(vec3 p, vec3 c, vec3 b, inout vec2 o) { vec3 q = p - c; q.y += .0; float n = abs(noise(p * 5. + 3.) - .5) * .2 + abs(noise(p * 12.) - .5) * .09 + abs(noise(p * 30.) - .5) * .03; PUT((egg(q, b) + n - .06) * .55, ROCK) }
void banner(vec3 p, float h, inout vec2 o) { PUT(limb(p, vec3(0), vec3(0, h, 0), .012, .01), WOOD) vec3 f = p - vec3(.1, h - .07, 0); f.z += .02 * sin(f.x * 30.); PUT(max(max(abs(f.x) - .095, abs(f.z) - .006), abs(f.y) - .065 * (1. - .55 * smoothstep(-.1, .1, f.x))) * .7, RED) }
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0); float far = length(p - vec3(0, .75, 0)) - 1.3; if (far > .3) return vec2(far, 0);
  if (IS(13)) { // logs, roped, with a steering oar
    p.y -= .07; for (int i = -3; i < 4; i++) { float f = float(i), l = .5 + .05 * sin(f * 5.); vec3 q = p - vec3(0, .012 * sin(f * 3.), f * .115); PUT(max(length(q.yz) - .06 + .008 * noise(q * vec3(6., 40., 40.)), abs(q.x - .03 * sin(f * 7.)) - l) * .9, WOOD) }
    for (float s = -1.; s < 2.; s += 2.) { vec3 q = p - vec3(s * .32, .062, 0); PUT(box(q, vec3(.03, .02, .42), .015), WOOD) PUT(max(length(vec2(abs(q.x) - .035, q.y)) - .02, abs(p.z) - .42), STRAW) }
    PUT(limb(p, vec3(-.62, .02, .2), vec3(.1, .42, -.02), .017, .015), WOOD) PUT(egg((p - vec3(-.68, .0, .22)), vec3(.13, .04, .05)), WOOD) PUT(limb(p, vec3(-.18, .0, .02), vec3(-.18, .3, .0), .02, .018), WOOD)
    PUT(box(p - vec3(.2, .13, .08), vec3(.1, .07, .08), .02), DOOR) PUT(egg(p - vec3(.18, .11, -.16), vec3(.11, .08, .09)) + .012 * noise(p * 20.), STRAW) return o;
  }
  { vec2 k = vec2(1e3, 0); ground(p * vec3(1), k); if (k.y != ROCK || IS(6) || IS(12)) o = k; else { o = vec2(k.x + .03, ROCK); } }
  vec2 base = o; o = vec2(1e3, 0); p.y -= .08; float soil = .02 * noise(p * 9.);
  if (IS(1)) { elfHouse(p - vec3(-.05, 0, .1), .36, .15, o); elfHouse(p - vec3(-.38, 0, .12), .22, .105, o); elfHouse(p - vec3(.3, 0, .24), .24, .11, o); elfHouse(p - vec3(.02, 0, -.3), .5, .115, o); tree(p - vec3(.36, 0, -.18), 1.25, o); tree(p - vec3(-.32, 0, -.26), .95, o); }
  if (IS(2)) {
    vec3 q = vec3(abs(p.x), p.y, p.z); elfHouse(p - vec3(0, 0, -.16), .62, .16, o); elfHouse(q - vec3(.38, 0, .2), .34, .1, o); elfHouse(q - vec3(.32, 0, -.32), .42, .095, o);
    vec3 w = p - vec3(0, .11, .22); float gate = max(slit(w + vec3(0, .11, 0), .075, .13), abs(w.z) - .2); PUT(max(box(w, vec3(.34, .12, .035), .008) + .4 * courses(p, 14.), -gate), MARBLE) PUT(max(gate, abs(w.z) - .012), DOOR) PUT(length(vec2(abs(slit(w + vec3(0, .11, 0), .085, .13)), w.z - .035)) - .011, GOLD) PUT(max(box(w - vec3(0, .14, 0), vec3(.34, .035, .035), .004), (abs(fract(p.x * 11.) - .5) - .28) * .09), MARBLE)
    vec3 s = q - vec3(.36, .11, -.05); PUT(box(s, vec3(.03, .12, .25), .008), MARBLE) tree(p - vec3(-.02, 0, .47), .42, o);
  }
  if (IS(3)) { burrow(p - vec3(-.18, 0, -.06), .34, o); vec3 a = p - vec3(.3, 0, .12); a.xz *= rot(-.25); burrow(a, .25, o); vec3 b = p - vec3(.14, 0, -.4); burrow(b, .23, o); tree(p - vec3(-.5, 0, -.2), .7, o); for (int i = 0; i < 6; i++) { float f = float(i); PUT(box(p - vec3(-.42 + .1 * f, .06, .46 - .01 * f * f * .8), vec3(.012, .07, .01), .004), WOOD) } PUT(box(p - vec3(-.17, .08, .435), vec3(.27, .01, .008), .003), WOOD) }
  if (IS(4)) {
    vec3 b = p - vec3(0, 0, -.04); for (int i = 0; i < 3; i++) { float f = float(i); PUT(box(b - vec3(0, .025 + .045 * f, 0), vec3(.46 - .05 * f, .025, .42 - .05 * f), .006), STONE) }
    vec3 c = vec3(abs(b.x) - .27, b.y - .13, b.z); for (int i = 0; i < 3; i++) { vec3 k = c - vec3(0, 0, .26 - .24 * float(i)); PUT(max(length(k.xz) - .045 + .006 * abs(sin(atan(k.x, k.z) * 6.)), max(-k.y, k.y - .4)), STONE) PUT(box(k - vec3(0, .41, 0), vec3(.062, .02, .062), .006), STONE) }
    vec3 k = vec3(abs(b.x) - .095, b.y - .13, b.z - .26); PUT(max(length(k.xz) - .045 + .006 * abs(sin(atan(k.x, k.z) * 6.)), max(-k.y, k.y - .4)), STONE) PUT(box(b - vec3(0, .33, -.1), vec3(.2, .22, .2), .01), DOOR)
    PUT(box(b - vec3(0, .58, 0), vec3(.35, .03, .34), .008), STONE) PUT(gable(b - vec3(0, .61, 0), .37, .2, .35), STONE) PUT(egg(b - vec3(0, .68, .35), vec3(.055, .05, .02)), RED) PUT(length(vec2(length(b.xy - vec2(0, .68)) - .06, b.z - .35)) - .012, GOLD)
    for (float s = -1.; s < 2.; s += 2.) { vec3 f = p - vec3(s * .36, .0, .42); PUT(limb(f, vec3(0), vec3(0, .17, 0), .02, .016), STEEL) PUT(max(egg(f - vec3(0, .2, 0), vec3(.06, .045, .06)), f.y - .2), GOLD) PUT((egg(f - vec3(0, .25, 0), vec3(.036, .075, .036)) + .03 * (noise(f * 30.) - .5)) * .7, GLOW) }
  }
  if (IS(5)) {
    vec3 t = p - vec3(-.02, 0, -.04); t.xz -= .035 * sin(t.y * 4.2) * vec2(1, .4); PUT(tower(t, .92, .17) * .8, STONE) PUT(max(length(t.xz) - mix(.16, .235, smoothstep(.78, .95, t.y)), max(.78 - t.y, t.y - .98)) * .8 + courses(t, 16.), STONE) PUT(teeth(t - vec3(0, 1.0, 0), .215, 9.), STONE) PUT(spire(t - vec3(0, .96, 0), .52, .19), ROOF) PUT(ball(t, vec3(0, 1.5, 0), .035), GLOW)
    vec3 u = t - vec3(.21, .52, .05); PUT(max(length(u.xz) - .085, max(-u.y, u.y - .2)) + .5 * courses(u, 16.), STONE) PUT(cone(vec3(u.x, -u.y, u.z), .16, .085), STONE) PUT(spire(u - vec3(0, .19, 0), .27, .125), ROOF)
    for (int i = 0; i < 3; i++) { vec3 q = t - vec3(0, i == 0 ? 0. : .32 + .27 * float(i - 1), 0); q.xz *= rot(i == 0 ? -.1 : float(i) * .5 - .5); PUT(max(slit(q, i == 0 ? .055 : .03, i == 0 ? .13 : .07), abs(q.z - .17) - .03), i == 0 ? DOOR : GLOW) } vec3 q = u - vec3(0, .06, 0); q.xz *= rot(-.7); PUT(max(slit(q, .02, .05), abs(q.z - .08) - .02), GLOW)
    crag(p, vec3(-.02, .0, -.05), vec3(.36, .14, .33), o); tree(p - vec3(.42, 0, .18), .5, o);
  }
  if (IS(6)) {
    vec3 t = p - vec3(0, 0, -.06); t.x += .05 * t.y; float body = box(t - vec3(0, .4, 0), vec3(.25 - .05 * t.y, .42, .24 - .05 * t.y), .02) + .5 * courses(t, 11.) + .02 * (noise(p * 8.) - .5); vec3 d = t - vec3(0, 0, .24); float gate = max(slit(d, .085, .17), abs(d.z) - .08); PUT(max(body, -gate) * .85, STONE) PUT(max(gate, d.z + .02), VOID) for (int i = -1; i < 2; i++) PUT(max(limb(d, vec3(.045 * float(i), 0, .0), vec3(.045 * float(i), .25, .0), .008, .008), slit(d, .085, .17)), STEEL)
    PUT(box(t - vec3(0, .82, 0), vec3(.265, .05, .255), .01) + .02 * (noise(p * 9.) - .5), STONE) vec3 q = vec3(abs(t.x), t.y, abs(t.z)); for (int i = 0; i < 2; i++) { float f = float(i); PUT(box(q - vec3(.24, .91, .23 - .2 * f), vec3(.03, .055, .04), .008), STONE) PUT(box(q - vec3(.22 - .2 * f, .91, .235), vec3(.04, .055, .03), .008), STONE) }
    vec3 s = t - vec3(.3, .28, -.02); PUT(max(length(s.xz) - .13, max(-s.y - .3, s.y - .28)) + courses(s, 12.), STONE) PUT(cone(s - vec3(0, .27, 0), .3, .17), WOOD) PUT(max(slit(t - vec3(-.11, .48, .22), .025, .06), abs(t.z - .22) - .03), GLOW) PUT(max(slit(t - vec3(.09, .55, .22), .025, .06), abs(t.z - .22) - .03), GLOW)
    banner(t - vec3(-.05, .86, 0), .42, o); for (int i = 0; i < 9; i++) { float a = -1.5 + .37 * float(i); if (i == 4) continue; vec3 b = vec3(sin(a) * .53, 0, cos(a) * .5); PUT(limb(p, b, b * 1.06 + vec3(.015 * sin(a * 9.), .23 + .03 * sin(a * 17.), 0), .027, .003), WOOD) }
    vec3 h = p - vec3(.13, 0, .5); PUT(limb(h, vec3(0), vec3(0, .27, 0), .012, .01), WOOD) PUT(egg(h - vec3(0, .3, 0), vec3(.042, .05, .046)), BONE) PUT(min(ball(h, vec3(-.017, .3, .042), .012), ball(h, vec3(.017, .3, .042), .012)), VOID)
  }
  if (IS(7) || IS(8)) {
    vec3 q = p - vec3(0, 0, -.03); float a = length(vec2(q.x, max(q.y - .52, 0.))) - .3, wall = max(abs(a) - .085, max(abs(q.z) - .1, -q.y));
    float an = q.y > .52 ? atan(q.x, q.y - .52) * .3 : (q.x > 0. ? 1. : -1.) * (.471 + .52 - q.y), cell = abs(fract(an / .157) - .5) * .157; wall += .01 * (1. - smoothstep(.0, .012, .0785 - cell));
    for (int i = 0; i < 3; i++) PUT(box(q - vec3(0, .02 + .035 * float(i) - .03, 0), vec3(.52 - .05 * float(i), .02, .26 - .045 * float(i)), .006) + soil * .4, STONE)
    if (IS(7)) { PUT(wall, STONE) PUT(max(max(abs(a) - .097, abs(q.z) - .112), max(abs(fract(an / .314 + .5) - .5) * .314 - .02, -q.y)), GOLD) PUT(max(max(abs(a) - .012 - .022 * step(.4, noise(vec3(an * 50., 1., 2.))), abs(q.z) - .104), cell - .022), GLOW) PUT(max(max(a, abs(q.z) - .004), -q.y) + .006, EGG) }
    else { wall += .03 * abs(noise(p * 9.) - .5); PUT(wall * .8, VOID) PUT(max(max(a + .03, abs(q.z + .02) - .02), -q.y), DOOR) for (int i = 0; i < 9; i++) { float t = -2. + .5 * float(i); vec2 d = vec2(sin(t), cos(t)); vec3 b = vec3(d * .37 + vec2(0, .52), 0); if (abs(t) > 1.6) b = vec3(sign(t) * .37, .52 - (abs(t) - 1.57) * .75, 0); vec3 e = b + vec3(abs(t) > 1.6 ? vec2(sign(t), .5) : d, 0) * (i == 4 ? .24 : .14); PUT(limb(q, b, e, .04, .003), VOID) } PUT(egg(q - vec3(0, .83, .1), vec3(.055, .066, .05)), BONE) PUT(min(ball(q, vec3(-.021, .835, .147), .016), ball(q, vec3(.021, .835, .147), .016)), VOID) }
  }
  if (IS(9)) {
    crag(p, vec3(.0, .2, -.05), vec3(.42, .42, .36), o); crag(p, vec3(-.12, .55, -.1), vec3(.27, .4, .24), o); crag(p, vec3(.3, .2, .16), vec3(.2, .24, .18), o);
    vec3 q = p - vec3(-.08, .93, -.04); float a = atan(q.x, q.z), twig = .02 * sin(a * 23. + q.y * 90.) + .015 * sin(a * 37. - q.y * 130.); PUT((length(vec2(length(q.xz) - .2, q.y * 1.1)) - .07 + twig) * .5, WOOD) PUT((egg(q + vec3(0, .06, 0), vec3(.21, .05, .21)) + twig * .5) * .6, WOOD) for (int i = 0; i < 3; i++) { float t = float(i) * 2.1 + .4; PUT(egg(q - vec3(sin(t) * .07, .04, cos(t) * .07), vec3(.052, .07, .052)), EGG) }
    for (int i = 0; i < 9; i++) { float t = float(i) * .7; vec3 d = vec3(sin(t), 0, cos(t)); PUT(limb(q, d * .16 + vec3(0, .0, 0), d.zyx * vec3(.1, 0, -.1) + d * .29 + vec3(0, .07 * sin(t * 5.), 0), .012, .004), WOOD) }
  }
  if (IS(10)) {
    vec3 q = p - vec3(0, 0, .2); float hole = max(max(abs(q.x) - .15, q.y - .32), -.45 - q.z); vec2 k = o; { vec2 o = vec2(1e3, 0); crag(p, vec3(-.03, .1, -.2), vec3(.5, .62, .36), o); crag(p, vec3(.3, .1, -.12), vec3(.27, .34, .3), o); crag(p, vec3(-.36, .05, -.05), vec3(.22, .28, .26), o); o.x = max(o.x, -hole); PUT(max(hole - .02, q.z + .28), VOID) if (o.x < k.x) k = o; } o = k;
    for (int i = 0; i < 2; i++) { vec3 f = q - vec3(0, 0, -.02 - .2 * float(i)); PUT(limb(vec3(abs(f.x), f.yz), vec3(.17, 0, 0), vec3(.145, .34, 0), .032, .028), WOOD) PUT(box(f - vec3(0, .355, 0), vec3(.225, .032, .036), .012), WOOD) }
    vec3 r = vec3(abs(p.x) - .062, p.y - .022, p.z - .3); PUT(max(length(r.xy) - .011, abs(r.z) - .26), STEEL) PUT(max(max(abs(p.y - .008) - .012, abs(p.x) - .11), max(abs(fract(p.z * 9.) - .5) / 9. - .018, abs(p.z - .3) - .26)), WOOD)
    vec3 c = p - vec3(0, .12, .4); float cart = box(c, vec3(.095 + .25 * c.y, .06, .11 + .25 * c.y), .01); PUT(max(cart, -box(c - vec3(0, .03, 0), vec3(.08, .06, .095), .005)) * .85, WOOD) PUT((egg(c - vec3(0, .03, 0), vec3(.085, .06, .1)) + .05 * (noise(c * 24.) - .5)) * .6, GOLD) for (float s = -1.; s < 2.; s += 2.) { vec3 w = c - vec3(0, -.075, s * .06); PUT(max(length(w.yz) - .034, abs(abs(w.x) - .075) - .012), STEEL) }
  }
  if (IS(11)) { // someone has started to dig
    PUT((max(egg(p - vec3(-.05, 0, .02), vec3(.42, .15, .34)), -egg(p - vec3(.02, .13, .1), vec3(.2, .16, .16))) + .05 * (noise(p * 15.) - .5)) * .7, EARTH) vec3 c = p - vec3(.02, .08, .12); PUT(box(c, vec3(.13, .07, .08), .02), WOOD) PUT(max(box(c, vec3(.135, .075, .085), .02), abs(abs(c.x) - .07) - .013), GOLD) PUT(box(c - vec3(0, .02, .085), vec3(.022, .026, .01), .005), GOLD)
    vec3 a = vec3(-.28, .1, -.08), b = vec3(-.2, .92, -.2), w = along(p, a, b); PUT(limb(w, vec3(0, .1, 0), vec3(0, .8, 0), .02, .018), WOOD) PUT(box(w - vec3(0, .82, 0), vec3(.075, .018, .018), .012), WOOD) PUT((max(box(w - vec3(0, .06, 0), vec3(.085, .12, .012), .01), length(w.xy - vec2(0, .12)) - .19) + .0) * .8, STEEL)
    vec3 s = p - vec3(.3, 0, -.24); s.xy *= rot(-.06); PUT(limb(s, vec3(0), vec3(0, .74, 0), .026, .022), WOOD) vec3 x = s - vec3(0, .58, .03); PUT(box(x, vec3(.2, .15, .012), .012) + .006 * noise(x * vec3(8., 50., 8.)), STRAW) vec3 y = vec3(abs(x.x) - abs(x.y) * 1., x.y, x.z - .014); PUT(max(max(abs(y.x) * .7 - .022, abs(x.y) - .1), abs(y.z) - .006), RED)
  }
  if (IS(12)) { // a barricade: go no further
    for (int i = 0; i < 4; i++) { float x = -.42 + .28 * float(i); vec3 q = p - vec3(x, 0, .05 + .02 * sin(x * 9.)); PUT(limb(q, vec3(-.13, 0, .17), vec3(.12, .62, -.14), .035, .004), WOOD) PUT(limb(q, vec3(.14, 0, .15), vec3(-.12, .6, -.12), .035, .004), WOOD) PUT(ring(q.xzy - vec3(0, .01, .31), .045, .018), STRAW) }
    PUT(limb(p, vec3(-.57, .3, .02), vec3(.57, .32, .06), .034, .03) + .006 * noise(p * vec3(6., 40., 40.)), WOOD) banner(p - vec3(-.34, 0, -.26), .98, o); vec3 h = p - vec3(.33, 0, -.18); PUT(limb(h, vec3(0), vec3(0, .72, 0), .018, .012), WOOD) h.y -= .77; PUT(egg(h, vec3(.07, .08, .078)), BONE) PUT(box(h - vec3(0, -.07, .035), vec3(.036, .03, .03), .015), BONE) PUT(min(ball(h, vec3(-.028, 0, .07), .021), ball(h, vec3(.028, 0, .07), .021)), VOID)
  }
  if (IS(14)) {
    vec3 b = p - vec3(0, .02, -.03); PUT(box(b, vec3(.44, .03, .36), .01) + .03 * (noise(p * 11.) - .5) + .012 * smoothstep(.44, .5, max(abs(fract(p.x * 6.) - .5), abs(fract(p.z * 6.) - .5))), STONE)
    for (int i = 0; i < 6; i++) { float f = float(i), h = i == 0 ? .62 : i == 1 ? .3 : i == 2 ? .66 : i == 3 ? .16 : i == 4 ? .48 : .1; vec3 k = b - vec3(i < 3 ? -.32 + .32 * f : -.32 + .32 * (f - 3.), .02, i < 3 ? -.24 : .24); PUT((max(length(k.xz) - .058 + .007 * abs(sin(atan(k.x, k.z) * 6.)), max(-k.y, k.y - h + .14 * (noise(p * 13. + f) - .3))) + .01 * noise(p * 26.)) * .8, STONE) PUT(box(k - vec3(0, .02, 0), vec3(.08, .025, .08), .01), STONE) if (i == 0 || i == 2) PUT(box(k - vec3(0, h, 0), vec3(.08, .025, .08), .01), STONE) }
    PUT(max(box(b - vec3(-.16, .67, -.24), vec3(.25, .035, .06), .008), b.x + b.y * .5 - .25 + .1 * noise(p * 12.)) + .01 * noise(p * 26.), STONE) vec3 f = p - vec3(.1, .08, .36); f.xz *= rot(.4); PUT((max(length(f.yz) - .058, abs(f.x) - .2) + .012 * noise(p * 26.)) * .8, STONE)
    vec3 w = p - vec3(.36, 0, -.02); PUT(max(box(w - vec3(0, .15, 0), vec3(.045, .2, .22), .01), w.y - .2 - .5 * w.z + .16 * (noise(p * 9.) - .5)) * .8 + courses(p, 13.), STONE) PUT((egg(p - vec3(-.12, .03, .12), vec3(.13, .07, .1)) + .05 * (noise(p * 17.) - .5)) * .6, STONE) tree(p - vec3(-.5, 0, -.14), .62, o);
  }
  if (IS(15)) {
    for (int i = 0; i < 6; i++) { float f = float(i); vec3 q = p - (i == 0 ? vec3(-.32, 0, .2) : i == 1 ? vec3(.0, 0, .3) : i == 2 ? vec3(.34, 0, .16) : i == 3 ? vec3(-.33, 0, -.2) : i == 4 ? vec3(.28, 0, -.26) : vec3(-.04, 0, -.1)); q.xz *= rot(.5 - .37 * f); float h = i == 5 ? .5 : .15 + .03 * mod(f, 3.), w = i == 5 ? .085 : .115, d = i == 5 ? .085 : .135;
      PUT(box(q - vec3(0, h * .5, 0), vec3(w, h * .5, d), .004), i == 5 ? STONE : STRAW) vec3 a = abs(vec3(q.x, 0, q.z)); if (i < 5) { PUT(max(box(q - vec3(0, h * .5, 0), vec3(w + .006, h * .5, d + .006), .002), min(min(max(w - .014 - a.x, d - .014 - a.z), abs(q.y - h * .55) - .01), abs(a.x - .04 - .0 * q.y) - .008)), WOOD) PUT(gable(q - vec3(0, h, 0), w + .035, .15, d + .03), ROOF) PUT(box(q - vec3(.06, h + .12, -.05), vec3(.022, .07, .022), .004), STONE) }
      else { PUT(cone(q - vec3(0, h, 0), .34, .125), ROOF) PUT(min(limb(q, vec3(0, h + .33, 0), vec3(0, h + .45, 0), .008, .006), limb(q, vec3(-.03, h + .41, 0), vec3(.03, h + .41, 0), .007, .007)), GOLD) }
      PUT(max(slit(q - vec3(0, 0, d), .028, .06), abs(q.z - d) - .012), DOOR) PUT(box(vec3(abs(q.x) - .065, q.y - h * .72, q.z - d), vec3(.018, .024, .01), .002), i == 5 ? VOID : GLOW) }
    tree(p - vec3(.5, 0, -.04), .42, o);
  }
  o.x = max(o.x, -p.y); if (base.x < o.x) o = base;
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  float grain = noise(p * 40.), soft = noise(p * 9.), moss = smoothstep(.55, .75, noise(p * 6. + 4.));
  if (!IS(13) && (m == RIM || m == EARTH || m == ROCK)) return groundPaint(m, p, n);
  if (m == STONE) { vec3 a = IS(6) ? vec3(.1, .085, .07) : IS(5) ? vec3(.17, .16, .2) : IS(4) ? vec3(.3, .25, .17) : vec3(.2, .2, .19), b = IS(6) ? vec3(.25, .21, .16) : IS(5) ? vec3(.38, .37, .42) : IS(4) ? vec3(.58, .5, .36) : vec3(.44, .43, .4); return Paint(mix(mix(a, b, soft * .6 + .4 * grain), vec3(.13, .19, .06), moss * (IS(5) ? .25 : .5)), 0., .05); }
  if (m == MARBLE) return Paint(mix(vec3(.6, .6, .54), vec3(.82, .81, .74), soft), 0., .25);
  if (m == ROOF) { float t = abs(fract(p.y * 24.) - .5); return Paint((IS(15) ? mix(vec3(.2, .05, .025), vec3(.46, .16, .08), grain) : IS(5) ? mix(vec3(.04, .05, .2), vec3(.1, .14, .42), grain) : mix(vec3(.03, .17, .13), vec3(.09, .36, .26), grain)) * (.7 + .8 * t), 0., .3); }
  if (m == LEAF) return Paint(mix(vec3(.05, .13, .025), vec3(.24, .38, .08), grain * .7 + .4 * clamp(n.y, 0., 1.)), 0., .05);
  if (m == TURF) return Paint(mix(vec3(.09, .15, .03), vec3(.3, .38, .1), noise(p * 60.) * .6 + soft * .5), 0., .02);
  if (m == GLOW) return Paint(IS(7) ? vec3(.3, 1.3, 2.2) : IS(5) ? vec3(1.6, 1.2, 2.4) : vec3(2.4, 1.3, .3), 0., .2);
  if (m == VOID) return Paint(IS(8) ? mix(vec3(.018, .014, .024), vec3(.09, .07, .12), grain * soft) : vec3(.008), 0., IS(8) ? .6 : 0.);
  if (m == DOOR) { if (IS(8)) { vec2 c = p.xy - vec2(0, .5); float r = length(c), s = noise(vec3(c * rot(r * 9.) * 7., 1.)); return Paint(mix(vec3(.0), vec3(.55, .04, .75), smoothstep(.35, .8, s) * smoothstep(.02, .3, r)), 0., .7); } return Paint((IS(3) ? vec3(.12, .3, .1) : IS(4) ? vec3(.06, .045, .035) : vec3(.24, .12, .05)) * (.7 + .6 * noise(p * vec3(60., 6., 60.))), 0., .15); }
  if (m == EGG) return Paint(IS(7) ? vec3(.12, .34, .5) + .5 * pow(noise(p * vec3(9., 5., 1.)), 3.) : mix(vec3(.62, .55, .4), vec3(.85, .8, .66), grain), 0., IS(7) ? 1. : .3);
  if (m == STRAW && IS(15)) return Paint(mix(vec3(.55, .48, .35), vec3(.76, .7, .56), soft), 0., .05);
  if (m == STRAW) return Paint(mix(vec3(.36, .25, .11), vec3(.66, .52, .28), grain), 0., .05);
  if (m == WOOD) return Paint(mix(vec3(.13, .075, .035), vec3(.38, .24, .13), noise(IS(13) ? p * vec3(6., 50., 50.) : p * vec3(45., 9., 45.))), 0., .08);
  if (m == GOLD) return Paint(vec3(.82, .55, .16) * (.8 + .4 * grain), .9, .7);
  if (m == STEEL) return Paint(vec3(.36, .38, .42), .9, .5);
  if (m == RED) return Paint(vec3(.42, .03, .025) * (.75 + .5 * soft), 0., .1);
  return Paint(vec3(.72, .66, .5) * (.75 + .4 * grain), 0., .2);
}
