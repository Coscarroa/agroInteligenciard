import React from "react";
import { ResultadoAgroScoreRD } from "../services/agroScoreFinTechService";
import {
  ShieldCheck,
  MapPin,
  CalendarDays,
  BookOpen,
  Box,
  ArrowUpRight,
  Award,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

interface AgroScoreHeroCardProps {
  agroScore: ResultadoAgroScoreRD;
  provinciaNombre: string;
  onAccionSubirScore: (
    accionKey:
      | "delimitar_finca"
      | "ajustar_calendario"
      | "guardar_bitacora"
      | "mitigar_clima_3d"
  ) => void;
  onAplicarTasaPreferencial?: (tasaSugeridaPct: number) => void;
}

export const AgroScoreHeroCard: React.FC<AgroScoreHeroCardProps> = ({
  agroScore,
  provinciaNombre,
  onAccionSubirScore,
  onAplicarTasaPreferencial,
}) => {
  const { puntajeTotal, categoria, colorHex, pilares, recomendacionesSubirScore } =
    agroScore;

  // Normalización del puntaje (300 a 850 -> 0.0 a 1.0)
  const ratio = Math.max(0, Math.min(1, (puntajeTotal - 300) / (850 - 300)));

  // Geometría del Medidor Semicircular SVG (Centro: 110, 100 | Radio: 80)
  const radius = 80;
  const circumferenceHalf = Math.PI * radius; // ~251.33
  const strokeDashoffset = circumferenceHalf * (1 - ratio);

  // Ángulo de la aguja (-90° a +90°)
  const needleAngleDeg = -90 + ratio * 180;

  const listaPilares = [
    pilares.riesgoClimaticoZona,
    pilares.trazabilidadGeoespacial,
    pilares.cumplimientoFitosanitario,
    pilares.disciplinaBitacoraFlujo,
  ];

  return (
    <div className="bg-slate-950/95 border border-emerald-500/35 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4">
      {/* Encabezado del Motor FinTech de Calificación Crediticia Alternativa */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm sm:text-base font-bold text-slate-100">
                Motor de Calificación FinTech Rural · Agro-Score RD (300 - 850
                Pts)
              </h3>
              <span className="text-[11px] font-mono text-emerald-400">
                · Sello: {agroScore.selloValidacionFintech}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Evaluación crediticia alternativa en tiempo real para{" "}
              <strong className="text-slate-200">{provinciaNombre}</strong>{" "}
              consolidando riesgo climático 3D, trazabilidad EUDR, vedas y
              bitácora.
            </p>
          </div>
        </div>

        {onAplicarTasaPreferencial && (
          <button
            type="button"
            onClick={() =>
              onAplicarTasaPreferencial(agroScore.tasaPreferencialSugeridaPct)
            }
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            title="Aplicar tasa de interés sugerida según tu Agro-Score al simulador"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Tasa Sugerida Score: {agroScore.tasaPreferencialSugeridaPct}% Anual
            </span>
          </button>
        )}
      </div>

      {/* Cuerpo Principal: Medidor Semicircular SVG + 4 Pilares Ponderados */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Columna Izquierda: Medidor Semicircular Animado (Gauge Chart en SVG Ligero) */}
        <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center">
          <div className="relative w-56 h-32 flex items-center justify-center">
            <svg
              viewBox="0 0 220 120"
              className="w-full h-full overflow-visible"
              aria-label={`Medidor Agro-Score RD: ${puntajeTotal} de 850 puntos`}
            >
              {/* Arco de Fondo con las 3 Bandas (300-549 Rojo, 550-699 Ámbar, 700-850 Verde) */}
              <path
                d="M 30 100 A 80 80 0 0 1 190 100"
                fill="none"
                stroke="#1e293b"
                strokeWidth="16"
                strokeLinecap="round"
              />

              {/* Marcadores sutiles de las 3 zonas */}
              <path
                d="M 30 100 A 80 80 0 0 1 190 100"
                fill="none"
                stroke={colorHex}
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={circumferenceHalf}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500 ease-out"
              />

              {/* Aguja Indicadora */}
              <g
                transform={`translate(110, 100) rotate(${needleAngleDeg})`}
                className="transition-transform duration-500 ease-out"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="-64"
                  stroke="#f8fafc"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="0" cy="0" r="5" fill={colorHex} stroke="#0f172a" strokeWidth="2" />
              </g>

              {/* Etiquetas de Escala 300, 550, 700, 850 */}
              <text x="20" y="116" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                300
              </text>
              <text x="62" y="24" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
                550
              </text>
              <text x="142" y="24" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
                700
              </text>
              <text x="182" y="116" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                850
              </text>
            </svg>
          </div>

          {/* Puntaje Numérico y Categoría Bancaria */}
          <div className="text-center -mt-1 space-y-1">
            <div className="flex items-baseline justify-center gap-1.5">
              <span
                className="text-3xl font-extrabold font-mono tabular-nums"
                style={{ color: colorHex }}
              >
                {puntajeTotal}
              </span>
              <span className="text-xs font-mono text-slate-400">/ 850 pts</span>
            </div>
            <div
              className="text-xs font-bold"
              style={{ color: colorHex }}
            >
              {categoria}
            </div>
            <div className="flex items-center justify-center gap-2 text-[10.5px] text-slate-400 pt-1">
              <span>300-549 Garantía</span>
              <span>·</span>
              <span>550-699 Estándar</span>
              <span>·</span>
              <span>700-850 AAA</span>
            </div>
          </div>
        </div>

        {/* Columna Derecha: Desglose Transparente de las 4 Variables de la Sesión */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="text-xs font-bold text-slate-200">
            Desglose Algorítmico del Agro-Score (4 Pilares Verificados en Vivo):
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {listaPilares.map((pilar) => {
              const pctPilar = Math.round(
                (pilar.puntosObtenidos / Math.max(1, pilar.puntosMaximos)) * 100
              );
              const barColor =
                pilar.estado === "Optimo"
                  ? "bg-emerald-400"
                  : pilar.estado === "Intermedio"
                  ? "bg-amber-400"
                  : "bg-rose-400";

              return (
                <div
                  key={pilar.id}
                  className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100 truncate">
                      {pilar.nombre}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-emerald-300 shrink-0 tabular-nums">
                      +{pilar.puntosObtenidos}/{pilar.puntosMaximos} pts (
                      {pilar.pesoPorcentaje}%)
                    </span>
                  </div>

                  <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${barColor} rounded-full transition-all duration-300`}
                      style={{ width: `${pctPilar}%` }}
                    />
                  </div>

                  <p className="text-[10.5px] text-slate-400 leading-snug">
                    {pilar.resumenEstado}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sección Interactiva: "Cómo subir tu Agro-Score" */}
      {recomendacionesSubirScore.length > 0 ? (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Cómo subir tu Agro-Score hoy mismo:</span>
            </span>
            <span className="text-[11px] text-slate-400">
              Haz clic en una acción para sumar puntos en tiempo real
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {recomendacionesSubirScore.map((rec) => {
              const Icon =
                rec.accionKey === "delimitar_finca"
                  ? MapPin
                  : rec.accionKey === "ajustar_calendario"
                  ? CalendarDays
                  : rec.accionKey === "guardar_bitacora"
                  ? BookOpen
                  : Box;

              return (
                <button
                  type="button"
                  key={rec.id}
                  onClick={() => onAccionSubirScore(rec.accionKey)}
                  className="text-left bg-slate-950/90 hover:bg-slate-950 border border-slate-800 hover:border-emerald-500/40 rounded-xl p-3 transition flex flex-col justify-between gap-2 cursor-pointer group"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-emerald-400 font-mono tabular-nums flex items-center gap-1">
                        <Icon className="w-3.5 h-3.5" />
                        <span>+{rec.puntosDisponibles} pts disponibles</span>
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 transition-colors" />
                    </div>
                    <div className="text-xs font-semibold text-slate-100 leading-snug">
                      {rec.titulo}
                    </div>
                  </div>
                  <div className="text-[10.5px] text-slate-400 leading-snug">
                    {rec.descripcion}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-emerald-950/30 border border-emerald-500/35 rounded-xl p-3 flex items-center gap-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            <strong>¡Excelencia Crediticia Alcanzada!</strong> Tu finca cumple
            con georreferenciación EUDR, ventana óptima fuera de veda y
            disciplina de bitácora para acceder a tasa preferencial AAA.
          </span>
        </div>
      )}
    </div>
  );
};
