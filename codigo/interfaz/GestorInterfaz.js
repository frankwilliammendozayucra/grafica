import { SHIP_CLASSES } from '../configuracion/catalogoBarcos.js';

export class GestorInterfaz {
  constructor(callbacks) {
    this.callbacks = callbacks;

    this.uiLayers = document.querySelectorAll('.ui-layer');
    this.drawer = document.getElementById('dock-drawer');
    this.btnToggle = document.getElementById('btn-toggle-dock');
    this.sliderWaveHeight = document.getElementById('slider-wave-height');
    this.sliderWaveSpeed = document.getElementById('slider-wave-speed');
    this.btnPause = document.getElementById('btn-pause');
    this.btnCamMode = document.getElementById('btn-cam-mode');

    this.elAlliedCount = document.getElementById('allied-count');
    this.elEnemyCount = document.getElementById('enemy-count');
    this.elChips = document.getElementById('ship-chips');
    this.btnAddShip = document.getElementById('btn-add-ship');
    this.addShipMenu = document.getElementById('add-ship-menu');

    this.elSelCode = document.getElementById('sel-code');
    this.elSelName = document.getElementById('sel-name');
    this.elSelSpeed = document.getElementById('sel-speed');
    this.elSelHpFill = document.getElementById('sel-hp-fill');

    this.btnGuns = document.getElementById('btn-guns');
    this.btnVls = document.getElementById('btn-vls');
    this.btnTorp = document.getElementById('btn-torp');
    this.btnSubDive = document.getElementById('btn-sub-dive');
    this.cdGuns = document.getElementById('cd-guns');
    this.cdVls = document.getElementById('cd-vls');
    this.cdTorp = document.getElementById('cd-torp');
    this.subState = document.getElementById('sub-state');

    this.banner = document.getElementById('battle-banner');
    this.bannerTitle = document.getElementById('banner-title');

    this._camIndex = 1; // iniciar en 'follow' para jugar cómodo
    this._camModes = ['free', 'follow', 'inspect'];
    this._envKeys = ['day', 'sunset', 'storm'];
    this._envIndex = 0;

    this._buildAddShipMenu();
    this._bindControls();
  }

  _blurActive() {
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
  }

  _buildAddShipMenu() {
    this.addShipMenu.innerHTML = '';
    for (const spec of Object.values(SHIP_CLASSES)) {
      const btn = document.createElement('button');
      btn.className = 'add-menu-item';
      btn.innerHTML = `${spec.className} <span>${spec.type}</span>`;
      btn.addEventListener('click', () => {
        this.addShipMenu.classList.add('hidden');
        this.callbacks.onAddShip(spec.type);
        this._blurActive();
      });
      this.addShipMenu.appendChild(btn);
    }
  }

