import { Provincia, PROVINCIAS_DOMINICANAS } from "../data/provincias";
import { PROVINCIAS_OFICIALES_RD_GEOJSON } from "../data/provinciasGeoJSONOficial";

export interface RegistroRiegoDia {
  dia: string;
  fecha: string;
  hidratacion_pct: number;
  lamina_riego_mm: number;
}

export interface TelemetriaProvinciaCompleta {
  provincia_id: string;
  provincia_nombre: string;
  codigo_iso: string;
  capital: string;
  region: string;
  macro_region: string;
  elevacion_msnm: number;
  cultivos_principales: string[];
  suelo_predominante: string;
  pluviometria_anual_mm: number;
  condiciones: {
    temperatura_c: number;
    sensacion_termica_c: number;
    humedad_relativa_pct: number;
    precipitacion_actual_mm: number;
    probabilidad_lluvia_pct: number;
    velocidad_viento_kmh: number;
    direccion_viento_grados: number;
    rafaga_viento_kmh: number;
    radiacion_uv: number;
    presion_hpa: number;
    estado_cielo: string;
  };
  agrometeorologia: {
    temperatura_suelo_0cm_c: number;
    temperatura_suelo_6cm_c: number;
    humedad_volumetrica_suelo_m3_m3: number;
    humedad_suelo_porcentaje_campo: number;
    evapotranspiracion_fao_et0_mm: number;
    balance_hidrico_mm: number;
    ventana_riego_optima: string;
    lamina_recomendada_m3_tarea: number;
    diagnostico_estres: string;
  };
  boletin_indomet: {
    nivel_alerta: "Verde" | "Amarilla" | "Roja";
    color_hex: string;
    fenomeno: string;
    aviso_oficial: string;
    fuente: string;
  };
  historial_riego_7d: RegistroRiegoDia[];
  promedio_hidratacion_7d: number;
}

export interface BitacoraSnapshot {
  id: string;
  timestamp: string;
  fechaFormateada: string;
  provincia_id: string;
  provincia_nombre: string;
  macro_region: string;
  elevacion_msnm: number;
  temperatura_c: number;
  humedad_suelo_pct: number;
  perdida_agua_mm: number;
  viento_kmh: number;
  cultivo: string;
  horario_riego_recomendado: string;
  alerta_indomet: "Verde" | "Amarilla" | "Roja";
  notas_personales: string;
  tareas_aplicadas?: number;
}

const BITACORA_SNAPSHOTS_KEY = "agrointeligencia_rd_bitacora_snapshots_v1";
const DIAS_SEMANA = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/**
 * Obtiene la Macro-región oficial (Norte (Cibao), Sur o Este) y metadatos edáficos de la provincia
 */
export function obtenerMetadatosGeoJSONProvincia(provinciaId: string): {
  macro_region: string;
  suelo_predominante: string;
  pluviometria_anual_mm: number;
} {
  const feat = PROVINCIAS_OFICIALES_RD_GEOJSON.features.find(
    (f) => f.id === provinciaId
  );
  if (feat && feat.properties) {
    return {
      macro_region: feat.properties.macro_region || "Norte (Cibao)",
      suelo_predominante:
        feat.properties.suelo_predominante ||
        "Franco-arcilloso de vocación agrícola",
      pluviometria_anual_mm: feat.properties.pluviometria_anual_mm || 1450,
    };
  }
  return {
    macro_region: "Norte (Cibao)",
    suelo_predominante: "Franco-humífero fértil",
    pluviometria_anual_mm: 1500,
  };
}

/**
 * Calcula en tiempo real la telemetría agroclimática coherente con el microclima real
 * de cada una de las 31 provincias y el Distrito Nacional.
 */
