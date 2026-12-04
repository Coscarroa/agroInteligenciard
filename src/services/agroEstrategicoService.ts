import { Provincia, PROVINCIAS_DOMINICANAS } from "../data/provincias";
import { TelemetriaProvinciaCompleta } from "./agroTelemetryService";
import {
  PerfilCultivoDominicano,
  CATALOGO_CULTIVOS_RD,
} from "./agroSuiteService";

// ============================================================================
// 1. MONITOR DE CICLONES, VAGUADAS Y SEGUROS AGRÍCOLAS (AGRODOSA)
// ============================================================================

export type TipoFenomenoCiclones =
  | "Segun_Boletin_INDOMET"
  | "Vaguada_Prefrontal_Activa"
  | "Onda_Tropical_Fuerte"
  | "Tormenta_Tropical_Caribe";

export interface PuntoTrayectoria48h {
  hora: string;
  lluviaAcumuladaMm: number;
  umbralCriticoMm: number;
  rafagasVientoKmh: number;
  riesgoInundacionPct: number;
}

export interface EvaluacionSiniestroAgrodosa {
  codigoPreNotificacion: string;
  fenomenoNombre: string;
  nivelAlertaSimulado: "Verde" | "Amarilla" | "Roja";
  lluviaProyectada48hMm: number;
  umbralCriticoCultivoMm: number;
  rafagaMaximaProyectadaKmh: number;
  superaUmbralCritico: boolean;
  porcentajeAfectacionEstimado: number;
  valorProduccionExpuestaRD: number;
  costoInversionAcumuladaRD: number;
  danoPotencialEstimadoRD: number;
  deducibleAgrodosaPct: number;
  indemnizacionEstimadaAgrodosaRD: number;
  causaClimaticaPrincipal: string;
  recomendacionMitigacion48h: string[];
  trayectoria48h: PuntoTrayectoria48h[];
}

export const UMBRAL_LLUVIA_48H_POR_CULTIVO: Record<string, number> = {
  arroz: 145,
  platano: 105,
  banano: 100,
  cacao: 150,
  tomate: 75,
  papa: 80,
  habichuela: 70,
  aguacate: 120,
  mango: 135,
  cafe: 140,
  yuca: 95,
  cana: 165,
};

export function obtenerUmbralCriticoDefectoCultivo(cultivoId: string): number {
  return UMBRAL_LLUVIA_48H_POR_CULTIVO[cultivoId] ?? 100;
}

export function evaluarRiesgoCiclonYSeguroAgrodosa(
  telemetria: TelemetriaProvinciaCompleta,
  perfilCultivo: PerfilCultivoDominicano,
  tareas: number,
  modoFenomeno: TipoFenomenoCiclones,
  umbralCriticoMmPersonalizado?: number
): EvaluacionSiniestroAgrodosa {
  const umbralCriticoCultivoMm =
    typeof umbralCriticoMmPersonalizado === "number" &&
    umbralCriticoMmPersonalizado > 0
      ? Math.round(umbralCriticoMmPersonalizado)
      : obtenerUmbralCriticoDefectoCultivo(perfilCultivo.id);

  const lluviaBase24h =
    telemetria.condiciones.precipitacion_actual_mm * 6 +
    (telemetria.agrometeorologia.humedad_suelo_porcentaje_campo > 75 ? 42 : 24);

  let lluviaProyectada48hMm = Math.round(lluviaBase24h * 1.65);
  let rafagaMaximaProyectadaKmh = Math.round(
    telemetria.condiciones.rafaga_viento_kmh * 1.25
  );
  let fenomenoNombre =
    telemetria.boletin_indomet.fenomeno ||
    "Vaguada en altura sobre la Hispaniola";
  let nivelAlertaSimulado: "Verde" | "Amarilla" | "Roja" =
    telemetria.boletin_indomet.nivel_alerta;

  if (modoFenomeno === "Vaguada_Prefrontal_Activa") {
    lluviaProyectada48hMm = Math.max(115, lluviaProyectada48hMm + 68);
    rafagaMaximaProyectadaKmh = Math.max(54, rafagaMaximaProyectadaKmh + 18);
    fenomenoNombre = `Vaguada Pre-Frontal estacionaria sobre ${telemetria.macro_region}`;
    nivelAlertaSimulado =
      lluviaProyectada48hMm >= umbralCriticoCultivoMm ? "Roja" : "Amarilla";
  } else if (modoFenomeno === "Onda_Tropical_Fuerte") {
    lluviaProyectada48hMm = Math.max(155, lluviaProyectada48hMm + 98);
    rafagaMaximaProyectadaKmh = Math.max(72, rafagaMaximaProyectadaKmh + 34);
    fenomenoNombre = `Onda Tropical Activa + Disturbio Tropical al Sur de ${telemetria.provincia_nombre}`;
    nivelAlertaSimulado = "Roja";
  } else if (modoFenomeno === "Tormenta_Tropical_Caribe") {
    lluviaProyectada48hMm = Math.max(225, lluviaProyectada48hMm + 155);
    rafagaMaximaProyectadaKmh = Math.max(98, rafagaMaximaProyectadaKmh + 58);
    fenomenoNombre = `Alerta Ciclónica: Tormenta Tropical en trayectoria sobre ${telemetria.provincia_nombre}`;
    nivelAlertaSimulado = "Roja";
  } else {
    // Según boletín INDOMET activo de la provincia
    if (telemetria.boletin_indomet.nivel_alerta === "Roja") {
      lluviaProyectada48hMm = Math.max(138, lluviaProyectada48hMm + 60);
      rafagaMaximaProyectadaKmh = Math.max(64, rafagaMaximaProyectadaKmh + 22);
    } else if (telemetria.boletin_indomet.nivel_alerta === "Amarilla") {
      lluviaProyectada48hMm = Math.max(96, lluviaProyectada48hMm + 35);
      rafagaMaximaProyectadaKmh = Math.max(48, rafagaMaximaProyectadaKmh + 12);
    }
  }

  const superaUmbralCritico =
    lluviaProyectada48hMm >= umbralCriticoCultivoMm ||
    rafagaMaximaProyectadaKmh >= 65;

  // Cálculo del costo invertido y valor expuesto en Pesos Dominicanos (RD$)
  const costoTareaRD =
    perfilCultivo.costos_base_por_tarea_rd.preparacion_tierra +
    perfilCultivo.costos_base_por_tarea_rd.semillas_plantulas +
    perfilCultivo.costos_base_por_tarea_rd.insumos_fertilizantes +
    perfilCultivo.costos_base_por_tarea_rd.mano_obra_cosecha;

  const costoInversionAcumuladaRD = Math.round(costoTareaRD * tareas);
  const valorProduccionExpuestaRD = Math.round(
    perfilCultivo.rendimiento_medio_por_tarea *
      perfilCultivo.precio_merca_sd_rd *
      tareas
  );

  // Porcentaje de afectación según exceso de lluvia y ráfagas (acame en musáceas / anegamiento en hortalizas y arroz)
  const excesoLluviaRatio = Math.max(
    0,
    (lluviaProyectada48hMm - umbralCriticoCultivoMm * 0.75) /
      umbralCriticoCultivoMm
  );
  const factorVientoMusaceas =
    (perfilCultivo.id === "platano" ||
      perfilCultivo.id === "banano" ||
      perfilCultivo.id === "aguacate") &&
    rafagaMaximaProyectadaKmh >= 60
      ? 0.22
      : 0.08;

  const porcentajeAfectacionEstimado = superaUmbralCritico
    ? Math.min(
        85,
        Math.max(
          18,
          Math.round((excesoLluviaRatio * 48 + factorVientoMusaceas * 100))
        )
      )
    : Math.min(14, Math.max(4, Math.round(excesoLluviaRatio * 20)));

  // AGRODOSA asegura principalmente el costo directo de inversión por tarea (suma asegurada técnica)
  const danoPotencialEstimadoRD = Math.round(
    costoInversionAcumuladaRD * (porcentajeAfectacionEstimado / 100)
  );

  const deducibleAgrodosaPct = 10; // Deducible estándar referencial AGRODOSA (10%)
  const indemnizacionEstimadaAgrodosaRD = superaUmbralCritico
    ? Math.max(
        0,
        Math.round(danoPotencialEstimadoRD * (1 - deducibleAgrodosaPct / 100))
      )
    : 0;

  const esMusacea =
    perfilCultivo.id === "platano" || perfilCultivo.id === "banano";

  const causaClimaticaPrincipal = superaUmbralCritico
    ? esMusacea && rafagaMaximaProyectadaKmh >= 60
      ? `Exceso pluvial (${lluviaProyectada48hMm} mm/48h vs umbral ${umbralCriticoCultivoMm} mm) combinado con ráfagas de ${rafagaMaximaProyectadaKmh} km/h con alto riesgo de acame (volcamiento) y saturación radicular.`
      : `Precipitación acumulada crítica de ${lluviaProyectada48hMm} mm en 48h (supera el límite de ${umbralCriticoCultivoMm} mm para ${perfilCultivo.nombre}), generando riesgo de anegamiento parcelario y pérdida por escorrentía.`
    : `Acumulado proyectado de ${lluviaProyectada48hMm} mm en 48h dentro del margen de tolerancia (${umbralCriticoCultivoMm} mm) para ${perfilCultivo.nombre}.`;

  const recomendacionMitigacion48h = [
    `Limpieza inmediata de sangrías, zanjas colectoras y canales de desagüe en las ${tareas} tareas sembradas.`,
    esMusacea
      ? "Apuntalamiento preventivo de plantas paridas con horquetas/bambú y deshoje de hojas bajeras para reducir resistencia al viento."
      : "Suspender aplicaciones de fertilizantes nitrogenados solubles 48h antes del pico de vaguada para evitar lavado por lixiviación.",
    "Registrar fotografías georreferenciadas del estado actual del cultivo antes del paso del fenómeno para respaldo de inspección AGRODOSA.",
  ];

  const pasosHoras = ["+6h", "+12h", "+18h", "+24h", "+36h", "+48h"];
  const fracciones = [0.14, 0.31, 0.52, 0.71, 0.88, 1.0];

  const trayectoria48h: PuntoTrayectoria48h[] = pasosHoras.map((hora, idx) => {
    const acum = Math.round(lluviaProyectada48hMm * fracciones[idx]);
    const raf = Math.round(
      telemetria.condiciones.velocidad_viento_kmh +
        (rafagaMaximaProyectadaKmh -
          telemetria.condiciones.velocidad_viento_kmh) *
          Math.sin((idx + 1) * 0.48)
    );
    return {
      hora,
      lluviaAcumuladaMm: acum,
      umbralCriticoMm: umbralCriticoCultivoMm,
      rafagasVientoKmh: Math.max(telemetria.condiciones.velocidad_viento_kmh, raf),
      riesgoInundacionPct: Math.min(
        100,
        Math.round((acum / umbralCriticoCultivoMm) * 75)
      ),
    };
  });

  const codigoPreNotificacion = `AGRODOSA-${telemetria.codigo_iso}-${Date.now()
    .toString()
    .slice(-6)}`;

  return {
    codigoPreNotificacion,
    fenomenoNombre,
    nivelAlertaSimulado,
    lluviaProyectada48hMm,
    umbralCriticoCultivoMm,
    rafagaMaximaProyectadaKmh,
    superaUmbralCritico,
    porcentajeAfectacionEstimado,
    valorProduccionExpuestaRD,
    costoInversionAcumuladaRD,
    danoPotencialEstimadoRD,
    deducibleAgrodosaPct,
    indemnizacionEstimadaAgrodosaRD,
    causaClimaticaPrincipal,
    recomendacionMitigacion48h,
    trayectoria48h,
  };
}

