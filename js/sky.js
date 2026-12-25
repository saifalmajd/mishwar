// A real sky dome: scattering-ish colour, sun and moon, stars, and two layers of drifting clouds
// that are lit from the sun's side. One shader, drawn last so covered pixels are skipped.
const VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w * 0.99999;
}`;
const FRAG = `
precision highp float;
varying vec3 vDir;
uniform vec3 uSun, uZenith, uHorizon, uSunCol, uLit, uShade, uCamPos;
uniform float uTime, uCover, uStars, uMoon, uHaze;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }
float density(vec2 uv, float cover) {
  float base = fbm(uv);
  float d = smoothstep(1.0 - cover, 1.0 - cover + 0.32, base);
  return d * (0.55 + 0.45 * fbm(uv * 3.1 + 7.0));
}
void main() {
  vec3 d = normalize(vDir);
  float e = d.y, up = max(e, 0.0);
  float sd = max(dot(d, uSun), 0.0);
  // base sky: deeper blue overhead, pale and warm near the horizon, brighter toward the sun
  vec3 col = mix(uHorizon, uZenith, pow(up, 0.42));
  col += uSunCol * (pow(sd, 6.0) * 0.18 + pow(sd, 90.0) * 0.5) * uHaze;
  if (e < 0.0) col = mix(uHorizon, uHorizon * 0.7, clamp(-e * 8.0, 0.0, 1.0));
  // stars and moon
  if (uStars > 0.0 && e > 0.0) {
    vec2 g = d.xz / (d.y + 0.35) * 240.0;
    float s = hash(floor(g)); float tw = 0.65 + 0.35 * sin(uTime * 2.0 + s * 60.0);
    col += vec3(0.9, 0.95, 1.0) * step(0.9965, s) * tw * uStars * smoothstep(0.0, 0.25, e);
  }
  if (uMoon > 0.0) {
    float md = dot(d, uSun);
    col += vec3(0.88, 0.92, 1.0) * smoothstep(0.99935, 0.99965, md) * uMoon;
    col += vec3(0.25, 0.3, 0.45) * pow(max(md, 0.0), 160.0) * uMoon;
  } else {
    col += uSunCol * smoothstep(0.99955, 0.9998, dot(d, uSun)) * 4.0;
  }
  // clouds on two planes
  if (e > 0.004) {
    vec3 L = normalize(vec3(uSun.x, 0.0, uSun.z) + 1e-4);
    float fade = smoothstep(0.004, 0.16, e);
    // low cumulus
    vec2 uv = (uCamPos.xz + d.xz / (e + 0.03) * 2400.0) * 0.00052 + vec2(uTime * 0.0035, uTime * 0.0012);
    float dn = density(uv, uCover);
    float toward = density(uv + L.xz * 0.045, uCover);
    float shade = clamp(0.62 + (dn - toward) * 3.2, 0.0, 1.0);
    vec3 cc = mix(uShade, uLit, shade) + uSunCol * pow(sd, 8.0) * 0.18 * uMoon * 0.0;
    cc = mix(cc, uLit, pow(sd, 10.0) * 0.4 * (1.0 - uMoon));
    float a = clamp(dn * 1.15, 0.0, 1.0) * fade;
    col = mix(col, cc, a);
    // high thin streaks
    vec2 uv2 = (uCamPos.xz + d.xz / (e + 0.03) * 6000.0) * vec2(0.00022, 0.0009) + vec2(uTime * 0.002, 3.0);
    float ci = smoothstep(0.45, 0.95, fbm(uv2)) * 0.32 * fade;
    col = mix(col, mix(uShade, uLit, 0.85), ci * (1.0 - a * 0.7));
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function makeSky(THREE) {
  const u = {
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uSunCol: { value: new THREE.Color() }, uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() },
    uCamPos: { value: new THREE.Vector3() }, uTime: { value: 0 }, uCover: { value: 0.5 }, uStars: { value: 0 }, uMoon: { value: 0 }, uHaze: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(2300, 48, 24), material);
  mesh.renderOrder = 999;
  mesh.frustumCulled = false;
  const set = (p) => {
    u.uSun.value.set(...p.sunAt).normalize();
    for (const k of ['zenith', 'horizon', 'sunCol', 'lit', 'shade']) u['u' + k[0].toUpperCase() + k.slice(1)].value.set(p[k]);
    u.uCover.value = p.cover; u.uStars.value = p.stars || 0; u.uMoon.value = p.moon || 0; u.uHaze.value = p.haze ?? 1;
  };
  return { mesh, uniforms: u, set, update(t, cam) { u.uTime.value = t; u.uCamPos.value.copy(cam); mesh.position.copy(cam); } };
}
