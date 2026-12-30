import * as THREE from 'three';

// =============================================================================
// SHADER VOLUMÉTRICO DE EXPLOSIÓN PIROTÉCNICA (3D FBM + CUERPO NEGRO / HOLLÍN)
// =============================================================================
const FIREBALL_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uAge;
  uniform float uSeed;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vNoise;
  varying vec3 vLocalPos;

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
          mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
          mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.05 + vec3(0.3, -0.5, 0.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Desplazamiento turbulento tipo "coliflor" que rueda hacia arriba
    vec3 flow = position * 2.1 + vec3(uSeed, -uTime * 1.45, uSeed * 0.7);
    float n = fbm3(flow);
    float disp = (n - 0.32) * (0.58 + uAge * 0.42);
    vec3 displaced = position + normal * disp;

    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normalize(normal + vec3(n - 0.5) * 0.65));
    vViewDir = normalize(cameraPosition - wp.xyz);
    vNoise = n;
    vLocalPos = position;

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FIREBALL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uAge;        // 0.0 = ignición blanca, 1.0 = humo negro disipándose
  uniform float uHeatBias;   // calor inicial del lóbulo (núcleo más caliente que el tallo)
  uniform float uOpacity;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying float vNoise;
  varying vec3 vLocalPos;

  void main() {
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 1.85);

    // Las grietas internas (vNoise bajo) retienen calor incandescente; los lóbulos externos se enfrían a hollín negro
    float coreCrevice = 1.0 - smoothstep(0.28, 0.82, vNoise);
    float heat = (1.0 - uAge * 1.12) * uHeatBias + coreCrevice * (0.68 - uAge * 0.48) - fresnel * 0.42;
    heat = clamp(heat, 0.0, 1.45);

    // Paleta física de cuerpo negro + hollín carbonizado (idéntica a explosiones reales)
    vec3 sootDark   = vec3(0.055, 0.045, 0.042); // humo negro espeso
    vec3 sootWarm   = vec3(0.18,  0.07,  0.035); // hollín iluminado por fuego interno
    vec3 deepRed    = vec3(0.75,  0.14,  0.015); // brasas rojo intenso
    vec3 fireOrange = vec3(1.45,  0.48,  0.04);  // fuego naranja HDR (dispara Bloom)
    vec3 hotYellow  = vec3(2.40,  1.65,  0.35);  // núcleo amarillo incandescente HDR
    vec3 whiteFlash = vec3(3.40,  3.10,  2.20);  // destello inicial blanco HDR

    vec3 col = sootDark;
    col = mix(col, sootWarm,   smoothstep(0.06, 0.24, heat));
    col = mix(col, deepRed,    smoothstep(0.22, 0.42, heat));
    col = mix(col, fireOrange, smoothstep(0.40, 0.68, heat));
    col = mix(col, hotYellow,  smoothstep(0.66, 0.96, heat));
    col = mix(col, whiteFlash, smoothstep(0.95, 1.32, heat));

    // Iluminación direccional suave sobre el humo frío para volumen 3D
    float sunShade = 0.55 + 0.45 * max(dot(normalize(vNormal), normalize(vec3(0.5, 0.8, 0.4))), 0.0);
    float smokeMask = 1.0 - smoothstep(0.18, 0.48, heat);
    col *= mix(1.0, sunShade, smokeMask);

    // Erosión orgánica al desvanecerse
    float fadeOut = (1.0 - smoothstep(0.68, 1.0, uAge)) * uOpacity;
    float alpha = clamp(fadeOut * smoothstep(0.15, 0.48, vNoise + (1.0 - uAge) * 0.45), 0.0, 0.96);
    if (alpha < 0.02) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export class GestorEfectos {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = 'VFXGroup';
    scene.add(this.group);

    this.fireballs = [];
    this.particles = [];
    this.flashLights = [];

    // Geometría de alta subdivisión para desplazamiento 3D suave en bolas de fuego
    this._fireballGeo = new THREE.IcosahedronGeometry(1.0, 4);
    this._sphereGeo = new THREE.SphereGeometry(1, 8, 8);
    this._sparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.85);
    this._cylGeo = new THREE.CylinderGeometry(0.25, 1.05, 1, 10);
    this._ringGeo = new THREE.RingGeometry(0.8, 1.32, 32);
    this._ringGeo.rotateX(-Math.PI / 2);

    this._elapsed = 0;
  }

  _createFireballLobe(pos, vel, startScale, growRate, life, heatBias = 1.0, buoyancy = 2.8) {
    // Limitar pool activo para mantener altos FPS incluso en salvas masivas
    if (this.fireballs.length > 90) {
      const oldest = this.fireballs.shift();
      this.group.remove(oldest.mesh);
      oldest.mesh.material.dispose();
    }

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: this._elapsed },
        uAge: { value: 0 },
        uSeed: { value: Math.random() * 50.0 },
        uHeatBias: { value: heatBias },
        uOpacity: { value: 1.0 },
      },
      vertexShader: FIREBALL_VERTEX_SHADER,
      fragmentShader: FIREBALL_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(this._fireballGeo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(startScale);
    mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    this.group.add(mesh);

    this.fireballs.push({
      mesh,
      vel,
      age: 0,
      life,
      growRate,
      buoyancy,
      spin: (Math.random() - 0.5) * 0.9,
    });
  }

  spawnMuzzleFlash(pos) {
    // Fogonazo HDR incandescente + nube de pólvora
    this._createFireballLobe(
      pos.clone(),
      new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.2, (Math.random() - 0.5) * 1.2),
      0.85,
      5.5,
      0.32,
      1.45,
      1.0
    );

    if (this.flashLights.length < 5) {
      const light = new THREE.PointLight(0xffb347, 26, 42);
      light.position.copy(pos);
      this.group.add(light);
      this.flashLights.push({ light, age: 0, life: 0.16 });
    }
  }

  spawnShockwaveRing(pos, scale = 1.0, color = 0xe0f2fe) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this._ringGeo, mat);
    ring.position.set(pos.x, 0.45, pos.z);
    ring.scale.setScalar(1.2 * scale);
    this.group.add(ring);

    this.particles.push({
      mesh: ring,
      vel: new THREE.Vector3(0, 0, 0),
      age: 0,
      life: 0.9,
      grow: 16 * scale,
      gravity: 0,
    });
  }

  spawnWaterSplash(pos, scale = 1.0) {
    // Columna principal de agua turbulenta + chorros laterales
    const count = 4;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xf0f9ff : 0xdbeafe,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const plume = new THREE.Mesh(this._cylGeo, mat);
      plume.position.set(
        pos.x + (Math.random() - 0.5) * 1.6 * scale,
        0.5,
        pos.z + (Math.random() - 0.5) * 1.6 * scale
      );
      plume.scale.set((0.8 + Math.random() * 0.6) * scale, (1.8 + Math.random() * 1.4) * scale, (0.8 + Math.random() * 0.6) * scale);
      this.group.add(plume);

      this.particles.push({
        mesh: plume,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.5 * scale,
          (9.5 + Math.random() * 6.5) * scale,
          (Math.random() - 0.5) * 3.5 * scale
        ),
        age: 0,
        life: 1.15 + Math.random() * 0.45,
        grow: 2.1 * scale,
        gravity: 16,
        stretchY: true,
      });
    }
    this.spawnShockwaveRing(pos, scale * 1.05, 0xe0f2fe);
  }

  /**
   * Explosión pirotécnica multi-fase realista en forma de hongo (núcleo blanco HDR,
   * corona de fuego con grietas incandescentes en hollín oscuro, tallo ascendente,
   * chispas balísticas y onda expansiva en el océano).
   */
  spawnExplosion(pos, scale = 1.0) {
    // 1. Núcleo de destello inicial ultra-brillante (HDR Bloom)
    this._createFireballLobe(
      pos.clone().add(new THREE.Vector3(0, 0.8 * scale, 0)),
      new THREE.Vector3(0, 2.2 * scale, 0),
      1.35 * scale,
      7.2 * scale,
      0.75,
      1.65,
      1.5
    );

    // 2. Corona superior del hongo (4-5 lóbulos turbulentos que ascienden y se enfrían a hollín)
    const capCount = scale > 1.5 ? 6 : 4;
    for (let i = 0; i < capCount; i++) {
      const ang = (i / capCount) * Math.PI * 2 + Math.random() * 0.5;
      const spread = (1.1 + Math.random() * 1.2) * scale;
      const lobePos = pos.clone().add(
        new THREE.Vector3(Math.cos(ang) * spread * 0.55, (1.4 + Math.random() * 1.8) * scale, Math.sin(ang) * spread * 0.55)
      );
      const lobeVel = new THREE.Vector3(
        Math.cos(ang) * spread * 1.4,
        (6.8 + Math.random() * 3.6) * scale,
        Math.sin(ang) * spread * 1.4
      );
      this._createFireballLobe(
        lobePos,
        lobeVel,
        (1.25 + Math.random() * 0.55) * scale,
        (2.8 + Math.random() * 1.1) * scale,
        2.6 + Math.random() * 1.3,
        1.15 + Math.random() * 0.25,
        2.2
      );
    }

    // 3. Tallo ardiente / columna de humo conectando la base con el hongo
    const stemCount = scale > 1.5 ? 4 : 2;
    for (let i = 0; i < stemCount; i++) {
      const stemPos = pos.clone().add(
        new THREE.Vector3((Math.random() - 0.5) * 1.4 * scale, i * 1.4 * scale, (Math.random() - 0.5) * 1.4 * scale)
      );
      this._createFireballLobe(
        stemPos,
        new THREE.Vector3((Math.random() - 0.5) * 1.0, (2.4 + i * 1.3) * scale, (Math.random() - 0.5) * 1.0),
        (1.0 + Math.random() * 0.4) * scale,
        (1.6 + Math.random() * 0.7) * scale,
        3.2 + Math.random() * 1.2,
        0.78 - i * 0.1,
        1.4
      );
    }

    // 4. Chispas incandescentes y escombros ardiendo en arcos balísticos
    const sparkCount = scale > 1.5 ? 24 : 14;
    for (let i = 0; i < sparkCount; i++) {
      const sparkMat = new THREE.MeshBasicMaterial({
        color: Math.random() > 0.35 ? 0xffd166 : 0xff7b29,
        transparent: true,
        opacity: 1.0,
      });
      const spark = new THREE.Mesh(this._sparkGeo, sparkMat);
      spark.position.copy(pos).add(new THREE.Vector3(0, 1.2 * scale, 0));
      const ang = Math.random() * Math.PI * 2;
      const spd = (10 + Math.random() * 20) * scale;
      const vel = new THREE.Vector3(
        Math.cos(ang) * spd,
        (10 + Math.random() * 18) * scale,
        Math.sin(ang) * spd
      );
      spark.lookAt(spark.position.clone().add(vel));
      this.group.add(spark);

      this.particles.push({
        mesh: spark,
        vel,
        age: 0,
        life: 0.9 + Math.random() * 0.9,
        grow: 0,
        gravity: 26,
        isSpark: true,
      });
    }

    // 5. Luz puntual intensa HDR iluminando cubiertas y olas cercanas
    if (this.flashLights.length < 6) {
      const light = new THREE.PointLight(0xff7a1a, 55 * scale, 85 * scale);
      light.position.copy(pos).add(new THREE.Vector3(0, 3.5 * scale, 0));
      this.group.add(light);
      this.flashLights.push({ light, age: 0, life: 0.75 });
    }

    this.spawnShockwaveRing(pos, scale * 1.55, 0xfdba74);
  }

  spawnSmokeTrail(pos, color = 0xdbeafe, size = 0.45) {
    if (this.particles.length > 260) return;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this._sphereGeo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(size);
    this.group.add(mesh);

    this.particles.push({
      mesh,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.85, (Math.random() - 0.5) * 0.6),
      age: 0,
      life: 0.72,
      grow: 1.35,
      gravity: 0,
    });
  }

  spawnDamageSmoke(pos) {
    this._createFireballLobe(
      pos.clone(),
      new THREE.Vector3((Math.random() - 0.5) * 1.2, 3.2, (Math.random() - 0.5) * 1.2),
      0.85,
      1.3,
      2.4,
      0.42, // brasas oscuras + humo espeso
      1.2
    );
  }

  update(dt) {
    this._elapsed += dt;

    // Actualizar lóbulos volumétricos de fuego/humo
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const fb = this.fireballs[i];
      fb.age += dt;
      if (fb.age >= fb.life) {
        this.group.remove(fb.mesh);
        fb.mesh.material.dispose();
        this.fireballs.splice(i, 1);
        continue;
      }

      const normAge = fb.age / fb.life;
      // Arrastre aerodinámico + flotabilidad térmica ascendente
      fb.vel.x *= Math.max(0, 1 - dt * 1.35);
      fb.vel.z *= Math.max(0, 1 - dt * 1.35);
      fb.vel.y = THREE.MathUtils.lerp(fb.vel.y, fb.buoyancy, Math.min(1, dt * 1.8));

      fb.mesh.position.addScaledVector(fb.vel, dt);
      fb.mesh.rotation.y += fb.spin * dt;
      fb.mesh.rotation.x += fb.spin * 0.5 * dt;

      // Expansión rápida al inicio, desaceleración natural como hongo real
      const expandFactor = Math.max(0.18, 1.0 - normAge * 0.78);
      fb.mesh.scale.addScalar(fb.growRate * expandFactor * dt);

      fb.mesh.material.uniforms.uTime.value = this._elapsed;
      fb.mesh.material.uniforms.uAge.value = normAge;
    }

    // Actualizar partículas (chispas, agua, ondas expansivas, estelas)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.group.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }

      const ratio = p.age / p.life;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      if (p.isSpark) {
        p.mesh.lookAt(p.mesh.position.clone().add(p.vel));
      } else if (p.stretchY) {
        p.mesh.scale.y += p.grow * dt * 2.5;
        p.mesh.scale.x += p.grow * dt * 0.6;
        p.mesh.scale.z += p.grow * dt * 0.6;
      } else if (p.grow > 0) {
        p.mesh.scale.addScalar(p.grow * dt);
      }
      p.mesh.material.opacity = (1 - ratio) * (p.isSpark ? 1.0 : 0.8);
    }

    // Actualizar luces dinámicas de explosión
    for (let i = this.flashLights.length - 1; i >= 0; i--) {
      const fl = this.flashLights[i];
      fl.age += dt;
      if (fl.age >= fl.life) {
        this.group.remove(fl.light);
        this.flashLights.splice(i, 1);
      } else {
        fl.light.intensity *= Math.pow(0.08, dt / fl.life);
      }
    }
  }

  clear() {
    for (const fb of this.fireballs) {
      this.group.remove(fb.mesh);
      fb.mesh.material.dispose();
    }
    this.fireballs.length = 0;

    for (const p of this.particles) {
      this.group.remove(p.mesh);
      p.mesh.material.dispose();
    }
    this.particles.length = 0;

    for (const fl of this.flashLights) {
      this.group.remove(fl.light);
    }
    this.flashLights.length = 0;
  }
}
