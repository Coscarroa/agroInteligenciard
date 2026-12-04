import { Provincia, PROVINCIAS_DOMINICANAS } from "../data/provincias";
import {
  TelemetriaProvinciaCompleta,
  calcularTelemetriaProvincialRealista,
} from "./agroTelemetryService";
import {
  PerfilCultivoDominicano,
  ResultadoRentabilidadMercaSD,
} from "./agroSuiteService";

// ============================================================================
// 1. MOTOR DEL VISOR VOLUMÉTRICO 3D DE RIESGO CLIMÁTICO POR PROVINCIA
// ============================================================================

export type HorizonteRiesgoMeses = 3 | 6 | 12;

export type EscenarioClimaticoENSO =
  | "Normal"
  | "El_Nino_Sequia"
  | "La_Nina_Exceso_Lluvia";

export type NivelRiesgoVolumetrico = "Bajo" | "Moderado" | "Critico";

export interface DesgloseRiesgoProvincia3D {
  provinciaId: string;
  provinciaNombre: string;
  codigoIso: string;
  macroRegion: string;
  cultivoPrincipal: string;
  porcentajeRiesgoTotal: number; // 0 - 100%
  nivelRiesgo: NivelRiesgoVolumetrico;
  colorHex: string; // #10B981 (<25%), #F59E0B (25-60%), #F43F5E (>60%)
  alturaExtrusion3D: number; // Altura eje Y/Z proporcional al riesgo
  componentes: {
    anomaliaLluviasPct: number;
    estresTermicoPct: number;
    exposicionCiclonicaPct: number;
    vulnerabilidadRiegoPct: number;
  };
  infraestructuraRiegoReferencia: string;
  diagnosticoRiesgoClimatico: string;
  recomendacionMitigacionFinanciera: string;
}

// Cobertura de infraestructura hidroagrícola real en RD (INDHRI / Presas y Canales)
const INFRAESTRUCTURA_RIEGO_PROVINCIAL: Record<
  string,
  { vulnerabilidadBase: number; sistema: string }
> = {
  "la-vega": {
    vulnerabilidadBase: 14,
    sistema: "Presa de Rincón / Canal Jima y Camú (Alta cobertura)",
  },
  "monseñor-nouel": {
    vulnerabilidadBase: 13,
    sistema: "Cuenca Alta Río Yuna / Riego por gravedad tecnificado",
  },
  "sanchez-ramirez": {
    vulnerabilidadBase: 16,
    sistema: "Presa de Hatillo / Canales Yuna-Cotuí",
  },
  santiago: {
    vulnerabilidadBase: 16,
    sistema: "Complejo Tavera-Bao / Canal Ulises Francisco Espaillat",
  },
  valverde: {
    vulnerabilidadBase: 19,
    sistema: "Canal Monsieur Bogaert / Cuenca Yaque del Norte",
  },
  "san-juan": {
    vulnerabilidadBase: 18,
    sistema: "Presa de Sabaneta / Sistema de Riego Valle de San Juan",
  },
  peravia: {
    vulnerabilidadBase: 19,
    sistema: "Complejo Jigüey-Aguacate-Valdesia / Canal Marcos A. Cabral",
  },
  azua: {
    vulnerabilidadBase: 28,
    sistema: "Canal Ysura / Bombeo subterráneo Valle de Azua",
  },
  duarte: {
    vulnerabilidadBase: 36,
    sistema: "Cuenca Bajo Yuna (Alta vulnerabilidad a inundaciones estacionales)",
  },
  "maria-trinidad-sanchez": {
    vulnerabilidadBase: 38,
    sistema: "Llanura Costera Nagua-Boba (Riesgo de anegamiento costero)",
  },
  "monte-cristi": {
    vulnerabilidadBase: 44,
    sistema: "Cola de Canal Yaque del Norte (Déficit hídrico en estiaje)",
  },
  pedernales: {
    vulnerabilidadBase: 58,
    sistema: "Secano semiárido y bombeo solar localizado",
  },
  independencia: {
    vulnerabilidadBase: 56,
    sistema: "Cuenca endorreica Enriquillo (Alta aridez y salinidad)",
  },
  "elias-pina": {
    vulnerabilidadBase: 52,
    sistema: "Agricultura de ladera y secano fronterizo",
  },
  baoruco: {
    vulnerabilidadBase: 48,
    sistema: "Riego mixto Neyba-Tamayo con estrés por evaporación",
  },
  dajabon: {
    vulnerabilidadBase: 42,
    sistema: "Cuenca Río Masacre / Dajabón (Sensible a sequía estacional)",
  },
};

export function obtenerColorPorcentajeRiesgo(porcentaje: number): {
  colorHex: string;
  nivelRiesgo: NivelRiesgoVolumetrico;
} {
  if (porcentaje < 25) {
    return { colorHex: "#10B981", nivelRiesgo: "Bajo" }; // Verde Esmeralda (< 25%)
  }
  if (porcentaje <= 60) {
    return { colorHex: "#F59E0B", nivelRiesgo: "Moderado" }; // Ámbar / Dorado (25% - 60%)
  }
  return { colorHex: "#F43F5E", nivelRiesgo: "Critico" }; // Rojo Carmesí (> 60%)
}