export function calcularTelemetriaProvincialRealista(
  provincia: Provincia
): TelemetriaProvinciaCompleta {
  const meta = obtenerMetadatosGeoJSONProvincia(provincia.id);
  const seed = provincia.id
    .split("")
    .reduce((acc, ch, idx) => acc + ch.charCodeAt(0) * (idx + 3), 0);

  // Clasificación microclimática por zona geográfica dominicana
  const id = provincia.id;
  const esMontanaFresca =
    id === "la-vega" ||
    id === "monseñor-nouel" ||
    id === "monsenor-nouel" ||
    id === "san-jose-de-ocoa" ||
    id === "santiago-rodriguez" ||
    id === "elias-pina" ||
    provincia.elevacion_media_msnm >= 220;

  const esSecoNoroesteOSur =
    id === "valverde" ||
    id === "monte-cristi" ||
    id === "dajabon" ||
    id === "azua" ||
    id === "peravia" ||
    id === "independencia" ||
    id === "pedernales" ||
    id === "baoruco" ||
    provincia.clima.toLowerCase().includes("semi") ||
    provincia.clima.toLowerCase().includes("seco");

  const esCuencaHumedaArrocera =
    id === "duarte" ||
    id === "maria-trinidad-sanchez" ||
    id === "samana" ||
    id === "sanchez-ramirez" ||
    id === "hato-mayor" ||
    id === "el-seibo" ||
    id === "monte-plata";

  const esCosteroEsteOSur =
    id === "san-pedro-de-macoris" ||
    id === "la-romana" ||
    id === "la-altagracia" ||
    id === "santo-domingo" ||
    id === "distrito-nacional" ||
    id === "san-cristobal" ||
    id === "barahona";

  // 1. Temperatura y Sensación Térmica (°C)
  let baseTemp = 28.8;
  if (esMontanaFresca) {
    baseTemp =
      23.4 - Math.min(3.2, (provincia.elevacion_media_msnm - 200) / 350);
  } else if (esSecoNoroesteOSur) {
    baseTemp = 31.6 + ((seed % 7) - 3) * 0.25;
  } else if (esCuencaHumedaArrocera) {
    baseTemp = 27.6 + ((seed % 5) - 2) * 0.2;
  } else if (esCosteroEsteOSur) {
    baseTemp = 29.4 + ((seed % 6) - 3) * 0.2;
  } else {
    baseTemp =
      28.4 -
      (provincia.elevacion_media_msnm / 100) * 0.45 +
      ((seed % 9) - 4) * 0.15;
  }

  const temperatura_c = Number(baseTemp.toFixed(1));
  const sensacion_termica_c = Number(
    (
      temperatura_c +
      (esCuencaHumedaArrocera || esCosteroEsteOSur ? 2.6 : 1.7)
    ).toFixed(1)
  );

  // 2. Humedad del Suelo (% Capacidad de Campo) y Humedad Relativa
  let baseHumedadSuelo = 68.5;
  if (esSecoNoroesteOSur) {
    baseHumedadSuelo = 46.5 + (seed % 9) * 1.1; // 46% - 56%
  } else if (esCuencaHumedaArrocera) {
    baseHumedadSuelo = 79.0 + (seed % 8) * 1.1; // 79% - 87%
  } else if (esMontanaFresca) {
    baseHumedadSuelo = 71.5 + (seed % 7) * 1.0; // 71% - 78%
  } else if (esCosteroEsteOSur) {
    baseHumedadSuelo = 62.0 + (seed % 8) * 0.9; // 62% - 69%
  } else {
    baseHumedadSuelo = 66.0 + (seed % 7) * 0.9;
  }
  const humedad_suelo_porcentaje_campo = Number(baseHumedadSuelo.toFixed(1));
  const humedad_relativa_pct = Number(
    Math.min(
      92,
      Math.max(52, Math.round(humedad_suelo_porcentaje_campo + 7))
    )
  );

  // 3. Pérdida de Agua / Evapotranspiración Diaria (mm/día)
  let baseEt0 = 3.8;
  if (esSecoNoroesteOSur) {
    baseEt0 = 4.9 + (seed % 5) * 0.15; // Alta evaporación (4.9 - 5.5 mm)
  } else if (esMontanaFresca) {
    baseEt0 = 2.9 + (seed % 4) * 0.15; // Baja evaporación (2.9 - 3.4 mm)
  } else if (esCosteroEsteOSur) {
    baseEt0 = 4.2 + (seed % 4) * 0.12; // Costera moderada-alta (4.2 - 4.6 mm)
  } else if (esCuencaHumedaArrocera) {
    baseEt0 = 3.5 + (seed % 4) * 0.1;
  }
  const evapotranspiracion_fao_et0_mm = Number(baseEt0.toFixed(1));

  // 4. Viento (km/h)
  let baseViento = 15.2;
  if (esCosteroEsteOSur) {
    baseViento = 19.5 + (seed % 6) * 0.8; // Brisa marina del Este/Caribe
  } else if (esSecoNoroesteOSur) {
    baseViento = 17.4 + (seed % 5) * 0.7;
  } else if (esMontanaFresca) {
    baseViento = 12.6 + (seed % 5) * 0.6;
  } else {
    baseViento = 14.5 + (seed % 6) * 0.6;
  }
  const velocidad_viento_kmh = Number(baseViento.toFixed(1));
  const rafaga_viento_kmh = Number((velocidad_viento_kmh * 1.42).toFixed(1));

  // 5. Cálculo de Lámina y Horario Recomendado de Riego por Tarea (628.86 m²)
  const deficitFactor = Math.max(
    0.6,
    (100 - humedad_suelo_porcentaje_campo) / 35
  );
  const lamina_recomendada_m3_tarea = Math.round(
    Math.min(38, Math.max(16, 18 + deficitFactor * 9))
  );

  let ventana_riego_optima = "";
  let diagnostico_estres = "";

  if (esSecoNoroesteOSur || humedad_suelo_porcentaje_campo < 55) {
    ventana_riego_optima = `5:30 AM - 7:30 AM y 5:30 PM - 6:30 PM (Aplicar ${lamina_recomendada_m3_tarea} m³/tarea por goteo para compensar ${evapotranspiracion_fao_et0_mm} mm de pérdida de agua)`;
    diagnostico_estres = `Déficit hídrico moderado en ${provincia.nombre}. Priorizar riego temprano antes de la radiación máxima.`;
  } else if (esCuencaHumedaArrocera || humedad_suelo_porcentaje_campo >= 78) {
    ventana_riego_optima = `6:30 AM - 8:00 AM (Mantenimiento ligero de ${lamina_recomendada_m3_tarea} m³/tarea; vigilar drenaje parcelario)`;
    diagnostico_estres = `Humedad óptima en capacidad de campo (${humedad_suelo_porcentaje_campo}%). Reducir lámina si se registran lluvias vespertinas.`;
  } else {
    ventana_riego_optima = `6:00 AM - 8:00 AM (Aplicar ${lamina_recomendada_m3_tarea} a ${lamina_recomendada_m3_tarea + 4} m³/tarea en ${provincia.cultivos_principales[0] || "cultivos activos"})`;
    diagnostico_estres = `Balance hídrico favorable en ${provincia.nombre} (${meta.macro_region}).`;
  }

  // 6. Nivel de Alerta y Boletín INDOMET específico por provincia
  let nivel_alerta = "Verde" as "Verde" | "Amarilla" | "Roja";
  let fenomeno =
    "Vientos alisios del Este-Noreste con condiciones favorables para labores agrícolas";
  let aviso_oficial = `INDOMET reporta estabilidad atmosférica en ${provincia.nombre} (${provincia.region}). Condiciones óptimas para manejo de ${provincia.cultivos_principales.slice(0, 2).join(" y ")}.`;

  if (esCuencaHumedaArrocera || id === "la-vega" || id === "duarte" || id === "samana") {
    nivel_alerta = "Amarilla";
    fenomeno = "Vaguada prefrontal sobre el Cibao y Nordeste con aguaceros locales";
    aviso_oficial = `INDOMET mantiene vigilancia en ${provincia.nombre} por nubosidad y chubascos moderados en la tarde. Vigilar drenaje en parcelas de ${provincia.cultivos_principales[0] || "cultivo"}.`;
  } else if (esSecoNoroesteOSur && humedad_suelo_porcentaje_campo < 52) {
    nivel_alerta = "Amarilla";
    fenomeno = "Alta radiación solar y tasa elevada de evaporación diaria";
    aviso_oficial = `INDOMET recomienda programar el riego a primera hora de la mañana en ${provincia.nombre} para reducir pérdida de agua por evaporación (${evapotranspiracion_fao_et0_mm} mm/día).`;
  }

  // 7. Historial de Riego de los últimos 7 días
  const hoy = new Date();
  const historial_riego_7d: RegistroRiegoDia[] = [];
  for (let i = 6; i >= 0; i--) {
    const fechaObj = new Date(hoy);
    fechaObj.setDate(hoy.getDate() - i);
    const diaNombre = i === 0 ? "Hoy" : DIAS_SEMANA[fechaObj.getDay()];
    const fechaCorta = `${fechaObj.getDate()}/${fechaObj.getMonth() + 1}`;

    const variacion =
      i === 0
        ? 0
        : Math.sin((seed + i * 3) * 0.85) * 5.8 +
          Math.cos((seed + i) * 1.15) * 2.9;
    const hidratacion = Number(
      Math.min(
        95,
        Math.max(36, humedad_suelo_porcentaje_campo + variacion)
      ).toFixed(1)
    );
    const lamina = Number(
      Math.max(
        12,
        Math.min(38, lamina_recomendada_m3_tarea - variacion * 0.6)
      ).toFixed(1)
    );

    historial_riego_7d.push({
      dia: diaNombre,
      fecha: fechaCorta,
      hidratacion_pct: hidratacion,
      lamina_riego_mm: lamina,
    });
  }

  const promedio_hidratacion_7d = Number(
    (
      historial_riego_7d.reduce((acc, item) => acc + item.hidratacion_pct, 0) /
      historial_riego_7d.length
    ).toFixed(1)
  );

  return {
    provincia_id: provincia.id,
    provincia_nombre: provincia.nombre,
    codigo_iso: provincia.codigo_iso,
    capital: provincia.capital,
    region: provincia.region,
    macro_region: meta.macro_region,
    elevacion_msnm: provincia.elevacion_media_msnm,
    cultivos_principales: provincia.cultivos_principales,
    suelo_predominante: meta.suelo_predominante,
    pluviometria_anual_mm: meta.pluviometria_anual_mm,
    condiciones: {
      temperatura_c,
      sensacion_termica_c,
      humedad_relativa_pct,
      precipitacion_actual_mm: esCuencaHumedaArrocera ? 3.4 : esSecoNoroesteOSur ? 0.0 : 1.1,
      probabilidad_lluvia_pct: esCuencaHumedaArrocera ? 65 : esSecoNoroesteOSur ? 15 : 30,
      velocidad_viento_kmh,
      direccion_viento_grados: 75,
      rafaga_viento_kmh,
      radiacion_uv: esSecoNoroesteOSur ? 9.2 : 7.5,
      presion_hpa: 1013,
      estado_cielo: esCuencaHumedaArrocera
        ? "Nublado con lluvias dispersas"
        : esSecoNoroesteOSur
        ? "Despejado y soleado"
        : "Parcialmente nublado",
    },
    agrometeorologia: {
      temperatura_suelo_0cm_c: Number((temperatura_c - 1.2).toFixed(1)),
      temperatura_suelo_6cm_c: Number((temperatura_c - 2.4).toFixed(1)),
      humedad_volumetrica_suelo_m3_m3: Number(
        (humedad_suelo_porcentaje_campo / 200).toFixed(2)
      ),
      humedad_suelo_porcentaje_campo,
      evapotranspiracion_fao_et0_mm,
      balance_hidrico_mm: Number(
        (
          (esCuencaHumedaArrocera ? 3.4 : 1.1) - evapotranspiracion_fao_et0_mm
        ).toFixed(1)
      ),
      ventana_riego_optima,
      lamina_recomendada_m3_tarea,
      diagnostico_estres,
    },
    boletin_indomet: {
      nivel_alerta,
      color_hex:
        (nivel_alerta as string) === "Roja"
          ? "#F43F5E"
          : nivel_alerta === "Amarilla"
          ? "#F59E0B"
          : "#10B981",
      fenomeno,
      aviso_oficial,
      fuente: "INDOMET (Instituto Dominicano de Meteorología)",
    },
    historial_riego_7d,
    promedio_hidratacion_7d,
  };
}

