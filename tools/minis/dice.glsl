// An ivory die with drilled pips. Opposite faces add up to seven.
uniform mat3 pose; uniform float blank;
const float HALF = .5;
int number(vec3 q) { vec3 a = abs(q); return a.y > a.x && a.y > a.z ? (q.y > 0. ? 1 : 6) : a.z > a.x ? (q.z > 0. ? 2 : 5) : (q.x > 0. ? 3 : 4); }
float pips(vec3 q) {
  int f = number(q); vec3 a = abs(q); vec3 u = a.y > a.x && a.y > a.z ? q.xzy : a.z > a.x ? q.xyz : q.zyx; u.z = abs(u.z) - HALF - .035;
  float d = 1e3; const float g = .25;
  if (f % 2 == 1) d = length(u);
  if (f > 1) d = min(d, min(length(u - vec3(-g, -g, 0)), length(u - vec3(g, g, 0))));
  if (f > 3) d = min(d, min(length(u - vec3(-g, g, 0)), length(u - vec3(g, -g, 0))));
  if (f == 6) d = min(d, min(length(u - vec3(0, -g, 0)), length(u - vec3(0, g, 0))));
  return d - .105 + blank;
}
vec3 local(vec3 p) { return transpose(pose) * (p - vec3(0, HALF * (abs(pose[0].y) + abs(pose[1].y) + abs(pose[2].y)) - .06 * (abs(pose[0].y) + abs(pose[1].y) + abs(pose[2].y) - 1.), 0)); }
vec2 map(vec3 p) { vec3 q = local(p); return vec2(smax(max(box(q, vec3(HALF), .09), length(q) - .765), -pips(q), .015) * .9, 1.); }
Paint paint(float m, vec3 p, vec3 n) { vec3 q = local(p); if (pips(q) < .012) return Paint(vec3(.03, .025, .03), 0., .5);
  return Paint(mix(vec3(.8, .73, .58), vec3(.88, .82, .69), noise(q * 5.)), 0., .75); }
