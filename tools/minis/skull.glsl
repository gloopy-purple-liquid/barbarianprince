// What is left of a prince who loses.
const float BONE_ = 1., HOLLOW = 2., TEETH = 3.;
vec3 head(vec3 p) { p.y -= .95; p.yz *= rot(.1); return p; }
/** The holes for eyes and nose. */
float socket(vec3 q) { vec3 e = q - vec3(.2, -.01, .5); e.xy *= rot(.25); return smax(egg(e, vec3(.145, .128, .36)), -(e.y * -1. + .1) * .0 + e.y - .085, .05); }
float nostril(vec3 p) { vec3 n = vec3(abs(p.x), p.yz) - vec3(0, -.2, .5); return max(limb(vec3(n.xy, 0.), vec3(.008, .1, 0), vec3(.055, -.035, 0), .02, .046), abs(n.z) - .2); }
vec2 map(vec3 p) {
  vec2 o = vec2(1e3, 0); p = head(p); float far = length(p) - 1.3; if (far > .3) return vec2(far, 0);
  vec3 q = vec3(abs(p.x), p.yz); float pit = (noise(p * 9.) - .5) * .022 + (noise(p * 34.) - .5) * .008;
  float d = smin(egg(p - vec3(0, .3, -.12), vec3(.56, .52, .66)), egg(p - vec3(0, .28, .2), vec3(.46, .4, .36)), .12);
  d = smin(d, egg(p - vec3(0, -.2, .3), vec3(.29, .3, .26)), .16); // the face
  d = smin(d, limb(q, vec3(.06, .12, .53), vec3(.4, .13, .36), .075, .07), .07); // brow
  d = smin(d, limb(q, vec3(.22, -.13, .46), vec3(.44, -.06, .24), .075, .055), .07); d = smin(d, limb(q, vec3(.44, -.06, .24), vec3(.5, -.02, -.12), .05, .04), .05); // cheekbones
  d = smin(d, limb(p, vec3(0, .08, .54), vec3(0, -.03, .575), .05, .035), .05); d = smin(d, egg(p - vec3(0, -.34, .36), vec3(.2, .12, .19)), .07);
  d = smax(d, -egg(q - vec3(.3, .28, -.0) - vec3(.32, -.05, .0), vec3(.1, .26, .3)), .1); // temples
  d = smax(d, -socket(q), .04);
  d = smax(d, -nostril(p), .02); d = min(d, box(p - vec3(0, -.2, .34), vec3(.008, .1, .1), .004));
  d = smax(d, -egg(q - vec3(.4, -.26, .2), vec3(.15, .15, .2)), .06); // under the cheekbones
  float crack = abs(p.x - .17 - .05 * sin(p.y * 23.) - .025 * sin(p.y * 61.)) - .006 * smoothstep(.25, .5, p.y); d = max(d, -max(max(crack, .28 - p.y), -(d + .035)));
  PUT(d + pit, BONE_)
  // The jaw, dropped open.
  vec3 j = p - vec3(0, -.12, -.02); j.yz *= rot(.13); vec3 k = vec3(abs(j.x), j.yz); float jaw = smin(limb(k * vec3(1, 1, .5), vec3(.42, .08, .0), vec3(.36, -.4, .04), .045, .06), limb(k, vec3(.36, -.42, .08), vec3(.13, -.57, .46), .085, .1), .06); jaw = smin(jaw, limb(k, vec3(0, -.62, .5), vec3(.13, -.58, .46), .12, .1), .05); PUT(jaw + pit, BONE_)
  for (int i = 0; i < 5; i++) { float a = .17 * (float(i) + .5), w = i < 2 ? .036 : .04; vec3 c = vec3(sin(a * 1.15) * .235, -.45, .35 + cos(a * 1.15) * .2); vec3 t = q - c; t.xz *= rot(a); PUT(box(t, vec3(w * (.88 + 1.2 * t.y), .085, .034), .026) * .9, TEETH) c = vec3(sin(a * 1.1) * .225, -.485, .3 + cos(a * 1.1) * .22); t = k - c; t.xz *= rot(a); if (i != 1 || p.x < 0.) PUT(box(t, vec3(w * .84, .062, .03), .02), TEETH) }
  return o;
}
Paint paint(float m, vec3 p, vec3 n) {
  vec3 h = head(p); float deep = m == TEETH ? 0. : smoothstep(.56, .4, h.z) * step(min(socket(vec3(abs(h.x), h.yz)), nostril(h)), .02);
  float a = noise(p * 5.), b = noise(p * 28.); vec3 c = mix(vec3(.36, .27, .15), vec3(.74, .67, .5), clamp(a * .7 + b * .35 + .25 * n.y, 0., 1.));
  c = mix(c, vec3(.012, .008, .006), deep); return Paint(m == TEETH ? mix(vec3(.42, .3, .14), vec3(.72, .63, .43), b) : c, 0., m == TEETH ? .5 : .15);
}