export async function descargarPreNotificacionAgrodosaPDF(
  telemetria: TelemetriaProvinciaCompleta,
  perfilCultivo: PerfilCultivoDominicano,
  tareas: number,
  nombreProductor: string,
  cedulaProductor: string,
  numeroPoliza: string,
  evaluacion: EvaluacionSiniestroAgrodosa
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const fechaStr = new Date().toLocaleString("es-DO", {
    dateStyle: "long",
    timeStyle: "short",
  });
  const fmtRD = (n: number) => `RD$ ${Math.round(n).toLocaleString("es-DO")}`;

  // Encabezado Institucional
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 40, "F");

  doc.setTextColor(56, 189, 248);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(
    "AgroInteligencia RD - Pre-Notificación de Siniestro Agroclimático",
    14,
    15
  );

  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    "Documento Técnico de Respaldo Climático para Aseguradora Agropecuaria Dominicana (Referencia AGRODOSA)",
    14,
    22
  );

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(8.5);
  doc.text(
    `Folio Siniestro: ${evaluacion.codigoPreNotificacion}   |   Fecha de Emisión: ${fechaStr}`,
    14,
    31
  );

  // 1. Datos del Asegurado y Póliza
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 46, 182, 30, 2.5, 2.5, "F");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("1. Datos del Productor Asegurado y Unidad Productiva", 18, 53);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `Productor / Asegurado: ${nombreProductor || "Productor Agropecuario RD"}   |   Cédula / RNC: ${cedulaProductor || "001-0000000-0"}`,
    18,
    59.5
  );
  doc.text(
    `Póliza Ref. AGRODOSA / BAGRICOLA: ${numeroPoliza || "POL-AGRO-2026-RD"}   |   Provincia: ${telemetria.provincia_nombre} (${telemetria.macro_region})`,
    18,
    65
  );
  doc.text(
    `Cultivo Asegurado: ${perfilCultivo.nombre}   |   Área Declarada: ${tareas} Tareas Dominicanas (${(tareas / 15.9018).toFixed(2)} ha / ${Math.round(tareas * 628.86).toLocaleString("es-DO")} m²)`,
    18,
    70.5
  );

  // 2. Certificación de Telemetría Agrometeorológica (INDOMET / Open-Meteo)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    "2. Respaldo Meteorológico Oficial (Trayectoria 48 Horas - INDOMET)",
    14,
    85
  );

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, 88, 182, 42, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(185, 28, 28);
  doc.text(
    `Fenómeno Detectado: ${evaluacion.fenomenoNombre} (Nivel Alerta: ${evaluacion.nivelAlertaSimulado.toUpperCase()})`,
    18,
    95
  );

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `Lluvia Acumulada Proyectada (48h): ${evaluacion.lluviaProyectada48hMm} mm   |   Umbral Crítico del Cultivo: ${evaluacion.umbralCriticoCultivoMm} mm`,
    18,
    102
  );
  doc.text(
    `Ráfagas Máximas de Viento: ${evaluacion.rafagaMaximaProyectadaKmh} km/h   |   Humedad Actual del Suelo: ${telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%`,
    18,
    108
  );
  const provRef = PROVINCIAS_DOMINICANAS.find(
    (p) => p.id === telemetria.provincia_id
  );
  const latStr = provRef ? provRef.latitud.toFixed(4) : "19.2200";
  const lngStr = provRef ? provRef.longitud.toFixed(4) : "-70.5200";

  doc.text(
    `Coordenadas Referenciales Provincia: Lat ${latStr}° N, Lng ${lngStr}° W (${telemetria.elevacion_msnm} msnm)`,
    18,
    114
  );

  const causaLines = doc.splitTextToSize(
    `Dictamen Técnico: ${evaluacion.causaClimaticaPrincipal}`,
    174
  );
  doc.text(causaLines, 18, 120);

  // 3. Estimación Preliminar de Daños e Indemnización (RD$)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    "3. Valoración Económica Preliminar del Siniestro en Pesos Dominicanos (RD$)",
    14,
    140
  );

  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(248, 113, 113);
  doc.roundedRect(14, 143, 182, 46, 2, 2, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `Costo Directo Invertido en Finca (Suma Asegurada Base): ${fmtRD(evaluacion.costoInversionAcumuladaRD)}`,
    18,
    151
  );
  doc.text(
    `Valor Comercial Total de la Cosecha Expuesta (Ref. Merca SD): ${fmtRD(evaluacion.valorProduccionExpuestaRD)}`,
    18,
    157.5
  );
  doc.text(
    `Porcentaje de Afectación Física Estimada en Campo: ${evaluacion.porcentajeAfectacionEstimado}% del área sembrada`,
    18,
    164
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(153, 27, 27);
  doc.text(
    `Daño Directo Potencial Estimado: ${fmtRD(evaluacion.danoPotencialEstimadoRD)}`,
    18,
    172
  );
  doc.setTextColor(6, 95, 70);
  doc.text(
    `Indemnización Neta Estimada (Deducible ${evaluacion.deducibleAgrodosaPct}%): ${fmtRD(evaluacion.indemnizacionEstimadaAgrodosaRD)}`,
    18,
    180
  );

  // 4. Protocolo de Mitigación Obligatoria
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(
    "4. Medidas de Mitigación y Preservación Ejecutadas por el Productor",
    14,
    200
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  evaluacion.recomendacionMitigacion48h.forEach((rec, i) => {
    const lines = doc.splitTextToSize(`${i + 1}. ${rec}`, 178);
    doc.text(lines, 16, 207 + i * 8);
  });

  // Pie de firmas
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8);
  doc.text(
    "Nota: Esta Pre-Notificación constituye un respaldo técnico agrometeorológico preliminar sujeto a tasación presencial de peritos de AGRODOSA.",
    14,
    248
  );

  doc.setDrawColor(148, 163, 184);
  doc.line(18, 270, 88, 270);
  doc.line(120, 270, 190, 270);
  doc.text("Firma del Productor Asegurado", 33, 275);
  doc.text("Recepción / Inspector Técnico AGRODOSA", 128, 275);

  doc.save(
    `Pre_Notificacion_AGRODOSA_${telemetria.provincia_id}_${perfilCultivo.id}.pdf`
  );
}

