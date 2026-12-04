import { useState, useEffect } from "react";
import { PROVINCIAS_DOMINICANAS } from "../data/provincias";
import { CATALOGO_CULTIVOS_RD } from "./agroSuiteService";

// ============================================================================
// MOTOR DE RENDIMIENTO RURAL (3G/4G LITE MODE) Y CACHÉ INTELIGENTE OFFLINE
// ============================================================================

export type ModoAhorroDatosPreferencia = "auto" | "forzar_activo" | "forzar_desactivado";

export interface EstadoRedRural {
  isLiteMode: boolean;
  preferenciaUsuario: ModoAhorroDatosPreferencia;
  effectiveType: string; // 'slow-2g' | '2g' | '3g' | '4g'
  saveDataBrowser: boolean;
  downlinkMbps: number;
  motivoActivacion: string;
}

const LITE_MODE_PREF_KEY = "agrointeligencia_rd_lite_mode_pref_v1";
const OFFLINE_CATALOG_CACHE_KEY = "agrointeligencia_rd_offline_catalog_v2";
const LITE_MODE_EVENT = "agro:litemode-updated";

interface NetworkInformationLike extends EventTarget {
  effectiveType?: string;
  saveData?: boolean;
  downlink?: number;
  addEventListener: (type: string, listener: EventListener) => void;
  removeEventListener: (type: string, listener: EventListener) => void;
}

function obtenerConexionNavegador(): NetworkInformationLike | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as any;
  return nav.connection || nav.mozConnection || nav.webkitConnection || null;
}

export function obtenerPreferenciaLiteMode(): ModoAhorroDatosPreferencia {
  try {
    const saved = localStorage.getItem(LITE_MODE_PREF_KEY);
    if (
      saved === "auto" ||
      saved === "forzar_activo" ||
      saved === "forzar_desactivado"
    ) {
      return saved;
    }
  } catch {
    // Ignore storage error
  }
  return "auto";
}

export function guardarPreferenciaLiteMode(
  pref: ModoAhorroDatosPreferencia
): void {
  try {
    localStorage.setItem(LITE_MODE_PREF_KEY, pref);
  } catch {
    // Ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(LITE_MODE_EVENT));
  }
}

export function evaluarEstadoRedRural(): EstadoRedRural {
  const pref = obtenerPreferenciaLiteMode();
  const conn = obtenerConexionNavegador();

  const effectiveType = conn?.effectiveType || "4g";
  const saveDataBrowser = Boolean(conn?.saveData);
  const downlinkMbps = typeof conn?.downlink === "number" ? conn.downlink : 10;

  const esRedLentaDetectada =
    effectiveType === "slow-2g" ||
    effectiveType === "2g" ||
    effectiveType === "3g" ||
    saveDataBrowser ||
    downlinkMbps < 1.6;

  let isLiteMode = false;
  let motivoActivacion = "Conexión 4G/Wi-Fi óptima · Gráficos 3D completos";

  if (pref === "forzar_activo") {
    isLiteMode = true;
    motivoActivacion =
      "Modo Ahorro Rural activado manualmente (Partículas 3D pausadas · Prioridad numérica)";
  } else if (pref === "forzar_desactivado") {
    isLiteMode = false;
    motivoActivacion = "Gráficos 3D de alta fidelidad forzados por el usuario";
  } else if (esRedLentaDetectada) {
    isLiteMode = true;
    motivoActivacion = `Auto-detectado (${effectiveType.toUpperCase()}${
      saveDataBrowser ? " · Save-Data" : ""
    }): Texturas ligeras y partículas climáticas pausadas`;
  }

  return {
    isLiteMode,
    preferenciaUsuario: pref,
    effectiveType,
    saveDataBrowser,
    downlinkMbps,
    motivoActivacion,
  };
}

/**
 * Hook reactivo que detecta cambios en navigator.connection (2G/3G/4G/saveData)
 * y cambios manuales del usuario sin causar fugas de memoria.
 */
