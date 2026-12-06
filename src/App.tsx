import React, { useState, useMemo, useRef, useEffect, Suspense } from "react";
import {
  PROVINCIAS_DOMINICANAS,
  Provincia,
} from "./data/provincias";
import {
  calcularTelemetriaProvincialRealista,
  TelemetriaProvinciaCompleta,
  descargarReporteAgroclimaticoCSV,
  descargarFichaAgroclimaticaPDF,
} from "./services/agroTelemetryService";
import { CATALOGO_CULTIVOS_RD } from "./services/agroSuiteService";
import {
  useRuralLiteMode,
  sincronizarCacheOfflineDatosMaestros,
  ModoAhorroDatosPreferencia,
} from "./services/agroPerformanceService";
import {
  registrarContextoProvinciaSentry,
  capturarErrorRedRuralSentry,
} from "./services/agroMonitoringSentryService";
import { AgroWeatherPanel } from "./components/AgroWeatherPanel";
import { UnifiedWeatherDetail } from "./components/UnifiedWeatherDetail";
import { GoogleMapsPlatformRD } from "./components/GoogleMapsPlatformRD";
import { ActiveLayersState } from "./components/LayerControlPanel";
import { LayerKey } from "./components/DraggableLayerControl";
import { usePWAInstall } from "./components/PWAInstallButton";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { Footer } from "./components/Footer";
import type { AgroToolType } from "./components/AgroFinancieraSuiteModal";

// Lazy Loading Dinámico (Code Splitting) de Modales y Herramientas Secundarias para arranque < 1.5s en 3G Rural
const AgroFinancieraSuiteModal = React.lazy(() =>
  import("./components/AgroFinancieraSuiteModal").then((m) => ({
    default: m.AgroFinancieraSuiteModal,
  }))
);
const CentroAlertasFitosanitarias = React.lazy(() =>
  import("./components/CentroAlertasFitosanitarias").then((m) => ({
    default: m.CentroAlertasFitosanitarias,
  }))
);
const CuadernoCampo = React.lazy(() =>
  import("./components/CuadernoCampo").then((m) => ({
    default: m.CuadernoCampo,
  }))
);
const DonAgroVirtualPanel = React.lazy(() =>
  import("./components/DonAgroVirtualPanel").then((m) => ({
    default: m.DonAgroVirtualPanel,
  }))
);
const ProvinciasDirectory = React.lazy(() =>
  import("./components/ProvinciasDirectory").then((m) => ({
    default: m.ProvinciasDirectory,
  }))
);
const MapViewer = React.lazy(() =>
  import("./components/MapViewer").then((m) => ({
    default: m.MapViewer,
  }))
);
const ApiTester = React.lazy(() =>
  import("./components/ApiTester").then((m) => ({
    default: m.ApiTester,
  }))
);
const CodeViewer = React.lazy(() =>
  import("./components/CodeViewer").then((m) => ({
    default: m.CodeViewer,
  }))
);
import {
  Sprout,
  Download,
  Bot,
  CloudSun,
  MapPin,
  BookOpen,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Droplets,
  TrendingUp,
  Landmark,
  Layers,
  Calculator,
  Search,
  Settings,
  Smartphone,
  Share2,
  Monitor,
  Wifi,
  WifiOff,
  X,
  Compass,
  Box,
  Terminal,
  FileCode,
  Database,
  CheckCircle2,
  Maximize2,
  Calendar,
  ShieldAlert,
  Gauge,
  Zap,
} from "lucide-react";

const LAYER_STATE_STORAGE_KEY = "agrointeligencia_rd_active_layers_v2";
const LAYER_ORDER_STORAGE_KEY = "agrointeligencia_rd_layer_order_v2";

const DEFAULT_ACTIVE_LAYERS: ActiveLayersState = {
  provinces: true,
  regionalBorders: true,
  precipitation: true,
  ndviSoil: true,
  iotSensors: true,
  satellite: true,
  agInfrastructure: true,
};

const DEFAULT_LAYER_ORDER: LayerKey[] = [
  "provinces",
  "regionalBorders",
  "precipitation",
  "ndviSoil",
  "iotSensors",
  "agInfrastructure",
  "satellite",
];

type ActiveModalType =
  | "none"
  | "capas"
  | "suite"
  | "alertas"
  | "bitacora"
  | "donagro"
  | "pwa_guide"
  | "vista_secundaria";

type SecondaryViewType = "mapa" | "directorio" | "mapa3d" | "api" | "codigo";

