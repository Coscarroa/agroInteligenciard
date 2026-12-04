import { Provincia } from "../data/provincias";
import {
  TelemetriaProvinciaCompleta,
  obtenerSnapshotsBitacora,
} from "./agroTelemetryService";
import {
  PerfilCultivoDominicano,
  ResultadoRentabilidadMercaSD,
} from "./agroSuiteService";
import {
  ResultadoTrazabilidadParcelaEUDR,
  EvaluacionCalendarioFenologico,
} from "./agroEstrategicoService";
import {
  calcularRiesgoVolumetricoProvincia,
  calcularBenchmarkCompetitividadLatam,
} from "./agroRiesgoVolumetricoLatamService";

// ============================================================================
// MOTOR DE SCORE ALTERNATIVO DE CRÉDITO RURAL ("AGRO-SCORE RD: 300 - 850 PTS")
// ============================================================================

export type CategoriaAgroScore =
  | "Riesgo Alto / Requiere Garantía"
  | "Elegible Estándar"
  | "Productor AAA / Tasa Preferencial";

export interface PilarAgroScoreDetalle {
  id: "clima_3d" | "trazabilidad_eudr" | "cumplimiento_veda" | "disciplina_bitacora";
  nombre: string;
  pesoPorcentaje: number; // 35%, 25%, 20%, 20%
  puntosObtenidos: number;
  puntosMaximos: number;
  estado: "Optimo" | "Intermedio" | "Alerta";
  resumenEstado: string;
}

export interface RecomendacionSubirScore {
  id: string;
  accionKey: "delimitar_finca" | "ajustar_calendario" | "guardar_bitacora" | "mitigar_clima_3d";
  puntosDisponibles: number;
  titulo: string;
  descripcion: string;
}

export interface ResultadoAgroScoreRD {
  puntajeTotal: number; // 300 - 850
  categoria: CategoriaAgroScore;
  colorHex: string; // #F43F5E (300-549), #F59E0B (550-699), #10B981 (700-850)
  tasaPreferencialSugeridaPct: number;
  selloValidacionFintech: string;
  pilares: {
    riesgoClimaticoZona: PilarAgroScoreDetalle; // 35% (máx 193 pts)
    trazabilidadGeoespacial: PilarAgroScoreDetalle; // 25% (máx 138 pts)
    cumplimientoFitosanitario: PilarAgroScoreDetalle; // 20% (máx 110 pts)
    disciplinaBitacoraFlujo: PilarAgroScoreDetalle; // 20% (máx 109 pts)
  };
  recomendacionesSubirScore: RecomendacionSubirScore[];
  tieneParcelaDelimitadaEUDR: boolean;
  areaParcelaDelimitadaTareas: number | null;
  registrosBitacoraTotales: number;
}

const PARCELA_EUDR_STORAGE_KEY = "agrointeligencia_rd_parcela_eudr_v1";
export const PARCELA_EUDR_UPDATED_EVENT = "agro:parcela-eudr-updated";

export function guardarParcelaTrazadaEnSesion(
  trazabilidad: ResultadoTrazabilidadParcelaEUDR | null
): void {
  try {
    if (!trazabilidad) {
      localStorage.removeItem(PARCELA_EUDR_STORAGE_KEY);
    } else {
      localStorage.setItem(
        PARCELA_EUDR_STORAGE_KEY,
        JSON.stringify(trazabilidad)
      );
    }
  } catch {
    // Ignore storage error
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PARCELA_EUDR_UPDATED_EVENT));
  }
}

export function obtenerParcelaTrazadaDeSesion(): ResultadoTrazabilidadParcelaEUDR | null {
  try {
    const raw = localStorage.getItem(PARCELA_EUDR_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as ResultadoTrazabilidadParcelaEUDR;
    }
  } catch {
    // Fallback
  }
  return null;
}

export function obtenerTotalRegistrosBitacora(): number {
  let total = 0;
  try {
    const snaps = obtenerSnapshotsBitacora();
    total += snaps.length;
  } catch {
    // Ignore
  }
  try {
    const rawCuaderno = localStorage.getItem("agrointeligencia_rd_cuaderno_v2");
    if (rawCuaderno) {
      const parsed = JSON.parse(rawCuaderno);
      if (Array.isArray(parsed)) {
        total += parsed.length;
      }
    }
  } catch {
    // Ignore
  }
  return total;
}

/**
 * Calcula en tiempo real el Agro-Score RD (300 - 850 puntos) consolidando:
 * 1. Riesgo Climático de la Zona (35% -> máx 193 pts sobre base 300)
 * 2. Trazabilidad y Formalidad Geoespacial EUDR (25% -> máx 138 pts)
 * 3. Cumplimiento Fitosanitario y Calendario de Vedas (20% -> máx 110 pts)
 * 4. Disciplina de Gestión, Bitácora y Flujo de Caja LATAM (20% -> máx 109 pts)
 */
