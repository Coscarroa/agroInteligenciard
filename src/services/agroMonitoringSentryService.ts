import * as Sentry from "@sentry/react";
import {
  evaluarEstadoRedRural,
  calcularPerfilRenderizadoAdaptativoWebGL,
} from "./agroPerformanceService";

export interface ContextoErrorRedRural {
  endpoint: string;
  metodo?: string;
  statusHttp?: number;
  provinciaId?: string;
  provinciaNombre?: string;
  operacion?: string;
  reintentoOffline?: boolean;
}

interface EventoOfflineSentry {
  id: string;
  timestamp: string;
  mensaje: string;
  endpoint: string;
  effectiveType: string;
  downlinkMbps: number;
  provinciaActiva: string;
}

const OFFLINE_QUEUE_KEY = "agrointeligencia_rd_sentry_rural_queue_v1";
let sentryInicializado = false;
let fetchInterceptorInstalado = false;
let provinciaActivaGlobal = { id: "la-vega", nombre: "La Vega" };

function estaEnLinea(): boolean {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function guardarEventoEnColaOffline(evento: EventoOfflineSentry): void {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const actual: EventoOfflineSentry[] = raw ? JSON.parse(raw) : [];
    const actualizado = [...actual.slice(-24), evento];
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(actualizado));
  } catch {
    // Ignorar cuota de almacenamiento llena en dispositivos de gama baja
  }
}

function sincronizarColaOfflineSentry(): void {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return;
    const pendientes: EventoOfflineSentry[] = JSON.parse(raw);
    if (!Array.isArray(pendientes) || pendientes.length === 0) return;

    pendientes.forEach((ev) => {
      Sentry.withScope((scope) => {
        scope.setTag("rural_network_error", "true");
        scope.setTag("offline_flushed", "true");
        scope.setTag("connection_effective_type", ev.effectiveType);
        scope.setTag("provincia_activa", ev.provinciaActiva);
        scope.setLevel("warning");
        scope.setContext("evento_offline_recuperado", {
          id: ev.id,
          timestampOriginal: ev.timestamp,
          endpoint: ev.endpoint,
          downlinkMbps: ev.downlinkMbps,
        });
        Sentry.captureMessage(
          `[Red Rural Recuperada] Fallo de red diferido en ${ev.endpoint}: ${ev.mensaje}`,
          "warning"
        );
      });
    });

    localStorage.removeItem(OFFLINE_QUEUE_KEY);
  } catch {
    // Silencioso en caso de fallo de parseo
  }
}

function enriquecerContextoDispositivoYRed(): void {
  const red = evaluarEstadoRedRural();
  const isOnline = estaEnLinea();
  const webgl = calcularPerfilRenderizadoAdaptativoWebGL(red.isLiteMode);

  Sentry.setTags({
    "red.effective_type": red.effectiveType,
    "red.is_online": String(isOnline),
    "red.modo_rural_lite": String(red.isLiteMode),
    "hardware.webgl_tier": webgl.nivelHardware,
    "hardware.cores": String(webgl.hardwareConcurrency),
    "hardware.memory_gb": String(webgl.deviceMemoryGB),
    "provincia.id": provinciaActivaGlobal.id,
    "provincia.nombre": provinciaActivaGlobal.nombre,
  });

  Sentry.setContext("telemetria_red_rural", {
    effectiveType: red.effectiveType,
    downlinkMbps: red.downlinkMbps,
    saveDataBrowser: red.saveDataBrowser,
    isOnline,
    motivoActivacion: red.motivoActivacion,
  });

  Sentry.setContext("hardware_webgl_adaptativo", {
    nivelHardware: webgl.nivelHardware,
    hardwareConcurrency: webgl.hardwareConcurrency,
    deviceMemoryGB: webgl.deviceMemoryGB,
    bufferScaleFactor: webgl.bufferScaleFactor,
    targetPixelRatio: webgl.targetPixelRatio,
    maxFpsLimit: webgl.maxFpsLimit,
    antialias: webgl.antialias,
    resumenPerfil: webgl.resumenPerfil,
  });
}