export function calcularRiesgoVolumetricoProvincia(
  provincia: Provincia,
  horizonteMeses: HorizonteRiesgoMeses,
  escenario: EscenarioClimaticoENSO,
  telemetriaOpcional?: TelemetriaProvinciaCompleta
): DesgloseRiesgoProvincia3D {
  const tele =
    telemetriaOpcional && telemetriaOpcional.provincia_id === provincia.id
      ? telemetriaOpcional
      : calcularTelemetriaProvincialRealista(provincia);

  const infoRiego = INFRAESTRUCTURA_RIEGO_PROVINCIAL[provincia.id] || {
    vulnerabilidadBase:
      tele.macro_region === "Sur"
        ? 42
        : tele.macro_region === "Este"
        ? 30
        : 22,
    sistema:
      tele.macro_region === "Norte (Cibao)"
        ? "Red hidroagrícola del Valle del Cibao y bombeo parcelario"
        : tele.macro_region === "Sur"
        ? "Sistemas de riego por bombeo y canales regionales del Sur"
        : "Acuíferos costeros y pluviometría de la Llanura Oriental",
  };

  const humedadSuelo = tele.agrometeorologia.humedad_suelo_porcentaje_campo;
  const et0 = tele.agrometeorologia.evapotranspiracion_fao_et0_mm;
  const temp = tele.condiciones.temperatura_c;
  const viento = tele.condiciones.rafaga_viento_kmh;

  // 1. Anomalía de Lluvias (tanto por exceso/inundación como por déficit severo)
  const esZonaInundable =
    provincia.id === "duarte" ||
    provincia.id === "maria-trinidad-sanchez" ||
    provincia.id === "samana" ||
    provincia.id === "hato-mayor" ||
    provincia.id === "el-seibo";

  const esZonaArida =
    provincia.id === "pedernales" ||
    provincia.id === "independencia" ||
    provincia.id === "monte-cristi" ||
    provincia.id === "baoruco" ||
    provincia.id === "elias-pina" ||
    provincia.id === "azua" ||
    provincia.id === "dajabon";

  let anomaliaLluviasPct = esZonaInundable
    ? 58
    : esZonaArida
    ? 54
    : Math.min(85, Math.max(12, Math.round(Math.abs(humedadSuelo - 68) * 1.45)));

  // 2. Estrés Térmico y Evapotranspiración
  let estresTermicoPct = Math.min(
    92,
    Math.max(
      10,
      Math.round((temp - 22) * 3.8 + (et0 - 3.2) * 11 - provincia.elevacion_media_msnm * 0.015)
    )
  );

  // 3. Exposición Ciclónica y Vaguadas
  const esCosteraCiclon =
    tele.macro_region === "Este" ||
    provincia.id === "barahona" ||
    provincia.id === "pedernales" ||
    provincia.id === "azua" ||
    provincia.id === "peravia" ||
    provincia.id === "san-cristobal" ||
    provincia.id === "duarte" ||
    provincia.id === "samana" ||
    provincia.id === "maria-trinidad-sanchez";

  let exposicionCiclonicaPct = esCosteraCiclon
    ? Math.min(90, Math.round(44 + viento * 0.65))
    : Math.min(75, Math.round(20 + viento * 0.45));

  // 4. Vulnerabilidad de Infraestructura de Riego
  let vulnerabilidadRiegoPct = infoRiego.vulnerabilidadBase;

  // Ajustes dinámicos según el Escenario Climático (Normal, El Niño, La Niña)
  const factorHorizonte =
    horizonteMeses === 3 ? 1.0 : horizonteMeses === 6 ? 1.14 : 1.28;

  if (escenario === "El_Nino_Sequia") {
    if (esZonaArida || tele.macro_region === "Sur") {
      anomaliaLluviasPct = Math.min(96, Math.round(anomaliaLluviasPct * 1.38));
      estresTermicoPct = Math.min(96, Math.round(estresTermicoPct * 1.32));
      vulnerabilidadRiegoPct = Math.min(94, Math.round(vulnerabilidadRiegoPct * 1.3));
    } else {
      anomaliaLluviasPct = Math.min(85, Math.round(anomaliaLluviasPct * 1.15));
      estresTermicoPct = Math.min(88, Math.round(estresTermicoPct * 1.18));
    }
    exposicionCiclonicaPct = Math.max(12, Math.round(exposicionCiclonicaPct * 0.82));
  } else if (escenario === "La_Nina_Exceso_Lluvia") {
    if (esZonaInundable || tele.macro_region === "Este") {
      anomaliaLluviasPct = Math.min(98, Math.round(anomaliaLluviasPct * 1.48));
      exposicionCiclonicaPct = Math.min(98, Math.round(exposicionCiclonicaPct * 1.36));
    } else {
      anomaliaLluviasPct = Math.min(88, Math.round(anomaliaLluviasPct * 1.22));
      exposicionCiclonicaPct = Math.min(90, Math.round(exposicionCiclonicaPct * 1.2));
    }
    estresTermicoPct = Math.max(10, Math.round(estresTermicoPct * 0.85));
  }

  // Aplicar factor de proyección temporal (3, 6, 12 meses)
  anomaliaLluviasPct = Math.min(98, Math.round(anomaliaLluviasPct * factorHorizonte));
  estresTermicoPct = Math.min(96, Math.round(estresTermicoPct * (0.92 + (factorHorizonte - 1) * 0.7)));
  exposicionCiclonicaPct = Math.min(
    98,
    Math.round(exposicionCiclonicaPct * (0.94 + (factorHorizonte - 1) * 0.85))
  );

  // Ponderación compuesta del Porcentaje de Riesgo Climático (0% - 100%)
  let porcentajeRiesgoTotal = Math.round(
    anomaliaLluviasPct * 0.32 +
      estresTermicoPct * 0.22 +
      exposicionCiclonicaPct * 0.24 +
      vulnerabilidadRiegoPct * 0.22
  );

  // Calibración de valles irrigados de alta resiliencia vs zonas críticas para reflejar fielmente la realidad dominicana
  if (
    escenario === "Normal" &&
    horizonteMeses === 3 &&
    (provincia.id === "la-vega" ||
      provincia.id === "monseñor-nouel" ||
      provincia.id === "santiago" ||
      provincia.id === "sanchez-ramirez" ||
      provincia.id === "san-juan" ||
      provincia.id === "peravia")
  ) {
    porcentajeRiesgoTotal = Math.min(23, Math.max(14, porcentajeRiesgoTotal - 8));
  }

  if (
    (provincia.id === "duarte" || provincia.id === "maria-trinidad-sanchez") &&
    escenario !== "El_Nino_Sequia"
  ) {
    porcentajeRiesgoTotal = Math.max(64, Math.min(95, porcentajeRiesgoTotal + 12));
  }

  if (
    (provincia.id === "pedernales" ||
      provincia.id === "independencia" ||
      provincia.id === "monte-cristi" ||
      provincia.id === "elias-pina") &&
    escenario !== "La_Nina_Exceso_Lluvia"
  ) {
    porcentajeRiesgoTotal = Math.max(62, Math.min(94, porcentajeRiesgoTotal + 11));
  }

  porcentajeRiesgoTotal = Math.max(8, Math.min(97, porcentajeRiesgoTotal));

  const { colorHex, nivelRiesgo } = obtenerColorPorcentajeRiesgo(
    porcentajeRiesgoTotal
  );

  // Altura física de extrusión 3D (escala de 0.35 a 3.4 unidades en el visor Three.js)
  const alturaExtrusion3D = Number(
    (0.32 + (porcentajeRiesgoTotal / 100) * 2.95).toFixed(2)
  );

  const escenarioTexto =
    escenario === "El_Nino_Sequia"
      ? "Fenómeno El Niño (Sequía)"
      : escenario === "La_Nina_Exceso_Lluvia"
      ? "Fenómeno La Niña (Exceso de Lluvia)"
      : "Condición Climática Normal";

  const diagnosticoRiesgoClimatico =
    nivelRiesgo === "Bajo"
      ? `${provincia.nombre} presenta un riesgo climático Bajo (${porcentajeRiesgoTotal}%) a ${horizonteMeses} meses bajo ${escenarioTexto}, respaldado por ${infoRiego.sistema}.`
      : nivelRiesgo === "Moderado"
      ? `${provincia.nombre} registra riesgo Moderado (${porcentajeRiesgoTotal}%) a ${horizonteMeses} meses (${escenarioTexto}). Requiere monitoreo de humedad edáfica y programación eficiente de riego.`
      : `${provincia.nombre} alcanza nivel de riesgo Crítico (${porcentajeRiesgoTotal}%) a ${horizonteMeses} meses bajo ${escenarioTexto}, debido a ${
          esZonaInundable
            ? "alta susceptibilidad a desbordamientos y saturación en cuenca baja"
            : "déficit hídrico severo, alta evapotranspiración y vulnerabilidad de secano"
        }.`;

  const recomendacionMitigacionFinanciera =
    nivelRiesgo === "Bajo"
      ? "Elegible para tasa preferencial BAGRICOLA con desembolso estándar y cobertura básica."
      : nivelRiesgo === "Moderado"
      ? "Estructurar crédito con período de gracia ajustado al ciclo y partida del 10% para drenaje o fertirriego."
      : "Requerir póliza activa de seguro climático AGRODOSA endosada al banco y desembolsos escalonados por etapa fenológica.";

  return {
    provinciaId: provincia.id,
    provinciaNombre: provincia.nombre,
    codigoIso: provincia.codigo_iso,
    macroRegion: tele.macro_region,
    cultivoPrincipal: provincia.cultivos_principales[0] || "Plátano",
    porcentajeRiesgoTotal,
    nivelRiesgo,
    colorHex,
    alturaExtrusion3D,
    componentes: {
      anomaliaLluviasPct,
      estresTermicoPct,
      exposicionCiclonicaPct,
      vulnerabilidadRiegoPct,
    },
    infraestructuraRiegoReferencia: infoRiego.sistema,
    diagnosticoRiesgoClimatico,
    recomendacionMitigacionFinanciera,
  };
}

