import React, { useState, useEffect, useMemo, Suspense } from "react";
import { Provincia, PROVINCIAS_DOMINICANAS } from "../data/provincias";
import {
  TelemetriaProvinciaCompleta,
  guardarSnapshotEnBitacora,
} from "../services/agroTelemetryService";
import {
  CATALOGO_CULTIVOS_RD,
  obtenerPerfilCultivo,
  calcularPlanFertilizacionNPK,
  calcularPlanRiegoBalanceHidrico,
  calcularRentabilidadMercaSD,
  evaluarRiesgoYCreditoAgricola,
  descargarPerfilCreditoAgricolaPDF,
  SistemaRiegoTipo,
  EscenarioMercado,
  CostosPorTareaInput,
  RiesgoClimatico3DSincronizado,
} from "../services/agroSuiteService";
import {
  evaluarCalendarioFenologicoYVeda,
  obtenerMesesGraciaSugeridosPorCultivo,
  simularFlujoCajaCreditoConGracia,
  calcularTrazabilidadParcelaEUDR,
  ModalidadAmortizacionAgricola,
} from "../services/agroEstrategicoService";
import {
  calcularAgroScoreRuralRD,
  guardarParcelaTrazadaEnSesion,
  PARCELA_EUDR_UPDATED_EVENT,
} from "../services/agroScoreFinTechService";
import { AgroScoreHeroCard } from "./AgroScoreHeroCard";
import { DashboardRentabilidad } from "./DashboardRentabilidad";
import { BenchmarkCompetitividadLatam } from "./BenchmarkCompetitividadLatam";

// Lazy Loading Dinámico del Motor Three.js + GSAP secundario para velocidad extrema en 3G/4G rural
const VisorVolumetricoRiesgo3D = React.lazy(() =>
  import("./VisorVolumetricoRiesgo3D").then((m) => ({
    default: m.VisorVolumetricoRiesgo3D,
  }))
);
import {
  X,
  FlaskConical,
  Droplets,
  TrendingUp,
  Landmark,
  MapPin,
  Sprout,
  CheckCircle2,
  BookOpen,
  FileText,
  AlertTriangle,
  ShieldCheck,
  Calculator,
  Bot,
  Mountain,
  Thermometer,
  Sun,
  PanelRight,
  Maximize2,
  CalendarDays,
  Clock,
  ShieldAlert,
  Box,
  Globe,
} from "lucide-react";

export type AgroToolType =
  | "npk"
  | "riego"
  | "rentabilidad"
  | "credito"
  | "calendario"
  | "mapa_riesgo_3d"
  | "benchmark_latam";

interface AgroFinancieraSuiteModalProps {
  activeTool: AgroToolType | null;
  onClose: () => void;
  onSelectTool: (tool: AgroToolType) => void;
  selectedProvincia: Provincia;
  onSelectProvincia: (p: Provincia) => void;
  telemetria: TelemetriaProvinciaCompleta;
  onOpenAgenteConContexto?: (mensaje: string) => void;
  onOpenBitacora?: () => void;
}

const SUITE_STORAGE_KEY = "agrointeligencia_rd_suite_finca_v1";

interface SavedSuiteState {
  cantidadArea: number;
  unidadArea: "tareas" | "hectareas";
  sistemaRiego: SistemaRiegoTipo;
  horasBombeo: number;
  escenarioMercado: EscenarioMercado;
  tasaAnualPct: number;
  plazoMeses: number;
  nombreProductor: string;
  nombreFinca: string;
}

export const AgroFinancieraSuiteModal: React.FC<
  AgroFinancieraSuiteModalProps
