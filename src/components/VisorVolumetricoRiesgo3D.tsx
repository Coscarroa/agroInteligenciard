import React, { useEffect, useRef, useState, useMemo } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import gsap from "gsap";
import { Provincia, PROVINCIAS_DOMINICANAS } from "../data/provincias";
import { PROVINCIAS_OFICIALES_RD_GEOJSON } from "../data/provinciasGeoJSONOficial";
import { TelemetriaProvinciaCompleta } from "../services/agroTelemetryService";
import {
  HorizonteRiesgoMeses,
  EscenarioClimaticoENSO,
  DesgloseRiesgoProvincia3D,
  calcularMapaRiesgoVolumetrico32Provincias,
} from "../services/agroRiesgoVolumetricoLatamService";
import { calcularPerfilRenderizadoAdaptativoWebGL } from "../services/agroPerformanceService";
import { registrarEventoWebGLAdaptativoSentry } from "../services/agroMonitoringSentryService";
import {
  Box,
  Landmark,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Droplets,
  Thermometer,
  Wind,
  Compass,
  CheckCircle2,
} from "lucide-react";

interface VisorVolumetricoRiesgo3DProps {
  selectedProvincia: Provincia;
  telemetriaActiva: TelemetriaProvinciaCompleta;
  onSelectProvincia: (p: Provincia) => void;
  onEnviarRiesgoACredito: (
    riesgoPct: number,
    escenario: EscenarioClimaticoENSO,
    horizonteMeses: HorizonteRiesgoMeses,
    diagnostico: string
  ) => void;
}

// Centro geográfico de la República Dominicana para proyección cartográfica 3D local
const LON_CENTER = -70.16;
const LAT_CENTER = 18.73;
const SCALE_GEO = 3.2; // Escala de grados a unidades 3D

function projectLonLatToXZ(lon: number, lat: number): [number, number] {
  const x = (lon - LON_CENTER) * SCALE_GEO * Math.cos((LAT_CENTER * Math.PI) / 180);
  // En Three.js +Z apunta hacia el espectador (Sur), por lo que invertimos Latitud
  const z = -(lat - LAT_CENTER) * SCALE_GEO;
  return [x, z];
}

interface ProvinciaPrismRecord {
  provinciaId: string;
  prismGroup: THREE.Group;
  bodyMesh: THREE.Mesh;
  capMesh: THREE.Mesh;
  edgeLine: THREE.LineSegments;
  bodyMaterial: THREE.MeshStandardMaterial;
  capMaterial: THREE.MeshStandardMaterial;
  edgeMaterial: THREE.LineBasicMaterial;
  centroidX: number;
  centroidZ: number;
}

export const VisorVolumetricoRiesgo3D: React.FC<
  VisorVolumetricoRiesgo3DProps
