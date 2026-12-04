import { TelemetriaProvinciaCompleta } from "./agroTelemetryService";
import type { ResultadoFlujoCajaConGracia } from "./agroEstrategicoService";
import type { ResultadoAgroScoreRD } from "./agroScoreFinTechService";

export interface PerfilCultivoDominicano {
  id: string;
  nombre: string;
  unidad_comercial: "Quintal (100 lb)" | "Millar (1,000 uds)" | "Racimo" | "Caja (40 lb)";
  rendimiento_medio_por_tarea: number;
  precio_merca_sd_rd: number; // Precio promedio en Merca Santo Domingo (RD$ por unidad comercial)
  kc_coeficiente_cultivo: number;
  ciclo_meses: number;
  npk_kg_por_tarea: {
    n: number;
    p: number;
    k: number;
  };
  costos_base_por_tarea_rd: {
    preparacion_tierra: number;
    semillas_plantulas: number;
    insumos_fertilizantes: number;
    mano_obra_cosecha: number;
  };
}

export const CATALOGO_CULTIVOS_RD: Record<string, PerfilCultivoDominicano> = {
  Arroz: {
    id: "arroz",
    nombre: "Arroz (Secano / Bajo Riego)",
    unidad_comercial: "Quintal (100 lb)",
    rendimiento_medio_por_tarea: 8.5,
    precio_merca_sd_rd: 3450,
    kc_coeficiente_cultivo: 1.18,
    ciclo_meses: 4.5,
    npk_kg_por_tarea: { n: 9.5, p: 4.8, k: 7.2 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 2800,
      semillas_plantulas: 1950,
      insumos_fertilizantes: 5400,
      mano_obra_cosecha: 4200,
    },
  },
  Plátano: {
    id: "platano",
    nombre: "Plátano (FHIA / Barahonero)",
    unidad_comercial: "Millar (1,000 uds)",
    rendimiento_medio_por_tarea: 2.4,
    precio_merca_sd_rd: 14800,
    kc_coeficiente_cultivo: 1.05,
    ciclo_meses: 10,
    npk_kg_por_tarea: { n: 11.2, p: 4.5, k: 15.8 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 3200,
      semillas_plantulas: 4500,
      insumos_fertilizantes: 6800,
      mano_obra_cosecha: 5100,
    },
  },
  Banano: {
    id: "banano",
    nombre: "Banano (Orgánico / Exportación)",
    unidad_comercial: "Caja (40 lb)",
    rendimiento_medio_por_tarea: 58,
    precio_merca_sd_rd: 640,
    kc_coeficiente_cultivo: 1.1,
    ciclo_meses: 9,
    npk_kg_por_tarea: { n: 12.0, p: 5.0, k: 17.5 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 3400,
      semillas_plantulas: 4900,
      insumos_fertilizantes: 7900,
      mano_obra_cosecha: 6200,
    },
  },
  Cacao: {
    id: "cacao",
    nombre: "Cacao (Hispaniola / Sánchez)",
    unidad_comercial: "Quintal (100 lb)",
    rendimiento_medio_por_tarea: 2.1,
    precio_merca_sd_rd: 16500,
    kc_coeficiente_cultivo: 0.95,
    ciclo_meses: 12,
    npk_kg_por_tarea: { n: 6.4, p: 4.2, k: 8.8 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 1800,
      semillas_plantulas: 2600,
      insumos_fertilizantes: 4300,
      mano_obra_cosecha: 4800,
    },
  },
  Tomate: {
    id: "tomate",
    nombre: "Tomate (Industrial / Ensalada)",
    unidad_comercial: "Quintal (100 lb)",
    rendimiento_medio_por_tarea: 34,
    precio_merca_sd_rd: 2200,
    kc_coeficiente_cultivo: 1.08,
    ciclo_meses: 3.5,
    npk_kg_por_tarea: { n: 10.5, p: 6.8, k: 13.4 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 3900,
      semillas_plantulas: 5800,
      insumos_fertilizantes: 9600,
      mano_obra_cosecha: 7400,
    },
  },
  Papa: {
    id: "papa",
    nombre: "Papa (Valle de Constanza)",
    unidad_comercial: "Quintal (100 lb)",
    rendimiento_medio_por_tarea: 28,
    precio_merca_sd_rd: 2750,
    kc_coeficiente_cultivo: 1.05,
    ciclo_meses: 3.5,
    npk_kg_por_tarea: { n: 9.8, p: 8.4, k: 12.6 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 4100,
      semillas_plantulas: 9200,
      insumos_fertilizantes: 8900,
      mano_obra_cosecha: 6800,
    },
  },
  Habichuela: {
    id: "habichuela",
    nombre: "Habichuela (Roja / Negra)",
    unidad_comercial: "Quintal (100 lb)",
    rendimiento_medio_por_tarea: 3.2,
    precio_merca_sd_rd: 7200,
    kc_coeficiente_cultivo: 0.9,
    ciclo_meses: 3,
    npk_kg_por_tarea: { n: 4.5, p: 6.2, k: 5.8 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 2400,
      semillas_plantulas: 3100,
      insumos_fertilizantes: 3800,
      mano_obra_cosecha: 3200,
    },
  },
  Aguacate: {
    id: "aguacate",
    nombre: "Aguacate (Semil 34 / Hass)",
    unidad_comercial: "Quintal (100 lb)",
    rendimiento_medio_por_tarea: 14,
    precio_merca_sd_rd: 3100,
    kc_coeficiente_cultivo: 0.92,
    ciclo_meses: 12,
    npk_kg_por_tarea: { n: 8.2, p: 4.6, k: 10.4 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 2200,
      semillas_plantulas: 3500,
      insumos_fertilizantes: 5900,
      mano_obra_cosecha: 4900,
    },
  },
  Mango: {
    id: "mango",
    nombre: "Mango (Keitt / Mingolo Banilejo)",
    unidad_comercial: "Caja (40 lb)",
    rendimiento_medio_por_tarea: 42,
    precio_merca_sd_rd: 880,
    kc_coeficiente_cultivo: 0.88,
    ciclo_meses: 12,
    npk_kg_por_tarea: { n: 7.4, p: 4.0, k: 9.6 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 2100,
      semillas_plantulas: 2900,
      insumos_fertilizantes: 5200,
      mano_obra_cosecha: 4700,
    },
  },
  Café: {
    id: "cafe",
    nombre: "Café de Altura (Cibao / Barahona)",
    unidad_comercial: "Quintal (100 lb)",
    rendimiento_medio_por_tarea: 2.3,
    precio_merca_sd_rd: 14200,
    kc_coeficiente_cultivo: 0.94,
    ciclo_meses: 12,
    npk_kg_por_tarea: { n: 7.8, p: 4.4, k: 9.2 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 2000,
      semillas_plantulas: 2800,
      insumos_fertilizantes: 4800,
      mano_obra_cosecha: 5400,
    },
  },
  Yuca: {
    id: "yuca",
    nombre: "Yuca (Valencia / Mocana)",
    unidad_comercial: "Quintal (100 lb)",
    rendimiento_medio_por_tarea: 18,
    precio_merca_sd_rd: 1450,
    kc_coeficiente_cultivo: 0.85,
    ciclo_meses: 8,
    npk_kg_por_tarea: { n: 6.2, p: 4.8, k: 9.4 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 2500,
      semillas_plantulas: 1800,
      insumos_fertilizantes: 3900,
      mano_obra_cosecha: 3600,
    },
  },
  "Caña de azúcar": {
    id: "cana",
    nombre: "Caña de Azúcar (Llanura Este/Sur)",
    unidad_comercial: "Quintal (100 lb)",
    rendimiento_medio_por_tarea: 85,
    precio_merca_sd_rd: 310,
    kc_coeficiente_cultivo: 1.15,
    ciclo_meses: 11,
    npk_kg_por_tarea: { n: 10.4, p: 5.2, k: 11.8 },
    costos_base_por_tarea_rd: {
      preparacion_tierra: 2300,
      semillas_plantulas: 2100,
      insumos_fertilizantes: 4600,
      mano_obra_cosecha: 3900,
    },
  },
};