export function calcularAgroScoreRuralRD(params: {
  provincia: Provincia;
  telemetria: TelemetriaProvinciaCompleta;
  perfilCultivo: PerfilCultivoDominicano;
  rentabilidad: ResultadoRentabilidadMercaSD;
  evaluacionCalendario: EvaluacionCalendarioFenologico;
  riesgoClimatico3DPctOverride?: number | null;
  parcelaEUDROverride?: ResultadoTrazabilidadParcelaEUDR | null;
  registrosBitacoraOverride?: number;
}): ResultadoAgroScoreRD {
  const {
    provincia,
    telemetria,
    perfilCultivo,
    rentabilidad,
    evaluacionCalendario,
    riesgoClimatico3DPctOverride,
    parcelaEUDROverride,
    registrosBitacoraOverride,
  } = params;

  // Base mínima estándar FinTech (300 pts) + 550 pts dinámicos = 850 pts máx
  const BASE_MINIMA = 300;

  // -------------------------------------------------------------------------
  // PILAR 1: Riesgo Climático de la Zona (35% del peso -> máx 193 pts)
  // -------------------------------------------------------------------------
  const maxClimaPts = 193;
  const riesgoVolumetrico =
    typeof riesgoClimatico3DPctOverride === "number"
      ? riesgoClimatico3DPctOverride
      : calcularRiesgoVolumetricoProvincia(provincia, 3, "Normal", telemetria)
          .porcentajeRiesgoTotal;

  // A menor porcentaje de riesgo climático (0-100%), mayor puntaje obtenido
  const ratioResilienciaClima = Math.max(
    0.12,
    Math.min(0.96, (100 - riesgoVolumetrico) / 100)
  );
  const puntosClima = Math.round(maxClimaPts * ratioResilienciaClima);

  const estadoClima: PilarAgroScoreDetalle["estado"] =
    riesgoVolumetrico < 25
      ? "Optimo"
      : riesgoVolumetrico <= 60
      ? "Intermedio"
      : "Alerta";

  const pilarClima: PilarAgroScoreDetalle = {
    id: "clima_3d",
    nombre: "1. Riesgo Climático Volumétrico 3D",
    pesoPorcentaje: 35,
    puntosObtenidos: puntosClima,
    puntosMaximos: maxClimaPts,
    estado: estadoClima,
    resumenEstado: `Exposición climática en ${provincia.nombre}: ${riesgoVolumetrico}% (${
      riesgoVolumetrico < 25
        ? "Zona de Alta Resiliencia"
        : riesgoVolumetrico <= 60
        ? "Riesgo Moderado"
        : "Zona de Riesgo Crítico"
    })`,
  };

  // -------------------------------------------------------------------------
  // PILAR 2: Trazabilidad y Formalidad Geoespacial EUDR (25% -> máx 138 pts)
  // -------------------------------------------------------------------------
  const maxTrazabilidadPts = 138;
  const parcelaActiva =
    parcelaEUDROverride !== undefined
      ? parcelaEUDROverride
      : obtenerParcelaTrazadaDeSesion();

  let puntosTrazabilidad = 58; // Puntaje base si solo seleccionó provincia sin polígono de parcela
  let estadoTrazabilidad: PilarAgroScoreDetalle["estado"] = "Intermedio";
  let resumenTrazabilidad =
    "Finca aún sin polígono GPS delimitado en el Mapa 3D (Trazabilidad a nivel provincial)";

  if (parcelaActiva && parcelaActiva.vertices.length >= 3) {
    if (parcelaActiva.cumpleEUDR) {
      puntosTrazabilidad = maxTrazabilidadPts; // 138 pts (+80 pts sobre base)
      estadoTrazabilidad = "Optimo";
      resumenTrazabilidad = `Polígono GPS verificado (${parcelaActiva.areaTareasDominicanas} tareas) · 100% libre de áreas protegidas SINAP (${parcelaActiva.folioCertificado})`;
    } else {
      puntosTrazabilidad = 28;
      estadoTrazabilidad = "Alerta";
      resumenTrazabilidad = `Alerta SINAP: Polígono solapa con ${parcelaActiva.areaProtegidaMasCercana}. Requiere reubicación fuera de zona protegida.`;
    }
  }

  const pilarTrazabilidad: PilarAgroScoreDetalle = {
    id: "trazabilidad_eudr",
    nombre: "2. Trazabilidad Geoespacial (EUDR)",
    pesoPorcentaje: 25,
    puntosObtenidos: puntosTrazabilidad,
    puntosMaximos: maxTrazabilidadPts,
    estado: estadoTrazabilidad,
    resumenEstado: resumenTrazabilidad,
  };

  // -------------------------------------------------------------------------
  // PILAR 3: Cumplimiento Fitosanitario y Calendario (20% -> máx 110 pts)
  // -------------------------------------------------------------------------
  const maxFitoPts = 110;
  let puntosFito = maxFitoPts;
  let penalizacionVedaActiva = 0;
  let estadoFito: PilarAgroScoreDetalle["estado"] = "Optimo";
  let resumenFito = `Siembra en ventana óptima para ${perfilCultivo.nombre} en ${provincia.nombre} (Respetando Vedas Oficiales)`;

  if (evaluacionCalendario.siembraEnVedaDetectada) {
    puntosFito = 0;
    penalizacionVedaActiva = 45; // Penalización regulatoria directa por intentar financiar cultivo en Veda Oficial
    estadoFito = "Alerta";
    resumenFito = `Penalización por Veda Oficial Activa en ${provincia.nombre} (Mosca Blanca / Res. Ministerio de Agricultura).`;
  } else if (evaluacionCalendario.mesActualEstado === "cosecha") {
    puntosFito = 82;
    estadoFito = "Intermedio";
    resumenFito = `Mes en ventana de transición/cosecha para ${perfilCultivo.nombre}; programar en mes óptimo suma +28 pts.`;
  }

  const pilarFito: PilarAgroScoreDetalle = {
    id: "cumplimiento_veda",
    nombre: "3. Cumplimiento Fitosanitario y Vedas",
    pesoPorcentaje: 20,
    puntosObtenidos: puntosFito,
    puntosMaximos: maxFitoPts,
    estado: estadoFito,
    resumenEstado: resumenFito,
  };

  // -------------------------------------------------------------------------
  // PILAR 4: Disciplina de Gestión, Bitácora y Flujo LATAM (20% -> máx 109 pts)
  // -------------------------------------------------------------------------
  const maxDisciplinaPts = 109;
  const numRegistrosBitacora =
    typeof registrosBitacoraOverride === "number"
      ? registrosBitacoraOverride
      : obtenerTotalRegistrosBitacora();

  const benchmark = calcularBenchmarkCompetitividadLatam(
    telemetria,
    perfilCultivo,
    rentabilidad
  );

  // 55 pts por viabilidad de flujo de caja / Benchmark LATAM + 54 pts por disciplina de registros en Mi Bitácora
  const ptsFlujoYBenchmark =
    rentabilidad.rentabilidadRoiPct >= 30 &&
    benchmark.brechas.brechaCostoUnitarioPct <= 18
      ? 55
      : rentabilidad.rentabilidadRoiPct >= 12
      ? 42
      : 24;

  const ptsBitacora = Math.min(54, numRegistrosBitacora * 14);
  const puntosDisciplina = Math.min(
    maxDisciplinaPts,
    ptsFlujoYBenchmark + ptsBitacora
  );

  const estadoDisciplina: PilarAgroScoreDetalle["estado"] =
    puntosDisciplina >= 88
      ? "Optimo"
      : puntosDisciplina >= 55
      ? "Intermedio"
      : "Alerta";

  const pilarDisciplina: PilarAgroScoreDetalle = {
    id: "disciplina_bitacora",
    nombre: "4. Disciplina de Bitácora y Flujo LATAM",
    pesoPorcentaje: 20,
    puntosObtenidos: puntosDisciplina,
    puntosMaximos: maxDisciplinaPts,
    estado: estadoDisciplina,
    resumenEstado: `${numRegistrosBitacora} registros técnicos en Mi Bitácora · ROI proyectado: ${rentabilidad.rentabilidadRoiPct}% (Brecha LATAM: ${benchmark.brechas.brechaCostoUnitarioPct > 0 ? "+" : ""}${benchmark.brechas.brechaCostoUnitarioPct}%)`,
  };

  // -------------------------------------------------------------------------
  // CONSOLIDACIÓN DEL PUNTAJE FINAL (300 - 850 PUNTOS)
  // -------------------------------------------------------------------------
  const sumaBruta =
    BASE_MINIMA +
    puntosClima +
    puntosTrazabilidad +
    puntosFito +
    puntosDisciplina -
    penalizacionVedaActiva;

  const puntajeTotal = Math.max(300, Math.min(850, Math.round(sumaBruta)));

  let categoria: CategoriaAgroScore = "Elegible Estándar";
  let colorHex = "#F59E0B"; // Ámbar (550 - 699)
  let tasaPreferencialSugeridaPct = 9.5;

  if (puntajeTotal >= 700) {
    categoria = "Productor AAA / Tasa Preferencial";
    colorHex = "#10B981"; // Verde Esmeralda (700 - 850)
    tasaPreferencialSugeridaPct = 6.5; // Tasa preferencial verde / BAGRICOLA AAA
  } else if (puntajeTotal < 550) {
    categoria = "Riesgo Alto / Requiere Garantía";
    colorHex = "#F43F5E"; // Rojo Carmesí (300 - 549)
    tasaPreferencialSugeridaPct = 14.0;
  }

  // -------------------------------------------------------------------------
  // RECOMENDACIONES ACCIONABLES: "CÓMO SUBIR TU AGRO-SCORE"
  // -------------------------------------------------------------------------
  const recomendaciones: RecomendacionSubirScore[] = [];

  if (!parcelaActiva || !parcelaActiva.cumpleEUDR) {
    const ptsGanar = maxTrazabilidadPts - puntosTrazabilidad;
    if (ptsGanar > 0) {
      recomendaciones.push({
        id: "rec-eudr",
        accionKey: "delimitar_finca",
        puntosDisponibles: ptsGanar,
        titulo: `+${ptsGanar} pts disponibles si delimitas tu finca en el Mapa 3D`,
        descripcion:
          "Traza o valida el polígono GPS de tu parcela fuera de áreas protegidas SINAP para certificar cumplimiento EUDR.",
      });
    }
  }

  if (evaluacionCalendario.siembraEnVedaDetectada) {
    const ptsGanar = maxFitoPts + penalizacionVedaActiva;
    recomendaciones.push({
      id: "rec-veda",
      accionKey: "ajustar_calendario",
      puntosDisponibles: ptsGanar,
      titulo: `+${ptsGanar} pts disponibles si programas la siembra fuera de Veda Oficial`,
      descripcion: `Cambia la fecha de siembra en el Calendario Fenológico fuera del período de Veda en ${provincia.nombre} (Octubre - Mayo).`,
    });
  } else if (puntosFito < maxFitoPts) {
    const ptsGanar = maxFitoPts - puntosFito;
    recomendaciones.push({
      id: "rec-ventana",
      accionKey: "ajustar_calendario",
      puntosDisponibles: ptsGanar,
      titulo: `+${ptsGanar} pts disponibles al sincronizar con Ventana Óptima de Siembra`,
      descripcion:
        "Selecciona un mes con semáforo Verde en el Calendario Fenológico para maximizar rendimiento y precio en Merca SD.",
    });
  }

  if (ptsBitacora < 54) {
    const ptsGanar = 54 - ptsBitacora;
    recomendaciones.push({
      id: "rec-bitacora",
      accionKey: "guardar_bitacora",
      puntosDisponibles: ptsGanar,
      titulo: `+${ptsGanar} pts disponibles registrando tu plan técnico en Mi Bitácora`,
      descripcion:
        "Guarda tus cálculos de fertilización NPK, riego y flujo de caja en Mi Bitácora para demostrar trazabilidad operativa al banco.",
    });
  }

  if (riesgoVolumetrico >= 35) {
    const ptsGanar = Math.max(15, maxClimaPts - puntosClima);
    recomendaciones.push({
      id: "rec-clima",
      accionKey: "mitigar_clima_3d",
      puntosDisponibles: ptsGanar,
      titulo: `+${ptsGanar} pts potenciales evaluando escenario en Mapa 3D de Riesgo`,
      descripcion:
        "Inspecciona la proyección volumétrica a 3, 6 y 12 meses y anexa mitigación de drenaje/riego presurizado.",
    });
  }

  const selloValidacionFintech = `AGROSCORE-${provincia.codigo_iso}-${puntajeTotal}-${
    puntajeTotal >= 700 ? "AAA" : puntajeTotal >= 550 ? "STD" : "GAR"
  }`;

  return {
    puntajeTotal,
    categoria,
    colorHex,
    tasaPreferencialSugeridaPct,
    selloValidacionFintech,
    pilares: {
      riesgoClimaticoZona: pilarClima,
      trazabilidadGeoespacial: pilarTrazabilidad,
      cumplimientoFitosanitario: pilarFito,
      disciplinaBitacoraFlujo: pilarDisciplina,
    },
    recomendacionesSubirScore: recomendaciones.slice(0, 3),
    tieneParcelaDelimitadaEUDR: Boolean(
      parcelaActiva && parcelaActiva.cumpleEUDR
    ),
    areaParcelaDelimitadaTareas: parcelaActiva
      ? parcelaActiva.areaTareasDominicanas
      : null,
    registrosBitacoraTotales: numRegistrosBitacora,
  };
}
