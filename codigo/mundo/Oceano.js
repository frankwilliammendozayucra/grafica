import * as THREE from 'three';

const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uAmplitude;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vWaveHeight;
  varying float vCrest;

  // 3D Gerstner wave helper: displaces XYZ and accumulates tangent/binormal
  vec3 gerstnerWave(vec2 dir, float steepness, float wavelength, vec3 p, inout vec3 tangent, inout vec3 binormal) {
    float k = 6.2831853 / wavelength;
    float c = sqrt(9.8 / k);
    vec2 d = normalize(dir);
    float f = k * (dot(d, p.xz) - c * uTime);
    float a = (steepness / k) * uAmplitude;

    tangent += vec3(
      -d.x * d.x * (steepness * uAmplitude * sin(f)),
       d.x * (steepness * uAmplitude * cos(f)),
      -d.x * d.y * (steepness * uAmplitude * sin(f))
    );
    binormal += vec3(
      -d.x * d.y * (steepness * uAmplitude * sin(f)),
       d.y * (steepness * uAmplitude * cos(f)),
      -d.y * d.y * (steepness * uAmplitude * sin(f))
    );

    return vec3(
      d.x * (a * cos(f)),
      a * sin(f),
      d.y * (a * cos(f))
    );
  }

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 p = wp.xyz;
    vec3 tangent = vec3(1.0, 0.0, 0.0);
    vec3 binormal = vec3(0.0, 0.0, 1.0);
    vec3 disp = vec3(0.0);

    // 6-octave directional Gerstner wave spectrum
    disp += gerstnerWave(vec2( 1.00,  0.35), 0.16, 88.0, p, tangent, binormal);
    disp += gerstnerWave(vec2(-0.65,  0.82), 0.14, 54.0, p, tangent, binormal);
    disp += gerstnerWave(vec2( 0.35, -0.92), 0.11, 31.0, p, tangent, binormal);
    disp += gerstnerWave(vec2(-0.88, -0.44), 0.09, 19.0, p, tangent, binormal);
    disp += gerstnerWave(vec2( 0.72,  0.68), 0.06, 11.5, p, tangent, binormal);
    disp += gerstnerWave(vec2(-0.22,  0.97), 0.05,  7.2, p, tangent, binormal);

    wp.xyz += disp;

    vNormal = normalize(cross(binormal, tangent));
    vWorldPos = wp.xyz;
    vWaveHeight = disp.y;
    vCrest = clamp(disp.y / max(0.8, 1.65 * uAmplitude), 0.0, 1.5);

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uTime;
  uniform float uAmplitude;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vWaveHeight;
  varying float vCrest;

  // Fast 2D procedural noise for crisp water micro-ripples & lacy foam
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);
    float dist = length(cameraPosition - vWorldPos);

    // Distance-attenuated multi-scale FBM ripples (prevents aliasing far away, ultra-sharp near ships)
    float detailFade = 1.0 / (1.0 + dist * 0.0028);
    vec2 uv1 = vWorldPos.xz * 0.16 + vec2(uTime * 0.42, uTime * 0.28);
    vec2 uv2 = vWorldPos.xz * 0.48 - vec2(uTime * 0.65, -uTime * 0.51);
    float n1 = fbm(uv1);
    float n2 = fbm(uv2);
    float eps = 0.12;
    float nx = (fbm(uv1 + vec2(eps, 0.0)) - n1) + (fbm(uv2 + vec2(eps, 0.0)) - n2) * 0.7;
    float nz = (fbm(uv1 + vec2(0.0, eps)) - n1) + (fbm(uv2 + vec2(0.0, eps)) - n2) * 0.7;

    vec3 N = normalize(vNormal + vec3(nx, 0.0, nz) * (1.25 * detailFade * clamp(0.6 + uAmplitude * 0.4, 0.5, 2.0)));

    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, L), 0.0);
    float fresnel = pow(1.0 - NdotV, 4.0);

    // Deep-to-shallow ocean body color
    vec3 baseWater = mix(uDeepColor, uShallowColor, clamp(vWaveHeight * 0.35 + 0.48, 0.0, 1.0));

    // Subsurface Scattering (SSS): glowing emerald-turquoise through sunlit wave crests
    float sssFactor = pow(clamp(dot(V, -L + N * 0.55), 0.0, 1.0), 3.0) * clamp(vCrest + 0.25, 0.0, 1.3);
    vec3 sssColor = vec3(0.05, 0.62, 0.68) * uSunColor;
    baseWater += sssColor * sssFactor * 0.55 * (0.4 + 0.6 * clamp(uAmplitude, 0.2, 2.2));

    // Sky reflection via Fresnel
    vec3 skyReflect = mix(uShallowColor * 1.45, uFogColor * 1.12, 0.68);
    vec3 color = mix(baseWater * (0.58 + NdotL * 0.72), skyReflect, clamp(fresnel * 0.85, 0.0, 0.92));

    // Dual-lobe sun specular (razor-sharp sun glitter + warm broad shimmer)
    vec3 H = normalize(L + V);
    float specSharp = pow(max(dot(N, H), 0.0), 360.0);
    float specMid = pow(max(dot(N, H), 0.0), 42.0) * 0.26;
    color += uSunColor * (specSharp * 3.2 + specMid);

    // Dynamic lacy whitecap foam (organic patches instead of solid white bands)
    float foamNoise = fbm(vWorldPos.xz * 0.28 + vec2(uTime * 0.55, -uTime * 0.35));
    float fineFoam = fbm(vWorldPos.xz * 0.85 - vec2(uTime * 0.4, uTime * 0.5));
    float lacy = smoothstep(0.42, 0.78, foamNoise * 0.65 + fineFoam * 0.55);
    float crestMask = smoothstep(0.68, 1.18, vCrest) * lacy;
    float windStreaks = smoothstep(0.76, 0.94, foamNoise) * clamp((uAmplitude - 1.3) * 0.32, 0.0, 0.38);
    float totalFoam = clamp(crestMask * (0.42 + 0.25 * min(uAmplitude, 2.0)) + windStreaks, 0.0, 0.78);
    color = mix(color, vec3(0.90, 0.96, 0.99), totalFoam);

    // Horizon atmospheric fog
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const CPU_WAVES = [
  { dx: 1.00, dz: 0.35, s: 0.16, l: 88.0 },
  { dx: -0.65, dz: 0.82, s: 0.14, l: 54.0 },
  { dx: 0.35, dz: -0.92, s: 0.11, l: 31.0 },
  { dx: -0.88, dz: -0.44, s: 0.09, l: 19.0 },
  { dx: 0.72, dz: 0.68, s: 0.06, l: 11.5 },
  { dx: -0.22, dz: 0.97, s: 0.05, l: 7.2 },
];

