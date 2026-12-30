// Cal Arath as Frank Cirocco painted him for the box: head low, legs wide, sword out, tall shield, the mantle over one shoulder and a torn cloak in the wind.
const float EARTH = 1., SKIN = 2., FUR = 3., STEEL = 4., PLATE = 5., GOLD = 6., BLUE = 7., GREEN = 8., RED = 9., HAIR = 10., SHIELD = 11., LEATHER = 12., BLADE = 13., WING = 14., RIM = 15., ROCK = 16., BOOT = 17., EYE = 18.;
const vec3 HAND = vec3(-.66, .98, .24), TIP = vec3(-1.17, 1.6, .4), GUARD = vec3(.56, 1.1, .2);
const float HEAD = .74;
vec3 onHead(vec3 p) { p -= vec3(-.01, 1.765, .12); p.xz *= rot(.24); p.yz *= rot(.08); p.xy *= rot(.05); return p / HEAD; }
/** The outside of the helmet: a dome that goes on down as cheek guards. */
float helm(vec3 q) { q.y -= .035; if (q.y < 0.) q.y *= .45; return egg(q, vec3(.15, .2, .17)); }
vec3 onShield(vec3 p) { p -= vec3(.6, 1.06, .335); p.xz *= rot(-.62); p.xy *= rot(.17); p.yz *= rot(.1); p.z += p.x * p.x * 1.1 + p.y * p.y * .1; return p; }
float plate(vec2 p) { p.x = abs(p.x); return smax(smax(p.x - .215, dot(p - vec2(0, .47), normalize(vec2(.15, .21))), .03), dot(p - vec2(0, -.56), normalize(vec2(.5, -.215))), .05); }
/** A muscle: thickest in the middle. */
float brawn(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r * sqrt(max(1. - pow(2. * h - 1., 2.) * .75, 0.)); }
float leg(vec3 p, vec3 h, vec3 k, vec3 f, float out_) {
  float d = smin(limb(p, h, k, .118, .066), limb(p, k, f, .062, .042), .04);
  d = smin(d, brawn(p, mix(h, k, .15) + vec3(out_ * .035, 0, .045), mix(h, k, .93) + vec3(out_ * .03, 0, .03), .068), .025);
  d = smin(d, brawn(p, mix(h, k, .2) + vec3(-out_ * .045, 0, .035), mix(h, k, .98) + vec3(-out_ * .03, 0, .025), .06), .02);
  d = smin(d, brawn(p, mix(k, f, .05) + vec3(0, 0, -.03), mix(k, f, .7) + vec3(0, 0, -.035), .066), .03);
  return smin(d, egg(p - k - vec3(0, 0, .042), vec3(.042, .05, .034)), .018);
}
void boot(vec3 p, vec3 k, vec3 f, vec3 toe, float hair, inout vec2 o) {
  vec3 top = mix(k, f, .36), a = along(p, top, f); float len = length(f - top), y = clamp(a.y / len, 0., 1.);
  float shaft = smin(limb(p, top, f, .083, .058), egg(p - mix(top, f, .3) + vec3(0, 0, .03), vec3(.07, .13, .07)), .04), an = atan(a.x, a.z);
  float foot = smin(limb(p, f + vec3(0, -.05, -.02), mix(f, toe, .55) + vec3(0, -.045, 0), .058, .056), egg(p - toe, vec3(.056, .04, .062)), .05); foot = smax(foot, -(p.y - .115), .01);
  float d = smin(shaft, foot, .05); PUT(d + .006 * noise(p * 30.), BOOT)
  // Thongs wound crosswise from the ankle to the cuff.
  float wind = min(abs(sin(an + a.y * 21.)), abs(sin(an - a.y * 21.))); PUT(max(max(d - .011, wind * .05 - .011), max(-a.y, a.y - len)) * .7, LEATHER)
  PUT((ring(a - vec3(0, .0, 0), .084, .036) + hair * 1.1) * .8, FUR)
}
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0);
  float all = length(p - vec3(-.05, 1., 0)) - 1.6; if (all > .3) return vec2(all, 0);
  // A round base with a black rim, and broken ground on it.
  PUT(drum(p - vec3(0, .045, 0), .67 - .5 * (p.y - .04), .045, .008) * .85, RIM)
  float rough = noise(p * 8.) * .05 + noise(p * 21.) * .022 + noise(p * 50.) * .008; PUT(smax(length(p.xz) - .625, abs(p.y - .06) - .03 - rough, .03) * .6, EARTH)
  float crag = abs(noise(p * 7. + 3.) - .5) * .09 + abs(noise(p * 17.) - .5) * .05; PUT((box((p - vec3(-.13, .13, -.36)), vec3(.19, .11, .12), .02) + crag - .03) * .6, ROCK) PUT((box(p - vec3(.2, .12, .4), vec3(.09, .05, .07), .02) + crag - .03) * .6, ROCK) PUT((box(p - vec3(-.5, .12, -.1), vec3(.06, .06, .08), .02) + crag - .03) * .6, ROCK)
  float hair = (noise(p * vec3(46., 15., 46.)) - .5) * .042 + (noise(p * vec3(95., 32., 95.)) - .5) * .018;
  // Legs, planted wide.
  vec3 hr = vec3(-.115, 1., .0), kr = vec3(-.31, .63, .15), fr = vec3(-.44, .2, .02), hl = vec3(.115, 1., 0), kl = vec3(.31, .62, .12), fl = vec3(.45, .2, -.06);
  PUT(min(leg(p, hr, kr, fr, -1.), leg(p, hl, kl, fl, 1.)), SKIN)
  boot(p, kr, fr, vec3(-.52, .135, .2), hair, o); boot(p, kl, fl, vec3(.57, .135, .1), hair, o);
  PUT(max(abs(leg(p, hl, kl, fl, 1.) - .006) - .007, abs(dot(p - mix(hl, kl, .72), normalize(kl - hl))) - .035), LEATHER) // the strap about his thigh
  // Fur about the loins, cut high at the sides, and a red sash with its ends hanging.
  float loin = egg(p - vec3(0, 1.0, .0), vec3(.215, .12, .165)); loin = smin(loin, egg(p - vec3(.02, .85, .135), vec3(.105, .2, .05)), .07); loin = smin(loin, egg(p - vec3(0, .86, -.13), vec3(.15, .2, .05)), .06);
  loin = smin(loin, min(egg(p - vec3(-.16, .92, .06), vec3(.09, .13, .12)), egg(p - vec3(.17, .91, .06), vec3(.09, .14, .12))), .05); PUT((loin + hair * 1.2 + .02 * abs(sin(p.x * 40. + p.y * 6.)) * smoothstep(.95, .7, p.y)) * .8, FUR)
  vec3 b = p - vec3(0, 1.1, .015); b.y += b.x * .12; float fold = .008 * sin(b.y * 130. + 5. * sin(b.x * 9.)); PUT((length(vec2(length(b.xz * vec2(.92, 1.18)) - .185, b.y * .52)) - .03 + fold) * .8, RED)
  vec3 tail = p - vec3(-.125, 1.02, .175); PUT((box(tail + vec3(tail.y * .2, 0, -.02 * sin(tail.y * 20.)), vec3(.03 - tail.y * .1, .1, .01), .008) + fold * .6) * .8, RED)
  PUT(drum((p - vec3(.02, 1.09, .197)).xzy, .042, .014, .008), GOLD) PUT(egg(p - vec3(.02, 1.09, .213), vec3(.018, .014, .008)), RED)
  PUT(box(p - vec3(-.055, .945, .215), vec3(.034, .062, .016), .01), LEATHER) PUT(max(abs(box(p - vec3(-.055, .945, .215), vec3(.034, .062, .018), .01)) - .005, .012 - abs(abs(p.y - .945) - .045)), GOLD)
  // A breastplate, blue steel, hammered to the shape of him.
  float chest = smin(egg(p - vec3(0, 1.4, .015), vec3(.235, .2, .16)), egg(p - vec3(0, 1.19, .025), vec3(.165, .17, .125)), .1); vec3 m = vec3(abs(p.x), p.yz);
  chest = smin(chest, egg(m - vec3(.095, 1.425, .115), vec3(.105, .085, .065)), .025); chest = smin(chest, egg(m - vec3(.045, 1.27, .125), vec3(.045, .036, .03)), .02); chest = smin(chest, egg(m - vec3(.043, 1.195, .122), vec3(.043, .036, .03)), .02);
  chest = smin(chest, egg(m - vec3(.14, 1.27, .06), vec3(.05, .12, .07)), .03); PUT(smax(chest, -(length(p - vec3(0, 1.6, .06)) - .115), .01), PLATE)
  PUT(ball(p, vec3(.02, 1.39, .19), .03), GOLD) PUT(ball(p, vec3(-.06, 1.44, .19), .02), GOLD) PUT(limb(p, vec3(.02, 1.39, .19), vec3(.14, 1.53, .12), .007, .007), GOLD)
  // Arms.
  vec3 sr = vec3(-.28, 1.49, 0), er = vec3(-.5, 1.24, -.05), sl = vec3(.28, 1.49, 0), el = vec3(.46, 1.21, -.02);
  float arms = min(smin(limb(p, sr, er, .078, .055), limb(p, er, HAND, .058, .036), .03), smin(limb(p, sl, el, .078, .055), limb(p, el, GUARD, .058, .036), .03));
  arms = smin(arms, min(egg(p - sr - vec3(-.02, -.01, .01), vec3(.095, .1, .09)), egg(p - sl - vec3(.02, -.01, .01), vec3(.095, .1, .09))), .02);
  arms = smin(arms, min(brawn(p, mix(sr, er, .25) + vec3(0, .01, .035), mix(sr, er, .9) + vec3(0, 0, .03), .052), brawn(p, mix(sl, el, .25) + vec3(0, .01, .035), mix(sl, el, .9) + vec3(0, 0, .03), .052)), .02);
  arms = smin(arms, min(brawn(p, er, mix(er, HAND, .65), .068), brawn(p, el, mix(el, GUARD, .65), .068)), .02);
  arms = smin(arms, limb(p, vec3(0, 1.5, .02), vec3(0, 1.7, .08), .078, .066), .05); PUT(arms, SKIN)
  vec3 c = along(p, mix(er, HAND, .3), HAND); float cuff = limb(p, mix(er, HAND, .3), mix(er, HAND, .88), .077, .052); PUT(max(cuff, max(-c.y, c.y - .2)), STEEL)
  PUT(ring(c, .076, .011), GOLD) PUT(ring(c - vec3(0, .1, 0), .068, .009), GOLD) PUT(ring(c - vec3(0, .2, 0), .057, .011), GOLD)
  // Sword, with his fingers closed about the grip.
  vec3 w = along(p, HAND, TIP); float len = length(TIP - HAND), wide_ = mix(.047, .027, clamp(w.y / len, 0., 1.)) * smoothstep(len, len - .13, w.y), groove = .004 * smoothstep(.012, .0, abs(w.x)) * smoothstep(len * .75, len * .6, w.y);
  PUT(max(max(abs(w.x) * .32 + abs(w.z) * 1.5 - wide_ * .42 + groove, w.y - len), .06 - w.y) * .6, BLADE)
  PUT(box(w - vec3(0, .066 + w.x * w.x * 1.2, 0), vec3(.105, .014, .02), .01) * .8, GOLD) PUT(limb(w, vec3(0, -.13, 0), vec3(0, .06, 0), .019, .02) + .002 * sin(w.y * 220.), LEATHER) PUT(egg(w - vec3(0, -.145, 0), vec3(.032, .026, .026)), GOLD)
  float fist = 1e3; for (int i = 0; i < 4; i++) fist = smin(fist, ring(w - vec3(0, .034 - .029 * float(i), 0), .03, .0165), .006); fist = smin(fist, limb(p, mix(er, HAND, .88), HAND, .036, .03), .02); PUT(fist, SKIN)
  // Head and helmet: long cheek guards, a brow band, a face in shadow.
  vec3 q = onHead(p); vec2 h = o; o = vec2(1e3, 0);
  float qx = abs(q.x); vec3 a_ = vec3(qx, q.yz);
  float skull = smin(egg(q - vec3(0, .0, .0), vec3(.104, .16, .122)), egg(q - vec3(0, -.128, .04), vec3(.07, .06, .07)), .04);
  skull = smin(skull, egg(q - vec3(0, -.1, .078), vec3(.046, .05, .05)), .03); skull = smin(skull, egg(q - vec3(0, -.168, .088), vec3(.03, .022, .024)), .03); // jaw and chin
  skull = smin(skull, egg(a_ - vec3(.056, -.056, .083), vec3(.024, .015, .024)), .025); // cheekbones
  skull = smin(skull, limb(a_, vec3(.008, .001, .124), vec3(.066, .012, .096), .013, .01), .014); // brow, drawn down in the middle
  skull = smax(skull, -egg(a_ - vec3(.034, -.024, .131), vec3(.023, .0135, .022)), .012);
  float eye = ball(a_, vec3(.034, -.024, .0985), .0195);
  float lid = max(ball(a_, vec3(.034, -.024, .0985), .0216), -max(max(-(q.y + .0305), q.y + .0205 - .14 * (qx - .034)), qx - .053)); skull = smin(skull, lid, .005);
  skull = smin(skull, limb(q, vec3(0, -.006, .125), vec3(0, -.058, .15), .0085, .0105), .014); skull = smin(skull, ball(q, vec3(0, -.063, .151), .0125), .008); skull = smin(skull, ball(a_, vec3(.0135, -.067, .14), .0085), .006); // nose
  skull = smax(skull, -egg(a_ - vec3(.0075, -.0765, .147), vec3(.0045, .005, .006)), .003);
  skull = smax(skull, -limb(a_, vec3(.022, -.07, .139), vec3(.037, -.108, .118), .0025, .002), .01);
  skull = smin(skull, limb(a_, vec3(.004, -.0965, .131), vec3(.027, -.103, .113), .0055, .002), .008); skull = smin(skull, limb(a_, vec3(0, -.1115, .127), vec3(.022, -.107, .114), .0065, .002), .008); // lips
  skull = smax(skull, -limb(a_, vec3(0, -.1035, .1365), vec3(.03, -.1065, .1165), .0022, .0012), .004);
  float jawline = smoothstep(-.105, -.13, q.y - .9 * max(qx - .03, 0.)), lipline = smoothstep(.0, .008, length(vec2(max(qx - .02, 0.), q.y + .104)) - .0125), whisker = lipline * max(jawline, smoothstep(-.08, -.088, q.y));
  PUT(skull - whisker * (.0015 + .005 * noise(q * vec3(190., 80., 190.))), SKIN) PUT(eye, EYE)
  float outer = helm(q), opening = max(smax(abs(q.x) - .09 + .03 * smoothstep(-.04, -.2, q.y), q.y - .03, .02), -q.z);
  float shell = smax(smax(max(outer, -(outer + .024)), -.215 - q.y - .35 * min(q.z, 0.), .015), -opening, .01); PUT(shell * .85, STEEL) PUT(max(max(abs(outer) - .009, abs(opening) - .011), -.21 - q.y) * .8, STEEL)
  PUT(max(max(abs(outer) - .01, abs(qx - .004) - .01), .05 - q.y) * .85, STEEL) PUT(limb(q, vec3(0, .23, 0), vec3(0, .255, 0), .016, .02), STEEL) PUT(max(max(abs(outer) - .013, abs(q.y - .045) - .009), -q.z - .02) * .85, GOLD) PUT(box(q - vec3(0, .052, .17), vec3(.014, .042, .012), .007), GOLD)
  // Wings: narrow, swept up and back from the temples.
  vec3 v = q; v.x = qx; PUT(drum((v - vec3(.148, .02, .0)).yxz, .03, .015, .008), GOLD) v -= vec3(.158, .0, -.005); v.xz *= rot(.6); float wing = 1e3;
  for (int i = 0; i < 6; i++) {
    float k = float(i), a = .2 + .1 * k, l = .44 - .052 * k; vec3 f = v - vec3(.012 * k, .004 * k, -.01 * k); f.x -= .55 * f.y * f.y; vec2 dir = vec2(sin(a), cos(a)); float s = clamp(dot(f.xy, dir) / l, 0., 1.), side = dot(f.xy, vec2(dir.y, -dir.x));
    f.z = f.z * 2.4 + .006 * smoothstep(.006, .0, abs(side)) + .003 * sin(s * 60. + abs(side) * 160.); wing = min(wing, length(vec3(f.xy - dir * l * s, f.z)) - .034 * pow(max(sin(3.1416 * (.2 + .8 * s)), 0.), .7) - .002);
  }
  PUT(wing * .5, WING) o.x *= HEAD; if (h.x < o.x) o = h;
  float locks = .03 * abs(sin(p.x * 34. + 6. * noise(p * 9.) + p.y * 9.)) + .016 * abs(sin(p.y * 40. + p.x * 30. + 7. * noise(p * 12.))); PUT((smin(egg(p - vec3(-.12, 1.67, -.02), vec3(.11, .14, .1)), egg(p - vec3(.02, 1.64, -.08), vec3(.17, .15, .09)), .05) + locks) * .6, HAIR)
  // The mantle: rolled about his neck, its folds running round, and slung over the sword arm.
  vec3 k = p - vec3(-.02, 1.535, .02); k.y -= k.x * .16; float R = length(k.xz * vec2(.86, 1.08)) - .175, t = atan(k.y, R), roll = length(vec2(R, k.y * 1.15)) - .06 - .013 * (1. - 1.6 * abs(sin(t * 2.5 + atan(k.x, k.z) * 1.3 + 2. * noise(p * 5.)))) - .012 * noise(p * 11.);
  vec3 g = p - vec3(-.3, 1.4, -.01); g.xy *= rot(-.35); float cape = egg(g, vec3(.15, .22, .165)); cape = abs(cape - .008) - .014; cape = smax(cape, -.1 - g.y - .05 * sin(atan(g.x, g.z) * 3.) + .02, .02) - .016 * (1. - 1.7 * abs(sin(g.y * 19. + g.x * 9. + 3. * noise(p * 6.)))); PUT(smin(roll, cape, .06) * .6, GREEN)
  PUT(egg(p - vec3(.16, 1.5, .15), vec3(.034, .034, .02)), GOLD) PUT(box(p - vec3(.165, 1.42, .16), vec3(.02, .06, .012), .008), LEATHER)
  // The cloak, blue within, blown to his left and torn along the hem.
  float fall = clamp((1.55 - p.y) / 1.2, 0., 1.); vec3 e = p - vec3(.42 * fall * fall, 0, -.05 - .17 * fall); float an = atan(e.x, -e.z), spread = mix(1.3, 1.2, fall) + .25 * fall * step(0., an);
  float rad = mix(.2, .5, pow(fall, .85)) + .34 * fall * smoothstep(.2, 1.3, an) + (.05 * sin(an * 6. + .6 + fall * 2.2) + .018 * sin(an * 14. + fall * 4.)) * fall, far = length(e.xz * vec2(.86, 1.12));
  float cloak = abs(far - rad) - .011; cloak = smax(cloak, (abs(an) - spread + .1 * noise(vec3(p.y * 9.))) * .3, .015); cloak = smax(cloak, p.y - 1.52, .03); cloak = smax(cloak, .36 + .16 * noise(vec3(an * 5., 1., 2.)) + .06 * noise(vec3(an * 19., 4., 2.)) - .14 * smoothstep(.2, -1., an) + .16 * smoothstep(.4, 1.3, an) - p.y, .01); PUT(cloak * .5, far > rad ? GREEN : BLUE)
  // Shield on the left arm, scabbard behind the thigh.
  vec3 s = onShield(p); float kd = plate(s.xy); PUT((max(kd, abs(s.z) - .014) - .005) * .7, SHIELD) PUT((length(vec2(kd + .008, s.z)) - .02) * .7, STEEL) PUT((length(vec2(kd + .062, s.z - .014)) - .008) * .7, STEEL)
  vec3 sa = vec3(.2, 1.02, .02), sb = vec3(.29, .5, -.06); PUT(limb(p, sa, sb, .032, .02), LEATHER) PUT(ring(along(p, mix(sa, sb, .3), sb), .029, .008), GOLD) PUT(ring(along(p, mix(sa, sb, .85), sb), .023, .008), GOLD)
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  float grain = noise(p * 40.);
  if (m == RIM) return Paint(vec3(.02), 0., .15);
  if (m == EARTH) return Paint(mix(mix(vec3(.13, .085, .05), vec3(.3, .22, .13), noise(p * 19.)), mix(vec3(.12, .17, .04), vec3(.3, .33, .1), grain), smoothstep(.5, .62, noise(p * 5. + 7.))), 0., .02);
  if (m == ROCK) return Paint(mix(vec3(.17, .165, .17), vec3(.42, .41, .39), smoothstep(.2, .9, n.y * .6 + grain * .5)), 0., .02);
  if (m == EYE) { vec3 q = onHead(p); vec2 e = vec2(abs(q.x) - .034 + .0015 * sign(q.x), q.y + .0255); float d = length(e); return Paint(mix(vec3(.015), mix(vec3(.13, .08, .05), vec3(.5, .46, .4), smoothstep(.0072, .0088, d)), smoothstep(.003, .0042, d)), 0., .9); }
  if (m == SKIN) {
    vec3 c = mix(vec3(.46, .235, .13), vec3(.6, .335, .2), noise(p * 16.)), q = onHead(p); if (q.y < -.24 || q.y > .1 || q.z < .03) return Paint(c, 0., .12);
    float x = abs(q.x), hairs = noise(q * vec3(210., 90., 210.));
    c = mix(c, vec3(.55, .2, .13), .4 * max(smoothstep(.03, .0, length(q - vec3(0, -.06, .15))), smoothstep(.03, .0, length(vec3(x, q.yz) - vec3(.055, -.06, .1))))); // weather
    float jawline = smoothstep(-.105, -.13, q.y - .9 * max(x - .03, 0.)), lip = length(vec2(max(x - .02, 0.), q.y + .104)) - .0125, beard = smoothstep(.0, .008, lip) * max(jawline, smoothstep(-.08, -.088, q.y));
    c = mix(c, vec3(.42, .17, .13), .7 * smoothstep(.002, -.002, lip + .004)); c = mix(c, mix(vec3(.03, .02, .016), vec3(.13, .085, .06), hairs), beard * .92);
    float brow = max(abs(q.y - .006 - .17 * (x - .03)) - .0065, abs(x - .038) - .029); c = mix(c, vec3(.04, .025, .02), smoothstep(.003, -.002, brow + .005 * hairs)); return Paint(c, 0., .16);
  }
  if (m == FUR) return Paint(mix(vec3(.1, .045, .025), vec3(.38, .19, .1), noise(p * vec3(60., 18., 60.))), 0., .02);
  if (m == STEEL) return Paint(mix(vec3(.26, .36, .5), vec3(.42, .52, .64), noise(p * 12.)), .95, .8);
  if (m == PLATE) return Paint(mix(vec3(.2, .28, .4), vec3(.38, .47, .6), noise(p * 14.)) * (.85 + .3 * grain), .85, .7);
  if (m == WING) return Paint(mix(vec3(.3, .27, .24), vec3(.62, .6, .55), noise(p * vec3(30., 9., 30.))), .15, .2);
  if (m == GOLD) return Paint(vec3(.78, .5, .16), .95, .7);
  if (m == BLUE) return Paint(mix(vec3(.03, .05, .13), vec3(.09, .15, .32), noise(p * 9.)), 0., .05);
  if (m == GREEN) return Paint(mix(vec3(.09, .2, .04), vec3(.26, .42, .1), noise(p * 8.) * .6 + .4 * clamp(n.y, 0., 1.)), 0., .06);
  if (m == RED) return Paint(vec3(.5, .035, .03), 0., .2);
  if (m == HAIR) return Paint(vec3(.035, .025, .03), 0., .4);
  if (m == LEATHER) return Paint(mix(vec3(.14, .06, .03), vec3(.26, .13, .06), grain), 0., .2);
  if (m == BOOT) return Paint(mix(vec3(.2, .1, .05), vec3(.36, .2, .1), noise(p * 24.)), 0., .1);
  if (m == BLADE) return Paint(vec3(.74, .78, .84), 1., 1.);
  vec3 s = onShield(p); if (s.z < 0.) return Paint(mix(vec3(.15, .08, .04), vec3(.27, .16, .08), noise(s * vec3(50., 6., 9.))), 0., .1);
  float k = plate(s.xy); if (k > -.06) return Paint(vec3(.34, .45, .6), .95, .8);
  // Signs down the middle, worn gold on red.
  float sign_ = min(abs(mod(s.y + abs(s.x) * 1.1, .13) - .065) - .013, abs(length(vec2(s.x, mod(s.y + .03, .13) - .065)) - .03) - .008); if (abs(s.x) < .085 && k < -.085 && sign_ < 0.) return Paint(vec3(.74, .47, .15) * (.75 + .5 * grain), .8, .5);
  return Paint(mix(vec3(.3, .02, .025), vec3(.5, .04, .04), noise(p * 13.)), 0., .35);
}
