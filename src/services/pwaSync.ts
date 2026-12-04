/**
 * Servicio de Sincronización PWA y Gestión de IndexedDB para AgroInteligencia RD
 * Maneja el almacenamiento local Offline-First del Cuaderno de Campo y
 * la activación del Background Sync API ('sync-datos-campo').
 */

export interface RegistroCampo {
  id: string;
  provincia_id: string;
  cultivo: string;
  tipo_labor: "fertilizacion" | "fitosanitario" | "riego" | "siembra" | "cosecha" | "poda";
  tareas: number; // 1 tarea = 628.86 m²
  dosis_insumo?: string;
  observaciones?: string;
  fecha: string; // ISO 8601
  sincronizado: boolean;
  sincronizado_en?: string;
}

const DB_NAME = "AgroInteligenciaDB";
const DB_VERSION = 1;
const STORE_NAME = "cuaderno_campo";

/**
 * Abre o crea la base de datos IndexedDB local
 */
export function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      return reject(new Error("IndexedDB no está soportado en este navegador."));
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error("[IndexedDB] Error al abrir base de datos:", request.error);
      reject(request.error);
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("sincronizado", "sincronizado", { unique: false });
        store.createIndex("fecha", "fecha", { unique: false });
        store.createIndex("provincia_id", "provincia_id", { unique: false });
      }
    };
  });
}

/**
 * Guarda un nuevo registro del cuaderno de campo en IndexedDB.
 * Si el navegador está sin conexión (navigator.onLine === false),
 * queda marcado como pendiente (sincronizado: false).
 */