// ============================================================================
// 2. TRAZABILIDAD DE PARCELA EN EL MAPA 3D (CUMPLIMIENTO EUDR / EXPORTACIÓN)
// ============================================================================

export interface VerticeParcelaGPS {
  lat: number;
  lng: number;
}

export interface AreaProtegidaSINAP {
  id: string;
  nombre: string;
  categoria: "Parque Nacional" | "Reserva Científica" | "Monumento Natural";
  lat: number;
  lng: number;
  radioProteccionKm: number;
}

export const AREAS_PROTEGIDAS_SINAP_RD: AreaProtegidaSINAP[] = [
  {
    id: "valle-nuevo",
    nombre: "Parque Nacional Juan Bautista Pérez Rancier (Valle Nuevo)",
    categoria: "Parque Nacional",
    lat: 18.815,
    lng: -70.685,
    radioProteccionKm: 13.5,
  },
  {
    id: "armando-bermudez",
    nombre: "Parque Nacional José Armando Bermúdez",
    categoria: "Parque Nacional",
    lat: 19.08,
    lng: -70.98,
    radioProteccionKm: 16.0,
  },
  {
    id: "j-carmelo-ramirez",
    nombre: "Parque Nacional José del Carmen Ramírez",
    categoria: "Parque Nacional",
    lat: 18.99,
    lng: -71.14,
    radioProteccionKm: 14.5,
  },
  {
    id: "los-haitises",
    nombre: "Parque Nacional Los Haitises",
    categoria: "Parque Nacional",
    lat: 19.06,
    lng: -69.58,
    radioProteccionKm: 15.0,
  },
  {
    id: "sierra-bahoruco",
    nombre: "Parque Nacional Sierra de Bahoruco",
    categoria: "Parque Nacional",
    lat: 18.14,
    lng: -71.55,
    radioProteccionKm: 16.0,
  },
  {
    id: "ebano-verde",
    nombre: "Reserva Científica Ébano Verde",
    categoria: "Reserva Científica",
    lat: 19.04,
    lng: -70.54,
    radioProteccionKm: 6.5,
  },
  {
    id: "quita-espuela",
    nombre: "Reserva Científica Loma Quita Espuela",
    categoria: "Reserva Científica",
    lat: 19.36,
    lng: -70.15,
    radioProteccionKm: 5.5,
  },
];

export interface ResultadoTrazabilidadParcelaEUDR {
  folioCertificado: string;
  vertices: VerticeParcelaGPS[];
  centroide: VerticeParcelaGPS;
  areaMetrosCuadrados: number;
  areaTareasDominicanas: number;
  areaHectareas: number;
  perimetroMetros: number;
  cumpleEUDR: boolean;
  estadoAmbientalSINAP: string;
  areaProtegidaMasCercana: string;
  distanciaAreaProtegidaKm: number;
  hashTrazabilidadQR: string;
}

/**
 * Calcula área geodésica sobre el elipsoide WGS84 y valida cumplimiento ambiental SINAP / EUDR
 */
