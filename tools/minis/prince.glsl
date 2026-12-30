// Cal Arath as on the cover of the box: winged helmet, sword out, tall shield, cloak in the wind.
const float STONE = 1., SKIN = 2., FUR = 3., STEEL = 4., MAIL = 5., GOLD = 6., CLOAK = 7., GREEN = 8., RED = 9., HAIR = 10., SHIELD = 11., LEATHER = 12., BLADE = 13., WING = 14.;
const vec3 HAND = vec3(-.6, 1.04, .22), TIP = vec3(-1.02, 1.72, .3), GUARD = vec3(.5, 1.18, .2);
vec3 onShield(vec3 p) { p -= vec3(.56, 1.1, .27); p.xz *= rot(-.62); p.xy *= rot(.16); p.yz *= rot(.08); p.z += dot(p.xy, p.xy) * .28; return p; }
float kite(vec2 p) { p.y += .06; float low = length(vec2(abs(p.x) + .36, p.y - .12)) - .67, top = length(p - vec2(0, -.12)) - .53; return smax(smax(low, top, .03), abs(p.x) - .285, .06); }
float star(vec2 p) { float a = atan(p.x, p.y), r = length(p); float k = abs(mod(a, .7854) - .3927) / .3927; float big = abs(mod(a, 1.5708) - .7854) / .7854; return r - mix(.03, .1, k * k) - .11 * pow(big, 7.); }
vec3 onHead(vec3 p) { p -= vec3(0, 1.775, .04); p.xz *= rot(.2); p.yz *= rot(.2); return p; }
/** The outside of the helmet: a dome that goes on down as cheek guards. */
float helm(vec3 q) { q.y -= .035; if (q.y < 0.) q.y *= .45; return egg(q, vec3(.152, .2, .17)); }
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0);
  float all = length(p - vec3(-.05, 1., 0)) - 1.6; if (all > .3) return vec2(all, 0);
  // Base: a slab with a few stones, like the cast one.
  float rough = noise(p * 9.) * .03 + noise(p * 23.) * .012;
  float base = drum(vec3(p.x * .82, p.y - .055, p.z), .56, .055, .03); PUT(base - (p.y > .08 ? rough * .5 : 0.), STONE)
  PUT(egg(p - vec3(-.44, .12, .22), vec3(.13, .09, .1)) - rough * .7, STONE) PUT(egg(p - vec3(.12, .11, -.3), vec3(.18, .08, .1)) - rough * .7, STONE) PUT(egg(p - vec3(.02, .11, .34), vec3(.07, .05, .06)) - rough, STONE)
  // Legs, planted wide.
  vec3 hr = vec3(-.13, .93, .0), kr = vec3(-.27, .6, .13), fr = vec3(-.36, .2, .03), hl = vec3(.13, .93, 0), kl = vec3(.31, .6, .1), fl = vec3(.42, .2, -.06);
  float legs = min(smin(limb(p, hr, kr, .135, .09), limb(p, kr, fr, .088, .06), .06), smin(limb(p, hl, kl, .135, .09), limb(p, kl, fl, .088, .06), .06));
  legs = smin(legs, min(ball(p, kr + vec3(0, 0, .035), .062), ball(p, kl + vec3(0, 0, .035), .062)), .05);
  PUT(legs, SKIN)
  float hair = (noise(p * vec3(38., 13., 38.)) - .5) * .055 + (noise(p * vec3(70., 24., 70.)) - .5) * .02;
  float boots = min(smin(limb(p, mix(kr, fr, .3), fr, .115, .085), limb(p, fr + vec3(0, -.05, .0), fr + vec3(-.05, -.07, .2), .075, .055), .05), smin(limb(p, mix(kl, fl, .3), fl, .115, .085), limb(p, fl + vec3(0, -.05, 0), fl + vec3(.1, -.07, .17), .075, .055), .05));
  boots = smin(boots, min(ring(along(p, mix(kr, fr, .26), fr), .095, .038), ring(along(p, mix(kl, fl, .26), fl), .095, .038)), .03);
  PUT(boots + hair * .7, FUR)
  for (int i = 0; i < 3; i++) { float k = .45 + .2 * float(i); PUT(ring(along(p, mix(kr, fr, k), fr), .108 - .012 * float(i), .012), LEATHER) PUT(ring(along(p, mix(kl, fl, k), fl), .108 - .012 * float(i), .012), LEATHER) }
  // Fur about the hips, a red belt, a mail shirt.
  float kilt = smin(egg(p - vec3(0, .93, .0), vec3(.27, .17, .21)), min(limb(p, hr, mix(hr, kr, .45), .16, .15), limb(p, hl, mix(hl, kl, .45), .16, .15)), .08);
  kilt = smin(kilt, egg(p - vec3(0, .76, .15), vec3(.09, .17, .06)), .05); PUT(kilt + hair, FUR)
  float chest = smin(egg(p - vec3(0, 1.33, .01), vec3(.27, .2, .185)), egg(p - vec3(0, 1.13, .02), vec3(.2, .18, .15)), .12);
  chest = smin(chest, min(egg(p - vec3(-.1, 1.36, .13), vec3(.12, .09, .07)), egg(p - vec3(.1, 1.36, .13), vec3(.12, .09, .07))), .05);
  float row = p.y * 26., sc = length(vec2(fract(p.x * 22. + .5 * mod(floor(row), 2.)) - .5, fract(row) - .75)); PUT(chest + .008 * smoothstep(.35, .6, sc), MAIL)
  vec3 b = p - vec3(0, 1.03, .015); PUT(length(vec2(length(b.xz * vec2(.93, 1.2)) - .205, b.y * .55)) - .03, RED)
  PUT(box(p - vec3(0, 1.02, .2), vec3(.055, .06, .025), .015), GOLD) PUT(box(p - vec3(-.1, .9, .215), vec3(.045, .075, .025), .02), LEATHER)
  // Arms. The right one swings the sword out, the left one bears the shield.
  vec3 sr = vec3(-.29, 1.42, 0), er = vec3(-.52, 1.24, -.02), sl = vec3(.29, 1.42, 0), el = vec3(.46, 1.2, -.0);
  float arms = min(smin(limb(p, sr, er, .098, .07), limb(p, er, HAND, .075, .048), .04), smin(limb(p, sl, el, .098, .07), limb(p, el, GUARD, .075, .05), .04));
  arms = smin(arms, limb(p, mix(sr, er, .35) + vec3(0, .02, .04), mix(sr, er, .65) + vec3(0, .02, .04), .05, .04), .05);
  arms = smin(arms, egg(p - vec3(0, 1.52, .02), vec3(.12, .1, .1)), .08); PUT(arms, SKIN)
  PUT(ball(p, HAND, .062), SKIN)
  for (int i = 0; i < 3; i++) PUT(ring(along(p, mix(er, HAND, .3 + .19 * float(i)), HAND), .068 - .006 * float(i), .017), GOLD)
  PUT(ring(along(p, mix(sr, er, .62), er), .083, .016), GOLD)
  // Sword.
  vec3 w = along(p, HAND, TIP); float len = length(TIP - HAND), taper = mix(.052, .03, clamp(w.y / len, 0., 1.)) * smoothstep(len + .0, len - .1, w.y);
  PUT(max(max(abs(w.x) * .5 + abs(w.z) * 1.6 - taper * .55, w.y - len), .05 - w.y) * .7, BLADE)
  PUT(limb(w, vec3(-.12, .07, 0), vec3(.12, .07, 0), .02, .02), GOLD) PUT(min(ball(w, vec3(-.12, .07, 0), .03), ball(w, vec3(.12, .07, 0), .03)), GOLD) PUT(limb(w, vec3(0, -.13, 0), vec3(0, .06, 0), .024, .024), LEATHER) PUT(ball(w, vec3(0, -.155, 0), .038), GOLD)
  // Head up, turned a little to the sword. The helmet as on the cover: long cheek guards, a brow band, an open face.
  vec3 q = onHead(p);
  float skull = smin(egg(q - vec3(0, -.03, .015), vec3(.112, .16, .12)), egg(q - vec3(0, -.135, .05), vec3(.07, .06, .07)), .05);
  skull = smin(skull, limb(q, vec3(0, -.005, .135), vec3(0, -.055, .158), .012, .019), .025); skull = smin(skull, limb(vec3(abs(q.x), q.yz), vec3(.015, .012, .134), vec3(.065, .012, .112), .014, .012), .02);
  skull = smax(skull, -egg(vec3(abs(q.x), q.yz) - vec3(.042, -.018, .142), vec3(.024, .014, .02)), .012); PUT(skull, SKIN)
  float outer = helm(q), opening = max(smax(abs(q.x) - .083 + .02 * smoothstep(-.06, -.2, q.y), q.y - .035, .03), -q.z);
  float shell = smax(smax(max(outer, -(outer + .024)), -.2 - q.y - .25 * min(q.z, 0.), .015), -opening, .01); PUT(shell * .85, STEEL)
  PUT(max(max(abs(outer) - .012, abs(q.y - .045) - .015), -q.z - .02) * .85, GOLD) PUT(max(max(abs(outer) - .008, abs(q.x) - .011), .05 - q.y) * .85, STEEL)
  PUT(limb(q, vec3(0, .235, 0), vec3(0, .262, 0), .018, .022), GOLD) PUT(box(q - vec3(0, .06, .168), vec3(.017, .036, .014), .008), GOLD) PUT(egg(q - vec3(0, .062, .183), vec3(.011, .019, .009)), RED)
  // Wings: feathers fanned from a boss at the temple, the longest in front.
  vec3 v = q; v.x = abs(v.x); PUT(drum((v - vec3(.152, .03, .0)).yxz, .036, .018, .008), GOLD)
  v -= vec3(.165, .035, -.005); v.xz *= rot(-.55); float wing = 1e3;
  for (int i = 0; i < 6; i++) {
    float k = float(i), a = .34 + .17 * k, len = .4 - .05 * k; vec3 w = v - vec3(.004 * k, 0, -.012 * k); w.x -= .5 * w.y * w.y; // swept outward
    vec2 dir = vec2(sin(a), cos(a)); float s = clamp(dot(w.xy, dir) / len, 0., 1.), side = dot(w.xy, vec2(dir.y, -dir.x));
    float r = .043 * pow(max(sin(3.1416 * (.2 + .8 * s)), 0.), .7) + .002; w.z = w.z * 2.6 + .004 * smoothstep(.006, .0, abs(side)); wing = min(wing, length(vec3(w.xy - dir * len * s, w.z)) - r);
  }
  PUT(wing * .5, WING)
  PUT(egg(p - vec3(-.05, 1.6, -.13), vec3(.17, .17, .09)) + hair * .9, HAIR)
  // Cloak: green over the shoulders, blue behind, blown to one side.
  vec3 k = p - vec3(0, 1.465, .0); float drape = length(vec2(length(k.xz * vec2(.82, 1.12)) - .2, k.y + abs(k.x) * .28 - .02 * sin(atan(k.x, k.z) * 9.))) - .07; PUT(drape * .8, GREEN)
  PUT(ball(p, vec3(-.13, 1.47, .225), .042), GOLD)
  float fall = clamp((1.52 - p.y) / 1.2, 0., 1.); vec3 c = p - vec3(.24 * fall * fall, 0, -.04 - .18 * fall); float an = atan(c.x, -c.z), wide = mix(1.35, 1.12, fall);
  float R = mix(.23, .56, pow(fall, .8)) + .045 * fall * sin(an * 7. + 1.2 + fall * 1.6) + .02 * fall * sin(an * 15.);
  float cloak = abs(length(c.xz * vec2(.84, 1.15)) - R) - .013; cloak = smax(cloak, (abs(an) - wide) * .3, .02); cloak = smax(cloak, p.y - 1.5, .03); cloak = smax(cloak, .27 + .06 * sin(an * 4.) - p.y, .03);
  PUT(cloak * .55, length(c.xz * vec2(.84, 1.15)) > R ? CLOAK : GREEN)
  // Shield and scabbard.
  vec3 s = onShield(p); float kd = kite(s.xy); PUT(max(kd, abs(s.z) - .018) * .75 - .006, SHIELD) PUT((length(vec2(kd + .012, s.z - .012)) - .02) * .75, STEEL)
  PUT(egg(s - vec3(0, .06, .03), vec3(.052, .052, .035)), GOLD)
  PUT(limb(p, vec3(.2, 1., -.02), vec3(.36, .42, -.2), .035, .025), LEATHER) PUT(ball(p, vec3(.365, .4, -.205), .036), GOLD)
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  if (m == STONE) return Paint(mix(vec3(.2, .21, .22), vec3(.38, .37, .34), noise(p * 14.)), 0., .02);
  if (m == SKIN) {
    vec3 q = onHead(p), c = vec3(.66, .38, .24); if (q.y < -.2 || q.z < .05) return Paint(c, 0., .08);
    vec2 e = vec2(abs(q.x) - .042, q.y + .02); c = mix(vec3(.82, .8, .74), c, smoothstep(.85, 1.1, length(e / vec2(.021, .0075)))); c = mix(vec3(.02), c, smoothstep(.0055, .008, length(e)));
    c = mix(vec3(.05, .03, .03), c, smoothstep(.006, .011, max(abs(q.y + .004 - .3 * (abs(q.x) - .03)), abs(abs(q.x) - .042) - .026)));
    c = mix(c, vec3(.3, .2, .15), .45 * smoothstep(-.07, -.1, q.y)); // stubble
    c = mix(vec3(.3, .1, .09), c, smoothstep(.004, .009, max(abs(q.y + .098 + 4. * q.x * q.x), abs(q.x) - .03))); return Paint(c, 0., .08);
  }
  if (m == FUR) return Paint(mix(vec3(.2, .09, .04), vec3(.5, .27, .12), noise(p * vec3(50., 14., 50.))), 0., .02);
  if (m == STEEL) return Paint(vec3(.55, .64, .78), 1., .8);
  if (m == WING) return Paint(vec3(.68, .7, .74), .5, .4);
  if (m == MAIL) return Paint(vec3(.58, .64, .74), .9, .6);
  if (m == GOLD) return Paint(vec3(.92, .62, .2), .95, .7);
  if (m == CLOAK) return Paint(vec3(.09, .17, .4), 0., .05);
  if (m == GREEN) return Paint(vec3(.2, .46, .13), 0., .06);
  if (m == RED) return Paint(vec3(.66, .05, .06), 0., .3);
  if (m == HAIR) return Paint(vec3(.05, .04, .04), 0., .2);
  if (m == LEATHER) return Paint(vec3(.28, .13, .06), 0., .2);
  if (m == BLADE) return Paint(vec3(.82, .85, .9), 1., 1.);
  vec3 s = onShield(p); vec2 q = s.xy - vec2(0, .03); if (s.z < 0.) return Paint(vec3(.27, .15, .08), 0., .1);
  float d = star(q), k = kite(s.xy); if (d < 0.) return Paint(vec3(.92, .62, .2), .9, .7);
  if (k > -.055) return Paint(vec3(.5, .56, .66), .9, .6);
  return Paint(vec3(.62, .05, .07), 0., .45);
}
