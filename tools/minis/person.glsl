// Everyone else on two legs. KIND picks the build, the clothes, the head and what is in hand.
// 1 guard  2 bandit  3 peasant  4 swordswoman  5 dwarf  6 elf  7 halfling  8 goblin  9 orc  10 troll  11 giant  12 monk  13 priest  14 wizard  15 witch  16 ghost  17 stone guardian  18 harpy  19 hawkman  20 reaver
#define IS(a) (KIND == a)
const bool ROBED = IS(12) || IS(13) || IS(14) || IS(15) || IS(16), WOMAN = IS(4) || IS(15) || IS(18), WINGED = IS(18) || IS(19), BRUTE = IS(10) || IS(11), GREENSKIN = IS(8) || IS(9) || IS(10);
const float TALL = IS(5) ? .7 : IS(7) ? .62 : IS(8) ? .74 : IS(9) ? .96 : WOMAN ? .95 : IS(6) ? 1.02 : 1., WIDE = IS(5) ? 1.02 : IS(7) ? .74 : IS(8) ? .74 : IS(9) ? 1.12 : BRUTE ? 1.22 : IS(17) ? 1.16 : WOMAN ? .84 : IS(6) ? .86 : .98;
const float HEAD = IS(5) ? .74 : IS(7) ? .72 : IS(8) ? .82 : BRUTE ? .66 : WOMAN ? .68 : .72, STOOP = IS(8) ? .1 : IS(9) ? .08 : IS(10) ? .13 : IS(11) ? .05 : IS(15) ? .08 : .02;
const vec3 HR = vec3(-.56, 1.36, .3), HL = vec3(.44, 1.12, .3);
vec3 stand(vec3 p) { p.y = (p.y - .1) / TALL + .1; p.xz /= WIDE; p.z -= STOOP * smoothstep(.9, 1.7, p.y); return p; }
vec3 onHead(vec3 p) { float y = IS(10) ? 1.68 : 1.775; p -= vec3(0, (y - .1) * TALL + .1, (.05 + STOOP * .95) * WIDE); p.xz *= rot(.16); p.yz *= rot(BRUTE ? -.02 : .06); return p / HEAD; }
float helm_(vec3 q) { return max(egg(q - vec3(0, .035, 0), vec3(.142, .19, .158)), .03 - q.y); }
float blade(vec3 w, float len, float wide_) { float k = mix(wide_, wide_ * .6, clamp(w.y / len, 0., 1.)) * smoothstep(len, len - .12, w.y); return max(max(abs(w.x) * .32 + abs(w.z) * 1.5 - k * .42, w.y - len), .05 - w.y) * .6; }
void hold(vec3 p, inout vec2 o) { // the thing in the right hand; w runs along it
  vec3 up = IS(2) || IS(4) || IS(6) ? vec3(-.75, .9, .15) : IS(5) || IS(20) || IS(9) ? vec3(-.5, 1., .1) : IS(12) || IS(13) || IS(14) || IS(15) || IS(3) || IS(19) || IS(17) ? vec3(-.06, 1., .04) : vec3(-.6, .95, .05);
  vec3 w = along(p, HR, HR + normalize(up)); float grip = 1e3;
  if (IS(1) || IS(2) || IS(4) || IS(6) || IS(8) || IS(16)) {
    if (!IS(16)) { PUT(blade(w, IS(8) ? .48 : .74, .046), BLADE) PUT(box(w - vec3(0, .062, 0), vec3(.095, .013, .02), .01) * .8, GOLD) PUT(limb(w, vec3(0, -.12, 0), vec3(0, .05, 0), .018, .02), LEATHER) PUT(ball(w, vec3(0, -.135, 0), .028), GOLD) }
  } else if (IS(5) || IS(9) || IS(20)) { // an axe
    PUT(limb(w, vec3(0, -.3, 0), vec3(0, .52, 0), .019, .017), WOOD) vec3 a = w - vec3(0, .42, 0); a.x = abs(a.x); float r = length(a.xy - vec2(-.02, 0)); float bit = max(max(r - .21, abs(a.y) - .035 - a.x * .62), abs(a.z) - .024 * (1. - a.x * 3.8)); PUT(bit * .7, BLADE) PUT(box(w - vec3(0, .42, 0), vec3(.03, .05, .03), .01), STEEL)
  } else if (BRUTE) { // a tree of a club
    PUT((limb(w, vec3(0, -.12, 0), vec3(0, .5, 0), .032, .085) - .03 * noise(w * vec3(14., 6., 14.))) * .7, WOOD) for (int i = 0; i < 3; i++) { float a = float(i) * 2.1; vec3 n = vec3(cos(a), 0, sin(a)); PUT(limb(w, vec3(0, .4 + .09 * float(i), 0) + n * .06, vec3(0, .42 + .09 * float(i), 0) + n * .15, .02, .004), BONE) }
  } else if (IS(3)) { // a pitchfork
    PUT(limb(w, vec3(0, -.85, 0), vec3(0, .5, 0), .016, .015), WOOD) vec3 a = w - vec3(0, .5, 0); PUT(limb(a, vec3(-.075, .02, 0), vec3(.075, .02, 0), .011, .011), STEEL) for (int i = -1; i < 2; i++) PUT(limb(a, vec3(.075 * float(i), .02, 0), vec3(.08 * float(i), .27, .02), .011, .004), STEEL)
  } else if (IS(19) || IS(17)) { // a spear
    PUT(limb(w, vec3(0, -.9, 0), vec3(0, .6, 0), .016, .015), WOOD) PUT(blade(w - vec3(0, .54, 0), .25, .05), BLADE)
  } else if (!IS(18)) { // a staff, each with its own head
    PUT(limb(w, vec3(0, -1.2, 0), vec3(0, .48, 0), .021, .018) - .006 * noise(w * vec3(20., 8., 20.)), WOOD)
    if (IS(13)) { PUT(length(vec2(length(w.xy - vec2(0, .57)) - .075, w.z)) - .014, GOLD) PUT(ball(w, vec3(0, .57, 0), .03), RED) }
    if (IS(14)) { PUT(ball(w, vec3(0, .56, 0), .055), SHIELD) for (int i = 0; i < 3; i++) { float a = float(i) * 2.1; PUT(limb(w, vec3(0, .46, 0), vec3(cos(a) * .06, .56, sin(a) * .06), .016, .008), WOOD) } }
    if (IS(15)) { PUT(egg(w - vec3(0, .55, 0), vec3(.055, .065, .06)), BONE) PUT(min(ball(w, vec3(-.022, .55, .052), .016), ball(w, vec3(.022, .55, .052), .016)), HAIR) }
  }
}
vec3 onShield(vec3 p) { p -= vec3(.42, 1.1, .4); p.xz *= rot(-.3); p.yz *= rot(.08); return p; }
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0); float all = length(p - vec3(-.05, 1., 0)) - 1.6; if (all > .3) return vec2(all, 0);
  ground(p, o); vec2 g = o; o = vec2(1e3, 0); vec3 w = p; p = stand(p); float squash = min(TALL, WIDE);
  float hair = (noise(p * vec3(46., 15., 46.)) - .5) * .042 + (noise(p * vec3(95., 32., 95.)) - .5) * .018, fold = sin(atan(p.x, p.z) * 9. + p.y * 3. + 2. * noise(p * 4.));
  vec3 m = vec3(abs(p.x), p.yz);
  if (!ROBED) {
    vec3 hr = vec3(-.105, 1., 0), kr = vec3(-.24, .61, .15), fr = vec3(-.33, .2, .03), hl = vec3(.105, 1., 0), kl = vec3(.25, .6, .08), fl = vec3(.35, .2, -.1); float legs = min(leg(p, hr, kr, fr, -1.), leg(p, hl, kl, fl, 1.));
    if (BRUTE) legs -= .02;
    if (BRUTE || WINGED || IS(7)) {
      PUT(legs, SKIN)
      if (WINGED) { for (int k = 0; k < 2; k++) { vec3 f = k == 0 ? fr : fl; for (int i = -1; i < 2; i++) { vec3 e = f + vec3(.09 * float(i), -.075, .14 - .03 * abs(float(i))); PUT(limb(p, f + vec3(0, -.02, 0), e, .036, .024), SKIN) PUT(limb(p, e, e + vec3(.01 * float(i), -.02, .055), .018, .003), HAIR) } } }
      else { PUT(smin(egg(p - fr - vec3(-.02, -.05, .07), vec3(.07, .055, .13)), egg(p - fl - vec3(.02, -.05, .07), vec3(.07, .055, .13)), .01) + (IS(7) ? hair * .6 : 0.), IS(7) ? FUR : SKIN) }
    } else { PUT(legs - .014 - .004 * fold, IS(17) ? SKIN : CLOTH2) boot(p, kr, fr, vec3(-.4, .135, .2), hair, o); boot(p, kl, fl, vec3(.45, .135, .06), hair, o); }
  }
  // Body
  float chest = smin(egg(p - vec3(0, 1.39, .01), vec3(.225, .19, .15)), egg(p - vec3(0, 1.16, .02), vec3(WOMAN ? .15 : .175, .17, .13)), .1); chest = smin(chest, egg(m - vec3(.085, 1.4, .1), vec3(.095, .08, .06) * (WOMAN ? 1.05 : 1.)), .035);
  if (BRUTE) chest = smin(chest, egg(p - vec3(0, 1.16, .07), vec3(.21, .19, .17)), .08);
  if (ROBED) {
    float f = clamp((1.15 - p.y) / 1.05, 0., 1.), R = mix(.17, .36, pow(f, .9)) + .022 * f * fold + .01 * f * sin(atan(p.x, p.z) * 21.), hem = IS(16) ? .24 + .22 * noise(vec3(atan(p.x, p.z) * 4., 1., 1.)) + .08 * noise(vec3(atan(p.x, p.z) * 15., 3., 1.)) : .115; float skirt = max(length(p.xz * vec2(.92, 1.06)) - R, max(p.y - 1.17, hem - p.y)) * .7;
    if (IS(16)) skirt = max(skirt, -(length(p.xz * vec2(.92, 1.06)) - R + .03)) ; PUT(smin(chest - .012, skirt, .08) + .003 * fold, CLOTH) if (!IS(16)) { PUT(limb(p, vec3(.05, 1.08, .17), vec3(.08, .62, .27), .012, .014), GOLD) }
  } else if (BRUTE || IS(18)) { chest = smin(chest, limb(p, vec3(0, 1.02, 0), vec3(0, 1.2, 0), .16, .16), .06); if (IS(18)) { PUT((chest - .012 + hair) * .8, FUR) } else { PUT(chest, SKIN) } float k = smin(egg(p - vec3(0, .97, 0), vec3(.215, .14, .18)), egg(p - vec3(0, .84, .11), vec3(.13, .17, .06)), .07); PUT((k - .015 + hair * 1.3) * .8, FUR) if (!IS(18)) { float strap = max(abs(chest - .012) - .01, abs(dot(p - vec3(0, 1.35, 0), normalize(vec3(.65, .76, 0)))) - .035); PUT(strap, LEATHER) } }
  else {
    float f = clamp((1.12 - p.y) / .4, 0., 1.), R = .165 + .11 * f + .014 * f * fold, skirt = max(length(p.xz * vec2(.92, 1.1)) - R, max(p.y - 1.12, .74 + .012 * fold - p.y)) * .8; PUT(smin(chest, skirt, .06) - .008, IS(17) ? SKIN : CLOTH)
    if (IS(1) || IS(9) || IS(20) || IS(5)) { float a = max(chest - .02, 1.06 - p.y), row = p.y * 30., sc = length(vec2(fract(atan(p.x, p.z) * 7. + .5 * mod(floor(row), 2.)) - .5, fract(row) - .75)); PUT(a + .006 * smoothstep(.35, .6, sc), MAIL) }
    if (IS(1)) { float a = max(chest - .03, abs(p.x) - .115); PUT(max(a, .95 - p.y), CLOTH) PUT(max(max(abs(p.x) - .112, abs(length(p.xz * vec2(.92, 1.1)) - .2 - .07 * f) - .012), max(p.y - 1.1, .68 - p.y)) * .8, CLOTH) }
    if (IS(2) || IS(4) || IS(6) || IS(19)) { PUT(max(chest - .018, 1.08 - p.y) + .003 * step(.5, fract(p.y * 14.)), LEATHER) }
  }
  vec3 b = p - vec3(0, 1.08, .012); if (!IS(16) && !BRUTE && !IS(18)) { PUT(length(vec2(length(b.xz * vec2(.93, 1.12)) - .183, b.y * .6)) - .022, LEATHER) PUT(box(b - vec3(0, 0, .185), vec3(.034, .034, .012), .008), GOLD) PUT(box(b - vec3(.13, -.05, .14), vec3(.04, .05, .03), .015), LEATHER) }
  // Arms
  vec3 sr = vec3(-.255, 1.48, 0), er = vec3(-.48, 1.25, .08), sl = vec3(.255, 1.48, 0), el = vec3(.46, 1.23, .06), hl2 = IS(12) || IS(14) || IS(15) || IS(16) || IS(18) || IS(13) ? vec3(.62, 1.42, .3) : HL, hr2 = HR; if (IS(18) || IS(16)) { hr2 = vec3(-.62, 1.4, .34); }
  float arms = min(smin(limb(p, sr, er, .072, .052), limb(p, er, hr2, .054, .034), .03), smin(limb(p, sl, el, .072, .052), limb(p, el, hl2, .054, .034), .03));
  arms = smin(arms, min(ball(p, sr, .092), ball(p, sl, .092)), .03); arms = smin(arms, min(brawn(p, mix(sr, er, .25) + vec3(0, .01, .03), mix(sr, er, .9) + vec3(0, 0, .03), .05), brawn(p, mix(sl, el, .25) + vec3(0, .01, .03), mix(sl, el, .9) + vec3(0, 0, .03), .05)), .02); arms = smin(arms, min(brawn(p, er, mix(er, hr2, .65), .062), brawn(p, el, mix(el, hl2, .65), .062)), .02); if (BRUTE) arms -= .022;
  float neck = limb(p, vec3(0, 1.48, .01), vec3(0, 1.7, .05), .078, .064); PUT(smin(arms, neck, .04), SKIN)
  if (!BRUTE && !IS(18) && !IS(17)) {
    if (ROBED) { vec3 c = along(p, er, hr2), e = along(p, el, hl2); float s1 = max(limb(c, vec3(0), vec3(0, .24, 0), .075, .13), c.y - .2), s2 = max(limb(e, vec3(0), vec3(0, .24, 0), .075, .13), e.y - .2); s1 = max(s1, -max(limb(c, vec3(0), vec3(0, .24, 0), .05, .115), .1 - c.y)); s2 = max(s2, -max(limb(e, vec3(0), vec3(0, .24, 0), .05, .115), .1 - e.y)); PUT(smin(min(s1, s2), min(limb(p, sr, er, .1, .078), limb(p, sl, el, .1, .078)), .03) + .004 * fold, CLOTH) }
    else { float s = min(limb(p, sr, er, .098, .072), limb(p, sl, el, .098, .072)) + .005 * sin(p.y * 60. + p.x * 30.); PUT(max(s, 0. * p.x), IS(1) || IS(9) ? MAIL : CLOTH) vec3 c = along(p, mix(er, hr2, .35), hr2), e = along(p, mix(el, hl2, .35), hl2); PUT(min(max(limb(c, vec3(0), vec3(0, .15, 0), .064, .05), max(-c.y, c.y - .13)), max(limb(e, vec3(0), vec3(0, .15, 0), .064, .05), max(-e.y, e.y - .13))), IS(1) || IS(20) ? STEEL : LEATHER) }
  }
  if (IS(18) || IS(16)) { for (int k = 0; k < 2; k++) { vec3 h = k == 0 ? hr2 : hl2; for (int i = -1; i < 3; i++) { vec3 e = h + vec3(.03 * float(i) - .01, .05 - .012 * abs(float(i)), .06), t = e + vec3(.012 * float(i), .005, .06); PUT(limb(p, h, e, .018, .013), IS(16) ? BONE : SKIN) PUT(limb(p, e, t, .013, .003), IS(16) ? BONE : HAIR) } } }
  else { vec3 up = along(p, hr2, hr2 + vec3(-.4, 1., .05)); float fist = 1e3; for (int i = 0; i < 4; i++) fist = smin(fist, ring(up - vec3(0, .034 - .029 * float(i), 0), .03, .0165), .006); PUT(smin(fist, ball(p, hr2, .034), .02), SKIN) PUT(smin(egg(p - hl2, vec3(.042, .05, .042)), limb(p, hl2, hl2 + vec3(.03, .05, .06), .016, .012), .02), SKIN) hold(p, o); }
  // Shields
  if (IS(1) || IS(17)) { vec3 s = onShield(p); s.z += s.x * s.x * .9; float k = max(length(vec2(abs(s.x) + .32, max(-s.y - .02, 0.) * .98)) - .55, s.y - .27); PUT(max(k, abs(s.z) - .014) * .75 - .005, SHIELD) PUT((length(vec2(k + .004, s.z)) - .017) * .75, STEEL) }
  if (IS(9) || IS(20) || IS(5)) { vec3 s = onShield(p); float r = length(s.xy); s.z += r * r * .5; PUT(max(r - .27, abs(s.z) - .015) * .8, SHIELD) PUT((length(vec2(r - .265, s.z)) - .019) * .8, STEEL) PUT(egg(s - vec3(0, 0, .02), vec3(.07, .07, .05)) * .8, STEEL) }
  // Wings
  if (WINGED) { vec3 v = m - vec3(.09, 1.42, -.15); v.xz *= rot(-.35); PUT(pinion(v) * .55, WING) }
  // Capes
  if (IS(1) || IS(4) || IS(13) || IS(6)) { float f = clamp((1.5 - p.y) / 1.2, 0., 1.); vec3 e = p - vec3(.1 * f * f, 0, -.05 - .13 * f); float an = atan(e.x, -e.z), rad = mix(.2, .4, pow(f, .85)) + .035 * f * sin(an * 7. + f * 2.), far = length(e.xz * vec2(.86, 1.12)); float c = smax(smax(abs(far - rad) - .011, (abs(an) - 1.25) * .3, .015), max(p.y - 1.49, .34 + .03 * fold - p.y), .02); PUT(c * .55, RED) PUT(length(vec2(length((p - vec3(0, 1.5, .01)).xz * vec2(.86, 1.05)) - .16, p.y - 1.51)) - .038, RED) }
  o.x *= squash; if (g.x < o.x) o = g;
  // Head
  g = o; o = vec2(1e3, 0); vec3 q = onHead(w); float qx = abs(q.x), eye;
  if (IS(16)) { float hood = egg(q - vec3(0, .02, -.02), vec3(.165, .21, .19)), hole = egg(q - vec3(0, -.03, .15), vec3(.098, .135, .12)); PUT((smin(smax(hood, -hole, .02), egg(q - vec3(0, -.24, -.02), vec3(.24, .1, .18)), .08) + .006 * sin(q.y * 50. + q.x * 20.)) * .8, CLOTH) PUT(egg(q - vec3(0, -.02, .03), vec3(.09, .13, .1)), HAIR) PUT(min(ball(q, vec3(-.034, -.01, .125), .013), ball(q, vec3(.034, -.01, .125), .013)), EYE) }
  else {
    float beard = IS(5) || IS(11) || IS(14) || IS(20) ? 1. : 0., f = face(q, beard, eye);
    if (GREENSKIN) { f = smin(f, smin(egg(q - vec3(0, -.05, .165), vec3(.026, .03, .035)), egg(q - vec3(0, -.13, .08), vec3(.085, .055, .075)), .03), .03); PUT(min(limb(vec3(qx, q.yz), vec3(.03, -.115, .14), vec3(.036, -.07, .155), .009, .002), 1e3), BONE) }
    if (GREENSKIN || IS(6)) f = smin(f, max(limb(vec3(qx, q.yz), vec3(.1, -.01, .0), vec3(IS(8) ? .27 : IS(6) ? .15 : .2, .07, -.05), .03, .004), -limb(vec3(qx, q.yz), vec3(.11, .0, .022), vec3(IS(8) ? .24 : .17, .06, -.02), .016, .002)), .015); else f = smin(f, egg(vec3(qx, q.yz) - vec3(.108, -.03, .005), vec3(.014, .034, .022)), .01);
    PUT(f, SKIN) PUT(eye, EYE)
    float cap = max(egg(q - vec3(0, .02, -.012), vec3(.12, .17, .138)), -(q.y - .05 - .42 * max(q.z, -.12))); float strands = .008 * sin(atan(q.x, q.z) * 40. + 4. * noise(q * 12.));
    if (IS(1) || IS(5) || IS(9)) { float d = helm_(q); PUT(d, STEEL) PUT(max(abs(egg(q - vec3(0, .035, 0), vec3(.142, .19, .158))) - .011, abs(q.y - .04) - .014) * .85, IS(1) ? GOLD : STEEL) PUT(box(q - vec3(0, -.015, .162), vec3(.012, .055, .008), .006), STEEL) if (IS(5)) { PUT(limb(vec3(qx, q.yz), vec3(.13, .08, 0), vec3(.24, .2, .02), .034, .004), BONE) } if (IS(1)) PUT(max(egg(q - vec3(0, -.04, -.03), vec3(.14, .19, .13)), -egg(q - vec3(0, -.05, .1), vec3(.095, .16, .12))) * .8, MAIL) }
    else if (IS(20)) { PUT(max(egg(q - vec3(0, .03, 0), vec3(.14, .175, .152)), -(q.y - .045)) + .004 * sin(q.y * 90.), RED) }
    else if (IS(12)) { PUT((smax(egg(q - vec3(0, .01, -.02), vec3(.155, .2, .18)), -egg(q - vec3(0, -.03, .13), vec3(.1, .15, .12)), .015) + .004 * sin(q.y * 60.)) * .8, CLOTH) }
    else if (IS(14) || IS(15)) { float r = length(q.xz), y = q.y - .07; vec3 c = q; c.x -= .1 * smoothstep(.1, .5, y) * y; PUT(max(length(c.xz) - mix(.135, .008, clamp(y / .46, 0., 1.)), max(-y, y - .46)) * .8 + .004 * sin(q.y * 70.), CLOTH) PUT((max(r - (IS(14) ? .25 : .24), abs(q.y - .075 - .1 * r * sin(atan(q.x, q.z) * 2.)) - .01)) * .7, CLOTH) PUT((smin(cap, egg(q - vec3(0, -.14, -.07), vec3(.13, .2, .07)), .04) + strands) * .8, HAIR) }
    else if (IS(3)) { PUT(max(egg(q - vec3(0, .035, 0), vec3(.14, .155, .155)), -(q.y - .05)), CLOTH2) PUT((max(length(q.xz) - .23, abs(q.y - .06 + length(q.xz) * .12) - .011)) * .8 + .002 * sin(length(q.xz) * 200.), BONE) }
    else if (!IS(10) && !IS(8) && !IS(17)) { PUT((cap + strands) * .8, HAIR) if (WOMAN || IS(6) || IS(11) || IS(19)) PUT((smin(egg(q - vec3(0, -.12, -.09), vec3(.135, .23, .075)), egg(q - vec3(0, -.3, -.13), vec3(.12, .14, .05)), .05) + strands * 1.4) * .8, HAIR) }
    if (IS(13)) { PUT(max(egg(q - vec3(0, .1, 0), vec3(.125, .26, .13)), -(q.y - .06)), CLOTH2) PUT(max(egg(q - vec3(0, .1, 0), vec3(.131, .27, .136)), max(abs(q.y - .08) - .02, 0.)), GOLD) }
    if (IS(5) || IS(14) || IS(11)) { float l = IS(5) ? .36 : IS(14) ? .4 : .24; vec3 c = q - vec3(0, -.13, .08); float k = clamp(-c.y / l, 0., 1.); PUT((length(vec3(c.x * mix(1., .9, k), c.y + l * k, (c.z - .06 * k) * 1.5)) - mix(.078, .012, k) + .012 * sin(c.x * 110. + 5. * noise(q * 10.) + c.y * 8.)) * .6, IS(14) ? WING : HAIR) }
  }
  o.x *= HEAD; if (g.x < o.x) o = g;
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  if (m == RIM || m == EARTH || m == ROCK) return groundPaint(m, p, n);
  float grain = noise(p * 40.), soft = noise(p * 9.);
  vec3 skin = GREENSKIN ? (IS(10) ? vec3(.15, .18, .12) : IS(9) ? vec3(.12, .18, .07) : vec3(.17, .24, .06)) : WOMAN && !IS(15) ? vec3(.62, .36, .23) : IS(6) ? vec3(.66, .43, .3) : IS(19) ? vec3(.46, .27, .14) : vec3(.56, .31, .19), dark = IS(5) ? vec3(.22, .075, .025) : IS(6) ? vec3(.42, .27, .09) : IS(4) ? vec3(.24, .08, .03) : IS(14) || IS(15) ? vec3(.3, .29, .28) : IS(11) ? vec3(.17, .08, .03) : vec3(.045, .028, .02);
  if (IS(16)) { if (m == EYE) return Paint(vec3(1.6, 2.2, 1.9), 0., 0.); if (m == HAIR) return Paint(vec3(.01, .02, .025), 0., 0.); if (m == BONE) return Paint(vec3(.5, .56, .48), 0., .1); return Paint(mix(vec3(.2, .3, .32), vec3(.52, .64, .64), soft * .6 + .4 * clamp(p.y - .4, 0., 1.)), 0., .1); }
  if (IS(17)) return Paint(mix(vec3(.2, .2, .19), vec3(.46, .45, .41), noise(p * 26.) * .6 + .4 * soft) * (m == EYE ? .3 : 1.), 0., .05);
  if (m == EYE) return eyePaint(onHead(p));
  if (m == SKIN) { vec3 c = skin * (.82 + .36 * noise(p * 16.)), q = onHead(p); if (q.y < -.24 || q.y > .1 || q.z < .03 || length(q) > .4) return Paint(c, 0., .12); return facePaint(q, c, IS(5) || IS(11) || IS(14) || IS(20) ? 1. : WOMAN || IS(6) || IS(7) || GREENSKIN ? 0. : .35, dark); }
  if (m == CLOTH) { vec3 c = IS(1) ? vec3(.3, .05, .3) : IS(2) ? vec3(.2, .2, .09) : IS(3) ? vec3(.42, .33, .2) : IS(4) ? vec3(.1, .26, .3) : IS(5) ? vec3(.1, .16, .34) : IS(6) ? vec3(.13, .3, .1) : IS(7) ? vec3(.42, .27, .08) : IS(8) ? vec3(.26, .16, .08) : IS(9) ? vec3(.2, .13, .09) : IS(12) ? vec3(.24, .14, .07) : IS(13) ? vec3(.68, .62, .5) : IS(14) ? vec3(.08, .1, .36) : IS(15) ? vec3(.09, .07, .11) : IS(19) ? vec3(.36, .24, .1) : vec3(.12, .1, .1); c = mix(vec3(dot(c, vec3(.33))), c, .85) * .5; return Paint(c * (.7 + .5 * soft + .25 * clamp(n.y, 0., 1.)), 0., .04); }
  if (m == CLOTH2) { vec3 c = IS(1) ? vec3(.1, .09, .12) : IS(13) ? vec3(.62, .55, .42) : IS(3) ? vec3(.26, .18, .1) : IS(6) ? vec3(.24, .2, .1) : vec3(.17, .13, .09); return Paint(c * .7 * (.75 + .5 * soft), 0., .04); }
  if (m == RED) { vec3 c = IS(1) ? vec3(.17, .03, .2) : IS(4) ? vec3(.36, .05, .04) : IS(6) ? vec3(.08, .2, .09) : IS(13) ? vec3(.5, .07, .05) : vec3(.42, .04, .04); return Paint(c * .6 * (.75 + .5 * soft), 0., .05); }
  if (m == HAIR) return Paint(dark * (.7 + .7 * noise(p * vec3(60., 12., 60.))), 0., .3);
  if (m == FUR) return Paint(IS(18) ? mix(vec3(.13, .07, .08), vec3(.36, .22, .2), noise(p * vec3(50., 16., 50.))) : mix(vec3(.12, .06, .03), vec3(.36, .22, .12), noise(p * vec3(60., 18., 60.))), 0., .02);
  if (m == STEEL) return Paint(mix(vec3(.34, .37, .42), vec3(.52, .56, .62), noise(p * 12.)), .95, .7);
  if (m == MAIL) return Paint(IS(9) || IS(20) ? vec3(.24, .23, .24) : vec3(.38, .4, .45), .85, .5);
  if (m == GOLD) return Paint(vec3(.78, .5, .16), .95, .7);
  if (m == LEATHER) return Paint(mix(vec3(.14, .07, .035), vec3(.29, .16, .08), grain), 0., .15);
  if (m == BOOT) return Paint(mix(vec3(.13, .075, .04), vec3(.26, .15, .08), noise(p * 24.)), 0., .1);
  if (m == WOOD) return Paint(mix(vec3(.17, .09, .04), vec3(.36, .22, .11), noise(p * vec3(50., 7., 50.))), 0., .08);
  if (m == BONE) return Paint(IS(3) ? vec3(.62, .48, .22) : vec3(.72, .66, .5), 0., .2);
  if (m == WING) return Paint(IS(14) ? vec3(.62, .6, .56) : IS(18) ? mix(vec3(.16, .09, .1), vec3(.42, .27, .25), noise(p * vec3(26., 8., 26.))) : mix(vec3(.24, .14, .07), vec3(.6, .46, .3), noise(p * vec3(26., 8., 26.))), 0., .1);
  if (m == SHIELD) {
    if (IS(14)) return Paint(vec3(.12, .5, .95), .2, 1.);
    vec3 s = onShield(stand(p)); if (n.z < -.2) return Paint(vec3(.2, .12, .06), 0., .1);
    if (IS(1)) { float k = min(abs(s.x) - .035, abs(s.y - .08) - .035); if (k < 0.) return Paint(vec3(.8, .55, .18), .8, .6); return Paint(vec3(.12, .025, .15) * (.8 + .4 * grain), 0., .3); } // the usurpers' colours
    float a = atan(s.x, s.y); vec3 c = IS(5) ? vec3(.05, .09, .22) : IS(20) ? vec3(.25, .03, .025) : vec3(.12, .09, .06); return Paint(mix(c, vec3(.3, .2, .12), step(0., sin(a * 4.))) * (.7 + .6 * grain), 0., .15);
  }
  return Paint(vec3(.7, .74, .8), 1., .9);
}
