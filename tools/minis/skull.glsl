// What is left of a prince who loses. Measured after a real skull: the eyes sit halfway down, and the jaw is as deep as the brow is high.
#define GRIM
const float SKULL = 1., TEETH = 3.;
vec3 head(vec3 p) { p.y -= .95; p.yz *= rot(.06); return p; }
vec3 jawed(vec3 p) { p -= vec3(0, -.1, -.13); p.yz *= rot(.075); return p + vec3(0, -.1, -.13); }
float orbit(vec3 q) { vec3 e = q - vec3(.188, -.05, .5); e.x -= .22 * min(e.z, 0.); e.xy *= rot(.2); e.x -= .1 * e.y; vec2 k = abs(e.xy / vec2(.133, .117)); return (pow(pow(k.x, 2.6) + pow(k.y, 2.6), 1. / 2.6) - 1.) * .117 + .22 * max(-e.z - .02, 0.) + .8 * max(-e.z - .3, 0.); }
float nostril(vec3 q) { vec2 n = q.xy - vec2(0, -.25); return min(limb(vec3(n, 0), vec3(.0, .1, 0), vec3(.034, -.028, 0), .022, .046), length(n - vec2(.036, -.036)) - .044); }
/** Where tooth i stands on its arch, and which way it faces. Seven on each side. */
float turn_(int i) { return i == 0 ? .143 : i == 1 ? .395 : i == 2 ? .62 : i == 3 ? .83 : i == 4 ? 1.01 : i == 5 ? 1.21 : 1.43; }
float broad(int i) { return i == 0 ? .0285 : i == 1 ? .023 : i == 2 ? .026 : i < 5 ? .0245 : .033; }
float tooth(vec3 q, int i, float gum, float len, float slim, float up) {
  float a = turn_(i), w = broad(i) * slim; vec3 t = q - vec3(.2 * slim * sin(a), gum, .16 + .32 * cos(a) - .32 * (1. - slim)); t.xz *= rot(atan(1.6 * tan(a)));
  float y = t.y * up, s = clamp(y / len, 0., 1.); // from the gum to the edge
  float point = i == 2 ? .35 * abs(t.x) : i > 2 ? .012 * cos(t.x / w * 5.) : .1 * abs(t.x), thick = i > 2 ? .036 : mix(.034, .012, s * s);
  t.z += .018 * s * s - (i > 2 ? .012 : 0.);
  vec3 b = abs(vec3(t.x, y - len * .42, t.z)) - vec3(w * mix(.74, 1., smoothstep(0., .75, s)), len * .58 - point, thick) + .012; return (length(max(b, 0.)) + min(max(b.x, max(b.y, b.z)), 0.) - .012) * .8;
}
float roots(vec3 q, float slim) { float d = 0.; for (int i = 0; i < 6; i++) { float a = turn_(i); d = max(d, 1. - smoothstep(0., .03, length(q.xz - vec2(.2 * slim * sin(a), .175 + .32 * cos(a) - .32 * (1. - slim))) - .012)); } return d; }
/** Seams between the plates of the skull, and the blow that ended it. */
float seam(vec3 p) { float w = .016 * sin(p.x * 95.) + .012 * sin(p.x * 171. + 1.); return abs(p.z - .1 + .22 * abs(p.x) + w) + step(p.y, .2); }
float crack(vec3 p) {
  float j = .13 * (noise(vec3(p.y * 6., 2., 5.)) - .5) + .06 * (noise(vec3(p.y * 21., 7., 1.)) - .5) + .02 * (noise(vec3(p.y * 60., 3., 9.)) - .5), x = p.x + .21 - .22 * (p.y - .3) - j, a = abs(x) - .009 * smoothstep(.16, .6, p.y), k = .13 * (noise(vec3(p.x * 9., 4., 2.)) - .5) + .05 * (noise(vec3(p.x * 30., 1., 6.)) - .5);
  float side = max(abs(p.y - .47 + .55 * (p.x + .17) - k) - .005 * smoothstep(.12, -.12, p.x), max(-.17 - p.x, p.x - .1)); return max(min(max(a, .19 - p.y), side), -p.z);
}
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0); p = head(p); float far = length(p + vec3(0, .05, 0)) - 1.15; if (far > .3) return vec2(far, 0);
  vec3 q = vec3(abs(p.x), p.yz); float wear = (noise(p * 4.) - .5) * .016 + (noise(p * 38.) - .5) * .0022 + (noise(p * 90.) - .5) * .0016;
  float d = smin(egg(p - vec3(0, .31, -.16), vec3(.475, .44, .6)), egg(p - vec3(0, .27, .13), vec3(.4, .37, .385)), .1);
  d = smax(d, -egg(q - vec3(.555, .04, .2), vec3(.15, .25, .25)), .12); // temples
  float f = egg(p - vec3(0, -.2, .28), vec3(.23, .27, .235)); f = smin(f, egg(p - vec3(0, -.4, .29), vec3(.205, .11, .205)), .06); // upper jaw
  f = smin(f, limb(q, vec3(.07, .075, .475), vec3(.23, .105, .45), .052, .046), .06); f = smin(f, limb(q, vec3(.23, .105, .45), vec3(.355, .03, .315), .046, .036), .04); // brow
  f = smin(f, limb(q, vec3(.355, .03, .315), vec3(.35, -.15, .32), .036, .05), .04); f = smin(f, limb(q, vec3(.19, -.25, .42), vec3(.35, -.185, .32), .055, .062), .07); // around the eye to the cheek
  f = smin(f, limb(p, vec3(0, .06, .47), vec3(0, -.115, .565), .05, .026), .06); f = smin(f, limb(q, vec3(.07, -.12, .47), vec3(.105, -.3, .44), .04, .04), .05); // nose
  f = smin(f, egg(q - vec3(.2, -.07, .1), vec3(.215, .19, .2)), .06); f = smin(f, limb(q, vec3(.165, -.41, .15), vec3(.15, -.2, .1), .06, .08), .06); // behind the eyes and the teeth
  d = smin(d, f, .07);
  vec3 z = q * vec3(1, .75, 1); float arch = min(limb(z, vec3(.36, -.14, .3), vec3(.462, -.11, .1), .04, .027), limb(z, vec3(.462, -.11, .1), vec3(.44, -.075, -.16), .027, .03)); d = smin(d, arch, .035);
  d = smin(d, limb(q, vec3(.39, -.05, -.26), vec3(.36, -.25, -.22), .09, .045), .06);
  d = smax(d, -orbit(q), .03); d = smax(d, -max(nostril(q), .3 - p.z), .016); d = min(d, max(box(p - vec3(.004, -.27, .36), vec3(.007, .1, .1), .004), p.y + .15 + .0 * p.z));
  d = smax(d, -egg(q - vec3(.215, -.335, .43), vec3(.07, .06, .045)), .05); // hollow under the cheek
  float gum = min(min(limb(q, vec3(0, -.44, .455), vec3(.115, -.44, .405), .046, .046), limb(q, vec3(.115, -.44, .405), vec3(.18, -.435, .28), .046, .048)), limb(q, vec3(.18, -.435, .28), vec3(.175, -.42, .15), .048, .045)); d = smin(d, gum, .05);
  d -= .012 * roots(q, 1.) * smoothstep(-.3, -.4, p.y) * smoothstep(-.6, -.45, p.y); d = smax(d, -.492 - .012 * roots(q, 1.) - p.y, .012);
  d = max(d + wear, -max(crack(p), -(d + .05))); d += .006 * smoothstep(.012, .0, seam(p)); PUT(d * .85, SKULL)
  for (int i = 0; i < 7; i++) { if (i == 3 && p.x < 0.) continue; PUT(tooth(q, i, -.475, .093, 1., -1.), TEETH) }
  // The jaw, hanging a little open.
  vec3 j = jawed(p), k = vec3(abs(j.x), j.yz), t = k * vec3(1, .5, 1);
  float m = smin(limb(t, vec3(0, -.385, .43), vec3(.12, -.383, .385), .052, .05), limb(t, vec3(.12, -.383, .385), vec3(.23, -.37, .19), .05, .043), .04); m = smin(m, limb(t, vec3(.23, -.37, .19), vec3(.345, -.315, -.05), .043, .04), .04);
  m = smin(m, egg(j - vec3(0, -.85, .455), vec3(.1, .055, .06)), .05); m = smin(m, ball(k, vec3(.075, -.855, .44), .04), .05); // chin
  vec3 r = k * vec3(1, 1, .42); m = smin(m, limb(r, vec3(.355, -.62, -.03), vec3(.4, -.26, -.045), .043, .032), .05); m = smin(m, limb(k, vec3(.4, -.3, -.12), vec3(.41, -.12, -.15), .042, .045), .04); m = smin(m, limb(k, vec3(.395, -.3, .0), vec3(.39, -.17, .045), .04, .016), .04);
  float bed = min(min(limb(k, vec3(0, -.705, .435), vec3(.108, -.705, .385), .044, .044), limb(k, vec3(.108, -.705, .385), vec3(.17, -.705, .26), .044, .046)), limb(k, vec3(.17, -.705, .26), vec3(.2, -.69, .08), .046, .048)); m = smin(m, bed, .05);
  m -= .011 * roots(k, .93) * smoothstep(-.8, -.7, j.y); m = smax(m, j.y + .668 - .01 * roots(k, .93) - 1.2 * smoothstep(.22, .32, k.x), .012); PUT((m + wear) * .85, SKULL)
  for (int i = 0; i < 7; i++) { if (i == 1 && j.x > 0.) continue; PUT(tooth(k, i, -.675, .08, .93, 1.), TEETH) }
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  vec3 h = head(p), q = vec3(abs(h.x), h.yz); float a = noise(h * 4.), b = noise(h * 21.), c = noise(h * 70.);
  if (m == TEETH) { vec3 j = jawed(h); float root = h.y > -.575 ? smoothstep(-.535, -.475, h.y) : smoothstep(-.61, -.67, j.y); return Paint(mix(vec3(.6, .5, .3), vec3(.24, .13, .05), root * .85) * (.8 + .4 * b), 0., .45); }
  vec3 bone = mix(vec3(.25, .16, .08), vec3(.6, .5, .33), clamp(a * .75 + b * .4, 0., 1.)) * (.85 + .3 * c);
  bone = mix(bone, vec3(.16, .085, .035), .75 * smoothstep(.02, .0, seam(h)) + .55 * smoothstep(.55, .8, noise(h * 3. + 7.)) * b); // stains
  bone *= mix(1., .5, smoothstep(-.35, -.52, h.y) * smoothstep(-.8, -.6, h.y)); // earth around the teeth
  float deep = max(smoothstep(.012, -.012, orbit(q)) * smoothstep(.45, .3, h.z), step(nostril(q), .01) * smoothstep(.49, .42, h.z)); bone = mix(bone, vec3(.01, .006, .004), deep);
  if (crack(h) < .004 && h.y > .15) bone *= .12;
  return Paint(bone, 0., .2);
}