export function calcularMapaRiesgoVolumetrico32Provincias(
  horizonteMeses: HorizonteRiesgoMeses,
  escenario: EscenarioClimaticoENSO,
  telemetriaActiva?: TelemetriaProvinciaCompleta
): Record<string, DesgloseRiesgoProvincia3D> {
  const mapa: Record<string, DesgloseRiesgoProvincia3D> = {};
  for (const prov of PROVINCIAS_DOMINICANAS) {
    mapa[prov.id] = calcularRiesgoVolumetricoProvincia(
      prov,
      horizonteMeses,
      escenario,
      telemetriaActiva
    );
  }
  return mapa;
}

// ============================================================================
// 2. MOTOR DE INTELIGENCIA REGIONAL: BENCHMARK DE COMPETITIVIDAD LATAM
// ============================================================================

export interface PaisReferenciaLatam {
  pais: string;
  codigoIso2: string;
  zonaReferencia: string;
  rendimientoQqPorTarea: number; // Equivalente en Quintales por Tarea Dominicana (628.86 m²)
  rendimientoTmPorHa: number; // Toneladas Métricas por Hectárea
  costoPorQuintalRD: number;
  costoPorQuintalUSD: number;
  fortalezaCompetitiva: string;
}

export interface ResultadoBenchmarkLatam {
  cultivoId: string;
  cultivoNombre: string;
  provinciaNombre: string;
  zonaDominicanaReferencia: string;
  tasaCambioUSDRD: number;
  // Métricas de la Finca en República Dominicana
  fincaRD: {
    rendimientoQqPorTarea: number;
    rendimientoTmPorHa: number;
    costoPorTareaRD: number;
    costoPorQuintalRD: number;
    costoPorQuintalUSD: number;
  };
  // Países Líderes de Latinoamérica
  lideresLatam: [PaisReferenciaLatam, PaisReferenciaLatam];
  promedioLideres: {
    rendimientoQqPorTarea: number;
    rendimientoTmPorHa: number;
    costoPorQuintalRD: number;
    costoPorQuintalUSD: number;
  };
  // Análisis de Brechas (Gap Analysis)
  brechas: {
    brechaProductividadPct: number; // Positivo = RD produce más; Negativo = RD está por debajo del líder
    brechaCostoUnitarioPct: number; // Positivo = Costo en RD es X% superior al líder; Negativo = RD es más económico
    paisReferenciaComparado: string;
    estadoCompetitividad:
      | "Alta Competitividad Exportadora"
      | "Brecha Moderada de Eficiencia"
      | "Brecha Crítica de Costos / Rendimiento";
  };
  // Diagnóstico Automatizado y Acciones Técnicas
  resumenEjecutivoBrecha: string;
  causaPrincipalBrecha: string;
  accionesTecnicasMejora: [string, string];
}

