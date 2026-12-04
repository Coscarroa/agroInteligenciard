import React, { useState, useEffect, useMemo } from "react";
import { PROVINCIAS_DOMINICANAS, Provincia } from "../data/provincias";
import {
  TelemetriaProvinciaCompleta,
  BitacoraSnapshot,
  calcularTelemetriaProvincialRealista,
  obtenerSnapshotsBitacora,
  guardarSnapshotEnBitacora,
  actualizarNotaSnapshotBitacora,
  eliminarSnapshotBitacora,
} from "../services/agroTelemetryService";
import {
  RegistroCampo,
  guardarRegistroLocal,
  obtenerRegistrosLocales,
  eliminarRegistroLocal,
  solicitarBackgroundSync,
  sincronizarManualmente,
} from "../services/pwaSync";
import {
  BookOpen,
  Calculator,
  Database,
  Wifi,
  WifiOff,
  CheckCircle2,
  Clock,
  Trash2,
  Plus,
  RefreshCw,
  Scale,
  Droplets,
  Sprout,
  Sparkles,
  Thermometer,
  Sun,
  Wind,
  Edit3,
  Save,
  Download,
  MapPin,
} from "lucide-react";

interface CuadernoCampoProps {
  selectedProvincia: Provincia;
  telemetriaActiva?: TelemetriaProvinciaCompleta;
  onSelectProvincia?: (p: Provincia) => void;
}