> = ({
  activeTool,
  onClose,
  onSelectTool,
  selectedProvincia,
  onSelectProvincia,
  telemetria,
  onOpenAgenteConContexto,
  onOpenBitacora,
}) => {
  // Persistencia Offline-First en localStorage para que las calculadoras funcionen en el campo sin señal
  const [savedState, setSavedState] = useState<SavedSuiteState>(() => {
    try {
      const raw = localStorage.getItem(SUITE_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch {
      // Fallback
    }
    return {
      cantidadArea: 25,
      unidadArea: "tareas",
      sistemaRiego: "goteo",
      horasBombeo: 4,
      escenarioMercado: "promedio",
      tasaAnualPct: 8.0, // Tasa referencial Banco Agrícola RD
      plazoMeses: 18,
      nombreProductor: "Productor Agropecuario RD",
      nombreFinca: `Finca ${selectedProvincia.nombre}`,
    };
  });

  // Cultivo seleccionado (se sincroniza automáticamente con el cultivo principal de la provincia activa)
  const [cultivoKey, setCultivoKey] = useState<string>(() => {
    const perf = obtenerPerfilCultivo(
      telemetria.cultivos_principales[0] || "Plátano"
    );
    const entry = Object.entries(CATALOGO_CULTIVOS_RD).find(
      ([, v]) => v.id === perf.id
    );
    return entry ? entry[0] : "Plátano";
  });

  // Cuando cambia la provincia en el mapa o selector, actualizar cultivo predeterminado y nombre de finca
  useEffect(() => {
    const perf = obtenerPerfilCultivo(
      telemetria.cultivos_principales[0] || "Plátano"
    );
    const entry = Object.entries(CATALOGO_CULTIVOS_RD).find(
      ([, v]) => v.id === perf.id
    );
    if (entry) {
      setCultivoKey(entry[0]);
    }
  }, [telemetria.provincia_id]);

  const perfilCultivo = useMemo(
    () =>
      CATALOGO_CULTIVOS_RD[cultivoKey] ||
      obtenerPerfilCultivo(telemetria.cultivos_principales[0] || "Plátano"),
    [cultivoKey, telemetria]
  );

  // Costos por tarea editables por el productor (se inicializan con la estructura base del cultivo seleccionado)
  const [costosPorTarea, setCostosPorTarea] = useState<CostosPorTareaInput>(
    () => perfilCultivo.costos_base_por_tarea_rd
  );

  useEffect(() => {
    setCostosPorTarea(perfilCultivo.costos_base_por_tarea_rd);
  }, [perfilCultivo.id]);

  // Guardar preferencias en localStorage cada vez que cambian
  useEffect(() => {
    try {
      localStorage.setItem(SUITE_STORAGE_KEY, JSON.stringify(savedState));
    } catch {
      // Ignore storage error
    }
  }, [savedState]);

  const tareasCalculadas = useMemo(() => {
    return savedState.unidadArea === "hectareas"
      ? Number((savedState.cantidadArea * 15.9018).toFixed(2))
      : Number(savedState.cantidadArea.toFixed(2));
  }, [savedState.cantidadArea, savedState.unidadArea]);

  // A) Resultado NPK ajustado por el Tipo de Suelo de la provincia
  const resultadoNPK = useMemo(
    () =>
      calcularPlanFertilizacionNPK(
        telemetria,
        perfilCultivo,
        savedState.cantidadArea,
        savedState.unidadArea
      ),
    [telemetria, perfilCultivo, savedState.cantidadArea, savedState.unidadArea]
  );

  // B) Resultado Plan de Riego y Balance Hídrico
  const resultadoRiego = useMemo(
    () =>
      calcularPlanRiegoBalanceHidrico(
        telemetria,
        perfilCultivo,
        tareasCalculadas,
        savedState.sistemaRiego,
        savedState.horasBombeo
      ),
    [
      telemetria,
      perfilCultivo,
      tareasCalculadas,
      savedState.sistemaRiego,
      savedState.horasBombeo,
    ]
  );

  // C) Resultado Costos, Rentabilidad y Precios en Merca Santo Domingo
  const resultadoRentabilidad = useMemo(
    () =>
      calcularRentabilidadMercaSD(
        telemetria,
        perfilCultivo,
        tareasCalculadas,
        costosPorTarea,
        savedState.escenarioMercado
      ),
    [
      telemetria,
      perfilCultivo,
      tareasCalculadas,
      costosPorTarea,
      savedState.escenarioMercado,
    ]
  );

  // Monto de financiamiento solicitado (por defecto 80% del costo total de producción de la finca, editable)
  const [montoCreditoCustom, setMontoCreditoCustom] = useState<number | null>(
    null
  );
  const montoSolicitadoRD =
    montoCreditoCustom !== null
      ? montoCreditoCustom
      : Math.round(resultadoRentabilidad.costoTotalFincaRD * 0.8);

  // Riesgo Climático 3D Sincronizado desde el "Visor Volumétrico de Riesgo Climático"
  const [riesgoClimatico3DSincronizado, setRiesgoClimatico3DSincronizado] =
    useState<RiesgoClimatico3DSincronizado | null>(null);

  // D) Resultado Evaluador de Riesgo Agroclimático y Elegibilidad de Crédito
  const resultadoCredito = useMemo(
    () =>
      evaluarRiesgoYCreditoAgricola(
        telemetria,
        perfilCultivo,
        tareasCalculadas,
        montoSolicitadoRD,
        savedState.tasaAnualPct,
        savedState.plazoMeses,
        resultadoRentabilidad,
        riesgoClimatico3DSincronizado
      ),
    [
      telemetria,
      perfilCultivo,
      tareasCalculadas,
      montoSolicitadoRD,
      savedState.tasaAnualPct,
      savedState.plazoMeses,
      resultadoRentabilidad,
      riesgoClimatico3DSincronizado,
    ]
  );

  const [toastGuardado, setToastGuardado] = useState<string | null>(null);
  const [isSidePanel, setIsSidePanel] = useState<boolean>(false);
  const [unidadNPK, setUnidadNPK] = useState<"qq" | "kg">("qq");
  const [unidadRiego, setUnidadRiego] = useState<"m3" | "lpm">("m3");

  // Estados del Simulador de Flujo de Caja con Período de Gracia (Módulo 5)
  const [mesesGracia, setMesesGracia] = useState<number>(() =>
    obtenerMesesGraciaSugeridosPorCultivo(perfilCultivo)
  );
  const [modalidadAmortizacion, setModalidadAmortizacion] =
    useState<ModalidadAmortizacionAgricola>("cuota_post_gracia");

  // Sincronizar período de gracia sugerido y plazo cuando cambia el cultivo
  useEffect(() => {
    const sugerido = obtenerMesesGraciaSugeridosPorCultivo(perfilCultivo);
    setMesesGracia(sugerido);
    if (perfilCultivo.ciclo_meses <= 5) {
      setModalidadAmortizacion("pago_al_corte");
    } else {
      setModalidadAmortizacion("cuota_post_gracia");
    }
  }, [perfilCultivo.id]);

  const flujoCajaGracia = useMemo(
    () =>
      simularFlujoCajaCreditoConGracia(
        perfilCultivo,
        montoSolicitadoRD,
        savedState.tasaAnualPct,
        savedState.plazoMeses,
        mesesGracia,
        modalidadAmortizacion,
        resultadoRentabilidad.costoTotalFincaRD,
        resultadoRentabilidad.ingresoBrutoTotalRD
      ),
    [
      perfilCultivo,
      montoSolicitadoRD,
      savedState.tasaAnualPct,
      savedState.plazoMeses,
      mesesGracia,
      modalidadAmortizacion,
      resultadoRentabilidad.costoTotalFincaRD,
      resultadoRentabilidad.ingresoBrutoTotalRD,
    ]
  );

  // Estados del Calendario Fenológico y Ventanas de Siembra vs. Veda Nacional (Módulo 3)
  const [fechaSiembraISO, setFechaSiembraISO] = useState<string>(() => {
    const hoy = new Date();
    return hoy.toISOString().slice(0, 10);
  });
  const [subtipoHospederoMoscaBlanca, setSubtipoHospederoMoscaBlanca] =
    useState<string>("ninguno");

  const evaluacionCalendario = useMemo(
    () =>
      evaluarCalendarioFenologicoYVeda(
        telemetria,
        perfilCultivo,
        fechaSiembraISO,
        subtipoHospederoMoscaBlanca !== "ninguno"
      ),
    [
      telemetria,
      perfilCultivo,
      fechaSiembraISO,
      subtipoHospederoMoscaBlanca,
    ]
  );

  // Suscripción reactiva a cambios en Trazabilidad de Parcela EUDR y Mi Bitácora para recalcular Agro-Score en tiempo real
  const [agroScoreRefreshTick, setAgroScoreRefreshTick] = useState<number>(0);
  useEffect(() => {
    const onRefreshScore = () => setAgroScoreRefreshTick((t) => t + 1);
    window.addEventListener(PARCELA_EUDR_UPDATED_EVENT, onRefreshScore);
    window.addEventListener("agro:bitacora-updated", onRefreshScore);
    window.addEventListener("agro-bitacora-updated", onRefreshScore);
    return () => {
      window.removeEventListener(PARCELA_EUDR_UPDATED_EVENT, onRefreshScore);
      window.removeEventListener("agro:bitacora-updated", onRefreshScore);
      window.removeEventListener("agro-bitacora-updated", onRefreshScore);
    };
  }, []);

  // MOTOR DE SCORE ALTERNATIVO DE CRÉDITO RURAL ("AGRO-SCORE RD: 300 - 850 PUNTOS")
  const resultadoAgroScore = useMemo(
    () =>
      calcularAgroScoreRuralRD({
        provincia: selectedProvincia,
        telemetria,
        perfilCultivo,
        rentabilidad: resultadoRentabilidad,
        evaluacionCalendario,
        riesgoClimatico3DPctOverride:
          riesgoClimatico3DSincronizado?.porcentajeRiesgo ?? null,
      }),
    [
      selectedProvincia,
      telemetria,
      perfilCultivo,
      resultadoRentabilidad,
      evaluacionCalendario,
      riesgoClimatico3DSincronizado,
      agroScoreRefreshTick,
    ]
  );

  if (!activeTool) return null;

  const fmtRD = (val: number) =>
    `RD$ ${Math.round(val).toLocaleString("es-DO")}`;

  const handleGuardarCalculoEnBitacora = (resumenNota: string) => {
    guardarSnapshotEnBitacora(telemetria, resumenNota);
    setToastGuardado(
      `¡Guardado en Mi Bitácora (${telemetria.provincia_nombre})!`
    );
    setTimeout(() => setToastGuardado(null), 4000);
  };

  return (
    <div
      className={
        isSidePanel
          ? "fixed top-16 bottom-18 right-3 z-50 w-full max-w-xl flex flex-col pointer-events-none"
          : "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      }
    >
      <div
        className={`w-full ${
          isSidePanel ? "h-full" : "max-w-5xl max-h-[90vh]"
        } agtech-glass-elevated rounded-2xl shadow-2xl overflow-hidden flex flex-col text-xs text-slate-200 animate-spatial-in pointer-events-auto`}
      >
        {/* Cabecera Superior de la Suite con Selector de Provincia en Vivo y Alternador Modal / Panel Lateral Flotante */}
        <div className="px-5 py-3.5 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-100">
                Suite Agronómica y Financiera para Fincas · AgroInteligencia RD
              </h2>
              <p className="text-[11px] text-slate-400">
                Cálculos conectados en tiempo real a la provincia seleccionada
                (1 Tarea Dominicana = 628.86 m²)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Selector de Provincia Sincronizado con el Mapa 3D */}
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <select
                value={selectedProvincia.id}
                onChange={(e) => {
                  const found = PROVINCIAS_DOMINICANAS.find(
                    (p) => p.id === e.target.value
                  );
                  if (found) onSelectProvincia(found);
                }}
                className="bg-transparent text-slate-100 text-xs font-semibold outline-none cursor-pointer"
                title="Cambiar provincia para recalcular en tiempo real"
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

            {/* Botón para alternar entre Modal Amplio y Panel Lateral Flotante sobre el Mapa 3D */}
            <button
              onClick={() => setIsSidePanel((prev) => !prev)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-emerald-300 flex items-center gap-1.5 transition cursor-pointer text-[11px] font-semibold"
              title={
                isSidePanel
                  ? "Expandir a Modal Central"
                  : "Acoplar como Panel Lateral Flotante para interactuar con el Mapa 3D al mismo tiempo"
              }
            >
              {isSidePanel ? (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Vista Modal</span>
                </>
              ) : (
                <>
                  <PanelRight className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="hidden sm:inline">Panel Lateral 3D</span>
                </>
              )}
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title="Cerrar ventana"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra de Telemetría Activa de la Provincia + Selector de las 4 Herramientas */}
        <div className="px-5 py-2.5 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Pestañas de las 4 Herramientas */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={() => onSelectTool("npk")}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap border ${
                activeTool === "npk"
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-slate-950/70 text-slate-300 border-slate-800 hover:text-white"
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5 text-emerald-400" />
              <span>A) Fertilización NPK</span>
            </button>

            <button
              onClick={() => onSelectTool("riego")}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap border ${
                activeTool === "riego"
                  ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                  : "bg-slate-950/70 text-slate-300 border-slate-800 hover:text-white"
              }`}
            >
              <Droplets className="w-3.5 h-3.5 text-cyan-400" />
              <span>B) Planificador de Riego</span>
            </button>

            <button
              onClick={() => onSelectTool("rentabilidad")}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap border ${
                activeTool === "rentabilidad"
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  : "bg-slate-950/70 text-slate-300 border-slate-800 hover:text-white"
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              <span>C) Costos y Merca SD</span>
            </button>

            <button
              onClick={() => onSelectTool("credito")}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap border ${
                activeTool === "credito"
                  ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40"
                  : "bg-slate-950/70 text-slate-300 border-slate-800 hover:text-white"
              }`}
            >
              <Landmark className="w-3.5 h-3.5 text-indigo-400" />
              <span>D) Riesgo, Crédito y Flujo de Caja</span>
            </button>

            <button
              onClick={() => onSelectTool("calendario")}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap border ${
                activeTool === "calendario"
                  ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                  : "bg-slate-950/70 text-slate-300 border-slate-800 hover:text-white"
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5 text-rose-400" />
              <span>E) Calendario y Vedas</span>
            </button>

            <button
              onClick={() => onSelectTool("mapa_riesgo_3d")}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap border ${
                activeTool === "mapa_riesgo_3d"
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-slate-950/70 text-slate-300 border-slate-800 hover:text-white"
              }`}
            >
              <Box className="w-3.5 h-3.5 text-emerald-400" />
              <span>Mapa 3D de Riesgo</span>
            </button>

            <button
              onClick={() => onSelectTool("benchmark_latam")}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap border ${
                activeTool === "benchmark_latam"
                  ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                  : "bg-slate-950/70 text-slate-300 border-slate-800 hover:text-white"
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              <span>Benchmark LATAM</span>
            </button>
          </div>

          {/* Resumen rápido de datos de la provincia activa */}
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono text-slate-300">
            <span className="flex items-center gap-1 text-amber-400">
              <Thermometer className="w-3.5 h-3.5" />
              {telemetria.condiciones.temperatura_c}°C
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-1 text-emerald-400">
              <Droplets className="w-3.5 h-3.5" />
              Suelo: {telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-1 text-blue-400">
              <Sun className="w-3.5 h-3.5" />
              Evap: {telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm} mm
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-1 text-slate-300">
              <Mountain className="w-3.5 h-3.5 text-amber-300" />
              {telemetria.elevacion_msnm} msnm
            </span>
          </div>
        </div>

        {/* Barra Global de Selección de Cultivo y Área de Finca (compartida por las 4 herramientas) */}
        <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3 shrink-0">
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Cultivo de la Finca (Predominantes en {telemetria.provincia_nombre}:{" "}
              {telemetria.cultivos_principales.slice(0, 2).join(", ")})
            </label>
            <div className="relative">
              <select
                value={cultivoKey}
                onChange={(e) => setCultivoKey(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs font-semibold rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500"
              >
                {Object.entries(CATALOGO_CULTIVOS_RD).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.nombre} ({item.unidad_comercial})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Área de Siembra de la Finca
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={savedState.cantidadArea}
                onChange={(e) =>
                  setSavedState((prev) => ({
                    ...prev,
                    cantidadArea: Math.max(
                      0.5,
                      parseFloat(e.target.value) || 1
                    ),
                  }))
                }
                className="w-full bg-slate-900 border border-slate-700 text-emerald-400 font-mono font-bold text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <select
                value={savedState.unidadArea}
                onChange={(e) =>
                  setSavedState((prev) => ({
                    ...prev,
                    unidadArea: e.target.value as "tareas" | "hectareas",
                  }))
                }
                className="bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold rounded-lg px-2.5 py-2 outline-none cursor-pointer"
              >
                <option value="tareas">Tareas (628.86 m²)</option>
                <option value="hectareas">Hectáreas (15.9 tareas)</option>
              </select>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2 flex flex-col justify-center">
            <span className="text-[10.5px] text-slate-400">
              Equivalencia de Superficie y Suelo:
            </span>
            <span className="text-xs font-mono font-bold text-slate-100">
              {resultadoNPK.tareasTotales} Tareas ={" "}
              {resultadoNPK.hectareasEquivalentes} ha (
              {resultadoNPK.metrosCuadrados.toLocaleString("es-DO")} m²)
            </span>
            <span className="text-[10.5px] text-emerald-400 truncate">
              Suelo: {telemetria.suelo_predominante}
            </span>
          </div>
        </div>

        {/* Toast de confirmación de guardado en Mi Bitácora */}
        {toastGuardado && (
          <div className="mx-5 mt-3 px-4 py-2.5 bg-emerald-950/80 border border-emerald-500/40 rounded-xl text-emerald-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="font-semibold">{toastGuardado}</span>
            </div>
            {onOpenBitacora && (
              <button
                onClick={() => {
                  onClose();
                  onOpenBitacora();
                }}
                className="underline text-emerald-200 hover:text-white font-semibold cursor-pointer"
              >
                Ir a Mi Bitácora
              </button>
            )}
          </div>
        )}

        {/* CONTENIDO DINÁMICO DE LA HERRAMIENTA ACTIVA */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* =================================================================
              HERRAMIENTA A: CALCULADORA DE FERTILIZACIÓN Y DOSIS (NPK POR TAREA)
              ================================================================= */}
          {activeTool === "npk" && (
            <div className="space-y-5">
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                    <Sprout className="w-4 h-4" />
                    <span>{resultadoNPK.factorCorreccionSuelo}</span>
                  </span>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-400">
                      Unidad Principal:
                    </span>
                    <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => setUnidadNPK("qq")}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                          unidadNPK === "qq"
                            ? "bg-emerald-500 text-slate-950 font-bold"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        Quintales (qq)
                      </button>
                      <button
                        type="button"
                        onClick={() => setUnidadNPK("kg")}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                          unidadNPK === "kg"
                            ? "bg-emerald-500 text-slate-950 font-bold"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        Kilogramos (kg)
                      </button>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {resultadoNPK.diagnosticoEdafico}
                </p>
              </div>

              {/* Tarjetas de Requerimiento de Nitrógeno (N), Fósforo (P) y Potasio (K) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="text-xs text-slate-400 font-semibold">
                    Nitrógeno (N) · Desarrollo Vegetativo
                  </div>
                  <div className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
                    {unidadNPK === "qq"
                      ? `${resultadoNPK.nitrogeno.qqTotal} qq`
                      : `${resultadoNPK.nitrogeno.kgTotal} kg`}
                    <span className="text-xs font-normal text-slate-400 ml-1.5">
                      (
                      {unidadNPK === "qq"
                        ? `${resultadoNPK.nitrogeno.kgTotal} kg totales`
                        : `${resultadoNPK.nitrogeno.qqTotal} qq totales`}
                      )
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-300">
                    Dosis por Tarea: {resultadoNPK.nitrogeno.kgPorTarea} kg/tarea
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="text-xs text-slate-400 font-semibold">
                    Fósforo (P₂O₅) · Enraizamiento y Floración
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-400 tabular-nums">
                    {unidadNPK === "qq"
                      ? `${resultadoNPK.fosforo.qqTotal} qq`
                      : `${resultadoNPK.fosforo.kgTotal} kg`}
                    <span className="text-xs font-normal text-slate-400 ml-1.5">
                      (
                      {unidadNPK === "qq"
                        ? `${resultadoNPK.fosforo.kgTotal} kg totales`
                        : `${resultadoNPK.fosforo.qqTotal} qq totales`}
                      )
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-300">
                    Dosis por Tarea: {resultadoNPK.fosforo.kgPorTarea} kg/tarea
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="text-xs text-slate-400 font-semibold">
                    Potasio (K₂O) · Llenado, Peso y Resistencia
                  </div>
                  <div className="text-2xl font-bold font-mono text-cyan-400 tabular-nums">
                    {unidadNPK === "qq"
                      ? `${resultadoNPK.potasio.qqTotal} qq`
                      : `${resultadoNPK.potasio.kgTotal} kg`}
                    <span className="text-xs font-normal text-slate-400 ml-1.5">
                      (
                      {unidadNPK === "qq"
                        ? `${resultadoNPK.potasio.kgTotal} kg totales`
                        : `${resultadoNPK.potasio.qqTotal} qq totales`}
                      )
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-300">
                    Dosis por Tarea: {resultadoNPK.potasio.kgPorTarea} kg/tarea
                  </div>
                </div>
              </div>

              {/* Recomendación Comercial y Enmienda de Suelo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-bold text-slate-100">
                    Fórmula Comercial y Sacos Estimados (100 lb / 1 qq)
                  </div>
                  <div className="text-sm font-bold text-emerald-400">
                    {resultadoNPK.formulaComercialSugerida}
                  </div>
                  <div className="text-xs text-slate-300">
                    Total requerido para{" "}
                    <strong>{resultadoNPK.tareasTotales} tareas</strong>:{" "}
                    <strong className="font-mono text-amber-300">
                      {resultadoNPK.sacos100LbFormulaTotales} quintales (sacos de
                      100 lb)
                    </strong>{" "}
                    en el ciclo completo.
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
                    {resultadoNPK.fraccionamientoSugerido}
                  </p>
                </div>

                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-bold text-slate-100">
                    Enmienda Edáfica según Suelo de {telemetria.provincia_nombre}
                  </div>
                  <div className="text-sm font-bold text-amber-400">
                    {resultadoNPK.enmiendaRecomendada}
                  </div>
                  <div className="text-xs text-slate-300">
                    Volumen total de enmienda para la finca:{" "}
                    <strong className="font-mono text-emerald-300">
                      {resultadoNPK.enmiendaQuintalesTotales} quintales
                    </strong>
                    .
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1 border-t border-slate-800">
                    Adaptado a: {telemetria.suelo_predominante} (Humedad actual:{" "}
                    {telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}
                    %).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  onClick={() =>
                    handleGuardarCalculoEnBitacora(
                      `[Plan NPK ${perfilCultivo.nombre} - ${resultadoNPK.tareasTotales} tareas]: N=${resultadoNPK.nitrogeno.qqTotal} qq, P=${resultadoNPK.fosforo.qqTotal} qq, K=${resultadoNPK.potasio.qqTotal} qq. Fórmula: ${resultadoNPK.formulaComercialSugerida} (${resultadoNPK.sacos100LbFormulaTotales} sacos 100 lb). Enmienda: ${resultadoNPK.enmiendaRecomendada}.`
                    )
                  }
                  className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-md"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Guardar Plan NPK en Mi Bitácora</span>
                </button>
              </div>
            </div>
          )}

          {/* =================================================================
              HERRAMIENTA B: PLANIFICADOR DE RIEGO Y BALANCE HÍDRICO
              ================================================================= */}
          {activeTool === "riego" && (
            <div className="space-y-5">
              {/* Controles de Sistema de Riego y Horas de Bombeo */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Sistema de Riego en Finca
                  </label>
                  <select
                    value={savedState.sistemaRiego}
                    onChange={(e) =>
                      setSavedState((prev) => ({
                        ...prev,
                        sistemaRiego: e.target.value as SistemaRiegoTipo,
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs font-semibold rounded-lg px-3 py-2 outline-none"
                  >
                    <option value="goteo">
                      Riego por Goteo Presurizado (90% Eficiencia)
                    </option>
                    <option value="aspersion">
                      Aspersión / Microaspersión (75% Eficiencia)
                    </option>
                    <option value="gravedad">
                      Gravedad / Surcos / Inundación (55% Eficiencia)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Horas de Bombeo / Turno Diario
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    step="0.5"
                    value={savedState.horasBombeo}
                    onChange={(e) =>
                      setSavedState((prev) => ({
                        ...prev,
                        horasBombeo: Math.max(
                          1,
                          parseFloat(e.target.value) || 4
                        ),
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 text-cyan-400 font-mono font-bold text-xs rounded-lg px-3 py-2 outline-none"
                  />
                </div>

                <div className="flex flex-col justify-center gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">
                      Unidad Hídrica:
                    </span>
                    <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => setUnidadRiego("m3")}
                        className={`px-2 py-0.5 rounded text-[10.5px] font-semibold transition cursor-pointer ${
                          unidadRiego === "m3"
                            ? "bg-cyan-500 text-slate-950 font-bold"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        m³ / día
                      </button>
                      <button
                        type="button"
                        onClick={() => setUnidadRiego("lpm")}
                        className={`px-2 py-0.5 rounded text-[10.5px] font-semibold transition cursor-pointer ${
                          unidadRiego === "lpm"
                            ? "bg-cyan-500 text-slate-950 font-bold"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        Litros / min
                      </button>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-100">
                    Evaporación:{" "}
                    <strong className="text-amber-400">
                      {resultadoRiego.evaporacionDiariaMm} mm/día
                    </strong>{" "}
                    · Suelo:{" "}
                    <strong className="text-emerald-400">
                      {resultadoRiego.humedadSueloActualPct}%
                    </strong>
                  </span>
                </div>
              </div>

              {/* Resultados de Volumen Exacto de Agua */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    {unidadRiego === "m3"
                      ? `Volumen Total Diario (${tareasCalculadas} tareas)`
                      : `Caudal Principal (${savedState.horasBombeo} h/día)`}
                  </div>
                  <div className="text-2xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
                    {unidadRiego === "m3"
                      ? `${resultadoRiego.volumenTotalM3Dia} m³/día`
                      : `${resultadoRiego.caudalRequeridoLitrosPorMinuto} L/min`}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    {resultadoRiego.volumenTotalLitrosDia.toLocaleString(
                      "es-DO"
                    )}{" "}
                    Litros/día totales
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    Caudal de Bomba Requerido ({savedState.horasBombeo} h/día)
                  </div>
                  <div className="text-2xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
                    {resultadoRiego.caudalRequeridoLitrosPorMinuto} L/min
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    Equivalente a {resultadoRiego.caudalRequeridoGPM} GPM
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    Dosis Exacta por Tarea (628.86 m²)
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
                    {resultadoRiego.volumenPorTareaM3Dia} m³/tarea
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    Lámina bruta: {resultadoRiego.laminaBrutaMmDia} mm/día
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    Déficit Hídrico Neto del Cultivo (Kc{" "}
                    {perfilCultivo.kc_coeficiente_cultivo})
                  </div>
                  <div className="text-2xl font-bold font-mono text-sky-300 mt-1 tabular-nums">
                    {resultadoRiego.deficitHidricoDiarioMm} mm/día
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Eficiencia sistema: {resultadoRiego.eficienciaPct}%
                  </div>
                </div>
              </div>

              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold text-cyan-300">
                  Diagnóstico de Balance Hídrico y Programación de Riego
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {resultadoRiego.diagnosticoBalance}
                </p>
                <div className="text-xs text-emerald-400 font-medium pt-1">
                  Frecuencia sugerida: {resultadoRiego.frecuenciaRecomendada} ·
                  Ventana oficial:{" "}
                  {telemetria.agrometeorologia.ventana_riego_optima}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  onClick={() =>
                    handleGuardarCalculoEnBitacora(
                      `[Plan de Riego ${perfilCultivo.nombre} - ${tareasCalculadas} tareas (${resultadoRiego.sistema})]: Volumen total ${resultadoRiego.volumenTotalM3Dia} m³/día (${resultadoRiego.volumenPorTareaM3Dia} m³/tarea). Caudal requerido: ${resultadoRiego.caudalRequeridoLitrosPorMinuto} L/min (${resultadoRiego.caudalRequeridoGPM} GPM).`
                    )
                  }
                  className="px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-md"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Guardar Plan de Riego en Mi Bitácora</span>
                </button>
              </div>
            </div>
          )}

          {/* =================================================================
              HERRAMIENTA C: ESTIMADOR DE COSTOS, RENTABILIDAD Y MERCA SANTO DOMINGO
              ================================================================= */}
          {activeTool === "rentabilidad" && (
            <div className="space-y-5">
              {/* Selector de Escenario de Precios Mayoristas en Merca Santo Domingo */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-amber-400">
                    Simulación de Precios Mayoristas · Referencia Merca Santo
                    Domingo y Mercados Regionales
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {resultadoRentabilidad.factorClimaProvinciaTexto}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800">
                  {(
                    [
                      { id: "conservador", label: "Conservador (-15%)" },
                      { id: "promedio", label: "Promedio Merca SD" },
                      { id: "alcista", label: "Alcista (+18%)" },
                    ] as { id: EscenarioMercado; label: string }[]
                  ).map((esc) => (
                    <button
                      key={esc.id}
                      onClick={() =>
                        setSavedState((prev) => ({
                          ...prev,
                          escenarioMercado: esc.id,
                        }))
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                        savedState.escenarioMercado === esc.id
                          ? "bg-amber-500 text-slate-950 font-bold"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {esc.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Inputs de Costos Estimados por Tarea en RD$ */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-100">
                    Estructura de Costos de Producción por Tarea (RD$ / Tarea)
                  </span>
                  <span className="text-xs font-mono text-amber-400 font-bold">
                    Costo por Tarea:{" "}
                    {fmtRD(resultadoRentabilidad.costoPorTareaRD)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Preparación de Tierra (RD$/tarea)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={costosPorTarea.preparacion_tierra}
                      onChange={(e) =>
                        setCostosPorTarea((prev) => ({
                          ...prev,
                          preparacion_tierra: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs rounded-lg px-3 py-2 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Semillas / Plántulas (RD$/tarea)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={costosPorTarea.semillas_plantulas}
                      onChange={(e) =>
                        setCostosPorTarea((prev) => ({
                          ...prev,
                          semillas_plantulas: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs rounded-lg px-3 py-2 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Insumos y Fertilizantes (RD$/tarea)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={costosPorTarea.insumos_fertilizantes}
                      onChange={(e) =>
                        setCostosPorTarea((prev) => ({
                          ...prev,
                          insumos_fertilizantes:
                            parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs rounded-lg px-3 py-2 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Mano de Obra y Cosecha (RD$/tarea)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={costosPorTarea.mano_obra_cosecha}
                      onChange={(e) =>
                        setCostosPorTarea((prev) => ({
                          ...prev,
                          mano_obra_cosecha: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs rounded-lg px-3 py-2 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Indicadores Financieros Calculados en Pesos Dominicanos (RD$) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    Precio Mayorista Merca SD ({perfilCultivo.unidad_comercial})
                  </div>
                  <div className="text-xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
                    {fmtRD(resultadoRentabilidad.precioUnitarioMercaRD)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Rendimiento:{" "}
                    {resultadoRentabilidad.rendimientoPorTareaAjustado} uds/tarea
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    Costo Total Finca ({tareasCalculadas} tareas)
                  </div>
                  <div className="text-xl font-bold font-mono text-slate-100 mt-1 tabular-nums">
                    {fmtRD(resultadoRentabilidad.costoTotalFincaRD)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {fmtRD(resultadoRentabilidad.costoPorTareaRD)} por tarea
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    Ingreso Bruto Proyectado
                  </div>
                  <div className="text-xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
                    {fmtRD(resultadoRentabilidad.ingresoBrutoTotalRD)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Producción:{" "}
                    {resultadoRentabilidad.produccionTotalUnidades.toLocaleString(
                      "es-DO"
                    )}{" "}
                    {perfilCultivo.unidad_comercial}
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    Margen Neto (Ganancia) y ROI
                  </div>
                  <div
                    className={`text-xl font-bold font-mono mt-1 tabular-nums ${
                      resultadoRentabilidad.margenNetoTotalRD >= 0
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {fmtRD(resultadoRentabilidad.margenNetoTotalRD)}
                  </div>
                  <div className="text-[11px] text-emerald-300 font-mono mt-0.5">
                    ROI: {resultadoRentabilidad.rentabilidadRoiPct}% (
                    {fmtRD(resultadoRentabilidad.margenNetoPorTareaRD)}/tarea)
                  </div>
                </div>
              </div>

              {/* Dashboard de Rentabilidad Interactivo (Recharts BarChart: Inversión Total vs. Punto de Equilibrio vs. Proyección de Ingresos) */}
              <DashboardRentabilidad
                telemetria={telemetria}
                perfilCultivo={perfilCultivo}
                costosPorTarea={costosPorTarea}
                rentabilidadActual={resultadoRentabilidad}
                onChangeEscenario={(esc) =>
                  setSavedState((prev) => ({
                    ...prev,
                    escenarioMercado: esc,
                  }))
                }
              />

              {/* Punto de Equilibrio */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-100">
                    Punto de Equilibrio de la Finca en{" "}
                    {telemetria.provincia_nombre}
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Para cubrir costos necesitas cosechar al menos{" "}
                    <strong className="font-mono text-amber-300">
                      {resultadoRentabilidad.puntoEquilibrioUnidadesPorTarea}{" "}
                      {perfilCultivo.unidad_comercial} por tarea
                    </strong>{" "}
                    o vender a un precio mínimo de{" "}
                    <strong className="font-mono text-emerald-300">
                      {fmtRD(
                        resultadoRentabilidad.puntoEquilibrioPrecioMinimoRD
                      )}
                    </strong>{" "}
                    por {perfilCultivo.unidad_comercial}.
                  </p>
                </div>

                <button
                  onClick={() =>
                    handleGuardarCalculoEnBitacora(
                      `[Rentabilidad Merca SD - ${perfilCultivo.nombre} (${tareasCalculadas} tareas, escenario ${resultadoRentabilidad.escenario})]: Costo Total=${fmtRD(resultadoRentabilidad.costoTotalFincaRD)}, Ingreso Bruto=${fmtRD(resultadoRentabilidad.ingresoBrutoTotalRD)}, Margen Neto=${fmtRD(resultadoRentabilidad.margenNetoTotalRD)} (ROI ${resultadoRentabilidad.rentabilidadRoiPct}%).`
                    )
                  }
                  className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shrink-0 shadow-md"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Guardar Rentabilidad en Mi Bitácora</span>
                </button>
              </div>
            </div>
          )}

          {/* =================================================================
              HERRAMIENTA D: EVALUADOR DE RIESGO AGROCLIMÁTICO Y CRÉDITO AGRÍCOLA
              ================================================================= */}
          {activeTool === "credito" && (
            <div className="space-y-5">
              {/* HERO CARD: MOTOR DE SCORE ALTERNATIVO DE CRÉDITO RURAL ("AGRO-SCORE RD: 300 - 850 PUNTOS") */}
              <AgroScoreHeroCard
                agroScore={resultadoAgroScore}
                provinciaNombre={telemetria.provincia_nombre}
                onAplicarTasaPreferencial={(tasaSugerida) => {
                  setSavedState((prev) => ({
                    ...prev,
                    tasaAnualPct: tasaSugerida,
                  }));
                  setToastGuardado(
                    `Tasa sugerida por tu Agro-Score (${tasaSugerida}% anual) aplicada al simulador de crédito.`
                  );
                  setTimeout(() => setToastGuardado(null), 4000);
                }}
                onAccionSubirScore={(accionKey) => {
                  if (accionKey === "delimitar_finca") {
                    const cLat = selectedProvincia.latitud;
                    const cLng = selectedProvincia.longitud;
                    const delta = Math.max(
                      0.0012,
                      Math.sqrt(tareasCalculadas * 628.86) / 111320 / 2
                    );
                    const poligonoFinca = calcularTrazabilidadParcelaEUDR(
                      [
                        { lat: Number((cLat + delta).toFixed(6)), lng: Number((cLng - delta).toFixed(6)) },
                        { lat: Number((cLat + delta).toFixed(6)), lng: Number((cLng + delta).toFixed(6)) },
                        { lat: Number((cLat - delta).toFixed(6)), lng: Number((cLng + delta).toFixed(6)) },
                        { lat: Number((cLat - delta).toFixed(6)), lng: Number((cLng - delta).toFixed(6)) },
                      ],
                      selectedProvincia
                    );
                    guardarParcelaTrazadaEnSesion(poligonoFinca);
                    setToastGuardado(
                      `¡Polígono GPS de Finca (${poligonoFinca.areaTareasDominicanas} tareas) certificado EUDR/SINAP! Agro-Score actualizado.`
                    );
                    setTimeout(() => setToastGuardado(null), 4500);
                  } else if (accionKey === "ajustar_calendario") {
                    onSelectTool("calendario");
                  } else if (accionKey === "guardar_bitacora") {
                    handleGuardarCalculoEnBitacora(
                      `[Respaldo FinTech Agro-Score ${resultadoAgroScore.puntajeTotal}/850 pts - ${savedState.nombreFinca}]: ${perfilCultivo.nombre} (${tareasCalculadas} tareas) en ${telemetria.provincia_nombre}. Sello: ${resultadoAgroScore.selloValidacionFintech}.`
                    );
                  } else if (accionKey === "mitigar_clima_3d") {
                    onSelectTool("mapa_riesgo_3d");
                  }
                }}
              />

              {/* Datos del Productor y Parámetros del Préstamo (Banco Agrícola / Banca Privada) */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Nombre del Productor / Solicitante
                  </label>
                  <input
                    type="text"
                    value={savedState.nombreProductor}
                    onChange={(e) =>
                      setSavedState((prev) => ({
                        ...prev,
                        nombreProductor: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-lg px-3 py-2 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Nombre de la Finca / Parcela
                  </label>
                  <input
                    type="text"
                    value={savedState.nombreFinca}
                    onChange={(e) =>
                      setSavedState((prev) => ({
                        ...prev,
                        nombreFinca: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-lg px-3 py-2 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Monto Solicitado (RD$)
                  </label>
                  <input
                    type="number"
                    min="10000"
                    step="5000"
                    value={montoSolicitadoRD}
                    onChange={(e) =>
                      setMontoCreditoCustom(parseFloat(e.target.value) || 0)
                    }
                    className="w-full bg-slate-900 border border-slate-700 text-emerald-400 font-mono font-bold text-xs rounded-lg px-3 py-2 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Entidad / Tasa Anual (%)
                  </label>
                  <select
                    value={savedState.tasaAnualPct}
                    onChange={(e) =>
                      setSavedState((prev) => ({
                        ...prev,
                        tasaAnualPct: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs font-semibold rounded-lg px-2.5 py-2 outline-none"
                  >
                    <option value={8.0}>
                      Banco Agrícola (BAGRICOLA - 8% Anual)
                    </option>
                    <option value={6.0}>
                      FEDA / Programas Especiales (6% Anual)
                    </option>
                    <option value={12.5}>
                      Cooperativa Agropecuaria (12.5% Anual)
                    </option>
                    <option value={15.0}>
                      Banca Comercial Privada (15% Anual)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Plazo del Financiamiento
                  </label>
                  <select
                    value={savedState.plazoMeses}
                    onChange={(e) =>
                      setSavedState((prev) => ({
                        ...prev,
                        plazoMeses: parseInt(e.target.value, 10),
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs font-semibold rounded-lg px-2.5 py-2 outline-none"
                  >
                    <option value={6}>6 Meses (Ciclo Corto)</option>
                    <option value={12}>12 Meses (1 Año)</option>
                    <option value={18}>18 Meses</option>
                    <option value={24}>24 Meses (2 Años)</option>
                    <option value={36}>36 Meses (3 Años)</option>
                  </select>
                </div>
              </div>

              {/* Banner de Sincronización con el Visor Volumétrico 3D de Riesgo Climático */}
              {riesgoClimatico3DSincronizado && (
                <div className="bg-indigo-950/40 border border-indigo-500/40 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Box className="w-4 h-4 text-indigo-400 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-indigo-200">
                        Riesgo Volumétrico 3D Sincronizado:{" "}
                        <span className="font-mono text-emerald-300">
                          {riesgoClimatico3DSincronizado.porcentajeRiesgo}% de
                          Riesgo Climático ({riesgoClimatico3DSincronizado.horizonteMeses} meses)
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {riesgoClimatico3DSincronizado.diagnostico}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectTool("mapa_riesgo_3d")}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-indigo-300 cursor-pointer"
                    >
                      Ajustar en Mapa 3D
                    </button>
                    <button
                      type="button"
                      onClick={() => setRiesgoClimatico3DSincronizado(null)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                    >
                      Restablecer
                    </button>
                  </div>
                </div>
              )}

              {/* Resumen Ejecutivo: Índice de Riesgo de Zona y Capacidad de Pago */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="text-[11px] text-slate-400">
                    Índice de Riesgo Agroclimático de Zona
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xl font-bold font-mono ${
                        resultadoCredito.indiceRiesgoZona === "Bajo"
                          ? "text-emerald-400"
                          : resultadoCredito.indiceRiesgoZona === "Moderado"
                          ? "text-amber-400"
                          : "text-rose-400"
                      }`}
                    >
                      Riesgo {resultadoCredito.indiceRiesgoZona}
                    </span>
                    <span className="text-xs font-mono text-slate-300">
                      ({resultadoCredito.puntajeViabilidad}/100 pts)
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {resultadoCredito.compatibilidadCultivoZona}
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="text-[11px] text-slate-400">
                    Cuota Mensual y Cobertura de Deuda (DSCR)
                  </div>
                  <div className="text-xl font-bold font-mono text-cyan-400 tabular-nums">
                    {fmtRD(resultadoCredito.cuotaMensualEstimadaRD)}{" "}
                    <span className="text-xs font-normal text-slate-400">
                      / mes
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-300">
                    Capacidad de pago (DSCR):{" "}
                    <strong className="text-emerald-400">
                      {resultadoCredito.coberturaDeudaDSCR}x
                    </strong>{" "}
                    sobre servicio de deuda
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                  <div className="text-[11px] text-slate-400">
                    Dictamen Técnico de Elegibilidad Crediticia
                  </div>
                  <div className="text-sm font-bold text-emerald-400 flex items-center gap-1.5 pt-0.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{resultadoCredito.dictamenElegibilidad}</span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    Folio: {resultadoCredito.codigoFolioTecnico}
                  </div>
                </div>
              </div>

              {/* Factores Climáticos Evaluados y Mitigación Técnica para el Banco */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    <span>
                      Cruces Climáticos y Edáficos Evaluados en{" "}
                      {telemetria.provincia_nombre}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                    {resultadoCredito.factoresRiesgoDetectados.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      Respaldo Técnico y Mitigación para Solicitud Bancaria
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
                    {resultadoCredito.medidasMitigacionBancaria.map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* =============================================================
                  MÓDULO 5: SIMULADOR DE FLUJO DE CAJA DE CRÉDITO AGRÍCOLA (PERÍODO DE GRACIA)
                  ============================================================= */}
              <div className="bg-slate-950 border border-indigo-500/35 rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-indigo-400" />
                      <span>
                        Simulador de Flujo de Caja y Tabla de Amortización con
                        Período de Gracia (RD$)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {flujoCajaGracia.explicacionCicloBiologico}
                    </p>
                  </div>

                  <span className="px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 font-mono text-[11px] font-bold">
                    Ciclo biológico {perfilCultivo.nombre}:{" "}
                    {perfilCultivo.ciclo_meses} meses
                  </span>
                </div>

                {/* Controles del Período de Gracia y Modalidad de Amortización */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-900/80 border border-slate-800 rounded-xl p-3.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Período de Gracia de Capital (Recomendado:{" "}
                      {flujoCajaGracia.mesesGraciaRecomendados} meses)
                    </label>
                    <select
                      value={mesesGracia}
                      onChange={(e) =>
                        setMesesGracia(parseInt(e.target.value, 10))
                      }
                      className="w-full bg-slate-950 border border-slate-700 text-amber-300 font-semibold text-xs rounded-lg px-2.5 py-2 outline-none"
                    >
                      <option value={0}>Sin Período de Gracia (0 meses)</option>
                      <option value={3}>
                        3 Meses de Gracia (Hortalizas Ciclo Corto)
                      </option>
                      <option value={4}>
                        4 Meses de Gracia (Arroz / Habichuelas)
                      </option>
                      <option value={6}>
                        6 Meses de Gracia (Ciclo Corto · Pago al Corte)
                      </option>
                      <option value={9}>
                        9 Meses de Gracia (Plátano / Banano / Yuca)
                      </option>
                      <option value={12}>
                        12 Meses de Gracia (Cacao / Café / Frutales)
                      </option>
                      <option value={18}>
                        18 Meses de Gracia (Perennes en Establecimiento)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Modalidad de Amortización Bancaria
                    </label>
                    <select
                      value={modalidadAmortizacion}
                      onChange={(e) =>
                        setModalidadAmortizacion(
                          e.target.value as ModalidadAmortizacionAgricola
                        )
                      }
                      className="w-full bg-slate-950 border border-slate-700 text-slate-100 font-semibold text-xs rounded-lg px-2.5 py-2 outline-none"
                    >
                      <option value="cuota_post_gracia">
                        Cuota Mensual Post-Gracia (Plátano / Cacao / Perennes)
                      </option>
                      <option value="pago_al_corte">
                        Pago de Capital al Corte / Cosecha (Arroz / Habichuela)
                      </option>
                    </select>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 flex flex-col justify-center">
                    <span className="text-[10.5px] text-slate-400">
                      Flujo Neto Acumulado Post-Deuda:
                    </span>
                    <span
                      className={`text-sm font-mono font-bold tabular-nums ${
                        flujoCajaGracia.flujoNetoFinalAcumuladoRD >= 0
                          ? "text-emerald-400"
                          : "text-rose-400"
                      }`}
                    >
                      {fmtRD(flujoCajaGracia.flujoNetoFinalAcumuladoRD)}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Total intereses:{" "}
                      {fmtRD(flujoCajaGracia.totalInteresesPagadosRD)}
                    </span>
                  </div>
                </div>

                {/* Tabla Cronológica de Amortización y Flujo de Caja de Cosecha */}
                <div className="overflow-x-auto rounded-xl border border-slate-800 max-h-72">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-slate-900 text-slate-300 sticky top-0 z-10 border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3 font-bold">Mes</th>
                        <th className="py-2.5 px-3 font-bold">
                          Etapa Fenológica
                        </th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          Saldo Inicial
                        </th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          Interés
                        </th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          Amortización
                        </th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          Ingreso Cosecha
                        </th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          Flujo Neto Cosecha
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono">
                      {flujoCajaGracia.cronograma.map((fila) => (
                        <tr
                          key={fila.mes}
                          className={
                            fila.esPeriodoGracia
                              ? "bg-amber-500/5 hover:bg-amber-500/10"
                              : fila.ingresoCosechaMesRD > 0
                              ? "bg-emerald-500/5 hover:bg-emerald-500/10"
                              : "bg-slate-950 hover:bg-slate-900/70"
                          }
                        >
                          <td className="py-2 px-3 font-bold text-slate-200 whitespace-nowrap">
                            Mes {fila.mes}{" "}
                            {fila.esPeriodoGracia && (
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9.5px] font-sans">
                                Gracia
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-sans text-slate-300 whitespace-nowrap">
                            {fila.etapaFenologica}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-300 tabular-nums whitespace-nowrap">
                            {fmtRD(fila.saldoInicialRD)}
                          </td>
                          <td className="py-2 px-3 text-right text-amber-300 tabular-nums whitespace-nowrap">
                            {fmtRD(fila.interesMensualRD)}
                          </td>
                          <td className="py-2 px-3 text-right text-cyan-300 tabular-nums whitespace-nowrap">
                            {fmtRD(fila.amortizacionCapitalRD)}
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-emerald-400 tabular-nums whitespace-nowrap">
                            {fila.ingresoCosechaMesRD > 0
                              ? fmtRD(fila.ingresoCosechaMesRD)
                              : "RD$ 0"}
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                              fila.flujoNetoMesRD >= 0
                                ? "text-emerald-400"
                                : "text-rose-400"
                            }`}
                          >
                            {fmtRD(fila.flujoNetoMesRD)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Acciones del Perfil Técnico de Finca para Crédito (Incluye Cronograma de Flujo de Caja con Gracia) */}
              <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-slate-100">
                    Resumen Ejecutivo: &ldquo;Perfil Técnico de Finca para
                    Crédito (Incluye Flujo de Caja con Gracia)&rdquo;
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Documento oficial con telemetría de{" "}
                    {telemetria.provincia_nombre}, plan NPK, balance hídrico y
                    tabla de amortización con {flujoCajaGracia.mesesGraciaAplicados}{" "}
                    meses de gracia en RD$ listo para el Banco Agrícola.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    onClick={() =>
                      handleGuardarCalculoEnBitacora(
                        `[Perfil Técnico para Crédito ${resultadoCredito.codigoFolioTecnico} - ${savedState.nombreFinca}]: Rubro ${perfilCultivo.nombre} (${tareasCalculadas} tareas). Riesgo Zona: ${resultadoCredito.indiceRiesgoZona} (${resultadoCredito.puntajeViabilidad}/100). Crédito: ${fmtRD(resultadoCredito.montoSolicitadoRD)} con ${flujoCajaGracia.mesesGraciaAplicados} meses de gracia (${flujoCajaGracia.modalidad === "pago_al_corte" ? "Pago al Corte" : "Post-Gracia"}). Flujo Neto Final: ${fmtRD(flujoCajaGracia.flujoNetoFinalAcumuladoRD)} (DSCR ${resultadoCredito.coberturaDeudaDSCR}x · ${resultadoCredito.dictamenElegibilidad}).`
                      )
                    }
                    className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Guardar Cronograma en Mi Bitácora</span>
                  </button>

                  <button
                    onClick={() =>
                      descargarPerfilCreditoAgricolaPDF(
                        telemetria,
                        perfilCultivo,
                        savedState.nombreProductor,
                        savedState.nombreFinca,
                        resultadoNPK,
                        resultadoRiego,
                        resultadoRentabilidad,
                        resultadoCredito,
                        flujoCajaGracia,
                        resultadoAgroScore
                      )
                    }
                    className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-lg shadow-emerald-500/20"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Exportar Perfil Técnico + Agro-Score PDF</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              HERRAMIENTA E (MÓDULO 3): CALENDARIO FENOLÓGICO Y VENTANAS DE SIEMBRA VS. VEDA NACIONAL
              ================================================================= */}
          {activeTool === "calendario" && (
            <div className="space-y-5">
              {/* Encabezado y Semáforo Agrícola Dinámico */}
              <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs sm:text-sm font-bold text-slate-100 flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-emerald-400" />
                    <span>
                      Calendario Fenológico y Ventanas de Siembra vs. Veda
                      Nacional · {telemetria.provincia_nombre}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {evaluacionCalendario.zonaReglaNombre}
                  </p>
                </div>

                {/* Leyenda del Semáforo Agrícola */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span>Verde: Siembra Óptima</span>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <span>Amarillo: Cosecha</span>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-400" />
                    <span>Rojo: Veda Oficial</span>
                  </span>
                </div>
              </div>

              {/* Botones Rápidos para Inspeccionar Reglas Regionales de RD (Sur Veda Mosca Blanca, Cibao Doble Cosecha Arroz, Montaña Constanza) */}
              <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-slate-400 mr-1">
                  Probar Reglas Regionales RD:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const azua = PROVINCIAS_DOMINICANAS.find(
                      (p) => p.id === "azua"
                    );
                    if (azua) onSelectProvincia(azua);
                    setCultivoKey("Tomate");
                    setFechaSiembraISO("2026-07-15");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-[11px] font-semibold transition cursor-pointer"
                >
                  Sur / Azua (Veda Mosca Blanca Jun-Sep)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const sanJuan = PROVINCIAS_DOMINICANAS.find(
                      (p) => p.id === "san-juan"
                    );
                    if (sanJuan) onSelectProvincia(sanJuan);
                    setCultivoKey("Habichuela");
                    setFechaSiembraISO("2026-11-10");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-[11px] font-semibold transition cursor-pointer"
                >
                  San Juan (Habichuela Otoño-Invierno)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const duarte = PROVINCIAS_DOMINICANAS.find(
                      (p) => p.id === "duarte"
                    );
                    if (duarte) onSelectProvincia(duarte);
                    setCultivoKey("Arroz");
                    setFechaSiembraISO("2026-02-01");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[11px] font-semibold transition cursor-pointer"
                >
                  Cibao / Duarte (Arroz Doble Cosecha)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const laVega = PROVINCIAS_DOMINICANAS.find(
                      (p) => p.id === "la-vega"
                    );
                    if (laVega) onSelectProvincia(laVega);
                    setCultivoKey("Papa");
                    setFechaSiembraISO("2026-10-15");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 text-[11px] font-semibold transition cursor-pointer"
                >
                  Montaña / Constanza (Hortalizas Clima Templado)
                </button>
              </div>

              {/* Alerta Crítica de Veda Fitosanitaria Oficial si aplica en Región Sur/Suroeste */}
              {evaluacionCalendario.alertaVedaFinanciamiento && (
                <div className="bg-rose-950/60 border-2 border-rose-500/60 rounded-xl p-4 flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-rose-200">
                      Veda Fitosanitaria Oficial del Ministerio de Agricultura
                      (Junio - Septiembre · Control de Mosca Blanca)
                    </div>
                    <p className="text-xs text-rose-100/90 leading-relaxed">
                      {evaluacionCalendario.alertaVedaFinanciamiento}
                    </p>
                  </div>
                </div>
              )}

              {/* Selector de Fecha Tentativa de Siembra y Rubro Específico */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-950 border border-slate-800 rounded-xl p-4">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Fecha Tentativa de Siembra
                  </label>
                  <input
                    type="date"
                    value={fechaSiembraISO}
                    onChange={(e) => setFechaSiembraISO(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 text-emerald-300 font-mono font-bold text-xs rounded-lg px-3 py-2 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Verificación Hospederos Mosca Blanca (Región Sur)
                  </label>
                  <select
                    value={subtipoHospederoMoscaBlanca}
                    onChange={(e) =>
                      setSubtipoHospederoMoscaBlanca(e.target.value)
                    }
                    className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs font-semibold rounded-lg px-2.5 py-2 outline-none"
                  >
                    <option value="ninguno">
                      Usar cultivo principal seleccionado ({perfilCultivo.nombre})
                    </option>
                    <option value="aji">
                      Ajíes / Pimientos (Hospedero Mosca Blanca)
                    </option>
                    <option value="berenjena">
                      Berenjena (Hospedero Mosca Blanca)
                    </option>
                    <option value="melon">
                      Melón / Sandía (Cucurbitáceas en Veda Sur)
                    </option>
                  </select>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 flex flex-col justify-center">
                  <span className="text-[10.5px] text-slate-400">
                    Diagnóstico del Mes de Siembra Seleccionado:
                  </span>
                  <span
                    className={`text-xs font-bold mt-0.5 ${
                      evaluacionCalendario.mesActualEstado === "veda"
                        ? "text-rose-400"
                        : evaluacionCalendario.mesActualEstado === "optimo"
                        ? "text-emerald-400"
                        : "text-amber-400"
                    }`}
                  >
                    {evaluacionCalendario.mesActualMensaje}
                  </span>
                </div>
              </div>

              {/* Matriz Anual de 12 Meses (Semáforo Agrícola Interactivo + Índice Estacional Merca SD) */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-100">
                    Semáforo Anual de 12 Meses en {telemetria.provincia_nombre}{" "}
                    ({perfilCultivo.nombre})
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    Haz clic en cualquier mes para simular siembra
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                  {evaluacionCalendario.mesesCalendario.map((mes) => {
                    const esMesCosecha =
                      mes.mesIndex === evaluacionCalendario.mesCosechaIndex;
                    return (
                      <button
                        type="button"
                        key={mes.mesIndex}
                        onClick={() => {
                          const mm = String(mes.mesIndex + 1).padStart(2, "0");
                          setFechaSiembraISO(`2026-${mm}-15`);
                        }}
                        className={`text-left p-2.5 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
                          mes.estado === "veda"
                            ? "bg-rose-950/50 border-rose-500/50 hover:border-rose-400"
                            : mes.estado === "optimo"
                            ? "bg-emerald-950/35 border-emerald-500/40 hover:border-emerald-400"
                            : "bg-amber-950/30 border-amber-500/35 hover:border-amber-400"
                        } ${
                          esMesCosecha
                            ? "ring-2 ring-cyan-400 shadow-lg"
                            : ""
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-100 text-xs">
                              {mes.nombreLargo}
                            </span>
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                mes.estado === "veda"
                                  ? "bg-rose-400"
                                  : mes.estado === "optimo"
                                  ? "bg-emerald-400"
                                  : "bg-amber-400"
                              }`}
                            />
                          </div>
                          <div
                            className={`text-[10.5px] font-semibold mt-1 leading-snug ${
                              mes.estado === "veda"
                                ? "text-rose-300"
                                : mes.estado === "optimo"
                                ? "text-emerald-300"
                                : "text-amber-300"
                            }`}
                          >
                            {mes.etiqueta}
                          </div>
                        </div>

                        <div className="pt-2 mt-2 border-t border-white/10 flex items-center justify-between text-[10px] font-mono">
                          <span className="text-slate-400">Merca SD:</span>
                          <span className="text-slate-200 font-bold">
                            RD${" "}
                            {Math.round(
                              perfilCultivo.precio_merca_sd_rd *
                                mes.factorPrecioMercaSD
                            ).toLocaleString("es-DO")}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Proyección de Cosecha y Cruce con Precios Históricos de Merca Santo Domingo */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    Fecha Proyectada de Cosecha ({perfilCultivo.ciclo_meses}{" "}
                    meses)
                  </div>
                  <div className="text-base font-bold font-mono text-cyan-400 mt-1">
                    {evaluacionCalendario.fechaCosechaEstimadaStr}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Mes de salida al mercado:{" "}
                    <strong className="text-slate-200">
                      {evaluacionCalendario.mesCosechaNombre}
                    </strong>
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="text-[11px] text-slate-400">
                    Precio Histórico Proyectado en Merca SD (
                    {evaluacionCalendario.mesCosechaNombre})
                  </div>
                  <div className="text-lg font-bold font-mono text-amber-400 mt-1 tabular-nums">
                    {fmtRD(evaluacionCalendario.precioProyectadoMercaCosechaRD)}{" "}
                    <span className="text-xs font-normal text-slate-400">
                      / {perfilCultivo.unidad_comercial}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-emerald-400 mt-0.5">
                    Variación estacional:{" "}
                    {evaluacionCalendario.ventajaEstacionalPct >= 0 ? "+" : ""}
                    {evaluacionCalendario.ventajaEstacionalPct}% vs media anual
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
                  <div className="text-[11px] text-slate-300 leading-relaxed">
                    {evaluacionCalendario.recomendacionComercialMerca}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleGuardarCalculoEnBitacora(
                        `[Calendario Fenológico y Vedas - ${telemetria.provincia_nombre}]: Cultivo ${perfilCultivo.nombre}, Siembra ${fechaSiembraISO} -> Cosecha estimada ${evaluacionCalendario.fechaCosechaEstimadaStr}. Estado semáforo: ${evaluacionCalendario.mesActualEstado.toUpperCase()}. Precio proyectado Merca SD en ${evaluacionCalendario.mesCosechaNombre}: ${fmtRD(evaluacionCalendario.precioProyectadoMercaCosechaRD)}/${perfilCultivo.unidad_comercial}.`
                      )
                    }
                    className="mt-2 py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Guardar Ventana de Siembra en Bitácora</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              HERRAMIENTA F: VISOR VOLUMÉTRICO 3D DE RIESGO CLIMÁTICO
              (Se monta exclusivamente cuando activeTool === "mapa_riesgo_3d")
              ================================================================= */}
          {activeTool === "mapa_riesgo_3d" && (
            <Suspense
              fallback={
                <div className="w-full h-96 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col items-center justify-center gap-3 text-slate-300">
                  <div className="w-7 h-7 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
                  <span className="text-xs font-semibold">
                    Cargando Motor Volumétrico 3D Three.js bajo demanda...
                  </span>
                </div>
              }
            >
              <VisorVolumetricoRiesgo3D
                selectedProvincia={selectedProvincia}
                telemetriaActiva={telemetria}
                onSelectProvincia={onSelectProvincia}
                onEnviarRiesgoACredito={(
                  riesgoPct,
                  escenario,
                  horizonteMeses,
                  diagnostico
                ) => {
                  setRiesgoClimatico3DSincronizado({
                    porcentajeRiesgo: riesgoPct,
                    escenario,
                    horizonteMeses,
                    diagnostico,
                  });
                  setToastGuardado(
                    `Riesgo Climático 3D (${riesgoPct}% en ${selectedProvincia.nombre}) sincronizado con el Agro-Score y Evaluador de Crédito.`
                  );
                  setTimeout(() => setToastGuardado(null), 4500);
                  onSelectTool("credito");
                }}
              />
            </Suspense>
          )}

          {/* =================================================================
              HERRAMIENTA G: BENCHMARK DE COMPETITIVIDAD LATAM
              ================================================================= */}
          {activeTool === "benchmark_latam" && (
            <BenchmarkCompetitividadLatam
              telemetria={telemetria}
              perfilCultivo={perfilCultivo}
              cultivoKey={cultivoKey}
              onSelectCultivoKey={(k) => setCultivoKey(k)}
              onSelectProvincia={onSelectProvincia}
              rentabilidadRD={resultadoRentabilidad}
              tareasFinca={tareasCalculadas}
              riesgoVolumetricoSincronizadoPct={
                riesgoClimatico3DSincronizado?.porcentajeRiesgo ?? null
              }
              onGuardarEnBitacora={handleGuardarCalculoEnBitacora}
              onOpenAgenteConContexto={(msg) => {
                onClose();
                onOpenAgenteConContexto?.(msg);
              }}
            />
          )}
        </div>

        {/* Pie del Modal con conexión directa a Don AgroRD */}
        <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-400">
            Datos guardados automáticamente en memoria local (funciona en Modo
            Campo Offline sin señal).
          </span>

          {onOpenAgenteConContexto && (
            <button
              onClick={() => {
                onClose();
                onOpenAgenteConContexto(
                  `Estoy evaluando mi finca de ${tareasCalculadas} tareas de ${perfilCultivo.nombre} en ${telemetria.provincia_nombre}. El plan NPK indica ${resultadoNPK.sacos100LbFormulaTotales} sacos de ${resultadoNPK.formulaComercialSugerida}, riego de ${resultadoRiego.volumenTotalM3Dia} m³/día y margen neto estimado de ${fmtRD(resultadoRentabilidad.margenNetoTotalRD)} (Riesgo ${resultadoCredito.indiceRiesgoZona}). ¿Qué recomendaciones adicionales me das para optimizar mi solicitud de crédito agrícola?`
                );
              }}
              className="px-3.5 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Consultar este Plan con Don AgroRD</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