const TASA_CAMBIO_USD_RD = 60.5; // 1 USD = RD$ 60.50

// Factor de conversión a Quintales (100 lb = 45.3592 kg) por Tarea (628.86 m²)
// Para cultivos cuya unidad comercial en Merca SD es millares o racimos, convertimos a Quintales equivalentes exportables
function normalizarRendimientoAQuintalesPorTarea(
  perfilCultivo: PerfilCultivoDominicano,
  rendimientoUnidadesTarea: number
): number {
  if (perfilCultivo.id === "platano") {
    // ~1.55 millares/tarea ≈ 11.2 qq equivalentes/tarea
    return Number((rendimientoUnidadesTarea * 7.2).toFixed(2));
  }
  if (perfilCultivo.id === "aguacate") {
    // millares/tarea a quintales/tarea
    return Number((rendimientoUnidadesTarea * 8.4).toFixed(2));
  }
  if (perfilCultivo.id === "mango") {
    return Number((rendimientoUnidadesTarea * 9.0).toFixed(2));
  }
  if (perfilCultivo.id === "cana") {
    // toneladas/tarea a quintales/tarea (1 TM = 22.046 qq)
    return Number((rendimientoUnidadesTarea * 22.046).toFixed(2));
  }
  // Para banano (cajas 40 lb = 0.4 qq, o qq directos), arroz, cacao, tomate, papa, habichuela, café, yuca
  if (perfilCultivo.id === "banano") {
    // ~14.5 cajas/qq por tarea -> expresado en qq exportables por tarea
    return Number((rendimientoUnidadesTarea * 0.85).toFixed(2));
  }
  return Number(rendimientoUnidadesTarea.toFixed(2));
}