export async function guardarRegistroLocal(
  datos: Omit<RegistroCampo, "id" | "fecha" | "sincronizado">
): Promise<RegistroCampo> {
  const db = await openIndexedDB();
  const id = `campo-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const fecha = new Date().toISOString();
  const estaOnline = typeof navigator !== "undefined" ? navigator.onLine : false;

  const nuevoRegistro: RegistroCampo = {
    ...datos,
    id,
    fecha,
    sincronizado: false,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.add(nuevoRegistro);

    req.onsuccess = async () => {
      // Disparar evento para actualizar interfaces de usuario reactivas
      window.dispatchEvent(new CustomEvent("agro-db-updated", { detail: nuevoRegistro }));

      // Si está en línea, intentar sincronizar de inmediato
      if (estaOnline) {
        solicitarBackgroundSync().catch((err) => {
          console.warn("[pwaSync] Intento de sync inmediato pospuesto:", err);
        });
      } else {
        console.log("[pwaSync] Modo Offline detectado: Registro guardado localmente en IndexedDB.");
        // Registrar petición de sync para cuando regrese la señal
        solicitarBackgroundSync().catch(() => {});
      }

      resolve(nuevoRegistro);
    };

    req.onerror = () => {
      reject(req.error);
    };
  });
}

/**
 * Obtiene todos los registros almacenados en IndexedDB
 */
export async function obtenerRegistrosLocales(): Promise<RegistroCampo[]> {
  try {
    const db = await openIndexedDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        const registros = (req.result as RegistroCampo[]) || [];
        // Ordenar del más reciente al más antiguo
        registros.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
        resolve(registros);
      };

      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn("[pwaSync] Error leyendo registros locales:", err);
    return [];
  }
}

/**
 * Elimina un registro de IndexedDB
 */
export async function eliminarRegistroLocal(id: string): Promise<void> {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);

    req.onsuccess = () => {
      window.dispatchEvent(new CustomEvent("agro-db-updated", { detail: { id, deleted: true } }));
      resolve();
    };
    req.onerror = () => reject(req.error);
  });
}

/**
 * Solicita una sincronización en segundo plano con la Background Sync API
 * Si el navegador no soporta SyncManager (como Safari o iOS), ejecuta sincronización HTTP directa.
 */
export async function solicitarBackgroundSync(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  // 1. Intentar Background Sync nativo mediante Service Worker
  if ("serviceWorker" in navigator && "SyncManager" in window) {
    try {
      const reg = await navigator.serviceWorker.ready;
      // @ts-expect-error - SyncManager typings pueden no estar en lib estándar
      if (reg.sync && typeof reg.sync.register === "function") {
        // @ts-expect-error - Sync registration tag
        await reg.sync.register("sync-datos-campo");
        console.log("[pwaSync] Evento 'sync-datos-campo' registrado en SyncManager.");
        return true;
      }
    } catch (err) {
      console.warn("[pwaSync] SyncManager falló o no tiene permiso, recurriendo a sync manual:", err);
    }
  }

  // 2. Fallback de sincronización directa si estamos online
  if (navigator.onLine) {
    return sincronizarManualmente().then((r) => r.exito);
  }

  return false;
}

/**
 * Ejecuta sincronización HTTP directa (Fallback para navegadores sin SyncManager o llamada explícita)
 */
export async function sincronizarManualmente(): Promise<{
  exito: boolean;
  total: number;
  mensaje: string;
}> {
  if (!navigator.onLine) {
    return {
      exito: false,
      total: 0,
      mensaje: "No hay conexión a internet actualmente. Los datos permanecen seguros en su dispositivo.",
    };
  }

  try {
    const db = await openIndexedDB();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);

    const pendientes: RegistroCampo[] = await new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => {
        const todos = (req.result as RegistroCampo[]) || [];
        resolve(todos.filter((r) => !r.sincronizado));
      };
      req.onerror = () => reject(req.error);
    });

    if (pendientes.length === 0) {
      return {
        exito: true,
        total: 0,
        mensaje: "Todos los registros ya están sincronizados con Google Cloud.",
      };
    }

    const response = await fetch("/api/cuaderno-campo/sync-bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        registros: pendientes,
        timestamp_sincronizacion: new Date().toISOString(),
        origen: "client-direct-sync",
      }),
    });

    if (!response.ok) {
      throw new Error(`Error HTTP ${response.status}`);
    }

    // Actualizar registros como sincronizados en IndexedDB
    const writeTx = db.transaction(STORE_NAME, "readwrite");
    const writeStore = writeTx.objectStore(STORE_NAME);
    const ahora = new Date().toISOString();

    for (const reg of pendientes) {
      reg.sincronizado = true;
      reg.sincronizado_en = ahora;
      writeStore.put(reg);
    }

    await new Promise((resolve) => {
      writeTx.oncomplete = () => resolve(true);
    });

    window.dispatchEvent(
      new CustomEvent("agro-db-updated", {
        detail: { synced: true, total: pendientes.length },
      })
    );

    return {
      exito: true,
      total: pendientes.length,
      mensaje: `¡Excelente! Se sincronizaron ${pendientes.length} registros con Google Cloud.`,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error("[pwaSync] Error en sincronización:", errorMsg);
    return {
      exito: false,
      total: 0,
      mensaje: `Fallo al sincronizar: ${errorMsg}`,
    };
  }
}

/**
 * Registra el Service Worker en el cliente y escucha mensajes de Background Sync
 */
export async function registrarServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  try {
    // Limpiar inmediatamente cualquier caché obsoleta v1.2 que pudiera haber retenido módulos antiguos
    if ("caches" in window) {
      caches.keys().then((keys) => {
        keys.forEach((key) => {
          if (key.includes("v1.2")) {
            caches.delete(key);
          }
        });
      });
    }

    const reg = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    reg.update().catch(() => {});

    // Escuchar mensajes provenientes del SW (por ej. cuando completa Background Sync)
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data?.type === "SYNC_DATOS_CAMPO_COMPLETADO") {
        window.dispatchEvent(
          new CustomEvent("agro-db-updated", {
            detail: { synced: true, total: event.data.total },
          })
        );
      }
    });

    // Detectar reconexión automática a Internet para disparar Background Sync
    window.addEventListener("online", () => {
      solicitarBackgroundSync().catch(console.error);
    });

    return reg;
  } catch (err) {
    console.warn("[pwaSync] Falló el registro del Service Worker:", err);
    return null;
  }
}