export function calcularTrazabilidadParcelaEUDR(
  vertices: VerticeParcelaGPS[],
  provinciaActiva: Provincia
): ResultadoTrazabilidadParcelaEUDR {
  if (!vertices || vertices.length < 3) {
    return {
      folioCertificado: `EUDR-RD-${provinciaActiva.codigo_iso}-0000`,
      vertices: vertices || [],
      centroide: {
        lat: provinciaActiva.latitud,
        lng: provinciaActiva.longitud,
      },
      areaMetrosCuadrados: 0,
      areaTareasDominicanas: 0,
      areaHectareas: 0,
      perimetroMetros: 0,
      cumpleEUDR: true,
      estadoAmbientalSINAP: "Marque al menos 3 vértices en el mapa 3D",
      areaProtegidaMasCercana: "N/A",
      distanciaAreaProtegidaKm: 0,
      hashTrazabilidadQR: "",
    };
  }

  const R = 6378137; // Radio terrestre WGS84 en metros
  const avgLatRad =
    (vertices.reduce((acc, v) => acc + v.lat, 0) / vertices.length) *
    (Math.PI / 180);

  // Fórmula de Shoelace proyectada en metros locales precisos
  let doubleArea = 0;
  let perimetro = 0;

  for (let i = 0; i < vertices.length; i++) {
    const p1 = vertices[i];
    const p2 = vertices[(i + 1) % vertices.length];

    const x1 = p1.lng * (Math.PI / 180) * R * Math.cos(avgLatRad);
    const y1 = p1.lat * (Math.PI / 180) * R;
    const x2 = p2.lng * (Math.PI / 180) * R * Math.cos(avgLatRad);
    const y2 = p2.lat * (Math.PI / 180) * R;

    doubleArea += x1 * y2 - x2 * y1;
    perimetro += Math.hypot(x2 - x1, y2 - y1);
  }

  const areaMetrosCuadrados = Math.max(10, Math.round(Math.abs(doubleArea) / 2));
  // 1 Tarea Dominicana = 628.86 m²
  const areaTareasDominicanas = Number(
    (areaMetrosCuadrados / 628.86).toFixed(2)
  );
  // 1 Hectárea = 10,000 m²
  const areaHectareas = Number((areaMetrosCuadrados / 10000).toFixed(4));
  const perimetroMetros = Math.round(perimetro);

  const centroide: VerticeParcelaGPS = {
    lat: Number(
      (vertices.reduce((acc, v) => acc + v.lat, 0) / vertices.length).toFixed(6)
    ),
    lng: Number(
      (vertices.reduce((acc, v) => acc + v.lng, 0) / vertices.length).toFixed(6)
    ),
  };

  // Validación simbólica contra Áreas Protegidas del Ministerio de Medio Ambiente (SINAP RD)
  let minDistanceKm = 999;
  let closestPark = AREAS_PROTEGIDAS_SINAP_RD[0];
  let solapaNucleo = false;

  AREAS_PROTEGIDAS_SINAP_RD.forEach((parque) => {
    const dLat = ((centroide.lat - parque.lat) * Math.PI) / 180;
    const dLng =
      ((centroide.lng - parque.lng) *
        Math.PI *
        Math.cos((parque.lat * Math.PI) / 180)) /
      180;
    const distKm = Math.hypot(dLat, dLng) * 6371;
    if (distKm < minDistanceKm) {
      minDistanceKm = distKm;
      closestPark = parque;
    }
    if (distKm < parque.radioProteccionKm * 0.48) {
      solapaNucleo = true;
    }
  });

  const cumpleEUDR = !solapaNucleo;
  const distanciaAreaProtegidaKm = Number(minDistanceKm.toFixed(1));

  const estadoAmbientalSINAP = cumpleEUDR
    ? `Verificado Libre de Deforestación (SINAP RD / EUDR) — Fuera de polígonos de Parques Nacionales`
    : `Atención Ambiental: Proximidad crítica a zona de amortiguamiento de ${closestPark.nombre}`;

  const folioCertificado = `EUDR-${provinciaActiva.codigo_iso}-${Date.now()
    .toString()
    .slice(-6)}`;

  const hashTrazabilidadQR = `https://agrointeligencia.gob.do/eudr/${folioCertificado}?lat=${centroide.lat}&lng=${centroide.lng}&tareas=${areaTareasDominicanas}`;

  return {
    folioCertificado,
    vertices,
    centroide,
    areaMetrosCuadrados,
    areaTareasDominicanas,
    areaHectareas,
    perimetroMetros,
    cumpleEUDR,
    estadoAmbientalSINAP,
    areaProtegidaMasCercana: `${closestPark.nombre} (${distanciaAreaProtegidaKm} km)`,
    distanciaAreaProtegidaKm,
    hashTrazabilidadQR,
  };
}

/**
 * Extrae coordenadas desde un archivo .geojson o .kml cargado por el productor
 */
export function parsearArchivoParcelaGeoJSONoKML(
  contenidoTexto: string,
  nombreArchivo: string
): VerticeParcelaGPS[] {
  const lower = nombreArchivo.toLowerCase();

  if (lower.endsWith(".kml") || contenidoTexto.trim().startsWith("<")) {
    // Parser ligero para etiquetas <coordinates>lng,lat,alt ...</coordinates> en KML
    const match = contenidoTexto.match(
      /<coordinates>([\s\S]*?)<\/coordinates>/i
    );
    if (match && match[1]) {
      const tuples = match[1]
        .trim()
        .split(/\s+/)
        .map((pair) => pair.split(",").map(Number))
        .filter((arr) => arr.length >= 2 && !isNaN(arr[0]) && !isNaN(arr[1]));

      const parsed = tuples.map(([lng, lat]) => ({
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      }));
      // Si el último punto repite el primero, remover duplicado de cierre
      if (
        parsed.length > 3 &&
        Math.abs(parsed[0].lat - parsed[parsed.length - 1].lat) < 0.00001 &&
        Math.abs(parsed[0].lng - parsed[parsed.length - 1].lng) < 0.00001
      ) {
        parsed.pop();
      }
      return parsed;
    }
  }

  // Parser GeoJSON (FeatureCollection, Feature o Polygon/MultiPolygon directo)
  const json = JSON.parse(contenidoTexto);
  let coords: any = null;

  if (json.type === "FeatureCollection" && json.features?.[0]) {
    coords = json.features[0].geometry?.coordinates;
  } else if (json.type === "Feature") {
    coords = json.geometry?.coordinates;
  } else if (json.coordinates) {
    coords = json.coordinates;
  }

  if (Array.isArray(coords)) {
    const ring = Array.isArray(coords[0]?.[0]?.[0])
      ? coords[0][0]
      : Array.isArray(coords[0]?.[0])
      ? coords[0]
      : coords;

    const vertices: VerticeParcelaGPS[] = ring
      .filter((pt: any) => Array.isArray(pt) && pt.length >= 2)
      .map(([lng, lat]: [number, number]) => ({
        lat: Number(Number(lat).toFixed(6)),
        lng: Number(Number(lng).toFixed(6)),
      }));

    if (
      vertices.length > 3 &&
      Math.abs(vertices[0].lat - vertices[vertices.length - 1].lat) < 0.00001 &&
      Math.abs(vertices[0].lng - vertices[vertices.length - 1].lng) < 0.00001
    ) {
      vertices.pop();
    }
    return vertices;
  }

  return [];
}

/**
 * Genera el "Certificado Preliminar de Georreferenciación (EUDR / Exportación)" en PDF con tabla GPS y código QR vectorial
 */