/**
 * Resuelve el perfil agronómico más cercano a partir del nombre de un cultivo de provincia
 */
export function obtenerPerfilCultivo(nombreCultivo: string): PerfilCultivoDominicano {
  const limpio = (nombreCultivo || "").toLowerCase();
  if (limpio.includes("arroz")) return CATALOGO_CULTIVOS_RD["Arroz"];
  if (limpio.includes("plátano") || limpio.includes("platano"))
    return CATALOGO_CULTIVOS_RD["Plátano"];
  if (limpio.includes("banano") || limpio.includes("guineo"))
    return CATALOGO_CULTIVOS_RD["Banano"];
  if (limpio.includes("cacao")) return CATALOGO_CULTIVOS_RD["Cacao"];
  if (
    limpio.includes("tomate") ||
    limpio.includes("vegetal") ||
    limpio.includes("invernadero")
  )
    return CATALOGO_CULTIVOS_RD["Tomate"];
  if (
    limpio.includes("papa") ||
    limpio.includes("hortaliza") ||
    limpio.includes("ajo") ||
    limpio.includes("zanahoria")
  )
    return CATALOGO_CULTIVOS_RD["Papa"];
  if (limpio.includes("habichuela") || limpio.includes("maíz") || limpio.includes("maiz"))
    return CATALOGO_CULTIVOS_RD["Habichuela"];
  if (limpio.includes("aguacate")) return CATALOGO_CULTIVOS_RD["Aguacate"];
  if (limpio.includes("mango") || limpio.includes("cítrico") || limpio.includes("limón"))
    return CATALOGO_CULTIVOS_RD["Mango"];
  if (limpio.includes("café") || limpio.includes("cafe"))
    return CATALOGO_CULTIVOS_RD["Café"];
  if (limpio.includes("yuca") || limpio.includes("batata") || limpio.includes("ñame"))
    return CATALOGO_CULTIVOS_RD["Yuca"];
  if (limpio.includes("caña") || limpio.includes("cana"))
    return CATALOGO_CULTIVOS_RD["Caña de azúcar"];

  return CATALOGO_CULTIVOS_RD["Plátano"];
}

/**
 * A) CALCULADORA DE FERTILIZACIÓN Y DOSIS (NPK POR TAREA)
 */
export interface ResultadoFertilizacionNPK {
  tareasTotales: number;
  hectareasEquivalentes: number;
  metrosCuadrados: number;
  factorCorreccionSuelo: string;
  diagnosticoEdafico: string;
  enmiendaRecomendada: string;
  enmiendaQuintalesTotales: number;
  nitrogeno: { kgPorTarea: number; kgTotal: number; qqTotal: number };
  fosforo: { kgPorTarea: number; kgTotal: number; qqTotal: number };
  potasio: { kgPorTarea: number; kgTotal: number; qqTotal: number };
  formulaComercialSugerida: string;
  sacos100LbFormulaTotales: number;
  fraccionamientoSugerido: string;
}

export function calcularPlanFertilizacionNPK(
  telemetria: TelemetriaProvinciaCompleta,
  perfilCultivo: PerfilCultivoDominicano,
  cantidadArea: number,
  unidadArea: "tareas" | "hectareas"
): ResultadoFertilizacionNPK {
  // 1 Hectárea = 15.9018 Tareas dominicanas (1 Tarea = 628.86 m²)
  const tareasTotales =
    unidadArea === "hectareas"
      ? Number((cantidadArea * 15.9018).toFixed(2))
      : Number(cantidadArea.toFixed(2));
  const hectareasEquivalentes = Number((tareasTotales / 15.9018).toFixed(2));
  const metrosCuadrados = Math.round(tareasTotales * 628.86);

  const sueloLower = telemetria.suelo_predominante.toLowerCase();
  const esMontanaAcida =
    telemetria.elevacion_msnm >= 220 ||
    sueloLower.includes("montaña") ||
    sueloLower.includes("intramontano") ||
    telemetria.provincia_id === "la-vega" ||
    telemetria.provincia_id === "monsenor-nouel" ||
    telemetria.provincia_id === "san-jose-de-ocoa";

  const esAridoSalino =
    telemetria.agrometeorologia.humedad_suelo_porcentaje_campo < 56 ||
    sueloLower.includes("árido") ||
    sueloLower.includes("aluvial") ||
    telemetria.provincia_id === "valverde" ||
    telemetria.provincia_id === "monte-cristi" ||
    telemetria.provincia_id === "azua" ||
    telemetria.provincia_id === "peravia";

  const esCuencaHumedaArcillosa =
    telemetria.agrometeorologia.humedad_suelo_porcentaje_campo >= 78 ||
    sueloLower.includes("arcilloso") ||
    telemetria.provincia_id === "duarte" ||
    telemetria.provincia_id === "samana";

  let multN = 1.0;
  let multP = 1.0;
  let multK = 1.0;
  let factorCorreccionSuelo = "Ajuste estándar para suelo franco equilibrado";
  let diagnosticoEdafico = `Suelo ${telemetria.suelo_predominante} en ${telemetria.provincia_nombre} (${telemetria.elevacion_msnm} msnm).`;
  let enmiendaRecomendada = "Bocashi / Compost orgánico estabilizado (3.5 qq/tarea)";
  let enmiendaPorTareaQq = 3.5;
  let formulaComercialSugerida = "Fórmula Completa 15-15-15 + Urea 46%";
  let fraccionamientoSugerido =
    "Aplicar 40% en siembra/inicio, 35% en desarrollo vegetativo y 25% en pre-floración/llenado.";

  if (esMontanaAcida) {
    // Corrección de acidez en suelos de montaña (ej. La Vega, Constanza, Ocoa)
    multN = 1.05;
    multP = 1.18; // Mayor fijación de fósforo en suelos ácidos de montaña
    multK = 1.08;
    factorCorreccionSuelo =
      "Corrección por Acidez y Fijación de Fósforo en Suelo de Montaña (+18% P₂O₅)";
    diagnosticoEdafico = `En ${telemetria.provincia_nombre} (${telemetria.elevacion_msnm} msnm), los suelos de montaña presentan tendencia ácida (pH 5.2 - 5.8) por lixiviación pluvial (${telemetria.pluviometria_anual_mm} mm/año). Se incrementa Fósforo disponible y se corrige pH con Cal Dolomítica.`;
    enmiendaRecomendada =
      "Cal Agrícola Dolomítica (1.8 qq/tarea) + Bocashi Orgánico (3.0 qq/tarea)";
    enmiendaPorTareaQq = 1.8;
    formulaComercialSugerida = "Fórmula 12-24-12 + Nitrato de Calcio + Sulfato de Potasio";
    fraccionamientoSugerido =
      "Incorporar Cal Dolomítica 20 días antes de fertilizar. Fraccionar NPK en 3 aplicaciones enterradas en banda para evitar escorrentía por pendiente.";
  } else if (esAridoSalino) {
    // Corrección de salinidad y alcalinidad en zonas áridas/semiáridas (ej. Valverde, Azua, Monte Cristi)
    multN = 1.12;
    multP = 1.05;
    multK = 1.15; // Potasio libre de cloro para tolerancia osmótica a sequía
    factorCorreccionSuelo =
      "Corrección por Salinidad / Estrés Hídrico en Zona Semiárida (+12% N, +15% K₂O sin cloro)";
    diagnosticoEdafico = `En ${telemetria.provincia_nombre}, la alta evaporación (${telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm} mm/día) y baja humedad edáfica (${telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%) favorecen acumulación de sales. Se recomienda Sulfato de Potasio (libre de cloro) y Yeso Agrícola.`;
    enmiendaRecomendada =
      "Yeso Agrícola / Sulfato de Calcio (1.5 qq/tarea) + Ácidos Húmicos en fertirriego";
    enmiendaPorTareaQq = 1.5;
    formulaComercialSugerida =
      "Sulfato de Amonio + MAP (11-52-0) + Sulfato de Potasio (0-0-50, libre de cloro)";
    fraccionamientoSugerido =
      "Fraccionar vía fertirriego por goteo semanalmente evitando fuentes cloradas (no usar Muriato de Potasio en suelos salinos).";
  } else if (esCuencaHumedaArcillosa) {
    // Corrección para suelos pesados y húmedos (ej. Duarte, Bajo Yuna, Samaná)
    multN = 1.14; // Compensar desnitrificación/lixiviación por alta humedad
    multP = 1.04;
    multK = 1.1;
    factorCorreccionSuelo =
      "Ajuste por Alta Humedad Edáfica y Retención Arcillosa (+14% N fraccionado)";
    diagnosticoEdafico = `En ${telemetria.provincia_nombre} (${telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}% humedad de suelo), la textura franco-arcillosa exige fraccionar el Nitrógeno para evitar pérdidas por lixiviación y volatilización.`;
    enmiendaRecomendada =
      "Compost / Cascarilla de Arroz carbonizada (3.0 qq/tarea) + Silicio Agrícola";
    enmiendaPorTareaQq = 3.0;
    formulaComercialSugerida =
      "Fórmula 15-15-15 con Inhibidor de Nitrificación + Muriato de Potasio";
    fraccionamientoSugerido =
      "Fraccionar en 4 aplicaciones ligeras sincronizadas con el drenaje parcelario; evitar aplicar antes de aguaceros fuertes.";
  }

  const nKgTarea = Number((perfilCultivo.npk_kg_por_tarea.n * multN).toFixed(2));
  const pKgTarea = Number((perfilCultivo.npk_kg_por_tarea.p * multP).toFixed(2));
  const kKgTarea = Number((perfilCultivo.npk_kg_por_tarea.k * multK).toFixed(2));

  const nKgTotal = Number((nKgTarea * tareasTotales).toFixed(1));
  const pKgTotal = Number((pKgTarea * tareasTotales).toFixed(1));
  const kKgTotal = Number((kKgTarea * tareasTotales).toFixed(1));

  // 1 Quintal dominicano (100 lb) = 45.3592 kg
  const nQqTotal = Number((nKgTotal / 45.3592).toFixed(2));
  const pQqTotal = Number((pKgTotal / 45.3592).toFixed(2));
  const kQqTotal = Number((kKgTotal / 45.3592).toFixed(2));

  // Sacos comerciales de 100 lb (1 qq) de fórmula compuesta estimados (considerando ~45% concentración total de nutrientes comerciales)
  const totalNutrientesKg = nKgTotal + pKgTotal + kKgTotal;
  const sacos100LbFormulaTotales = Number(
    ((totalNutrientesKg / 0.42) / 45.3592).toFixed(1)
  );

  return {
    tareasTotales,
    hectareasEquivalentes,
    metrosCuadrados,
    factorCorreccionSuelo,
    diagnosticoEdafico,
    enmiendaRecomendada,
    enmiendaQuintalesTotales: Number((enmiendaPorTareaQq * tareasTotales).toFixed(1)),
    nitrogeno: { kgPorTarea: nKgTarea, kgTotal: nKgTotal, qqTotal: nQqTotal },
    fosforo: { kgPorTarea: pKgTarea, kgTotal: pKgTotal, qqTotal: pQqTotal },
    potasio: { kgPorTarea: kKgTarea, kgTotal: kKgTotal, qqTotal: kQqTotal },
    formulaComercialSugerida,
    sacos100LbFormulaTotales,
    fraccionamientoSugerido,
  };
}