export class Oceano {
  constructor(scene) {
    this.time = 0;
    this.amplitude = 1.05;
    this.speedMultiplier = 1.0;

    // Higher-density mesh for crisp 3D Gerstner wave silhouettes
    const geometry = new THREE.PlaneGeometry(2800, 2800, 280, 280);
    geometry.rotateX(-Math.PI / 2);

    this.uniforms = {
      uTime: { value: 0 },
      uAmplitude: { value: this.amplitude },
      uDeepColor: { value: new THREE.Color(0x0c3a54) },
      uShallowColor: { value: new THREE.Color(0x1d6882) },
      uSunColor: { value: new THREE.Color(0xfffaf0) },
      uSunDir: { value: new THREE.Vector3(210, 290, 160).normalize() },
      uFogColor: { value: new THREE.Color(0xaad4ee) },
      uFogDensity: { value: 0.00045 },
    };

    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: OCEAN_VERTEX_SHADER,
      fragmentShader: OCEAN_FRAGMENT_SHADER,
    });

    this.mesh = new THREE.Mesh(geometry, material);
    scene.add(this.mesh);
  }

  setWaveHeight(val) {
    this.amplitude = val;
    this.uniforms.uAmplitude.value = val;
  }

  setWaveSpeed(val) {
    this.speedMultiplier = val;
  }

  applyPreset(preset) {
    this.setWaveHeight(preset.waveAmplitude);
    this.uniforms.uDeepColor.value.setHex(preset.oceanDeep);
    this.uniforms.uShallowColor.value.setHex(preset.oceanShallow);
    this.uniforms.uSunColor.value.setHex(preset.sunColor);
    this.uniforms.uSunDir.value.set(...preset.sunPosition).normalize();
    this.uniforms.uFogColor.value.setHex(preset.fogColor);
    this.uniforms.uFogDensity.value = preset.fogDensity;
  }

  update(dt) {
    this.time += dt * this.speedMultiplier;
    this.uniforms.uTime.value = this.time;
  }

  getWaveHeight(x, z) {
    let y = 0;
    for (const w of CPU_WAVES) {
      const len = Math.hypot(w.dx, w.dz);
      const nx = w.dx / len;
      const nz = w.dz / len;
      const k = (Math.PI * 2) / w.l;
      const c = Math.sqrt(9.8 / k);
      const f = k * (nx * x + nz * z - c * this.time);
      const a = (w.s / k) * this.amplitude;
      y += a * Math.sin(f);
    }
    return y;
  }
}
