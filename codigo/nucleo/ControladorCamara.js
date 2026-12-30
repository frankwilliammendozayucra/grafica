import * as THREE from 'three';

export class ControladorCamara {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.mode = 'free'; // 'free' | 'follow' | 'inspect'
    this._desiredTarget = new THREE.Vector3();
    this._desiredPos = new THREE.Vector3();
    this._prevShipPos = new THREE.Vector3();
    this._hasPrev = false;
  }

  setMode(mode, ship) {
    this.mode = mode;
    this._hasPrev = false;

    if (!ship) return;

    if (mode === 'inspect') {
      const dist = Math.max(14, ship.spec.length * 0.62);
      this._desiredTarget.copy(ship.position).add(new THREE.Vector3(0, 3.2, 0));
      this._desiredPos.set(
        ship.position.x + dist * 0.85,
        ship.position.y + dist * 0.42,
        ship.position.z + dist * 0.72
      );
      this.controls.target.copy(this._desiredTarget);
      this.camera.position.copy(this._desiredPos);
      this.controls.update();
    } else if (mode === 'follow') {
      const dist = Math.max(32, ship.spec.length * 1.45);
      const fwdX = -Math.sin(ship.heading);
      const fwdZ = -Math.cos(ship.heading);
      this.controls.target.copy(ship.position).add(new THREE.Vector3(0, 3.2, 0));
      // Posicionar cámara detrás de la popa mirando hacia la proa del barco elegido
      this.camera.position.set(
        ship.position.x - fwdX * dist + dist * 0.25,
        ship.position.y + dist * 0.42,
        ship.position.z - fwdZ * dist
      );
      this.controls.update();
      this._prevShipPos.copy(ship.position);
      this._hasPrev = true;
    }
  }

  update(dt, selectedShip) {
    if (!selectedShip || !selectedShip.alive || this.mode === 'free') return;

    if (this.mode === 'follow') {
      if (!this._hasPrev) {
        this._prevShipPos.copy(selectedShip.position);
        this._hasPrev = true;
      }
      const deltaMove = new THREE.Vector3().subVectors(selectedShip.position, this._prevShipPos);
      this.camera.position.add(deltaMove);
      if (this.camera.position.y < 3.5) this.camera.position.y = 3.5;
      this.controls.target.lerp(
        this._desiredTarget.copy(selectedShip.position).add(new THREE.Vector3(0, 3, 0)),
        Math.min(1, dt * 6)
      );
      this._prevShipPos.copy(selectedShip.position);
    } else if (this.mode === 'inspect') {
      this._desiredTarget.copy(selectedShip.position).add(new THREE.Vector3(0, 2.8, 0));
      this.controls.target.lerp(this._desiredTarget, Math.min(1, dt * 8));
    }
  }
}