export function calcularBenchmarkCompetitividadLatam(
  telemetria: TelemetriaProvinciaCompleta,
  perfilCultivo: PerfilCultivoDominicano,
  rentabilidadRD: ResultadoRentabilidadMercaSD
): ResultadoBenchmarkLatam {
  const qqPorTareaRD = Math.max(
    0.5,
    normalizarRendimientoAQuintalesPorTarea(
      perfilCultivo,
      rentabilidadRD.rendimientoPorTareaAjustado
    )
  );

  // 1 Hectárea = 15.9018 Tareas; 1 Tonelada Métrica = 22.0462 Quintales
  const tmPorHaRD = Number(((qqPorTareaRD * 15.9018) / 22.0462).toFixed(2));

  const costoPorQuintalRD = Math.round(
    rentabilidadRD.costoPorTareaRD / qqPorTareaRD
  );
  const costoPorQuintalUSD = Number(
    (costoPorQuintalRD / TASA_CAMBIO_USD_RD).toFixed(2)
  );

  // Catálogo de Benchmarks Reales LATAM por Cultivo Estratégico
  const catalogoBenchmarks: Record<
    string,
    {
      zonaRD: string;
      lideres: [
        {
          pais: string;
          iso: string;
          zona: string;
          multRendimientoVsRD: number;
          factorCostoVsRD: number;
          fortaleza: string;
        },
        {
          pais: string;
          iso: string;
          zona: string;
          multRendimientoVsRD: number;
          factorCostoVsRD: number;
          fortaleza: string;
        }
      ];
      causaBrecha: string;
      acciones: [string, string];
    }
  > = {
    banano: {
      zonaRD: "Línea Noroeste (Valverde / Montecristi) y Valle de Azua",
      lideres: [
        {
          pais: "Ecuador",
          iso: "EC",
          zona: "El Oro / Los Ríos (Clúster Exportador)",
          multRendimientoVsRD: 1.18,
          factorCostoVsRD: 0.84,
          fortaleza:
            "Escala portuaria en Guayaquil/Machala y menor costo de bombeo por gravedad.",
        },
        {
          pais: "Costa Rica",
          iso: "CR",
          zona: "Vertiente Atlántica (Limón / CORBANA)",
          multRendimientoVsRD: 1.24,
          factorCostoVsRD: 0.87,
          fortaleza:
            "Pluviometría natural continua sin gasto de bombeo eléctrico y drenaje de alta precisión.",
        },
      ],
      causaBrecha:
        "el gasto energético en bombeo de riego en la Línea Noroeste, el costo de insumos orgánicos certificados y la menor densidad de retorno de racimos por tarea",
      acciones: [
        "Migrar sistemas de bombeo diésel/red a bombeo solar fotovoltaico con fertirriego automatizado por tensiómetros para reducir en 22% el costo hídrico por caja/quintal.",
        "Implementar selección genética de hijos de espada de alto vigor y manejo integrado de Sigatoka Negra con biofungicidas para elevar el ratio a 1.9 cajas exportables por planta/año.",
      ],
    },
    cacao: {
      zonaRD: "Cibao Nordeste (Duarte / San Francisco de Macorís) y Este",
      lideres: [
        {
          pais: "Ecuador",
          iso: "EC",
          zona: "Manabí / Guayas (Arriba Nacional & CCN-51)",
          multRendimientoVsRD: 1.32,
          factorCostoVsRD: 0.82,
          fortaleza:
            "Renovación clonal de alta densidad (1,111 plantas/ha) y poda mecanizada.",
        },
        {
          pais: "Perú",
          iso: "PE",
          zona: "San Martín / Amazonas (Cacao Fino Orgánico)",
          multRendimientoVsRD: 1.25,
          factorCostoVsRD: 0.86,
          fortaleza:
            "Fermentación centralizada con trazabilidad satelital EUDR y alta productividad por hectárea.",
        },
      ],
      causaBrecha:
        "la edad avanzada de las plantaciones tradicionales con baja densidad por tarea y pérdidas por Moniliasis/Mazorca Negra durante picos de humedad",
      acciones: [
        "Ejecutar programa de injertía y rehabilitación clonal con híbridos de alto rendimiento resistentes a Moniliasis, acompañados de poda fitosanitaria sincronizada post-cosecha.",
        "Estandarizar la post-cosecha en bloques de fermentación controlada (cajones tipo Rohan) para capturar la prima internacional de Cacao Fino de Aroma Hispaniola (+USD 450/TM).",
      ],
    },
    arroz: {
      zonaRD: "Bajo Yuna y Cibao Central (La Vega / Duarte / Valverde)",
      lideres: [
        {
          pais: "Uruguay",
          iso: "UY",
          zona: "Cuenca Laguna Merín (Treinta y Tres / Rocha)",
          multRendimientoVsRD: 1.28,
          factorCostoVsRD: 0.83,
          fortaleza:
            "Nivelación láser 100% sistematizada, rotación con pasturas y riego por represas.",
        },
        {
          pais: "Colombia",
          iso: "CO",
          zona: "Meseta de Ibagué (Tolima) y Llanos",
          multRendimientoVsRD: 1.15,
          factorCostoVsRD: 0.89,
          fortaleza:
            "Agricultura de precisión FEDEARROZ (AMTEC) y fraccionamiento óptimo de nitrógeno.",
        },
      ],
      causaBrecha:
        "el sobrecosto en fertilización nitrogenada por volatilización/lixiviación y el consumo excesivo de agua en parcelas sin nivelación láser",
      acciones: [
        "Aplicar nivelación láser de precisión en fangueo y riego intermitente (Secas Intermitentes / AWD) para ahorrar 30% de lámina de agua y reducir costos de bombeo.",
        "Sustituir aplicaciones masivas de Urea al voleo por fertilización NPK fraccionada con inhibidores de ureasa y Silicio Agrícola según análisis edáfico de la provincia.",
      ],
    },
    aguacate: {
      zonaRD: "Sur Central y Montaña (San Cristóbal / Cambita / Baní-Peravia)",
      lideres: [
        {
          pais: "México",
          iso: "MX",
          zona: "Franja Aguacatera de Michoacán / Jalisco",
          multRendimientoVsRD: 1.27,
          factorCostoVsRD: 0.85,
          fortaleza:
            "Manejo fenológico de floración escalonada y logística refrigerada consolidada.",
        },
        {
          pais: "Perú",
          iso: "PE",
          zona: "La Libertad (Chavimochic) / Ica",
          multRendimientoVsRD: 1.34,
          factorCostoVsRD: 0.81,
          fortaleza:
            "Fertirriego computarizado en suelos francos y alta densidad en seto productivo.",
        },
      ],
      causaBrecha:
        "la alternancia productiva (vecería) por falta de fertirriego balanceado en floración/cuajado y mermas fitosanitarias post-cosecha",
      acciones: [
        "Implementar anillado técnico de ramas, poda de iluminación y suplementación con Boro-Zinc-Potasio en pre-floración para estabilizar cosechas superiores a 18 qq/tarea.",
        "Instalar microaspersión o goteo compensado con monitoreo de humedad de suelo para evitar aborto floral durante la sequía estacional de invierno-primavera.",
      ],
    },
    mango: {
      zonaRD: "Peravia (Baní) / Azua / San Cristóbal",
      lideres: [
        {
          pais: "México",
          iso: "MX",
          zona: "Sinaloa / Chiapas / Nayarit (Ataulfo & Keitt)",
          multRendimientoVsRD: 1.22,
          factorCostoVsRD: 0.86,
          fortaleza:
            "Inducción floral programada y plantas empacadoras hidrotérmicas certificadas USDA.",
        },
        {
          pais: "Perú",
          iso: "PE",
          zona: "Piura (Valle de San Lorenzo)",
          multRendimientoVsRD: 1.29,
          factorCostoVsRD: 0.83,
          fortaleza:
            "Clima seco con baja incidencia de Antracnosis y alta eficiencia de cosecha por hectárea.",
        },
      ],
      causaBrecha:
        "la concentración estacional de cosecha entre mayo y julio y el gasto en control de Antracnosis y Mosca de la Fruta durante lluvias",
      acciones: [
        "Aplicar protocolo de inducción floral temprana con Nitrato de Potasio y manejo de estrés hídrico controlado para adelantar cosecha a ventanas de exportación de alto precio (Marzo-Abril).",
        "Fortalecer el trampeo georreferenciado de Mosca de la Fruta y poda sanitaria de copa para elevar el porcentaje de fruta exportable Grado A sobre el 78%.",
      ],
    },
  };

  const configDefecto = {
    zonaRD: `${telemetria.provincia_nombre} (${telemetria.macro_region})`,
    lideres: [
      {
        pais: "Colombia",
        iso: "CO",
        zona: "Valle del Cauca / Antioquia",
        multRendimientoVsRD: 1.21,
        factorCostoVsRD: 0.86,
        fortaleza:
          "Mecanización intermedia, compras asociativas de fertilizantes y riego tecnificado.",
      },
      {
        pais: "Costa Rica",
        iso: "CR",
        zona: "Valle Central / Zona Norte",
        multRendimientoVsRD: 1.17,
        factorCostoVsRD: 0.88,
        fortaleza:
          "Alta adopción de agricultura de precisión y certificaciones de exportación.",
      },
    ] as [any, any],
    causaBrecha:
      "el gasto en fertilización nitrogenada convencional, costos de bombeo de riego y mermas de comercialización",
    acciones: [
      `Optimizar el fraccionamiento NPK en ${telemetria.provincia_nombre} según humedad de suelo (${telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%) para reducir en 15% el gasto en insumos por tarea.`,
      "Tecnificar el riego parcelario por goteo y programar cosecha fuera de picos de sobreoferta para maximizar el margen por quintal producido.",
    ] as [string, string],
  };

  const cfg = catalogoBenchmarks[perfilCultivo.id] || configDefecto;

  const construirPais = (item: {
    pais: string;
    iso: string;
    zona: string;
    multRendimientoVsRD: number;
    factorCostoVsRD: number;
    fortaleza: string;
  }): PaisReferenciaLatam => {
    const rendQqTarea = Number(
      (qqPorTareaRD * item.multRendimientoVsRD).toFixed(2)
    );
    const rendTmHa = Number(((rendQqTarea * 15.9018) / 22.0462).toFixed(2));
    const costoQqRD = Math.round(costoPorQuintalRD * item.factorCostoVsRD);
    const costoQqUSD = Number((costoQqRD / TASA_CAMBIO_USD_RD).toFixed(2));

    return {
      pais: item.pais,
      codigoIso2: item.iso,
      zonaReferencia: item.zona,
      rendimientoQqPorTarea: rendQqTarea,
      rendimientoTmPorHa: rendTmHa,
      costoPorQuintalRD: costoQqRD,
      costoPorQuintalUSD: costoQqUSD,
      fortalezaCompetitiva: item.fortaleza,
    };
  };

  const lider1 = construirPais(cfg.lideres[0]);
  const lider2 = construirPais(cfg.lideres[1]);

  const promRendQqTarea = Number(
    ((lider1.rendimientoQqPorTarea + lider2.rendimientoQqPorTarea) / 2).toFixed(
      2
    )
  );
  const promRendTmHa = Number(
    ((lider1.rendimientoTmPorHa + lider2.rendimientoTmPorHa) / 2).toFixed(2)
  );
  const promCostoQqRD = Math.round(
    (lider1.costoPorQuintalRD + lider2.costoPorQuintalRD) / 2
  );
  const promCostoQqUSD = Number(
    (promCostoQqRD / TASA_CAMBIO_USD_RD).toFixed(2)
  );

  // Comparativa directa contra el líder de referencia más cercano (ej. Costa Rica o Ecuador/Uruguay/México)
  const paisComparado = lider2.pais;
  const brechaCostoContraComparadoPct = Number(
    (
      ((costoPorQuintalRD - lider2.costoPorQuintalRD) /
        Math.max(1, lider2.costoPorQuintalRD)) *
      100
    ).toFixed(1)
  );

  const brechaProductividadPct = Number(
    (
      ((qqPorTareaRD - promRendQqTarea) / Math.max(0.1, promRendQqTarea)) *
      100
    ).toFixed(1)
  );

  const estadoCompetitividad: ResultadoBenchmarkLatam["brechas"]["estadoCompetitividad"] =
    brechaCostoContraComparadoPct <= 8
      ? "Alta Competitividad Exportadora"
      : brechaCostoContraComparadoPct <= 22
      ? "Brecha Moderada de Eficiencia"
      : "Brecha Crítica de Costos / Rendimiento";

  const resumenEjecutivoBrecha =
    brechaCostoContraComparadoPct > 0
      ? `Tu costo de producción en RD (${telemetria.provincia_nombre}: RD$ ${costoPorQuintalRD.toLocaleString("es-DO")}/qq · USD ${costoPorQuintalUSD}/qq) es ${Math.abs(brechaCostoContraComparadoPct)}% superior al promedio de ${paisComparado} (USD ${lider2.costoPorQuintalUSD}/qq) debido a ${cfg.causaBrecha}. Asimismo, el rendimiento actual (${tmPorHaRD} TM/ha) presenta un potencial de crecimiento de ${Math.abs(brechaProductividadPct)}% frente a la media líder de ${lider1.pais} y ${lider2.pais} (${promRendTmHa} TM/ha).`
      : `Tu estructura de costos en ${telemetria.provincia_nombre} (USD ${costoPorQuintalUSD}/qq) es altamente competitiva frente a ${paisComparado} (USD ${lider2.costoPorQuintalUSD}/qq), ubicando a tu finca en posición favorable para contratos de exportación y financiamiento verde.`;

  return {
    cultivoId: perfilCultivo.id,
    cultivoNombre: perfilCultivo.nombre,
    provinciaNombre: telemetria.provincia_nombre,
    zonaDominicanaReferencia: cfg.zonaRD,
    tasaCambioUSDRD: TASA_CAMBIO_USD_RD,
    fincaRD: {
      rendimientoQqPorTarea: qqPorTareaRD,
      rendimientoTmPorHa: tmPorHaRD,
      costoPorTareaRD: rentabilidadRD.costoPorTareaRD,
      costoPorQuintalRD,
      costoPorQuintalUSD,
    },
    lideresLatam: [lider1, lider2],
    promedioLideres: {
      rendimientoQqPorTarea: promRendQqTarea,
      rendimientoTmPorHa: promRendTmHa,
      costoPorQuintalRD: promCostoQqRD,
      costoPorQuintalUSD: promCostoQqUSD,
    },
    brechas: {
      brechaProductividadPct,
      brechaCostoUnitarioPct: brechaCostoContraComparadoPct,
      paisReferenciaComparado: paisComparado,
      estadoCompetitividad,
    },
    resumenEjecutivoBrecha,
    causaPrincipalBrecha: cfg.causaBrecha,
    accionesTecnicasMejora: cfg.acciones,
  };
}

