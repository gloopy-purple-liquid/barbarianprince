// Anatomy and ground, shared by all who walk upright.
const float EARTH = 1., SKIN = 2., FUR = 3., STEEL = 4., PLATE = 5., GOLD = 6., BLUE = 7., GREEN = 8., RED = 9., HAIR = 10., SHIELD = 11., LEATHER = 12., BLADE = 13., WING = 14., RIM = 15., ROCK = 16., BOOT = 17., EYE = 18., CLOTH = 19., CLOTH2 = 20., MAIL = 21., WOOD = 22., BONE = 23.;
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
/** A face in units of a head: q.z is forward. The eyes are a shape of their own. */
float face(vec3 q, float beard, out float eye) {
  float qx = abs(q.x); vec3 a_ = vec3(qx, q.yz);
  float skull = smin(egg(q - vec3(0, .0, .0), vec3(.104, .16, .122)), egg(q - vec3(0, -.128, .04), vec3(.07, .06, .07)), .04);
  skull = smin(skull, egg(q - vec3(0, -.1, .078), vec3(.046, .05, .05)), .03); skull = smin(skull, egg(q - vec3(0, -.168, .088), vec3(.03, .022, .024)), .03); // jaw and chin
  skull = smin(skull, egg(a_ - vec3(.056, -.056, .083), vec3(.024, .015, .024)), .025); // cheekbones
  skull = smin(skull, limb(a_, vec3(.008, .001, .124), vec3(.066, .012, .096), .013, .01), .014); // brow, drawn down in the middle
  skull = smax(skull, -egg(a_ - vec3(.034, -.024, .131), vec3(.023, .0135, .022)), .012);
  eye = ball(a_, vec3(.034, -.024, .0985), .0195);
  float lid = max(ball(a_, vec3(.034, -.024, .0985), .0216), -max(max(-(q.y + .0305), q.y + .0205 - .14 * (qx - .034)), qx - .053)); skull = smin(skull, lid, .005);
  skull = smin(skull, limb(q, vec3(0, -.006, .125), vec3(0, -.058, .15), .0085, .0105), .014); skull = smin(skull, ball(q, vec3(0, -.063, .151), .0125), .008); skull = smin(skull, ball(a_, vec3(.0135, -.067, .14), .0085), .006); // nose
  skull = smax(skull, -egg(a_ - vec3(.0075, -.0765, .147), vec3(.0045, .005, .006)), .003);
  skull = smax(skull, -limb(a_, vec3(.022, -.07, .139), vec3(.037, -.108, .118), .0025, .002), .01);
  skull = smin(skull, limb(a_, vec3(.004, -.0965, .131), vec3(.027, -.103, .113), .0055, .002), .008); skull = smin(skull, limb(a_, vec3(0, -.1115, .127), vec3(.022, -.107, .114), .0065, .002), .008); // lips
  skull = smax(skull, -limb(a_, vec3(0, -.1035, .1365), vec3(.03, -.1065, .1165), .0022, .0012), .004);
  float jawline = smoothstep(-.105, -.13, q.y - .9 * max(qx - .03, 0.)), lipline = smoothstep(.0, .008, length(vec2(max(qx - .02, 0.), q.y + .104)) - .0125), whisker = lipline * max(jawline, smoothstep(-.08, -.088, q.y));
  return skull - beard * whisker * (.0015 + .005 * noise(q * vec3(190., 80., 190.)));
}
Paint eyePaint(vec3 q) { vec2 e = vec2(abs(q.x) - .034 + .0015 * sign(q.x), q.y + .0255); float d = length(e); return Paint(mix(vec3(.015), mix(vec3(.13, .08, .05), vec3(.5, .46, .4), smoothstep(.0072, .0088, d)), smoothstep(.003, .0042, d)), 0., .9); }
Paint facePaint(vec3 q, vec3 c, float whiskers, vec3 dark) {
    float x = abs(q.x), hairs = noise(q * vec3(210., 90., 210.));
    c = mix(c, vec3(.55, .2, .13), .4 * max(smoothstep(.03, .0, length(q - vec3(0, -.06, .15))), smoothstep(.03, .0, length(vec3(x, q.yz) - vec3(.055, -.06, .1))))); // weather
    float jawline = smoothstep(-.105, -.13, q.y - .9 * max(x - .03, 0.)), lip = length(vec2(max(x - .02, 0.), q.y + .104)) - .0125, hair = whiskers * smoothstep(.0, .008, lip) * max(jawline, smoothstep(-.08, -.088, q.y));
    c = mix(c, vec3(.42, .17, .13), .7 * smoothstep(.002, -.002, lip + .004)); c = mix(c, mix(dark, dark * 3. + .03, hairs), hair * .92);
    float brow = max(abs(q.y - .006 - .17 * (x - .03)) - .0065, abs(x - .038) - .029); c = mix(c, dark, smoothstep(.003, -.002, brow + .005 * hairs)); return Paint(c, 0., .16);
}
void ground(vec3 p, inout vec2 o) {
  // A round base with a black rim, and broken ground on it.
  PUT(drum(p - vec3(0, .045, 0), .67 - .5 * (p.y - .04), .045, .008) * .85, RIM)
  float rough = noise(p * 8.) * .05 + noise(p * 21.) * .022 + noise(p * 50.) * .008; PUT(smax(length(p.xz) - .625, abs(p.y - .06) - .03 - rough, .03) * .6, EARTH)
  float crag = abs(noise(p * 7. + 3.) - .5) * .09 + abs(noise(p * 17.) - .5) * .05; PUT((box((p - vec3(-.13, .13, -.36)), vec3(.19, .11, .12), .02) + crag - .03) * .6, ROCK) PUT((box(p - vec3(.2, .12, .4), vec3(.09, .05, .07), .02) + crag - .03) * .6, ROCK) PUT((box(p - vec3(-.5, .12, -.1), vec3(.06, .06, .08), .02) + crag - .03) * .6, ROCK)
}
Paint groundPaint(float m, vec3 p, vec3 n) {
  float grain = noise(p * 40.);
  if (m == RIM) return Paint(vec3(.02), 0., .15);
  if (m == EARTH) return Paint(mix(mix(vec3(.13, .085, .05), vec3(.3, .22, .13), noise(p * 19.)), mix(vec3(.12, .17, .04), vec3(.3, .33, .1), grain), smoothstep(.5, .62, noise(p * 5. + 7.))), 0., .02);
  return Paint(mix(vec3(.17, .165, .17), vec3(.42, .41, .39), smoothstep(.2, .9, n.y * .6 + grain * .5)), 0., .02);
}
/** Feathers fanned along a bent arm. v.x runs out from the shoulder. */
float pinion(vec3 v) {
  float d = 1e3; vec2 a = vec2(.24, .3), b = vec2(.62, .36);
  d = min(limb(v, vec3(0), vec3(a, 0), .045, .036), limb(v, vec3(a, 0), vec3(b, 0), .036, .018));
  for (int i = 0; i < 13; i++) {
    float k = float(i) / 12.; vec2 r = k < .4 ? a * k / .4 : mix(a, b, (k - .4) / .6); float an = mix(-.15, 1.25, k * k), len = mix(.36, .66, smoothstep(0., .8, k)) * (k > .9 ? .85 : 1.); vec2 dir = vec2(sin(an), -cos(an)); vec3 f = v - vec3(r, -.006 * float(i % 2)); float s = clamp(dot(f.xy, dir) / len, 0., 1.), side = dot(f.xy, vec2(dir.y, -dir.x));
    f.z = f.z * 2.6 + .004 * sin(s * 70. + abs(side) * 120.); d = min(d, length(vec3(f.xy - dir * len * s, f.z)) - .044 * pow(max(sin(3.1416 * (.28 + .7 * s)), 0.), .6));
    if (i < 9) { len *= .45; s = clamp(dot(f.xy, dir) / len, 0., 1.); d = min(d, length(vec3(f.xy - dir * len * s, f.z - .035)) - .04 * pow(max(sin(3.1416 * (.28 + .7 * s)), 0.), .6)); }
  }
  return d;
}