/**
 * B) PLANIFICADOR DE RIEGO Y BALANCE HÍDRICO
 */
export type SistemaRiegoTipo = "goteo" | "aspersion" | "gravedad";

export interface ResultadoPlanRiego {
  sistema: SistemaRiegoTipo;
  eficienciaPct: number;
  evaporacionDiariaMm: number;
  humedadSueloActualPct: number;
  deficitHidricoDiarioMm: number;
  laminaNetaMmDia: number;
  laminaBrutaMmDia: number;
  volumenPorTareaM3Dia: number;
  volumenTotalM3Dia: number;
  volumenTotalLitrosDia: number;
  caudalRequeridoLitrosPorMinuto: number;
  caudalRequeridoGPM: number;
  frecuenciaRecomendada: string;
  diagnosticoBalance: string;
}

export function calcularPlanRiegoBalanceHidrico(
  telemetria: TelemetriaProvinciaCompleta,
  perfilCultivo: PerfilCultivoDominicano,
  tareas: number,
  sistema: SistemaRiegoTipo,
  horasBombeoDiarias: number
): ResultadoPlanRiego {
  const eficienciaMap: Record<SistemaRiegoTipo, number> = {
    goteo: 0.9,
    aspersion: 0.75,
    gravedad: 0.55,
  };
  const eficiencia = eficienciaMap[sistema];
  const et0 = telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm;
  const humedadSuelo = telemetria.agrometeorologia.humedad_suelo_porcentaje_campo;
  const lluviaActual = telemetria.condiciones.precipitacion_actual_mm || 0;

  // Demanda del cultivo ETc = ET0 * Kc
  const etcCultivo = Number((et0 * perfilCultivo.kc_coeficiente_cultivo).toFixed(2));

  // Ajuste por déficit de humedad de suelo (capacidad de campo ideal = 75%)
  const factorDeficitSuelo =
    humedadSuelo < 55
      ? 1.25
      : humedadSuelo < 68
      ? 1.08
      : humedadSuelo >= 80
      ? 0.65
      : 0.92;

  const deficitHidricoDiarioMm = Number(
    Math.max(1.2, etcCultivo * factorDeficitSuelo - lluviaActual * 0.5).toFixed(2)
  );

  const laminaNetaMmDia = deficitHidricoDiarioMm;
  const laminaBrutaMmDia = Number((laminaNetaMmDia / eficiencia).toFixed(2));

  // 1 mm de lámina = 1 Litro/m² = 0.62886 m³ por Tarea dominicana (628.86 m²)
  const volumenPorTareaM3Dia = Number((laminaBrutaMmDia * 0.62886).toFixed(2));
  const volumenTotalM3Dia = Number((volumenPorTareaM3Dia * tareas).toFixed(1));
  const volumenTotalLitrosDia = Math.round(volumenTotalM3Dia * 1000);

  const minutosBombeo = Math.max(30, horasBombeoDiarias * 60);
  const caudalRequeridoLitrosPorMinuto = Number(
    (volumenTotalLitrosDia / minutosBombeo).toFixed(1)
  );
  const caudalRequeridoGPM = Number(
    (caudalRequeridoLitrosPorMinuto / 3.78541).toFixed(1)
  );

  let frecuenciaRecomendada = "";
  if (sistema === "goteo") {
    frecuenciaRecomendada =
      humedadSuelo < 58
        ? "Riego diario en 2 pulsos (6:00 AM y 5:30 PM)"
        : "Riego interdiario (cada 2 días) de 6:00 AM a 8:30 AM";
  } else if (sistema === "aspersion") {
    frecuenciaRecomendada =
      "Cada 2 a 3 días temprano en la mañana (evitar horas de viento > 18 km/h)";
  } else {
    frecuenciaRecomendada =
      "Cada 5 a 7 días por surcos o melgas niveladas con control de escorrentía";
  }

  const diagnosticoBalance = `En ${telemetria.provincia_nombre}, con una pérdida por evaporación de ${et0} mm/día y humedad en campo de ${humedadSuelo}%, una finca de ${tareas} tareas de ${perfilCultivo.nombre} requiere reponer ${laminaBrutaMmDia} mm brutos/día (${volumenPorTareaM3Dia} m³/tarea/día) mediante ${
    sistema === "goteo"
      ? "Riego por Goteo (90% efic.)"
      : sistema === "aspersion"
      ? "Aspersión (75% efic.)"
      : "Gravedad/Inundación (55% efic.)"
  }.`;

  return {
    sistema,
    eficienciaPct: Math.round(eficiencia * 100),
    evaporacionDiariaMm: et0,
    humedadSueloActualPct: humedadSuelo,
    deficitHidricoDiarioMm,
    laminaNetaMmDia,
    laminaBrutaMmDia,
    volumenPorTareaM3Dia,
    volumenTotalM3Dia,
    volumenTotalLitrosDia,
    caudalRequeridoLitrosPorMinuto,
    caudalRequeridoGPM,
    frecuenciaRecomendada,
    diagnosticoBalance,
  };
}

