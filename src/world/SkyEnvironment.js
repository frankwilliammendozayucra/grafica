import * as THREE from 'three';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.48));

    // Layered drifting volumetric-style clouds across the sky dome
    if (dir.y > 0.02) {
      vec2 cloudUV = (dir.xz / (dir.y + 0.18)) * 1.45 + vec2(uTime * 0.014, uTime * 0.008);
      float c = fbm(cloudUV);
      float cloudDensity = smoothstep(0.46, 0.82, c) * smoothstep(0.02, 0.22, dir.y) * (1.0 - smoothstep(0.58, 0.96, dir.y));
      float sunLit = 0.72 + 0.28 * max(dot(dir, normalize(uSunDir)), 0.0);
      vec3 cloudColor = mix(uHorizonColor * 0.85, vec3(1.0, 0.99, 0.97), sunLit);
      col = mix(col, cloudColor, cloudDensity * 0.68);
    }

    float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunAmt, 10.0) * 0.36;
    col += uSunColor * smoothstep(0.9975, 0.9992, sunAmt) * 2.0;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class SkyEnvironment {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();
    this._envRT = null;

    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x1a66b8) },
      uHorizonColor: { value: new THREE.Color(0xcbe7f7) },
      uSunColor: { value: new THREE.Color(0xfffaf0) },
      uSunDir: { value: new THREE.Vector3(210, 290, 160).normalize() },
      uTime: { value: 0 },
    };

    const skyGeo = new THREE.SphereGeometry(2400, 36, 24);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(this.skyMesh);

    this.sunLight = new THREE.DirectionalLight(0xfffaf0, 3.6);
    this.sunLight.position.set(210, 290, 160);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 850;
    const d = 260;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0xbfe4ff, 0x1e5c7a, 1.35);
    scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xeef6ff, 0.48);
    scene.add(this.ambientLight);

    this.scene.fog = new THREE.FogExp2(0xaad4ee, 0.00045);

    this.lightningLight = new THREE.DirectionalLight(0xcfe8ff, 0);
    this.lightningLight.position.set(-100, 250, -100);
    scene.add(this.lightningLight);
    this.isStorm = false;
    this._lightningTimer = 4;

    this._buildHorizonIslands();
    this._buildSeabirds();
    this._buildSeaSprayRain();
  }

  _buildHorizonIslands() {
    const islandGroup = new THREE.Group();
    const mountainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: false,
    });
    const shoreFoamMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });

    const placements = [
      { x: -340, z: -290, r: 125, h: 92 },
      { x: -210, z: -360, r: 95,  h: 68 },
      { x: 350,  z: -270, r: 145, h: 112 },
      { x: 470,  z: -160, r: 105, h: 74 },
      { x: 35,   z: -450, r: 170, h: 124 },
      { x: -430, z: 35,   r: 130, h: 86 },
      { x: 420,  z: 130,  r: 135, h: 95 },
      { x: -280, z: 350,  r: 120, h: 78 },
      { x: 310,  z: 360,  r: 130, h: 84 },
    ];

    const cShore = new THREE.Color(0x9b8d74);
    const cForest = new THREE.Color(0x3b593f);
    const cRock = new THREE.Color(0x5a5d62);
    const cPeak = new THREE.Color(0xcbd5e1);
    const tmpCol = new THREE.Color();

    for (const p of placements) {
      const geo = new THREE.PlaneGeometry(p.r * 2.6, p.r * 2.3, 38, 38);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const dist = Math.hypot(vx / (p.r * 1.18), vz / (p.r * 1.02));
        const falloff = Math.max(0, 1 - dist * dist);

        // Cordillera multi-cumbre con crestas escarpadas
        const n1 = Math.sin(vx * 0.032 + p.x * 0.1) * Math.cos(vz * 0.036 + p.z * 0.1) * 0.5 + 0.5;
        const n2 = Math.sin(vx * 0.085 - vz * 0.075 + p.r) * 0.5 + 0.5;
        const n3 = Math.abs(Math.sin(vx * 0.14 + vz * 0.12));
        const ridge = n1 * 0.5 + n2 * 0.3 + n3 * 0.2;

        const y = Math.pow(falloff, 1.35) * p.h * (0.28 + ridge * 0.85) - 4.0;
        pos.setY(i, y);

        // Coloración por altitud (orilla -> bosque -> roca -> cumbre)
        const hNorm = THREE.MathUtils.clamp((y + 1.0) / p.h, 0, 1);
        if (hNorm < 0.14) {
          tmpCol.copy(cShore).lerp(cForest, hNorm / 0.14);
        } else if (hNorm < 0.48) {
          tmpCol.copy(cForest).lerp(cRock, (hNorm - 0.14) / 0.34);
        } else if (hNorm < 0.80) {
          tmpCol.copy(cRock);
        } else {
          tmpCol.copy(cRock).lerp(cPeak, (hNorm - 0.80) / 0.20);
        }
        colors[i * 3] = tmpCol.r;
        colors[i * 3 + 1] = tmpCol.g;
        colors[i * 3 + 2] = tmpCol.b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mountainMat);
      mesh.position.set(p.x, 0, p.z);
      mesh.rotation.y = (p.x * 0.13) % Math.PI;
      mesh.receiveShadow = true;
      islandGroup.add(mesh);

      // Aro de espuma blanca costera en la base
      const foamRing = new THREE.Mesh(
        new THREE.RingGeometry(p.r * 0.88, p.r * 1.02, 36),
        shoreFoamMat
      );
      foamRing.rotation.x = -Math.PI / 2;
      foamRing.position.set(p.x, 0.22, p.z);
      islandGroup.add(foamRing);
    }
    this.scene.add(islandGroup);
  }

  _buildSeabirds() {
    this.birds = [];
    const birdMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
    const wingGeo = new THREE.BoxGeometry(0.9, 0.04, 0.22);

    for (let i = 0; i < 14; i++) {
      const bird = new THREE.Group();
      const leftWing = new THREE.Mesh(wingGeo, birdMat);
      leftWing.position.x = -0.42;
      const rightWing = new THREE.Mesh(wingGeo, birdMat);
      rightWing.position.x = 0.42;
      bird.add(leftWing, rightWing);
      this.scene.add(bird);

      this.birds.push({
        group: bird,
        leftWing,
        rightWing,
        cx: (Math.random() - 0.5) * 180,
        cz: 40 + (Math.random() - 0.5) * 160,
        radius: 35 + Math.random() * 55,
        altitude: 22 + Math.random() * 24,
        speed: (0.22 + Math.random() * 0.25) * (Math.random() > 0.5 ? 1 : -1),
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  _buildSeaSprayRain() {
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 420;
      positions[i * 3 + 1] = Math.random() * 90;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 420;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.75,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.sprayPoints = new THREE.Points(geo, mat);
    this.scene.add(this.sprayPoints);
  }

  _updateEnvMap(preset) {
    const envScene = new THREE.Scene();
    const geo = new THREE.SphereGeometry(50, 24, 16);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(preset.skyTop) },
        uMid: { value: new THREE.Color(preset.skyHorizon) },
        uBot: { value: new THREE.Color(preset.oceanDeep) },
      },
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBot; varying vec3 vP;
        void main(){
          vec3 c = vP.y > 0.0 ? mix(uMid, uTop, pow(vP.y, 0.6)) : mix(uMid * 0.7, uBot, pow(-vP.y, 0.45));
          gl_FragColor = vec4(c * 1.28, 1.0);
        }`,
      side: THREE.BackSide,
    });
    envScene.add(new THREE.Mesh(geo, mat));

    if (this._envRT) this._envRT.dispose();
    this._envRT = this.pmremGenerator.fromScene(envScene, 0.04);
    this.scene.environment = this._envRT.texture;
    geo.dispose();
    mat.dispose();
  }

  applyPreset(preset, key) {
    this.isStorm = key === 'storm';

    this.sunLight.position.set(...preset.sunPosition);
    this.sunLight.color.setHex(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;

    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;

    this.ambientLight.intensity = preset.ambientIntensity;

    this.scene.fog.color.setHex(preset.fogColor);
    this.scene.fog.density = preset.fogDensity;

    this.skyUniforms.uTopColor.value.setHex(preset.skyTop);
    this.skyUniforms.uHorizonColor.value.setHex(preset.skyHorizon);
    this.skyUniforms.uSunColor.value.setHex(preset.sunColor);
    this.skyUniforms.uSunDir.value.set(...preset.sunPosition).normalize();

    this.renderer.toneMappingExposure = preset.exposure;
    this._updateEnvMap(preset);
  }

  update(dt, waveAmplitude = 1.0) {
    this.skyUniforms.uTime.value += dt;
    const t = this.skyUniforms.uTime.value;

    // Animar aves marinas
    for (const b of this.birds) {
      const a = t * b.speed + b.phase;
      b.group.position.set(
        b.cx + Math.cos(a) * b.radius,
        b.altitude + Math.sin(t * 2.1 + b.phase) * 1.5,
        b.cz + Math.sin(a) * b.radius
      );
      b.group.rotation.y = Math.atan2(-Math.sin(a) * Math.sign(b.speed), Math.cos(a) * Math.sign(b.speed));
      const flap = Math.sin(t * 7.5 + b.phase) * 0.42;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // Rocío marino / lluvia proporcional a la intensidad de olas o tormenta
    const sprayTarget = this.isStorm ? 0.65 : THREE.MathUtils.clamp((waveAmplitude - 1.5) * 0.35, 0, 0.55);
    this.sprayPoints.material.opacity = THREE.MathUtils.lerp(this.sprayPoints.material.opacity, sprayTarget, dt * 3);
    if (this.sprayPoints.material.opacity > 0.02) {
      const pos = this.sprayPoints.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * (this.isStorm ? 46 : 22);
        let x = pos.getX(i) + dt * 10;
        if (y < 0) y = 90;
        if (x > 210) x = -210;
        pos.setXY(i, x, y);
      }
      pos.needsUpdate = true;
    }

    if (!this.isStorm) {
      this.lightningLight.intensity = 0;
      return;
    }
    if (this.lightningLight.intensity > 0) {
      this.lightningLight.intensity = Math.max(0, this.lightningLight.intensity - dt * 18);
    } else {
      this._lightningTimer -= dt;
      if (this._lightningTimer <= 0) {
        this.lightningLight.intensity = 5.5;
        this._lightningTimer = 3.5 + Math.random() * 6.5;
      }
    }
  }
}