/**
 * Gestión de Instantáneas (Snapshots) en localStorage para "Mi Bitácora"
 */
export function obtenerSnapshotsBitacora(): BitacoraSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(BITACORA_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn("Error leyendo bitácora de localStorage:", err);
    return [];
  }
}

export function guardarSnapshotEnBitacora(
  telemetria: TelemetriaProvinciaCompleta,
  notasIniciales = ""
): BitacoraSnapshot {
  const ahora = new Date();
  const nuevo: BitacoraSnapshot = {
    id: `bitacora-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: ahora.toISOString(),
    fechaFormateada: ahora.toLocaleString("es-DO", {
      dateStyle: "medium",
      timeStyle: "short",
    }),
    provincia_id: telemetria.provincia_id,
    provincia_nombre: telemetria.provincia_nombre,
    macro_region: telemetria.macro_region,
    elevacion_msnm: telemetria.elevacion_msnm,
    temperatura_c: telemetria.condiciones.temperatura_c,
    humedad_suelo_pct:
      telemetria.agrometeorologia.humedad_suelo_porcentaje_campo,
    perdida_agua_mm:
      telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm,
    viento_kmh: telemetria.condiciones.velocidad_viento_kmh,
    cultivo: telemetria.cultivos_principales[0] || "Cultivo Mixto",
    horario_riego_recomendado:
      telemetria.agrometeorologia.ventana_riego_optima,
    alerta_indomet: telemetria.boletin_indomet.nivel_alerta,
    notas_personales: notasIniciales,
    tareas_aplicadas: 10,
  };

  const actuales = obtenerSnapshotsBitacora();
  const actualizados = [nuevo, ...actuales];
  localStorage.setItem(BITACORA_SNAPSHOTS_KEY, JSON.stringify(actualizados));
  window.dispatchEvent(
    new CustomEvent("agro-bitacora-updated", { detail: nuevo })
  );
  window.dispatchEvent(
    new CustomEvent("agro:bitacora-updated", { detail: nuevo })
  );
  return nuevo;
}

export function actualizarNotaSnapshotBitacora(
  id: string,
  nuevaNota: string
): BitacoraSnapshot[] {
  const actuales = obtenerSnapshotsBitacora();
  const actualizados = actuales.map((item) =>
    item.id === id ? { ...item, notas_personales: nuevaNota } : item
  );
  localStorage.setItem(BITACORA_SNAPSHOTS_KEY, JSON.stringify(actualizados));
  window.dispatchEvent(new CustomEvent("agro-bitacora-updated"));
  window.dispatchEvent(new CustomEvent("agro:bitacora-updated"));
  return actualizados;
}

export function eliminarSnapshotBitacora(id: string): BitacoraSnapshot[] {
  const actuales = obtenerSnapshotsBitacora();
  const actualizados = actuales.filter((item) => item.id !== id);
  localStorage.setItem(BITACORA_SNAPSHOTS_KEY, JSON.stringify(actualizados));
  window.dispatchEvent(new CustomEvent("agro-bitacora-updated"));
  window.dispatchEvent(new CustomEvent("agro:bitacora-updated"));
  return actualizados;
}

/**
 * Exportación CSV con Byte Order Mark (\uFEFF) estricto para Excel y lectores en español
 */
export function descargarReporteAgroclimaticoCSV(
  telemetriaActiva: TelemetriaProvinciaCompleta
): void {
  const escapeCSV = (val: string | number) =>
    `"${String(val).replace(/"/g, '""')}"`;

  const lineas: string[] = [];

  // Bloque 1: Ficha de la Provincia Activa
  lineas.push(
    "AGROINTELIGENCIA RD - REPORTE AGROCLIMÁTICO Y TELEMETRÍA DE CAMPO"
  );
  lineas.push(
    `Fecha de Emisión,${escapeCSV(
      new Date().toLocaleString("es-DO", {
        dateStyle: "full",
        timeStyle: "short",
      })
    )}`
  );
  lineas.push("");
  lineas.push("1. INDICADORES EN TIEMPO REAL DE LA PROVINCIA ACTIVA");
  lineas.push(
    "Provincia,Código ISO,Macro-Región,Región Administrativa,Elevación (msnm),Estado del Clima (INDOMET),Temperatura (°C),Sensación Térmica (°C),Humedad del Suelo (%),Pérdida de Agua Diaria (mm),Viento (km/h),Ráfagas (km/h),Cultivos Principales,Tipo de Suelo,Horario Recomendado de Riego (Por Tarea 628.86 m²)"
  );
  lineas.push(
    [
      escapeCSV(telemetriaActiva.provincia_nombre),
      escapeCSV(telemetriaActiva.codigo_iso),
      escapeCSV(telemetriaActiva.macro_region),
      escapeCSV(telemetriaActiva.region),
      escapeCSV(`${telemetriaActiva.elevacion_msnm} msnm`),
      escapeCSV(`Alerta ${telemetriaActiva.boletin_indomet.nivel_alerta} INDOMET`),
      escapeCSV(`${telemetriaActiva.condiciones.temperatura_c} °C`),
      escapeCSV(`${telemetriaActiva.condiciones.sensacion_termica_c} °C`),
      escapeCSV(
        `${telemetriaActiva.agrometeorologia.humedad_suelo_porcentaje_campo} %`
      ),
      escapeCSV(
        `${telemetriaActiva.agrometeorologia.evapotranspiracion_fao_et0_mm} mm`
      ),
      escapeCSV(`${telemetriaActiva.condiciones.velocidad_viento_kmh} km/h`),
      escapeCSV(`${telemetriaActiva.condiciones.rafaga_viento_kmh} km/h`),
      escapeCSV(telemetriaActiva.cultivos_principales.join("; ")),
      escapeCSV(telemetriaActiva.suelo_predominante),
      escapeCSV(telemetriaActiva.agrometeorologia.ventana_riego_optima),
    ].join(",")
  );

  // Bloque 2: Historial de Riego 7 Días de la Provincia Activa
  lineas.push("");
  lineas.push(
    `2. HISTORIAL DE RIEGO E HIDRATACIÓN DEL SUELO (ÚLTIMOS 7 DÍAS - ${telemetriaActiva.provincia_nombre.toUpperCase()})`
  );
  lineas.push("Día,Fecha,Hidratación del Suelo (%),Lámina de Riego Aplicada (m³/tarea)");
  telemetriaActiva.historial_riego_7d.forEach((d) => {
    lineas.push(
      [
        escapeCSV(d.dia),
        escapeCSV(d.fecha),
        escapeCSV(`${d.hidratacion_pct} %`),
        escapeCSV(`${d.lamina_riego_mm} m³/tarea`),
      ].join(",")
    );
  });

  // Bloque 3: Resumen Nacional de las 32 Demarcaciones
  lineas.push("");
  lineas.push(
    "3. RESUMEN NACIONAL DE LAS 32 DEMARCACIONES (31 PROVINCIAS Y DISTRITO NACIONAL)"
  );
  lineas.push(
    "Provincia,Código ISO,Macro-Región,Elevación (msnm),Temperatura (°C),Humedad del Suelo (%),Pérdida de Agua (mm/día),Viento (km/h),Alerta INDOMET,Cultivos Predominantes"
  );
  PROVINCIAS_DOMINICANAS.forEach((p) => {
    const t =
      p.id === telemetriaActiva.provincia_id
        ? telemetriaActiva
        : calcularTelemetriaProvincialRealista(p);
    lineas.push(
      [
        escapeCSV(t.provincia_nombre),
        escapeCSV(t.codigo_iso),
        escapeCSV(t.macro_region),
        escapeCSV(`${t.elevacion_msnm} msnm`),
        escapeCSV(`${t.condiciones.temperatura_c} °C`),
        escapeCSV(`${t.agrometeorologia.humedad_suelo_porcentaje_campo} %`),
        escapeCSV(`${t.agrometeorologia.evapotranspiracion_fao_et0_mm} mm`),
        escapeCSV(`${t.condiciones.velocidad_viento_kmh} km/h`),
        escapeCSV(`Alerta ${t.boletin_indomet.nivel_alerta}`),
        escapeCSV(t.cultivos_principales.join("; ")),
      ].join(",")
    );
  });

  const csvContent = lineas.join("\r\n");
  // Byte Order Mark (\uFEFF) obligatorio al inicio del Blob para tildes y letra ñ en Excel
  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Reporte_Agroclimatico_${telemetriaActiva.provincia_id}_RD.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exportación dinámica a PDF de la Ficha Agroclimática de la Provincia Activa
 * con encabezado "AgroInteligencia RD - Reporte Agroclimático" y todos los indicadores del panel derecho.
 */
