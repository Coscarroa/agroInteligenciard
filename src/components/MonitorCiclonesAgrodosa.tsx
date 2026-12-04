import React, { useState, useMemo, useEffect } from "react";
import { Provincia, PROVINCIAS_DOMINICANAS } from "../data/provincias";
import {
  TelemetriaProvinciaCompleta,
  guardarSnapshotEnBitacora,
} from "../services/agroTelemetryService";
import {
  CATALOGO_CULTIVOS_RD,
  obtenerPerfilCultivo,
} from "../services/agroSuiteService";
import {
  TipoFenomenoCiclones,
  evaluarRiesgoCiclonYSeguroAgrodosa,
  descargarPreNotificacionAgrodosaPDF,
  obtenerUmbralCriticoDefectoCultivo,
} from "../services/agroEstrategicoService";
import {
  CloudLightning,
  CloudRain,
  Wind,
  ShieldAlert,
  FileText,
  BookOpen,
  CheckCircle2,
  MapPin,
  Bot,
  AlertTriangle,
  ShieldCheck,
  Radio,
  RotateCcw,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";

interface MonitorCiclonesAgrodosaProps {
  telemetria: TelemetriaProvinciaCompleta;
  onSelectProvincia?: (p: Provincia) => void;
  onOpenAgenteConContexto?: (mensaje: string) => void;
}

export const MonitorCiclonesAgrodosa: React.FC<MonitorCiclonesAgrodosaProps> = ({
  telemetria,
  onSelectProvincia,
  onOpenAgenteConContexto,
}) => {
  const [cultivoKey, setCultivoKey] = useState<string>(() => {
    const perf = obtenerPerfilCultivo(
      telemetria.cultivos_principales[0] || "Plátano"
    );
    const entry = Object.entries(CATALOGO_CULTIVOS_RD).find(
      ([, v]) => v.id === perf.id
    );
    return entry ? entry[0] : "Plátano";
  });

  const perfilCultivo = useMemo(
    () =>
      CATALOGO_CULTIVOS_RD[cultivoKey] ||
      obtenerPerfilCultivo(telemetria.cultivos_principales[0] || "Plátano"),
    [cultivoKey, telemetria]
  );

  const umbralTecnicoCultivo = useMemo(
    () => obtenerUmbralCriticoDefectoCultivo(perfilCultivo.id),
    [perfilCultivo.id]
  );

  const [umbralLluvia48hMm, setUmbralLluvia48hMm] = useState<number>(() =>
    obtenerUmbralCriticoDefectoCultivo(
      obtenerPerfilCultivo(telemetria.cultivos_principales[0] || "Plátano").id
    )
  );

  useEffect(() => {
    const perf = obtenerPerfilCultivo(
      telemetria.cultivos_principales[0] || "Plátano"
    );
    const entry = Object.entries(CATALOGO_CULTIVOS_RD).find(
      ([, v]) => v.id === perf.id
    );
    if (entry) {
      setCultivoKey(entry[0]);
      setUmbralLluvia48hMm(obtenerUmbralCriticoDefectoCultivo(entry[1].id));
    }
  }, [telemetria.provincia_id]);

  const handleCultivoChange = (newKey: string) => {
    setCultivoKey(newKey);
    const cult = CATALOGO_CULTIVOS_RD[newKey];
    if (cult) {
      setUmbralLluvia48hMm(obtenerUmbralCriticoDefectoCultivo(cult.id));
    }
  };

  const [tareasSembradas, setTareasSembradas] = useState<number>(35);
  const [modoFenomeno, setModoFenomeno] = useState<TipoFenomenoCiclones>(
    "Vaguada_Prefrontal_Activa"
  );
  const [nombreProductor, setNombreProductor] = useState<string>(
    "Productor Asegurado RD"
  );
  const [cedulaProductor, setCedulaProductor] =
    useState<string>("047-0192834-5");
  const [numeroPoliza, setNumeroPoliza] = useState<string>(
    `AGRO-${telemetria.codigo_iso}-2026`
  );
  const [guardadoBitacora, setGuardadoBitacora] = useState<boolean>(false);

  useEffect(() => {
    setNumeroPoliza(`AGRO-${telemetria.codigo_iso}-2026`);
  }, [telemetria.codigo_iso]);

  const evaluacion = useMemo(
    () =>
      evaluarRiesgoCiclonYSeguroAgrodosa(
        telemetria,
        perfilCultivo,
        tareasSembradas,
        modoFenomeno,
        umbralLluvia48hMm
      ),
    [telemetria, perfilCultivo, tareasSembradas, modoFenomeno, umbralLluvia48hMm]
  );

  const fmtRD = (val: number) =>
    `RD$ ${Math.round(val).toLocaleString("es-DO")}`;

  const handleGuardarBitacora = () => {
    guardarSnapshotEnBitacora(
      telemetria,
      `[Seguros y Siniestros AGRODOSA (${evaluacion.codigoPreNotificacion})]: Fenómeno: ${evaluacion.fenomenoNombre}. Lluvia 48h: ${evaluacion.lluviaProyectada48hMm} mm (Umbral ${perfilCultivo.nombre}: ${evaluacion.umbralCriticoCultivoMm} mm). Ráfagas: ${evaluacion.rafagaMaximaProyectadaKmh} km/h. Daño potencial en ${tareasSembradas} tareas: ${fmtRD(evaluacion.danoPotencialEstimadoRD)} · Indemnización estimada AGRODOSA: ${fmtRD(evaluacion.indemnizacionEstimadaAgrodosaRD)}.`
    );
    setGuardadoBitacora(true);
    setTimeout(() => setGuardadoBitacora(false), 3500);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl text-xs text-slate-200 space-y-5 p-5">
      {/* Cabecera de Seguros y Siniestros (AGRODOSA) */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-500/35 text-sky-400">
            <CloudLightning className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-slate-100">
                Seguros y Siniestros (AGRODOSA) · Monitor de Ciclones y Vaguadas
                en {telemetria.provincia_nombre}
              </h3>
              <span
                className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border ${
                  evaluacion.superaUmbralCritico
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                }`}
              >
                {evaluacion.superaUmbralCritico
                  ? "Umbral Crítico Superado · Elegible Pre-Siniestro"
                  : "Dentro de Umbral de Tolerancia"}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Cálculo de daño potencial en RD$ según cultivo, área en tareas
              dominicanas (628.86 m²) y umbral de lluvia crítica en 48h.
            </p>
          </div>
        </div>

        {/* Selector rápido de provincia si se desea comparar riesgo ciclónico */}
        {onSelectProvincia && (
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <select
              value={telemetria.provincia_id}
              onChange={(e) => {
                const found = PROVINCIAS_DOMINICANAS.find(
                  (p) => p.id === e.target.value
                );
                if (found) onSelectProvincia(found);
              }}
              className="bg-transparent text-slate-100 text-xs font-semibold outline-none cursor-pointer"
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
        )}
      </div>

      {/* Controles de Cultivo, Área en Tareas, Umbral de Lluvia Crítica 48h y Escenario */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-950/80 border border-slate-800 rounded-xl p-4">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            1. Cultivo Seleccionado ({telemetria.provincia_nombre})
          </label>
          <select
            value={cultivoKey}
            onChange={(e) => handleCultivoChange(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 text-slate-100 font-semibold text-xs rounded-lg px-2.5 py-2 outline-none"
          >
            {Object.entries(CATALOGO_CULTIVOS_RD).map(([key, item]) => (
              <option key={key} value={key}>
                {item.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            2. Área en Tareas (628.86 m²)
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={tareasSembradas}
            onChange={(e) =>
              setTareasSembradas(Math.max(1, parseFloat(e.target.value) || 1))
            }
            className="w-full bg-slate-900 border border-slate-700 text-emerald-400 font-mono font-bold text-xs rounded-lg px-3 py-2 outline-none"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-[11px] text-slate-400">
              3. Umbral Lluvia Crítica 48h (mm)
            </label>
            {umbralLluvia48hMm !== umbralTecnicoCultivo && (
              <button
                type="button"
                onClick={() => setUmbralLluvia48hMm(umbralTecnicoCultivo)}
                className="text-[10px] text-sky-400 hover:text-sky-300 flex items-center gap-0.5 cursor-pointer"
                title={`Restaurar umbral técnico de ${perfilCultivo.nombre} (${umbralTecnicoCultivo} mm)`}
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>{umbralTecnicoCultivo} mm</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min="25"
              max="350"
              step="5"
              value={umbralLluvia48hMm}
              onChange={(e) =>
                setUmbralLluvia48hMm(
                  Math.max(25, Math.min(350, parseFloat(e.target.value) || 75))
                )
              }
              className="w-full bg-slate-900 border border-rose-500/40 text-rose-300 font-mono font-bold text-xs rounded-lg px-2.5 py-2 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            4. Sistema Atmosférico en Radar (48h)
          </label>
          <select
            value={modoFenomeno}
            onChange={(e) =>
              setModoFenomeno(e.target.value as TipoFenomenoCiclones)
            }
            className="w-full bg-slate-900 border border-slate-700 text-sky-300 font-semibold text-xs rounded-lg px-2.5 py-2 outline-none"
          >
            <option value="Segun_Boletin_INDOMET">
              Boletín INDOMET Actual ({telemetria.boletin_indomet.nivel_alerta})
            </option>
            <option value="Vaguada_Prefrontal_Activa">
              Vaguada Pre-Frontal Estacionaria (Lluvias 48h)
            </option>
            <option value="Onda_Tropical_Fuerte">
              Onda Tropical Activa + Disturbio Caribe
            </option>
            <option value="Tormenta_Tropical_Caribe">
              Alerta Ciclónica: Tormenta Tropical Directa
            </option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] text-slate-400 mb-1">
            5. Productor Asegurado (AGRODOSA)
          </label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={nombreProductor}
              onChange={(e) => setNombreProductor(e.target.value)}
              placeholder="Nombre del productor"
              className="w-full bg-slate-900 border border-slate-700 text-slate-100 text-xs rounded-lg px-2.5 py-2 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Radar Visual de Trayectoria de Vaguada/Tormenta y Curva de Lluvia Crítica 48 Horas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Gráfica de Acumulado Pluvial 48h vs. Umbral Crítico del Cultivo */}
        <div className="lg:col-span-2 bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-sky-400 animate-pulse" />
              <span className="font-bold text-slate-100 text-xs">
                Trayectoria Pluvial 48 Horas vs. Umbral Crítico de{" "}
                {perfilCultivo.nombre}
              </span>
            </div>
            <span className="text-[11px] font-mono text-amber-300">
              Umbral crítico: {evaluacion.umbralCriticoCultivoMm} mm / 48h
            </span>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={evaluacion.trayectoria48h}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="rainGrad48h" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#1e293b"
                  vertical={false}
                />
                <XAxis
                  dataKey="hora"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#334155" }}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  unit=" mm"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(15, 23, 42, 0.96)",
                    borderColor: "rgba(56, 189, 248, 0.35)",
                    borderRadius: "0.75rem",
                    fontSize: "11px",
                    color: "#f1f5f9",
                  }}
                  formatter={(value: any, name: any) => {
                    if (name === "lluviaAcumuladaMm") {
                      return [`${value} mm`, "Lluvia Acumulada 48h"];
                    }
                    return [`${value} km/h`, "Ráfagas de Viento"];
                  }}
                />
                <ReferenceLine
                  y={evaluacion.umbralCriticoCultivoMm}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                  label={{
                    value: `Umbral Siniestro (${evaluacion.umbralCriticoCultivoMm} mm)`,
                    fill: "#fda4af",
                    fontSize: 10,
                    position: "insideTopRight",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="lluviaAcumuladaMm"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#rainGrad48h)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="text-[11px] text-slate-300 bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2 flex items-start gap-2">
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                evaluacion.superaUmbralCritico
                  ? "text-rose-400"
                  : "text-amber-400"
              }`}
            />
            <span>{evaluacion.causaClimaticaPrincipal}</span>
          </div>
        </div>

        {/* Tarjeta de Parámetros del Sistema Meteorológico y Póliza */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-sky-300">
              Telemetría de Impacto en {telemetria.provincia_nombre}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-400">
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                <span>Lluvia Proyectada (48h)</span>
              </span>
              <span
                className={`font-mono font-bold text-sm ${
                  evaluacion.superaUmbralCritico
                    ? "text-rose-400"
                    : "text-sky-300"
                }`}
              >
                {evaluacion.lluviaProyectada48hMm} mm
              </span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Wind className="w-3.5 h-3.5 text-cyan-400" />
                <span>Ráfagas Máximas</span>
              </span>
              <span className="font-mono font-bold text-sm text-cyan-300">
                {evaluacion.rafagaMaximaProyectadaKmh} km/h
              </span>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between">
              <span className="text-slate-400">Afectación Física Estimada</span>
              <span className="font-mono font-bold text-sm text-amber-400">
                {evaluacion.porcentajeAfectacionEstimado}% del lote
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">
                  Cédula / RNC Productor
                </label>
                <input
                  type="text"
                  value={cedulaProductor}
                  onChange={(e) => setCedulaProductor(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[11px] font-mono text-slate-200 outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-0.5">
                  No. Póliza AGRODOSA
                </label>
                <input
                  type="text"
                  value={numeroPoliza}
                  onChange={(e) => setNumeroPoliza(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-[11px] font-mono text-emerald-300 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="text-[10.5px] font-mono text-slate-400 border-t border-slate-800 pt-2">
            Folio Siniestro: {evaluacion.codigoPreNotificacion}
          </div>
        </div>
      </div>

      {/* Valoración Financiera del Daño en Pesos Dominicanos (RD$) y Cobertura AGRODOSA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400">
            Inversión Acumulada Asegurada ({tareasSembradas} tareas)
          </div>
          <div className="text-lg font-bold font-mono text-slate-100 mt-1 tabular-nums">
            {fmtRD(evaluacion.costoInversionAcumuladaRD)}
          </div>
          <div className="text-[10.5px] text-slate-400 mt-0.5">
            Suma asegurada técnica por costo directo
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400">
            Valor Comercial Cosecha Expuesta (Merca SD)
          </div>
          <div className="text-lg font-bold font-mono text-amber-400 mt-1 tabular-nums">
            {fmtRD(evaluacion.valorProduccionExpuestaRD)}
          </div>
          <div className="text-[10.5px] text-slate-400 mt-0.5">
            Basado en rendimiento de {perfilCultivo.rendimiento_medio_por_tarea}{" "}
            uds/tarea
          </div>
        </div>

        <div className="bg-slate-950 border border-rose-500/35 rounded-xl p-3.5">
          <div className="text-[11px] text-rose-300 font-semibold">
            Daño Potencial Estimado en Finca (RD$)
          </div>
          <div className="text-lg font-bold font-mono text-rose-400 mt-1 tabular-nums">
            {fmtRD(evaluacion.danoPotencialEstimadoRD)}
          </div>
          <div className="text-[10.5px] text-slate-400 mt-0.5">
            Afectación proyectada: {evaluacion.porcentajeAfectacionEstimado}% del
            cultivo
          </div>
        </div>

        <div className="bg-slate-950 border border-emerald-500/35 rounded-xl p-3.5">
          <div className="text-[11px] text-emerald-300 font-semibold">
            Indemnización Estimada AGRODOSA (RD$)
          </div>
          <div className="text-lg font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            {fmtRD(evaluacion.indemnizacionEstimadaAgrodosaRD)}
          </div>
          <div className="text-[10.5px] text-slate-400 mt-0.5">
            Neto tras deducible referencial ({evaluacion.deducibleAgrodosaPct}%)
          </div>
        </div>
      </div>

      {/* Acciones: Descargar Pre-Notificación PDF para AGRODOSA y Guardar en Bitácora */}
      <div className="bg-slate-950/90 border border-sky-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-sky-400" />
            <span>
              Respaldo Climático Oficial: &ldquo;Pre-Notificación de Siniestro
              (Referencia AGRODOSA)&rdquo;
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Genera el expediente PDF con el boletín de trayectoria 48h,
            coordenadas de {telemetria.provincia_nombre}, tareas afectadas y
            cálculo de indemnización en RD$.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleGuardarBitacora}
            className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-slate-700 rounded-xl font-semibold flex items-center gap-1.5 transition cursor-pointer"
          >
            {guardadoBitacora ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Guardado en Bitácora</span>
              </>
            ) : (
              <>
                <BookOpen className="w-4 h-4 text-emerald-400" />
                <span>Guardar en Mi Bitácora</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              descargarPreNotificacionAgrodosaPDF(
                telemetria,
                perfilCultivo,
                tareasSembradas,
                nombreProductor,
                cedulaProductor,
                numeroPoliza,
                evaluacion
              )
            }
            className="px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-lg shadow-sky-500/20"
          >
            <FileText className="w-4 h-4" />
            <span>Pre-Notificación de Siniestro AGRODOSA (PDF)</span>
          </button>

          {onOpenAgenteConContexto && (
            <button
              type="button"
              onClick={() =>
                onOpenAgenteConContexto(
                  `En ${telemetria.provincia_nombre} proyectamos ${evaluacion.lluviaProyectada48hMm} mm de lluvia en 48h y ráfagas de ${evaluacion.rafagaMaximaProyectadaKmh} km/h (${evaluacion.fenomenoNombre}) sobre ${tareasSembradas} tareas de ${perfilCultivo.nombre}. El daño potencial estimado es de ${fmtRD(evaluacion.danoPotencialEstimadoRD)}. ¿Qué medidas urgentes de drenaje y protección debo ejecutar hoy en la finca para mitigar pérdidas y respaldar mi reclamo ante AGRODOSA?`
                )
              }
              className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              <span>Consultar Plan de Emergencia IA</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
