/// <reference types="@types/google.maps" />
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Wrapper, Status } from "@googlemaps/react-wrapper";
import * as THREE from "three";
import { Provincia, PROVINCIAS_DOMINICANAS } from "../data/provincias";
import {
  PROVINCIAS_OFICIALES_RD_GEOJSON,
  FRONTERAS_MACROREGIONALES,
} from "../data/provinciasGeoJSONOficial";
import {
  TelemetriaProvinciaCompleta,
  calcularTelemetriaProvincialRealista,
} from "../services/agroTelemetryService";
import {
  VerticeParcelaGPS,
  calcularTrazabilidadParcelaEUDR,
  obtenerInfraestructuraAgricolaProvincia,
  PuntoInfraestructuraAgricola,
} from "../services/agroEstrategicoService";
import {
  guardarParcelaTrazadaEnSesion,
  obtenerParcelaTrazadaDeSesion,
} from "../services/agroScoreFinTechService";
import {
  calcularPerfilRenderizadoAdaptativoWebGL,
  PerfilRenderizadoAdaptativoWebGL,
} from "../services/agroPerformanceService";
import {
  capturarErrorRedRuralSentry,
  registrarEventoWebGLAdaptativoSentry,
} from "../services/agroMonitoringSentryService";
import { ActiveLayersState } from "./LayerControlPanel";
import { DraggableLayerControl, LayerKey } from "./DraggableLayerControl";
import { UnifiedWeatherDetail } from "./UnifiedWeatherDetail";
import {
  Radio,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  Thermometer,
  Droplets,
  Sun,
  Wind,
  Crosshair,
  CheckCircle2,
  X,
  Landmark,
  Clock,
  Phone,
} from "lucide-react";

interface GoogleMapsPlatformRDProps {
  selectedProvincia: Provincia;
  telemetriaActiva?: TelemetriaProvinciaCompleta;
  onSelectProvincia: (p: Provincia) => void;
  onOpenAgenteConContexto?: (mensaje: string) => void;
  onOpenBitacora?: () => void;
  onOpenSimuladorCredito?: () => void;
  onOpenPlanificadorRiego?: () => void;
  activeLayers: ActiveLayersState;
  onToggleLayer: (layerKey: LayerKey) => void;
  layerOrder: LayerKey[];
  onReorderLayers: (newOrder: LayerKey[]) => void;
  isLayersPopoverOpen?: boolean;
  onCloseLayersPopover?: () => void;
  isActiveTab?: boolean;
  isLiteMode?: boolean;
}

export interface TelemetriaHoverData {
  titulo: string;
  subtitulo?: string;
  estadoNivel: "Verde" | "Amarilla" | "Roja";
  estadoTexto: string;
  temperatura_c: number;
  humedad_suelo_pct: number;
  perdida_agua_mm: number;
  viento_kmh: number;
}

const API_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
  "AIzaSyBFH-yjV8TzRwLaUOAzLoeF2RxPUD0FqjA";

// Map ID vectorial opcional configurado por el usuario en Google Cloud Console
const CUSTOM_VECTOR_MAP_ID =
  import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || "";

const ANCHOR_LAT = 18.7357;
const ANCHOR_LNG = -70.1627;

/**
 * Zonas de alta humedad para el sistema climático dinámico 3D (La Vega, Constanza, Duarte y Samaná)
 */
const ZONAS_ALTA_HUMEDAD_CLIMA = [
  {
    id: "zona-constanza",
    nombre: "Valle de Constanza",
    lat: 18.9084,
    lng: -70.7441,
    radio_m: 19000,
    color: "#38BDF8",
    intensidad: 1.25,
  },
  {
    id: "zona-lavega",
    nombre: "La Vega (Cibao Central)",
    lat: 19.222,
    lng: -70.529,
    radio_m: 23000,
    color: "#06B6D4",
    intensidad: 1.35,
  },
  {
    id: "zona-duarte",
    nombre: "Duarte (Cuenca del Yuna)",
    lat: 19.2975,
    lng: -70.2528,
    radio_m: 26000,
    color: "#22D3EE",
    intensidad: 1.45,
  },
  {
    id: "zona-samana",
    nombre: "Bahía de Samaná",
    lat: 19.2056,
    lng: -69.3369,
    radio_m: 24000,
    color: "#818CF8",
    intensidad: 1.5,
  },
];

/**
 * Calcula los datos para el tooltip flotante usando el motor microclimático unificado
 * para garantizar 100% de coherencia con el panel derecho "Clima y Suelo".
 */
function calcularTelemetriaBaseProvincia(prov: Provincia): TelemetriaHoverData {
  const full = calcularTelemetriaProvincialRealista(prov);
  const nivel = full.boletin_indomet.nivel_alerta;
  return {
    titulo: full.provincia_nombre,
    subtitulo: `${full.macro_region} · ${full.elevacion_msnm} msnm`,
    estadoNivel: nivel,
    estadoTexto:
      nivel === "Roja"
        ? "Alerta Roja"
        : nivel === "Amarilla"
        ? "Precaución"
        : "Normal",
    temperatura_c: full.condiciones.temperatura_c,
    humedad_suelo_pct: full.agrometeorologia.humedad_suelo_porcentaje_campo,
    perdida_agua_mm: full.agrometeorologia.evapotranspiracion_fao_et0_mm,
    viento_kmh: full.condiciones.velocidad_viento_kmh,
  };
}

/**
 * Convierte coordenadas WGS84 (lng, lat) a metros locales relativos al centro de RD
 * para posicionar los vértices en la escena Three.js sincronizada con WebGLOverlayView.
 */
function latLngToMeters(lat: number, lng: number): { x: number; y: number } {
  const earthRadius = 6378137;
  const cosAnchor = Math.cos((ANCHOR_LAT * Math.PI) / 180);
  const dLng = ((lng - ANCHOR_LNG) * Math.PI) / 180;
  const x = dLng * earthRadius * cosAnchor;
  const mercLat = Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const mercAnchor = Math.log(
    Math.tan(Math.PI / 4 + (ANCHOR_LAT * Math.PI) / 360)
  );
  const y = (mercLat - mercAnchor) * earthRadius * cosAnchor;
  return { x, y };
}

/**
 * Shaders GLSL personalizados en Three.js para el efecto de resplandor (glow)
 * en la capa de Límites Provinciales.
 */
const PROVINCIAL_GLOW_VERTEX_SHADER = `
  attribute float aProgress;
  varying float vProgress;
  varying vec3 vPosition;

  void main() {
    vProgress = aProgress;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PROVINCIAL_GLOW_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uIntensity;
  uniform float uOpacity;
  varying float vProgress;

  void main() {
    float wave = 0.5 + 0.5 * sin(uTime * 3.2 + vProgress * 25.1327);
    float pulse = mix(0.75, 1.35, wave) * uIntensity;
    vec3 glowColor = uColor * pulse + vec3(0.18, 0.28, 0.35) * pow(wave, 2.0) * uIntensity;
    gl_FragColor = vec4(glowColor, clamp(uOpacity * pulse, 0.0, 1.0));
  }
`;

/**
 * Shaders GLSL 60 FPS para el Barrido de Radar Meteorológico y Neblina Húmeda ("Lluvias en Vivo")
 */
const RADAR_SWEEP_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RADAR_SWEEP_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float dist = length(centered);
    if (dist > 1.0) discard;

    float angle = atan(centered.y, centered.x);
    float sweepAngle = mod(uTime * 1.85, 6.2831853) - 3.1415926;
    float diff = mod(angle - sweepAngle + 6.2831853, 6.2831853);
    float sweepTrail = smoothstep(0.0, 1.65, 1.65 - diff);

    // Ondas concéntricas de precipitación y neblina orográfica
    float ripple = 0.5 + 0.5 * sin(dist * 16.0 - uTime * 3.8);
    float edgeFade = smoothstep(1.0, 0.12, dist);

    float alpha = (0.16 + 0.28 * sweepTrail + 0.14 * ripple) * edgeFade * uIntensity;
    vec3 finalColor = mix(uColor, vec3(0.78, 0.96, 1.0), sweepTrail * 0.45);
    gl_FragColor = vec4(finalColor, clamp(alpha, 0.0, 0.65));
  }
`;

/**
 * Shaders GLSL 60 FPS en GPU para Partículas de Lluvia y Neblina Flotante sobre La Vega, Constanza y Duarte
 */
const RAIN_PARTICLES_VERTEX_SHADER = `
  attribute float aPhase;
  attribute float aSpeed;
  uniform float uTime;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    // Movimiento vertical de lluvia y deriva suave por vientos alisios en GPU (0 costo CPU)
    float cycle = mod(uTime * aSpeed + aPhase, 1.0);
    pos.z = mix(4200.0, 120.0, cycle);
    pos.x += sin(uTime * 1.3 + aPhase * 6.2831) * 420.0;
    pos.y += cos(uTime * 1.1 + aPhase * 6.2831) * 320.0;

    vAlpha = sin(cycle * 3.1415926);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = mix(2.5, 5.5, 1.0 - cycle);
  }
`;

const RAIN_PARTICLES_FRAGMENT_SHADER = `
  varying float vAlpha;
  void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float r = length(coord);
    if (r > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, r);
    gl_FragColor = vec4(0.55, 0.90, 1.0, soft * vAlpha * 0.82);
  }
