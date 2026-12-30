# Batalla Naval 3D — Flota de Guerra Moderna en Alta Mar (Three.js)

Simulación táctica naval 3D interactiva en tiempo real desarrollada con **Three.js**, **WebGL PBR**, **Shaders GLSL** y arquitectura modular en español (ES Modules).

## Estructura del Proyecto

```text
batalla-naval-3d/
├── index.html                            # Entrada principal + HUD de juego + importmap
├── package.json                          # Dependencias y scripts Vite
├── vite.config.js                        # Configuración de servidor y compilación
├── recursos/
│   └── modelos/
│       └── helicoptero-transporte-militar.glb
└── codigo/
    ├── principal.js                      # Orquestador principal (AplicacionBatallaNaval)
    ├── estilos/
    │   ├── base.css                      # Variables CSS, reset y tipografía
    │   └── interfaz.css                  # Estilos del HUD de juego y sliders de olas
    ├── nucleo/
    │   ├── Motor.js                      # Scene, PerspectiveCamera, WebGLRenderer, Bloom HDR
    │   ├── ControladorCamara.js          # Modos de cámara (Seguir, Inspección, Libre)
    │   └── GestorEntradas.js             # Raycaster (NDC), mouse y controles WASD/teclas
    ├── configuracion/
    │   ├── catalogoBarcos.js             # 12 clases de buques y flotas desplegadas
    │   └── climas.js                     # Presets (Día Soleado, Atardecer, Tormenta)
    ├── mundo/
    │   ├── Oceano.js                     # Shader GLSL Gerstner 6 octavas + SSS + espuma
    │   └── CieloEntorno.js               # Cielo, montañas con vertex-colors, aves y luces
    ├── barcos/
    │   ├── materiales.js                 # Materiales PBR navales y CanvasTexture
    │   ├── SistemasArmas.js              # Torretas, cañones con retroceso, CIWS, VLS, radares
    │   ├── shaderEstela.js               # Shader de estela espumosa y aro de selección
    │   ├── CargadorModelos.js            # Carga y normalización de modelos .glb (GLTFLoader)
    │   ├── ConstructorFreedomLCS.js      # Modelo USS Freedom (LCS) con camuflaje Dazzle
    │   ├── ConstructorPortacontenedores.js # Mega Portacontenedores (ULCS) con InstancedMesh
    │   ├── ConstructorBarcos.js          # Constructores modulares de todas las clases
    │   └── EntidadBarco.js               # Flotabilidad, navegación manual/waypoint y daño
    ├── combate/
    │   ├── GestorEfectos.js              # Explosiones volumétricas GLSL 3D FBM, chispas y agua
    │   ├── SistemaProyectiles.js         # Balística parabólica, misiles VLS y torpedos
    │   └── IAFlota.js                    # Inteligencia artificial táctica de flotas
    ├── sonido/
    │   └── MotorSonido.js                # Audio procedural (Web Audio API)
    └── interfaz/
        ├── GestorInterfaz.js             # Selector de barcos, + Barco y sliders de olas
        └── RenderizadorRadar.js          # Radar táctico AEGIS 2D en Canvas
```

## Cómo ejecutar

Con Node.js:
```powershell
npx serve -l 8080
```
Luego abre `http://localhost:8080/` en tu navegador.
