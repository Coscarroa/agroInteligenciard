import React, { useState, useMemo } from "react";
import { Provincia, PROVINCIAS_DOMINICANAS } from "../data/provincias";
import { TelemetriaProvinciaCompleta } from "../services/agroTelemetryService";
import {
  CATALOGO_CULTIVOS_RD,
  PerfilCultivoDominicano,
  ResultadoRentabilidadMercaSD,
} from "../services/agroSuiteService";
import {
  calcularBenchmarkCompetitividadLatam,
  descargarReporteBenchmarkLatamPDF,
} from "../services/agroRiesgoVolumetricoLatamService";
import {
  Globe,
  TrendingUp,
  DollarSign,
  CheckCircle2,
  BookOpen,
  FileText,
  Bot,
  Sprout,
  ArrowUpRight,
  SlidersHorizontal,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";

interface BenchmarkCompetitividadLatamProps {
  telemetria: TelemetriaProvinciaCompleta;
  perfilCultivo: PerfilCultivoDominicano;
  cultivoKey: string;
  onSelectCultivoKey: (key: string) => void;
  onSelectProvincia: (p: Provincia) => void;
  rentabilidadRD: ResultadoRentabilidadMercaSD;
  tareasFinca: number;
  riesgoVolumetricoSincronizadoPct?: number | null;
  onGuardarEnBitacora: (nota: string) => void;
  onOpenAgenteConContexto?: (mensaje: string) => void;
}

const CLUSTERS_ESTRATEGICOS_LATAM = [
  {
    id: "banano_valverde",
    etiqueta: "Banano Orgánico (Valverde vs. Ecuador / Costa Rica)",
    provinciaId: "valverde",
    cultivoKey: "Banano",
  },
  {
    id: "cacao_duarte",
    etiqueta: "Cacao Fino (Duarte vs. Ecuador / Perú)",
    provinciaId: "duarte",
    cultivoKey: "Cacao",
  },
  {
    id: "arroz_lavega",
    etiqueta: "Arroz (La Vega vs. Uruguay / Colombia)",
    provinciaId: "la-vega",
    cultivoKey: "Arroz",
  },
  {
    id: "aguacate_sancristobal",
    etiqueta: "Aguacate (San Cristóbal vs. México / Perú)",
    provinciaId: "san-cristobal",
    cultivoKey: "Aguacate",
  },
  {
    id: "mango_peravia",
    etiqueta: "Mango (Baní / Peravia vs. México / Perú)",
    provinciaId: "peravia",
    cultivoKey: "Mango",
  },
];

export const BenchmarkCompetitividadLatam: React.FC<
  BenchmarkCompetitividadLatamProps
> = ({
  telemetria,
  perfilCultivo,
  cultivoKey,
  onSelectCultivoKey,
  onSelectProvincia,
  rentabilidadRD,
  tareasFinca,
  riesgoVolumetricoSincronizadoPct,
  onGuardarEnBitacora,
  onOpenAgenteConContexto,
}) => {
  const [unidadProductividad, setUnidadProductividad] = useState<
    "qq_tarea" | "tm_ha"
  >("qq_tarea");
  const [monedaCosto, setMonedaCosto] = useState<"RD" | "USD">("USD");
  const [guardadoExito, setGuardadoExito] = useState<boolean>(false);

  const benchmark = useMemo(
    () =>
      calcularBenchmarkCompetitividadLatam(
        telemetria,
        perfilCultivo,
        rentabilidadRD
      ),
    [telemetria, perfilCultivo, rentabilidadRD]
  );

  const dataProductividad = useMemo(
    () => [
      {
        nombre: `Rep. Dominicana (${benchmark.provinciaNombre})`,
        corto: `RD (${benchmark.provinciaNombre})`,
        valor:
          unidadProductividad === "qq_tarea"
            ? benchmark.fincaRD.rendimientoQqPorTarea
            : benchmark.fincaRD.rendimientoTmPorHa,
        color: "#10B981",
      },
      {
        nombre: `${benchmark.lideresLatam[0].pais} (${benchmark.lideresLatam[0].zonaReferencia})`,
        corto: benchmark.lideresLatam[0].pais,
        valor:
          unidadProductividad === "qq_tarea"
            ? benchmark.lideresLatam[0].rendimientoQqPorTarea
            : benchmark.lideresLatam[0].rendimientoTmPorHa,
        color: "#38BDF8",
      },
      {
        nombre: `${benchmark.lideresLatam[1].pais} (${benchmark.lideresLatam[1].zonaReferencia})`,
        corto: benchmark.lideresLatam[1].pais,
        valor:
          unidadProductividad === "qq_tarea"
            ? benchmark.lideresLatam[1].rendimientoQqPorTarea
            : benchmark.lideresLatam[1].rendimientoTmPorHa,
        color: "#6366F1",
      },
      {
        nombre: "Promedio Líderes LATAM",
        corto: "Prom. Líderes",
        valor:
          unidadProductividad === "qq_tarea"
            ? benchmark.promedioLideres.rendimientoQqPorTarea
            : benchmark.promedioLideres.rendimientoTmPorHa,
        color: "#F59E0B",
      },
    ],
    [benchmark, unidadProductividad]
  );

  const dataCostoUnitario = useMemo(
    () => [
      {
        nombre: `Rep. Dominicana (${benchmark.provinciaNombre})`,
        corto: `RD (${benchmark.provinciaNombre})`,
        valor:
          monedaCosto === "USD"
            ? benchmark.fincaRD.costoPorQuintalUSD
            : benchmark.fincaRD.costoPorQuintalRD,
        color:
          benchmark.brechas.brechaCostoUnitarioPct > 10 ? "#F43F5E" : "#10B981",
      },
      {
        nombre: `${benchmark.lideresLatam[0].pais} (${benchmark.lideresLatam[0].zonaReferencia})`,
        corto: benchmark.lideresLatam[0].pais,
        valor:
          monedaCosto === "USD"
            ? benchmark.lideresLatam[0].costoPorQuintalUSD
            : benchmark.lideresLatam[0].costoPorQuintalRD,
        color: "#38BDF8",
      },
      {
        nombre: `${benchmark.lideresLatam[1].pais} (${benchmark.lideresLatam[1].zonaReferencia})`,
        corto: benchmark.lideresLatam[1].pais,
        valor:
          monedaCosto === "USD"
            ? benchmark.lideresLatam[1].costoPorQuintalUSD
            : benchmark.lideresLatam[1].costoPorQuintalRD,
        color: "#6366F1",
      },
      {
        nombre: "Promedio Líderes LATAM",
        corto: "Prom. Líderes",
        valor:
          monedaCosto === "USD"
            ? benchmark.promedioLideres.costoPorQuintalUSD
            : benchmark.promedioLideres.costoPorQuintalRD,
        color: "#10B981",
      },
    ],
    [benchmark, monedaCosto]
  );

  const handleSeleccionarCluster = (provinciaId: string, cKey: string) => {
    const prov = PROVINCIAS_DOMINICANAS.find((p) => p.id === provinciaId);
    if (prov) {
      onSelectProvincia(prov);
    }
    setTimeout(() => {
      onSelectCultivoKey(cKey);
    }, 30);
  };

  const handleGuardar = () => {
    onGuardarEnBitacora(
      `[Benchmark Competitividad LATAM - ${benchmark.cultivoNombre} en ${benchmark.provinciaNombre}]: Rendimiento RD: ${benchmark.fincaRD.rendimientoQqPorTarea} qq/tarea (${benchmark.fincaRD.rendimientoTmPorHa} TM/ha) vs. ${benchmark.lideresLatam[0].pais} (${benchmark.lideresLatam[0].rendimientoTmPorHa} TM/ha) y ${benchmark.lideresLatam[1].pais} (${benchmark.lideresLatam[1].rendimientoTmPorHa} TM/ha). Costo unitario RD: RD$ ${benchmark.fincaRD.costoPorQuintalRD.toLocaleString("es-DO")}/qq (USD ${benchmark.fincaRD.costoPorQuintalUSD}/qq) · Brecha costo vs ${benchmark.brechas.paisReferenciaComparado}: ${benchmark.brechas.brechaCostoUnitarioPct > 0 ? "+" : ""}${benchmark.brechas.brechaCostoUnitarioPct}%.`
    );
    setGuardadoExito(true);
    setTimeout(() => setGuardadoExito(false), 3500);
  };

  return (
    <div className="space-y-5">
      {/* Cabecera de Inteligencia Regional LATAM + Selectores de Clústeres Estratégicos */}
      <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-100">
                Benchmark de Competitividad Agrícola LATAM ·{" "}
                {benchmark.cultivoNombre} en {benchmark.provinciaNombre}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Comparativa en tiempo real frente a{" "}
                <strong className="text-sky-300">
                  {benchmark.lideresLatam[0].pais}
                </strong>{" "}
                y{" "}
                <strong className="text-indigo-300">
                  {benchmark.lideresLatam[1].pais}
                </strong>{" "}
                · Zona RD: {benchmark.zonaDominicanaReferencia}
              </p>
            </div>
          </div>

          {/* Selector de Cultivo y Conmutadores de Unidad */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5">
              <Sprout className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <select
                value={cultivoKey}
                onChange={(e) => onSelectCultivoKey(e.target.value)}
                className="bg-transparent text-slate-100 text-xs font-semibold outline-none cursor-pointer"
              >
                {Object.entries(CATALOGO_CULTIVOS_RD).map(([key, item]) => (
                  <option
                    key={key}
                    value={key}
                    className="bg-slate-900 text-slate-100"
                  >
                    {item.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Botones de Clústeres Exportadores de Referencia */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Casos de Referencia Exportadora y Seguridad Alimentaria RD vs.
              LATAM:
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {CLUSTERS_ESTRATEGICOS_LATAM.map((cl) => {
              const isActivo =
                telemetria.provincia_id === cl.provinciaId &&
                cultivoKey === cl.cultivoKey;
              return (
                <button
                  type="button"
                  key={cl.id}
                  onClick={() =>
                    handleSeleccionarCluster(cl.provinciaId, cl.cultivoKey)
                  }
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer border ${
                    isActivo
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : "bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white"
                  }`}
                >
                  {cl.etiqueta}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Gráficas de Análisis de Brechas (Gap Analysis): Productividad y Costo por Quintal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Gráfica 1: Productividad RD vs. Líderes LATAM */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>Productividad: RD vs. Líderes LATAM</span>
              </div>
              <div className="text-[11px] text-slate-400">
                Brecha actual:{" "}
                <strong className="text-amber-300 font-mono tabular-nums">
                  {benchmark.brechas.brechaProductividadPct}%
                </strong>{" "}
                frente a media líder
              </div>
            </div>

            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setUnidadProductividad("qq_tarea")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  unidadProductividad === "qq_tarea"
                    ? "bg-emerald-500 text-slate-950 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                qq / Tarea
              </button>
              <button
                type="button"
                onClick={() => setUnidadProductividad("tm_ha")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  unidadProductividad === "tm_ha"
                    ? "bg-emerald-500 text-slate-950 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                TM / Hectárea
              </button>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dataProductividad}
                margin={{ top: 12, right: 16, left: -10, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#1e293b"
                  vertical={false}
                />
                <XAxis
                  dataKey="corto"
                  tick={{ fill: "#cbd5e1", fontSize: 11 }}
                  axisLine={{ stroke: "#334155" }}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  unit={unidadProductividad === "qq_tarea" ? " qq" : " TM"}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(15, 23, 42, 0.96)",
                    borderColor: "rgba(16, 185, 129, 0.35)",
                    borderRadius: "0.75rem",
                    fontSize: "11px",
                    color: "#f1f5f9",
                  }}
                  formatter={(val: any) => [
                    unidadProductividad === "qq_tarea"
                      ? `${val} qq / Tarea (628.86 m²)`
                      : `${val} TM / Hectárea`,
                    "Rendimiento",
                  ]}
                />
                <Bar dataKey="valor" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {dataProductividad.map((entry, idx) => (
                    <Cell key={`prod-${idx}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfica 2: Costo por Quintal RD vs. Líderes LATAM */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-sky-400" />
                <span>Costo por Quintal: RD vs. Líderes LATAM</span>
              </div>
              <div className="text-[11px] text-slate-400">
                Diferencial vs. {benchmark.brechas.paisReferenciaComparado}:{" "}
                <strong
                  className={`font-mono tabular-nums ${
                    benchmark.brechas.brechaCostoUnitarioPct > 0
                      ? "text-rose-400"
                      : "text-emerald-400"
                  }`}
                >
                  {benchmark.brechas.brechaCostoUnitarioPct > 0 ? "+" : ""}
                  {benchmark.brechas.brechaCostoUnitarioPct}%
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setMonedaCosto("USD")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  monedaCosto === "USD"
                    ? "bg-sky-400 text-slate-950 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                USD / qq
              </button>
              <button
                type="button"
                onClick={() => setMonedaCosto("RD")}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  monedaCosto === "RD"
                    ? "bg-sky-400 text-slate-950 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                RD$ / qq
              </button>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dataCostoUnitario}
                margin={{ top: 12, right: 16, left: -6, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#1e293b"
                  vertical={false}
                />
                <XAxis
                  dataKey="corto"
                  tick={{ fill: "#cbd5e1", fontSize: 11 }}
                  axisLine={{ stroke: "#334155" }}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={false}
                  unit={monedaCosto === "USD" ? " $" : ""}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(15, 23, 42, 0.96)",
                    borderColor: "rgba(56, 189, 248, 0.35)",
                    borderRadius: "0.75rem",
                    fontSize: "11px",
                    color: "#f1f5f9",
                  }}
                  formatter={(val: any) => [
                    monedaCosto === "USD"
                      ? `USD ${val} / Quintal`
                      : `RD$ ${Number(val).toLocaleString("es-DO")} / Quintal`,
                    "Costo Unitario",
                  ]}
                />
                <Bar dataKey="valor" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {dataCostoUnitario.map((entry, idx) => (
                    <Cell key={`cost-${idx}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabla Comparativa Detallada (RD vs. Líderes LATAM) */}
      <div className="bg-slate-950/90 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-100">
            Matriz Comparativa de Eficiencia Agronómica y Costos (Tasa ref.: RD${" "}
            {benchmark.tasaCambioUSDRD} / USD)
          </span>
          <span className="text-[11px] font-mono text-emerald-400">
            1 Hectárea = 15.90 Tareas Dominicanas · 1 TM = 22.05 Quintales
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400 bg-slate-950">
                <th className="py-2.5 px-4 font-semibold">
                  País / Clúster Productivo
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Rend. (qq/Tarea)
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Rend. (TM/ha)
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Costo / qq (RD$)
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Costo / qq (USD)
                </th>
                <th className="py-2.5 px-4 font-semibold">
                  Factor Clave de Competitividad
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              <tr className="bg-emerald-950/20">
                <td className="py-3 px-4 font-bold text-emerald-300">
                  República Dominicana ({benchmark.provinciaNombre} · Tu Finca)
                </td>
                <td className="py-3 px-3 text-right font-mono font-bold text-slate-100 tabular-nums">
                  {benchmark.fincaRD.rendimientoQqPorTarea} qq
                </td>
                <td className="py-3 px-3 text-right font-mono font-bold text-slate-100 tabular-nums">
                  {benchmark.fincaRD.rendimientoTmPorHa} TM
                </td>
                <td className="py-3 px-3 text-right font-mono font-bold text-amber-300 tabular-nums">
                  RD${" "}
                  {benchmark.fincaRD.costoPorQuintalRD.toLocaleString("es-DO")}
                </td>
                <td className="py-3 px-3 text-right font-mono font-bold text-amber-300 tabular-nums">
                  USD {benchmark.fincaRD.costoPorQuintalUSD}
                </td>
                <td className="py-3 px-4 text-[11px] text-slate-300">
                  Suelo {telemetria.suelo_predominante.toLowerCase()} · Costo
                  finca: RD${" "}
                  {benchmark.fincaRD.costoPorTareaRD.toLocaleString("es-DO")}
                  /tarea
                </td>
              </tr>

              {benchmark.lideresLatam.map((pais) => (
                <tr key={pais.pais} className="hover:bg-slate-900/60">
                  <td className="py-3 px-4 font-semibold text-slate-100">
                    {pais.pais}{" "}
                    <span className="text-[11px] text-slate-400 font-normal">
                      · {pais.zonaReferencia}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-sky-300 tabular-nums">
                    {pais.rendimientoQqPorTarea} qq
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-sky-300 tabular-nums">
                    {pais.rendimientoTmPorHa} TM
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-300 tabular-nums">
                    RD$ {pais.costoPorQuintalRD.toLocaleString("es-DO")}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-emerald-300 tabular-nums">
                    USD {pais.costoPorQuintalUSD}
                  </td>
                  <td className="py-3 px-4 text-[11px] text-slate-300">
                    {pais.fortalezaCompetitiva}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Diagnóstico Automatizado de Brecha + 2 Acciones Técnicas Concretas */}
      <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="text-xs sm:text-sm font-bold text-emerald-300">
              Diagnóstico Ejecutivo Automatizado (Gap Analysis)
            </h4>
            <span className="text-[11px] font-mono text-slate-400">
              Estado: {benchmark.brechas.estadoCompetitividad}
            </span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed bg-slate-900/90 border border-slate-800 rounded-xl p-3.5">
            {benchmark.resumenEjecutivoBrecha}
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-100">
            2 Acciones Técnicas Concretas para Mejorar la Competitividad
            Exportadora en {benchmark.provinciaNombre}:
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {benchmark.accionesTecnicasMejora.map((accion, idx) => (
              <div
                key={idx}
                className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex items-start gap-2.5"
              >
                <div className="w-6 h-6 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  0{idx + 1}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {accion}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Botones de Acción: Guardar en Mi Bitácora, Anexar/Descargar PDF y Consultar IA */}
        <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-slate-400">
            Esta comparativa se anexa automáticamente al{" "}
            <strong className="text-slate-200">
              Perfil Técnico de Finca para Crédito (PDF)
            </strong>
            .
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleGuardar}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-slate-700 rounded-xl font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              {guardadoExito ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Guardada en Mi Bitácora</span>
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
                descargarReporteBenchmarkLatamPDF(
                  telemetria,
                  benchmark,
                  tareasFinca,
                  riesgoVolumetricoSincronizadoPct ?? undefined
                )
              }
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              <FileText className="w-4 h-4" />
              <span>Descargar Reporte Benchmark LATAM (PDF)</span>
            </button>

            {onOpenAgenteConContexto && (
              <button
                type="button"
                onClick={() =>
                  onOpenAgenteConContexto(
                    `En ${benchmark.provinciaNombre} cultivo ${tareasFinca} tareas de ${benchmark.cultivoNombre} con rendimiento de ${benchmark.fincaRD.rendimientoQqPorTarea} qq/tarea (${benchmark.fincaRD.rendimientoTmPorHa} TM/ha) y costo de USD ${benchmark.fincaRD.costoPorQuintalUSD}/qq (RD$ ${benchmark.fincaRD.costoPorQuintalRD}/qq), frente a ${benchmark.lideresLatam[0].pais} (USD ${benchmark.lideresLatam[0].costoPorQuintalUSD}/qq) y ${benchmark.lideresLatam[1].pais} (USD ${benchmark.lideresLatam[1].costoPorQuintalUSD}/qq). ¿Cómo implemento paso a paso un plan de reducción de costos por tarea para igualar a los líderes de LATAM?`
                  )
                }
                className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Bot className="w-4 h-4" />
                <span>Plan Exportador con Don AgroRD</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
