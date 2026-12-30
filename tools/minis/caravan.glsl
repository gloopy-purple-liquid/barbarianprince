// A merchant's covered wagon with two horses, driven by Ogab, cast on one long base. It heads for +x.
const float EARTH = 1., WOOD = 2., CLOTH = 3., IRON = 4., HORSE = 5., MANE = 6., COAT = 7., SKIN = 8., LEATHER = 9., CRATE = 10., GREY = 11., SACK = 12.;
float wheel(vec3 p, float r) {
  float rim = max(abs(length(p.xy) - r) - .022, abs(p.z) - .022) - .006, hub = max(length(p.xy) - .05, abs(p.z) - .045) - .006;
  float a = atan(p.y, p.x), k = 6.2832 / 10., s = mod(a + k * .5, k) - .5 * k; vec2 q = length(p.xy) * vec2(cos(s), sin(s));
  return min(min(rim, hub), max(length(vec2(q.y, p.z)) - .016, q.x - r));
}
vec2 horse(vec3 p, vec2 o, float coat, float step) {
  float body = smin(egg(p - vec3(-.02, .56, 0), vec3(.3, .155, .13)), egg(p - vec3(-.23, .58, 0), vec3(.14, .16, .13)), .08); body = smin(body, egg(p - vec3(.2, .58, 0), vec3(.13, .16, .12)), .08);
  body = smin(body, limb(p, vec3(.24, .64, 0), vec3(.42, .9, 0), .115, .07), .08);
  body = smin(body, limb(p, vec3(.42, .92, 0), vec3(.57, .78, 0), .072, .042), .05); body = smin(body, limb(vec3(p.xy, abs(p.z)), vec3(.4, .96, .03), vec3(.395, 1.03, .042), .02, .008), .015);
  vec3 q = vec3(p.xy, abs(p.z) - .075); float side = p.z > 0. ? step : -step;
  body = smin(body, smin(limb(q, vec3(.2, .5, 0), vec3(.22 + side, .28, 0), .06, .036), limb(q, vec3(.22 + side, .28, 0), vec3(.2 + side * .6, .06, 0), .034, .028), .03), .05);
  body = smin(body, smin(limb(q, vec3(-.27, .54, 0), vec3(-.32 - side, .3, 0), .08, .038), limb(q, vec3(-.32 - side, .3, 0), vec3(-.27 - side, .06, 0), .036, .028), .03), .05);
  PUT(body, coat)
  PUT(min(limb(q, vec3(.2 + side * .6, .07, 0), vec3(.21 + side * .6, .035, 0), .034, .042), limb(q, vec3(-.27 - side, .07, 0), vec3(-.26 - side, .035, 0), .034, .042)), MANE)
  float hair = noise(p * vec3(50., 20., 50.)) * .022;
  PUT((limb(p, vec3(.42, 1.0, 0), vec3(.2, .74, 0), .034, .03) - hair) * .8, MANE) PUT((smin(limb(p, vec3(-.36, .66, 0), vec3(-.44, .5, 0), .03, .04), limb(p, vec3(-.44, .5, 0), vec3(-.42, .26, 0), .04, .015), .03) - hair) * .8, MANE)
  PUT(ring(along(p, vec3(.25, .62, 0), vec3(.36, .8, 0)), .125, .03), LEATHER) PUT(length(vec2(length(p.zy - vec2(0, .56)) - .15, p.x - .06)) - .012, LEATHER)
  PUT(length(vec2(length(along(p, vec3(.5, .845, 0), vec3(.57, .78, 0)).xz) - .056, along(p, vec3(.5, .845, 0), vec3(.57, .78, 0)).y)) - .009, LEATHER)
  return o;
}
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0);
  float ground = noise(p * 7.) * .03 + noise(p * 26.) * .014, rut = .02 * smoothstep(.05, .02, abs(abs(p.z) - .36));
  PUT((length(max(abs(p - vec3(.2, .02, 0)) - vec3(1.12, .0, .2), 0.) * vec3(1, 3.4, 1)) - .34) * .3 - (p.y > .06 ? (ground - rut) * .25 : 0.), EARTH)
  p.y -= .1;
  // Box with planks, and the cover on its hoops.
  vec3 b = p - vec3(-.3, .52, 0); float lean = b.y * .25; vec3 c = vec3(b.x, b.y, abs(b.z) - lean * .3);
  float hull = box(vec3(b.x - sign(b.x) * lean * .3, b.y, c.z), vec3(.58, .15, .29), .012), plank = .006 * smoothstep(.4, .5, abs(fract(b.y * 13.) - .5));
  float inside = box(vec3(b.x, b.y - .06, b.z), vec3(.55, .16, .26), .01); PUT(max(hull + plank, -inside), WOOD)
  for (int i = -1; i < 2; i++) PUT(box(vec3(b.x - .36 * float(i), b.y, abs(b.z) - .305 - lean * .3), vec3(.022, .165, .014), .006), WOOD)
  vec2 a = vec2(p.y - .66, p.z); float hoop = .012 * cos(p.x * 6.2832 / .29 + .9), sag = .014 * noise(p * 9.), bow = .1 * pow(abs(b.x) / .6, 2.);
  float over = length(vec2(max(a.x, 0.) * .86, a.y)) - .335 - hoop - sag - bow * .5; float shell = max(max(abs(over) - .012, abs(b.x + .07) - .5 - max(a.x, 0.) * .13), -a.x - .06);
  PUT(shell * .75, CLOTH) PUT(max(max(abs(over + .0) - .017, abs(abs(b.x + .07) - .49 - max(a.x, 0.) * .13) - .012), -a.x - .05) * .75, LEATHER)
  PUT(box(p - vec3(-.62, .68, .1), vec3(.12, .13, .1), .015), CRATE) PUT(egg(p - vec3(-.72, .64, -.1), vec3(.1, .15, .11)), SACK) PUT(egg(p - vec3(-.5, .72, -.1), vec3(.13, .12, .12)), SACK)
  // Running gear.
  vec3 w = vec3(p.x, p.y, abs(p.z) - .36); PUT(wheel(w - vec3(-.64, .27, 0), .25), WOOD) PUT(wheel(w - vec3(.06, .22, 0), .2), WOOD)
  PUT(max(abs(length(w.xy - vec2(-.64, .27)) - .275) - .009, abs(w.z) - .027), IRON) PUT(max(abs(length(w.xy - vec2(.06, .22)) - .225) - .009, abs(w.z) - .027), IRON)
  PUT(min(length(p.xy - vec2(-.64, .27)) + step(.36, abs(p.z)) , length(p.xy - vec2(.06, .22)) + step(.36, abs(p.z))) - .03, WOOD) PUT(box(p - vec3(-.3, .32, 0), vec3(.4, .03, .04), .01), WOOD)
  PUT(limb(p, vec3(.1, .3, 0), vec3(1.25, .5, 0), .022, .018), WOOD) PUT(limb(p, vec3(.52, .42, -.24), vec3(.52, .42, .24), .016, .016), WOOD)
  // The team, a bay and a grey, out of step.
  o = horse((p - vec3(.86, 0, .19)) / .92, o, HORSE, .06); o = horse((p - vec3(.88, 0, -.19)) / .92, o, GREY, -.05);
  // Ogab on the bench in his hood, reins in hand.
  PUT(box(p - vec3(.3, .69, 0), vec3(.07, .018, .25), .008), WOOD) PUT(box(p - vec3(.4, .5, 0), vec3(.08, .015, .24), .006), WOOD)
  vec3 g = p - vec3(.33, .7, .02); float fold = .012 * sin(atan(g.x, g.z) * 8. + g.y * 6.);
  float coat = smin(limb(g, vec3(0, .08, 0), vec3(.0, .3, 0), .115, .085), min(limb(g, vec3(.02, .06, .06), vec3(.16, .05, .07), .062, .05), limb(g, vec3(.02, .06, -.06), vec3(.16, .05, -.07), .062, .05)), .05);
  coat = smin(coat, min(limb(g, vec3(.16, .05, .07), vec3(.17, -.13, .07), .05, .04), limb(g, vec3(.16, .05, -.07), vec3(.17, -.13, -.07), .05, .04)), .03);
  coat = smin(coat, min(limb(g, vec3(0, .29, .1), vec3(.17, .2, .06), .045, .035), limb(g, vec3(0, .29, -.1), vec3(.17, .2, -.06), .045, .035)), .03);
  float hood = smax(egg(g - vec3(-.005, .43, 0), vec3(.085, .1, .082)), -ball(g, vec3(.06, .425, 0), .062), .015); PUT(smin(coat, hood, .04) + fold * .5, COAT)
  PUT(egg(g - vec3(.018, .425, 0), vec3(.058, .072, .055)), SKIN) PUT(min(ball(g, vec3(.185, .195, .055), .03), ball(g, vec3(.185, .195, -.055), .03)), SKIN)
  vec3 q = vec3(p.xy, abs(p.z)); PUT(min(limb(q, vec3(.475, .895, .06), vec3(.95, .72, .18), .008, .008), limb(q, vec3(.95, .72, .18), vec3(1.32, .8, .19), .008, .008)), LEATHER)
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  if (m == EARTH) return Paint(mix(vec3(.24, .17, .1), vec3(.22, .3, .1), smoothstep(.4, .62, noise(p * 6.) * .8 + .2 * noise(p * 40.)) * step(.05, p.y)), 0., .02);
  if (m == WOOD) return Paint(mix(vec3(.2, .1, .05), vec3(.4, .22, .1), noise(p * vec3(7., 60., 60.))), 0., .08);
  if (m == CLOTH) return Paint(mix(vec3(.66, .58, .43), vec3(.8, .74, .6), noise(p * 11.)), 0., .03);
  if (m == IRON) return Paint(vec3(.3, .3, .33), .9, .4);
  if (m == HORSE) return Paint(mix(vec3(.3, .13, .05), vec3(.42, .2, .09), noise(p * 8.)), 0., .22);
  if (m == GREY) return Paint(mix(vec3(.42, .41, .4), vec3(.62, .6, .57), noise(p * 14.)), 0., .2);
  if (m == MANE) return Paint(vec3(.07, .05, .04), 0., .15);
  if (m == COAT) return Paint(vec3(.3, .12, .42), 0., .05);
  if (m == SKIN) return Paint(vec3(.62, .37, .24), 0., .08);
  if (m == LEATHER) return Paint(vec3(.16, .08, .04), 0., .2);
  if (m == CRATE) return Paint(vec3(.45, .28, .12), 0., .05);
  return Paint(vec3(.55, .43, .26), 0., .03);
}
