import React, { useMemo, useState } from "react";
import {
  TelemetriaProvinciaCompleta,
  guardarSnapshotEnBitacora,
} from "../services/agroTelemetryService";
import {
  generarAlertasFitosanitariasProvincia,
  AlertaFitosanitaria,
} from "../services/agroSuiteService";
import { Provincia, PROVINCIAS_DOMINICANAS } from "../data/provincias";
import { MonitorCiclonesAgrodosa } from "./MonitorCiclonesAgrodosa";
import {
  ShieldAlert,
  Bug,
  Droplets,
  Thermometer,
  Sun,
  Wind,
  Sprout,
  BookOpen,
  Bot,
  CheckCircle2,
  FlaskConical,
  MapPin,
  CloudLightning,
} from "lucide-react";

interface CentroAlertasFitosanitariasProps {
  telemetria: TelemetriaProvinciaCompleta;
  onSelectProvincia?: (p: Provincia) => void;
  onOpenAgenteConContexto?: (mensaje: string) => void;
  onOpenCalculadoraNPK?: () => void;
  initialTab?: "fitosanitaria" | "ciclones_agrodosa";
}

const ZONAS_COMPARACION_FITOSANITARIA = [
  { id: "duarte", etiqueta: "Duarte (Cálido/Húmedo · Cacao/Arroz)" },
  { id: "la-vega", etiqueta: "La Vega (Húmedo · Plátano/Hortícola)" },
  { id: "valverde", etiqueta: "Valverde (Seco/Alta Evap. · Banano)" },
  { id: "azua", etiqueta: "Azua (Semiárido · Tomate/Plátano)" },
];

export const CentroAlertasFitosanitarias: React.FC<
  CentroAlertasFitosanitariasProps
