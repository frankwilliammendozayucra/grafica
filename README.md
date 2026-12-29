# Batalla Naval 3D — Flota de Guerra Moderna en Alta Mar (Three.js)

Simulación táctica naval 3D interactiva en tiempo real desarrollada con **Three.js** y arquitectura modular (ES Modules).

## Estructura del Proyecto

```text
batalla-naval-3d/
├── index.html                   # Entrada principal + HUD táctico + importmap
├── package.json                 # Dependencias y scripts Vite
├── vite.config.js               # Configuración de servidor y compilación
└── src/
    ├── main.js                  # Orquestador principal de la simulación
    ├── styles/
    │   ├── base.css             # Variables CSS, reset y tipografía
    │   └── hud.css              # Estilos del HUD naval, radar y consola
    ├── core/
    │   ├── Engine.js            # Scene, PerspectiveCamera, WebGLRenderer, OrbitControls
    │   ├── CameraController.js  # Modos de cámara (Libre, Seguir, Inspección de cañones)
    │   └── InputManager.js      # Raycaster (NDC), mouse y atajos de teclado
    ├── config/
    │   ├── shipCatalog.js       # Especificaciones técnicas de las 8 clases de buques
    │   └── weatherPresets.js    # Presets de clima (Día, Atardecer, Tormenta)
    ├── world/
    │   ├── Ocean.js             # Shader GLSL de olas Gerstner + altura de ola CPU
    │   └── SkyEnvironment.js    # Cielo procedural, DirectionalLight + sombras, niebla
    ├── ships/
    │   ├── materials.js         # Materiales PBR navales y CanvasTexture de cubiertas
    │   ├── WeaponSystems.js     # Torretas giratorias, cañones con retroceso, CIWS, VLS, radares
    │   ├── ShipBuilder.js       # Constructores modulares de las 8 clases de buques
    │   └── ShipEntity.js        # Entidad de buque (flotabilidad, navegación, puntería, hundimiento)
    ├── combat/
    │   ├── ProjectileSystem.js  # Proyectiles balísticos, misiles VLS y torpedos
    │   ├── VFXManager.js        # Fogonazos, columnas de agua, explosiones y humo
    │   └── FleetAI.js           # Inteligencia artificial táctica de la flota hostil
    └── ui/
        ├── HUDManager.js        # Lista de flota, telemetría, cooldowns y registro
        └── RadarRenderer.js     # Radar táctico AEGIS 2D en Canvas
```

## Cómo ejecutar

### Opción A: Con Node.js / Vite
```bash
npm install
npm run dev
```

### Opción B: Sin Node.js (Python HTTP Server)
```bash
python -m http.server 8080
```
Luego abre `http://localhost:8080` en tu navegador.
