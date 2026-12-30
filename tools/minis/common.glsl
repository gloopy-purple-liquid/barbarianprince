#version 300 es
precision highp float;
uniform vec2 size; uniform float yaw, pitch, scale; uniform vec3 look;
out vec4 color;

// ---- Shapes: distance to a surface, joined softly like putty.
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float ball(vec3 p, vec3 c, float r) { return length(p - c) - r; }
float egg(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.) / b; }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float drum(vec3 p, float r, float h, float e) { vec2 d = vec2(length(p.xz) - r, abs(p.y) - h) + e; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - e; }
float ring(vec3 p, float r, float t) { return length(vec2(length(p.xz) - r, p.y)) - t; }
/** A limb that is thicker at one end. */
float limb(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - mix(ra, rb, h); }
/** Turns p so that its y axis runs from a to b. */
vec3 along(vec3 p, vec3 a, vec3 b) {
  vec3 y = normalize(b - a), x = normalize(cross(abs(y.z) > .9 ? vec3(1,0,0) : vec3(0,0,1), y)), z = cross(x, y);
  p -= a; return vec3(dot(p, x), dot(p, y), dot(p, z));
}
#define PUT(d, m) { float _d = (d); if (_d < o.x) o = vec2(_d, m); }
struct Paint { vec3 c; float metal; float gloss; };
vec2 map(vec3 p);
Paint paint(float m, vec3 p, vec3 n);
