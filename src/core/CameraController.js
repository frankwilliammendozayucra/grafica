import * as THREE from 'three';

export class CameraController {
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
      const dist = Math.max(28, ship.spec.length * 1.15);
      this.controls.target.copy(ship.position).add(new THREE.Vector3(0, 3, 0));
      this.camera.position.set(
        ship.position.x + dist * 0.55,
        ship.position.y + dist * 0.55,
        ship.position.z + dist * 1.1
      );
      this._prevShipPos.copy(ship.position);
      this._hasPrev = true;
    }
  }

  update(dt, selectedShip) {
    if (!selectedShip || this.mode === 'free') return;

    if (this.mode === 'follow') {
      if (!this._hasPrev) {
        this._prevShipPos.copy(selectedShip.position);
        this._hasPrev = true;
      }
      const deltaMove = new THREE.Vector3().subVectors(selectedShip.position, this._prevShipPos);
      this.camera.position.add(deltaMove);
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
