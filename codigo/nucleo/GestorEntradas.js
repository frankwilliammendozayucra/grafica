import * as THREE from 'three';

export class GestorEntradas {
  constructor(domElement, camera, callbacks) {
    this.domElement = domElement;
    this.camera = camera;
    this.callbacks = callbacks;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.oceanPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    this._downPos = { x: 0, y: 0 };
    this.keys = new Set();

    this.domElement.addEventListener('pointerdown', (e) => {
      this._downPos.x = e.clientX;
      this._downPos.y = e.clientY;
    });

    this.domElement.addEventListener('pointerup', (e) => this._onPointerUp(e));
    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this._onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  getDriveInput() {
    let throttle = 0;
    let steer = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 0.65;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer -= 1;
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 1.45 : 1.0;
    return { throttle: throttle * boost, steer };
  }

  _updateNDC(event) {
    const rect = this.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _onPointerUp(event) {
    const dx = event.clientX - this._downPos.x;
    const dy = event.clientY - this._downPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    this._updateNDC(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (event.button === 0) {
      const shipGroups = this.callbacks.getSelectableGroups();
      const hits = this.raycaster.intersectObjects(shipGroups, true);
      if (hits.length > 0) {
        let obj = hits[0].object;
        while (obj && !obj.userData.shipEntity) {
          obj = obj.parent;
        }
        if (obj && obj.userData.shipEntity) {
          this.callbacks.onShipClicked(obj.userData.shipEntity);
          return;
        }
      }
    } else if (event.button === 2) {
      const hitPoint = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.oceanPlane, hitPoint)) {
        this.callbacks.onOceanWaypoint(hitPoint);
      }
    }
  }

  _onKeyDown(event) {
    const target = event.target;
    const isTextInput =
      target &&
      (target.tagName === 'TEXTAREA' ||
        (target.tagName === 'INPUT' && target.type !== 'range'));
    if (isTextInput) return;

    // Evitar que flechas/Tab/Espacio muevan scroll o disparen botones del HUD
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)
    ) {
      event.preventDefault();
      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }
    }

    this.keys.add(event.code);

    if (event.repeat) return;

    switch (event.code) {
      case 'Digit1':
        this.callbacks.onWeaponKey('guns');
        break;
      case 'Digit2':
        this.callbacks.onWeaponKey('vls');
        break;
      case 'Digit3':
        this.callbacks.onWeaponKey('torp');
        break;
      case 'KeyX':
      case 'Enter':
        this.callbacks.onFireAllSelected();
        break;
      case 'KeyG':
        this.callbacks.onMassiveSalvo();
        break;
      case 'KeyQ':
        this.callbacks.onPrevShip();
        break;
      case 'KeyE':
        this.callbacks.onNextShip();
        break;
      case 'Tab':
        this.callbacks.onCycleTarget();
        break;
      case 'KeyC':
        this.callbacks.onCycleCameraMode();
        break;
      case 'KeyV':
        this.callbacks.onCycleWeather();
        break;
      case 'KeyB':
        this.callbacks.onToggleSubDive();
        break;
      case 'KeyF':
        this.callbacks.onToggleAutoFire();
        break;
      case 'KeyR':
        this.callbacks.onRestart();
        break;
      case 'Space':
        this.callbacks.onTogglePause();
        break;
      default:
        break;
    }
  }
}