/**
 * C) ESTIMADOR DE COSTOS, RENTABILIDAD Y PRECIOS DE MERCADO (MERCA SANTO DOMINGO)
 */
export type EscenarioMercado = "conservador" | "promedio" | "alcista";

export interface CostosPorTareaInput {
  preparacion_tierra: number;
  semillas_plantulas: number;
  insumos_fertilizantes: number;
  mano_obra_cosecha: number;
}

export interface ResultadoRentabilidadMercaSD {
  tareas: number;
  escenario: EscenarioMercado;
  precioUnitarioMercaRD: number;
  rendimientoPorTareaAjustado: number;
  produccionTotalUnidades: number;
  costoPorTareaRD: number;
  costoTotalFincaRD: number;
  ingresoBrutoTotalRD: number;
  margenNetoTotalRD: number;
  margenNetoPorTareaRD: number;
  rentabilidadRoiPct: number;
  puntoEquilibrioUnidadesPorTarea: number;
  puntoEquilibrioPrecioMinimoRD: number;
  factorClimaProvinciaTexto: string;
}

export function calcularRentabilidadMercaSD(
  telemetria: TelemetriaProvinciaCompleta,
  perfilCultivo: PerfilCultivoDominicano,
  tareas: number,
  costosPorTarea: CostosPorTareaInput,
  escenario: EscenarioMercado
): ResultadoRentabilidadMercaSD {
  const multPrecio =
    escenario === "conservador" ? 0.85 : escenario === "alcista" ? 1.18 : 1.0;

  const precioUnitarioMercaRD = Math.round(
    perfilCultivo.precio_merca_sd_rd * multPrecio
  );

  // Ajuste de rendimiento según aptitud agroclimática de la provincia seleccionada
  const esCultivoNativoProvincia = telemetria.cultivos_principales.some((c) =>
    c.toLowerCase().includes(perfilCultivo.nombre.split(" ")[0].toLowerCase())
  );
  const humedadSuelo = telemetria.agrometeorologia.humedad_suelo_porcentaje_campo;
  const factorProductividad = esCultivoNativoProvincia
    ? 1.08
    : humedadSuelo < 50
    ? 0.91
    : 1.0;

  const rendimientoPorTareaAjustado = Number(
    (perfilCultivo.rendimiento_medio_por_tarea * factorProductividad).toFixed(2)
  );
  const produccionTotalUnidades = Number(
    (rendimientoPorTareaAjustado * tareas).toFixed(1)
  );

  const costoPorTareaRD =
    Number(costosPorTarea.preparacion_tierra || 0) +
    Number(costosPorTarea.semillas_plantulas || 0) +
    Number(costosPorTarea.insumos_fertilizantes || 0) +
    Number(costosPorTarea.mano_obra_cosecha || 0);

  const costoTotalFincaRD = Math.round(costoPorTareaRD * tareas);
  const ingresoBrutoTotalRD = Math.round(
    produccionTotalUnidades * precioUnitarioMercaRD
  );
  const margenNetoTotalRD = ingresoBrutoTotalRD - costoTotalFincaRD;
  const margenNetoPorTareaRD = Math.round(
    tareas > 0 ? margenNetoTotalRD / tareas : 0
  );
  const rentabilidadRoiPct = Number(
    (costoTotalFincaRD > 0
      ? (margenNetoTotalRD / costoTotalFincaRD) * 100
      : 0
    ).toFixed(1)
  );

  const puntoEquilibrioUnidadesPorTarea = Number(
    (precioUnitarioMercaRD > 0
      ? costoPorTareaRD / precioUnitarioMercaRD
      : 0
    ).toFixed(2)
  );
  const puntoEquilibrioPrecioMinimoRD = Math.round(
    rendimientoPorTareaAjustado > 0
      ? costoPorTareaRD / rendimientoPorTareaAjustado
      : 0
  );

  const factorClimaProvinciaTexto = esCultivoNativoProvincia
    ? `Alta vocación productiva en ${telemetria.provincia_nombre} (+8% rendimiento sobre media nacional)`
    : humedadSuelo < 50
    ? `Zona con déficit hídrico en ${telemetria.provincia_nombre}; requiere riego tecnificado para sostener rendimiento`
    : `Rendimiento estándar proyectado para ${telemetria.provincia_nombre} (${telemetria.macro_region})`;

  return {
    tareas,
    escenario,
    precioUnitarioMercaRD,
    rendimientoPorTareaAjustado,
    produccionTotalUnidades,
    costoPorTareaRD,
    costoTotalFincaRD,
    ingresoBrutoTotalRD,
    margenNetoTotalRD,
    margenNetoPorTareaRD,
    rentabilidadRoiPct,
    puntoEquilibrioUnidadesPorTarea,
    puntoEquilibrioPrecioMinimoRD,
    factorClimaProvinciaTexto,
  };
}

/**
 * D) EVALUADOR DE RIESGO AGROCLIMÁTICO Y ELEGIBILIDAD DE CRÉDITO POR ZONA
 */
export interface RiesgoClimatico3DSincronizado {
  porcentajeRiesgo: number;
  escenario: string;
  horizonteMeses: number;
  diagnostico: string;
}

export interface ResultadoRiesgoYCredito {
  indiceRiesgoZona: "Bajo" | "Moderado" | "Alto";
  puntajeViabilidad: number; // 0 - 100
  riesgoClimatico3DPct?: number;
  compatibilidadCultivoZona: string;
  factoresRiesgoDetectados: string[];
  medidasMitigacionBancaria: string[];
  montoSolicitadoRD: number;
  tasaAnualPct: number;
  plazoMeses: number;
  cuotaMensualEstimadaRD: number;
  servicioDeudaCicloRD: number;
  ingresoNetoProyectadoCicloRD: number;
  coberturaDeudaDSCR: number;
  dictamenElegibilidad: "Elegible Favorable" | "Elegible con Mitigación Técnica" | "Requiere Garantía / Ajuste de Monto";
  codigoFolioTecnico: string;
}

