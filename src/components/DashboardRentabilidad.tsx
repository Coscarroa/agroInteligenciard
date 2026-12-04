import React, { useState, useMemo } from "react";
import { TelemetriaProvinciaCompleta } from "../services/agroTelemetryService";
import {
  PerfilCultivoDominicano,
  CostosPorTareaInput,
  ResultadoRentabilidadMercaSD,
  calcularRentabilidadMercaSD,
  EscenarioMercado,
} from "../services/agroSuiteService";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ReferenceLine,
  Legend,
} from "recharts";
import {
  BarChart3,
  TrendingUp,
  Scale,
  DollarSign,
  Layers,
} from "lucide-react";

interface DashboardRentabilidadProps {
  telemetria: TelemetriaProvinciaCompleta;
  perfilCultivo: PerfilCultivoDominicano;
  costosPorTarea: CostosPorTareaInput;
  rentabilidadActual: ResultadoRentabilidadMercaSD;
  onChangeEscenario?: (esc: EscenarioMercado) => void;
}

interface PuntoGraficaPrincipal {
  metrica: string;
  nombreCorto: string;
  montoRD: number;
  porTareaRD: number;
  unidadesEquivalentes: number;
  color: string;
  descripcion: string;
}

export const DashboardRentabilidad: React.FC<DashboardRentabilidadProps> = ({
  telemetria,
  perfilCultivo,
  costosPorTarea,
  rentabilidadActual,
  onChangeEscenario,
}) => {
  const [modoEscala, setModoEscala] = useState<"finca" | "tarea">("finca");
  const [vistaGrafica, setVistaGrafica] = useState<"principal" | "escenarios">(
    "principal"
  );

  const fmtRD = (val: number) =>
    `RD$ ${Math.round(val).toLocaleString("es-DO")}`;

  const fmtCompactRD = (val: number) => {
    if (Math.abs(val) >= 1_000_000) {
      return `RD$ ${(val / 1_000_000).toFixed(2)}M`;
    }
    if (Math.abs(val) >= 1_000) {
      return `RD$ ${(val / 1_000).toFixed(0)}k`;
    }
    return `RD$ ${val}`;
  };

  // Valor monetario del Punto de Equilibrio Operativo (Ingreso mínimo requerido para cubrir costos + 5% de reserva técnica)
  const puntoEquilibrioMonetarioFincaRD = Math.round(
    rentabilidadActual.puntoEquilibrioUnidadesPorTarea *
      rentabilidadActual.tareas *
      rentabilidadActual.precioUnitarioMercaRD
  );
  const puntoEquilibrioMonetarioTareaRD = Math.round(
    rentabilidadActual.puntoEquilibrioUnidadesPorTarea *
      rentabilidadActual.precioUnitarioMercaRD
  );

  // Datos de la Gráfica de Barras Principal: Inversión Total vs Punto de Equilibrio vs Proyección de Ingresos
  const datosComparativosPrincipales: PuntoGraficaPrincipal[] = useMemo(() => {
    const unidadesEquilibrioTotal = Number(
      (
        rentabilidadActual.puntoEquilibrioUnidadesPorTarea *
        rentabilidadActual.tareas
      ).toFixed(1)
    );

    return [
      {
        metrica: "Inversión Total",
        nombreCorto: "Inversión Total",
        montoRD:
          modoEscala === "finca"
            ? rentabilidadActual.costoTotalFincaRD
            : rentabilidadActual.costoPorTareaRD,
        porTareaRD: rentabilidadActual.costoPorTareaRD,
        unidadesEquivalentes: unidadesEquilibrioTotal,
        color: "#F59E0B", // Ámbar
        descripcion: `Suma de preparación de tierra, semillas, fertilizantes y mano de obra (${rentabilidadActual.tareas} tareas)`,
      },
      {
        metrica: "Punto de Equilibrio",
        nombreCorto: "Punto de Equilibrio",
        montoRD:
          modoEscala === "finca"
            ? puntoEquilibrioMonetarioFincaRD
            : puntoEquilibrioMonetarioTareaRD,
        porTareaRD: puntoEquilibrioMonetarioTareaRD,
        unidadesEquivalentes:
          modoEscala === "finca"
            ? unidadesEquilibrioTotal
            : rentabilidadActual.puntoEquilibrioUnidadesPorTarea,
        color: "#06B6D4", // Cian
        descripcion: `Requiere cosechar ${rentabilidadActual.puntoEquilibrioUnidadesPorTarea} ${perfilCultivo.unidad_comercial}/tarea (o vender a mínimo ${fmtRD(rentabilidadActual.puntoEquilibrioPrecioMinimoRD)})`,
      },
      {
        metrica: "Proyección de Ingresos",
        nombreCorto: "Proyección de Ingresos",
        montoRD:
          modoEscala === "finca"
            ? rentabilidadActual.ingresoBrutoTotalRD
            : Math.round(
                rentabilidadActual.ingresoBrutoTotalRD /
                  Math.max(1, rentabilidadActual.tareas)
              ),
        porTareaRD: Math.round(
          rentabilidadActual.ingresoBrutoTotalRD /
            Math.max(1, rentabilidadActual.tareas)
        ),
        unidadesEquivalentes:
          modoEscala === "finca"
            ? rentabilidadActual.produccionTotalUnidades
            : rentabilidadActual.rendimientoPorTareaAjustado,
        color: "#10B981", // Verde Esmeralda
        descripcion: `Venta proyectada en Merca Santo Domingo (${fmtRD(rentabilidadActual.precioUnitarioMercaRD)} por ${perfilCultivo.unidad_comercial})`,
      },
    ];
  }, [
    rentabilidadActual,
    modoEscala,
    perfilCultivo,
    puntoEquilibrioMonetarioFincaRD,
    puntoEquilibrioMonetarioTareaRD,
  ]);

  // Datos comparando los 3 escenarios de Merca Santo Domingo (Conservador, Promedio, Alcista)
  const datosMultiescenario = useMemo(() => {
    const escenarios: { id: EscenarioMercado; label: string }[] = [
      { id: "conservador", label: "Conservador (-15%)" },
      { id: "promedio", label: "Promedio Merca SD" },
      { id: "alcista", label: "Alcista (+18%)" },
    ];

    return escenarios.map((esc) => {
      const calc = calcularRentabilidadMercaSD(
        telemetria,
        perfilCultivo,
        rentabilidadActual.tareas,
        costosPorTarea,
        esc.id
      );
      const divisor =
        modoEscala === "finca" ? 1 : Math.max(1, rentabilidadActual.tareas);

      return {
        escenario: esc.label,
        id: esc.id,
        "Inversión Total": Math.round(calc.costoTotalFincaRD / divisor),
        "Punto de Equilibrio": Math.round(
          (calc.puntoEquilibrioUnidadesPorTarea *
            calc.tareas *
            calc.precioUnitarioMercaRD) /
            divisor
        ),
        "Proyección de Ingresos": Math.round(
          calc.ingresoBrutoTotalRD / divisor
        ),
        margenNetoRD: Math.round(calc.margenNetoTotalRD / divisor),
        roiPct: calc.rentabilidadRoiPct,
      };
    });
  }, [telemetria, perfilCultivo, rentabilidadActual.tareas, costosPorTarea, modoEscala]);

  // Desglose porcentual de los 4 componentes de la Inversión Total por Tarea
  const desgloseInversion = useMemo(() => {
    const total = Math.max(1, rentabilidadActual.costoPorTareaRD);
    return [
      {
        rubro: "Preparación de Tierra",
        montoTarea: costosPorTarea.preparacion_tierra,
        pct: Math.round((costosPorTarea.preparacion_tierra / total) * 100),
        color: "bg-amber-400",
      },
      {
        rubro: "Semillas / Plántulas",
        montoTarea: costosPorTarea.semillas_plantulas,
        pct: Math.round((costosPorTarea.semillas_plantulas / total) * 100),
        color: "bg-cyan-400",
      },
      {
        rubro: "Insumos y Fertilizantes",
        montoTarea: costosPorTarea.insumos_fertilizantes,
        pct: Math.round((costosPorTarea.insumos_fertilizantes / total) * 100),
        color: "bg-emerald-400",
      },
      {
        rubro: "Mano de Obra y Cosecha",
        montoTarea: costosPorTarea.mano_obra_cosecha,
        pct: Math.round((costosPorTarea.mano_obra_cosecha / total) * 100),
        color: "bg-indigo-400",
      },
    ];
  }, [costosPorTarea, rentabilidadActual.costoPorTareaRD]);

  const superavitUnidadesPorTarea = Number(
    (
      rentabilidadActual.rendimientoPorTareaAjustado -
      rentabilidadActual.puntoEquilibrioUnidadesPorTarea
    ).toFixed(2)
  );

  return (
    <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-5 shadow-xl text-xs text-slate-200">
      {/* Cabecera del Dashboard de Rentabilidad con Controles Interactivos */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800/90 pb-3.5">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-slate-100">
                Dashboard de Rentabilidad • {perfilCultivo.nombre}
              </h3>
              <span className="text-[11px] font-mono text-emerald-400">
                {telemetria.provincia_nombre} ({rentabilidadActual.tareas}{" "}
                tareas)
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Comparativa financiera interactiva entre Inversión Total, Punto de
              Equilibrio y Proyección de Ingresos en Merca Santo Domingo
            </p>
          </div>
        </div>

        {/* Selectores de Vista y Escala */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Selector: Vista Finca Completa vs Por Tarea */}
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setModoEscala("finca")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                modoEscala === "finca"
                  ? "bg-emerald-500 text-slate-950 font-bold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Total Finca ({rentabilidadActual.tareas} tareas)
            </button>
            <button
              onClick={() => setModoEscala("tarea")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                modoEscala === "tarea"
                  ? "bg-emerald-500 text-slate-950 font-bold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              Por 1 Tarea (628.86 m²)
            </button>
          </div>

          {/* Selector: Comparativa Directa vs Multiescenario */}
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setVistaGrafica("principal")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                vistaGrafica === "principal"
                  ? "bg-cyan-500 text-slate-950 font-bold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              3 Indicadores Clave
            </button>
            <button
              onClick={() => setVistaGrafica("escenarios")}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                vistaGrafica === "escenarios"
                  ? "bg-cyan-500 text-slate-950 font-bold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              3 Escenarios Merca SD
            </button>
          </div>
        </div>
      </div>

      {/* Tarjetas Resumen de las 3 Barras Comparadas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* 1. Inversión Total */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px]">
            <span>1. Inversión Total</span>
            <DollarSign className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono text-amber-400 mt-1 tabular-nums">
            {fmtRD(
              modoEscala === "finca"
                ? rentabilidadActual.costoTotalFincaRD
                : rentabilidadActual.costoPorTareaRD
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Costo unitario: {fmtRD(rentabilidadActual.costoPorTareaRD)} / tarea
          </div>
        </div>

        {/* 2. Punto de Equilibrio */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px]">
            <span>2. Punto de Equilibrio</span>
            <Scale className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono text-cyan-400 mt-1 tabular-nums">
            {modoEscala === "finca"
              ? `${(
                  rentabilidadActual.puntoEquilibrioUnidadesPorTarea *
                  rentabilidadActual.tareas
                ).toFixed(1)} uds`
              : `${rentabilidadActual.puntoEquilibrioUnidadesPorTarea} uds/tarea`}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Equivalente a{" "}
            <strong className="font-mono text-slate-200">
              {fmtRD(
                modoEscala === "finca"
                  ? puntoEquilibrioMonetarioFincaRD
                  : puntoEquilibrioMonetarioTareaRD
              )}
            </strong>{" "}
            (Mín: {fmtRD(rentabilidadActual.puntoEquilibrioPrecioMinimoRD)}/ud)
          </div>
        </div>

        {/* 3. Proyección de Ingresos */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-[11px]">
            <span>3. Proyección de Ingresos</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            {fmtRD(
              modoEscala === "finca"
                ? rentabilidadActual.ingresoBrutoTotalRD
                : Math.round(
                    rentabilidadActual.ingresoBrutoTotalRD /
                      Math.max(1, rentabilidadActual.tareas)
                  )
            )}
          </div>
          <div className="text-[11px] text-emerald-300 font-mono mt-1">
            Margen Neto:{" "}
            {fmtRD(
              modoEscala === "finca"
                ? rentabilidadActual.margenNetoTotalRD
                : rentabilidadActual.margenNetoPorTareaRD
            )}{" "}
            (ROI {rentabilidadActual.rentabilidadRoiPct}%)
          </div>
        </div>
      </div>

      {/* ÁREA DE LA GRÁFICA DE BARRAS INTERACTIVA (RECHARTS) */}
      <div className="bg-slate-900/70 border border-slate-800/90 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="text-xs font-bold text-slate-200">
            {vistaGrafica === "principal"
              ? `Comparativa Financiera (${
                  modoEscala === "finca"
                    ? `Total Finca: ${rentabilidadActual.tareas} Tareas`
                    : "Por 1 Tarea Dominicana"
                })`
              : "Comparativa de los 3 Escenarios de Precios en Merca Santo Domingo"}
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            Superávit sobre equilibrio:{" "}
            <strong
              className={
                superavitUnidadesPorTarea >= 0
                  ? "text-emerald-400"
                  : "text-rose-400"
              }
            >
              {superavitUnidadesPorTarea >= 0 ? "+" : ""}
              {superavitUnidadesPorTarea} {perfilCultivo.unidad_comercial}/tarea
            </strong>
          </div>
        </div>

        <div className="w-full h-72">
          <ResponsiveContainer width="100%" height="100%">
            {vistaGrafica === "principal" ? (
              <BarChart
                data={datosComparativosPrincipales}
                margin={{ top: 16, right: 20, left: 12, bottom: 8 }}
                barSize={64}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(51, 65, 85, 0.45)"
                  vertical={false}
                />
                <XAxis
                  dataKey="metrica"
                  tick={{ fill: "#e2e8f0", fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: "#334155" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={fmtCompactRD}
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                />
                <Tooltip
                  cursor={{ fill: "rgba(30, 41, 59, 0.45)" }}
                  contentStyle={{
                    backgroundColor: "rgba(15, 23, 42, 0.96)",
                    borderColor: "#334155",
                    borderRadius: "0.75rem",
                    fontSize: "11px",
                    color: "#f8fafc",
                    boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5)",
                  }}
                  formatter={(value: any, _name: any, props: any) => {
                    const item = props?.payload as
                      | PuntoGraficaPrincipal
                      | undefined;
                    return [
                      `${fmtRD(Number(value))} (${item?.unidadesEquivalentes} ${perfilCultivo.unidad_comercial})`,
                      item?.metrica || "Monto",
                    ];
                  }}
                  labelFormatter={(label, payload) => {
                    const item = payload?.[0]?.payload as
                      | PuntoGraficaPrincipal
                      | undefined;
                    return item
                      ? `${label} — ${item.descripcion}`
                      : String(label);
                  }}
                />
                <ReferenceLine
                  y={
                    modoEscala === "finca"
                      ? puntoEquilibrioMonetarioFincaRD
                      : puntoEquilibrioMonetarioTareaRD
                  }
                  stroke="#06B6D4"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                />
                <Bar dataKey="montoRD" radius={[8, 8, 0, 0]}>
                  {datosComparativosPrincipales.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            ) : (
              <BarChart
                data={datosMultiescenario}
                margin={{ top: 16, right: 20, left: 12, bottom: 8 }}
                barGap={6}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(51, 65, 85, 0.45)"
                  vertical={false}
                />
                <XAxis
                  dataKey="escenario"
                  tick={{ fill: "#e2e8f0", fontSize: 11, fontWeight: 600 }}
                  axisLine={{ stroke: "#334155" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={fmtCompactRD}
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                />
                <Tooltip
                  cursor={{ fill: "rgba(30, 41, 59, 0.45)" }}
                  contentStyle={{
                    backgroundColor: "rgba(15, 23, 42, 0.96)",
                    borderColor: "#334155",
                    borderRadius: "0.75rem",
                    fontSize: "11px",
                    color: "#f8fafc",
                  }}
                  formatter={(value: any, name: any) => [
                    fmtRD(Number(value)),
                    String(name),
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: "11px", paddingTop: "8px" }}
                />
                <Bar
                  dataKey="Inversión Total"
                  fill="#F59E0B"
                  radius={[6, 6, 0, 0]}
                  onClick={(data: any) => {
                    if (onChangeEscenario && data?.id) {
                      onChangeEscenario(data.id);
                    }
                  }}
                />
                <Bar
                  dataKey="Punto de Equilibrio"
                  fill="#06B6D4"
                  radius={[6, 6, 0, 0]}
                  onClick={(data: any) => {
                    if (onChangeEscenario && data?.id) {
                      onChangeEscenario(data.id);
                    }
                  }}
                />
                <Bar
                  dataKey="Proyección de Ingresos"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                  onClick={(data: any) => {
                    if (onChangeEscenario && data?.id) {
                      onChangeEscenario(data.id);
                    }
                  }}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Barra de Desglose de la Inversión por Rubro Agronómico */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-slate-200 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>
              Distribución de la Inversión por Tarea (
              {fmtRD(rentabilidadActual.costoPorTareaRD)} / tarea)
            </span>
          </span>
          <span className="text-slate-400 font-mono">
            Rendimiento en {telemetria.provincia_nombre}:{" "}
            {rentabilidadActual.rendimientoPorTareaAjustado}{" "}
            {perfilCultivo.unidad_comercial}/tarea
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {desgloseInversion.map((item, idx) => (
            <div
              key={idx}
              className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-2.5 space-y-1"
            >
              <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                <span className="truncate">{item.rubro}</span>
                <span className="font-mono font-bold text-slate-200">
                  {item.pct}%
                </span>
              </div>
              <div className="text-xs font-mono font-bold text-slate-100 tabular-nums">
                {fmtRD(item.montoTarea)}
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full ${item.color}`}
                  style={{ width: `${Math.min(100, Math.max(4, item.pct))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