function instalarInterceptorRedRuralFetch(): void {
  if (fetchInterceptorInstalado || typeof window === "undefined") {
    return;
  }
  fetchInterceptorInstalado = true;

  // 1. Monitoreo no invasivo de latencia en recursos (/api/, indomet, maps) mediante PerformanceObserver
  try {
    if (typeof PerformanceObserver !== "undefined") {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const urlStr = entry.name || "";
          const esEndpointApp =
            urlStr.includes("/api/") ||
            urlStr.includes("maps.googleapis.com") ||
            urlStr.includes("indomet");

          if (esEndpointApp && entry.duration > 3500) {
            const red = evaluarEstadoRedRural();
            Sentry.addBreadcrumb({
              category: "red.rural.latencia_alta",
              message: `Latencia elevada (${Math.round(entry.duration)}ms) en ${urlStr}`,
              level: "warning",
              data: {
                url: urlStr,
                latenciaMs: Math.round(entry.duration),
                effectiveType: red.effectiveType,
                downlinkMbps: red.downlinkMbps,
              },
            });
          }
        }
      });
      observer.observe({ entryTypes: ["resource"] });
    }
  } catch {
    // Ignorar si PerformanceObserver no está disponible en el navegador móvil
  }

  // 2. Captura global de promesas de red rechazadas no controladas en zonas rurales
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error ? reason.message : String(reason || "");
    if (
      /fetch|network|Failed to fetch|NetworkError|Load failed|timeout/i.test(
        msg
      )
    ) {
      capturarErrorRedRuralSentry(reason, {
        endpoint: "unhandled_network_promise",
        provinciaId: provinciaActivaGlobal.id,
        provinciaNombre: provinciaActivaGlobal.nombre,
        operacion: "unhandledrejection_network_drop",
      });
    }
  });
}

/**
 * Inicializa Sentry con trazabilidad de salud móvil, monitoreo de red en zonas rurales
 * y sincronización diferida ante pérdida de cobertura 2G/3G.
 */
export function inicializarMonitoreoSentryRural(): void {
  if (sentryInicializado) return;
  sentryInicializado = true;

  const envMeta = (
    import.meta as unknown as { env?: Record<string, string | undefined> }
  ).env;
  const dsnConfigurado = envMeta?.VITE_SENTRY_DSN || "";

  try {
    Sentry.init({
      dsn: dsnConfigurado || undefined,
      enabled: Boolean(dsnConfigurado),
      environment: envMeta?.MODE || "production",
      release: "agrointeligencia-rd@2.5.0-rural",
      integrations: [
        Sentry.browserTracingIntegration({ traceFetch: false }),
        Sentry.breadcrumbsIntegration({ fetch: false }),
      ],
      tracesSampleRate: 1.0,
      maxBreadcrumbs: 60,
      beforeSend(event) {
        const red = evaluarEstadoRedRural();
        const isOnline = estaEnLinea();
        const webgl = calcularPerfilRenderizadoAdaptativoWebGL(red.isLiteMode);

        event.tags = {
          ...event.tags,
          "red.effective_type": red.effectiveType,
          "red.is_online": String(isOnline),
          "hardware.webgl_tier": webgl.nivelHardware,
          "hardware.cores": String(webgl.hardwareConcurrency),
          "hardware.memory_gb": String(webgl.deviceMemoryGB),
          "provincia.activa": provinciaActivaGlobal.nombre,
        };
        return event;
      },
    });

    enriquecerContextoDispositivoYRed();
  } catch {
    // Entorno con propiedades de ventana restringidas (ej. iframe sandbox)
  }

  instalarInterceptorRedRuralFetch();

  if (typeof window !== "undefined") {
    window.addEventListener("online", () => {
      enriquecerContextoDispositivoYRed();
      Sentry.addBreadcrumb({
        category: "red.rural.conectividad",
        message:
          "Conexión restablecida en zona rural. Sincronizando cola de eventos.",
        level: "info",
      });
      sincronizarColaOfflineSentry();
    });

    window.addEventListener("offline", () => {
      enriquecerContextoDispositivoYRed();
      Sentry.addBreadcrumb({
        category: "red.rural.conectividad",
        message:
          "Pérdida de cobertura móvil detectada (Modo Offline Rural activo).",
        level: "warning",
      });
    });

    const nav = navigator as Navigator & {
      connection?: {
        addEventListener?: (type: string, listener: () => void) => void;
      };
    };
    nav.connection?.addEventListener?.("change", () => {
      enriquecerContextoDispositivoYRed();
    });
  }
}