> = ({
  selectedProvincia,
  telemetriaActiva,
  onSelectProvincia,
  onEnviarRiesgoACredito,
}) => {
  const canvasMountRef = useRef<HTMLDivElement>(null);

  const [horizonteMeses, setHorizonteMeses] = useState<HorizonteRiesgoMeses>(3);
  const [escenarioClimatico, setEscenarioClimatico] =
    useState<EscenarioClimaticoENSO>("Normal");
  const [hoveredProvId, setHoveredProvId] = useState<string | null>(null);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [sincronizadoExito, setSincronizadoExito] = useState<boolean>(false);

  // Mapa completo de riesgo climático (0-100%) de las 32 provincias
  const mapaRiesgo32 = useMemo(
    () =>
      calcularMapaRiesgoVolumetrico32Provincias(
        horizonteMeses,
        escenarioClimatico,
        telemetriaActiva
      ),
    [horizonteMeses, escenarioClimatico, telemetriaActiva]
  );

  const riesgoProvinciaActiva: DesgloseRiesgoProvincia3D =
    mapaRiesgo32[selectedProvincia.id] ||
    Object.values(mapaRiesgo32)[0];

  const riesgoHover: DesgloseRiesgoProvincia3D | null =
    hoveredProvId && mapaRiesgo32[hoveredProvId]
      ? mapaRiesgo32[hoveredProvId]
      : null;

  // Referencias mutables para comunicación sin desmontar el contexto WebGL
  const prismsMapRef = useRef<Record<string, ProvinciaPrismRecord>>({});
  const requestRenderRef = useRef<(() => void) | null>(null);
  const resetCameraRef = useRef<(() => void) | null>(null);
  const selectedProvIdRef = useRef<string>(selectedProvincia.id);
  const hoveredProvIdRef = useRef<string | null>(null);
  const onSelectProvinciaRef = useRef(onSelectProvincia);
  onSelectProvinciaRef.current = onSelectProvincia;
  const mapaRiesgoRef = useRef(mapaRiesgo32);
  mapaRiesgoRef.current = mapaRiesgo32;

  // Inicialización del lienzo 3D independiente y liberación estricta de memoria al desmontar
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    // 1. Detección de Software WebGL (SwiftShader / llvmpipe) según directrices Three.js
    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement("canvas");
      const gl = probeCanvas.getContext("webgl2");
      if (!gl) return true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(320, container.clientHeight);
    const perfilWebGL = calcularPerfilRenderizadoAdaptativoWebGL(false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);
    scene.fog = new THREE.FogExp2(0x060b16, 0.032);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 150);
    camera.position.set(0, 11.2, 11.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && perfilWebGL.antialias,
      powerPreference: perfilWebGL.powerPreference,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : perfilWebGL.targetPixelRatio
    );
    const initialBufferW = Math.max(
      320,
      Math.round(width * perfilWebGL.bufferScaleFactor)
    );
    const initialBufferH = Math.max(
      240,
      Math.round(height * perfilWebGL.bufferScaleFactor)
    );
    renderer.setSize(initialBufferW, initialBufferH, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.shadowMap.enabled = !isSoftwareGl && perfilWebGL.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      registrarEventoWebGLAdaptativoSentry("webgl_context_lost", {
        componente: "VisorVolumetricoRiesgo3D",
        nivelHardware: perfilWebGL.nivelHardware,
        hardwareConcurrency: perfilWebGL.hardwareConcurrency,
        deviceMemoryGB: perfilWebGL.deviceMemoryGB,
        bufferScaleFactor: perfilWebGL.bufferScaleFactor,
      });
    };
    renderer.domElement.addEventListener(
      "webglcontextlost",
      handleContextLost,
      false
    );

    // 2. Entorno de reflexión de estudio (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // 3. Iluminación de estudio de 3 puntos (Cálida principal + Fría hemisférica + Contraluz)
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 0.85);
    hemiLight.position.set(0, 18, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyLight.position.set(8, 16, 9);
    keyLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -12;
      keyLight.shadow.camera.right = 12;
      keyLight.shadow.camera.top = 10;
      keyLight.shadow.camera.bottom = -10;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x10b981, 0.75);
    rimLight.position.set(-10, 9, -8);
    scene.add(rimLight);

    // 4. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minPolarAngle = 0.25;
    controls.minDistance = 5.5;
    controls.maxDistance = 24;
    controls.target.set(0, 0.4, 0);

    // 5. Plataforma Base Cartográfica (Plinto Oceánico Caribe / Atlántico)
    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];

    const plinthGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(11.5, 12.2, 0.28, 64);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0b1528,
      roughness: 0.75,
      metalness: 0.25,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.15;
    baseMesh.receiveShadow = !isSoftwareGl;
    plinthGroup.add(baseMesh);

    const ringGeo = new THREE.RingGeometry(10.8, 10.88, 64);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.01;
    plinthGroup.add(ringMesh);

    const gridHelper = new THREE.GridHelper(20, 24, 0x1e293b, 0x0f172a);
    gridHelper.position.y = 0.005;
    plinthGroup.add(gridHelper);
    scene.add(plinthGroup);

    geometriesToDispose.push(baseGeo, ringGeo);
    materialsToDispose.push(baseMat, ringMat);

    // 6. Construcción de los 32 Prismas Poligonales Extruidos de las Provincias
    const clickableMeshes: THREE.Object3D[] = [];
    const prismsRecord: Record<string, ProvinciaPrismRecord> = {};

    for (const feature of PROVINCIAS_OFICIALES_RD_GEOJSON.features) {
      const provId = feature.id;
      const riesgoInicial = mapaRiesgoRef.current[provId];
      const initialColorHex = riesgoInicial ? riesgoInicial.colorHex : "#10B981";
      const initialHeight = riesgoInicial ? riesgoInicial.alturaExtrusion3D : 0.6;

      const rawPolygons: number[][][][] =
        feature.geometry.type === "Polygon"
          ? [feature.geometry.coordinates]
          : feature.geometry.coordinates;

      const shapes: THREE.Shape[] = [];
      let sumX = 0;
      let sumZ = 0;
      let countPts = 0;

      for (const poly of rawPolygons) {
        const outerRing = poly[0];
        if (!outerRing || outerRing.length < 3) continue;

        const shape = new THREE.Shape();
        const step = outerRing.length > 90 ? 2 : 1;
        let started = false;

        for (let i = 0; i < outerRing.length; i += step) {
          const [lon, lat] = outerRing[i];
          const [px, pz] = projectLonLatToXZ(lon, lat);
          sumX += px;
          sumZ += pz;
          countPts++;
          // ExtrudeGeometry trabaja en X, Y y extruye en +Z.
          // Luego rotamos -90° en X: local X -> world X, local Y -> world -Z, local +Z -> world +Y
          if (!started) {
            shape.moveTo(px, -pz);
            started = true;
          } else {
            shape.lineTo(px, -pz);
          }
        }
        if (started) {
          shapes.push(shape);
        }
      }

      if (shapes.length === 0) continue;

      // Parte 1: Prisma Principal de la Provincia (Altura Unitaria = 1.0 para escalar en Y con GSAP)
      const extrudeGeo = new THREE.ExtrudeGeometry(shapes, {
        depth: 1.0,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.015,
        bevelSegments: 2,
        curveSegments: 4,
      });
      extrudeGeo.rotateX(-Math.PI / 2);

      // Parte 2: Corona Superior Biselada con diferente rugosidad/metalicidad
      const capGeo = new THREE.ExtrudeGeometry(shapes, {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.01,
        bevelSegments: 1,
      });
      capGeo.rotateX(-Math.PI / 2);
      capGeo.translate(0, 0.98, 0);

      // Parte 3: Contorno Superior de Alta Precisión
      const edgesGeo = new THREE.EdgesGeometry(capGeo, 25);

      const baseColor = new THREE.Color(initialColorHex);
      const isSelected = provId === selectedProvIdRef.current;

      const bodyMaterial = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.48,
        metalness: 0.18,
        emissive: baseColor.clone().multiplyScalar(isSelected ? 0.35 : 0.08),
      });

      const capMaterial = new THREE.MeshStandardMaterial({
        color: baseColor.clone().offsetHSL(0, 0, 0.08),
        roughness: 0.2,
        metalness: 0.45,
        emissive: baseColor.clone().multiplyScalar(isSelected ? 0.45 : 0.12),
      });

      const edgeMaterial = new THREE.LineBasicMaterial({
        color: isSelected ? 0xffffff : 0xe2e8f0,
        transparent: true,
        opacity: isSelected ? 0.95 : 0.42,
      });

      const bodyMesh = new THREE.Mesh(extrudeGeo, bodyMaterial);
      bodyMesh.castShadow = !isSoftwareGl;
      bodyMesh.receiveShadow = !isSoftwareGl;
      bodyMesh.userData = { provinciaId: provId };
      bodyMesh.layers.enable(1);

      const capMesh = new THREE.Mesh(capGeo, capMaterial);
      capMesh.userData = { provinciaId: provId };
      capMesh.layers.enable(1);

      const edgeLine = new THREE.LineSegments(edgesGeo, edgeMaterial);

      const prismGroup = new THREE.Group();
      prismGroup.add(bodyMesh);
      prismGroup.add(capMesh);
      prismGroup.add(edgeLine);
      prismGroup.scale.set(1, initialHeight, 1);

      scene.add(prismGroup);
      clickableMeshes.push(bodyMesh, capMesh);

      geometriesToDispose.push(extrudeGeo, capGeo, edgesGeo);
      materialsToDispose.push(bodyMaterial, capMaterial, edgeMaterial);

      prismsRecord[provId] = {
        provinciaId: provId,
        prismGroup,
        bodyMesh,
        capMesh,
        edgeLine,
        bodyMaterial,
        capMaterial,
        edgeMaterial,
        centroidX: countPts > 0 ? sumX / countPts : 0,
        centroidZ: countPts > 0 ? sumZ / countPts : 0,
      };
    }

    prismsMapRef.current = prismsRecord;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 7. Ciclo de Renderizado Bajo Demanda (con soporte Software WebGL afterDraw)
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let isDisposed = false;

    function afterDraw(cb: () => void) {
      if (isDisposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== "function") {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (isDisposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (isDisposed) return;
        renderDirty = false;
        const hasDamping = controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty || (controls.enableDamping && hasDamping)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener("change", requestRender);

    resetCameraRef.current = () => {
      gsap.to(camera.position, {
        x: 0,
        y: 11.2,
        z: 11.8,
        duration: 0.75,
        ease: "power2.out",
        onUpdate: () => {
          controls.update();
          requestRender();
        },
      });
      gsap.to(controls.target, {
        x: 0,
        y: 0.4,
        z: 0,
        duration: 0.75,
        ease: "power2.out",
        onUpdate: () => {
          controls.update();
          requestRender();
        },
      });
    };

    // 8. Raycasting Eficiente para Hover y Clic en Provincias 3D
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let lastHoverCheck = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const updateHighlightAppearance = () => {
      for (const [id, rec] of Object.entries(prismsMapRef.current)) {
        const isSel = id === selectedProvIdRef.current;
        const isHov = id === hoveredProvIdRef.current;
        rec.edgeMaterial.color.setHex(
          isSel ? 0xffffff : isHov ? 0x38bdf8 : 0xe2e8f0
        );
        rec.edgeMaterial.opacity = isSel ? 0.98 : isHov ? 0.85 : 0.42;
        const baseCol = rec.bodyMaterial.color;
        rec.bodyMaterial.emissive
          .copy(baseCol)
          .multiplyScalar(isSel ? 0.36 : isHov ? 0.24 : 0.08);
        rec.capMaterial.emissive
          .copy(baseCol)
          .multiplyScalar(isSel ? 0.46 : isHov ? 0.3 : 0.12);
      }
      requestRender();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      const hitProvId =
        hits.length > 0 ? hits[0].object.userData?.provinciaId || null : null;

      if (hitProvId !== hoveredProvIdRef.current) {
        hoveredProvIdRef.current = hitProvId;
        setHoveredProvId(hitProvId);
        renderer.domElement.style.cursor = hitProvId ? "pointer" : "grab";
        updateHighlightAppearance();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      if (dist > 6) return; // Fue rotación de cámara, no clic

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const clickedId = hits[0].object.userData?.provinciaId;
        if (clickedId) {
          const foundProv = PROVINCIAS_DOMINICANAS.find(
            (p) => p.id === clickedId
          );
          if (foundProv) {
            selectedProvIdRef.current = foundProv.id;
            onSelectProvinciaRef.current(foundProv);
            updateHighlightAppearance();
          }
        }
      }
    };

    const domElem = renderer.domElement;
    domElem.addEventListener("pointermove", handlePointerMove);
    domElem.addEventListener("pointerdown", handlePointerDown);
    domElem.addEventListener("pointerup", handlePointerUp);

    const handleResize = () => {
      if (!container || isDisposed) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(300, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const adaptiveW = Math.max(
        300,
        Math.round(w * perfilWebGL.bufferScaleFactor)
      );
      const adaptiveH = Math.max(
        240,
        Math.round(h * perfilWebGL.bufferScaleFactor)
      );
      renderer.setSize(adaptiveW, adaptiveH, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      requestRender();
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Render inicial
    requestRender();

    // 9. Limpieza Estricta de Memoria WebGL (renderer.dispose()) al cerrar la pestaña o el modal
    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      domElem.removeEventListener("webglcontextlost", handleContextLost);
      domElem.removeEventListener("pointermove", handlePointerMove);
      domElem.removeEventListener("pointerdown", handlePointerDown);
      domElem.removeEventListener("pointerup", handlePointerUp);
      controls.removeEventListener("change", requestRender);
      controls.dispose();

      // Detener todas las animaciones GSAP activas
      for (const rec of Object.values(prismsMapRef.current)) {
        gsap.killTweensOf(rec.prismGroup.scale);
        gsap.killTweensOf(rec.bodyMaterial.color);
        gsap.killTweensOf(rec.capMaterial.color);
      }

      for (const geo of geometriesToDispose) {
        geo.dispose();
      }
      for (const mat of materialsToDispose) {
        mat.dispose();
      }
      gridHelper.geometry.dispose();
      if (Array.isArray(gridHelper.material)) {
        gridHelper.material.forEach((m) => m.dispose());
      } else {
        gridHelper.material.dispose();
      }
      envTexture.dispose();
      scene.clear();
      renderer.dispose();
      if (domElem.parentNode) {
        domElem.parentNode.removeChild(domElem);
      }
      prismsMapRef.current = {};
      requestRenderRef.current = null;
    };
  }, []);

  // Animación suave en tiempo real vía GSAP de alturas (eje Y) y colores al cambiar horizonte, escenario o provincia
  useEffect(() => {
    selectedProvIdRef.current = selectedProvincia.id;
    const records = prismsMapRef.current;
    const reqRender = requestRenderRef.current;
    if (!records || Object.keys(records).length === 0 || !reqRender) return;

    for (const [provId, rec] of Object.entries(records)) {
      const datosRiesgo = mapaRiesgo32[provId];
      if (!datosRiesgo) continue;

      const targetHeight = datosRiesgo.alturaExtrusion3D;
      const targetColor = new THREE.Color(datosRiesgo.colorHex);
      const capTargetColor = targetColor.clone().offsetHSL(0, 0, 0.08);
      const isSelected = provId === selectedProvincia.id;
      const isHovered = provId === hoveredProvIdRef.current;

      // Animar altura de extrusión con GSAP
      gsap.to(rec.prismGroup.scale, {
        y: targetHeight,
        duration: 0.65,
        ease: "power2.out",
        onUpdate: reqRender,
      });

      // Animar color del cuerpo principal con GSAP
      gsap.to(rec.bodyMaterial.color, {
        r: targetColor.r,
        g: targetColor.g,
        b: targetColor.b,
        duration: 0.55,
        ease: "power2.out",
        onUpdate: () => {
          rec.bodyMaterial.emissive
            .copy(rec.bodyMaterial.color)
            .multiplyScalar(isSelected ? 0.36 : isHovered ? 0.24 : 0.08);
          reqRender();
        },
      });

      // Animar color de la corona superior
      gsap.to(rec.capMaterial.color, {
        r: capTargetColor.r,
        g: capTargetColor.g,
        b: capTargetColor.b,
        duration: 0.55,
        ease: "power2.out",
        onUpdate: () => {
          rec.capMaterial.emissive
            .copy(rec.capMaterial.color)
            .multiplyScalar(isSelected ? 0.46 : isHovered ? 0.3 : 0.12);
        },
      });

      rec.edgeMaterial.color.setHex(
        isSelected ? 0xffffff : isHovered ? 0x38bdf8 : 0xe2e8f0
      );
      rec.edgeMaterial.opacity = isSelected ? 0.98 : isHovered ? 0.85 : 0.42;
    }

    reqRender();
  }, [mapaRiesgo32, selectedProvincia.id]);

  const handleSincronizarConCredito = () => {
    onEnviarRiesgoACredito(
      riesgoProvinciaActiva.porcentajeRiesgoTotal,
      escenarioClimatico,
      horizonteMeses,
      riesgoProvinciaActiva.diagnosticoRiesgoClimatico
    );
    setSincronizadoExito(true);
    setTimeout(() => setSincronizadoExito(false), 3000);
  };

  return (
    <div className="space-y-4">
      {/* Contenedor Principal del Lienzo 3D Volumétrico (con HUD Semántico sin backdrop-filter sobre WebGL) */}
      <div className="relative w-full h-[470px] sm:h-[520px] rounded-2xl overflow-hidden border border-slate-800 bg-[#060b16] shadow-2xl">
        {/* Lienzo Three.js Aislado */}
        <div ref={canvasMountRef} className="w-full h-full" />

        {/* HUD Superior Izquierdo: Título Minimalista y Leyenda Cromática de Extrusión */}
        <div className="absolute top-3 left-3 z-10 bg-slate-950/92 border border-slate-800 rounded-xl px-3.5 py-2.5 max-w-md pointer-events-auto">
          <div className="flex items-center gap-2">
            <Box className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-bold text-slate-100">
              Visor Volumétrico 3D de Riesgo Climático · 32 Provincias RD
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981] inline-block" />
              <span>&lt; 25% Bajo</span>
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B] inline-block" />
              <span>25% - 60% Moderado</span>
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F43F5E] inline-block" />
              <span>&gt; 60% Crítico</span>
            </span>
          </div>
        </div>

        {/* HUD Superior Derecho: Botón Reiniciar Cámara + Indicador de Provincia bajo el Cursor */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-2 pointer-events-auto">
          {riesgoHover && (
            <div className="bg-slate-950/92 border border-slate-700 rounded-xl px-3 py-1.5 text-xs flex items-center gap-2">
              <span className="font-bold text-slate-100">
                {riesgoHover.provinciaNombre}
              </span>
              <span className="text-slate-500">·</span>
              <span
                className="font-mono font-bold tabular-nums"
                style={{ color: riesgoHover.colorHex }}
              >
                {riesgoHover.porcentajeRiesgoTotal}% Riesgo
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => resetCameraRef.current?.()}
            className="px-3 py-1.5 rounded-xl bg-slate-950/92 hover:bg-slate-900 border border-slate-800 text-slate-200 hover:text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            title="Restaurar vista cenital 3D"
          >
            <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Centrar Cámara</span>
          </button>
        </div>

        {/* Dock Inferior Colapsable sobre el Visor 3D (Cero Oclusión del Centro 3D) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(920px,95%)] pointer-events-auto">
          <div className="flex justify-center mb-1">
            <button
              type="button"
              onClick={() => setIsDockCollapsed((prev) => !prev)}
              className="px-3 py-1 rounded-t-xl bg-slate-950/95 border border-b-0 border-slate-800 text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {isDockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Mostrar Controles 3D</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  <span>Ocultar Controles</span>
                </>
              )}
            </button>
          </div>

          {!isDockCollapsed && (
            <div className="bg-slate-950/95 border border-slate-800 rounded-2xl p-3.5 shadow-2xl grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              {/* Control Deslizante (Slider Temporal: 3, 6 y 12 meses) */}
              <div className="md:col-span-5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-300">
                    Proyección Temporal de Riesgo:
                  </span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                    Horizonte a {horizonteMeses} Meses
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={1}
                    value={
                      horizonteMeses === 3 ? 0 : horizonteMeses === 6 ? 1 : 2
                    }
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setHorizonteMeses(val === 0 ? 3 : val === 1 ? 6 : 12);
                    }}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    {([3, 6, 12] as HorizonteRiesgoMeses[]).map((m) => (
                      <button
                        type="button"
                        key={m}
                        onClick={() => setHorizonteMeses(m)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold transition cursor-pointer ${
                          horizonteMeses === m
                            ? "bg-emerald-500 text-slate-950"
                            : "bg-slate-900 text-slate-400 hover:text-white"
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Selector de Escenario Climático (Normal, El Niño, La Niña) */}
              <div className="md:col-span-7 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-300">
                  Escenario Climático Regional (Animación Volumétrica GSAP):
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEscenarioClimatico("Normal")}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer whitespace-nowrap truncate border ${
                      escenarioClimatico === "Normal"
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                        : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                    }`}
                  >
                    Normal (Histórico)
                  </button>
                  <button
                    type="button"
                    onClick={() => setEscenarioClimatico("El_Nino_Sequia")}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer whitespace-nowrap truncate border ${
                      escenarioClimatico === "El_Nino_Sequia"
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                    }`}
                  >
                    El Niño [Sequía]
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEscenarioClimatico("La_Nina_Exceso_Lluvia")
                    }
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer whitespace-nowrap truncate border ${
                      escenarioClimatico === "La_Nina_Exceso_Lluvia"
                        ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                        : "bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200"
                    }`}
                  >
                    La Niña [Exceso Lluvia]
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tarjeta Compacta de Inspección de la Provincia Seleccionada en el Visor 3D + Sincronización con Crédito */}
      <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3.5">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-slate-100">
                Desglose Volumétrico de Riesgo ·{" "}
                {riesgoProvinciaActiva.provinciaNombre}
              </h3>
              <span className="text-xs text-slate-400">
                · {riesgoProvinciaActiva.macroRegion} · Cultivo líder:{" "}
                {riesgoProvinciaActiva.cultivoPrincipal}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {riesgoProvinciaActiva.diagnosticoRiesgoClimatico}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-[11px] text-slate-400">
                Riesgo Climático ({horizonteMeses}m)
              </div>
              <div
                className="text-2xl font-bold font-mono tabular-nums"
                style={{ color: riesgoProvinciaActiva.colorHex }}
              >
                {riesgoProvinciaActiva.porcentajeRiesgoTotal}% ·{" "}
                {riesgoProvinciaActiva.nivelRiesgo}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSincronizarConCredito}
              className="px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-bold text-xs flex items-center gap-2 transition cursor-pointer shadow-lg shadow-indigo-500/20 whitespace-nowrap"
            >
              {sincronizadoExito ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Riesgo Sincronizado</span>
                </>
              ) : (
                <>
                  <Landmark className="w-4 h-4" />
                  <span>Enviar Riesgo al Evaluador de Crédito</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 4 Indicadores del Desglose del Porcentaje de Riesgo Climático */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-sky-400" />
                <span>Anomalía de Lluvias</span>
              </span>
              <span className="font-mono font-bold text-sky-300 tabular-nums">
                {riesgoProvinciaActiva.componentes.anomaliaLluviasPct}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-400 rounded-full transition-all duration-300"
                style={{
                  width: `${riesgoProvinciaActiva.componentes.anomaliaLluviasPct}%`,
                }}
              />
            </div>
            <div className="text-[10.5px] text-slate-400">
              Ponderación 32% (Inundación / Sequía)
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                <span>Estrés Térmico y ET₀</span>
              </span>
              <span className="font-mono font-bold text-amber-300 tabular-nums">
                {riesgoProvinciaActiva.componentes.estresTermicoPct}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full transition-all duration-300"
                style={{
                  width: `${riesgoProvinciaActiva.componentes.estresTermicoPct}%`,
                }}
              />
            </div>
            <div className="text-[10.5px] text-slate-400">
              Ponderación 22% (Evapotranspiración)
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-rose-400" />
                <span>Exposición Ciclónica</span>
              </span>
              <span className="font-mono font-bold text-rose-300 tabular-nums">
                {riesgoProvinciaActiva.componentes.exposicionCiclonicaPct}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
              <div
                className="h-full bg-rose-400 rounded-full transition-all duration-300"
                style={{
                  width: `${riesgoProvinciaActiva.componentes.exposicionCiclonicaPct}%`,
                }}
              />
            </div>
            <div className="text-[10.5px] text-slate-400">
              Ponderación 24% (Trayectoria Vaguadas)
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                <span>Déficit Infraest. Riego</span>
              </span>
              <span className="font-mono font-bold text-emerald-300 tabular-nums">
                {riesgoProvinciaActiva.componentes.vulnerabilidadRiegoPct}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                style={{
                  width: `${riesgoProvinciaActiva.componentes.vulnerabilidadRiegoPct}%`,
                }}
              />
            </div>
            <div className="text-[10.5px] text-slate-400 truncate">
              {riesgoProvinciaActiva.infraestructuraRiegoReferencia}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
