vec3 normal(vec3 p) { vec2 e = vec2(.0012, 0); return normalize(vec3(map(p + e.xyy).x - map(p - e.xyy).x, map(p + e.yxy).x - map(p - e.yxy).x, map(p + e.yyx).x - map(p - e.yyx).x)); }
float shade(vec3 p, vec3 l) {
  float s = 1., t = .02;
  for (int i = 0; i < 70; i++) { float d = map(p + l * t).x; s = min(s, 9. * d / t); t += clamp(d * .7, .008, .09); if (s < .003 || t > 4.) break; }
  s = clamp(s, 0., 1.); return s * s * (3. - 2. * s);
}
float nook(vec3 p, vec3 n) { float o = 0., k = 1.; for (int i = 1; i < 6; i++) { float h = .025 * float(i * i) * .55 + .01; o += (h - map(p + n * h).x) * k; k *= .72; } return clamp(1. - 2.6 * o, 0., 1.); }
/** A room to be reflected in the metal: bright window above, warm table below. */
vec3 room(vec3 d) { float up = d.y * .5 + .5; vec3 c = mix(vec3(.16, .12, .1), vec3(.62, .68, .78), smoothstep(.35, .95, up)); return c + vec3(1.5) * smoothstep(.86, .97, dot(d, normalize(vec3(-.5, .75, .55)))) + vec3(.5) * smoothstep(.8, .95, dot(d, normalize(vec3(.8, .4, .3)))); }
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * size) / size.y * scale;
  float cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw);
  vec3 f = -vec3(sy * cp, sp, cy * cp), r = vec3(cy, 0, -sy), u = cross(r, f);
  // Nearly parallel, as through a long lens.
  vec3 eye = look - f * 14., rd = normalize(f * 14. + r * uv.x + u * uv.y), l = normalize(vec3(-.55, .95, .5));
  l = normalize(r * -.62 + vec3(0, 1.05, 0) + normalize(vec3(-f.x, 0, -f.z)) * .5);
#ifdef GRIM
  l = normalize(r * -.85 + vec3(0, .8, 0) + normalize(vec3(-f.x, 0, -f.z)) * .42); // one torch, high to the side
#endif
  float t = 9., m = -1.;
  for (int i = 0; i < 420; i++) { vec2 h = map(eye + rd * t); if (h.x < .0006) { m = h.y; break; } t += h.x * .55; if (t > 20.) break; }
#ifdef GRIM
  if (m < 0.) { color = vec4(0); return; }
#endif
  if (m < 0.) { // The table: only the shadow that falls on it.
    float g = -eye.y / rd.y; vec3 p = eye + rd * g; float s = shade(p + vec3(0, .002, 0), l), a = 1. - clamp(map(p + vec3(0, .06, 0)).x / .16, 0., 1.);
    color = vec4(0, 0, 0, clamp((1. - s) * .53 + a * .3 - .035, 0., .72) * smoothstep(.5, .32, abs(uv.x) / scale / size.x * size.y) * smoothstep(.5, .45, abs(uv.y) / scale)); return;
  }
  vec3 p = eye + rd * t, n = normal(p); Paint q = paint(m, p, n);
  float ao = nook(p, n), sun = max(dot(n, l), 0.) * shade(p + n * .004, l), edge = clamp((map(p + n * .02).x - map(p - n * .02).x) * 25. - .9, 0., 1.);
  vec3 h = normalize(l - rd), c = q.c;
  // Painted the way miniatures are: a dark wash in the folds, a light brush over the edges.
  c *= mix(vec3(.3, .24, .24), vec3(1), smoothstep(.1, .75, ao));
  c = mix(c, min(c * 1.45 + .05, 1.), smoothstep(.75, 1., ao) * .35);
  vec3 sky = mix(vec3(.26, .22, .2), vec3(.46, .5, .58), n.y * .5 + .5), back = vec3(.25) * max(dot(n, normalize(vec3(-l.x, .3, -l.z))), 0.);
#ifdef GRIM
  sky *= vec3(.62, .5, .5); back = vec3(.5, .06, .03) * pow(max(dot(n, normalize(r * .9 + vec3(0, .1, 0) + f * .35)), 0.), 1.5);
#endif
  vec3 lit = c * (sky * (.35 + .65 * ao) + back * ao + vec3(1.32, 1.24, 1.1) * sun);
  float spec = pow(max(dot(n, h), 0.), mix(18., 90., q.gloss)) * (.12 + q.gloss) * sun;
  vec3 shiny = c * ((room(reflect(rd, n)) * 1.25 + .12) * (.3 + .7 * ao) + sun * .6) + spec * 1.6;
  lit = mix(lit + spec * .55, shiny, q.metal);
  lit *= .82; lit = lit * (2.51 * lit + .03) / (lit * (2.43 * lit + .59) + .14);
  color = vec4(pow(clamp(lit, 0., 1.), vec3(1. / 2.1)), 1);
}