export function useRuralLiteMode() {
  const [estadoRed, setEstadoRed] = useState<EstadoRedRural>(() =>
    evaluarEstadoRedRural()
  );

  useEffect(() => {
    const actualizar = () => {
      setEstadoRed(evaluarEstadoRedRural());
    };

    const conn = obtenerConexionNavegador();
    if (conn) {
      conn.addEventListener("change", actualizar);
    }
    window.addEventListener(LITE_MODE_EVENT, actualizar);

    return () => {
      if (conn) {
        conn.removeEventListener("change", actualizar);
      }
      window.removeEventListener(LITE_MODE_EVENT, actualizar);
    };
  }, []);

  const cambiarPreferencia = (nuevaPref: ModoAhorroDatosPreferencia) => {
    guardarPreferenciaLiteMode(nuevaPref);
  };

  return {
    ...estadoRed,
    cambiarPreferencia,
  };
}

/**
 * Pre-cachea en localStorage las tablas maestras de precios de Merca Santo Domingo,
 * el catálogo de vedas fitosanitarias regionales y las 32 provincias para garantizar
 * operación 100% instantánea sin conexión en la parcela.
 */
export function sincronizarCacheOfflineDatosMaestros(): void {
  try {
    const yaExiste = localStorage.getItem(OFFLINE_CATALOG_CACHE_KEY);
    if (yaExiste) return;

    const payloadOffline = {
      version: "2.1-rural-offline",
      timestamp: new Date().toISOString(),
      preciosMercaSD: Object.values(CATALOGO_CULTIVOS_RD).map((c) => ({
        id: c.id,
        nombre: c.nombre,
        unidad: c.unidad_comercial,
        precioBaseRD: c.precio_merca_sd_rd,
        rendimientoTarea: c.rendimiento_medio_por_tarea,
        cicloMeses: c.ciclo_meses,
      })),
      vedasOficialesRD: {
        regionesMoscaBlanca: ["azua", "san-juan", "barahona", "peravia"],
        mesesVedaEstricta: [6, 7, 8, 9], // Junio a Septiembre
        normativa: "Resolución Fitosanitaria Ministerio de Agricultura (Mosca Blanca / Bemisia tabaci)",
      },
      provinciasCount: PROVINCIAS_DOMINICANAS.length,
    };

    localStorage.setItem(
      OFFLINE_CATALOG_CACHE_KEY,
      JSON.stringify(payloadOffline)
    );
  } catch {
    // Ignore storage quota errors
  }
}

// ============================================================================
// CAPA DE RENDERIZADO ADAPTATIVO EN WEBGL PARA MAPA 3D (GAMA BAJA / MEDIA / ALTA)
// Ajusta dinámicamente la resolución del buffer WebGL, pixelRatio, antialiasing
// y densidad de geometría basándose en navigator.hardwareConcurrency y navigator.deviceMemory
// ============================================================================

export type NivelHardwareWebGL = "gama_baja" | "gama_media" | "gama_alta";

export interface PerfilRenderizadoAdaptativoWebGL {
  nivelHardware: NivelHardwareWebGL;
  hardwareConcurrency: number;
  deviceMemoryGB: number;
  devicePixelRatioNativo: number;
  bufferScaleFactor: number; // Escala del drawingBuffer (0.65 - 1.0) para evitar pérdida de contexto WebGL
  targetPixelRatio: number; // PixelRatio efectivo aplicado al WebGLRenderer
  antialias: boolean;
  powerPreference: WebGLPowerPreference;
  enableShadows: boolean;
  maxRainParticlesPerZone: number;
  radarCircleSegments: number;
  maxFpsLimit: number;
  resumenPerfil: string;
}