`;

interface InternalMapProps {
  selectedProvincia: Provincia;
  telemetriaActiva?: TelemetriaProvinciaCompleta;
  onSelectProvincia: (p: Provincia) => void;
  onOpenAgenteConContexto?: (mensaje: string) => void;
  onOpenBitacora?: () => void;
  onOpenSimuladorCredito?: () => void;
  onOpenPlanificadorRiego?: () => void;
  activeLayers: ActiveLayersState;
  onToggleLayer: (layerKey: LayerKey) => void;
  layerOrder: LayerKey[];
  onReorderLayers: (newOrder: LayerKey[]) => void;
  sensoresIoT: any[];
  radarCeldas: any[];
  ndviPuntos: any[];
  isLayersPopoverOpen?: boolean;
  onCloseLayersPopover?: () => void;
  isActiveTab?: boolean;
  isLiteMode?: boolean;
}

const InternalMapComponent: React.FC<InternalMapProps> = ({
  selectedProvincia,
  telemetriaActiva,
  onSelectProvincia,
  onOpenAgenteConContexto,
  onOpenBitacora,
  onOpenSimuladorCredito,
  onOpenPlanificadorRiego,
  activeLayers,
  onToggleLayer,
  layerOrder,
  onReorderLayers,
  sensoresIoT,
  radarCeldas,
  ndviPuntos,
  isLayersPopoverOpen = false,
  onCloseLayersPopover,
  isActiveTab = true,
  isLiteMode = false,
}) => {
  const wrapperContainerRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const threeGlowCanvasRef = useRef<HTMLCanvasElement>(null);
  const rainCanvasRef = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [hoveredProvId, setHoveredProvId] = useState<string | null>(null);
  const [selectedSensor, setSelectedSensor] = useState<any | null>(null);
  const [selectedInfra, setSelectedInfra] =
    useState<PuntoInfraestructuraAgricola | null>(null);
  const [currentTilt, setCurrentTilt] = useState<number>(45);

  // =========================================================================
  // MÁQUINA DE ESTADOS ESTRICTA PARA TRAZABILIDAD DE PARCELA 3D (EUDR)
  // =========================================================================
  const [isDrawingMode, setIsDrawingMode] = useState<boolean>(false);
  const [parcelVertices, setParcelVertices] = useState<VerticeParcelaGPS[]>(
    () => {
      const saved = obtenerParcelaTrazadaDeSesion();
      return saved && Array.isArray(saved.vertices) && saved.vertices.length >= 3
        ? saved.vertices
        : [];
    }
  );
  const isDrawingModeRef = useRef<boolean>(false);
  isDrawingModeRef.current = isDrawingMode;

  const parcelPolygonRef = useRef<google.maps.Polygon | null>(null);
  const parcelPolylineRef = useRef<google.maps.Polyline | null>(null);
  const parcelVertexMarkersRef = useRef<google.maps.Marker[]>([]);
  const infraMarkersRef = useRef<google.maps.Marker[]>([]);

  const trazabilidadParcela = useMemo(() => {
    if (parcelVertices.length < 3) return null;
    return calcularTrazabilidadParcelaEUDR(parcelVertices, selectedProvincia);
  }, [parcelVertices, selectedProvincia]);

  // Sincronizar automáticamente la parcela trazada con el Motor de Agro-Score RD (+80 pts EUDR)
  useEffect(() => {
    guardarParcelaTrazadaEnSesion(trazabilidadParcela);
  }, [trazabilidadParcela]);

  const handleAddParcelVertex = useCallback((lat: number, lng: number) => {
    setParcelVertices((prev) => [
      ...prev,
      {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      },
    ]);
  }, []);

  const handleStartDrawingParcel = useCallback(() => {
    setParcelVertices([]);
    setIsDrawingMode(true);
    setSelectedSensor(null);
    setSelectedInfra(null);
    if (mapRef.current) {
      const z = mapRef.current.getZoom() || 8.5;
      if (z < 13) {
        mapRef.current.panTo({
          lat: selectedProvincia.latitud,
          lng: selectedProvincia.longitud,
        });
        mapRef.current.setZoom(14);
      }
    }
  }, [selectedProvincia]);

  const handleFinishPolygon = useCallback(() => {
    setIsDrawingMode(false);
  }, []);

  const handleCancelDrawing = useCallback(() => {
    setParcelVertices([]);
    setIsDrawingMode(false);
  }, []);

  const handleLoadParcelVertices = useCallback(
    (loaded: VerticeParcelaGPS[]) => {
      setParcelVertices(loaded);
      setIsDrawingMode(false);
      if (mapRef.current && loaded.length > 0) {
        mapRef.current.panTo(loaded[0]);
        mapRef.current.setZoom(15);
      }
    },
    []
  );

  // Diccionario de telemetría meteorológica por provincia (inicializado con las 32 demarcaciones + actualizado desde API)
  const [telemetriaPorProvincia, setTelemetriaPorProvincia] = useState<
    Record<string, TelemetriaHoverData>
  >(() => {
    const initialMap: Record<string, TelemetriaHoverData> = {};
    PROVINCIAS_DOMINICANAS.forEach((p) => {
      initialMap[p.id] = calcularTelemetriaBaseProvincia(p);
    });
    return initialMap;
  });

  const telemetriaRef = useRef<Record<string, TelemetriaHoverData>>(
    telemetriaPorProvincia
  );
  telemetriaRef.current = telemetriaPorProvincia;

  // Estado del Tooltip Flotante Interactivo (sigue el cursor con +15px de desplazamiento)
  const [hoverTooltipData, setHoverTooltipData] =
    useState<TelemetriaHoverData | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({
    x: -999,
    y: -999,
  });

  const radarCirclesRef = useRef<google.maps.Circle[]>([]);
  const heatmapLayerRef = useRef<any>(null);
  const sensorMarkersRef = useRef<google.maps.Marker[]>([]);
  const regionalPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const webglOverlayRef = useRef<any>(null);

  // Referencias para el Shader de Resplandor (Glow) y Sistema Climático 3D en Three.js
  const provincialBordersGroupRef = useRef<THREE.Group | null>(null);
  const rainClimateGroupRef = useRef<THREE.Group | null>(null);
  const rainShaderMaterialsRef = useRef<THREE.ShaderMaterial[]>([]);
  const provinceShaderMaterialsRef = useRef<Map<string, THREE.ShaderMaterial[]>>(
    new Map()
  );

  const activeProvincesLayerRef = useRef<boolean>(activeLayers.provinces);
  const activePrecipitationLayerRef = useRef<boolean>(
    activeLayers.precipitation
  );
  const isLiteModeRef = useRef<boolean>(isLiteMode);
  const selectedProvIdRef = useRef<string>(selectedProvincia.id);
  const hoveredProvIdRef = useRef<string | null>(hoveredProvId);

  // Perfil de Renderizado Adaptativo WebGL basado en navigator.hardwareConcurrency y navigator.deviceMemory
  const perfilWebGL = useMemo<PerfilRenderizadoAdaptativoWebGL>(
    () => calcularPerfilRenderizadoAdaptativoWebGL(isLiteMode),
    [isLiteMode]
  );
  const perfilWebGLRef = useRef<PerfilRenderizadoAdaptativoWebGL>(perfilWebGL);
  perfilWebGLRef.current = perfilWebGL;

  activeProvincesLayerRef.current = activeLayers.provinces;
  activePrecipitationLayerRef.current = activeLayers.precipitation;
  isLiteModeRef.current = isLiteMode;
  selectedProvIdRef.current = selectedProvincia.id;
  hoveredProvIdRef.current = hoveredProvId;

  // Efecto Climático Dinámico 60 FPS en Canvas 2D ligero sincronizado con las zonas húmedas (Se pausa automáticamente en Modo Ahorro de Datos Rural 3G / Lite)
  useEffect(() => {
    const canvas = rainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (!activeLayers.precipitation || !isActiveTab || isLiteMode) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let animFrameId: number;
    const resizeCanvas = () => {
      if (!canvas.parentElement) return;
      canvas.width = canvas.parentElement.clientWidth;
      canvas.height = canvas.parentElement.clientHeight;
    };
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    // 75 gotas ligeras + 3 bancos de neblina suave para mantener 60 FPS constantes
    const drops = Array.from({ length: 75 }, (_, i) => ({
      x: (i * 97) % Math.max(300, canvas.width),
      y: (i * 53) % Math.max(300, canvas.height),
      len: 11 + (i % 9),
      speedY: 5.5 + (i % 5) * 0.9,
      speedX: -1.1 - (i % 3) * 0.25,
      alpha: 0.14 + (i % 5) * 0.035,
    }));

    let phase = 0;
    const renderRainOverlay = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      phase += 0.018;

      // Bancos sutiles de neblina orográfica flotante sobre el Cibao / Cordillera Central
      const fogX = w * 0.46 + Math.sin(phase) * 35;
      const fogY = h * 0.44 + Math.cos(phase * 0.8) * 20;
      const fogGrad = ctx.createRadialGradient(
        fogX,
        fogY,
        20,
        fogX,
        fogY,
        Math.min(w, h) * 0.34
      );
      fogGrad.addColorStop(0, "rgba(56, 189, 248, 0.08)");
      fogGrad.addColorStop(0.5, "rgba(6, 182, 212, 0.04)");
      fogGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, 0, w, h);

      // Trazos de lluvia impulsados por los vientos alisios
      ctx.lineWidth = 1.15;
      ctx.lineCap = "round";
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        ctx.strokeStyle = `rgba(125, 211, 252, ${d.alpha})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.speedX * 1.8, d.y + d.len);
        ctx.stroke();

        d.x += d.speedX;
        d.y += d.speedY;

        if (d.y > h + 20) {
          d.y = -15;
          d.x = (d.x + w * 0.37) % w;
        }
        if (d.x < -20) {
          d.x = w + 10;
        }
      }

      animFrameId = requestAnimationFrame(renderRainOverlay);
    };

    animFrameId = requestAnimationFrame(renderRainOverlay);

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener("resize", resizeCanvas);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [activeLayers.precipitation, isActiveTab, isLiteMode]);

  // Sincroniza en segundo plano la lectura en vivo desde /api/clima/indomet/{id}
  const fetchLiveProvinciaTelemetry = useCallback((provId: string) => {
    const prov = PROVINCIAS_DOMINICANAS.find((p) => p.id === provId);
    if (!prov) return;

    fetch(`/api/clima/indomet/${provId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json || !json.condiciones || !json.agrometeorologia) return;
        const base = calcularTelemetriaBaseProvincia(prov);
        const nivel: "Verde" | "Amarilla" | "Roja" =
          json.boletin_indomet?.nivel_alerta === "Roja"
            ? "Roja"
            : json.boletin_indomet?.nivel_alerta === "Amarilla"
            ? "Amarilla"
            : "Verde";

        const updated: TelemetriaHoverData = {
          titulo: prov.nombre,
          subtitulo: base.subtitulo,
          estadoNivel: nivel,
          estadoTexto:
            nivel === "Roja"
              ? "Alerta Roja"
              : nivel === "Amarilla"
              ? "Precaución"
              : "Normal",
          temperatura_c: Number(
            json.condiciones.temperatura_c ?? base.temperatura_c
          ),
          humedad_suelo_pct: Number(
            json.agrometeorologia.humedad_suelo_porcentaje_campo ??
              base.humedad_suelo_pct
          ),
          perdida_agua_mm: Number(
            json.agrometeorologia.evapotranspiracion_fao_et0_mm ??
              base.perdida_agua_mm
          ),
          viento_kmh: Number(
            json.condiciones.velocidad_viento_kmh ?? base.viento_kmh
          ),
        };

        setTelemetriaPorProvincia((prev) => ({
          ...prev,
          [provId]: updated,
        }));
      })
      .catch((err) => {
        capturarErrorRedRuralSentry(err, {
          endpoint: `/api/clima/indomet/${provId}`,
          provinciaId: prov.id,
          provinciaNombre: prov.nombre,
          operacion: "telemetria_indomet_mapa",
        });
      });
  }, []);

  useEffect(() => {
    fetchLiveProvinciaTelemetry(selectedProvincia.id);
  }, [selectedProvincia.id, fetchLiveProvinciaTelemetry]);

  useEffect(() => {
    if (hoveredProvId) {
      const currentData = telemetriaRef.current[hoveredProvId];
      if (currentData) {
        setHoverTooltipData(currentData);
      }
      fetchLiveProvinciaTelemetry(hoveredProvId);
    }
  }, [hoveredProvId, fetchLiveProvinciaTelemetry]);

  useEffect(() => {
    if (hoveredProvId && telemetriaPorProvincia[hoveredProvId]) {
      setHoverTooltipData((prev) =>
        prev && prev.titulo === telemetriaPorProvincia[hoveredProvId].titulo
          ? telemetriaPorProvincia[hoveredProvId]
          : prev
      );
    }
  }, [telemetriaPorProvincia, hoveredProvId]);

  const updateCursorFromDomEvent = useCallback((domEvent?: MouseEvent | any) => {
    if (!domEvent || !wrapperContainerRef.current) return;
    const clientX = domEvent.clientX ?? domEvent.touches?.[0]?.clientX;
    const clientY = domEvent.clientY ?? domEvent.touches?.[0]?.clientY;
    if (typeof clientX === "number" && typeof clientY === "number") {
      const rect = wrapperContainerRef.current.getBoundingClientRect();
      setCursorPos({
        x: clientX - rect.left,
        y: clientY - rect.top,
      });
    }
  }, []);

  const getLayerZIndex = (layerKey: LayerKey): number => {
    const idx = layerOrder.indexOf(layerKey);
    if (idx === -1) return 10;
    return (layerOrder.length - idx) * 10;
  };

  // Sincroniza los uniforms del ShaderMaterial de Three.js y la visibilidad de "Lluvias en Vivo"
  useEffect(() => {
    if (provincialBordersGroupRef.current) {
      provincialBordersGroupRef.current.visible = activeLayers.provinces;
    }
    if (rainClimateGroupRef.current) {
      rainClimateGroupRef.current.visible = activeLayers.precipitation;
    }

    provinceShaderMaterialsRef.current.forEach((materials, provId) => {
      const isSelected = provId === selectedProvincia.id;
      const isHovered = provId === hoveredProvId;

      materials.forEach((mat) => {
        if (isSelected) {
          mat.uniforms.uColor.value.set("#F59E0B");
          mat.uniforms.uIntensity.value = 1.65;
          mat.uniforms.uOpacity.value = 1.0;
        } else if (isHovered) {
          mat.uniforms.uColor.value.set("#00F0FF");
          mat.uniforms.uIntensity.value = 1.85;
          mat.uniforms.uOpacity.value = 1.0;
        } else {
          mat.uniforms.uColor.value.set("#38BDF8");
          mat.uniforms.uIntensity.value = 0.95;
          mat.uniforms.uOpacity.value = 0.72;
        }
      });
    });

    if (webglOverlayRef.current?.requestRedraw) {
      webglOverlayRef.current.requestRedraw();
    }
  }, [
    selectedProvincia.id,
    hoveredProvId,
    activeLayers.provinces,
    activeLayers.precipitation,
  ]);

  // 1. Inicialización del Mapa Satelital 3D, Shader de Resplandor Provincial y Sistema Climático 3D
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapRef.current) {
      const initialCenter = {
        lat: selectedProvincia.latitud || ANCHOR_LAT,
        lng: selectedProvincia.longitud || ANCHOR_LNG,
      };

      const mapOptions: google.maps.MapOptions = {
        center: initialCenter,
        zoom: 8.5,
        mapTypeId: google.maps.MapTypeId.SATELLITE,
        tilt: 45,
        heading: 0,
        gestureHandling: "greedy",
        disableDefaultUI: false,
        mapTypeControl: true,
        mapTypeControlOptions: {
          style: google.maps.MapTypeControlStyle.HORIZONTAL_BAR,
          position: google.maps.ControlPosition.BOTTOM_LEFT,
        },
        zoomControl: true,
        zoomControlOptions: {
          position: google.maps.ControlPosition.RIGHT_BOTTOM,
        },
        streetViewControl: true,
        streetViewControlOptions: {
          position: google.maps.ControlPosition.RIGHT_BOTTOM,
        },
        fullscreenControl: false,
      };

      if (CUSTOM_VECTOR_MAP_ID) {
        mapOptions.mapId = CUSTOM_VECTOR_MAP_ID;
      }

      const map = new google.maps.Map(mapContainerRef.current, mapOptions);

      // 2. Inyección de la Cartografía Oficial de las 32 demarcaciones sobre map.data
      try {
        map.data.addGeoJson(PROVINCIAS_OFICIALES_RD_GEOJSON as any);
      } catch (err) {
        console.warn("GeoJSON ya cargado o advertencia al inyectar:", err);
      }

      // Prevención de Conflictos de Interacción (CRÍTICO):
      // Mientras isDrawingModeRef.current === true, el clic agrega un vértice GPS a la parcela
      // y deshabilita temporalmente la selección de provincia.
      map.addListener("click", (event: any) => {
        if (isDrawingModeRef.current && event.latLng) {
          handleAddParcelVertex(event.latLng.lat(), event.latLng.lng());
        }
      });

      map.data.addListener("click", (event: any) => {
        if (isDrawingModeRef.current) {
          if (event.latLng) {
            handleAddParcelVertex(event.latLng.lat(), event.latLng.lng());
          }
          return;
        }
        const featureId = event.feature.getId() as string;
        const foundProv = PROVINCIAS_DOMINICANAS.find((p) => p.id === featureId);
        if (foundProv) {
          onSelectProvincia(foundProv);
        }
      });

      map.data.addListener("mouseover", (event: any) => {
        if (isDrawingModeRef.current) return;
        const featureId = event.feature.getId() as string;
        setHoveredProvId(featureId);
        const provData = telemetriaRef.current[featureId];
        if (provData) {
          setHoverTooltipData(provData);
        }
        updateCursorFromDomEvent(event.domEvent);
      });

      map.data.addListener("mousemove", (event: any) => {
        if (isDrawingModeRef.current) return;
        const featureId = event.feature.getId() as string;
        if (hoveredProvIdRef.current !== featureId) {
          setHoveredProvId(featureId);
        }
        const provData = telemetriaRef.current[featureId];
        if (provData) {
          setHoverTooltipData(provData);
        }
        updateCursorFromDomEvent(event.domEvent);
      });

      map.data.addListener("mouseout", () => {
        setHoveredProvId(null);
        setHoverTooltipData(null);
      });

      // 3. Motor WebGL Three.js con Renderizado Adaptativo (navigator.hardwareConcurrency + navigator.deviceMemory):
      //    Ajusta dinámicamente la resolución del drawingBuffer (bufferScaleFactor), pixelRatio, antialias y FPS
      //    para garantizar estabilidad en dispositivos móviles rurales de gama baja.
      let threeAnimFrameId: number | null = null;
      let threeRenderer: THREE.WebGLRenderer | null = null;
      let handleContextLost: ((e: Event) => void) | null = null;
      let handleContextRestored: (() => void) | null = null;

      if (threeGlowCanvasRef.current) {
        try {
          const canvasEl = threeGlowCanvasRef.current;
          const perfilInicial = perfilWebGLRef.current;

          const threeScene = new THREE.Scene();
          const threeCamera = new THREE.OrthographicCamera(
            -100000,
            100000,
            100000,
            -100000,
            -10000,
            10000
          );
          threeCamera.position.set(0, 0, 5000);

          threeRenderer = new THREE.WebGLRenderer({
            canvas: canvasEl,
            alpha: true,
            antialias: perfilInicial.antialias,
            powerPreference: perfilInicial.powerPreference,
          });
          threeRenderer.setPixelRatio(perfilInicial.targetPixelRatio);
          threeRenderer.setClearColor(0x000000, 0);

          registrarEventoWebGLAdaptativoSentry("perfil_aplicado", {
            componente: "GoogleMapsPlatformRD",
            nivelHardware: perfilInicial.nivelHardware,
            hardwareConcurrency: perfilInicial.hardwareConcurrency,
            deviceMemoryGB: perfilInicial.deviceMemoryGB,
            bufferScaleFactor: perfilInicial.bufferScaleFactor,
            targetPixelRatio: perfilInicial.targetPixelRatio,
            maxFpsLimit: perfilInicial.maxFpsLimit,
          });

          handleContextLost = (event: Event) => {
            event.preventDefault();
            if (threeAnimFrameId !== null) {
              cancelAnimationFrame(threeAnimFrameId);
              threeAnimFrameId = null;
            }
            registrarEventoWebGLAdaptativoSentry("webgl_context_lost", {
              componente: "GoogleMapsPlatformRD",
              nivelHardware: perfilWebGLRef.current.nivelHardware,
              hardwareConcurrency: perfilWebGLRef.current.hardwareConcurrency,
              deviceMemoryGB: perfilWebGLRef.current.deviceMemoryGB,
              bufferScaleFactor: perfilWebGLRef.current.bufferScaleFactor,
            });
          };

          handleContextRestored = () => {
            registrarEventoWebGLAdaptativoSentry("webgl_context_restored", {
              componente: "GoogleMapsPlatformRD",
              nivelHardware: perfilWebGLRef.current.nivelHardware,
            });
          };

          canvasEl.addEventListener("webglcontextlost", handleContextLost, false);
          canvasEl.addEventListener(
            "webglcontextrestored",
            handleContextRestored,
            false
          );

          // A) Grupo de Límites Provinciales con Shader de Resplandor (Glow)
          const bordersGroup = new THREE.Group();
          bordersGroup.visible = activeProvincesLayerRef.current;
          provincialBordersGroupRef.current = bordersGroup;
          provinceShaderMaterialsRef.current.clear();

          PROVINCIAS_OFICIALES_RD_GEOJSON.features.forEach((feature: any) => {
            const provId = feature.id as string;
            const geom = feature.geometry;
            const polygons =
              geom.type === "MultiPolygon"
                ? geom.coordinates
                : [geom.coordinates];

            const isSelected = provId === selectedProvIdRef.current;
            const isHovered = provId === hoveredProvIdRef.current;

            const shaderMat = new THREE.ShaderMaterial({
              vertexShader: PROVINCIAL_GLOW_VERTEX_SHADER,
              fragmentShader: PROVINCIAL_GLOW_FRAGMENT_SHADER,
              uniforms: {
                uColor: {
                  value: new THREE.Color(
                    isSelected ? "#F59E0B" : isHovered ? "#00F0FF" : "#38BDF8"
                  ),
                },
                uTime: { value: 0.0 },
                uIntensity: {
                  value: isSelected ? 1.65 : isHovered ? 1.85 : 0.95,
                },
                uOpacity: {
                  value: isSelected || isHovered ? 1.0 : 0.72,
                },
              },
              transparent: true,
              depthWrite: false,
              blending: THREE.AdditiveBlending,
            });

            provinceShaderMaterialsRef.current.set(provId, [shaderMat]);

            polygons.forEach((poly: number[][][]) => {
              const outerRing = poly[0];
              if (!outerRing || outerRing.length < 3) return;

              const positions: number[] = [];
              const progress: number[] = [];
              const total = outerRing.length;

              outerRing.forEach(([lng, lat], idx) => {
                const { x, y } = latLngToMeters(lat, lng);
                positions.push(x, y, 20);
                progress.push(idx / Math.max(1, total - 1));
              });

              const bufferGeo = new THREE.BufferGeometry();
              bufferGeo.setAttribute(
                "position",
                new THREE.Float32BufferAttribute(positions, 3)
              );
              bufferGeo.setAttribute(
                "aProgress",
                new THREE.Float32BufferAttribute(progress, 1)
              );

              const glowLine = new THREE.Line(bufferGeo, shaderMat);
              bordersGroup.add(glowLine);
            });
          });

          threeScene.add(bordersGroup);

          // B) Grupo Climático 3D ("Lluvias en Vivo"): Geometría y partículas escaladas según hardware
          const rainGroup = new THREE.Group();
          rainGroup.visible = activePrecipitationLayerRef.current;
          rainClimateGroupRef.current = rainGroup;
          rainShaderMaterialsRef.current = [];

          const particlePositions: number[] = [];
          const particlePhases: number[] = [];
          const particleSpeeds: number[] = [];
          const circleSegments = perfilInicial.radarCircleSegments;
          const particlesPerZone = perfilInicial.maxRainParticlesPerZone;

          ZONAS_ALTA_HUMEDAD_CLIMA.forEach((zona, zIdx) => {
            const centerMeters = latLngToMeters(zona.lat, zona.lng);

            const diskGeo = new THREE.CircleGeometry(
              zona.radio_m,
              circleSegments
            );
            const diskMat = new THREE.ShaderMaterial({
              vertexShader: RADAR_SWEEP_VERTEX_SHADER,
              fragmentShader: RADAR_SWEEP_FRAGMENT_SHADER,
              uniforms: {
                uTime: { value: zIdx * 1.4 },
                uColor: { value: new THREE.Color(zona.color) },
                uIntensity: { value: zona.intensidad },
              },
              transparent: true,
              depthWrite: false,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
            });

            const diskMesh = new THREE.Mesh(diskGeo, diskMat);
            diskMesh.position.set(centerMeters.x, centerMeters.y, 180);
            rainGroup.add(diskMesh);
            rainShaderMaterialsRef.current.push(diskMat);

            for (let i = 0; i < particlesPerZone; i++) {
              const angle = ((i * 73 + zIdx * 19) % 360) * (Math.PI / 180);
              const radius =
                Math.sqrt(((i * 37) % 100) / 100) * (zona.radio_m * 0.92);
              const px = centerMeters.x + Math.cos(angle) * radius;
              const py = centerMeters.y + Math.sin(angle) * radius;
              const pz = 400 + ((i * 131) % 3800);

              particlePositions.push(px, py, pz);
              particlePhases.push(((i * 29 + zIdx * 17) % 100) / 100);
              particleSpeeds.push(0.45 + ((i * 13) % 10) * 0.045);
            }
          });

          const particlesGeo = new THREE.BufferGeometry();
          particlesGeo.setAttribute(
            "position",
            new THREE.Float32BufferAttribute(particlePositions, 3)
          );
          particlesGeo.setAttribute(
            "aPhase",
            new THREE.Float32BufferAttribute(particlePhases, 1)
          );
          particlesGeo.setAttribute(
            "aSpeed",
            new THREE.Float32BufferAttribute(particleSpeeds, 1)
          );

          const particlesMat = new THREE.ShaderMaterial({
            vertexShader: RAIN_PARTICLES_VERTEX_SHADER,
            fragmentShader: RAIN_PARTICLES_FRAGMENT_SHADER,
            uniforms: {
              uTime: { value: 0.0 },
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });

          const rainPoints = new THREE.Points(particlesGeo, particlesMat);
          rainGroup.add(rainPoints);
          rainShaderMaterialsRef.current.push(particlesMat);

          threeScene.add(rainGroup);

          const clock = new THREE.Clock();
          const cosAnchor = Math.cos((ANCHOR_LAT * Math.PI) / 180);
          let lastRenderTimeMs = 0;
          let appliedBufferW = 0;
          let appliedBufferH = 0;
          let appliedPixelRatio = perfilInicial.targetPixelRatio;

          const renderThreeOverlay = (nowMs = 0) => {
            threeAnimFrameId = requestAnimationFrame(renderThreeOverlay);
            if (!threeRenderer || !canvasEl.parentElement) return;

            const activeProfile = perfilWebGLRef.current;
            const minFrameIntervalMs =
              1000 / Math.max(15, activeProfile.maxFpsLimit);
            if (nowMs - lastRenderTimeMs < minFrameIntervalMs) {
              return;
            }
            lastRenderTimeMs = nowMs;

            const parentW = canvasEl.parentElement.clientWidth || 1280;
            const parentH = canvasEl.parentElement.clientHeight || 800;

            // Ajuste dinámico de resolución del buffer WebGL según hardwareConcurrency y deviceMemory
            const targetBufferW = Math.max(
              320,
              Math.round(parentW * activeProfile.bufferScaleFactor)
            );
            const targetBufferH = Math.max(
              240,
              Math.round(parentH * activeProfile.bufferScaleFactor)
            );

            if (
              appliedBufferW !== targetBufferW ||
              appliedBufferH !== targetBufferH ||
              appliedPixelRatio !== activeProfile.targetPixelRatio
            ) {
              appliedBufferW = targetBufferW;
              appliedBufferH = targetBufferH;
              appliedPixelRatio = activeProfile.targetPixelRatio;
              threeRenderer.setPixelRatio(activeProfile.targetPixelRatio);
              threeRenderer.setSize(targetBufferW, targetBufferH, false);
            }

            if (
              isLiteModeRef.current ||
              (!activeProvincesLayerRef.current &&
                !activePrecipitationLayerRef.current)
            ) {
              threeRenderer.clear();
              return;
            }

            const center = map.getCenter();
            const zoom = map.getZoom() ?? 8.5;
            if (!center) return;

            const centerM = latLngToMeters(center.lat(), center.lng());
            const metersPerPixel =
              (156543.03392804097 * cosAnchor) / Math.pow(2, zoom);

            const halfW = (parentW / 2) * metersPerPixel;
            const halfH = (parentH / 2) * metersPerPixel;

            threeCamera.left = centerM.x - halfW;
            threeCamera.right = centerM.x + halfW;
            threeCamera.top = centerM.y + halfH;
            threeCamera.bottom = centerM.y - halfH;
            threeCamera.updateProjectionMatrix();

            const elapsed = clock.getElapsedTime();

            if (activeProvincesLayerRef.current) {
              provinceShaderMaterialsRef.current.forEach((mats) => {
                mats.forEach((m) => {
                  m.uniforms.uTime.value = elapsed;
                });
              });
            }

            if (activePrecipitationLayerRef.current) {
              rainShaderMaterialsRef.current.forEach((m) => {
                m.uniforms.uTime.value = elapsed;
              });
            }

            threeRenderer.render(threeScene, threeCamera);
          };

          renderThreeOverlay();
        } catch (err) {
          console.warn("Aviso al inicializar lienzo WebGL Three.js:", err);
        }
      }

      // Detección automática de zoom sobre valles agrícolas para relieve 3D
      const VALLES_AGRICOLAS = [
        { nombre: "Valle de Constanza", lat: 18.908, lng: -70.744 },
        { nombre: "Valle de San Juan", lat: 18.811, lng: -71.229 },
        { nombre: "Valle del Yaque / Mao", lat: 19.553, lng: -71.078 },
        { nombre: "Valle de Peravia / Baní", lat: 18.279, lng: -70.331 },
      ];

      const zoomListener = map.addListener("zoom_changed", () => {
        const z = map.getZoom() || 8.5;
        const center = map.getCenter();
        if (!center) return;
        const cLat = center.lat();
        const cLng = center.lng();
        const currentMapTilt = map.getTilt?.() ?? 0;

        if (z >= 11.5) {
          const estaEnValle = VALLES_AGRICOLAS.some(
            (v) => Math.hypot(v.lat - cLat, v.lng - cLng) < 0.22
          );
          if (estaEnValle && currentMapTilt === 0) {
            map.setTilt(45);
            map.setHeading(30);
            setCurrentTilt(45);
          }
        } else if (z < 10 && currentMapTilt > 0) {
          map.setTilt(0);
          map.setHeading(0);
          setCurrentTilt(0);
        }
      });

      mapRef.current = map;

      return () => {
        google.maps.event.removeListener(zoomListener);
        if (threeAnimFrameId !== null) {
          cancelAnimationFrame(threeAnimFrameId);
        }
        if (threeGlowCanvasRef.current) {
          if (handleContextLost) {
            threeGlowCanvasRef.current.removeEventListener(
              "webglcontextlost",
              handleContextLost
            );
          }
          if (handleContextRestored) {
            threeGlowCanvasRef.current.removeEventListener(
              "webglcontextrestored",
              handleContextRestored
            );
          }
        }
        // Liberar geometrías y materiales WebGL para eliminar fugas de memoria
        if (provincialBordersGroupRef.current) {
          provincialBordersGroupRef.current.traverse((obj: any) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) obj.material.dispose();
          });
        }
        if (rainClimateGroupRef.current) {
          rainClimateGroupRef.current.traverse((obj: any) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) obj.material.dispose();
          });
        }
        if (threeRenderer) {
          threeRenderer.dispose();
        }
        if (webglOverlayRef.current) {
          webglOverlayRef.current.setMap(null);
        }
      };
    }
  }, [updateCursorFromDomEvent]);

  // Desplazamiento suave cuando cambia la provincia activa o se vuelve a la pestaña del mapa
  useEffect(() => {
    if (mapRef.current && selectedProvincia && isActiveTab) {
      google.maps.event.trigger(mapRef.current, "resize");
      mapRef.current.panTo({
        lat: selectedProvincia.latitud,
        lng: selectedProvincia.longitud,
      });
      if (webglOverlayRef.current?.requestRedraw) {
        webglOverlayRef.current.requestRedraw();
      }
    }
  }, [selectedProvincia.id, isActiveTab]);

  // 4. Estilizado dinámico de Límites Provinciales en map.data y cursor crosshair en Modo Dibujo
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    map.setOptions({
      draggableCursor: isDrawingMode ? "crosshair" : null,
    });

    if (isDrawingMode) {
      setHoverTooltipData(null);
      setHoveredProvId(null);
    }

    const baseZ = getLayerZIndex("provinces");

    map.data.setStyle((feature: any) => {
      const id = feature.getId() as string;
      const isSelected = id === selectedProvincia.id;
      const isHovered = id === hoveredProvId;

      if (!activeLayers.provinces) {
        return { visible: false, clickable: false };
      }

      if (isSelected) {
        return {
          visible: true,
          clickable: !isDrawingMode,
          cursor: isDrawingMode ? "crosshair" : "pointer",
          fillColor: "#F59E0B",
          fillOpacity: isDrawingMode ? 0.14 : 0.35,
          strokeColor: "#F59E0B",
          strokeWeight: 3.5,
          strokeOpacity: 1.0,
          zIndex: baseZ + 4,
        };
      }

      if (isHovered && !isDrawingMode) {
        return {
          visible: true,
          clickable: true,
          fillColor: "#00F0FF",
          fillOpacity: 0.22,
          strokeColor: "#00F0FF",
          strokeWeight: 3.5,
          strokeOpacity: 1.0,
          zIndex: baseZ + 3,
        };
      }

      return {
        visible: true,
        clickable: !isDrawingMode,
        cursor: isDrawingMode ? "crosshair" : "pointer",
        fillColor: "#002060",
        fillOpacity: 0.12,
        strokeColor: "rgba(56, 189, 248, 0.65)",
        strokeWeight: 1.5,
        strokeOpacity: 0.9,
        zIndex: baseZ,
      };
    });
  }, [
    selectedProvincia.id,
    hoveredProvId,
    activeLayers.provinces,
    layerOrder,
    isDrawingMode,
  ]);

  // 5. Fronteras de Regiones Agrícolas (Norte, Sur, Este)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    regionalPolylinesRef.current.forEach((p) => p.setMap(null));
    regionalPolylinesRef.current = [];

    if (!activeLayers.regionalBorders) return;

    const regionalZ = getLayerZIndex("regionalBorders");

    FRONTERAS_MACROREGIONALES.forEach((frontera) => {
      const path = frontera.coordenadas.map(([lng, lat]) => ({ lat, lng }));

      const halo = new google.maps.Polyline({
        path,
        map,
        strokeColor: "#FFA500",
        strokeWeight: 8,
        strokeOpacity: 0.35,
        clickable: false,
        zIndex: regionalZ,
      });

      const coreLine = new google.maps.Polyline({
        path,
        map,
        strokeColor: "#FFB800",
        strokeWeight: 4.5,
        strokeOpacity: 0.95,
        clickable: false,
        zIndex: regionalZ + 1,
      });

      regionalPolylinesRef.current.push(halo, coreLine);
    });

    return () => {
      regionalPolylinesRef.current.forEach((p) => p.setMap(null));
      regionalPolylinesRef.current = [];
    };
  }, [activeLayers.regionalBorders, layerOrder]);

  // 6. Capa de Lluvias en Vivo (con pulsación fluida de celdas de radar y hover tooltip)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    radarCirclesRef.current.forEach((c) => c.setMap(null));
    radarCirclesRef.current = [];

    if (!activeLayers.precipitation || radarCeldas.length === 0) return;

    const radarZ = getLayerZIndex("precipitation");
    const baseRadii: number[] = [];

    radarCeldas.forEach((celda) => {
      const intensidad = celda.intensidad_mm_h || 5;
      let color = "#38BDF8";
      if (intensidad > 15) color = "#A855F7";
      else if (intensidad > 8) color = "#06B6D4";
      else if (intensidad > 3) color = "#10B981";

      const baseRadiusM = (celda.radio_km || 18) * 1000;
      baseRadii.push(baseRadiusM);

      const circle = new google.maps.Circle({
        strokeColor: color,
        strokeOpacity: 0.85,
        strokeWeight: 1.8,
        fillColor: color,
        fillOpacity: 0.32,
        map: map,
        center: { lat: celda.lat, lng: celda.lng },
        radius: baseRadiusM,
        zIndex: radarZ,
        clickable: true,
      });

      const nearestProv = PROVINCIAS_DOMINICANAS.reduce((prev, curr) => {
        const distPrev = Math.hypot(
          prev.latitud - celda.lat,
          prev.longitud - celda.lng
        );
        const distCurr = Math.hypot(
          curr.latitud - celda.lat,
          curr.longitud - celda.lng
        );
        return distCurr < distPrev ? curr : prev;
      }, PROVINCIAS_DOMINICANAS[14]);

      const buildRadarTooltip = (): TelemetriaHoverData => {
        const base =
          telemetriaRef.current[nearestProv.id] ||
          calcularTelemetriaBaseProvincia(nearestProv);
        return {
          titulo: `${nearestProv.nombre} • ${celda.nombre || "Lluvia en Vivo"}`,
          subtitulo: `Precipitación activa: ${intensidad} mm/h`,
          estadoNivel: intensidad > 12 ? "Amarilla" : "Verde",
          estadoTexto: intensidad > 12 ? "Lluvia Activa" : "Chubascos",
          temperatura_c: base.temperatura_c,
          humedad_suelo_pct: base.humedad_suelo_pct,
          perdida_agua_mm: base.perdida_agua_mm,
          viento_kmh: base.viento_kmh,
        };
      };

      circle.addListener("mouseover", (e: any) => {
        setHoverTooltipData(buildRadarTooltip());
        updateCursorFromDomEvent(e?.domEvent);
      });

      circle.addListener("mousemove", (e: any) => {
        setHoverTooltipData(buildRadarTooltip());
        updateCursorFromDomEvent(e?.domEvent);
      });

      circle.addListener("mouseout", () => {
        if (hoveredProvIdRef.current) {
          setHoverTooltipData(
            telemetriaRef.current[hoveredProvIdRef.current] || null
          );
        } else {
          setHoverTooltipData(null);
        }
      });

      radarCirclesRef.current.push(circle);
    });

    return () => {
      radarCirclesRef.current.forEach((c) => c.setMap(null));
      radarCirclesRef.current = [];
    };
  }, [
    activeLayers.precipitation,
    radarCeldas,
    layerOrder,
    updateCursorFromDomEvent,
  ]);

  // 7. Capa de Salud del Cultivo y Humedad
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (heatmapLayerRef.current) {
      heatmapLayerRef.current.setMap(null);
      heatmapLayerRef.current = null;
    }

    if (!activeLayers.ndviSoil || ndviPuntos.length === 0) return;

    try {
      if (
        google.maps.visualization &&
        (google.maps.visualization as any).HeatmapLayer
      ) {
        const heatmapData = ndviPuntos.map((p) => ({
          location: new google.maps.LatLng(p.lat, p.lng),
          weight: Math.max(0.2, (p.humedad_suelo_pct || 50) / 100),
        }));

        const heatmap = new (google.maps.visualization as any).HeatmapLayer({
          data: heatmapData,
          map: map,
          radius: 38,
          opacity: 0.78,
          gradient: [
            "rgba(0, 255, 0, 0)",
            "rgba(147, 250, 0, 0.4)",
            "rgba(255, 204, 0, 0.6)",
            "rgba(34, 197, 94, 0.8)",
            "rgba(16, 185, 129, 0.9)",
            "rgba(5, 150, 105, 1.0)",
          ],
        });

        heatmapLayerRef.current = heatmap;
      }
    } catch (err) {
      console.warn("Advertencia al inicializar HeatmapLayer:", err);
    }

    return () => {
      if (heatmapLayerRef.current) {
        heatmapLayerRef.current.setMap(null);
        heatmapLayerRef.current = null;
      }
    };
  }, [activeLayers.ndviSoil, ndviPuntos, layerOrder]);

  // 8. Marcadores de Sensores en Parcelas (con soporte de hover tooltip y clic)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    sensorMarkersRef.current.forEach((m) => m.setMap(null));
    sensorMarkersRef.current = [];

    if (!activeLayers.iotSensors || sensoresIoT.length === 0) return;

    const sensorZ = getLayerZIndex("iotSensors");

    sensoresIoT.forEach((sensor) => {
      const marker = new google.maps.Marker({
        position: { lat: sensor.latitud, lng: sensor.longitud },
        map: map,
        zIndex: sensorZ + 4,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 9,
          fillColor: sensor.estado === "alerta_riego" ? "#F59E0B" : "#10B981",
          fillOpacity: 1.0,
          strokeColor: "#FFFFFF",
          strokeWeight: 2.5,
        },
      });

      const matchedProv =
        PROVINCIAS_DOMINICANAS.find(
          (p) =>
            p.nombre.toLowerCase() ===
            (sensor.provincia_nombre || "").toLowerCase()
        ) || selectedProvincia;

      const buildSensorTooltip = (): TelemetriaHoverData => {
        const base =
          telemetriaRef.current[matchedProv.id] ||
          calcularTelemetriaBaseProvincia(matchedProv);
        const esAlerta = sensor.estado === "alerta_riego";
        return {
          titulo: `${sensor.provincia_nombre || matchedProv.nombre} • ${sensor.nombre}`,
          subtitulo: `Cultivo: ${sensor.cultivo}`,
          estadoNivel: esAlerta ? "Amarilla" : "Verde",
          estadoTexto: esAlerta ? "Requiere Riego" : "Óptimo",
          temperatura_c: Number(
            sensor.temperatura_suelo_c ?? base.temperatura_c
          ),
          humedad_suelo_pct: Number(
            sensor.humedad_suelo_pct ?? base.humedad_suelo_pct
          ),
          perdida_agua_mm: base.perdida_agua_mm,
          viento_kmh: base.viento_kmh,
        };
      };

      marker.addListener("mouseover", (e: any) => {
        setHoverTooltipData(buildSensorTooltip());
        updateCursorFromDomEvent(e?.domEvent);
      });

      marker.addListener("mouseout", () => {
        if (hoveredProvIdRef.current) {
          setHoverTooltipData(
            telemetriaRef.current[hoveredProvIdRef.current] || null
          );
        } else {
          setHoverTooltipData(null);
        }
      });

      marker.addListener("click", () => {
        setSelectedSensor(sensor);
      });

      sensorMarkersRef.current.push(marker);
    });

    return () => {
      sensorMarkersRef.current.forEach((m) => m.setMap(null));
      sensorMarkersRef.current = [];
    };
  }, [
    activeLayers.iotSensors,
    sensoresIoT,
    layerOrder,
    selectedProvincia,
    updateCursorFromDomEvent,
  ]);

  // 9. Renderizado de Polígono de Parcela 3D (Trazabilidad EUDR) con Líneas Brillantes y Vértices Arrastrables
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (parcelPolygonRef.current) {
      parcelPolygonRef.current.setMap(null);
      parcelPolygonRef.current = null;
    }
    if (parcelPolylineRef.current) {
      parcelPolylineRef.current.setMap(null);
      parcelPolylineRef.current = null;
    }
    parcelVertexMarkersRef.current.forEach((m) => m.setMap(null));
    parcelVertexMarkersRef.current = [];

    if (parcelVertices.length === 0) return;

    if (parcelVertices.length >= 3) {
      const poly = new google.maps.Polygon({
        paths: parcelVertices,
        map,
        strokeColor: "#00F0FF",
        strokeOpacity: 1.0,
        strokeWeight: 3,
        fillColor: "#10B981",
        fillOpacity: 0.34,
        clickable: false,
        zIndex: 950,
      });
      parcelPolygonRef.current = poly;
    } else if (parcelVertices.length === 2) {
      const line = new google.maps.Polyline({
        path: parcelVertices,
        map,
        strokeColor: "#00F0FF",
        strokeOpacity: 1.0,
        strokeWeight: 3,
        clickable: false,
        zIndex: 950,
      });
      parcelPolylineRef.current = line;
    }

    // Vértices GPS arrastrables para ajuste fino de linderos de la finca
    parcelVertices.forEach((vert, idx) => {
      const vMarker = new google.maps.Marker({
        position: { lat: vert.lat, lng: vert.lng },
        map,
        draggable: true,
        title: `Vértice GPS #${idx + 1} (Arrastrar para ajustar lindero)`,
        zIndex: 960,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 6.5,
          fillColor: "#00F0FF",
          fillOpacity: 1.0,
          strokeColor: "#0F172A",
          strokeWeight: 2,
        },
      });

      vMarker.addListener("dragend", (e: any) => {
        if (!e.latLng) return;
        const newLat = Number(e.latLng.lat().toFixed(6));
        const newLng = Number(e.latLng.lng().toFixed(6));
        setParcelVertices((prev) =>
          prev.map((item, i) =>
            i === idx ? { lat: newLat, lng: newLng } : item
          )
        );
      });

      parcelVertexMarkersRef.current.push(vMarker);
    });

    return () => {
      if (parcelPolygonRef.current) parcelPolygonRef.current.setMap(null);
      if (parcelPolylineRef.current) parcelPolylineRef.current.setMap(null);
      parcelVertexMarkersRef.current.forEach((m) => m.setMap(null));
      parcelVertexMarkersRef.current = [];
    };
  }, [parcelVertices]);

  // 10. Capa de Infraestructura Agrícola (Banco Agrícola / Ministerio / Acopio / Agroveterinarias)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    infraMarkersRef.current.forEach((m) => m.setMap(null));
    infraMarkersRef.current = [];

    if (!activeLayers.agInfrastructure) {
      setSelectedInfra(null);
      return;
    }

    const puntosInfra =
      obtenerInfraestructuraAgricolaProvincia(selectedProvincia);
    const infraZ = getLayerZIndex("agInfrastructure");

    puntosInfra.forEach((punto) => {
      const marker = new google.maps.Marker({
        position: { lat: punto.lat, lng: punto.lng },
        map,
        title: `${punto.nombre} (${punto.tipo})`,
        zIndex: infraZ + 12,
        icon: {
          path: google.maps.SymbolPath.BACKWARD_CLOSED_ARROW,
          scale: 6.5,
          fillColor: punto.colorHex,
          fillOpacity: 1.0,
          strokeColor: "#FFFFFF",
          strokeWeight: 2,
        },
      });

      marker.addListener("click", () => {
        if (isDrawingModeRef.current) return;
        setSelectedSensor(null);
        setSelectedInfra(punto);
      });

      infraMarkersRef.current.push(marker);
    });

    return () => {
      infraMarkersRef.current.forEach((m) => m.setMap(null));
      infraMarkersRef.current = [];
    };
  }, [activeLayers.agInfrastructure, selectedProvincia, layerOrder]);

  // 11. Mapa Satelital Base
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (activeLayers.satellite) {
      map.setMapTypeId(google.maps.MapTypeId.SATELLITE);
    } else {
      map.setMapTypeId(google.maps.MapTypeId.HYBRID);
    }
  }, [activeLayers.satellite]);

  const handleFlyToValley = (coords: {
    lat: number;
    lng: number;
    zoom: number;
    tilt: number;
    heading: number;
  }) => {
    const map = mapRef.current;
    if (!map) return;
    map.panTo({ lat: coords.lat, lng: coords.lng });
    map.setZoom(coords.zoom);
    map.setTilt(coords.tilt);
    map.setHeading(coords.heading);
    setCurrentTilt(coords.tilt);
  };

  const handleToggle3D = () => {
    const map = mapRef.current;
    if (!map) return;
    if (currentTilt > 0) {
      map.setTilt(0);
      map.setHeading(0);
      setCurrentTilt(0);
    } else {
      map.setTilt(45);
      map.setHeading(30);
      setCurrentTilt(45);
    }
  };

  const handleContainerMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!wrapperContainerRef.current) return;
    const rect = wrapperContainerRef.current.getBoundingClientRect();
    setCursorPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleContainerMouseLeave = () => {
    setHoveredProvId(null);
    setHoverTooltipData(null);
  };

  const containerWidth = wrapperContainerRef.current?.clientWidth || 1280;
  const containerHeight = wrapperContainerRef.current?.clientHeight || 800;
  const tooltipWidth = 236;
  const tooltipHeight = 165;

  const tooltipLeft =
    cursorPos.x + 15 + tooltipWidth > containerWidth - 12
      ? Math.max(12, cursorPos.x - tooltipWidth - 15)
      : cursorPos.x + 15;

  const tooltipTop =
    cursorPos.y + 15 + tooltipHeight > containerHeight - 12
      ? Math.max(12, cursorPos.y - tooltipHeight - 15)
      : cursorPos.y + 15;

  return (
    <div
      ref={wrapperContainerRef}
      onMouseMove={handleContainerMouseMove}
      onMouseLeave={handleContainerMouseLeave}
      className={`relative w-full h-full bg-slate-950 overflow-hidden ${
        isDrawingMode ? "cursor-crosshair" : ""
      }`}
    >
      {/* Mapa Satelital 3D ocupando el 100% del fondo (absolute inset-0) */}
      <div
        ref={mapContainerRef}
        className={`absolute inset-0 w-full h-full ${
          isDrawingMode ? "cursor-crosshair" : ""
        }`}
      />

      {/* OVERLAY WEBGL THREE.JS SINCRONIZADO (Shader de Resplandor Provincial + Radar 3D con pointer-events-none) */}
      <canvas
        ref={threeGlowCanvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none z-[9]"
      />

      {/* OVERLAY CLIMÁTICO ANIMADO 60 FPS ("Lluvias en Vivo"): Partículas de lluvia y neblina flotante con pointer-events-none */}
      <canvas
        ref={rainCanvasRef}
        className={`absolute inset-0 w-full h-full pointer-events-none z-10 transition-opacity duration-300 ${
          activeLayers.precipitation ? "opacity-100" : "opacity-0 hidden"
        }`}
      />

      {/* PÍLDORA FLOTANTE MINIMALISTA SUPERIOR EN MODO DELIMITACIÓN DE FINCA 3D (EUDR) */}
      {isDrawingMode && (
        <div
          onMouseEnter={() => setHoverTooltipData(null)}
          className="fixed top-17 left-1/2 -translate-x-1/2 z-40 agtech-glass-elevated rounded-full px-4 py-2 shadow-2xl flex flex-wrap items-center gap-3 text-xs text-slate-100 pointer-events-auto animate-spatial-in border border-cyan-400/50"
        >
          <div className="flex items-center gap-2">
            <Crosshair className="w-4 h-4 text-cyan-400 animate-spin" />
            <span className="font-bold text-cyan-300">
              Delimitando Finca en Mapa 3D
            </span>
          </div>

          <span className="text-slate-500">·</span>

          <span className="font-mono text-[11px] text-slate-200">
            Vértices: <strong>{parcelVertices.length}</strong>
            {trazabilidadParcela && (
              <>
                {" "}
                ·{" "}
                <strong className="text-emerald-400">
                  {trazabilidadParcela.areaTareasDominicanas} Tareas
                </strong>{" "}
                ({trazabilidadParcela.areaHectareas} ha)
              </>
            )}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={parcelVertices.length < 3}
              onClick={handleFinishPolygon}
              className="px-3 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:pointer-events-none text-slate-950 font-bold text-[11px] transition flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Cerrar Polígono</span>
            </button>

            <button
              type="button"
              onClick={handleCancelDrawing}
              className="px-3 py-1 rounded-full bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-300 font-semibold text-[11px] transition flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancelar Dibujo</span>
            </button>
          </div>
        </div>
      )}

      {/* TOOLTIP INTERACTIVO FLOTANTE (Sigue suavemente el cursor con +15px y pointer-events-none) */}
      {!isDrawingMode &&
        hoverTooltipData &&
        cursorPos.x >= 0 &&
        cursorPos.y >= 0 && (
          <div
            style={{
              transform: `translate3d(${tooltipLeft}px, ${tooltipTop}px, 0)`,
            }}
            className="absolute top-0 left-0 z-40 pointer-events-none w-58 bg-slate-900/95 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-2xl p-3 text-xs text-slate-100 transition-transform duration-75 ease-out"
          >
            {/* 1. Encabezado: Nombre de la Provincia con indicador visual de estado */}
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800/90">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    hoverTooltipData.estadoNivel === "Roja"
                      ? "bg-rose-400 shadow-[0_0_8px_#fb7185] animate-pulse"
                      : hoverTooltipData.estadoNivel === "Amarilla"
                      ? "bg-amber-400 shadow-[0_0_8px_#fbbf24]"
                      : "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  }`}
                />
                <span className="font-bold text-slate-100 truncate">
                  {hoverTooltipData.titulo}
                </span>
              </div>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0 ${
                  hoverTooltipData.estadoNivel === "Roja"
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    : hoverTooltipData.estadoNivel === "Amarilla"
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                }`}
              >
                {hoverTooltipData.estadoTexto}
              </span>
            </div>

            {/* 2. Métricas exactas en orden: Temperatura, Humedad Suelo, Pérdida de Agua, Viento */}
            <div className="space-y-1.5">
              {/* Temperatura (Ámbar) */}
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Thermometer className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Temperatura</span>
                </span>
                <span className="font-mono font-bold text-amber-400">
                  {hoverTooltipData.temperatura_c}°C
                </span>
              </div>

              {/* Humedad Suelo (Verde Esmeralda) */}
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Droplets className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Humedad Suelo</span>
                </span>
                <span className="font-mono font-bold text-emerald-400">
                  {hoverTooltipData.humedad_suelo_pct}%
                </span>
              </div>

              {/* Pérdida de Agua (Azul) */}
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Sun className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <span>Pérdida de Agua</span>
                </span>
                <span className="font-mono font-bold text-blue-400">
                  {hoverTooltipData.perdida_agua_mm} mm
                </span>
              </div>

              {/* Viento (Cian) */}
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Wind className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>Viento</span>
                </span>
                <span className="font-mono font-bold text-cyan-400">
                  {hoverTooltipData.viento_kmh} km/h
                </span>
              </div>
            </div>
          </div>
        )}

      {/* POPOVER DE CAPAS DEL MAPA (Controlado desde el Dock Inferior Flotante) */}
      <div onMouseEnter={() => setHoverTooltipData(null)}>
        <DraggableLayerControl
          activeLayers={activeLayers}
          onToggleLayer={onToggleLayer}
          onFlyToValley={handleFlyToValley}
          currentTilt={currentTilt}
          onToggle3D={handleToggle3D}
          mapContainerRef={mapContainerRef}
          layerOrder={layerOrder}
          onReorderLayers={onReorderLayers}
          isOpen={isLayersPopoverOpen}
          onClose={onCloseLayersPopover}
        />
      </div>

      {/* PANEL LATERAL DERECHO COLAPSABLE (INSPECTOR DE PROVINCIA LIMPIO CON 3 TABS) */}
      <div
        onMouseEnter={() => setHoverTooltipData(null)}
        className="absolute top-19 right-4 z-30 pointer-events-auto"
      >
        <UnifiedWeatherDetail
          provincia={selectedProvincia}
          telemetria={telemetriaActiva}
          onOpenAgenteConContexto={onOpenAgenteConContexto}
          onOpenBitacora={onOpenBitacora}
          onOpenSimuladorCredito={onOpenSimuladorCredito}
          onOpenPlanificadorRiego={onOpenPlanificadorRiego}
          isFloating={true}
          isDrawingMode={isDrawingMode}
          onStartDrawingParcel={handleStartDrawingParcel}
          onLoadParcelVertices={handleLoadParcelVertices}
          onClearParcel={handleCancelDrawing}
          trazabilidadParcela={trazabilidadParcela}
        />
      </div>

      {/* MICRO-TARJETA FLOTANTE DE INFRAESTRUCTURA AGRÍCOLA (MÓDULO 4: BANCO AGRÍCOLA / ACOPIO / AGRICULTURA) */}
      {selectedInfra && (
        <div
          onMouseEnter={() => setHoverTooltipData(null)}
          className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30 agtech-glass-elevated rounded-2xl p-4 shadow-2xl w-88 max-w-[calc(100vw-2rem)] text-xs animate-spatial-in pointer-events-auto"
        >
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-slate-100 truncate">
                  {selectedInfra.nombre}
                </div>
                <div className="text-[10.5px] font-semibold text-emerald-400">
                  {selectedInfra.tipo} · {selectedInfra.provincia_nombre}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedInfra(null)}
              className="text-slate-400 hover:text-white transition p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="py-2.5 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Clock className="w-3.5 h-3.5 text-amber-400" />
                <span>Horario de atención:</span>
              </span>
              <span className="font-semibold text-slate-200">
                {selectedInfra.horario}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Phone className="w-3.5 h-3.5 text-cyan-400" />
                <span>Teléfono:</span>
              </span>
              <span className="font-mono text-slate-200">
                {selectedInfra.telefono}
              </span>
            </div>

            <div className="bg-slate-950/75 border border-white/10 rounded-xl p-2.5 text-[11px] text-slate-300 leading-relaxed">
              {selectedInfra.serviciosClave}
            </div>
          </div>

          {onOpenSimuladorCredito &&
            selectedInfra.tipo === "Banco Agrícola (BAGRICOLA)" && (
              <button
                type="button"
                onClick={() => {
                  setSelectedInfra(null);
                  onOpenSimuladorCredito();
                }}
                className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>Simular Crédito y Período de Gracia</span>
              </button>
            )}
        </div>
      )}

      {/* Ficha Flotante de Inspección de Sensor en Parcela */}
      {selectedSensor && (
        <div
          onMouseEnter={() => setHoverTooltipData(null)}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-2xl p-4 shadow-2xl w-80 max-w-[calc(100vw-2rem)] text-xs animate-in fade-in duration-200 pointer-events-auto"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-slate-100">
                {selectedSensor.nombre}
              </span>
            </div>
            <button
              onClick={() => setSelectedSensor(null)}
              className="text-slate-400 hover:text-white transition p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="py-2.5 space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-400">Cultivo:</span>
              <span className="font-semibold text-emerald-400">
                {selectedSensor.cultivo}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Provincia:</span>
              <span className="text-slate-200">
                {selectedSensor.provincia_nombre}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="bg-slate-950 p-2 rounded-lg border border-slate-800 text-center">
                <div className="text-[10px] text-slate-400">Humedad Suelo</div>
                <div className="text-base font-bold font-mono text-emerald-400">
                  {selectedSensor.humedad_suelo_pct}%
                </div>
              </div>
              <div className="bg-slate-950 p-2 rounded-lg border border-slate-800 text-center">
                <div className="text-[10px] text-slate-400">Temp. Suelo</div>
                <div className="text-base font-bold font-mono text-amber-400">
                  {selectedSensor.temperatura_suelo_c}°C
                </div>
              </div>
            </div>
          </div>

          {onOpenAgenteConContexto && (
            <button
              onClick={() => {
                onOpenAgenteConContexto(
                  `Revisando el sensor en parcela ${selectedSensor.nombre} (${selectedSensor.cultivo}), la humedad marca ${selectedSensor.humedad_suelo_pct}%. ¿Recomiendas activar riego hoy?`
                );
                setSelectedSensor(null);
              }}
              className="w-full mt-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Pedir plan de riego a Don AgroRD (IA)</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export const GoogleMapsPlatformRD: React.FC<GoogleMapsPlatformRDProps> = ({
  selectedProvincia,
  telemetriaActiva,
  onSelectProvincia,
  onOpenAgenteConContexto,
  onOpenBitacora,
  onOpenSimuladorCredito,
  onOpenPlanificadorRiego,
  activeLayers,
  onToggleLayer,
  layerOrder,
  onReorderLayers,
  isLayersPopoverOpen = false,
  onCloseLayersPopover,
  isActiveTab = true,
  isLiteMode = false,
}) => {
  const [sensoresIoT, setSensoresIoT] = useState<any[]>([]);
  const [radarCeldas, setRadarCeldas] = useState<any[]>([]);
  const [ndviPuntos, setNdviPuntos] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/sensores-iot")
      .then((res) => res.json())
      .then((data) => setSensoresIoT(data))
      .catch((err) => {
        capturarErrorRedRuralSentry(err, {
          endpoint: "/api/sensores-iot",
          operacion: "carga_sensores_iot",
        });
      });

    fetch("/api/capas/radar-precipitacion")
      .then((res) => res.json())
      .then((data) => setRadarCeldas(data.celdas || []))
      .catch((err) => {
        capturarErrorRedRuralSentry(err, {
          endpoint: "/api/capas/radar-precipitacion",
          operacion: "carga_radar_lluvias",
        });
      });

    fetch("/api/capas/ndvi-humedad")
      .then((res) => res.json())
      .then((data) => setNdviPuntos(data.puntos || []))
      .catch((err) => {
        capturarErrorRedRuralSentry(err, {
          endpoint: "/api/capas/ndvi-humedad",
          operacion: "carga_ndvi_humedad",
        });
      });
  }, []);

  const renderContent = (status: Status): React.ReactElement => {
    if (status === Status.LOADING) {
      return (
        <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
          <span className="text-xs text-slate-300 font-medium">
            Cargando Mapa Satelital 3D de la República Dominicana...
          </span>
        </div>
      );
    }
    if (status === Status.FAILURE) {
      return (
        <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <AlertTriangle className="w-8 h-8 text-rose-400" />
          <span className="text-sm font-bold text-slate-100">
            No se pudo cargar el Mapa Satelital 3D
          </span>
          <span className="text-xs text-slate-400 max-w-md">
            Verifique su conexión a internet e intente recargar la página.
          </span>
        </div>
      );
    }

    return (
      <InternalMapComponent
        selectedProvincia={selectedProvincia}
        telemetriaActiva={telemetriaActiva}
        onSelectProvincia={onSelectProvincia}
        onOpenAgenteConContexto={onOpenAgenteConContexto}
        onOpenBitacora={onOpenBitacora}
        onOpenSimuladorCredito={onOpenSimuladorCredito}
        onOpenPlanificadorRiego={onOpenPlanificadorRiego}
        activeLayers={activeLayers}
        onToggleLayer={onToggleLayer}
        layerOrder={layerOrder}
        onReorderLayers={onReorderLayers}
        sensoresIoT={sensoresIoT}
        radarCeldas={radarCeldas}
        ndviPuntos={ndviPuntos}
        isLayersPopoverOpen={isLayersPopoverOpen}
        onCloseLayersPopover={onCloseLayersPopover}
        isActiveTab={isActiveTab}
        isLiteMode={isLiteMode}
      />
    );
  };

  return (
    <Wrapper
      apiKey={API_KEY}
      libraries={["visualization"]}
      render={renderContent}
    />
  );
};