export function evaluarRiesgoYCreditoAgricola(
  telemetria: TelemetriaProvinciaCompleta,
  perfilCultivo: PerfilCultivoDominicano,
  tareas: number,
  montoSolicitadoRD: number,
  tasaAnualPct: number,
  plazoMeses: number,
  rentabilidad: ResultadoRentabilidadMercaSD,
  riesgoClimatico3DSincronizado?: RiesgoClimatico3DSincronizado | null
): ResultadoRiesgoYCredito {
  let score = 84;
  const factoresRiesgo: string[] = [];
  const mitigaciones: string[] = [];

  const humedad = telemetria.agrometeorologia.humedad_suelo_porcentaje_campo;
  const et0 = telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm;
  const viento = telemetria.condiciones.velocidad_viento_kmh;
  const alerta = telemetria.boletin_indomet.nivel_alerta;

  const esVocacionNativa = telemetria.cultivos_principales.some((c) =>
    c.toLowerCase().includes(perfilCultivo.nombre.split(" ")[0].toLowerCase())
  );

  if (esVocacionNativa) {
    score += 8;
  } else {
    score -= 6;
    factoresRiesgo.push(
      `El cultivo ${perfilCultivo.nombre} es secundario frente a los rubros tradicionales de ${telemetria.provincia_nombre} (${telemetria.cultivos_principales.slice(0, 2).join(", ")}).`
    );
  }

  if (riesgoClimatico3DSincronizado) {
    const r3d = riesgoClimatico3DSincronizado.porcentajeRiesgo;
    // Ajustar puntaje de viabilidad bancaria directamente según el riesgo volumétrico 3D sincronizado
    score = Math.round((100 - r3d) * 0.65 + score * 0.35);
    factoresRiesgo.unshift(
      `[Visor Volumétrico 3D Sincronizado · ${r3d}% Riesgo a ${riesgoClimatico3DSincronizado.horizonteMeses}m]: ${riesgoClimatico3DSincronizado.diagnostico}`
    );
    if (r3d > 60) {
      mitigaciones.unshift(
        `Exigir endoso de póliza climática AGRODOSA y desembolso bancario fraccionado por hitos debido al riesgo crítico 3D (${r3d}%).`
      );
    } else if (r3d >= 25) {
      mitigaciones.unshift(
        `Incorporar reserva técnica de contingencia del 10% en el flujo de caja por riesgo climático moderado (${r3d}%).`
      );
    }
  }

  if (alerta === "Roja") {
    score -= 22;
    factoresRiesgo.push(
      `Alerta Roja activa de INDOMET en ${telemetria.provincia_nombre}: ${telemetria.boletin_indomet.fenomeno}.`
    );
  } else if (alerta === "Amarilla") {
    score -= 9;
    factoresRiesgo.push(
      `Vigilancia meteorológica (Alerta Amarilla INDOMET) en ${telemetria.provincia_nombre}: ${telemetria.boletin_indomet.fenomeno}.`
    );
  }

  if (humedad < 54 || et0 >= 4.7) {
    score -= 10;
    factoresRiesgo.push(
      `Riesgo por déficit hídrico y alta evaporación diaria (${et0} mm/día · Humedad suelo: ${humedad}%).`
    );
    mitigaciones.push(
      "Incluir partida de riego presurizado por goteo y reservorio/geomembrana dentro del plan de inversión del crédito."
    );
  } else if (humedad >= 80) {
    score -= 7;
    factoresRiesgo.push(
      `Alta saturación de humedad en suelo (${humedad}%) con riesgo de asfixia radicular o ataques fúngicos.`
    );
    mitigaciones.push(
      "Mantenimiento de canales de drenaje parcelario y programa preventivo con fungicidas cúpricos/biológicos."
    );
  } else {
    factoresRiesgo.push(
      `Humedad edáfica estable (${humedad}% · Promedio 7 días: ${telemetria.promedio_hidratacion_7d}%).`
    );
  }

  if (
    viento >= 19 &&
    (perfilCultivo.id === "platano" || perfilCultivo.id === "banano")
  ) {
    score -= 8;
    factoresRiesgo.push(
      `Brisa sostenida (${viento} km/h con ráfagas de ${telemetria.condiciones.rafaga_viento_kmh} km/h) con riesgo de acame en musáceas.`
    );
    mitigaciones.push(
      "Implementar tutorado/apuntalamiento de plantas paridas y cortinas rompevientos perimetrales."
    );
  }

  mitigaciones.push(
    "Afiliación recomendada a póliza de seguro agropecuario (AGRODOSA) con cobertura climática para la demarcación."
  );

  // Cálculo financiero de cuota mensual (sistema francés)
  const tasaMensual = tasaAnualPct / 100 / 12;
  const nMeses = Math.max(1, plazoMeses);
  const cuotaMensualEstimadaRD = Math.round(
    tasaMensual > 0
      ? (montoSolicitadoRD *
          (tasaMensual * Math.pow(1 + tasaMensual, nMeses))) /
          (Math.pow(1 + tasaMensual, nMeses) - 1)
      : montoSolicitadoRD / nMeses
  );

  const mesesCiclo = Math.max(3, Math.round(perfilCultivo.ciclo_meses));
  const servicioDeudaCicloRD = cuotaMensualEstimadaRD * mesesCiclo;
  const ingresoNetoProyectadoCicloRD = Math.max(
    0,
    rentabilidad.margenNetoTotalRD
  );

  const coberturaDeudaDSCR = Number(
    (servicioDeudaCicloRD > 0
      ? ingresoNetoProyectadoCicloRD / servicioDeudaCicloRD
      : 0
    ).toFixed(2)
  );

  if (coberturaDeudaDSCR >= 1.5) {
    score += 5;
  } else if (coberturaDeudaDSCR < 1.15) {
    score -= 14;
  }

  const puntajeViabilidad = Math.max(25, Math.min(98, Math.round(score)));
  const indiceRiesgoZona: "Bajo" | "Moderado" | "Alto" =
    riesgoClimatico3DSincronizado
      ? riesgoClimatico3DSincronizado.porcentajeRiesgo < 25
        ? "Bajo"
        : riesgoClimatico3DSincronizado.porcentajeRiesgo <= 60
        ? "Moderado"
        : "Alto"
      : puntajeViabilidad >= 76
      ? "Bajo"
      : puntajeViabilidad >= 58
      ? "Moderado"
      : "Alto";

  const dictamenElegibilidad: ResultadoRiesgoYCredito["dictamenElegibilidad"] =
    puntajeViabilidad >= 75 && coberturaDeudaDSCR >= 1.25
      ? "Elegible Favorable"
      : puntajeViabilidad >= 55 && coberturaDeudaDSCR >= 1.0
      ? "Elegible con Mitigación Técnica"
      : "Requiere Garantía / Ajuste de Monto";

  const compatibilidadCultivoZona = esVocacionNativa
    ? `Óptima — Rubro líder en ${telemetria.provincia_nombre} (${telemetria.macro_region})`
    : `Viable con Manejo Tecnificado en ${telemetria.provincia_nombre} (${telemetria.elevacion_msnm} msnm)`;

  const codigoFolioTecnico = `AGRO-RD-${telemetria.codigo_iso}-${Date.now()
    .toString()
    .slice(-5)}`;

  return {
    indiceRiesgoZona,
    puntajeViabilidad,
    riesgoClimatico3DPct: riesgoClimatico3DSincronizado?.porcentajeRiesgo,
    compatibilidadCultivoZona,
    factoresRiesgoDetectados: factoresRiesgo,
    medidasMitigacionBancaria: mitigaciones,
    montoSolicitadoRD,
    tasaAnualPct,
    plazoMeses,
    cuotaMensualEstimadaRD,
    servicioDeudaCicloRD,
    ingresoNetoProyectadoCicloRD,
    coberturaDeudaDSCR,
    dictamenElegibilidad,
    codigoFolioTecnico,
  };
}

/**
 * Exportación a PDF Oficial del "Perfil Técnico de Finca para Crédito" (Banco Agrícola / Banca Privada)
 * Incluye automáticamente el Cronograma de Flujo de Caja y Amortización con Período de Gracia.
 */