export default function App() {
  // Exclusión mutua estricta: solo un modal/popover central abierto a la vez
  const [activeModal, setActiveModal] = useState<ActiveModalType>("none");
  const [activeSuiteTool, setActiveSuiteTool] = useState<AgroToolType>("npk");
  const [activeAlertasTab, setActiveAlertasTab] = useState<
    "fitosanitaria" | "ciclones_agrodosa"
  >("fitosanitaria");
  const [secondaryView, setSecondaryView] =
    useState<SecondaryViewType>("directorio");

  const [selectedProvincia, setSelectedProvincia] = useState<Provincia>(
    PROVINCIAS_DOMINICANAS[12] // La Vega por defecto (Corazón Agrícola del Cibao)
  );
  const [selectedRegion, setSelectedRegion] = useState<string>("Todas");
  const [agenteInitialPrompt, setAgenteInitialPrompt] = useState<
    string | undefined
  >(undefined);

  // Buscador / Comando Rápido en la Isla Dinámica Superior
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Menús flotantes de la Isla Superior (Exportar y Configuración/PWA)
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const [pwaPlatformTab, setPwaPlatformTab] = useState<
    "android" | "ios" | "desktop"
  >("android");

  // Estado de conexión en tiempo real ("En línea / Offline")
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  // Modo Ahorro de Datos Rural (3G/4G Lite Mode Auto-Detect + Caché Offline de Tablas Maestras)
  const estadoRedRural = useRuralLiteMode();

  useEffect(() => {
    sincronizarCacheOfflineDatosMaestros();
  }, []);

  const searchRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isIOS) setPwaPlatformTab("ios");
  }, [isIOS]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Estado global de Telemetría de la Provincia Activa sincronizado con toda la app
  const [activeTelemetria, setActiveTelemetria] =
    useState<TelemetriaProvinciaCompleta>(() =>
      calcularTelemetriaProvincialRealista(PROVINCIAS_DOMINICANAS[12])
    );

  useEffect(() => {
    registrarContextoProvinciaSentry(
      selectedProvincia.id,
      selectedProvincia.nombre
    );
    const base = calcularTelemetriaProvincialRealista(selectedProvincia);
    setActiveTelemetria(base);

    let cancelled = false;
    fetch(`/api/telemetria/provincia/${selectedProvincia.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json && json.condiciones) {
          setActiveTelemetria((prev) => ({
            ...prev,
            ...json,
          }));
        }
      })
      .catch((err) => {
        // Registra el fallo de red rural en Sentry y mantiene el cálculo determinista local en Modo Campo Offline
        capturarErrorRedRuralSentry(err, {
          endpoint: `/api/telemetria/provincia/${selectedProvincia.id}`,
          provinciaId: selectedProvincia.id,
          provinciaNombre: selectedProvincia.nombre,
          operacion: "sincronizacion_telemetria_provincia",
          reintentoOffline: true,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [selectedProvincia]);

  // Cerrar popovers de la Isla Superior al hacer clic fuera o presionar Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
      if (
        settingsRef.current &&
        !settingsRef.current.contains(e.target as Node)
      ) {
        setIsSettingsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsSearchOpen(false);
        setIsExportMenuOpen(false);
        setIsSettingsMenuOpen(false);
        setActiveModal("none");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Capas del mapa persistentes en localStorage
  const [activeLayers, setActiveLayers] = useState<ActiveLayersState>(() => {
    try {
      const saved = localStorage.getItem(LAYER_STATE_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_ACTIVE_LAYERS, ...JSON.parse(saved) };
      }
    } catch {
      // Fallback
    }
    return DEFAULT_ACTIVE_LAYERS;
  });

  const [layerOrder, setLayerOrder] = useState<LayerKey[]>(() => {
    try {
      const saved = localStorage.getItem(LAYER_ORDER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const validKeys = parsed.filter((k: LayerKey) =>
            DEFAULT_LAYER_ORDER.includes(k)
          );
          const missingKeys = DEFAULT_LAYER_ORDER.filter(
            (k) => !validKeys.includes(k)
          );
          return [...validKeys, ...missingKeys];
        }
      }
    } catch {
      // Fallback
    }
    return DEFAULT_LAYER_ORDER;
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        LAYER_STATE_STORAGE_KEY,
        JSON.stringify(activeLayers)
      );
    } catch {
      // Ignore storage errors
    }
  }, [activeLayers]);

  useEffect(() => {
    try {
      localStorage.setItem(LAYER_ORDER_STORAGE_KEY, JSON.stringify(layerOrder));
    } catch {
      // Ignore storage errors
    }
  }, [layerOrder]);

  const handleToggleLayer = (layerKey: LayerKey) => {
    setActiveLayers((prev) => ({
      ...prev,
      [layerKey]: !prev[layerKey],
    }));
  };

  const activeLayerKeysForAgent = useMemo(() => {
    return (Object.keys(activeLayers) as Array<keyof ActiveLayersState>).filter(
      (k) => activeLayers[k]
    );
  }, [activeLayers]);

  // Abre un modal garantizando que cualquier otro modal/popover se cierre automáticamente
  const openExclusiveModal = (
    modal: ActiveModalType,
    suiteTool?: AgroToolType,
    alertasTab?: "fitosanitaria" | "ciclones_agrodosa"
  ) => {
    setIsSearchOpen(false);
    setIsExportMenuOpen(false);
    setIsSettingsMenuOpen(false);
    if (suiteTool) {
      setActiveSuiteTool(suiteTool);
    }
    if (alertasTab) {
      setActiveAlertasTab(alertasTab);
    }
    setActiveModal((prev) =>
      prev === modal && !suiteTool && !alertasTab ? "none" : modal
    );
  };

  const handleOpenAgenteConContexto = (mensaje: string) => {
    setAgenteInitialPrompt(mensaje);
    openExclusiveModal("donagro");
  };

  // Filtrado en vivo del Buscador / Comando Rápido (Provincias, Cultivos y Herramientas)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const provinciasMatch = PROVINCIAS_DOMINICANAS.filter(
      (p) =>
        !q ||
        p.nombre.toLowerCase().includes(q) ||
        p.capital.toLowerCase().includes(q) ||
        p.region.toLowerCase().includes(q) ||
        p.cultivos_principales.some((c) => c.toLowerCase().includes(q))
    ).slice(0, q ? 6 : 4);

    const herramientasCatalogo = [
      {
        id: "npk",
        titulo: "Calculadora de Fertilización NPK por Tarea",
        subtitulo: "Quintales y kg según Tipo de Suelo",
        icon: FlaskConical,
        color: "text-emerald-400",
        action: () => openExclusiveModal("suite", "npk"),
      },
      {
        id: "riego",
        titulo: "Planificador de Riego y Balance Hídrico",
        subtitulo: "Volumen en m³ y L/min (Goteo, Aspersión, Gravedad)",
        icon: Droplets,
        color: "text-cyan-400",
        action: () => openExclusiveModal("suite", "riego"),
      },
      {
        id: "rentabilidad",
        titulo: "Costos, Precios Merca SD y Dashboard de Rentabilidad",
        subtitulo: "Inversión Total, Punto de Equilibrio e Ingresos (RD$)",
        icon: TrendingUp,
        color: "text-amber-400",
        action: () => openExclusiveModal("suite", "rentabilidad"),
      },
      {
        id: "credito",
        titulo: "Evaluador de Crédito y Flujo de Caja con Período de Gracia",
        subtitulo: "Tabla de Amortización al Corte (BAGRICOLA) y PDF",
        icon: Landmark,
        color: "text-indigo-400",
        action: () => openExclusiveModal("suite", "credito"),
      },
      {
        id: "calendario",
        titulo: "Calendario Fenológico y Ventanas de Siembra vs. Veda RD",
        subtitulo: "Semáforo agrícola, Veda Mosca Blanca y precios Merca SD",
        icon: Calendar,
        color: "text-emerald-400",
        action: () => openExclusiveModal("suite", "calendario"),
      },
      {
        id: "mapa_riesgo_3d",
        titulo: "Mapa 3D de Riesgo (Visor Volumétrico Climático)",
        subtitulo: "Extrusión 3D Three.js/GSAP a 3, 6 y 12 meses (El Niño / La Niña)",
        icon: Box,
        color: "text-emerald-400",
        action: () => openExclusiveModal("suite", "mapa_riesgo_3d"),
      },
      {
        id: "benchmark_latam",
        titulo: "Benchmark LATAM (Competitividad Agrícola Regional)",
        subtitulo: "Comparativa de rendimiento y costos vs. Ecuador, Costa Rica, Uruguay, México y Perú",
        icon: Compass,
        color: "text-sky-400",
        action: () => openExclusiveModal("suite", "benchmark_latam"),
      },
      {
        id: "seguros_siniestros",
        titulo: "Seguros y Siniestros (Pre-Notificación AGRODOSA)",
        subtitulo: "Daño potencial en RD$, umbral lluvia 48h y reporte PDF",
        icon: ShieldAlert,
        color: "text-sky-400",
        action: () =>
          openExclusiveModal("alertas", undefined, "ciclones_agrodosa"),
      },
      {
        id: "alertas",
        titulo: "Alertas INDOMET y Prevención Fitosanitaria",
        subtitulo: "Sigatoka Negra, Moniliasis, Mosca Blanca y Ácaros",
        icon: CloudSun,
        color: "text-amber-400",
        action: () =>
          openExclusiveModal("alertas", undefined, "fitosanitaria"),
      },
      {
        id: "bitacora",
        titulo: "Mi Bitácora de Campo (Offline LocalStorage)",
        subtitulo: "Historial de riegos, costos e instantáneas guardadas",
        icon: BookOpen,
        color: "text-emerald-400",
        action: () => openExclusiveModal("bitacora"),
      },
      {
        id: "donagro",
        titulo: "Asistente Don AgroRD (IA Agronómica)",
        subtitulo: "Consultas contextuales por Tarea Dominicana (628.86 m²)",
        icon: Bot,
        color: "text-amber-400",
        action: () => openExclusiveModal("donagro"),
      },
    ].filter(
      (h) =>
        !q ||
        h.titulo.toLowerCase().includes(q) ||
        h.subtitulo.toLowerCase().includes(q)
    );

    const cultivosMatch = Object.values(CATALOGO_CULTIVOS_RD)
      .filter((c) => q && c.nombre.toLowerCase().includes(q))
      .slice(0, 3);

    return { provinciasMatch, herramientasCatalogo, cultivosMatch };
  }, [searchQuery]);

  const nivelAlertaActiva = activeTelemetria.boletin_indomet.nivel_alerta;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 select-none">
      {/* =====================================================================
          1. LIENZO PROTAGONISTA: MAPA SATELITAL 3D A PANTALLA COMPLETA (100vw x 100vh)
          ===================================================================== */}
      <main className="fixed inset-0 w-screen h-screen z-0">
        <GoogleMapsPlatformRD
          selectedProvincia={selectedProvincia}
          telemetriaActiva={activeTelemetria}
          onSelectProvincia={(p) => setSelectedProvincia(p)}
          onOpenAgenteConContexto={handleOpenAgenteConContexto}
          onOpenBitacora={() => openExclusiveModal("bitacora")}
          onOpenSimuladorCredito={() => openExclusiveModal("suite", "credito")}
          onOpenPlanificadorRiego={() => openExclusiveModal("suite", "riego")}
          activeLayers={activeLayers}
          onToggleLayer={handleToggleLayer}
          layerOrder={layerOrder}
          onReorderLayers={setLayerOrder}
          isLayersPopoverOpen={activeModal === "capas"}
          onCloseLayersPopover={() => setActiveModal("none")}
          isActiveTab={true}
          isLiteMode={estadoRedRural.isLiteMode}
        />
      </main>

      {/* =====================================================================
          2. ISLA DINÁMICA SUPERIOR MINIMALISTA (3 MICRO-MÓDULOS FLOTANTES)
          ===================================================================== */}
      <header className="fixed top-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-1.5rem)] max-w-5xl pointer-events-none">
        <div className="agtech-glass rounded-2xl px-3 sm:px-4 py-2 shadow-2xl flex items-center justify-between gap-2 sm:gap-4 pointer-events-auto">
          {/* MICRO-MÓDULO IZQUIERDO: Identidad + Selector Rápido de Provincia + Estado Online/Offline */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400 shrink-0">
                <Sprout className="w-4 h-4" />
              </div>
              <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-100 whitespace-nowrap hidden sm:inline">
                AgroInteligencia RD
              </span>
            </div>

            <div className="h-4 w-px bg-white/10 hidden sm:block" />

            {/* Selector Rápido de Provincia */}
            <div className="flex items-center gap-1.5 bg-slate-950/65 hover:bg-slate-950/90 border border-white/12 rounded-xl px-2.5 py-1.5 transition-colors">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <label htmlFor="island-provincia-select" className="sr-only">
                Provincia Activa
              </label>
              <select
                id="island-provincia-select"
                value={selectedProvincia.id}
                onChange={(e) => {
                  const found = PROVINCIAS_DOMINICANAS.find(
                    (p) => p.id === e.target.value
                  );
                  if (found) setSelectedProvincia(found);
                }}
                className="bg-transparent text-slate-100 text-xs font-semibold outline-none cursor-pointer max-w-[130px] sm:max-w-[165px] truncate"
                title="Cambiar provincia activa en tiempo real"
              >
                {PROVINCIAS_DOMINICANAS.map((p) => (
                  <option
                    key={p.id}
                    value={p.id}
                    className="bg-slate-900 text-slate-100"
                  >
                    {p.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Indicador Discreto de Estado ("En línea / Offline") */}
            <button
              type="button"
              onClick={() => openExclusiveModal("pwa_guide")}
              className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-medium border transition cursor-pointer ${
                isOnline
                  ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25 hover:border-emerald-400/50"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/35"
              }`}
              title="Estado de conexión y persistencia localStorage"
            >
              {isOnline ? (
                <>
                  <Wifi className="w-3 h-3 text-emerald-400" />
                  <span>
                    {estadoRedRural.isLiteMode
                      ? `Lite (${estadoRedRural.effectiveType.toUpperCase()})`
                      : "En línea"}
                  </span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-amber-400" />
                  <span>Offline</span>
                </>
              )}
            </button>
          </div>

          {/* MICRO-MÓDULO CENTRAL: Buscador / Comando Rápido */}
          <div className="relative flex-1 max-w-md" ref={searchRef}>
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => {
                  setIsSearchOpen(true);
                  setIsExportMenuOpen(false);
                  setIsSettingsMenuOpen(false);
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                placeholder="Buscar provincia, cultivo o herramienta..."
                className="w-full bg-slate-950/65 focus:bg-slate-950/90 border border-white/12 focus:border-emerald-400/50 rounded-xl pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-400 outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Popover de Resultados del Buscador / Comando Rápido */}
            {isSearchOpen && (
              <div className="absolute left-0 right-0 mt-2 agtech-glass-elevated rounded-2xl shadow-2xl py-2.5 z-50 max-h-[72vh] overflow-y-auto text-xs animate-spatial-in">
                {/* Sección 1: Provincias Dominicanas */}
                {searchResults.provinciasMatch.length > 0 && (
                  <div className="px-3 pb-2">
                    <div className="px-2 py-1 text-[10px] font-semibold text-slate-400">
                      Provincias y Zonas Productivas
                    </div>
                    <div className="space-y-0.5">
                      {searchResults.provinciasMatch.map((prov) => (
                        <button
                          type="button"
                          key={prov.id}
                          onClick={() => {
                            setSelectedProvincia(prov);
                            setIsSearchOpen(false);
                            setSearchQuery("");
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white/10 transition flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="font-semibold text-slate-100 truncate">
                              {prov.nombre}
                            </span>
                            <span className="text-[10.5px] text-slate-400 truncate">
                              · {prov.cultivos_principales.slice(0, 2).join(", ")}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                            {prov.region}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sección 2: Cultivos Detectados */}
                {searchResults.cultivosMatch.length > 0 && (
                  <div className="px-3 py-2 border-t border-white/10">
                    <div className="px-2 py-1 text-[10px] font-semibold text-slate-400">
                      Cultivos y Simulación Merca SD
                    </div>
                    <div className="space-y-0.5">
                      {searchResults.cultivosMatch.map((cult) => (
                        <button
                          type="button"
                          key={cult.id}
                          onClick={() => {
                            openExclusiveModal("suite", "rentabilidad");
                            setSearchQuery("");
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white/10 transition flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <Sprout className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="font-semibold text-slate-100">
                              {cult.nombre}
                            </span>
                          </div>
                          <span className="text-[10.5px] font-mono text-amber-300">
                            RD$ {cult.precio_merca_sd_rd} /{" "}
                            {cult.unidad_comercial}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sección 3: Herramientas Agronómicas y Financieras */}
                {searchResults.herramientasCatalogo.length > 0 && (
                  <div className="px-3 pt-2 border-t border-white/10">
                    <div className="px-2 py-1 text-[10px] font-semibold text-slate-400">
                      Herramientas y Calculadoras
                    </div>
                    <div className="space-y-0.5">
                      {searchResults.herramientasCatalogo.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            type="button"
                            key={item.id}
                            onClick={() => {
                              item.action();
                              setSearchQuery("");
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white/10 transition flex items-start gap-2.5 cursor-pointer"
                          >
                            <Icon
                              className={`w-4 h-4 ${item.color} shrink-0 mt-0.5`}
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-100 truncate">
                                {item.titulo}
                              </div>
                              <div className="text-[10.5px] text-slate-400 truncate">
                                {item.subtitulo}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* MICRO-MÓDULO DERECHO: Acciones Globales Agrupadas ("Exportar" + Menú Configuración/App PWA) */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Botón Primario Limpio: "Exportar" (CSV / PDF) */}
            <div className="relative" ref={exportRef}>
              <button
                type="button"
                onClick={() => {
                  setIsExportMenuOpen((prev) => !prev);
                  setIsSettingsMenuOpen(false);
                  setIsSearchOpen(false);
                }}
                className="px-3 py-1.5 text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-sm"
                title={`Exportar reporte de ${activeTelemetria.provincia_nombre} en CSV o PDF`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    isExportMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isExportMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 agtech-glass-elevated rounded-2xl shadow-2xl py-2 z-50 text-xs animate-spatial-in">
                  <div className="px-3.5 py-1.5 border-b border-white/10 text-[10.5px] text-slate-400">
                    Provincia activa:{" "}
                    <strong className="text-emerald-400">
                      {activeTelemetria.provincia_nombre} (
                      {activeTelemetria.condiciones.temperatura_c}°C)
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      descargarReporteAgroclimaticoCSV(activeTelemetria);
                      setIsExportMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 hover:bg-white/10 transition cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-100">
                        Descargar Reporte CSV
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Compatible con Excel (UTF-8 con BOM · Tildes y ñ)
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      descargarFichaAgroclimaticaPDF(activeTelemetria);
                      setIsExportMenuOpen(false);
                    }}
                    className="w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 hover:bg-white/10 transition cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-100">
                        Descargar Ficha PDF
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Reporte Agroclimático de{" "}
                        {activeTelemetria.provincia_nombre}
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Menú Agrupado de Configuración / Instalación App PWA / Vistas Técnicas */}
            <div className="relative" ref={settingsRef}>
              <button
                type="button"
                onClick={() => {
                  setIsSettingsMenuOpen((prev) => !prev);
                  setIsExportMenuOpen(false);
                  setIsSearchOpen(false);
                }}
                className="p-2 rounded-xl bg-slate-950/65 hover:bg-slate-950/90 border border-white/12 text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer flex items-center gap-1"
                title="Configuración, Instalar App PWA y Vistas Técnicas"
              >
                <Settings className="w-4 h-4" />
              </button>

              {isSettingsMenuOpen && (
                <div className="absolute right-0 mt-2 w-72 agtech-glass-elevated rounded-2xl shadow-2xl py-2 z-50 text-xs animate-spatial-in">
                  <div className="px-3.5 py-1.5 border-b border-white/10 flex items-center justify-between">
                    <span className="text-[10.5px] font-bold text-emerald-400">
                      App PWA & Configuración
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {isOnline ? "En línea" : "Modo Offline"}
                    </span>
                  </div>

                  {/* Control de Modo Ahorro de Datos Rural (Lite Mode Auto-Detect 2G/3G) */}
                  <div className="px-3.5 py-2.5 border-b border-white/10 space-y-1.5 bg-slate-950/50">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-bold text-amber-300 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        <span>Modo Ahorro de Datos Rural (3G/Lite)</span>
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold ${
                          estadoRedRural.isLiteMode
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                            : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        }`}
                      >
                        {estadoRedRural.isLiteMode ? "LITE ACTIVO" : "3D FULL"}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-snug">
                      {estadoRedRural.motivoActivacion}
                    </p>
                    <div className="grid grid-cols-3 gap-1 pt-0.5">
                      {(
                        [
                          { id: "auto", label: "Auto (3G)" },
                          { id: "forzar_activo", label: "Forzar Lite" },
                          { id: "forzar_desactivado", label: "Full 3D" },
                        ] as { id: ModoAhorroDatosPreferencia; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            estadoRedRural.cambiarPreferencia(opt.id)
                          }
                          className={`py-1 px-1.5 rounded-lg text-[10px] font-semibold transition cursor-pointer ${
                            estadoRedRural.preferenciaUsuario === opt.id
                              ? "bg-amber-500 text-slate-950 font-bold"
                              : "bg-slate-900 text-slate-300 hover:text-white border border-white/10"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Opción 1: Instalar App PWA */}
                  <button
                    type="button"
                    onClick={async () => {
                      setIsSettingsMenuOpen(false);
                      if (isInstallable) {
                        const ok = await install();
                        if (!ok) openExclusiveModal("pwa_guide");
                      } else {
                        openExclusiveModal("pwa_guide");
                      }
                    }}
                    className="w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 hover:bg-white/10 transition cursor-pointer border-b border-white/10"
                  >
                    <Smartphone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-slate-100">
                        {isInstalled
                          ? "App PWA Instalada en Dispositivo"
                          : "Descargar / Instalar App (PWA)"}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Android, iPhone/iPad y Escritorio · Modo Campo Offline
                      </div>
                    </div>
                  </button>

                  <div className="px-3.5 py-1.5 text-[10px] font-semibold text-slate-400">
                    Vistas Técnicas y Cartografía Auxiliar
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSecondaryView("directorio");
                      openExclusiveModal("vista_secundaria");
                    }}
                    className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-white/10 transition cursor-pointer text-slate-200"
                  >
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Directorio de las 32 Provincias</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSecondaryView("mapa");
                      openExclusiveModal("vista_secundaria");
                    }}
                    className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-white/10 transition cursor-pointer text-slate-200"
                  >
                    <Compass className="w-3.5 h-3.5 text-sky-400" />
                    <span>Mapas 2D Provinciales</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSecondaryView("mapa3d");
                      openExclusiveModal("vista_secundaria");
                    }}
                    className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-white/10 transition cursor-pointer text-slate-200"
                  >
                    <Box className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Maqueta 3D Conceptual</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSecondaryView("api");
                      openExclusiveModal("vista_secundaria");
                    }}
                    className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-white/10 transition cursor-pointer text-slate-200"
                  >
                    <Terminal className="w-3.5 h-3.5 text-amber-400" />
                    <span>Consola de Datos y Telemetría</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSecondaryView("codigo");
                      openExclusiveModal("vista_secundaria");
                    }}
                    className="w-full text-left px-3.5 py-2 flex items-center gap-2.5 hover:bg-white/10 transition cursor-pointer text-slate-200"
                  >
                    <FileCode className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Documentación Técnica</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* =====================================================================
          3. DOCK INFERIOR FLOTANTE (NAVEGACIÓN DE HERRAMIENTAS TIPO MACOS / IPADOS)
          ===================================================================== */}
      <nav
        aria-label="Herramientas principales"
        className="fixed bottom-4 md:bottom-16 left-1/2 -translate-x-1/2 z-40 pointer-events-none"
      >
        <div className="agtech-glass-elevated rounded-2xl px-2.5 sm:px-3.5 py-2 shadow-2xl flex items-center gap-1.5 sm:gap-2.5 pointer-events-auto">
          {/* 1. Capas del Mapa */}
          <button
            type="button"
            onClick={() => openExclusiveModal("capas")}
            className={`group relative flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold spatial-transition cursor-pointer hover:-translate-y-0.5 ${
              activeModal === "capas"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-md"
                : "text-slate-200 hover:bg-white/10 border border-transparent"
            }`}
          >
            <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="hidden md:inline whitespace-nowrap">
              Capas del Mapa
            </span>
            <span className="md:hidden pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-white/15 text-[11px] text-slate-100 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-xl">
              Capas del Mapa
            </span>
          </button>

          {/* 2. Suite Agronómica (NPK, Riego, Merca SD, Crédito) */}
          <button
            type="button"
            onClick={() => openExclusiveModal("suite", activeSuiteTool)}
            className={`group relative flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold spatial-transition cursor-pointer hover:-translate-y-0.5 ${
              activeModal === "suite"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-md"
                : "text-slate-200 hover:bg-white/10 border border-transparent"
            }`}
          >
            <Calculator className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="hidden md:inline whitespace-nowrap">
              Suite Agronómica
            </span>
            <span className="md:hidden pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-white/15 text-[11px] text-slate-100 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-xl">
              Suite Agronómica
            </span>
          </button>

          {/* 3. Alertas INDOMET (con punto indicador de color dinámico según riesgo de provincia) */}
          <button
            type="button"
            onClick={() => openExclusiveModal("alertas")}
            className={`group relative flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold spatial-transition cursor-pointer hover:-translate-y-0.5 ${
              activeModal === "alertas"
                ? "bg-sky-500/20 text-sky-300 border border-sky-500/40 shadow-md"
                : "text-slate-200 hover:bg-white/10 border border-transparent"
            }`}
          >
            <div className="relative flex items-center">
              <CloudSun className="w-4 h-4 text-sky-400 shrink-0" />
              <span
                className={`absolute -top-1 -right-1 w-2 h-2 rounded-full ring-2 ring-slate-950 ${
                  nivelAlertaActiva === "Roja"
                    ? "bg-rose-400"
                    : nivelAlertaActiva === "Amarilla"
                    ? "bg-amber-400"
                    : "bg-emerald-400"
                }`}
                title={`Nivel de alerta INDOMET en ${activeTelemetria.provincia_nombre}: ${nivelAlertaActiva}`}
              />
            </div>
            <span className="hidden md:inline whitespace-nowrap">
              Alertas INDOMET
            </span>
            <span className="md:hidden pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-white/15 text-[11px] text-slate-100 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-xl">
              Alertas INDOMET
            </span>
          </button>

          {/* 4. Mi Bitácora */}
          <button
            type="button"
            onClick={() => openExclusiveModal("bitacora")}
            className={`group relative flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold spatial-transition cursor-pointer hover:-translate-y-0.5 ${
              activeModal === "bitacora"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-md"
                : "text-slate-200 hover:bg-white/10 border border-transparent"
            }`}
          >
            <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="hidden md:inline whitespace-nowrap">
              Mi Bitácora
            </span>
            <span className="md:hidden pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-slate-900/95 border border-white/15 text-[11px] text-slate-100 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-xl">
              Mi Bitácora
            </span>
          </button>

          <div className="h-5 w-px bg-white/12 mx-0.5" />

          {/* 5. Don AgroRD (IA) - Botón destacado con sutil brillo esmeralda */}
          <button
            type="button"
            onClick={() => openExclusiveModal("donagro")}
            className={`group relative flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold spatial-transition cursor-pointer hover:-translate-y-0.5 ${
              activeModal === "donagro"
                ? "bg-emerald-500 text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.45)]"
                : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/40 shadow-[0_0_18px_rgba(16,185,129,0.2)]"
            }`}
          >
            <Bot
              className={`w-4 h-4 shrink-0 ${
                activeModal === "donagro"
                  ? "text-slate-950"
                  : "text-emerald-400"
              }`}
            />
            <span className="whitespace-nowrap">Don AgroRD (IA)</span>
          </button>
        </div>
      </nav>

      {/* =====================================================================
          4. MODALES CENTRALES EXCLUSIVOS (SOLO UNO ABIERTO A LA VEZ)
          ===================================================================== */}

      {/* MODAL A: SUITE AGRONÓMICA Y FINANCIERA (NPK, Riego, Merca SD, Crédito y Agro-Score RD) */}
      {activeModal === "suite" && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm">
              <div className="agtech-glass-elevated rounded-2xl px-6 py-4 flex items-center gap-3 text-xs font-semibold text-emerald-300">
                <Gauge className="w-4 h-4 animate-spin text-emerald-400" />
                <span>Abriendo Suite Agronómica y Motor Agro-Score RD...</span>
              </div>
            </div>
          }
        >
          <AgroFinancieraSuiteModal
            activeTool={activeSuiteTool}
            onClose={() => setActiveModal("none")}
            onSelectTool={(tool) => setActiveSuiteTool(tool)}
            selectedProvincia={selectedProvincia}
            onSelectProvincia={(p) => setSelectedProvincia(p)}
            telemetria={activeTelemetria}
            onOpenAgenteConContexto={handleOpenAgenteConContexto}
            onOpenBitacora={() => openExclusiveModal("bitacora")}
          />
        </Suspense>
      )}

      {/* MODAL B: ALERTAS INDOMET Y PREVENCIÓN FITOSANITARIA */}
      {activeModal === "alertas" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-5xl agtech-glass-elevated rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-spatial-in">
            <div className="px-5 py-3.5 bg-slate-950/80 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <CloudSun className="w-5 h-5 text-sky-400" />
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-100">
                    Alertas INDOMET y Centro de Vigilancia Fitosanitaria ·{" "}
                    {activeTelemetria.provincia_nombre}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Prevención dinámica de plagas y pronóstico agrometeorológico
                    en tiempo real
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal("none")}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <Suspense
                fallback={
                  <div className="py-12 text-center text-xs text-slate-400">
                    Cargando Centro de Alertas INDOMET y AGRODOSA...
                  </div>
                }
              >
                <CentroAlertasFitosanitarias
                  telemetria={activeTelemetria}
                  onSelectProvincia={(p) => setSelectedProvincia(p)}
                  onOpenAgenteConContexto={handleOpenAgenteConContexto}
                  onOpenCalculadoraNPK={() => openExclusiveModal("suite", "npk")}
                  initialTab={activeAlertasTab}
                />
              </Suspense>
              <AgroWeatherPanel provincia={selectedProvincia} />
            </div>
          </div>
        </div>
      )}

      {/* MODAL C: MI BITÁCORA (HISTORIAL LOCALSTORAGE) */}
      {activeModal === "bitacora" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-5xl agtech-glass-elevated rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-spatial-in">
            <div className="px-5 py-3.5 bg-slate-950/80 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-emerald-400" />
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-100">
                    Mi Bitácora de Campo · Persistencia Offline (localStorage)
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Historial cronológico de riegos, planes NPK, rentabilidad y
                    evaluaciones crediticias
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal("none")}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <Suspense
                fallback={
                  <div className="py-12 text-center text-xs text-slate-400">
                    Cargando Mi Bitácora Offline...
                  </div>
                }
              >
                <CuadernoCampo
                  selectedProvincia={selectedProvincia}
                  telemetriaActiva={activeTelemetria}
                  onSelectProvincia={(p) => setSelectedProvincia(p)}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* MODAL D: ASISTENTE DON AGRORD (IA) */}
      {activeModal === "donagro" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-5xl agtech-glass-elevated rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-spatial-in">
            <div className="px-5 py-3.5 bg-slate-950/80 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-100">
                    Don AgroRD (IA) · Asesor Agronómico para{" "}
                    {activeTelemetria.provincia_nombre}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Cálculos por Tarea Dominicana (628.86 m²), fertilización,
                    riego y crédito agrícola en tiempo real
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal("none")}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2">
                <Suspense
                  fallback={
                    <div className="py-12 text-center text-xs text-slate-400">
                      Iniciando Asistente Don AgroRD...
                    </div>
                  }
                >
                  <DonAgroVirtualPanel
                    provincia={selectedProvincia}
                    telemetria={activeTelemetria}
                    activeLayers={activeLayerKeysForAgent}
                    initialPrompt={agenteInitialPrompt}
                  />
                </Suspense>
              </div>
              <div>
                <UnifiedWeatherDetail
                  provincia={selectedProvincia}
                  telemetria={activeTelemetria}
                  onOpenAgenteConContexto={(msg) => setAgenteInitialPrompt(msg)}
                  onOpenBitacora={() => openExclusiveModal("bitacora")}
                  onOpenSimuladorCredito={() =>
                    openExclusiveModal("suite", "credito")
                  }
                  onOpenPlanificadorRiego={() =>
                    openExclusiveModal("suite", "riego")
                  }
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL E: INSTALADOR APP PWA Y MODO CAMPO OFFLINE */}
      {activeModal === "pwa_guide" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg agtech-glass-elevated rounded-2xl p-6 shadow-2xl space-y-4 text-xs text-slate-200 animate-spatial-in">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-100">
                    Instalar AgroInteligencia RD (App PWA)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Agrega la plataforma a tu pantalla de inicio para operar en
                    campo con o sin internet
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal("none")}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-slate-950/80 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => setPwaPlatformTab("android")}
                className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  pwaPlatformTab === "android"
                    ? "bg-emerald-500 text-slate-950 font-bold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Android</span>
              </button>
              <button
                type="button"
                onClick={() => setPwaPlatformTab("ios")}
                className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  pwaPlatformTab === "ios"
                    ? "bg-emerald-500 text-slate-950 font-bold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>iPhone / iPad</span>
              </button>
              <button
                type="button"
                onClick={() => setPwaPlatformTab("desktop")}
                className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  pwaPlatformTab === "desktop"
                    ? "bg-emerald-500 text-slate-950 font-bold"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Escritorio</span>
              </button>
            </div>

            <div className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-2 leading-relaxed">
              {pwaPlatformTab === "android" && (
                <>
                  <div className="font-bold text-emerald-400">
                    Instalación directa en Android:
                  </div>
                  <p>
                    1. Abre el menú de Chrome (<strong>tres puntos ⋮</strong> en
                    la esquina superior derecha).
                  </p>
                  <p>
                    2. Selecciona <strong>&ldquo;Instalar aplicación&rdquo;</strong>{" "}
                    o <strong>&ldquo;Agregar a pantalla principal&rdquo;</strong>.
                  </p>
                </>
              )}
              {pwaPlatformTab === "ios" && (
                <>
                  <div className="font-bold text-emerald-400">
                    Instalación en iPhone o iPad (Safari):
                  </div>
                  <p>
                    1. Toca el botón <strong>Compartir</strong> en la barra
                    inferior de Safari.
                  </p>
                  <p>
                    2. Selecciona <strong>&ldquo;Agregar a Inicio&rdquo;</strong> y
                    confirma en <strong>Agregar</strong>.
                  </p>
                </>
              )}
              {pwaPlatformTab === "desktop" && (
                <>
                  <div className="font-bold text-emerald-400">
                    Instalación en Windows, Mac o Linux:
                  </div>
                  <p>
                    Haz clic en el ícono de{" "}
                    <strong>Instalar AgroInteligencia RD</strong> en el extremo
                    derecho de la barra de direcciones de Chrome o Edge.
                  </p>
                </>
              )}
            </div>

            <div className="bg-emerald-950/35 border border-emerald-500/30 rounded-xl p-3.5 flex items-start gap-3">
              <Database className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-[11px]">
                <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    Modo Campo Offline Activo (
                    {isOnline ? "En línea" : "Trabajando sin red"}):
                  </span>
                </div>
                <p className="text-slate-300">
                  <strong>Mi Bitácora</strong> y las 4 calculadoras de la{" "}
                  <strong>Suite Agronómica</strong> guardan tus datos en{" "}
                  <code>localStorage</code> para funcionar en la finca sin señal
                  celular.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              {isInstallable && (
                <button
                  type="button"
                  onClick={async () => {
                    await install();
                    setActiveModal("none");
                  }}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition cursor-pointer"
                >
                  Instalar Ahora
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveModal("none")}
                className="px-4 py-2 bg-white/10 hover:bg-white/15 text-slate-100 font-semibold rounded-xl transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL F: VISTAS TÉCNICAS Y CARTOGRAFÍA AUXILIAR */}
      {activeModal === "vista_secundaria" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-6xl agtech-glass-elevated rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-spatial-in">
            <div className="px-5 py-3.5 bg-slate-950/80 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: "directorio", label: "Directorio 32 Provincias" },
                    { id: "mapa", label: "Mapas 2D" },
                    { id: "mapa3d", label: "Maqueta 3D" },
                    { id: "api", label: "Consola API" },
                    { id: "codigo", label: "Documentación" },
                  ] as { id: SecondaryViewType; label: string }[]
                ).map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => setSecondaryView(item.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                      secondaryView === item.id
                        ? "bg-emerald-500 text-slate-950 font-bold"
                        : "bg-white/5 text-slate-300 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setActiveModal("none")}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <Suspense
                fallback={
                  <div className="py-12 text-center text-xs text-slate-400">
                    Cargando vista técnica...
                  </div>
                }
              >
                {secondaryView === "directorio" && (
                  <ProvinciasDirectory
                    provincias={PROVINCIAS_DOMINICANAS}
                    selectedProvincia={selectedProvincia}
                    onSelectProvincia={(p) => {
                      setSelectedProvincia(p);
                      setActiveModal("none");
                    }}
                    selectedRegion={selectedRegion}
                    setSelectedRegion={setSelectedRegion}
                  />
                )}

                {secondaryView === "mapa" && (
                  <MapViewer
                    provincias={PROVINCIAS_DOMINICANAS}
                    selectedProvincia={selectedProvincia}
                    onSelectProvincia={(p) => {
                      setSelectedProvincia(p);
                      setActiveModal("none");
                    }}
                    selectedRegion={selectedRegion}
                  />
                )}

                {secondaryView === "mapa3d" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-300">
                        Maqueta 3D Conceptual de la República Dominicana
                      </span>
                      <a
                        href="/mapa-3d.html"
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 text-xs font-semibold text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 rounded-xl flex items-center gap-1.5"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Abrir en Pestaña Completa</span>
                      </a>
                    </div>
                    <div className="w-full h-[65vh] rounded-2xl overflow-hidden border border-white/10 bg-slate-950">
                      <iframe
                        src="/mapa-3d.html"
                        title="Maqueta 3D República Dominicana"
                        className="w-full h-full border-0"
                      />
                    </div>
                  </div>
                )}

                {secondaryView === "api" && (
                  <ApiTester selectedProvincia={selectedProvincia} />
                )}

                {secondaryView === "codigo" && <CodeViewer />}
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Footer Profesional con Modales de Privacidad, Términos de Uso y Contacto del Creador */}
      <div className="fixed bottom-0 inset-x-0 z-30">
        <Footer brandName="AgroInteligencia RD" />
      </div>

      {/* Indicador Flotante de Sincronización Offline */}
      <OfflineIndicator />
    </div>
  );
}