/**
 * Actualiza el contexto geoespacial activo en Sentry cuando el productor cambia de provincia.
 */
export function registrarContextoProvinciaSentry(
  provinciaId: string,
  provinciaNombre: string
): void {
  provinciaActivaGlobal = { id: provinciaId, nombre: provinciaNombre };
  Sentry.setTag("provincia.id", provinciaId);
  Sentry.setTag("provincia.nombre", provinciaNombre);
  Sentry.addBreadcrumb({
    category: "navegacion.provincia",
    message: `Provincia activa cambiada a ${provinciaNombre} (${provinciaId})`,
    level: "info",
  });
}

/**
 * Captura errores de red en zonas rurales (microcortes 3G, timeouts, caídas offline)
 * y los almacena en cola local si el dispositivo perdió cobertura.
 */
export function capturarErrorRedRuralSentry(
  error: unknown,
  contexto: ContextoErrorRedRural
): void {
  const red = evaluarEstadoRedRural();
  const isOnline = estaEnLinea();
  const mensajeError =
    error instanceof Error
      ? error.message
      : String(error || "Error de red rural desconocido");

  Sentry.addBreadcrumb({
    category: "red.rural.error",
    message: `Fallo en ${contexto.endpoint}: ${mensajeError}`,
    level: "error",
    data: {
      ...contexto,
      effectiveType: red.effectiveType,
      downlinkMbps: red.downlinkMbps,
      isOnline,
    },
  });

  if (!isOnline) {
    guardarEventoEnColaOffline({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      mensaje: mensajeError,
      endpoint: contexto.endpoint,
      effectiveType: red.effectiveType,
      downlinkMbps: red.downlinkMbps,
      provinciaActiva:
        contexto.provinciaNombre || provinciaActivaGlobal.nombre,
    });
  }

  Sentry.withScope((scope) => {
    scope.setTag("rural_network_error", "true");
    scope.setTag("endpoint", contexto.endpoint);
    scope.setTag("connection_effective_type", red.effectiveType);
    scope.setTag("is_online", String(isOnline));
    scope.setTag(
      "provincia_activa",
      contexto.provinciaNombre || provinciaActivaGlobal.nombre
    );
    if (contexto.statusHttp) {
      scope.setTag("http_status", String(contexto.statusHttp));
    }
    scope.setLevel("warning");
    scope.setContext("detalle_red_rural", {
      ...contexto,
      effectiveType: red.effectiveType,
      downlinkMbps: red.downlinkMbps,
      saveDataBrowser: red.saveDataBrowser,
      isOnline,
    });

    Sentry.captureException(
      error instanceof Error ? error : new Error(`[Red Rural] ${mensajeError}`)
    );
  });
}

/**
 * Registra eventos de adaptación de resolución WebGL o recuperación de contexto GPU en dispositivos de gama baja.
 */
export function registrarEventoWebGLAdaptativoSentry(
  evento: "perfil_aplicado" | "webgl_context_lost" | "webgl_context_restored",
  detalles: Record<string, unknown>
): void {
  Sentry.addBreadcrumb({
    category: "webgl.adaptativo",
    message: `Evento WebGL (${evento})`,
    level: evento === "webgl_context_lost" ? "error" : "info",
    data: detalles,
  });

  if (evento === "webgl_context_lost") {
    Sentry.withScope((scope) => {
      scope.setTag("webgl_context_lost", "true");
      scope.setLevel("error");
      scope.setContext("webgl_hardware_state", detalles);
      Sentry.captureMessage(
        "Pérdida de contexto WebGL detectada en dispositivo móvil; activando recuperación adaptativa.",
        "error"
      );
    });
  }
}

export const SentryErrorBoundary = Sentry.ErrorBoundary;
