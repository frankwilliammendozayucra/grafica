import * as THREE from 'three';

/**
 * Estela de espuma animada (ShaderMaterial con ruido procedural).
 * Cada buque crea su propia instancia y actualiza uTime en su tick().
 */
export function createWakeMaterial({ freqX = 16.0, freqY = 8.0, speed = 3.8, maxAlpha = 0.85 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uFreq: { value: new THREE.Vector2(freqX, freqY) },
      uSpeed: { value: speed },
      uMaxAlpha: { value: maxAlpha },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uFreq;
      uniform float uSpeed;
      uniform float uMaxAlpha;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float n = noise(vec2(vUv.x * uFreq.x - uTime * uSpeed, vUv.y * uFreq.y));
        float n2 = noise(vec2(vUv.x * uFreq.x * 2.0 - uTime * uSpeed * 1.4, vUv.y * uFreq.y * 2.0));
        float foam = n * 0.65 + n2 * 0.35;
        float edgeY = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        float fadeX = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
        float alpha = clamp(foam * edgeY * fadeX * 1.15, 0.0, uMaxAlpha);
        gl_FragColor = vec4(0.93, 0.97, 1.0, alpha);
      }
    `,
  });
}

export function createSelectionRing(radius) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.92, radius * 1.03, 48),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.3;
  ring.visible = false;
  return ring;
}