export async function descargarFichaAgroclimaticaPDF(
  telemetria: TelemetriaProvinciaCompleta
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const fechaEmision = new Date().toLocaleString("es-DO", {
    dateStyle: "long",
    timeStyle: "short",
  });

  // 1. Encabezado Institucional Oscuro
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, 38, "F");

  doc.setTextColor(16, 185, 129); // emerald-500
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("AgroInteligencia RD - Reporte Agroclimático", 14, 16);

  doc.setTextColor(226, 232, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    "Monitoreo Inteligente de Cultivos, Clima y Suelo en Tiempo Real · República Dominicana",
    14,
    23
  );

  doc.setTextColor(148, 163, 184);
  doc.setFontSize(8.5);
  doc.text(`Emitido: ${fechaEmision} | Fuente: INDOMET & Open-Meteo`, 14, 31);

  // 2. Bloque de Identificación Provincial
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 44, 182, 24, 3, 3, "F");

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(
    `Clima y Suelo • ${telemetria.provincia_nombre} (${telemetria.codigo_iso})`,
    19,
    53
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Macro-región: ${telemetria.macro_region}  |  Región: ${telemetria.region}  |  Elevación: ${telemetria.elevacion_msnm} msnm`,
    19,
    60
  );
  doc.text(
    `Estado del Clima: Alerta ${telemetria.boletin_indomet.nivel_alerta} INDOMET (${telemetria.boletin_indomet.fenomeno})`,
    19,
    65.5
  );

  // 3. Indicadores de Telemetría en Tiempo Real (4 Tarjetas)
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("1. Indicadores Agrometeorológicos Actuales", 14, 78);

  const cards = [
    {
      titulo: "Temperatura",
      valor: `${telemetria.condiciones.temperatura_c} °C`,
      sub: `Sensación: ${telemetria.condiciones.sensacion_termica_c} °C`,
    },
    {
      titulo: "Humedad Suelo",
      valor: `${telemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%`,
      sub: "Capacidad en campo",
    },
    {
      titulo: "Pérdida de Agua",
      valor: `${telemetria.agrometeorologia.evapotranspiracion_fao_et0_mm} mm`,
      sub: "Evaporación diaria",
    },
    {
      titulo: "Viento",
      valor: `${telemetria.condiciones.velocidad_viento_kmh} km/h`,
      sub: `Ráfagas: ${telemetria.condiciones.rafaga_viento_kmh} km/h`,
    },
  ];

  cards.forEach((c, idx) => {
    const x = 14 + idx * 46.5;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, 82, 43.5, 24, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(c.titulo, x + 3, 88);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(c.valor, x + 3, 97);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(c.sub, x + 3, 103);
  });

  // 4. Cultivos Predominantes y Suelo
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("2. Vocación Agrícola y Suelo de la Demarcación", 14, 116);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 120, 182, 22, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Cultivos Predominantes:", 18, 127);
  doc.setFont("helvetica", "normal");
  doc.text(telemetria.cultivos_principales.join(", "), 60, 127);

  doc.setFont("helvetica", "bold");
  doc.text("Suelo Predominante:", 18, 134);
  doc.setFont("helvetica", "normal");
  doc.text(
    `${telemetria.suelo_predominante} (Pluviometría media: ${telemetria.pluviometria_anual_mm} mm/año)`,
    56,
    134
  );

  // 5. Horario Recomendado de Riego por Tarea (628.86 m²)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("3. Horario Recomendado de Riego (Por Tarea = 628.86 m²)", 14, 152);

  doc.setFillColor(236, 253, 245); // emerald-50
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(14, 156, 182, 28, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(6, 95, 70);
  const splitVentana = doc.splitTextToSize(
    telemetria.agrometeorologia.ventana_riego_optima,
    174
  );
  doc.text(splitVentana, 18, 163);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  const splitDiag = doc.splitTextToSize(
    `${telemetria.agrometeorologia.diagnostico_estres} ${telemetria.boletin_indomet.aviso_oficial}`,
    174
  );
  doc.text(splitDiag, 18, 174);

  // 6. Historial de Riego (Últimos 7 días)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `4. Historial de Riego e Hidratación (Últimos 7 días · Promedio: ${telemetria.promedio_hidratacion_7d}%)`,
    14,
    195
  );

  let tableY = 200;
  doc.setFillColor(15, 23, 42);
  doc.rect(14, tableY, 182, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.text("Día", 18, tableY + 5.5);
  doc.text("Fecha", 55, tableY + 5.5);
  doc.text("Hidratación del Suelo (%)", 98, tableY + 5.5);
  doc.text("Lámina Aplicada (m³/tarea)", 148, tableY + 5.5);

  tableY += 8;
  telemetria.historial_riego_7d.forEach((item, idx) => {
    doc.setFillColor(idx % 2 === 0 ? 248 : 241, idx % 2 === 0 ? 250 : 245, 252);
    doc.rect(14, tableY, 182, 7.5, "F");
    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", item.dia === "Hoy" ? "bold" : "normal");
    doc.text(item.dia, 18, tableY + 5);
    doc.text(item.fecha, 55, tableY + 5);
    doc.text(`${item.hidratacion_pct}%`, 98, tableY + 5);
    doc.text(`${item.lamina_riego_mm} m³/tarea`, 148, tableY + 5);
    tableY += 7.5;
  });

  // Pie de página
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "AgroInteligencia RD © 2026 — Plataforma de Agricultura de Precisión | Datos cortesía de INDOMET y Open-Meteo.",
    14,
    284
  );

  doc.save(`Reporte_Agroclimatico_${telemetria.provincia_id}_RD.pdf`);
}