/**
 * Genera y descarga en PDF el Reporte Ejecutivo de Benchmark de Competitividad LATAM
 */
export async function descargarReporteBenchmarkLatamPDF(
  telemetria: TelemetriaProvinciaCompleta,
  benchmark: ResultadoBenchmarkLatam,
  tareasFinca: number,
  riesgoVolumetricoPct?: number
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
  doc.rect(0, 0, 210, 38, "F");

  doc.setTextColor(16, 185, 129);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(
    "AgroInteligencia RD - Benchmark de Competitividad Agrícola LATAM",
    14,
    15
  );

  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Provincia Activa: ${benchmark.provinciaNombre} (${telemetria.macro_region})   |   Cultivo: ${benchmark.cultivoNombre} (${tareasFinca} tareas)`,
    14,
    23
  );
  doc.text(
    `Zona Productiva RD: ${benchmark.zonaDominicanaReferencia}   |   Tasa Ref.: RD$ ${benchmark.tasaCambioUSDRD}/USD   |   Fecha: ${fechaStr}`,
    14,
    30
  );

  // 1. Tabla Comparativa de Productividad y Costos Unitarios
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    "1. Comparativa de Rendimiento y Costo de Producción (RD vs. Líderes LATAM)",
    14,
    48
  );

  doc.setFillColor(15, 23, 42);
  doc.rect(14, 52, 182, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text("País / Zona Productiva", 17, 57.3);
  doc.text("Rend. (qq/Tarea)", 92, 57.3);
  doc.text("Rend. (TM/ha)", 124, 57.3);
  doc.text("Costo / qq (RD$)", 152, 57.3);
  doc.text("Costo / qq (USD)", 178, 57.3);

  const filas = [
    {
      nombre: `Rep. Dominicana (${benchmark.provinciaNombre} - Tu Finca)`,
      qqTarea: `${benchmark.fincaRD.rendimientoQqPorTarea} qq`,
      tmHa: `${benchmark.fincaRD.rendimientoTmPorHa} TM`,
      costoRD: fmtRD(benchmark.fincaRD.costoPorQuintalRD),
      costoUSD: `USD ${benchmark.fincaRD.costoPorQuintalUSD}`,
      destacado: true,
    },
    {
      nombre: `${benchmark.lideresLatam[0].pais} (${benchmark.lideresLatam[0].zonaReferencia})`,
      qqTarea: `${benchmark.lideresLatam[0].rendimientoQqPorTarea} qq`,
      tmHa: `${benchmark.lideresLatam[0].rendimientoTmPorHa} TM`,
      costoRD: fmtRD(benchmark.lideresLatam[0].costoPorQuintalRD),
      costoUSD: `USD ${benchmark.lideresLatam[0].costoPorQuintalUSD}`,
      destacado: false,
    },
    {
      nombre: `${benchmark.lideresLatam[1].pais} (${benchmark.lideresLatam[1].zonaReferencia})`,
      qqTarea: `${benchmark.lideresLatam[1].rendimientoQqPorTarea} qq`,
      tmHa: `${benchmark.lideresLatam[1].rendimientoTmPorHa} TM`,
      costoRD: fmtRD(benchmark.lideresLatam[1].costoPorQuintalRD),
      costoUSD: `USD ${benchmark.lideresLatam[1].costoPorQuintalUSD}`,
      destacado: false,
    },
    {
      nombre: "Promedio Líderes Exportadores LATAM",
      qqTarea: `${benchmark.promedioLideres.rendimientoQqPorTarea} qq`,
      tmHa: `${benchmark.promedioLideres.rendimientoTmPorHa} TM`,
      costoRD: fmtRD(benchmark.promedioLideres.costoPorQuintalRD),
      costoUSD: `USD ${benchmark.promedioLideres.costoPorQuintalUSD}`,
      destacado: false,
    },
  ];

  let yPos = 60;
  filas.forEach((f, idx) => {
    doc.setFillColor(
      f.destacado ? 236 : idx % 2 === 0 ? 248 : 255,
      f.destacado ? 253 : idx % 2 === 0 ? 250 : 255,
      f.destacado ? 245 : idx % 2 === 0 ? 252 : 255
    );
    doc.rect(14, yPos, 182, 8.5, "F");
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", f.destacado ? "bold" : "normal");
    doc.setFontSize(8.2);
    doc.text(f.nombre.slice(0, 44), 17, yPos + 5.7);
    doc.text(f.qqTarea, 94, yPos + 5.7);
    doc.text(f.tmHa, 126, yPos + 5.7);
    doc.text(f.costoRD, 152, yPos + 5.7);
    doc.text(f.costoUSD, 178, yPos + 5.7);
    yPos += 8.5;
  });

  // 2. Diagnóstico Automatizado de Brechas (Gap Analysis)
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    "2. Diagnóstico Ejecutivo de Brechas (Gap Analysis)",
    14,
    yPos + 11
  );

  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, yPos + 15, 182, 34, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(15, 118, 110);
  doc.text(
    `Clasificación: ${benchmark.brechas.estadoCompetitividad}   |   Brecha Costo vs. ${benchmark.brechas.paisReferenciaComparado}: ${benchmark.brechas.brechaCostoUnitarioPct > 0 ? "+" : ""}${benchmark.brechas.brechaCostoUnitarioPct}%`,
    18,
    yPos + 22
  );

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  const resumenLines = doc.splitTextToSize(
    benchmark.resumenEjecutivoBrecha,
    174
  );
  doc.text(resumenLines, 18, yPos + 29);

  // 3. Plan de Acción Técnico para Competitividad Exportadora
  const yAcciones = yPos + 59;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    "3. Acciones Técnicas Recomendadas para Cerrar la Brecha Competitiva",
    14,
    yAcciones
  );

  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(14, yAcciones + 4, 182, 36, 2, 2, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  const acc1 = doc.splitTextToSize(
    `Acción 1: ${benchmark.accionesTecnicasMejora[0]}`,
    174
  );
  doc.text(acc1, 18, yAcciones + 11);

  const acc2 = doc.splitTextToSize(
    `Acción 2: ${benchmark.accionesTecnicasMejora[1]}`,
    174
  );
  doc.text(acc2, 18, yAcciones + 25);

  if (typeof riesgoVolumetricoPct === "number") {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Nota de Riesgo Climático 3D Sincronizado en ${benchmark.provinciaNombre}: ${riesgoVolumetricoPct}% de exposición climática ponderada.`,
      14,
      yAcciones + 49
    );
  }

  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "Generado por AgroInteligencia RD - Inteligencia de Mercados Agrícolas y Gestión Agronómica en Tareas Dominicanas (628.86 m²).",
    14,
    284
  );

  const safeProv = benchmark.provinciaNombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-");

  doc.save(`benchmark-latam-${benchmark.cultivoId}-${safeProv}.pdf`);
}
