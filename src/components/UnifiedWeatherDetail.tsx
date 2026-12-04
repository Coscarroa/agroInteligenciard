import React, { useEffect, useState, useMemo, useRef } from "react";
import { Provincia } from "../data/provincias";
import {
  TelemetriaProvinciaCompleta,
  calcularTelemetriaProvincialRealista,
  guardarSnapshotEnBitacora,
  descargarFichaAgroclimaticaPDF,
} from "../services/agroTelemetryService";
import {
  obtenerPerfilCultivo,
  calcularRentabilidadMercaSD,
  evaluarRiesgoYCreditoAgricola,
} from "../services/agroSuiteService";
import {
  VerticeParcelaGPS,
  ResultadoTrazabilidadParcelaEUDR,
  parsearArchivoParcelaGeoJSONoKML,
  descargarCertificadoGeorreferenciacionEUDR_PDF,
} from "../services/agroEstrategicoService";
import {
  Thermometer,
  Droplets,
  Wind,
  Sun,
  Mountain,
  Sprout,
  RefreshCw,
  Clock,
  ShieldAlert,
  ChevronDown,
  Bot,
  ChevronRight,
  CalendarDays,
  BookOpen,
  CheckCircle2,
  FileText,
  Landmark,
  ShieldCheck,
  Minimize2,
  Crosshair,
  Upload,
  QrCode,
  Trash2,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface UnifiedWeatherDetailProps {
  provincia: Provincia;
  telemetria?: TelemetriaProvinciaCompleta;
  onOpenAgenteConContexto?: (mensaje: string) => void;
  onOpenBitacora?: () => void;
  onOpenSimuladorCredito?: () => void;
  onOpenPlanificadorRiego?: () => void;
  isFloating?: boolean;
  isDrawingMode?: boolean;
  onStartDrawingParcel?: () => void;
  onLoadParcelVertices?: (vertices: VerticeParcelaGPS[]) => void;
  onClearParcel?: () => void;
  trazabilidadParcela?: ResultadoTrazabilidadParcelaEUDR | null;
}

type InspectorTab = "clima" | "riego" | "riesgo";

export const UnifiedWeatherDetail: React.FC<UnifiedWeatherDetailProps> = ({
  provincia,
  telemetria: externalTelemetria,
  onOpenAgenteConContexto,
  onOpenBitacora,
  onOpenSimuladorCredito,
  onOpenPlanificadorRiego,
  isFloating = false,
  isDrawingMode = false,
  onStartDrawingParcel,
  onLoadParcelVertices,
  onClearParcel,
  trazabilidadParcela,
}) => {
  const [internalData, setInternalData] =
    useState<TelemetriaProvinciaCompleta | null>(null);
  const [loading, setLoading] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<InspectorTab>("clima");
  const [snapshotGuardado, setSnapshotGuardado] = useState(false);
  const [rubroEUDR, setRubroEUDR] = useState<string>("Cacao Hispaniola (Exportación UE)");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const data = useMemo(
    () =>
      externalTelemetria ||
      internalData ||
      calcularTelemetriaProvincialRealista(provincia),
    [externalTelemetria, internalData, provincia]
  );

  // Evaluación rápida de Riesgo Agroclimático y Crédito para el Tab 3
  const evaluacionRapida = useMemo(() => {
    const cultivoPrincipal = obtenerPerfilCultivo(
      data.cultivos_principales[0] || "Plátano"
    );
    const tareasBase = 25;
    const rentabilidad = calcularRentabilidadMercaSD(
      data,
      cultivoPrincipal,
      tareasBase,
      cultivoPrincipal.costos_base_por_tarea_rd,
      "promedio"
    );
    const credito = evaluarRiesgoYCreditoAgricola(
      data,
      cultivoPrincipal,
      tareasBase,
      Math.round(rentabilidad.costoTotalFincaRD * 0.8),
      8.0,
      18,
      rentabilidad
    );
    return { cultivoPrincipal, rentabilidad, credito };
  }, [data]);

  const fetchTelemetria = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/telemetria/provincia/${provincia.id}`);
      if (res.ok) {
        const json = await res.json();
        setInternalData((prev) => ({
          ...(prev || calcularTelemetriaProvincialRealista(provincia)),
          ...json,
        }));
      }
    } catch {
      // Fallback determinista local activo
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSnapshotGuardado(false);
    if (!externalTelemetria) {
      setInternalData(calcularTelemetriaProvincialRealista(provincia));
      fetchTelemetria();
    }
  }, [provincia.id, externalTelemetria]);

  const historialRiego7Dias = data.historial_riego_7d;
  const promedioHidratacion7d = data.promedio_hidratacion_7d;

  const nivelAlerta = data.boletin_indomet.nivel_alerta;

  const estadoTexto =
    nivelAlerta === "Roja"
      ? "Alerta Roja · Lluvias Intensas"
      : nivelAlerta === "Amarilla"
      ? "Precaución · Vigilancia Activa"
      : "Condiciones Normales para el Campo";

  const handleGuardarEnBitacora = () => {
    guardarSnapshotEnBitacora(data);
    setSnapshotGuardado(true);
    setTimeout(() => {
      setSnapshotGuardado(false);
    }, 3500);
  };

  // MODO MINIMIZADO (PÍLDORA FLOTANTE COMPACTA CON PROVINCIA + TEMPERATURA)
  if (isFloating && isCollapsed) {
    return (
      <button
        type="button"
        onClick={() => setIsCollapsed(false)}
        className="agtech-glass hover:border-emerald-400/40 rounded-full px-4 py-2 shadow-2xl flex items-center gap-3 cursor-pointer spatial-transition group animate-spatial-in"
        title="Expandir Inspector de Provincia (Clima, Riego y Riesgo)"
      >
        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
            nivelAlerta === "Roja"
              ? "bg-rose-400 shadow-[0_0_8px_#fb7185]"
              : nivelAlerta === "Amarilla"
              ? "bg-amber-400 shadow-[0_0_8px_#fbbf24]"
              : "bg-emerald-400 shadow-[0_0_8px_#34d399]"
          }`}
        />
        <span className="text-xs font-bold text-slate-100 whitespace-nowrap">
          {data.provincia_nombre}
        </span>
        <span className="text-slate-500">·</span>
        <span className="text-xs font-mono font-bold text-amber-400 tabular-nums">
          {data.condiciones.temperatura_c}°C
        </span>
        <span className="text-slate-500 hidden sm:inline">·</span>
        <span className="text-[11px] font-mono text-emerald-400 hidden sm:inline tabular-nums">
          {data.agrometeorologia.humedad_suelo_porcentaje_campo}% suelo
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-400 transition-colors ml-0.5" />
      </button>
    );
  }

  return (
    <div
      className={`${
        isFloating
          ? "fixed inset-x-2.5 bottom-20 z-30 md:static md:w-92 lg:w-96 agtech-glass-elevated rounded-2xl shadow-2xl"
          : "w-full bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl"
      } text-slate-200 overflow-hidden spatial-transition animate-spatial-in`}
    >
      {/* Indicador de arrastre tipo Bottom Sheet para móviles */}
      {isFloating && (
        <div
          onClick={() => setIsCollapsed(true)}
          className="w-full pt-2 pb-0.5 flex justify-center md:hidden cursor-pointer"
        >
          <span className="w-10 h-1 rounded-full bg-white/20" />
        </div>
      )}

      {/* Cabecera del Inspector de Provincia */}
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                nivelAlerta === "Roja"
                  ? "bg-rose-400"
                  : nivelAlerta === "Amarilla"
                  ? "bg-amber-400"
                  : "bg-emerald-400"
              }`}
            />
            <h3 className="text-sm font-bold text-slate-100 truncate">
              {data.provincia_nombre}
            </h3>
            <span className="text-[11px] font-mono text-amber-300/90 shrink-0 tabular-nums">
              {data.elevacion_msnm} msnm
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate mt-0.5">
            {data.macro_region} · {data.suelo_predominante}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={fetchTelemetria}
            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-white/5 transition-colors cursor-pointer"
            title="Sincronizar telemetría en vivo"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
          </button>

          {isFloating && (
            <button
              type="button"
              onClick={() => setIsCollapsed(true)}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1 text-[11px]"
              title="Minimizar inspector a píldora flotante para despejar el mapa 3D"
            >
              <Minimize2 className="w-3 h-3 text-emerald-400" />
              <span className="hidden sm:inline">Minimizar</span>
            </button>
          )}
        </div>
      </div>

      {/* Navegación Interna por Pestañas (3 Tabs para evitar scroll infinito) */}
      <div className="px-3 pt-2.5 pb-2 border-b border-white/10 bg-slate-950/40">
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950/80 rounded-xl border border-white/10 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("clima")}
            className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer whitespace-nowrap truncate ${
              activeTab === "clima"
                ? "bg-emerald-500 text-slate-950 font-bold shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            1. Clima
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("riego")}
            className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer whitespace-nowrap truncate ${
              activeTab === "riego"
                ? "bg-cyan-400 text-slate-950 font-bold shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            2. Riego
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("riesgo")}
            className={`py-1.5 px-2 rounded-lg transition-all cursor-pointer whitespace-nowrap truncate ${
              activeTab === "riesgo"
                ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            3. Riesgo
          </button>
        </div>
      </div>

      {/* Cuerpo del Inspector según la Pestaña Activa */}
      <div
        className={`p-3.5 space-y-3 ${
          isFloating
            ? "max-h-[54vh] md:max-h-[calc(100vh-14.5rem)] overflow-y-auto no-scrollbar"
            : ""
        }`}
      >
        {/* ===================================================================
            TAB 1: RESUMEN Y CLIMA
            =================================================================== */}
        {activeTab === "clima" && (
          <div className="space-y-3 animate-spatial-in">
            {/* Estado Oficial INDOMET */}
            <div
              className={`px-3 py-2 rounded-xl border flex items-center gap-2.5 ${
                nivelAlerta === "Roja"
                  ? "bg-rose-500/15 border-rose-500/35 text-rose-300"
                  : nivelAlerta === "Amarilla"
                  ? "bg-amber-500/15 border-amber-500/35 text-amber-300"
                  : "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold truncate">
                  {estadoTexto}
                </div>
                {data.boletin_indomet.fenomeno && (
                  <div className="text-[10px] opacity-90 truncate">
                    {data.boletin_indomet.fenomeno}
                  </div>
                )}
              </div>
            </div>

            {/* Grid 2x2 de Variables Agroclimáticas */}
            <div className="grid grid-cols-2 gap-2.5">
              {/* Temperatura */}
              <div className="bg-slate-950/65 border border-white/10 p-2.5 rounded-xl">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-0.5">
                  <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                  <span>Temperatura</span>
                </div>
                <div className="text-lg font-bold font-mono text-slate-100 tabular-nums">
                  {data.condiciones.temperatura_c}°C
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums">
                  Sensación: {data.condiciones.sensacion_termica_c}°C
                </div>
              </div>

              {/* Humedad del Suelo */}
              <div className="bg-slate-950/65 border border-white/10 p-2.5 rounded-xl">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-0.5">
                  <Droplets className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Humedad Suelo</span>
                </div>
                <div className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
                  {data.agrometeorologia.humedad_suelo_porcentaje_campo}%
                </div>
                <div className="text-[10px] text-slate-400">
                  Capacidad de campo
                </div>
              </div>

              {/* Evaporación */}
              <div className="bg-slate-950/65 border border-white/10 p-2.5 rounded-xl">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-0.5">
                  <Sun className="w-3.5 h-3.5 text-yellow-400" />
                  <span>Evaporación</span>
                </div>
                <div className="text-lg font-bold font-mono text-yellow-300 tabular-nums">
                  {data.agrometeorologia.evapotranspiracion_fao_et0_mm} mm
                </div>
                <div className="text-[10px] text-slate-400">
                  Pérdida diaria ET₀
                </div>
              </div>

              {/* Viento */}
              <div className="bg-slate-950/65 border border-white/10 p-2.5 rounded-xl">
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mb-0.5">
                  <Wind className="w-3.5 h-3.5 text-sky-400" />
                  <span>Viento</span>
                </div>
                <div className="text-lg font-bold font-mono text-sky-300 tabular-nums">
                  {data.condiciones.velocidad_viento_kmh}{" "}
                  <span className="text-[11px] font-normal">km/h</span>
                </div>
                <div className="text-[10px] text-slate-400 tabular-nums">
                  Ráfagas: {data.condiciones.rafaga_viento_kmh} km/h
                </div>
              </div>
            </div>

            {/* Elevación y Suelo en texto limpio sin píldoras estáticas */}
            <div className="bg-slate-950/50 border border-white/10 px-3 py-2 rounded-xl flex items-center justify-between text-[11px] text-slate-300">
              <span className="flex items-center gap-1.5">
                <Mountain className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Elevación:</span>
                <strong className="font-mono text-slate-100 tabular-nums">
                  {data.elevacion_msnm} msnm
                </strong>
              </span>
              <span className="text-slate-600">·</span>
              <span className="truncate text-emerald-300">
                {data.suelo_predominante}
              </span>
            </div>

            {/* Botones Rápidos: "Guardar en Bitácora" y "Exportar Ficha" */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleGuardarEnBitacora}
                className="py-2 px-3 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 font-semibold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                title="Guardar instantánea actual en Mi Bitácora (localStorage)"
              >
                {snapshotGuardado ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">¡Guardado!</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">Guardar Bitácora</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => descargarFichaAgroclimaticaPDF(data)}
                className="py-2 px-3 bg-white/5 hover:bg-white/10 text-slate-100 border border-white/15 font-semibold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                title="Exportar Ficha Agroclimática PDF de la provincia activa"
              >
                <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="truncate">Exportar Ficha</span>
              </button>
            </div>

            {/* ===============================================================
                MÓDULO 2: TRAZABILIDAD DE PARCELA EN EL MAPA 3D (CUMPLIMIENTO EUDR / EXPORTACIÓN)
                =============================================================== */}
            {onStartDrawingParcel && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onStartDrawingParcel}
                    className={`flex-1 py-2 px-3 rounded-xl font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer border ${
                      isDrawingMode
                        ? "bg-cyan-500 text-slate-950 font-bold border-cyan-300 shadow-lg shadow-cyan-500/25"
                        : "bg-slate-950/70 hover:bg-white/10 text-cyan-300 border-cyan-500/35"
                    }`}
                    title="Delimitar polígono de finca en el Mapa 3D (1 Tarea = 628.86 m²) sin conflictos de clic"
                  >
                    <Crosshair className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {isDrawingMode
                        ? "Marcando Vértices en Mapa 3D..."
                        : "Delimitar mi Finca en el Mapa"}
                    </span>
                  </button>

                  {onLoadParcelVertices && (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".geojson,.json,.kml"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            try {
                              const txt = String(ev.target?.result || "");
                              const parsed = parsearArchivoParcelaGeoJSONoKML(
                                txt,
                                file.name
                              );
                              if (parsed.length >= 3) {
                                onLoadParcelVertices(parsed);
                              }
                            } catch {
                              // Ignorar archivo inválido
                            }
                          };
                          reader.readAsText(file);
                          e.target.value = "";
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="p-2 rounded-xl bg-slate-950/70 hover:bg-white/10 border border-white/15 text-slate-300 hover:text-emerald-300 transition cursor-pointer shrink-0"
                        title="Cargar polígono de parcela desde archivo .GeoJSON o .KML"
                      >
                        <Upload className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>

                {/* Ficha Compacta de Parcela Georreferenciada (cuando hay polígono trazado de >= 3 vértices) */}
                {trazabilidadParcela &&
                  trazabilidadParcela.vertices.length >= 3 && (
                    <div className="bg-slate-950/85 border border-emerald-500/35 rounded-xl p-3 space-y-2 animate-spatial-in">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <QrCode className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="text-[11px] font-bold text-slate-100 truncate">
                            Parcela EUDR ({trazabilidadParcela.vertices.length}{" "}
                            vértices GPS)
                          </span>
                        </div>
                        {onClearParcel && (
                          <button
                            type="button"
                            onClick={onClearParcel}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-400 transition cursor-pointer"
                            title="Limpiar polígono del mapa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 bg-slate-900/80 border border-white/10 rounded-lg p-2">
                        <div>
                          <div className="text-[10px] text-slate-400">
                            Área en Tareas RD
                          </div>
                          <div className="text-xs font-bold font-mono text-emerald-400 tabular-nums">
                            {trazabilidadParcela.areaTareasDominicanas} tareas
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">
                            Equivalencia SI
                          </div>
                          <div className="text-xs font-bold font-mono text-cyan-300 tabular-nums">
                            {trazabilidadParcela.areaHectareas} ha
                          </div>
                        </div>
                      </div>

                      {/* Validación Ambiental SINAP (Ministerio de Medio Ambiente) */}
                      <div
                        className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] leading-snug ${
                          trazabilidadParcela.cumpleEUDR
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                            : "bg-amber-500/15 border-amber-500/35 text-amber-300"
                        }`}
                      >
                        <strong className="block">
                          {trazabilidadParcela.cumpleEUDR
                            ? "✓ Sin Solapamiento SINAP / Medio Ambiente:"
                            : "⚠ Proximidad a Área Protegida:"}
                        </strong>
                        <span className="text-slate-300">
                          Ref: {trazabilidadParcela.areaProtegidaMasCercana}
                        </span>
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-400 mb-0.5">
                          Rubro para Certificado de Exportación (EUDR)
                        </label>
                        <select
                          value={rubroEUDR}
                          onChange={(e) => setRubroEUDR(e.target.value)}
                          className="w-full bg-slate-900 border border-white/15 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-200 outline-none"
                        >
                          <option value="Cacao Hispaniola (Exportación UE)">
                            Cacao Hispaniola / Sánchez (Exportación UE)
                          </option>
                          <option value="Café de Altura (Cibao / Barahona)">
                            Café de Altura (Trazabilidad Exportación)
                          </option>
                          <option value="Banano Orgánico (Línea Noroeste / Sur)">
                            Banano Orgánico (GlobalGAP / EUDR)
                          </option>
                          <option value="Aguacate Hass / Semil 34">
                            Aguacate de Exportación
                          </option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          guardarSnapshotEnBitacora(
                            data,
                            `[Trazabilidad Parcela EUDR ${trazabilidadParcela.folioCertificado}]: ${trazabilidadParcela.areaTareasDominicanas} tareas (${trazabilidadParcela.areaHectareas} ha) con ${trazabilidadParcela.vertices.length} vértices GPS. Rubro: ${rubroEUDR}. ${trazabilidadParcela.estadoAmbientalSINAP}`
                          );
                          descargarCertificadoGeorreferenciacionEUDR_PDF(
                            data,
                            trazabilidadParcela,
                            rubroEUDR,
                            "Productor Exportador RD",
                            `Finca ${data.provincia_nombre}`
                          );
                        }}
                        className="w-full py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Certificado Georreferenciación PDF + QR
                        </span>
                      </button>
                    </div>
                  )}
              </div>
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 2: RIEGO Y CULTIVOS
            =================================================================== */}
        {activeTab === "riego" && (
          <div className="space-y-3 animate-spatial-in">
            {/* Gráfico Compacto de Historial de 7 Días */}
            <div className="bg-slate-950/65 border border-white/10 p-3 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-[11px] font-bold text-slate-200">
                    Historial de Riego (7 Días)
                  </span>
                </div>
                <span className="text-[10px] font-mono text-emerald-400 tabular-nums">
                  Prom: {promedioHidratacion7d}%
                </span>
              </div>

              <div className="h-28 w-full pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={historialRiego7Dias}
                    margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="#1e293b"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="dia"
                      tick={{ fill: "#94a3b8", fontSize: 10 }}
                      axisLine={{ stroke: "#334155" }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[20, 100]}
                      tick={{ fill: "#94a3b8", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      unit="%"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "rgba(15, 23, 42, 0.96)",
                        borderColor: "rgba(255, 255, 255, 0.14)",
                        borderRadius: "0.75rem",
                        fontSize: "11px",
                        color: "#f1f5f9",
                      }}
                      formatter={(value: any) => [
                        `${value}%`,
                        "Hidratación Suelo",
                      ]}
                      labelFormatter={(label: any, payload: any) => {
                        const fecha = payload?.[0]?.payload?.fecha;
                        return fecha ? `${label} (${fecha})` : label;
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="hidratacion_pct"
                      stroke="#34d399"
                      strokeWidth={2.5}
                      dot={{
                        r: 3,
                        fill: "#0f172a",
                        stroke: "#34d399",
                        strokeWidth: 2,
                      }}
                      activeDot={{
                        r: 5,
                        fill: "#34d399",
                        stroke: "#0f172a",
                        strokeWidth: 2,
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Horario Recomendado por Tarea */}
            <div className="bg-slate-950/65 border border-white/10 p-3 rounded-xl space-y-1.5">
              <div className="flex items-center gap-1.5 text-emerald-400">
                <Clock className="w-3.5 h-3.5" />
                <span className="text-[11px] font-bold">
                  Horario Recomendado por Tarea (628.86 m²)
                </span>
              </div>
              <p className="text-xs text-slate-100 font-medium leading-relaxed">
                {data.agrometeorologia.ventana_riego_optima}
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {data.agrometeorologia.diagnostico_estres}
              </p>
            </div>

            {/* Cultivos Predominantes */}
            <div className="bg-slate-950/65 border border-white/10 p-3 rounded-xl space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Sprout className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  Cultivos predominantes en {data.provincia_nombre}:
                </span>
              </div>
              <div className="text-xs font-semibold text-emerald-300">
                {data.cultivos_principales.join(" · ")}
              </div>
            </div>

            {onOpenPlanificadorRiego && (
              <button
                type="button"
                onClick={onOpenPlanificadorRiego}
                className="w-full py-2 px-3.5 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 font-semibold text-xs rounded-xl transition flex items-center justify-between cursor-pointer"
              >
                <span>Abrir Planificador de Riego (m³ y L/min)</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        )}

        {/* ===================================================================
            TAB 3: RIESGO Y CRÉDITO
            =================================================================== */}
        {activeTab === "riesgo" && (
          <div className="space-y-3 animate-spatial-in">
            {/* Tarjeta de Índice de Riesgo de la Provincia */}
            <div className="bg-slate-950/65 border border-white/10 p-3.5 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Índice de Riesgo Agroclimático
                </span>
                <span className="text-[11px] font-mono text-slate-300 tabular-nums">
                  Score: {evaluacionRapida.credito.puntajeViabilidad}/100
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span
                  className={`text-lg font-bold font-mono ${
                    evaluacionRapida.credito.indiceRiesgoZona === "Bajo"
                      ? "text-emerald-400"
                      : evaluacionRapida.credito.indiceRiesgoZona === "Moderado"
                      ? "text-amber-400"
                      : "text-rose-400"
                  }`}
                >
                  Riesgo {evaluacionRapida.credito.indiceRiesgoZona}
                </span>
                <span className="text-xs font-mono text-emerald-300 tabular-nums">
                  DSCR {evaluacionRapida.credito.coberturaDeudaDSCR}x
                </span>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">
                  {evaluacionRapida.credito.dictamenElegibilidad}
                </span>
              </div>
            </div>

            {/* Resumen Financiero Rápido por Tarea (Merca SD) */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-slate-950/65 border border-white/10 p-2.5 rounded-xl">
                <div className="text-[10.5px] text-slate-400">
                  Rubro Base ({data.provincia_nombre})
                </div>
                <div className="text-xs font-bold text-slate-100 mt-0.5 truncate">
                  {evaluacionRapida.cultivoPrincipal.nombre}
                </div>
                <div className="text-[10.5px] font-mono text-amber-400 mt-0.5 tabular-nums">
                  ROI est: {evaluacionRapida.rentabilidad.rentabilidadRoiPct}%
                </div>
              </div>

              <div className="bg-slate-950/65 border border-white/10 p-2.5 rounded-xl">
                <div className="text-[10.5px] text-slate-400">
                  Margen Neto / Tarea
                </div>
                <div className="text-xs font-bold font-mono text-emerald-400 mt-0.5 tabular-nums">
                  RD${" "}
                  {Math.round(
                    evaluacionRapida.rentabilidad.margenNetoPorTareaRD
                  ).toLocaleString("es-DO")}
                </div>
                <div className="text-[10.5px] text-slate-400 mt-0.5">
                  Ref. Merca SD
                </div>
              </div>
            </div>

            {/* Botón directo al Simulador de Crédito Completo */}
            {onOpenSimuladorCredito && (
              <button
                type="button"
                onClick={onOpenSimuladorCredito}
                className="w-full py-2.5 px-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl transition flex items-center justify-between cursor-pointer shadow-lg shadow-emerald-500/20"
              >
                <div className="flex items-center gap-2">
                  <Landmark className="w-4 h-4 shrink-0" />
                  <span>Abrir Simulador de Crédito Completo</span>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            )}

            {/* Botón directo a Don AgroRD */}
            {onOpenAgenteConContexto && (
              <button
                type="button"
                onClick={() =>
                  onOpenAgenteConContexto(
                    `Evalúa el riesgo agroclimático y crediticio para sembrar ${evaluacionRapida.cultivoPrincipal.nombre} en ${data.provincia_nombre} (${data.elevacion_msnm} msnm, humedad suelo ${data.agrometeorologia.humedad_suelo_porcentaje_campo}%, riesgo ${evaluacionRapida.credito.indiceRiesgoZona}). ¿Qué recomendaciones me das para presentar al Banco Agrícola?`
                  )
                }
                className="w-full py-2 px-3.5 bg-white/5 hover:bg-white/10 text-amber-300 border border-white/15 font-semibold text-xs rounded-xl transition flex items-center justify-between cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 shrink-0" />
                  <span>Consultar Plan con Don AgroRD</span>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
