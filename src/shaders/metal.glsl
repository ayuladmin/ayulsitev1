uniform samplerCube uEnv;
uniform samplerCube uEnvSoft;
uniform float uEnvLift;

const vec3 SUN_DIR = vec3(-0.830, 0.300, 0.470);

vec3 skyLight(vec3 dir, float rough) {
  vec3 sharp = textureLod(uEnv, dir, rough * 9.0).rgb;
  vec3 soft = texture(uEnvSoft, dir).rgb;
  return mix(sharp, soft, smoothstep(0.14, 0.42, rough)) * uEnvLift;
}

vec3 metal(vec3 N, vec3 V, vec3 F0, float rough, float ao) {
  float nv = clamp(dot(N, V), 1e-3, 1.0);
  vec3 R = reflect(-V, N);
  vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
  float occ = sat(pow(nv + ao, exp2(-14.0 * rough - 1.0)) - 1.0 + ao);
  vec3 c = skyLight(R, rough) * F * occ;
  // low sun
  vec3 L = normalize(SUN_DIR), H = normalize(L + V);
  float nl = sat(dot(N, L)), nh = sat(dot(N, H)), a = max(rough * rough, 0.004), a2 = a * a;
  float dn = nh * nh * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * dn * dn), G = 0.5 / mix(2.0 * nl * nv, nl + nv, a);
  c += vec3(1.0, 0.62, 0.34) * 1.5 * nl * min(D * G, 5.0) * F * ao * uEnvLift;
  return c;
}