export async function descargarPerfilCreditoAgricolaPDF(
  telemetria: TelemetriaProvinciaCompleta,
  perfilCultivo: PerfilCultivoDominicano,
  nombreProductor: string,
  nombreFinca: string,
  npk: ResultadoFertilizacionNPK,
  riego: ResultadoPlanRiego,
  rentabilidad: ResultadoRentabilidadMercaSD,
  credito: ResultadoRiesgoYCredito,
  flujoCajaGracia?: ResultadoFlujoCajaConGracia,
  agroScore?: ResultadoAgroScoreRD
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

  const fmtRD = (n: number) =>
    `RD$ ${Math.round(n).toLocaleString("es-DO")}`;

  // Cabecera Institucional
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 38, "F");

  doc.setTextColor(16, 185, 129);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15.5);
  doc.text(
    "AgroInteligencia RD - Perfil Técnico de Finca para Crédito Agrícola",
    14,
    15
  );

  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    "Expediente Técnico-Financiero para Solicitud de Financiamiento (Banco Agrícola / Banca Privada)",
    14,
    22
  );

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(8.5);
  doc.text(
    `Folio Técnico: ${credito.codigoFolioTecnico}  |  Fecha: ${fechaStr}${agroScore ? `  |  Sello FinTech: ${agroScore.selloValidacionFintech}` : ""}`,
    14,
    30
  );

  // 1. Datos de la Finca y Zonificación Agroclimática
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 42, 182, 26, 2.5, 2.5, "F");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("1. Identificación del Productor y Ubicación Geográfica", 18, 48.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.text(
    `Productor / Solicitante: ${nombreProductor || "Productor Agropecuario Individual"}   |   Finca: ${nombreFinca || `Parcela ${telemetria.provincia_nombre}`}`,
    18,
    54.5
  );
  doc.text(
    `Provincia: ${telemetria.provincia_nombre} (${telemetria.codigo_iso})   |   Macro-región: ${telemetria.macro_region}   |   Elevación: ${telemetria.elevacion_msnm} msnm`,
    18,
    59.5
  );
  doc.text(
    `Rubro Agrícola: ${perfilCultivo.nombre}   |   Extensión: ${npk.tareasTotales} Tareas (${npk.hectareasEquivalentes} ha / ${npk.metrosCuadrados.toLocaleString("es-DO")} m²)`,
    18,
    64.5
  );

  // 1.B Bloque Destacado: AGRO-SCORE RD (300 - 850 PUNTOS) & Sello de Validación FinTech
  let yCursor = 73;
  if (agroScore) {
    const isAAA = agroScore.puntajeTotal >= 700;
    const isStandard = agroScore.puntajeTotal >= 550 && agroScore.puntajeTotal < 700;
    doc.setFillColor(
      isAAA ? 236 : isStandard ? 254 : 254,
      isAAA ? 253 : isStandard ? 243 : 242,
      isAAA ? 245 : isStandard ? 199 : 242
    );
    doc.setDrawColor(
      isAAA ? 16 : isStandard ? 245 : 244,
      isAAA ? 185 : isStandard ? 158 : 63,
      isAAA ? 129 : isStandard ? 11 : 94
    );
    doc.roundedRect(14, yCursor, 182, 27, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `CALIFICACIÓN AGRO-SCORE RD: ${agroScore.puntajeTotal} / 850 PTS — ${agroScore.categoria.toUpperCase()}`,
      18,
      yCursor + 6.5
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    doc.setTextColor(
      isAAA ? 6 : isStandard ? 146 : 153,
      isAAA ? 95 : isStandard ? 64 : 27,
      isAAA ? 70 : isStandard ? 14 : 27
    );
    doc.text(
      `Sello de Validación FinTech: ${agroScore.selloValidacionFintech}   |   Tasa Sugerida Score: ${agroScore.tasaPreferencialSugeridaPct}% Anual`,
      18,
      yCursor + 12
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    const p1 = agroScore.pilares.riesgoClimaticoZona;
    const p2 = agroScore.pilares.trazabilidadGeoespacial;
    const p3 = agroScore.pilares.cumplimientoFitosanitario;
    const p4 = agroScore.pilares.disciplinaBitacoraFlujo;
    doc.text(
      `Desglose 4 Variables: Clima 3D (35%): +${p1.puntosObtenidos}/${p1.puntosMaximos} pts  |  Trazabilidad EUDR (25%): +${p2.puntosObtenidos}/${p2.puntosMaximos} pts  |  Sanidad/Veda (20%): +${p3.puntosObtenidos}/${p3.puntosMaximos} pts  |  Bitácora/Flujo (20%): +${p4.puntosObtenidos}/${p4.puntosMaximos} pts`,
      18,
      yCursor + 17.8
    );
    doc.text(
      `Respaldo Bancario: ${p1.resumenEstado} | ${p2.resumenEstado.slice(0, 72)}`,
      18,
      yCursor + 23.2
    );

    yCursor += 32;
  }

  // 2. Evaluación de Riesgo Agroclimático por Zona
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text("2. Dictamen de Riesgo Agroclimático y Aptitud de Zona", 14, yCursor);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, yCursor + 3, 182, 30, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.2);
  doc.text(
    `Índice de Riesgo de Zona: ${credito.indiceRiesgoZona.toUpperCase()} (Viabilidad Agroclimática: ${credito.puntajeViabilidad}/100)`,
    18,
    yCursor + 9.5
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.3);
  doc.text(
    `Telemetría Actual INDOMET: Alerta ${telemetria.boletin_indomet.nivel_alerta} · Temp: ${telemetria.condiciones.temperatura_c}°C · Humedad Suelo: ${telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}% · Evaporación: ${telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm} mm/día`,
    18,
    yCursor + 15
  );
  doc.text(`Suelo Predominante: ${telemetria.suelo_predominante}`, 18, yCursor + 20);

  const mitigText = doc.splitTextToSize(
    `Mitigación Técnica Recomendada: ${credito.medidasMitigacionBancaria.join(" ")}`,
    174
  );
  doc.text(mitigText.slice(0, 2), 18, yCursor + 25.2);

  yCursor += 39;

  // 3. Plan Técnico de Fertilización NPK y Balance Hídrico
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(
    "3. Plan Agronómico Respaldado (Fertilización NPK y Riego por Tarea)",
    14,
    yCursor
  );

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, yCursor + 3, 182, 28, 2, 2, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.3);
  doc.text(
    `Requerimiento NPK Total (${npk.tareasTotales} tareas): Nitrógeno (N): ${npk.nitrogeno.qqTotal} qq (${npk.nitrogeno.kgTotal} kg) | Fósforo (P₂O₅): ${npk.fosforo.qqTotal} qq (${npk.fosforo.kgTotal} kg) | Potasio (K₂O): ${npk.potasio.qqTotal} qq (${npk.potasio.kgTotal} kg)`,
    18,
    yCursor + 9.5
  );
  doc.text(
    `Fórmula Comercial y Enmienda: ${npk.formulaComercialSugerida} (${npk.sacos100LbFormulaTotales} sacos 100 lb) + ${npk.enmiendaRecomendada}`,
    18,
    yCursor + 15
  );
  doc.text(
    `Plan Hídrico (${riego.sistema.toUpperCase()} - ${riego.eficienciaPct}% efic.): Lámina Bruta ${riego.laminaBrutaMmDia} mm/día · Volumen: ${riego.volumenPorTareaM3Dia} m³/tarea/día (Total finca: ${riego.volumenTotalM3Dia} m³/día)`,
    18,
    yCursor + 20.5
  );
  doc.text(
    `Horario Oficial Recomendado: ${telemetria.agrometeorologia.ventana_riego_optima.slice(0, 108)}`,
    18,
    yCursor + 26
  );

  yCursor += 37;

  // 4. Presupuesto de Costos, Rentabilidad Merca Santo Domingo y Capacidad de Pago
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(
    "4. Evaluación Financiera, Flujo de Caja (Merca SD) y Capacidad de Pago",
    14,
    yCursor
  );

  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(14, yCursor + 3, 182, 48, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(6, 95, 70);
  doc.text(
    `Dictamen de Elegibilidad Crediticia: ${credito.dictamenElegibilidad.toUpperCase()}`,
    18,
    yCursor + 10
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Costo de Producción por Tarea: ${fmtRD(rentabilidad.costoPorTareaRD)}   |   Costo Total de Finca (${rentabilidad.tareas} tareas): ${fmtRD(rentabilidad.costoTotalFincaRD)}`,
    18,
    yCursor + 16.5
  );
  doc.text(
    `Producción Proyectada: ${rentabilidad.produccionTotalUnidades} ${perfilCultivo.unidad_comercial}   |   Precio Ref. Merca SD (${rentabilidad.escenario}): ${fmtRD(rentabilidad.precioUnitarioMercaRD)}`,
    18,
    yCursor + 22.5
  );
  doc.text(
    `Ingreso Bruto Proyectado: ${fmtRD(rentabilidad.ingresoBrutoTotalRD)}   |   Margen Neto (Utilidad): ${fmtRD(rentabilidad.margenNetoTotalRD)} (ROI: ${rentabilidad.rentabilidadRoiPct}%)`,
    18,
    yCursor + 28.5
  );
  doc.text(
    `Punto de Equilibrio: ${rentabilidad.puntoEquilibrioUnidadesPorTarea} ${perfilCultivo.unidad_comercial}/tarea (Precio mínimo: ${fmtRD(rentabilidad.puntoEquilibrioPrecioMinimoRD)})`,
    18,
    yCursor + 34.5
  );

  doc.setFont("helvetica", "bold");
  doc.text(
    `Monto de Crédito Solicitado: ${fmtRD(credito.montoSolicitadoRD)}  |  Tasa: ${credito.tasaAnualPct}% anual  |  Plazo: ${credito.plazoMeses} meses`,
    18,
    yCursor + 41
  );
  doc.text(
    `Cuota Mensual Estimada: ${fmtRD(credito.cuotaMensualEstimadaRD)}  |  Índice de Cobertura de Deuda (DSCR): ${credito.coberturaDeudaDSCR}x`,
    18,
    yCursor + 47
  );

  // Si existe simulación de Flujo de Caja con Período de Gracia, agregar Página 2 con el Cronograma Completo
  if (flujoCajaGracia && flujoCajaGracia.cronograma.length > 0) {
    doc.addPage();

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 28, "F");

    doc.setTextColor(16, 185, 129);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.text(
      `5. Cronograma de Flujo de Caja y Amortización con Período de Gracia (${flujoCajaGracia.mesesGraciaAplicados} Meses)`,
      14,
      13
    );

    doc.setTextColor(226, 232, 240);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.text(
      `Rubro: ${perfilCultivo.nombre} (Ciclo: ${perfilCultivo.ciclo_meses} meses)  |  Modalidad: ${flujoCajaGracia.modalidad === "pago_al_corte" ? "Pago al Corte / Cosecha" : "Cuota Mensual Post-Gracia"}  |  Folio: ${credito.codigoFolioTecnico}`,
      14,
      21
    );

    doc.setFillColor(15, 23, 42);
    doc.rect(14, 34, 182, 7.5, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("Mes", 16, 39);
    doc.text("Fase Fenológica", 28, 39);
    doc.text("Saldo Inicial", 74, 39);
    doc.text("Interés", 102, 39);
    doc.text("Amortización", 123, 39);
    doc.text("Ingreso Cosecha", 148, 39);
    doc.text("Flujo Neto", 174, 39);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.3);

    const filasMostrar = flujoCajaGracia.cronograma.slice(0, 26);
    filasMostrar.forEach((f, idx) => {
      const y = 46.5 + idx * 7;
      if (f.esPeriodoGracia) {
        doc.setFillColor(254, 252, 232);
        doc.rect(14, y - 4.8, 182, 6.8, "F");
      } else if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y - 4.8, 182, 6.8, "F");
      }

      doc.setTextColor(15, 23, 42);
      doc.text(
        `M${f.mes}${f.esPeriodoGracia ? " (G)" : ""}`,
        16,
        y
      );
      doc.text(f.etapaFenologica.slice(0, 24), 28, y);
      doc.text(fmtRD(f.saldoInicialRD), 74, y);
      doc.text(fmtRD(f.interesMensualRD), 102, y);
      doc.text(fmtRD(f.amortizacionCapitalRD), 123, y);
      doc.setTextColor(f.ingresoCosechaMesRD > 0 ? 6 : 100, f.ingresoCosechaMesRD > 0 ? 95 : 116, f.ingresoCosechaMesRD > 0 ? 70 : 139);
      doc.text(fmtRD(f.ingresoCosechaMesRD), 148, y);
      doc.setTextColor(f.flujoNetoMesRD >= 0 ? 6 : 185, f.flujoNetoMesRD >= 0 ? 95 : 28, f.flujoNetoMesRD >= 0 ? 70 : 28);
      doc.text(fmtRD(f.flujoNetoMesRD), 174, y);
    });
  }

  // Firma y Respaldo Técnico
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "Certificación Digital de Telemetría: Datos satelitales y agrometeorológicos cruzados con INDOMET, Open-Meteo y precios de referencia",
    14,
    242
  );
  doc.text(
    "de Merca Santo Domingo. Unidad agronómica estándar: 1 Tarea Dominicana = 628.86 m² (1 Hectárea = 15.90 tareas).",
    14,
    247
  );

  doc.setDrawColor(148, 163, 184);
  doc.line(18, 270, 88, 270);
  doc.line(120, 270, 190, 270);
  doc.setFontSize(8);
  doc.text("Firma del Productor / Solicitante", 32, 275);
  doc.text("Sello / Oficial de Crédito Agrícola", 132, 275);

  doc.save(
    `Perfil_Tecnico_Credito_${telemetria.provincia_id}_${perfilCultivo.id}_RD.pdf`
  );
}

/**
 * 3. CENTRO DE ALERTAS FITOSANITARIAS (BASADO EN CLIMA REAL DE LA PROVINCIA ACTIVA)
 */
export interface AlertaFitosanitaria {
  id: string;
  nombreComun: string;
  agenteCausal: string;
  nivelRiesgo: "Alto" | "Moderado" | "Preventivo";
  cultivosAfectados: string[];
  condicionDisparadora: string;
  sintomasClave: string;
  protocoloControlPorTarea: string;
  productoOrganicoRecomendado: string;
}

export function generarAlertasFitosanitariasProvincia(
  telemetria: TelemetriaProvinciaCompleta
): AlertaFitosanitaria[] {
  const temp = telemetria.condiciones.temperatura_c;
  const humedadSuelo = telemetria.agrometeorologia.humedad_suelo_porcentaje_campo;
  const humedadRel = telemetria.condiciones.humedad_relativa_pct;
  const et0 = telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm;
  const elevacion = telemetria.elevacion_msnm;
  const alertas: AlertaFitosanitaria[] = [];

  // Caso 1: Alta humedad y temperatura cálida/templada (ej. Duarte, La Vega, Samaná, María Trinidad Sánchez, Monte Plata)
  if (humedadSuelo >= 70 || humedadRel >= 76) {
    alertas.push({
      id: `fito-sigatoka-${telemetria.provincia_id}`,
      nombreComun: "Sigatoka Negra en Musáceas",
      agenteCausal: "Mycosphaerella fijiensis (Hongo Ascomiceto)",
      nivelRiesgo: humedadSuelo >= 78 ? "Alto" : "Moderado",
      cultivosAfectados: ["Plátano", "Banano", "Guineo"],
      condicionDisparadora: `Humedad edáfica elevada (${humedadSuelo}%), humedad relativa del ${humedadRel}% y temperatura de ${temp}°C en ${telemetria.provincia_nombre} favorecen la germinación de esporas foliares.`,
      sintomasClave:
        "Pizcas rojizas en el envés de la hoja 3 y 4 que evolucionan a estrías negras y necrosis prematura del área foliar.",
      protocoloControlPorTarea:
        "Deshoje sanitario semanal temprano + aplicación de 1.5 lb de Caldo Bordelés o 250 ml de Aceite Mineral Agrícola + Bacillus subtilis por Tarea (628.86 m²).",
      productoOrganicoRecomendado:
        "Caldo Bordelés 1.5 lb/tarea + Trichoderma harzianum 200 g/tarea",
    });

    alertas.push({
      id: `fito-moniliasis-${telemetria.provincia_id}`,
      nombreComun: "Moniliasis y Mazorca Negra del Cacao",
      agenteCausal: "Moniliophthora roreri / Phytophthora palmivora",
      nivelRiesgo: humedadSuelo >= 76 ? "Alto" : "Moderado",
      cultivosAfectados: ["Cacao", "Frutales de Bosque Húmedo"],
      condicionDisparadora: `Microclima húmedo en ${telemetria.provincia_nombre} (${humedadRel}% HR y ${telemetria.pluviometria_anual_mm} mm/año) propicia condensación nocturna sobre mazorcas.`,
      sintomasClave:
        "Jorobas o deformaciones en mazorcas jóvenes, manchas color chocolate cubiertas de polvo blanco-cremoso (esporas).",
      protocoloControlPorTarea:
        "Poda de ventilación para entrada de sol (regular sombra al 30%), remoción semanal de mazorcas enfermas y aspersión de Oxicloruro de Cobre (1.2 lb/tarea).",
      productoOrganicoRecomendado:
        "Caldo Sulfocálcico 1.5 L/tarea + Poda fitosanitaria",
    });

    if (
      telemetria.cultivos_principales.some((c) =>
        c.toLowerCase().includes("arroz")
      ) ||
      humedadSuelo >= 78
    ) {
      alertas.push({
        id: `fito-piricularia-${telemetria.provincia_id}`,
        nombreComun: "Piricularia o Añublo del Arroz",
        agenteCausal: "Pyricularia oryzae (Magnaporthe oryzae)",
        nivelRiesgo: "Alto",
        cultivosAfectados: ["Arroz"],
        condicionDisparadora: `Rocío matutino prolongado con humedad de suelo al ${humedadSuelo}% y ${temp}°C en ${telemetria.provincia_nombre}.`,
        sintomasClave:
          "Lesiones en forma de rombo o huso con centro grisáceo y borde marrón en hojas y nudo del cuello de la panícula.",
        protocoloControlPorTarea:
          "Evitar exceso de Nitrógeno de golpe; aplicar Silicio Foliar (250 ml/tarea) + Pseudomonas fluorescens al inicio de embuchamiento.",
        productoOrganicoRecomendado:
          "Silicio Agrícola Soluble 250 ml/tarea + Extracto de Neem",
      });
    }
  }

  // Caso 2: Clima seco, cálido y alta evaporación (ej. Valverde, Azua, Monte Cristi, Peravia, San Juan, Pedernales)
  if (humedadSuelo < 68 || et0 >= 4.1 || temp >= 29.0) {
    alertas.push({
      id: `fito-moscablanca-${telemetria.provincia_id}`,
      nombreComun: "Mosca Blanca y Complejo Geminivirus",
      agenteCausal: "Bemisia tabaci (Vector de TYLCV / BGYMV)",
      nivelRiesgo: et0 >= 4.5 || humedadSuelo < 56 ? "Alto" : "Moderado",
      cultivosAfectados: [
        "Tomate",
        "Habichuela",
        "Ají / Pimiento",
        "Melón",
        "Berenjena",
      ],
      condicionDisparadora: `Clima cálido (${temp}°C) y evaporación diaria elevada (${et0} mm/día) con humedad de suelo en ${humedadSuelo}% en ${telemetria.provincia_nombre} aceleran el ciclo reproductivo del insecto.`,
      sintomasClave:
        "Nubes de adultos blancos al mover el follaje, melaza pegajosa, fumagina y encrespamiento amarillo apical de hojas jóvenes.",
      protocoloControlPorTarea:
        "Colocar 4 trampas amarillas adhesivas por tarea + pulverizar Jabón Potásico (300 ml/tarea) con Beauveria bassiana (150 g/tarea) al atardecer.",
      productoOrganicoRecomendado:
        "Beauveria bassiana 150 g/tarea + Jabón Potásico + Aceite de Neem",
    });

    alertas.push({
      id: `fito-acaros-${telemetria.provincia_id}`,
      nombreComun: "Ácaro Rojo (Arañita Roja) y Trips",
      agenteCausal: "Tetranychus urticae / Frankliniella occidentalis",
      nivelRiesgo: humedadSuelo < 55 ? "Alto" : "Moderado",
      cultivosAfectados: [
        "Banano",
        "Plátano",
        "Hortalizas",
        "Aguacate",
        "Cítricos",
        "Yuca",
      ],
      condicionDisparadora: `Baja humedad edáfica (${humedadSuelo}%), radiación UV alta y brisa seca (${telemetria.condiciones.velocidad_viento_kmh} km/h) favorecen colonias en el envés foliar.`,
      sintomasClave:
        "Punteado clorótico bronceado en hojas, finas telarañas en el envés y cicatrices plateadas en frutos jóvenes.",
      protocoloControlPorTarea:
        "Mantener riego oportuno para reducir polvo foliar + aplicar Azufre Micronizado Mojable (1.0 lb/tarea) o Extracto de Canela/Ajo (200 ml/tarea).",
      productoOrganicoRecomendado:
        "Azufre Mojable 1.0 lb/tarea + Extracto Botánico de Ajo-Ají",
    });
  }

  // Caso 3: Zonas altas y frescas de montaña (ej. Constanza / La Vega, Ocoa, Monseñor Nouel)
  if (elevacion >= 220 || temp <= 25.0) {
    alertas.push({
      id: `fito-tizon-${telemetria.provincia_id}`,
      nombreComun: "Tizón Tardío (Quemao) y Mildiu Velloso",
      agenteCausal: "Phytophthora infestans / Peronospora destructor",
      nivelRiesgo: "Alto",
      cultivosAfectados: [
        "Papa",
        "Tomate",
        "Ajo",
        "Cebolla",
        "Hortalizas de Clima Frío",
      ],
      condicionDisparadora: `Contraste térmico de montaña en ${telemetria.provincia_nombre} (${elevacion} msnm, ${temp}°C) y neblina nocturna con ${humedadRel}% de humedad relativa.`,
      sintomasClave:
        "Manchas acuosas oscuras en bordes de hojas y tallos con vellosidad blanquecina en el envés durante las primeras horas de la mañana.",
      protocoloControlPorTarea:
        "Riego exclusivamente temprano en la mañana (nunca nocturno) + aplicación preventiva de Fosfito de Potasio (250 ml/tarea) y Bacillus amyloliquefaciens.",
      productoOrganicoRecomendado:
        "Fosfito de Potasio 250 ml/tarea + Caldo Bordelés al 1%",
    });
  }

  return alertas;
}
