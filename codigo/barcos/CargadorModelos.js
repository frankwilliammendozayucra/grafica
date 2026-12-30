import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class CargadorModelos {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();
  }

  /**
   * Carga un modelo .glb, normaliza su tamaño objetivo y apoya su base en y = 0
   */
  async loadNormalizedModel(url, targetLength = 4.2) {
    if (this.cache.has(url)) {
      return this.cache.get(url).clone(true);
    }

    const gltf = await this.loader.loadAsync(url);
    const root = gltf.scene;

    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material && child.material.isMeshStandardMaterial) {
          child.material.envMapIntensity = 1.25;
        }
      }
    });

    // Calcular caja delimitadora para normalizar escala y centrar base en Y=0
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = targetLength / maxDim;

    const wrapper = new THREE.Group();
    root.scale.setScalar(scale);
    root.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale
    );
    wrapper.add(root);

    this.cache.set(url, wrapper);
    return wrapper.clone(true);
  }
}