> = ({
  telemetria,
  onSelectProvincia,
  onOpenAgenteConContexto,
  onOpenCalculadoraNPK,
  initialTab = "fitosanitaria",
}) => {
  const [activeAlertTab, setActiveAlertTab] = useState<
    "fitosanitaria" | "ciclones_agrodosa"
  >(initialTab);

  React.useEffect(() => {
    setActiveAlertTab(initialTab);
  }, [initialTab]);

  const alertas = useMemo(
    () => generarAlertasFitosanitariasProvincia(telemetria),
    [telemetria]
  );

  const [guardadaId, setGuardadaId] = useState<string | null>(null);

  const handleGuardarAlerta = (alerta: AlertaFitosanitaria) => {
    guardarSnapshotEnBitacora(
      telemetria,
      `[Alerta Fitosanitaria - ${alerta.nombreComun} (Riesgo ${alerta.nivelRiesgo})]: Cultivos: ${alerta.cultivosAfectados.join(", ")}. Protocolo: ${alerta.protocoloControlPorTarea}`
    );
    setGuardadaId(alerta.id);
    setTimeout(() => {
      setGuardadaId((prev) => (prev === alerta.id ? null : prev));
    }, 3500);
  };

  const esClimaHumedo =
    telemetria.agrometeorologia.humedad_suelo_porcentaje_campo >= 70;
  const esClimaSeco =
    telemetria.agrometeorologia.humedad_suelo_porcentaje_campo < 60 ||
    telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm >= 4.4;

  return (
    <div className="space-y-4">
      {/* Selector de Pestañas Internas del Modal de Alertas INDOMET */}
      <div className="bg-slate-950/85 border border-slate-800 rounded-2xl p-1.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveAlertTab("fitosanitaria")}
          className={`flex-1 min-w-[230px] py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer border ${
            activeAlertTab === "fitosanitaria"
              ? "bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-md"
              : "bg-slate-900/60 text-slate-400 border-transparent hover:text-slate-100"
          }`}
        >
          <Bug className="w-4 h-4 text-amber-400 shrink-0" />
          <span>1. Vigilancia Fitosanitaria y Plagas (INDOMET)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveAlertTab("ciclones_agrodosa")}
          className={`flex-1 min-w-[240px] py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer border ${
            activeAlertTab === "ciclones_agrodosa"
              ? "bg-sky-500/20 text-sky-300 border-sky-500/40 shadow-md"
              : "bg-slate-900/60 text-slate-400 border-transparent hover:text-slate-100"
          }`}
        >
          <CloudLightning className="w-4 h-4 text-sky-400 shrink-0" />
          <span>2. Seguros y Siniestros (AGRODOSA · Ciclones 48h)</span>
        </button>
      </div>

      {activeAlertTab === "ciclones_agrodosa" ? (
        <MonitorCiclonesAgrodosa
          telemetria={telemetria}
          onSelectProvincia={onSelectProvincia}
          onOpenAgenteConContexto={onOpenAgenteConContexto}
        />
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl text-xs text-slate-200">
          {/* Cabecera del Centro de Alertas Fitosanitarias */}
          <div className="px-6 py-4 bg-slate-950/85 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                <Bug className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-bold text-slate-100">
                    Centro de Alertas Fitosanitarias y Prevención de Plagas •{" "}
                    {telemetria.provincia_nombre}
                  </h2>
                  <span className="text-[11px] font-mono text-emerald-400">
                    {telemetria.macro_region} · {telemetria.elevacion_msnm} msnm
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Vigilancia epidemiológica calculada dinámicamente según humedad
                  del suelo, temperatura y evaporación de la provincia activa.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl">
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
              <span className="flex items-center gap-1 text-cyan-400">
                <Wind className="w-3.5 h-3.5" />
                {telemetria.condiciones.velocidad_viento_kmh} km/h
              </span>
            </div>
          </div>

      {/* Botones Rápidos de Zonas Agroclimáticas Contrastantes (Húmedas vs. Secas) */}
      {onSelectProvincia && (
        <div className="px-6 py-2.5 bg-slate-950/70 border-b border-slate-800/80 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1 mr-1">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <span>Inspección Rápida por Microclima:</span>
          </span>
          {ZONAS_COMPARACION_FITOSANITARIA.map((z) => {
            const isActiva = telemetria.provincia_id === z.id;
            return (
              <button
                key={z.id}
                onClick={() => {
                  const found = PROVINCIAS_DOMINICANAS.find(
                    (p) => p.id === z.id
                  );
                  if (found) onSelectProvincia(found);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer border ${
                  isActiva
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    : "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white"
                }`}
              >
                {z.etiqueta}
              </button>
            );
          })}
        </div>
      )}

      {/* Resumen Epidemiológico de la Zona */}
      <div className="px-6 py-3.5 bg-slate-950/40 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <ShieldAlert
            className={`w-4 h-4 shrink-0 ${
              esClimaHumedo
                ? "text-amber-400"
                : esClimaSeco
                ? "text-rose-400"
                : "text-emerald-400"
            }`}
          />
          <span className="text-slate-200">
            <strong>Condición Fitosanitaria Predominante:</strong>{" "}
            {esClimaHumedo
              ? `Alta humedad (${telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%) y ambiente cálido (${telemetria.condiciones.temperatura_c}°C): Vigilancia prioritaria de Hongos Foliares (Sigatoka Negra, Moniliasis y Piricularia).`
              : esClimaSeco
              ? `Clima cálido y seco con alta evaporación (${telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm} mm/día): Vigilancia prioritaria de Insectos Vectores y Ácaros (Mosca Blanca y Arañita Roja).`
              : `Humedad moderada (${telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%): Condiciones favorables para control preventivo biológico por Tarea (628.86 m²).`}
          </span>
        </div>

        {onOpenCalculadoraNPK && (
          <button
            onClick={onOpenCalculadoraNPK}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Ver Nutrición NPK de Defensa</span>
          </button>
        )}
      </div>

      {/* Tarjetas de Alertas Fitosanitarias Activas en la Provincia */}
      <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {alertas.map((alerta) => (
          <div
            key={alerta.id}
            className="bg-slate-950/85 border border-slate-800 hover:border-slate-700 rounded-xl p-5 flex flex-col justify-between space-y-4 transition shadow-md"
          >
            <div className="space-y-3">
              {/* Encabezado de la Plaga o Enfermedad */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    {alerta.nombreComun}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-400 italic mt-0.5">
                    Agente causal: {alerta.agenteCausal}
                  </p>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border shrink-0 ${
                    alerta.nivelRiesgo === "Alto"
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                      : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                  }`}
                >
                  Riesgo {alerta.nivelRiesgo}
                </span>
              </div>

              {/* Cultivos susceptibles */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-400 flex items-center gap-1 mr-1">
                  <Sprout className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Cultivos en vigilancia:</span>
                </span>
                {alerta.cultivosAfectados.map((cult, idx) => (
                  <span
                    key={idx}
                    className="text-emerald-300 font-semibold bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded"
                  >
                    {cult}
                  </span>
                ))}
              </div>

              {/* Factor climático disparador y síntomas */}
              <div className="space-y-2 text-xs">
                <div className="bg-slate-900/80 border border-slate-800/80 p-3 rounded-lg">
                  <strong className="text-amber-300 block mb-0.5">
                    Disparador Climático en {telemetria.provincia_nombre}:
                  </strong>
                  <span className="text-slate-300 leading-relaxed">
                    {alerta.condicionDisparadora}
                  </span>
                </div>

                <div className="text-slate-300">
                  <strong className="text-slate-200">
                    Síntomas en campo:{" "}
                  </strong>
                  {alerta.sintomasClave}
                </div>
              </div>

              {/* Protocolo de Control por Tarea (628.86 m²) */}
              <div className="bg-emerald-950/30 border border-emerald-800/40 p-3 rounded-lg space-y-1">
                <div className="text-[11px] font-bold text-emerald-300">
                  Protocolo Preventivo por Tarea Dominicana (628.86 m²):
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {alerta.protocoloControlPorTarea}
                </p>
                <div className="text-[11px] font-mono text-emerald-400 pt-0.5">
                  Insumo sugerido: {alerta.productoOrganicoRecomendado}
                </div>
              </div>
            </div>

            {/* Botones de Acción */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <button
                onClick={() => handleGuardarAlerta(alerta)}
                className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-slate-700 rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                {guardadaId === alerta.id ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Guardada en Mi Bitácora</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Guardar en Mi Bitácora</span>
                  </>
                )}
              </button>

              {onOpenAgenteConContexto && (
                <button
                  onClick={() =>
                    onOpenAgenteConContexto(
                      `En ${telemetria.provincia_nombre} (${telemetria.condiciones.temperatura_c}°C, humedad suelo ${telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%, evaporación ${telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm} mm/día) tenemos alerta preventiva de ${alerta.nombreComun} para ${alerta.cultivosAfectados.join(", ")}. ¿Cuál es el cronograma exacto de aplicación por tarea que recomiendas?`
                    )
                  }
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-semibold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>Pedir Receta a Don AgroRD</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
        </div>
      )}
    </div>
  );
};