export function calcularPerfilRenderizadoAdaptativoWebGL(
  isLiteMode: boolean = false
): PerfilRenderizadoAdaptativoWebGL {
  const nav = typeof navigator !== "undefined" ? (navigator as any) : {};
  const dprNativo =
    typeof window !== "undefined" && window.devicePixelRatio
      ? window.devicePixelRatio
      : 1;

  // Lectura segura de navigator.hardwareConcurrency y navigator.deviceMemory
  const hardwareConcurrency: number =
    typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency > 0
      ? nav.hardwareConcurrency
      : 4;

  // navigator.deviceMemory devuelve RAM aproximada en GB (0.25, 0.5, 1, 2, 4, 8) en navegadores Chromium/Android
  const deviceMemoryGB: number =
    typeof nav.deviceMemory === "number" && nav.deviceMemory > 0
      ? nav.deviceMemory
      : hardwareConcurrency <= 2
      ? 2
      : hardwareConcurrency <= 4
      ? 4
      : 8;

  const esGamaBaja =
    hardwareConcurrency <= 2 ||
    deviceMemoryGB <= 2 ||
    (hardwareConcurrency <= 4 && deviceMemoryGB < 4) ||
    isLiteMode;

  const esGamaMedia =
    !esGamaBaja && (hardwareConcurrency <= 6 || deviceMemoryGB <= 4);

  if (esGamaBaja) {
    // Dispositivos móviles rurales de gama baja (<= 2-4 núcleos o <= 2 GB RAM o Modo Lite 3G)
    const bufferScaleFactor =
      deviceMemoryGB <= 1 || hardwareConcurrency <= 2 ? 0.65 : 0.75;
    const targetPixelRatio = Number(
      Math.max(0.65, Math.min(1.0, dprNativo * bufferScaleFactor)).toFixed(2)
    );

    return {
      nivelHardware: "gama_baja",
      hardwareConcurrency,
      deviceMemoryGB,
      devicePixelRatioNativo: dprNativo,
      bufferScaleFactor,
      targetPixelRatio,
      antialias: false,
      powerPreference: "low-power",
      enableShadows: false,
      maxRainParticlesPerZone: 45,
      radarCircleSegments: 24,
      maxFpsLimit: 30,
      resumenPerfil: `WebGL Adaptativo Gama Baja (${hardwareConcurrency} núcleos · ~${deviceMemoryGB}GB RAM · Buffer ${Math.round(
        bufferScaleFactor * 100
      )}%)`,
    };
  }

  if (esGamaMedia) {
    // Dispositivos de gama media (4-6 núcleos, 4 GB RAM)
    const bufferScaleFactor = 0.85;
    const targetPixelRatio = Number(
      Math.max(0.85, Math.min(1.35, dprNativo * bufferScaleFactor)).toFixed(2)
    );

    return {
      nivelHardware: "gama_media",
      hardwareConcurrency,
      deviceMemoryGB,
      devicePixelRatioNativo: dprNativo,
      bufferScaleFactor,
      targetPixelRatio,
      antialias: false,
      powerPreference: "default",
      enableShadows: false,
      maxRainParticlesPerZone: 90,
      radarCircleSegments: 32,
      maxFpsLimit: 45,
      resumenPerfil: `WebGL Adaptativo Gama Media (${hardwareConcurrency} núcleos · ~${deviceMemoryGB}GB RAM · Buffer ${Math.round(
        bufferScaleFactor * 100
      )}%)`,
    };
  }

  // Dispositivos de gama alta (>= 8 núcleos y >= 8 GB RAM)
  const bufferScaleFactor = 1.0;
  const targetPixelRatio = Number(Math.min(dprNativo, 2.0).toFixed(2));

  return {
    nivelHardware: "gama_alta",
    hardwareConcurrency,
    deviceMemoryGB,
    devicePixelRatioNativo: dprNativo,
    bufferScaleFactor,
    targetPixelRatio,
    antialias: true,
    powerPreference: "high-performance",
    enableShadows: true,
    maxRainParticlesPerZone: 140,
    radarCircleSegments: 48,
    maxFpsLimit: 60,
    resumenPerfil: `WebGL Adaptativo Alta Fidelidad (${hardwareConcurrency} núcleos · ~${deviceMemoryGB}GB RAM · Buffer 100%)`,
  };
}