export const CuadernoCampo: React.FC<CuadernoCampoProps> = ({
  selectedProvincia,
  telemetriaActiva,
  onSelectProvincia,
}) => {
  const activeTelemetria = useMemo(
    () =>
      telemetriaActiva && telemetriaActiva.provincia_id === selectedProvincia.id
        ? telemetriaActiva
        : calcularTelemetriaProvincialRealista(selectedProvincia),
    [selectedProvincia, telemetriaActiva]
  );

  // Instantáneas agroclimáticas guardadas en localStorage desde "Guardar en Mi Bitácora"
  const [snapshots, setSnapshots] = useState<BitacoraSnapshot[]>(() =>
    obtenerSnapshotsBitacora()
  );
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState<string>("");
  const [quickNoteInput, setQuickNoteInput] = useState<string>("");

  // Registros de labores agrícolas en IndexedDB
  const [registros, setRegistros] = useState<RegistroCampo[]>([]);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Formulario de nueva labor
  const [provinciaId, setProvinciaId] = useState(selectedProvincia.id);
  const [cultivo, setCultivo] = useState(
    selectedProvincia.cultivos_principales[0] || "Plátano"
  );
  const [tipoLabor, setTipoLabor] =
    useState<RegistroCampo["tipo_labor"]>("riego");
  const [tareas, setTareas] = useState<number>(10);
  const [dosisInsumo, setDosisInsumo] = useState(
    `Riego ${activeTelemetria.agrometeorologia.lamina_recomendada_m3_tarea} m³/tarea`
  );
  const [observaciones, setObservaciones] = useState("");

  // Calculadora interactiva de conversión de tareas
  const [calcTareas, setCalcTareas] = useState<number>(16);

  useEffect(() => {
    setProvinciaId(selectedProvincia.id);
    if (selectedProvincia.cultivos_principales.length > 0) {
      setCultivo(selectedProvincia.cultivos_principales[0]);
    }
    setDosisInsumo(
      `Riego ${activeTelemetria.agrometeorologia.lamina_recomendada_m3_tarea} m³/tarea`
    );
  }, [selectedProvincia, activeTelemetria]);

  const cargarRegistros = async () => {
    const data = await obtenerRegistrosLocales();
    setRegistros(data);
  };

  const recargarSnapshots = () => {
    setSnapshots(obtenerSnapshotsBitacora());
  };

  useEffect(() => {
    cargarRegistros();
    recargarSnapshots();

    const handleNetworkChange = () => {
      setIsOnline(navigator.onLine);
    };
    const handleDBUpdate = () => {
      cargarRegistros();
    };
    const handleBitacoraUpdate = () => {
      recargarSnapshots();
    };

    window.addEventListener("online", handleNetworkChange);
    window.addEventListener("offline", handleNetworkChange);
    window.addEventListener("agro-db-updated", handleDBUpdate);
    window.addEventListener("agro-bitacora-updated", handleBitacoraUpdate);

    return () => {
      window.removeEventListener("online", handleNetworkChange);
      window.removeEventListener("offline", handleNetworkChange);
      window.removeEventListener("agro-db-updated", handleDBUpdate);
      window.removeEventListener("agro-bitacora-updated", handleBitacoraUpdate);
    };
  }, []);

  const pendientesCount = useMemo(
    () => registros.filter((r) => !r.sincronizado).length,
    [registros]
  );

  // Capturar instantánea directa de la provincia activa en localStorage
  const handleCapturarSnapshotActual = () => {
    const snap = guardarSnapshotEnBitacora(
      activeTelemetria,
      quickNoteInput.trim()
    );
    setQuickNoteInput("");
    recargarSnapshots();
    setSyncFeedback(
      `Instantánea de ${snap.provincia_nombre} (${snap.temperatura_c}°C · Humedad ${snap.humedad_suelo_pct}%) guardada en Mi Bitácora.`
    );
    setTimeout(() => setSyncFeedback(null), 4000);
  };

  const handleIniciarEdicionNota = (snap: BitacoraSnapshot) => {
    setEditingNoteId(snap.id);
    setEditingNoteText(snap.notas_personales || "");
  };

  const handleGuardarNotaPersonal = (id: string) => {
    const actualizados = actualizarNotaSnapshotBitacora(id, editingNoteText);
    setSnapshots(actualizados);
    setEditingNoteId(null);
    setSyncFeedback("Nota personal de campo actualizada en Mi Bitácora.");
    setTimeout(() => setSyncFeedback(null), 3000);
  };

  const handleEliminarSnapshot = (id: string) => {
    const actualizados = eliminarSnapshotBitacora(id);
    setSnapshots(actualizados);
  };

  // Exportar registros de Mi Bitácora a CSV con BOM UTF-8 (\uFEFF)
  const handleExportarBitacoraCSV = () => {
    const escapeCSV = (val: string | number) =>
      `"${String(val ?? "").replace(/"/g, '""')}"`;

    const lineas: string[] = [
      "AGROINTELIGENCIA RD - MI BITÁCORA DE CAMPO (INSTANTÁNEAS Y LABORES)",
      "Fecha y Hora,Provincia,Macro-Región,Elevación (msnm),Temperatura (°C),Humedad del Suelo (%),Pérdida de Agua / Evaporación (mm),Viento (km/h),Cultivo,Horario Recomendado de Riego (Por Tarea),Alerta INDOMET,Notas Personales de Campo",
    ];

    snapshots.forEach((s) => {
      lineas.push(
        [
          escapeCSV(s.fechaFormateada),
          escapeCSV(s.provincia_nombre),
          escapeCSV(s.macro_region),
          escapeCSV(`${s.elevacion_msnm} msnm`),
          escapeCSV(`${s.temperatura_c} °C`),
          escapeCSV(`${s.humedad_suelo_pct} %`),
          escapeCSV(`${s.perdida_agua_mm} mm`),
          escapeCSV(`${s.viento_kmh} km/h`),
          escapeCSV(s.cultivo),
          escapeCSV(s.horario_riego_recomendado),
          escapeCSV(`Alerta ${s.alerta_indomet}`),
          escapeCSV(s.notas_personales || "Sin notas adicionales"),
        ].join(",")
      );
    });

    const csvContent = lineas.join("\r\n");
    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Mi_Bitacora_AgroInteligencia_RD.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tareas || tareas <= 0) return;

    try {
      await guardarRegistroLocal({
        provincia_id: provinciaId,
        cultivo,
        tipo_labor: tipoLabor,
        tareas: Number(tareas),
        dosis_insumo: dosisInsumo.trim() || undefined,
        observaciones: observaciones.trim() || undefined,
      });

      setObservaciones("");
      await cargarRegistros();
      setSyncFeedback(
        isOnline
          ? "Labor agrícola guardada y sincronizada en la nube."
          : "Sin conexión: Guardada en memoria local. Se sincronizará al detectar señal."
      );
      setTimeout(() => setSyncFeedback(null), 4000);
    } catch (err) {
      console.error("Error al guardar registro:", err);
    }
  };

  const handleSincronizarAhora = async () => {
    setIsSyncing(true);
    setSyncFeedback("Iniciando sincronización en segundo plano...");

    try {
      await solicitarBackgroundSync();
      const res = await sincronizarManualmente();
      setSyncFeedback(res.mensaje);
      await cargarRegistros();
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setSyncFeedback(`Error al sincronizar: ${errorMsg}`);
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncFeedback(null), 5000);
    }
  };

  const handleEliminar = async (id: string) => {
    await eliminarRegistroLocal(id);
    await cargarRegistros();
  };

  // Cálculos de conversión: 1 Tarea dominicana = 628.86 m²
  const calcM2 = (calcTareas * 628.86).toLocaleString("es-DO", {
    maximumFractionDigits: 1,
  });
  const calcHa = (calcTareas / 15.9018).toFixed(2);

  return (
    <div className="space-y-6 pb-8">
      {/* Barra de Estado de Mi Bitácora y Sincronización */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`p-3 rounded-xl border flex items-center justify-center ${
              isOnline
                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                : "bg-amber-500/10 border-amber-500/20 text-amber-400"
            }`}
          >
            {isOnline ? (
              <Wifi className="w-5 h-5" />
            ) : (
              <WifiOff className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-slate-100">
                Mi Bitácora Agrícola & Instantáneas Climáticas
              </h2>
              <span
                className={`text-[11px] font-mono px-2 py-0.5 rounded-full border ${
                  isOnline
                    ? "bg-emerald-950/80 text-emerald-300 border-emerald-800/40"
                    : "bg-amber-950/80 text-amber-300 border-amber-800/40 animate-pulse"
                }`}
              >
                {isOnline ? "En Línea" : "Modo Campo Sin Conexión"}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Historial cronológico de instantáneas guardadas desde el panel{" "}
              <strong className="text-emerald-400">Clima y Suelo</strong> y
              labores por Tarea (628.86 m²).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
          {snapshots.length > 0 && (
            <button
              onClick={handleExportarBitacoraCSV}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 transition cursor-pointer"
              title="Descargar instantáneas de Mi Bitácora en CSV (UTF-8 con BOM)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Bitácora CSV</span>
            </button>
          )}

          <button
            onClick={handleSincronizarAhora}
            disabled={isSyncing || !isOnline}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors cursor-pointer ${
              isOnline
                ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm shadow-emerald-500/20"
                : "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700"
            }`}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`}
            />
            {isSyncing ? "Sincronizando..." : "Sincronizar Datos"}
          </button>
        </div>
      </div>

      {syncFeedback && (
        <div className="bg-slate-900/90 border border-emerald-500/30 text-emerald-300 px-4 py-3 rounded-xl text-xs flex items-center gap-2 shadow-lg animate-in fade-in">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{syncFeedback}</span>
        </div>
      )}

      {/* =========================================================================
          SECCIÓN 1: LISTA CRONOLÓGICA DE INSTANTÁNEAS GUARDADAS EN LOCALSTORAGE
          ("Guardar en Mi Bitácora")
          ========================================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100">
                Instantáneas Agroclimáticas Guardadas ({snapshots.length})
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Registros capturados desde el panel derecho &ldquo;Clima y
              Suelo&rdquo;. Puedes añadir notas personales de campo o eliminar
              registros.
            </p>
          </div>

          {/* Captura rápida de la provincia activa con nota opcional */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={quickNoteInput}
              onChange={(e) => setQuickNoteInput(e.target.value)}
              placeholder={`Nota rápida para ${activeTelemetria.provincia_nombre}...`}
              className="bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500 sm:w-64"
            />
            <button
              onClick={handleCapturarSnapshotActual}
              className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                Capturar {activeTelemetria.provincia_nombre} (
                {activeTelemetria.condiciones.temperatura_c}°C)
              </span>
            </button>
          </div>
        </div>

        {snapshots.length === 0 ? (
          <div className="py-10 px-4 text-center bg-slate-950/50 border border-slate-800/80 rounded-xl space-y-3">
            <BookOpen className="w-7 h-7 text-emerald-400/70 mx-auto" />
            <div className="text-xs text-slate-300 font-medium">
              Aún no has guardado instantáneas en Mi Bitácora.
            </div>
            <p className="text-[11px] text-slate-400 max-w-md mx-auto">
              Haz clic en el botón{" "}
              <strong className="text-emerald-400">
                &ldquo;Guardar en Mi Bitácora&rdquo;
              </strong>{" "}
              en el panel derecho de Clima y Suelo o usa el botón de captura
              superior para registrar el estado actual de{" "}
              {activeTelemetria.provincia_nombre}.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="bg-slate-950/85 border border-slate-800 hover:border-slate-700 rounded-xl p-4 flex flex-col justify-between space-y-3.5 transition shadow-md"
              >
                <div className="space-y-3">
                  {/* Encabezado de la instantánea */}
                  <div className="flex items-start justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => {
                            const found = PROVINCIAS_DOMINICANAS.find(
                              (p) => p.id === snap.provincia_id
                            );
                            if (found && onSelectProvincia) {
                              onSelectProvincia(found);
                            }
                          }}
                          className="text-xs sm:text-sm font-bold text-slate-100 hover:text-emerald-400 flex items-center gap-1 transition cursor-pointer"
                          title="Seleccionar esta provincia en el mapa"
                        >
                          <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{snap.provincia_nombre}</span>
                        </button>
                        <span className="text-[10px] font-mono bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                          {snap.macro_region} · {snap.elevacion_msnm} msnm
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            snap.alerta_indomet === "Roja"
                              ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                              : snap.alerta_indomet === "Amarilla"
                              ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                              : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                          }`}
                        >
                          Alerta {snap.alerta_indomet}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-slate-400 mt-0.5 font-mono">
                        {snap.fechaFormateada} · Cultivo líder:{" "}
                        <span className="text-emerald-400 font-sans font-semibold">
                          {snap.cultivo}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleEliminarSnapshot(snap.id)}
                      className="text-slate-500 hover:text-rose-400 p-1 rounded-lg hover:bg-slate-900 transition cursor-pointer"
                      title="Eliminar instantánea de Mi Bitácora"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Métricas capturadas */}
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-slate-900/90 border border-slate-800/80 p-2 rounded-lg">
                      <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <Thermometer className="w-3 h-3 text-amber-400" />
                        <span>Temp</span>
                      </div>
                      <div className="text-xs font-bold font-mono text-amber-400 mt-0.5">
                        {snap.temperatura_c}°C
                      </div>
                    </div>

                    <div className="bg-slate-900/90 border border-slate-800/80 p-2 rounded-lg">
                      <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <Droplets className="w-3 h-3 text-emerald-400" />
                        <span>Suelo</span>
                      </div>
                      <div className="text-xs font-bold font-mono text-emerald-400 mt-0.5">
                        {snap.humedad_suelo_pct}%
                      </div>
                    </div>

                    <div className="bg-slate-900/90 border border-slate-800/80 p-2 rounded-lg">
                      <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <Sun className="w-3 h-3 text-blue-400" />
                        <span>Evap.</span>
                      </div>
                      <div className="text-xs font-bold font-mono text-blue-400 mt-0.5">
                        {snap.perdida_agua_mm} mm
                      </div>
                    </div>

                    <div className="bg-slate-900/90 border border-slate-800/80 p-2 rounded-lg">
                      <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                        <Wind className="w-3 h-3 text-cyan-400" />
                        <span>Viento</span>
                      </div>
                      <div className="text-xs font-bold font-mono text-cyan-400 mt-0.5">
                        {snap.viento_kmh} km/h
                      </div>
                    </div>
                  </div>

                  {/* Horario Recomendado de Riego capturado */}
                  <div className="bg-slate-900/75 border border-slate-800/80 px-3 py-2 rounded-lg text-[11px]">
                    <span className="text-emerald-400 font-semibold block mb-0.5">
                      Horario Recomendado de Riego (Por Tarea):
                    </span>
                    <span className="text-slate-300">
                      {snap.horario_riego_recomendado}
                    </span>
                  </div>

                  {/* Notas personales editables */}
                  <div className="pt-1">
                    {editingNoteId === snap.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={editingNoteText}
                          onChange={(e) => setEditingNoteText(e.target.value)}
                          rows={2}
                          placeholder="Escribe tus notas personales sobre esta parcela, riego o costos por tarea..."
                          className="w-full bg-slate-900 border border-emerald-500/50 text-slate-100 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-400 resize-none"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setEditingNoteId(null)}
                            className="px-2.5 py-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            onClick={() => handleGuardarNotaPersonal(snap.id)}
                            className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] rounded-lg flex items-center gap-1 cursor-pointer"
                          >
                            <Save className="w-3 h-3" />
                            <span>Guardar Nota</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2 bg-slate-900/50 border border-slate-800/70 px-3 py-2 rounded-lg">
                        <div className="text-[11px] text-slate-300">
                          <span className="text-slate-500 font-semibold mr-1.5">
                            Nota de campo:
                          </span>
                          {snap.notas_personales ? (
                            <span className="italic text-slate-200">
                              &ldquo;{snap.notas_personales}&rdquo;
                            </span>
                          ) : (
                            <span className="text-slate-500 italic">
                              Sin notas personales aún. Haz clic en editar para
                              añadir observaciones.
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => handleIniciarEdicionNota(snap)}
                          className="text-emerald-400 hover:text-emerald-300 p-1 rounded hover:bg-slate-800 transition shrink-0 cursor-pointer flex items-center gap-1 text-[10.5px]"
                          title="Añadir o editar nota personal"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Editar</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* =========================================================================
          SECCIÓN 2: REGISTRO DE LABORES AGRÍCOLAS + CALCULADORA DE TAREAS
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-slate-100 font-semibold text-sm">
              <Sprout className="w-4 h-4 text-emerald-400" />
              <span>Registrar Labor Agrícola en Parcela</span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              1 Tarea = 628.86 m²
            </span>
          </div>

          <form onSubmit={handleGuardar} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Provincia Dominicana
                </label>
                <select
                  value={provinciaId}
                  onChange={(e) => {
                    setProvinciaId(e.target.value);
                    const found = PROVINCIAS_DOMINICANAS.find(
                      (p) => p.id === e.target.value
                    );
                    if (found && onSelectProvincia) {
                      onSelectProvincia(found);
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  {PROVINCIAS_DOMINICANAS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} ({p.region})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Cultivo
                </label>
                <input
                  type="text"
                  value={cultivo}
                  onChange={(e) => setCultivo(e.target.value)}
                  placeholder="ej. Plátano Barahonero, Cacao Sánchez"
                  className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Tipo de Labor
                </label>
                <select
                  value={tipoLabor}
                  onChange={(e) =>
                    setTipoLabor(e.target.value as RegistroCampo["tipo_labor"])
                  }
                  className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="riego">Riego / Lámina hídrica</option>
                  <option value="fitosanitario">
                    Fitosanitario / Control Biológico
                  </option>
                  <option value="fertilizacion">
                    Fertilización / Bioinsumos
                  </option>
                  <option value="siembra">Siembra o Trasplante</option>
                  <option value="poda">Poda / Deshoje sanitario</option>
                  <option value="cosecha">Cosecha y Corte</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Área Aplicada (en TAREAS)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={tareas}
                    onChange={(e) => setTareas(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                    required
                  />
                  <span className="absolute right-3 top-2 text-[11px] text-slate-400 font-mono">
                    tareas ({(tareas * 628.86).toFixed(0)} m²)
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Dosis o Insumo Aplicado por Tarea
              </label>
              <input
                type="text"
                value={dosisInsumo}
                onChange={(e) => setDosisInsumo(e.target.value)}
                placeholder="ej. Caldo Bordelés 1.5 lb/tarea + Trichoderma 200 g"
                className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                <button
                  type="button"
                  onClick={() =>
                    setDosisInsumo(
                      `Riego por goteo ${activeTelemetria.agrometeorologia.lamina_recomendada_m3_tarea} m³/tarea`
                    )
                  }
                  className="text-[10px] bg-slate-800 text-emerald-300 hover:bg-slate-700 px-2 py-0.5 rounded cursor-pointer border border-emerald-500/30"
                >
                  Lámina recomendada hoy (
                  {activeTelemetria.agrometeorologia.lamina_recomendada_m3_tarea}{" "}
                  m³/tarea)
                </button>
                <button
                  type="button"
                  onClick={() => setDosisInsumo("Caldo Bordelés 1.5 lb/tarea")}
                  className="text-[10px] bg-slate-800 text-slate-300 hover:bg-slate-700 px-2 py-0.5 rounded cursor-pointer"
                >
                  Caldo Bordelés (1.5 lb/tarea)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDosisInsumo("Bocashi compostado 4 quintales/tarea")
                  }
                  className="text-[10px] bg-slate-800 text-slate-300 hover:bg-slate-700 px-2 py-0.5 rounded cursor-pointer"
                >
                  Bocashi (4 qq/tarea)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Observaciones de Campo
              </label>
              <textarea
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                rows={2}
                placeholder="Condición del suelo, incidencia de plagas, clima observado..."
                className="w-full bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-500/20"
            >
              <Plus className="w-4 h-4" />
              Guardar Labor en Mi Bitácora
            </button>
          </form>
        </div>

        {/* Calculadora Agrícola Dominicana */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-slate-100 font-semibold text-sm border-b border-slate-800 pb-3">
              <Calculator className="w-4 h-4 text-amber-400" />
              <span>Calculadora de Tareas Dominicanas</span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Ingresar Tareas de Siembra:
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={calcTareas}
                onChange={(e) => setCalcTareas(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-950 border border-slate-700 text-amber-400 font-mono font-bold text-base rounded-lg px-3 py-2 outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div className="space-y-3 pt-2">
              <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-lg flex items-center justify-between">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-emerald-400" />
                  Metros Cuadrados (m²):
                </span>
                <span className="text-xs font-mono font-bold text-slate-100">
                  {calcM2} m²
                </span>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-lg flex items-center justify-between">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Sprout className="w-3.5 h-3.5 text-sky-400" />
                  Hectáreas equivalentes:
                </span>
                <span className="text-xs font-mono font-bold text-sky-300">
                  {calcHa} ha
                </span>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-lg flex items-center justify-between">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-blue-400" />
                  Riego para {activeTelemetria.provincia_nombre}:
                </span>
                <span className="text-xs font-mono font-bold text-blue-300">
                  {(
                    calcTareas *
                    activeTelemetria.agrometeorologia
                      .lamina_recomendada_m3_tarea
                  ).toLocaleString()}{" "}
                  m³
                </span>
              </div>
            </div>
          </div>

          <div className="bg-amber-950/30 border border-amber-800/40 p-3 rounded-lg text-[11px] text-amber-300/90 leading-relaxed">
            <strong>Medida oficial dominicana:</strong> 1 hectárea = 15.9 tareas
            (aprox. 16 tareas). 1 tarea equivale exactamente a 628.86 m².
          </div>
        </div>
      </div>

      {/* =========================================================================
          SECCIÓN 3: LABORES REGISTRADAS EN DISPOSITIVO (INDEXEDDB)
          ========================================================================= */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Labores Agrícolas Registradas ({registros.length})
            </h3>
          </div>

          <div className="text-xs text-slate-400">
            {pendientesCount === 0 ? (
              <span className="text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Sincronizadas
              </span>
            ) : (
              <span className="text-amber-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {pendientesCount} pendientes de sincronización
              </span>
            )}
          </div>
        </div>

        {registros.length === 0 ? (
          <div className="py-8 text-center text-slate-500 text-xs">
            Aún no hay labores agrícolas registradas. Puedes añadir una en el
            formulario superior.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {registros.map((reg) => {
              const prov = PROVINCIAS_DOMINICANAS.find(
                (p) => p.id === reg.provincia_id
              );
              const fechaStr = new Date(reg.fecha).toLocaleString("es-DO", {
                dateStyle: "short",
                timeStyle: "short",
              });

              return (
                <div
                  key={reg.id}
                  className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3 hover:border-slate-700 transition"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-100">
                          {reg.cultivo}
                        </span>
                        <span className="text-[10px] font-mono bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded">
                          {prov?.nombre || reg.provincia_id}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {reg.sincronizado ? (
                          <span className="text-[10px] font-medium text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Sincronizado
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-amber-400 bg-amber-950/60 border border-amber-800/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Pendiente
                          </span>
                        )}

                        <button
                          onClick={() => handleEliminar(reg.id)}
                          className="text-slate-500 hover:text-rose-400 p-1 transition cursor-pointer"
                          title="Eliminar registro"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 text-[11px] block">
                          Labor:
                        </span>
                        <span className="text-slate-300 font-medium capitalize">
                          {reg.tipo_labor}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-[11px] block">
                          Extensión:
                        </span>
                        <span className="text-emerald-400 font-mono font-semibold">
                          {reg.tareas} tareas (
                          {(reg.tareas * 628.86).toFixed(0)} m²)
                        </span>
                      </div>
                    </div>

                    {reg.dosis_insumo && (
                      <div className="text-xs bg-slate-900/90 border border-slate-800/80 p-2 rounded-lg text-slate-300">
                        <strong className="text-slate-400 font-normal">
                          Dosis:{" "}
                        </strong>
                        {reg.dosis_insumo}
                      </div>
                    )}

                    {reg.observaciones && (
                      <p className="text-[11px] text-slate-400 italic">
                        &ldquo;{reg.observaciones}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="text-[10px] font-mono text-slate-500 flex items-center justify-between border-t border-slate-900 pt-2">
                    <span>Fecha: {fechaStr}</span>
                    <span>ID: {reg.id.slice(0, 12)}...</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