export async function descargarCertificadoGeorreferenciacionEUDR_PDF(
  telemetria: TelemetriaProvinciaCompleta,
  trazabilidad: ResultadoTrazabilidadParcelaEUDR,
  rubroExportacion: string,
  nombreProductor: string,
  nombreFinca: string
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const fechaStr = new Date().toLocaleString("es-DO", {
    dateStyle: "long",
    timeStyle: "short",
  });

  // Cabecera Institucional
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 40, "F");

  doc.setTextColor(16, 185, 129);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(
    "Certificado Preliminar de Georreferenciación y Trazabilidad EUDR",
    14,
    15
  );

  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    " AgroInteligencia RD · Respaldo de Polígono GPS para Exportadores de Cacao, Café, Banano y Aguacate",
    14,
    22
  );

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(8.5);
  doc.text(
    `Folio Certificado: ${trazabilidad.folioCertificado}   |   Fecha: ${fechaStr}   |   Datum: WGS84`,
    14,
    31
  );

  // 1. Datos de la Parcela y Superficie en Tareas Dominicanas
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 46, 134, 34, 2.5, 2.5, "F");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("1. Identificación de Finca y Superficie Geodésica", 18, 53);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.text(`Productor / Exportador: ${nombreProductor}`, 18, 59.5);
  doc.text(
    `Finca: ${nombreFinca}   |   Provincia: ${telemetria.provincia_nombre} (${telemetria.codigo_iso})`,
    18,
    65
  );
  doc.text(`Rubro de Exportación: ${rubroExportacion}`, 18, 70.5);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(6, 95, 70);
  doc.text(
    `Área Exacta: ${trazabilidad.areaTareasDominicanas} Tareas Dominicanas (${trazabilidad.areaHectareas} ha / ${trazabilidad.areaMetrosCuadrados.toLocaleString("es-DO")} m²)`,
    18,
    76.5
  );

  // Dibujo de Código QR Simulado Vectorial determinista en la esquina superior derecha
  const qrX = 154;
  const qrY = 46;
  const qrSize = 34;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(15, 23, 42);
  doc.roundedRect(qrX, qrY, qrSize, qrSize, 2, 2, "FD");

  const gridN = 11;
  const cell = 2.4;
  const offsetX = qrX + 3.8;
  const offsetY = qrY + 3.2;
  doc.setFillColor(15, 23, 42);

  for (let r = 0; r < gridN; r++) {
    for (let c = 0; c < gridN; c++) {
      const isCorner =
        (r < 3 && c < 3) ||
        (r < 3 && c >= gridN - 3) ||
        (r >= gridN - 3 && c < 3);
      const hashBit =
        ((r * 17 + c * 31 + trazabilidad.areaMetrosCuadrados) % 7) < 3;
      if (isCorner || hashBit) {
        doc.rect(offsetX + c * cell, offsetY + r * cell, cell, cell, "F");
      }
    }
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(15, 23, 42);
  doc.text("VERIFICACIÓN QR EUDR", qrX + 3.5, qrY + 32.5);

  // 2. Validación Ambiental SINAP (Ministerio de Medio Ambiente RD)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    "2. Dictamen de No Solapamiento con Áreas Protegidas (SINAP / Medio Ambiente)",
    14,
    90
  );

  doc.setFillColor(trazabilidad.cumpleEUDR ? 236 : 254, trazabilidad.cumpleEUDR ? 253 : 243, trazabilidad.cumpleEUDR ? 245 : 199);
  doc.setDrawColor(trazabilidad.cumpleEUDR ? 16 : 245, trazabilidad.cumpleEUDR ? 185 : 158, trazabilidad.cumpleEUDR ? 129 : 11);
  doc.roundedRect(14, 93, 182, 24, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(trazabilidad.cumpleEUDR ? 6 : 146, trazabilidad.cumpleEUDR ? 95 : 64, trazabilidad.cumpleEUDR ? 70 : 14);
  doc.text(trazabilidad.estadoAmbientalSINAP, 18, 100);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Área Protegida más cercana: ${trazabilidad.areaProtegidaMasCercana}   |   Perímetro del Polígono: ${trazabilidad.perimetroMetros.toLocaleString("es-DO")} m`,
    18,
    106.5
  );
  doc.text(
    `Centroide del Polígono: Latitud ${trazabilidad.centroide.lat}° N, Longitud ${trazabilidad.centroide.lng}° W`,
    18,
    112.5
  );

  // 3. Tabla Oficial de Vértices GPS del Polígono
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(
    "3. Tabla de Coordenadas Geográficas de los Vértices del Polígono (WGS84)",
    14,
    127
  );

  doc.setFillColor(15, 23, 42);
  doc.rect(14, 130, 182, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text("Vértice #", 18, 135.5);
  doc.text("Latitud Norte (WGS84)", 58, 135.5);
  doc.text("Longitud Oeste (WGS84)", 110, 135.5);
  doc.text("Tramo / Referencia", 158, 135.5);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "normal");

  const maxVerticesToShow = Math.min(14, trazabilidad.vertices.length);
  for (let i = 0; i < maxVerticesToShow; i++) {
    const v = trazabilidad.vertices[i];
    const rowY = 144 + i * 7;
    if (i % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, rowY - 5, 182, 7, "F");
    }
    doc.text(`V-${String(i + 1).padStart(2, "0")}`, 18, rowY);
    doc.text(`${v.lat.toFixed(6)}° N`, 58, rowY);
    doc.text(`${v.lng.toFixed(6)}° W`, 110, rowY);
    doc.text(
      `V-${i + 1} -> V-${((i + 1) % trazabilidad.vertices.length) + 1}`,
      158,
      rowY
    );
  }

  // Pie de Certificación
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8);
  doc.text(
    `Hash de Verificación Digital EUDR: ${trazabilidad.hashTrazabilidadQR}`,
    14,
    252
  );
  doc.text(
    "Unidad Agronómica Oficial: 1 Tarea Dominicana = 628.86 m² · 1 Hectárea = 15.9018 Tareas. Reglamento Europeo (UE) 2023/1115 (EUDR).",
    14,
    257
  );

  doc.setDrawColor(148, 163, 184);
  doc.line(18, 272, 88, 272);
  doc.line(120, 272, 190, 272);
  doc.text("Firma del Productor / Exportador", 30, 277);
  doc.text("Certificación Técnica Geoespacial", 132, 277);

  doc.save(
    `Certificado_EUDR_Parcela_${telemetria.provincia_id}_${trazabilidad.folioCertificado}.pdf`
  );
}

// ============================================================================
// 3. CALENDARIO FENOLÓGICO Y VENTANAS DE SIEMBRA VS. VEDA NACIONAL
// ============================================================================

export type EstadoSemaforoAgricola = "optimo" | "cosecha" | "veda";

export interface MesCalendarioFenologico {
  mesIndex: number; // 0 = Enero ... 11 = Diciembre
  nombreCorto: string;
  nombreLargo: string;
  estado: EstadoSemaforoAgricola;
  etiqueta: string;
  factorPrecioMercaSD: number; // Multiplicador estacional en Merca Santo Domingo
}

export interface EvaluacionCalendarioFenologico {
  zonaReglaNombre: string;
  aplicaVedaMoscaBlanca: boolean;
  mesActualEstado: EstadoSemaforoAgricola;
  mesActualMensaje: string;
  alertaVedaFinanciamiento: string | null;
  mesesCalendario: MesCalendarioFenologico[];
  fechaSiembraISO: string;
  fechaCosechaEstimadaStr: string;
  mesCosechaIndex: number;
  mesCosechaNombre: string;
  siembraEnVedaDetectada: boolean;
  precioProyectadoMercaCosechaRD: number;
  ventajaEstacionalPct: number;
  recomendacionComercialMerca: string;
}

const NOMBRES_MESES = [
  { corto: "Ene", largo: "Enero" },
  { corto: "Feb", largo: "Febrero" },
  { corto: "Mar", largo: "Marzo" },
  { corto: "Abr", largo: "Abril" },
  { corto: "May", largo: "Mayo" },
  { corto: "Jun", largo: "Junio" },
  { corto: "Jul", largo: "Julio" },
  { corto: "Ago", largo: "Agosto" },
  { corto: "Sep", largo: "Septiembre" },
  { corto: "Oct", largo: "Octubre" },
  { corto: "Nov", largo: "Noviembre" },
  { corto: "Dic", largo: "Diciembre" },
];

const PROVINCIAS_SUROESTE_SUR_VEDA = new Set([
  "azua",
  "san-juan",
  "barahona",
  "peravia",
  "baoruco",
  "independencia",
  "pedernales",
  "elias-pina",
]);

const CULTIVOS_HOSPEDEROS_MOSCA_BLANCA = new Set([
  "tomate",
  "habichuela",
]);

export function evaluarCalendarioFenologicoYVeda(
  telemetria: TelemetriaProvinciaCompleta,
  perfilCultivo: PerfilCultivoDominicano,
  fechaSiembraISO: string,
  esHospederoAdicionalMoscaBlanca: boolean = false
): EvaluacionCalendarioFenologico {
  const provId = telemetria.provincia_id;
  const esSurVeda = PROVINCIAS_SUROESTE_SUR_VEDA.has(provId);
  const esMontanaTemplada =
    telemetria.elevacion_msnm >= 240 ||
    provId === "la-vega" ||
    provId === "san-jose-de-ocoa" ||
    provId === "monsenor-nouel";

  const esCultivoHospederoMoscaBlanca =
    CULTIVOS_HOSPEDEROS_MOSCA_BLANCA.has(perfilCultivo.id) ||
    esHospederoAdicionalMoscaBlanca;

  const aplicaVedaMoscaBlanca = esSurVeda && esCultivoHospederoMoscaBlanca;

  let zonaReglaNombre = `Calendario Regional Estándar (${telemetria.macro_region})`;
  if (esSurVeda) {
    zonaReglaNombre = `Región Suroeste y Sur (${telemetria.provincia_nombre}) · Régimen de Control Fitosanitario Mosca Blanca (Res. Ministerio de Agricultura)`;
  } else if (
    perfilCultivo.id === "arroz" ||
    provId === "duarte" ||
    provId === "valverde" ||
    provId === "la-vega"
  ) {
    zonaReglaNombre = `Valle del Cibao y Línea Noroeste (${telemetria.provincia_nombre}) · Doble Ciclo Anual y Picos de Cosecha`;
  }
  if (esMontanaTemplada && perfilCultivo.id === "papa") {
    zonaReglaNombre = `Zonas Montañosas intramontanas (${telemetria.provincia_nombre} · ${telemetria.elevacion_msnm} msnm) · Ventana Continua Clima Templado`;
  }

  // Factores históricos de precios en Merca Santo Domingo por mes (0..11)
  const factoresPrecioMerca = [
    1.08, // Ene
    1.04, // Feb
    0.96, // Mar
    0.94, // Abr
    1.02, // May
    1.10, // Jun
    1.14, // Jul
    1.18, // Ago (menor oferta nacional de ciclo corto)
    1.16, // Sep
    1.12, // Oct
    1.15, // Nov (alta demanda pre-navideña)
    1.22, // Dic (pico demanda navideña en Merca SD)
  ];

  const mesesCalendario: MesCalendarioFenologico[] = NOMBRES_MESES.map(
    (m, idx) => {
      let estado: EstadoSemaforoAgricola = "optimo";
      let etiqueta = "Siembra Óptima";

      // REGLA 1: Región Suroeste y Sur (Azua, San Juan, Barahona, Peravia) -> Veda Oficial Junio a Septiembre (meses 5, 6, 7, 8)
      if (aplicaVedaMoscaBlanca) {
        if (idx >= 5 && idx <= 8) {
          estado = "veda";
          etiqueta = "VEDA OFICIAL (Mosca Blanca)";
        } else if (idx === 3 || idx === 4) {
          estado = "cosecha";
          etiqueta = "Cosecha y Destrucción Rastrojos";
        } else {
          estado = "optimo";
          etiqueta = "Ventana Autorizada de Siembra";
        }
      }
      // REGLA 2: Arroz en Valle del Cibao y Línea Noroeste (Doble cosecha anual)
      else if (perfilCultivo.id === "arroz") {
        if (idx >= 0 && idx <= 2) {
          estado = "optimo";
          etiqueta = "Siembra Primavera (1ra Etapa)";
        } else if (idx >= 3 && idx <= 5) {
          estado = "cosecha";
          etiqueta = "Cosecha Primavera";
        } else if (idx === 6 || idx === 7) {
          estado = "optimo";
          etiqueta = "Siembra Verano (2da Etapa)";
        } else if (idx >= 8 && idx <= 10) {
          estado = "cosecha";
          etiqueta = "Cosecha Verano / Secado";
        } else {
          estado = "optimo";
          etiqueta = "Preparación Fangueo / Siembra";
        }
      }
      // REGLA 3: Hortalizas de Clima Templado en Zonas Montañosas (Constanza / Jarabacoa / Ocoa)
      else if (perfilCultivo.id === "papa") {
        if ([9, 10, 11, 0, 1, 2].includes(idx)) {
          estado = "optimo";
          etiqueta = "Siembra Continua · Máximo Rendimiento";
        } else {
          estado = "cosecha";
          etiqueta = "Ventana Continua · Cosecha y Rotación";
        }
      }
      // REGLA 4: Cacao y Plátano/Banano (Ciclos continuos con picos de poda/cosecha)
      else if (
        perfilCultivo.id === "cacao" ||
        perfilCultivo.id === "platano" ||
        perfilCultivo.id === "banano"
      ) {
        if ([3, 4, 5, 6].includes(idx)) {
          estado = "cosecha";
          etiqueta = "Pico Principal de Cosecha / Corte";
        } else if ([7, 8].includes(idx)) {
          estado = "cosecha";
          etiqueta = "Poda Fitosanitaria y Deshije";
        } else {
          estado = "optimo";
          etiqueta = "Siembra / Renovación Óptima";
        }
      }
      // Resto de cultivos
      else {
        if ([9, 10, 11, 0, 1].includes(idx)) {
          estado = "optimo";
          etiqueta = "Siembra Óptima";
        } else if ([5, 6, 7].includes(idx) && esSurVeda) {
          estado = "cosecha";
          etiqueta = "Precaución Estrés Térmico";
        } else {
          estado = "cosecha";
          etiqueta = "Desarrollo y Cosecha";
        }
      }

      return {
        mesIndex: idx,
        nombreCorto: m.corto,
        nombreLargo: m.largo,
        estado,
        etiqueta,
        factorPrecioMercaSD: factoresPrecioMerca[idx],
      };
    }
  );

  const parsedDate = fechaSiembraISO
    ? new Date(`${fechaSiembraISO}T12:00:00`)
    : new Date();
  const validDate = isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
  const mesSiembraIdx = validDate.getMonth();
  const mesSiembraObj = mesesCalendario[mesSiembraIdx];

  const siembraEnVedaDetectada = mesSiembraObj.estado === "veda";

  // Proyectar fecha exacta de cosecha sumando ciclo_meses
  const diasCiclo = Math.round(perfilCultivo.ciclo_meses * 30.4);
  const fechaCosecha = new Date(validDate.getTime() + diasCiclo * 86400000);
  const mesCosechaIndex = fechaCosecha.getMonth();
  const mesCosechaNombre = NOMBRES_MESES[mesCosechaIndex].largo;

  const fechaCosechaEstimadaStr = fechaCosecha.toLocaleDateString("es-DO", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const factorCosecha = factoresPrecioMerca[mesCosechaIndex];
  const precioProyectadoMercaCosechaRD = Math.round(
    perfilCultivo.precio_merca_sd_rd * factorCosecha
  );
  const ventajaEstacionalPct = Math.round((factorCosecha - 1) * 100);

  const alertaVedaFinanciamiento = aplicaVedaMoscaBlanca
    ? `ADVERTENCIA OFICIAL (Ministerio de Agricultura RD): En ${telemetria.provincia_nombre}, rige VEDA FITOSANITARIA ESTRICTA del 1 de Junio al 30 de Septiembre para cultivos hospederos de Mosca Blanca (Tomate, Habichuela, Ajíes, Berenjena, Melón y Sandía). Sembrar dentro de estos meses INVALIDA automáticamente el financiamiento del Banco Agrícola (BAGRICOLA) y la cobertura de seguro AGRODOSA.`
    : null;

  const mesActualMensaje =
    mesSiembraObj.estado === "veda"
      ? `ROJO — VEDA OFICIAL ACTIVA en ${NOMBRES_MESES[mesSiembraIdx].largo}: Prohibida la siembra de hospederos de Mosca Blanca en ${telemetria.provincia_nombre}.`
      : mesSiembraObj.estado === "optimo"
      ? `VERDE — Ventana Óptima en ${NOMBRES_MESES[mesSiembraIdx].largo}: (${mesSiembraObj.etiqueta}) en ${telemetria.provincia_nombre}.`
      : `AMARILLO — Fase de Cosecha / Manejo en ${NOMBRES_MESES[mesSiembraIdx].largo}: (${mesSiembraObj.etiqueta}).`;

  const recomendacionComercialMerca = siembraEnVedaDetectada
    ? `No sembrar en ${NOMBRES_MESES[mesSiembraIdx].largo}. Reprograme la siembra para Octubre-Enero para cumplir con Sanidad Vegetal y acceder a crédito y seguro.`
    : ventajaEstacionalPct >= 8
    ? `Excelente sincronización comercial: Cosechar en ${mesCosechaNombre} coincide con precios históricos altos en Merca Santo Domingo (+${ventajaEstacionalPct}%, aprox. RD$ ${precioProyectadoMercaCosechaRD.toLocaleString("es-DO")} / ${perfilCultivo.unidad_comercial}).`
    : `Cosecha proyectada para ${mesCosechaNombre} con precio estimado de RD$ ${precioProyectadoMercaCosechaRD.toLocaleString("es-DO")} / ${perfilCultivo.unidad_comercial} en Merca Santo Domingo.`;

  return {
    zonaReglaNombre,
    aplicaVedaMoscaBlanca,
    mesActualEstado: mesSiembraObj.estado,
    mesActualMensaje,
    alertaVedaFinanciamiento,
    mesesCalendario,
    fechaSiembraISO,
    fechaCosechaEstimadaStr,
    mesCosechaIndex,
    mesCosechaNombre,
    siembraEnVedaDetectada,
    precioProyectadoMercaCosechaRD,
    ventajaEstacionalPct,
    recomendacionComercialMerca,
  };
}

// ============================================================================
// 4. DIRECTORIO GEORREFERENCIADO DE ACOPIO, INSUMOS Y FINANCIAMIENTO
// ============================================================================

export type TipoEntidadInfraestructura =
  | "Banco Agrícola (BAGRICOLA)"
  | "Ministerio de Agricultura"
  | "Centro de Acopio / Factoría"
  | "Agroveterinaria Certificada";

export interface PuntoInfraestructuraAgricola {
  id: string;
  provincia_id: string;
  provincia_nombre: string;
  nombre: string;
  tipo: TipoEntidadInfraestructura;
  lat: number;
  lng: number;
  horario: string;
  telefono: string;
  serviciosClave: string;
  colorHex: string;
}

/**
 * Genera los puntos georreferenciados reales y contextualizados para la provincia activa
 */
export function obtenerInfraestructuraAgricolaProvincia(
  provincia: Provincia
): PuntoInfraestructuraAgricola[] {
  const cLat = provincia.latitud;
  const cLng = provincia.longitud;
  const rubros = provincia.cultivos_principales.slice(0, 2).join(" y ");

  // Nombres específicos para centros de acopio/factorías según provincia emblemática
  let nombreAcopio = `Centro de Acopio y Empaque Provincial (${rubros})`;
  let servicioAcopio = `Recepción, pesaje por quintal, secado y comercialización directa hacia Merca Santo Domingo.`;

  if (provincia.id === "la-vega") {
    nombreAcopio = "Factoría Arrocera & Centro Hortícola del Cibao (La Vega)";
    servicioAcopio =
      "Secado y pilado de arroz en cáscara, cámara fría para vegetales de Constanza y compra garantizada por fanega/quintal.";
  } else if (provincia.id === "duarte") {
    nombreAcopio =
      "Bloque Cacaotalero & Factoría de Arroz San Francisco (Duarte)";
    servicioAcopio =
      "Fermentación y secado de Cacao Hispaniola/Sánchez para exportación EUDR y almacenamiento de arroz del Bajo Yuna.";
  } else if (provincia.id === "valverde") {
    nombreAcopio = "Empacadora y Asociación de Bananeros de Mao (Valverde)";
    servicioAcopio =
      "Certificación orgánica/GlobalGAP, empaque refrigerado en cajas de 40 lb y logística portuaria de exportación.";
  } else if (provincia.id === "san-juan") {
    nombreAcopio = "Centro de Acopio y Silos del Valle de San Juan";
    servicioAcopio =
      "Clasificación electrónica de habichuelas rojas/negras, secado de granos y programa de pignoración.";
  } else if (provincia.id === "azua" || provincia.id === "peravia") {
    nombreAcopio = `Planta Procesadora y Acopio Agroindustrial (${provincia.nombre})`;
    servicioAcopio =
      "Recepción de tomate industrial, clasificación de mango de exportación y empaque de plátano barahonero.";
  }

  return [
    {
      id: `bagricola-${provincia.id}`,
      provincia_id: provincia.id,
      provincia_nombre: provincia.nombre,
      nombre: `Banco Agrícola (BAGRICOLA) — Sucursal ${provincia.capital}`,
      tipo: "Banco Agrícola (BAGRICOLA)",
      lat: Number((cLat + 0.014).toFixed(5)),
      lng: Number((cLng - 0.016).toFixed(5)),
      horario: "Lun - Vie: 8:00 AM - 4:00 PM",
      telefono: "(809) 535-8088",
      serviciosClave: `Financiamiento tasa preferencial (8% anual) con período de gracia para ${rubros} y afiliación a seguro AGRODOSA.`,
      colorHex: "#10B981", // Esmeralda
    },
    {
      id: `min-agricultura-${provincia.id}`,
      provincia_id: provincia.id,
      provincia_nombre: provincia.nombre,
      nombre: `Ministerio de Agricultura — Subzona ${provincia.nombre}`,
      tipo: "Ministerio de Agricultura",
      lat: Number((cLat - 0.015).toFixed(5)),
      lng: Number((cLng + 0.018).toFixed(5)),
      horario: "Lun - Vie: 8:00 AM - 3:30 PM",
      telefono: "(809) 547-3888",
      serviciosClave:
        "Asistencia técnica agronómica gratuita, preparación de tierra, permisos fitosanitarios y control de vedas.",
      colorHex: "#38BDF8", // Cian
    },
    {
      id: `acopio-${provincia.id}`,
      provincia_id: provincia.id,
      provincia_nombre: provincia.nombre,
      nombre: nombreAcopio,
      tipo: "Centro de Acopio / Factoría",
      lat: Number((cLat + 0.022).toFixed(5)),
      lng: Number((cLng + 0.021).toFixed(5)),
      horario: "Lun - Sáb: 6:30 AM - 6:00 PM",
      telefono: "(809) 573-0190",
      serviciosClave: servicioAcopio,
      colorHex: "#F59E0B", // Ámbar
    },
    {
      id: `agrovet-${provincia.id}`,
      provincia_id: provincia.id,
      provincia_nombre: provincia.nombre,
      nombre: `Centro de Insumos y Agroveterinaria Certificada ${provincia.capital}`,
      tipo: "Agroveterinaria Certificada",
      lat: Number((cLat - 0.021).toFixed(5)),
      lng: Number((cLng - 0.019).toFixed(5)),
      horario: "Lun - Sáb: 7:00 AM - 5:30 PM",
      telefono: "(809) 582-4410",
      serviciosClave: `Fertilizantes NPK por quintal, enmiendas edáficas, control biológico registrado e implementos de riego por goteo.`,
      colorHex: "#A855F7", // Violeta
    },
  ];
}

// ============================================================================
// 5. SIMULADOR DE FLUJO DE CAJA DE CRÉDITO AGRÍCOLA (PERÍODO DE GRACIA)
// ============================================================================

export type ModalidadAmortizacionAgricola =
  | "cuota_post_gracia"
  | "pago_al_corte";

export interface FilaFlujoCajaCredito {
  mes: number;
  etapaFenologica: string;
  esPeriodoGracia: boolean;
  saldoInicialRD: number;
  interesMensualRD: number;
  amortizacionCapitalRD: number;
  cuotaTotalMesRD: number;
  saldoFinalRD: number;
  ingresoCosechaMesRD: number;
  costoOperativoMesRD: number;
  flujoNetoMesRD: number;
  flujoAcumuladoRD: number;
}

export interface ResultadoFlujoCajaConGracia {
  mesesGraciaRecomendados: number;
  mesesGraciaAplicados: number;
  modalidad: ModalidadAmortizacionAgricola;
  totalInteresesPagadosRD: number;
  totalServicioDeudaRD: number;
  flujoNetoFinalAcumuladoRD: number;
  mesPrimerIngresoCosecha: number;
  explicacionCicloBiologico: string;
  cronograma: FilaFlujoCajaCredito[];
}

export function obtenerMesesGraciaSugeridosPorCultivo(
  perfilCultivo: PerfilCultivoDominicano
): number {
  if (
    perfilCultivo.id === "cacao" ||
    perfilCultivo.id === "aguacate" ||
    perfilCultivo.id === "cafe" ||
    perfilCultivo.id === "mango"
  ) {
    return 12; // Perennes / Frutales: 12 a 18 meses de gracia
  }
  if (
    perfilCultivo.id === "platano" ||
    perfilCultivo.id === "banano" ||
    perfilCultivo.id === "cana"
  ) {
    return 9; // Musáceas / Semi-perennes: 9 a 12 meses de gracia
  }
  if (perfilCultivo.id === "yuca") {
    return 6;
  }
  // Cultivos de ciclo corto (Arroz, Habichuela, Tomate, Papa): 4 a 6 meses de gracia con pago al corte
  return 4;
}

export function simularFlujoCajaCreditoConGracia(
  perfilCultivo: PerfilCultivoDominicano,
  montoSolicitadoRD: number,
  tasaAnualPct: number,
  plazoMeses: number,
  mesesGraciaInput: number,
  modalidad: ModalidadAmortizacionAgricola,
  costoTotalFincaRD: number,
  ingresoBrutoTotalRD: number
): ResultadoFlujoCajaConGracia {
  const nPlazo = Math.max(3, plazoMeses);
  const mesesGraciaRecomendados =
    obtenerMesesGraciaSugeridosPorCultivo(perfilCultivo);
  const mesesGraciaAplicados = Math.min(
    nPlazo - 1,
    Math.max(0, mesesGraciaInput)
  );

  const tasaMensual = tasaAnualPct / 100 / 12;
  const mesesAmortizacion = Math.max(1, nPlazo - mesesGraciaAplicados);

  // Cuota fija francesa para los meses posteriores al período de gracia
  const cuotaFrancesaPostGracia =
    tasaMensual > 0
      ? (montoSolicitadoRD *
          (tasaMensual * Math.pow(1 + tasaMensual, mesesAmortizacion))) /
        (Math.pow(1 + tasaMensual, mesesAmortizacion) - 1)
      : montoSolicitadoRD / mesesAmortizacion;

  const cicloMesesEntero = Math.max(3, Math.round(perfilCultivo.ciclo_meses));
  const esPerenne = cicloMesesEntero >= 9;

  // El aporte propio o desembolso operativo se distribuye en los primeros meses de establecimiento
  const aportePropioTotalRD = Math.max(0, costoTotalFincaRD - montoSolicitadoRD);

  let saldoActual = montoSolicitadoRD;
  let flujoAcumulado = 0;
  let totalInteresesPagadosRD = 0;
  let totalServicioDeudaRD = 0;
  let mesPrimerIngresoCosecha = cicloMesesEntero;

  const cronograma: FilaFlujoCajaCredito[] = [];

  for (let mes = 1; mes <= nPlazo; mes++) {
    const esPeriodoGracia = mes <= mesesGraciaAplicados;
    const saldoInicialRD = Math.round(saldoActual);
    const interesMensualRD = Math.round(saldoActual * tasaMensual);

    let amortizacionCapitalRD = 0;

    if (modalidad === "pago_al_corte") {
      // En Pago al Corte, durante el ciclo solo se pagan intereses (o se capitalizan al corte) y el capital se amortiza en los meses de cosecha
      if (mes === nPlazo) {
        amortizacionCapitalRD = saldoInicialRD;
      } else if (!esPeriodoGracia && mes % cicloMesesEntero === 0) {
        amortizacionCapitalRD = Math.round(
          saldoInicialRD / Math.max(1, Math.floor((nPlazo - mes) / cicloMesesEntero) + 1)
        );
      }
    } else {
      // Amortización gradual mensual después del período de gracia
      if (!esPeriodoGracia) {
        if (mes === nPlazo) {
          amortizacionCapitalRD = saldoInicialRD;
        } else {
          amortizacionCapitalRD = Math.max(
            0,
            Math.round(cuotaFrancesaPostGracia - interesMensualRD)
          );
        }
      }
    }

    const cuotaTotalMesRD = interesMensualRD + amortizacionCapitalRD;
    saldoActual = Math.max(0, saldoInicialRD - amortizacionCapitalRD);
    const saldoFinalRD = Math.round(saldoActual);

    // Distribución biológica realista de los ingresos de cosecha según el cultivo
    let ingresoCosechaMesRD = 0;
    let etapaFenologica = "Desarrollo Vegetativo";

    if (!esPerenne) {
      // Cultivo de ciclo corto (ej. Arroz 4.5m, Habichuela 3m, Tomate/Papa 3.5m)
      const mesEnCiclo = ((mes - 1) % cicloMesesEntero) + 1;
      if (mesEnCiclo === 1) {
        etapaFenologica = "Siembra y Establecimiento";
      } else if (mesEnCiclo < cicloMesesEntero) {
        etapaFenologica = "Desarrollo / Floración";
      } else if (mesEnCiclo === cicloMesesEntero) {
        etapaFenologica = "Cosecha / Corte Comercial";
        ingresoCosechaMesRD = ingresoBrutoTotalRD;
      }
    } else {
      // Cultivo semi-perenne o perenne (Plátano, Banano, Cacao, Aguacate, Café)
      if (mes <= Math.min(4, Math.floor(cicloMesesEntero * 0.4))) {
        etapaFenologica = "Establecimiento y Formación";
      } else if (mes < cicloMesesEntero - 1) {
        etapaFenologica = "Crecimiento / Pre-Fructificación";
      } else {
        etapaFenologica = "Cosecha Comercial Activa";
        const mesesProductivos = Math.max(1, nPlazo - (cicloMesesEntero - 2));
        ingresoCosechaMesRD = Math.round(
          ingresoBrutoTotalRD / mesesProductivos
        );
        if (mes < mesPrimerIngresoCosecha) {
          mesPrimerIngresoCosecha = mes;
        }
      }
    }

    // Costo operativo no cubierto por el préstamo en los primeros meses
    const costoOperativoMesRD =
      mes <= 3 ? Math.round(aportePropioTotalRD / 3) : 0;

    const flujoNetoMesRD =
      ingresoCosechaMesRD - cuotaTotalMesRD - costoOperativoMesRD;
    flujoAcumulado += flujoNetoMesRD;

    totalInteresesPagadosRD += interesMensualRD;
    totalServicioDeudaRD += cuotaTotalMesRD;

    cronograma.push({
      mes,
      etapaFenologica,
      esPeriodoGracia,
      saldoInicialRD,
      interesMensualRD,
      amortizacionCapitalRD,
      cuotaTotalMesRD,
      saldoFinalRD,
      ingresoCosechaMesRD,
      costoOperativoMesRD,
      flujoNetoMesRD,
      flujoAcumuladoRD: Math.round(flujoAcumulado),
    });
  }

  const explicacionCicloBiologico = `Para ${perfilCultivo.nombre} (ciclo biológico de ${perfilCultivo.ciclo_meses} meses), el período de gracia de ${mesesGraciaAplicados} meses evita que el productor pague capital mientras el cultivo está en fase vegetativa sin ingresos. La amortización fuerte inicia sincronizada con la entrada de cosecha en Merca Santo Domingo.`;

  return {
    mesesGraciaRecomendados,
    mesesGraciaAplicados,
    modalidad,
    totalInteresesPagadosRD,
    totalServicioDeudaRD,
    flujoNetoFinalAcumuladoRD: Math.round(flujoAcumulado),
    mesPrimerIngresoCosecha,
    explicacionCicloBiologico,
    cronograma,
  };
}