  _bindControls() {
    this.btnToggle.addEventListener('click', () => { this.drawer.classList.toggle('collapsed'); this._blurActive(); });
    this.btnAddShip.addEventListener('click', () => { this.addShipMenu.classList.toggle('hidden'); this._blurActive(); });

    this.sliderWaveHeight.addEventListener('input', (e) => {
      this.callbacks.onWaveHeightChange(parseFloat(e.target.value));
    });
    this.sliderWaveHeight.addEventListener('change', () => this._blurActive());
    this.sliderWaveSpeed.addEventListener('input', (e) => {
      this.callbacks.onWaveSpeedChange(parseFloat(e.target.value));
    });
    this.sliderWaveSpeed.addEventListener('change', () => this._blurActive());

    const envButtons = {
      day: document.getElementById('env-day'),
      sunset: document.getElementById('env-sunset'),
      storm: document.getElementById('env-storm'),
    };
    this._envButtons = envButtons;
    for (const [key, btn] of Object.entries(envButtons)) {
      btn.addEventListener('click', () => {
        this._envIndex = this._envKeys.indexOf(key);
        Object.values(envButtons).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onWeatherChange(key);
        this._blurActive();
      });
    }

    this.btnSoloMode = document.getElementById('btn-solo-mode');
    this.btnSoloMode.addEventListener('click', () => {
      const isSolo = this.callbacks.onToggleSoloMode();
      this.btnSoloMode.classList.toggle('active', isSolo);
      this.btnSoloMode.textContent = isSolo ? '📦' : '⚔️';
      this._blurActive();
    });

    document.getElementById('btn-next-ship').addEventListener('click', () => {
      this.callbacks.onNextShip();
      this._blurActive();
    });

    this.btnCamMode.addEventListener('click', () => {
      this.cycleCameraModeUI();
      this._blurActive();
    });

    document.getElementById('btn-salvo').addEventListener('click', () => {
      this.callbacks.onMassiveSalvo();
      this._blurActive();
    });
    this.btnPause.addEventListener('click', () => {
      this.callbacks.onTogglePause();
      this._blurActive();
    });
    document.getElementById('btn-restart-top').addEventListener('click', () => {
      this.callbacks.onRestart();
      this._blurActive();
    });
    document.getElementById('btn-restart-dock').addEventListener('click', () => {
      this.callbacks.onRestart();
      this._blurActive();
    });
    document.getElementById('btn-hide-all').addEventListener('click', () => {
      this.toggleAllUI();
      this._blurActive();
    });

    this.btnGuns.addEventListener('click', () => { this.callbacks.onFire('guns'); this._blurActive(); });
    this.btnVls.addEventListener('click', () => { this.callbacks.onFire('vls'); this._blurActive(); });
    this.btnTorp.addEventListener('click', () => { this.callbacks.onFire('torp'); this._blurActive(); });
    this.btnSubDive.addEventListener('click', () => { this.callbacks.onToggleSubDive(); this._blurActive(); });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyH') this.toggleAllUI();
    });
  }

  cycleCameraModeUI() {
    this._camIndex = (this._camIndex + 1) % this._camModes.length;
    const mode = this._camModes[this._camIndex];
    this.btnCamMode.classList.toggle('active', mode !== 'free');
    this.callbacks.onCameraMode(mode);
  }

  cycleWeatherUI() {
    this._envIndex = (this._envIndex + 1) % this._envKeys.length;
    const key = this._envKeys[this._envIndex];
    Object.values(this._envButtons).forEach((b) => b.classList.remove('active'));
    this._envButtons[key].classList.add('active');
    this.callbacks.onWeatherChange(key);
  }

  buildShipChips(alliedShips, selectedShip) {
    this.elChips.innerHTML = '';
    for (const ship of alliedShips) {
      const chip = document.createElement('button');
      chip.className = 'ship-chip' + (ship === selectedShip ? ' active' : '') + (!ship.alive ? ' sunk' : '');
      chip.dataset.shipId = ship.id;
      chip.title = `${ship.name} (${ship.spec.className})`;
      chip.innerHTML = `
        <span>${ship.code}</span>
        <div class="ship-chip-bar"><div class="ship-chip-fill" style="width:100%"></div></div>
      `;
      chip.addEventListener('click', () => {
        this.callbacks.onSelectShip(ship);
        this._blurActive();
      });
      this.elChips.appendChild(chip);
    }
  }

  update(alliedShips, enemyShips, selectedShip) {
    this.elAlliedCount.textContent = String(alliedShips.filter((s) => s.alive).length);
    this.elEnemyCount.textContent = String(enemyShips.filter((s) => s.alive).length);

    for (const ship of alliedShips) {
      const chip = this.elChips.querySelector(`[data-ship-id="${ship.id}"]`);
      if (!chip) continue;
      chip.classList.toggle('active', ship === selectedShip);
      chip.classList.toggle('sunk', !ship.alive);
      const fill = chip.querySelector('.ship-chip-fill');
      const pct = Math.max(0, Math.round((ship.hp / ship.maxHp) * 100));
      fill.style.width = `${pct}%`;
      fill.style.background = pct < 35 ? '#f59e0b' : '#38bdf8';
    }

    if (!selectedShip) return;
    this.elSelCode.textContent = selectedShip.code;
    this.elSelName.textContent = selectedShip.name;
    this.elSelSpeed.textContent = `${(selectedShip.speed * 1.94).toFixed(0)} kn`;
    const hpPct = Math.max(0, Math.round((selectedShip.hp / selectedShip.maxHp) * 100));
    this.elSelHpFill.style.width = `${hpPct}%`;

    this._setWeaponBtn(this.btnGuns, this.cdGuns, selectedShip.spec.hasGuns, selectedShip.cooldowns.guns, selectedShip.alive);
    this._setWeaponBtn(this.btnVls, this.cdVls, selectedShip.spec.hasVLS, selectedShip.cooldowns.vls, selectedShip.alive);
    this._setWeaponBtn(this.btnTorp, this.cdTorp, selectedShip.spec.hasTorpedoes, selectedShip.cooldowns.torp, selectedShip.alive);

    this.btnSubDive.style.display = selectedShip.spec.isSubmarine ? 'flex' : 'none';
    this.subState.textContent = selectedShip.isSubmerged ? 'SUMERGIDO' : 'SUPERFICIE';
  }

  _setWeaponBtn(btn, label, available, cd, alive) {
    btn.disabled = !available || !alive || cd > 0;
    btn.classList.toggle('cooling', cd > 0);
    label.textContent = !available ? 'N/A' : cd > 0 ? `${cd.toFixed(1)}s` : 'LISTO';
  }

  setWaveSliders(height, speed) {
    if (typeof height === 'number') this.sliderWaveHeight.value = String(height);
    if (typeof speed === 'number') this.sliderWaveSpeed.value = String(speed);
  }

  setPausedUI(paused) {
    this.btnPause.textContent = paused ? '▶️' : '⏸️';
  }

  showBanner(victory) {
    this.banner.classList.remove('hidden');
    this.bannerTitle.textContent = victory ? 'DERROTA ENEMIGA' : 'DERROTA DE FLOTA';
    this.bannerTitle.style.color = victory ? '#38bdf8' : '#fb7185';
  }

  hideBanner() {
    this.banner.classList.add('hidden');
  }

  toggleAllUI() {
    this.uiLayers.forEach((el) => el.classList.toggle('hidden-ui'));
  }
}
