// All that goes on four legs, eight, or wings. It heads for +x.
// 1 wolf  2 cat  3 bear  4 boar  5 griffon  6 crocodile  7 lizard  8 dragon  9 spider  10 eagle
#define IS(a) (KIND == a)
const float PELT = 30., CLAW = 31., NOSE = 32., TOOTH = 33., GLINT = 34., SCALE = 35., BELLY = 36., MEMBRANE = 37., PLUME = 38., BEAK = 39., CRUST = 40., MOUTH = 41., MANE = 42.;
const float H = IS(3) ? .86 : IS(4) ? .62 : IS(2) ? .7 : IS(5) ? .82 : .76, R = IS(3) ? .28 : IS(4) ? .26 : IS(5) ? .22 : .18, LEG = IS(3) ? 1.6 : IS(4) ? .85 : IS(5) ? 1.15 : 1.;
void paw(vec3 q, vec3 f, float size, inout vec2 o) { PUT(egg(q - f, vec3(.075, .045, .058) * size), PELT) for (int i = -1; i < 2; i++) { vec3 c = f + vec3(.06, -.005, .026 * float(i)) * size; PUT(limb(q, c, c + vec3(.04, -.022, 0) * size, .013 * size, .002), CLAW) } }
void beak(vec3 h, float k, inout vec2 o) { // an eagle's head, h.x forward
  PUT(egg(h, vec3(.13, .115, .1) * k) + .008 * sin(h.x * 60. / k) * step(h.x, .06), PLUME) PUT(limb(h, vec3(-.03, -.04, 0) * k, vec3(-.2, -.26, 0) * k, .1 * k, .13 * k) + .01 * sin(h.y * 55.), PLUME)
  vec3 b = h - vec3(.1, -.01, 0) * k; float hook = min(limb(b, vec3(0), vec3(.1, -.015, 0) * k, .052 * k, .036 * k), limb(b, vec3(.1, -.015, 0) * k, vec3(.135, -.085, 0) * k, .034 * k, .004)); PUT(hook, BEAK) PUT(limb(b, vec3(0, -.045, 0) * k, vec3(.085, -.075, 0) * k, .03 * k, .012 * k), BEAK)
  vec3 e = vec3(h.xy, abs(h.z)); PUT(ball(e, vec3(.07, .03, .078) * k, .02 * k), GLINT) PUT(limb(e, vec3(.11, .052, .05) * k, vec3(.02, .055, .09) * k, .018 * k, .014 * k), PLUME)
}
void beast(vec3 p, inout vec2 o) {
  vec3 q = vec3(p.xy, abs(p.z)); float side = p.z > 0. ? 1. : -1.;
  float hair = (noise(p * vec3(16., 50., 50.)) - .5) * (IS(3) ? .034 : IS(4) ? .03 : IS(1) ? .032 : .004) + (noise(p * vec3(34., 100., 100.)) - .5) * (IS(2) || IS(5) ? .003 : .014);
  float body = smin(egg(p - vec3(.24, H, 0), vec3(.27, R * 1.08, R * .82)), egg(p - vec3(-.28, H + .01, 0), vec3(.25, R * .96, R * .78)), .16); body = smin(body, egg(p - vec3(0, H - .02, 0), vec3(.34, R * .86, R * .74)), .08);
  float step_ = .07 * side; vec3 s = vec3(.3, H - .04, R * .55), e = vec3(.25 + step_, H * .56, R * .68), f = vec3(.3 + step_ * 1.7, .2, R * .7), t = vec3(-.32, H, R * .5), k = vec3(-.2 - step_, H * .62, R * .72), h = vec3(-.42 - step_, H * .4, R * .7), g = vec3(-.36 - step_ * 1.4, .2, R * .72);
  float legs = smin(limb(q, s, e, .1 * LEG, .058 * LEG), limb(q, e, f, .055 * LEG, .037 * LEG), .04); legs = min(legs, smin(smin(limb(q, t, k, .13 * LEG, .07 * LEG), limb(q, k, h, .064 * LEG, .04 * LEG), .03), limb(q, h, g, .04 * LEG, .034 * LEG), .03));
  body = smin(body, legs, .07); vec3 n = IS(3) ? vec3(.62, H + .14, 0) : IS(4) ? vec3(.52, H + .04, 0) : IS(2) ? vec3(.6, H + .2, 0) : IS(5) ? vec3(.5, H + .42, 0) : vec3(.62, H + .2, 0);
  body = smin(body, limb(p, vec3(.34, H + .04, 0), n, R * .8, IS(4) ? .2 : IS(3) ? .17 : .115), .1); PUT((body + hair) * .8, PELT)
  paw(q, vec3(f.x + .03, .155, f.z), LEG, o); paw(q, vec3(g.x + .03, .155, g.z), LEG, o);
  if (IS(5)) { beak(p - n - vec3(.1, .12, 0), 1.15, o); vec3 v = vec3(q.z - .1, p.y - H - .12, -(p.x - .12)); v.xz *= rot(.5); PUT(pinion(v / 1.15) * 1.15 * .5, WING) PUT(limb(p, vec3(-.5, H, 0), vec3(-.82, H - .1, .06), .03, .02), PELT) PUT(egg(p - vec3(-.88, H - .1, .07), vec3(.09, .05, .05)) + hair * 3., MANE) return; }
  // Head, looking a little to the side of the one who meets it.
  vec3 u = p - n - (IS(4) ? vec3(.17, .0, 0) : vec3(.08, .03, 0)); u.xz *= rot(.3); u.xy *= rot(IS(4) ? .16 : -.12); vec3 a = vec3(u.xy, abs(u.z)); float big = IS(3) ? 1.45 : IS(4) ? 1.35 : IS(2) ? 1.15 : 1.1; u /= big; a /= big; vec2 save = o; o = vec2(1e3, 0);
  float long_ = IS(2) ? .1 : IS(3) ? .15 : IS(4) ? .24 : .19, head = smin(egg(u, vec3(.115, .1, .098)), limb(u, vec3(.05, -.022, 0), vec3(long_, -.035, 0), .062, IS(4) ? .046 : .036), .05); head = smin(head, egg(a - vec3(.0, -.045, .055), vec3(.06, .045, .04)), .03); head = smin(head, limb(a, vec3(.075, .045, .03), vec3(.02, .055, .062), .018, .014), .015);
  float gape = IS(4) ? .1 : .5; vec3 j = u - vec3(.0, -.06, 0); j.xy *= rot(gape); float jaw = limb(j, vec3(0), vec3(long_ - .025, -.005, 0), .042, .024);
  PUT((head + hair * .35) * .85, PELT) PUT(jaw + hair * .2, PELT) PUT(egg(u - vec3(long_ * .55, -.075, 0), vec3(long_ * .42, .02, .028)), MOUTH)
  if (!IS(4)) { for (int i = 0; i < 4; i++) { float x = long_ - .012 * float(i) * 2.; float l = i == 1 ? .04 : .018; PUT(limb(a, vec3(x, -.055, .026), vec3(x + .003, -.055 - l, .024), .0075, .001), TOOTH) vec3 b = vec3(j.xy, abs(j.z)); PUT(limb(b, vec3(x - .03, .012, .016), vec3(x - .026, .012 + l * .8, .017), .0065, .001), TOOTH) } }
  else { PUT(min(limb(a, vec3(long_ - .04, -.055, .045), vec3(long_ - .01, -.03, .085), .015, .011), limb(a, vec3(long_ - .01, -.03, .085), vec3(long_ - .02, .055, .095), .011, .002)), TOOTH) PUT(drum((u - vec3(long_ + .042, -.034, 0)).yxz, .043, .01, .006), NOSE) }
  if (!IS(4)) PUT(egg(u - vec3(long_ + .03, -.022, 0), vec3(.018, .016, .021)), NOSE) PUT(ball(a, vec3(.082, .024, .048), .0135), GLINT)
  if (IS(1)) { PUT(max(limb(a, vec3(-.03, .07, .055), vec3(-.05, .185, .07), .04, .004), -limb(a, vec3(.005, .08, .06), vec3(-.025, .17, .073), .026, .002)), PELT) }
  else if (IS(4)) { PUT(limb(a, vec3(-.05, .07, .06), vec3(-.1, .15, .1), .032, .004), PELT) }
  else { PUT(max(ball(a, vec3(-.035, .088, .066), .037), -ball(a, vec3(-.008, .092, .072), .024)), PELT) }
  o.x *= big; if (save.x < o.x) o = save;
  if (IS(1)) PUT((smin(limb(p, vec3(-.48, H + .06, 0), vec3(-.68, H - .16, .04), .04, .072), limb(p, vec3(-.68, H - .16, .04), vec3(-.78, H - .38, .06), .07, .012), .04) + hair * 1.4) * .8, PELT)
  if (IS(2)) PUT(smin(limb(p, vec3(-.5, H + .04, 0), vec3(-.78, H - .2, .1), .034, .028), limb(p, vec3(-.78, H - .2, .1), vec3(-1., H + .06, .16), .028, .03), .04), PELT)
  if (IS(3)) PUT(ball(p, vec3(-.52, H + .05, 0), .06) + hair, PELT)
  if (IS(4)) { PUT(limb(p, vec3(-.52, H + .05, 0), vec3(-.62, H - .13, .03), .014, .012), PELT) PUT((max(egg(p - vec3(.12, H + .17, 0), vec3(.48, .17, .04)), H - p.y) + .05 * noise(p * vec3(60., 14., 60.)) - .012) * .7, MANE) }
}
void saurian(vec3 p, inout vec2 o) {
  bool d = IS(8); vec3 w = p; if (!d) p.z += .1 * sin(p.x * 2.6 + .6); vec3 q = vec3(p.xy, abs(p.z)); float side = p.z > 0. ? 1. : -1., y = d ? .62 : .33;
  float body = smin(egg(p - vec3(.12, y, 0), vec3(.4, d ? .24 : .155, d ? .2 : .19)), egg(p - vec3(-.25, y - .02, 0), vec3(.33, d ? .2 : .14, d ? .18 : .16)), .12);
  vec3 t1 = vec3(-.5, y - .03, 0), t2 = vec3(-.85, .24, d ? .2 : .0), t3 = d ? vec3(-.75, .16, .62) : vec3(-1.22, .19, 0.); float tail = smin(limb(p, t1, t2, d ? .13 : .115, .075), limb(p, t2, t3, .075, .012), .06); body = smin(body, tail, .08);
  float st = .09 * side; vec3 s = vec3(.32, y, .12), e = vec3(.25 + st, y - .06, d ? .24 : .32), f = vec3(.36 + st, .16, d ? .26 : .34), t = vec3(-.3, y, .1), k = vec3(-.16 - st, y - .04, d ? .26 : .31), h = vec3(-.34 - st, .16, d ? .28 : .35); float wide_ = d ? 1.35 : 1.;
  body = smin(body, min(smin(limb(q, s, e, .085 * wide_, .06 * wide_), limb(q, e, f, .056 * wide_, .04 * wide_), .03), smin(limb(q, t, k, .1 * wide_, .066 * wide_), limb(q, k, h, .06 * wide_, .04 * wide_), .03)), .05);
  vec3 n1 = vec3(.4, y + .05, 0), n2 = d ? vec3(.62, 1.05, 0) : vec3(.56, y + .03, 0), n3 = d ? vec3(.45, 1.4, 0) : n2; body = smin(body, smin(limb(p, n1, n2, d ? .16 : .15, d ? .1 : .12), limb(p, n2, n3, d ? .1 : .12, d ? .085 : .12), .08), .08);
  vec3 c = p * (d ? 26. : 22.); float plates = length(vec2(fract(c.x + .5 * mod(floor(atan(p.y - y, p.z) * 7.), 2.)) - .5, fract(atan(p.y - y, p.z) * 7.) - .5)); PUT((body - .012 * smoothstep(.6, .2, plates)) * .8, SCALE)
  // The crest: a row of plates down the back.
  for (int i = 0; i < 12; i++) { float x = .34 - .125 * float(i), top = x > -.5 ? y + (d ? .23 : .14) - .12 * max(-x - .1, 0.) : mix(y + .06, .22, clamp((-x - .5) / .7, 0., 1.)); if (d && i > 7) break; float z = d ? 0. : .055 * (x > -.6 ? 1. : 0.); vec3 b = vec3(p.xy, d ? p.z : abs(p.z)); PUT(limb(b, vec3(x, top - .03, z), vec3(x - .05, top + (d ? .1 : .035), z), d ? .034 : .03, .003), CLAW) }
  for (int k_ = 0; k_ < 2; k_++) { vec3 c_ = k_ == 0 ? f : h; for (int i = -1; i < 2; i++) { vec3 a = c_ + vec3(.08, -.025, .045 * float(i)); PUT(limb(q, c_, a, .032 * wide_, .02 * wide_), SCALE) PUT(limb(q, a, a + vec3(.05, -.018, .008 * float(i)), .016 * wide_, .002), CLAW) } }
  vec3 u = p - n3 - (d ? vec3(.06, .06, 0) : vec3(.1, .0, 0)); u.xz *= rot(.25); if (d) u.xy *= rot(-.3); vec3 a = vec3(u.xy, abs(u.z)); float l = IS(7) ? .26 : d ? .3 : .46;
  float up = smin(egg(u, vec3(.13, .085, .11)), limb(u, vec3(.05, .01, 0), vec3(l, .0, 0), .07, d ? .045 : .036), .05); up = max(up, -(u.y + .035)); up = smin(up, ball(a, vec3(.02, .07, .055), .035), .03); up = smin(up, ball(a, vec3(l, .03, .02), .024), .02); PUT(up, SCALE)
  vec3 j = u - vec3(-.04, -.045, 0); j.xy *= rot(d ? .5 : .42); PUT(max(limb(j, vec3(0), vec3(l + .02, 0, 0), .07, .032), j.y - .015), SCALE) PUT(max(limb(j, vec3(.02, .004, 0), vec3(l - .02, .004, 0), .05, .02), j.y - .02), MOUTH)
  vec3 b = vec3(j.xy, abs(j.z)); for (int i = 0; i < 7; i++) { float x = l - .012 - float(i) * (l - .06) / 7., z = mix(.034, .06, float(i) / 7.); PUT(limb(a, vec3(x, -.028, z), vec3(x + .003, -.028 - .035, z), .01, .001), TOOTH) PUT(limb(b, vec3(x, .01, z * .85), vec3(x, .045, z * .85), .009, .001), TOOTH) }
  PUT(ball(a, vec3(.045, .078, .068), .02), GLINT)
  if (d) {
    PUT(smin(limb(a, vec3(-.05, .06, .06), vec3(-.2, .14, .1), .034, .024), limb(a, vec3(-.2, .14, .1), vec3(-.34, .13, .1), .024, .002), .01), CLAW) PUT(limb(a, vec3(-.06, -.01, .09), vec3(-.17, .0, .15), .022, .002), CLAW)
    // Bat wings: four long fingers with the skin stretched between them.
    vec3 v = vec3(q.z - .1, p.y - y - .16, -(p.x - .08)); v.xz *= rot(.45); vec3 wrist = vec3(.3, .52, 0); PUT(limb(v, vec3(0), wrist, .05, .034), SCALE) PUT(limb(v, wrist, wrist + vec3(-.02, .12, .03), .02, .003), CLAW)
    vec3 r = v - wrist; r.z += .25 * dot(r.xy, r.xy); float an = atan(r.y, r.x), far = length(r.xy), a0 = .75, a1 = -1.95, g = clamp((a0 - an) / (a0 - a1), 0., 1.) * 4., cell = abs(fract(g) - .5) * 2., len = mix(.95, .6, g / 4.) * mix(.74, 1., cell * cell);
    PUT(max(max(abs(r.z) - .007, far - len), max(an - a0, a1 - an) * far) * .5, MEMBRANE) for (int i = 0; i < 5; i++) { float t_ = mix(a0, a1, float(i) / 4.), n_ = mix(.95, .6, float(i) / 4.); PUT(limb(r, vec3(0), vec3(cos(t_), sin(t_), 0) * n_, .024, .005) * .8, SCALE) }
  }
}
void spider(vec3 p, inout vec2 o) {
  float hair = (noise(p * 60.) - .5) * .03 + (noise(p * 24.) - .5) * .02; PUT((egg(p - vec3(-.4, .6, 0), vec3(.38, .29, .3)) + hair) * .8, CRUST) PUT((egg(p - vec3(.08, .44, 0), vec3(.24, .15, .19)) + hair * .6) * .85, CRUST)
  vec3 q = vec3(p.xy, abs(p.z)); for (int i = 0; i < 4; i++) { float a = mix(.5, 2.55, float(i) / 3.) + (p.z > 0. ? .1 : -.1); vec2 d = vec2(cos(a), sin(a)); float up = i == 0 ? .95 : .85; vec3 b = vec3(.08 + d.x * .15, .45, d.y * .15), k = vec3(.05 + d.x * .5, up, d.y * .46), f = vec3(.03 + d.x * .82, .42, d.y * .74), t = vec3(.02 + d.x * .98, .12, d.y * .86);
    PUT((smin(limb(q, b, k, .05, .036), smin(limb(q, k, f, .038, .024), limb(q, f, t, .024, .007), .015), .015) + hair * .5) * .85, CRUST) PUT(ball(q, k, .042), MANE) }
  PUT(limb(q, vec3(.27, .42, .06), vec3(.36, .36, .07), .045, .04) + hair * .4, CRUST) PUT(limb(q, vec3(.36, .36, .07), vec3(.38, .22, .045), .026, .002), TOOTH) PUT(limb(q, vec3(.22, .4, .13), vec3(.42, .3, .17), .022, .014) + hair * .3, CRUST)
  PUT(ball(q, vec3(.285, .5, .035), .028), GLINT) PUT(ball(q, vec3(.25, .53, .08), .022), GLINT) PUT(ball(q, vec3(.3, .455, .085), .016), GLINT)
}
void eagle(vec3 p, inout vec2 o) {
  float crag = abs(noise(p * 7. + 3.) - .5) * .1 + abs(noise(p * 17.) - .5) * .05; PUT((box(p - vec3(.02, .22, 0), vec3(.26, .15, .2), .04) + crag - .03) * .6, ROCK) p.y -= .12;
  vec3 a = vec3(-.24, .52, 0), b = vec3(.14, .92, 0), w = along(p, a, b); float row = .012 * sin(w.y * 60. + abs(sin(atan(w.x, w.z) * 6.)) * 3.); PUT((smin(egg(p - vec3(.02, .78, 0), vec3(.24, .25, .18)), limb(p, a, b, .1, .16), .1) + row) * .8, PELT)
  beak(p - vec3(.3, 1.2, 0), 1.05, o); vec3 q = vec3(p.xy, abs(p.z)); PUT(limb(q, vec3(.02, .64, .1), vec3(.06, .42, .11), .09, .045) + row, PELT) PUT(limb(q, vec3(.06, .42, .11), vec3(.07, .3, .11), .026, .024), BEAK)
  for (int i = -1; i < 3; i++) { vec3 d = i == 2 ? vec3(-.08, -.02, 0) : vec3(.1, -.025, .05 * float(i)); vec3 e = vec3(.07, .29, .11) + d; PUT(limb(q, vec3(.07, .3, .11), e, .024, .017), BEAK) PUT(limb(q, e, e + vec3(d.x > 0. ? .035 : -.03, -.05, 0), .015, .002), CLAW) }
  for (int i = -2; i < 3; i++) { vec3 e = vec3(-.62, .36 - .012 * abs(float(i)), .1 * float(i)); vec3 f = along(p, vec3(-.2, .56, .03 * float(i)), e); f.y /= 1.; f.z *= .5; f.x *= 1.; PUT(limb(p, vec3(-.2, .56, .03 * float(i)), e, .03, .045) * .8, WING) }
  vec3 v = vec3(q.z - .08, p.y - .92, -(p.x - .06)); v.xz *= rot(.35); v.xy *= rot(-.15); PUT(pinion(v / 1.35) * 1.35 * .5, WING)
}
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0); float all = length(p - vec3(0, .9, 0)) - 1.9; if (all > .3) return vec2(all, 0); const float B = IS(8) ? 1.5 : 1.32; ground(vec3(p.x, p.y, p.z) / B + vec3(0, .1 - .1 / B, 0), o); o.x *= B; if (o.y == ROCK) o.x += .03;
  if (KIND <= 5) beast(p, o); else if (KIND <= 8) saurian(p, o); else if (IS(9)) spider(p, o); else eagle(p, o);
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  const float B = IS(8) ? 1.5 : 1.32; if (m == RIM || m == EARTH || m == ROCK) return groundPaint(m, p / B, n);
  float soft = noise(p * 7.), fine = noise(p * vec3(22., 70., 70.));
  if (m == PELT) { vec3 a = IS(1) ? vec3(.09, .085, .085) : IS(2) ? vec3(.36, .19, .07) : IS(3) ? vec3(.03, .024, .022) : IS(4) ? vec3(.1, .06, .04) : IS(10) ? vec3(.12, .065, .03) : vec3(.36, .22, .09), b = IS(1) ? vec3(.36, .34, .31) : IS(2) ? vec3(.55, .36, .17) : IS(3) ? vec3(.12, .09, .075) : IS(4) ? vec3(.26, .17, .11) : IS(10) ? vec3(.34, .2, .1) : vec3(.55, .38, .19); vec3 c = mix(a, b, clamp(fine * .7 + .5 * soft - .35 * n.y * (IS(1) ? 1. : .3), 0., 1.)); if (IS(2)) c = mix(vec3(.68, .56, .4), c, smoothstep(-.8, -.1, n.y)); return Paint(c, 0., .1); }
  if (m == MANE) return Paint(IS(9) ? vec3(.34, .13, .04) : vec3(.06, .035, .025) * (.6 + fine), 0., .1);
  if (m == PLUME) return Paint(mix(vec3(.42, .36, .27), vec3(.8, .76, .66), fine), 0., .08);
  if (m == WING) return Paint(mix(vec3(.12, .065, .03), vec3(.42, .27, .14), noise(p * vec3(18., 26., 26.))), 0., .1);
  if (m == BEAK) return Paint(vec3(.72, .42, .06), 0., .5);
  if (m == SCALE) { vec3 a = IS(8) ? vec3(.16, .015, .015) : IS(6) ? vec3(.07, .09, .04) : vec3(.16, .11, .05), b = IS(8) ? vec3(.46, .07, .035) : IS(6) ? vec3(.24, .27, .13) : vec3(.42, .32, .15); vec3 c = mix(a, b, noise(p * 13.) * .6 + soft * .5); return Paint(mix(c, IS(8) ? vec3(.55, .33, .13) : vec3(.5, .47, .32), smoothstep(-.35, -.75, n.y)), 0., .4); }
  if (m == MEMBRANE) return Paint(mix(vec3(.2, .03, .02), vec3(.44, .13, .06), soft), 0., .2);
  if (m == CRUST) return Paint(mix(vec3(.02, .017, .017), vec3(.15, .1, .07), fine * .6 + .4 * soft), 0., .3);
  if (m == CLAW) return Paint(IS(8) || IS(6) || IS(7) ? vec3(.3, .25, .17) : vec3(.05, .045, .04), 0., .5);
  if (m == NOSE) return Paint(IS(4) ? vec3(.3, .16, .13) : vec3(.02), 0., .8);
  if (m == MOUTH) return Paint(vec3(.4, .06, .06), 0., .5);
  if (m == GLINT) return Paint(IS(9) ? vec3(.3, .01, .01) : IS(3) || IS(4) ? vec3(.03, .015, .01) : vec3(.75, .45, .04), 0., 1.);
  return Paint(vec3(.8, .76, .62), 0., .5);
}
