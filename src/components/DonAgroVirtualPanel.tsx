import React, { useState, useRef, useEffect, useMemo } from "react";
import { Provincia } from "../data/provincias";
import {
  TelemetriaProvinciaCompleta,
  calcularTelemetriaProvincialRealista,
} from "../services/agroTelemetryService";
import {
  Bot,
  Send,
  Layers,
  ShieldAlert,
  X,
  RefreshCw,
  CheckCircle2,
  Copy,
  Thermometer,
  Droplets,
  Sun,
  Wind,
  Mountain,
} from "lucide-react";

interface MensajeChat {
  id: string;
  remitente: "usuario" | "agente";
  texto: string;
  timestamp: string;
  dosis_tarea?: string;
  cruce_clima?: string;
}

interface DonAgroVirtualPanelProps {
  provincia: Provincia;
  telemetria?: TelemetriaProvinciaCompleta;
  activeLayers?: string[];
  initialPrompt?: string | null;
  onClose?: () => void;
  isFloatingDrawer?: boolean;
}

function construirSaludoContextual(t: TelemetriaProvinciaCompleta): MensajeChat {
  const cultivosDestacados = t.cultivos_principales.slice(0, 2).join(" y ");
  const tipoCultivoZona =
    t.elevacion_msnm >= 220
      ? `cultivos de montaña (${cultivosDestacados})`
      : t.agrometeorologia.humedad_suelo_porcentaje_campo >= 78
      ? `cultivos de cuenca húmeda (${cultivosDestacados})`
      : `tus parcelas de ${cultivosDestacados}`;

  return {
    id: `bienvenida-${t.provincia_id}`,
    remitente: "agente",
    texto: `Hola, veo que estás revisando **${t.provincia_nombre}** (${t.macro_region}, ${t.elevacion_msnm} msnm) con un **${t.agrometeorologia.humedad_suelo_porcentaje_campo}% de humedad en el suelo**, temperatura de **${t.condiciones.temperatura_c}°C** y pérdida de agua diaria de **${t.agrometeorologia.evapotranspiracion_fao_et0_mm} mm**. ¿Necesitas recomendaciones para ${tipoCultivoZona} o manejo de riego por Tarea?`,
    timestamp: "Sincronizado en tiempo real",
    dosis_tarea: `Lámina recomendada hoy: ${t.agrometeorologia.lamina_recomendada_m3_tarea} m³/tarea (1 Tarea = 628.86 m²)`,
    cruce_clima: `${t.provincia_nombre} · ${t.condiciones.temperatura_c}°C · Humedad Suelo ${t.agrometeorologia.humedad_suelo_porcentaje_campo}% · Alerta ${t.boletin_indomet.nivel_alerta} INDOMET`,
  };
}

export const DonAgroVirtualPanel: React.FC<DonAgroVirtualPanelProps> = ({
  provincia,
  telemetria: externalTelemetria,
  activeLayers = ["satelite", "precipitacion"],
  initialPrompt = null,
  onClose,
  isFloatingDrawer = false,
}) => {
  const activeTelemetria = useMemo(
    () =>
      externalTelemetria && externalTelemetria.provincia_id === provincia.id
        ? externalTelemetria
        : calcularTelemetriaProvincialRealista(provincia),
    [provincia, externalTelemetria]
  );

  const [mensajes, setMensajes] = useState<MensajeChat[]>(() => [
    construirSaludoContextual(activeTelemetria),
  ]);
  const [inputTexto, setInputTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const mensajesEndRef = useRef<HTMLDivElement>(null);
  const lastProcessedPromptRef = useRef<string | null>(null);

  // Actualizar automáticamente el saludo inicial cada vez que cambia la provincia activa
  useEffect(() => {
    const saludo = construirSaludoContextual(activeTelemetria);
    setMensajes((prev) => {
      // Si solo había el saludo anterior, reemplazarlo; si ya había conversación, actualizar el primer mensaje y añadir aviso de cambio de provincia
      if (prev.length <= 1) {
        return [saludo];
      }
      const sinSaludosPrevios = prev.filter(
        (m) => !m.id.startsWith("cambio-prov-")
      );
      return [
        saludo,
        ...sinSaludosPrevios.slice(1),
        {
          id: `cambio-prov-${activeTelemetria.provincia_id}-${Date.now()}`,
          remitente: "agente",
          texto: `Hola, veo que cambiaste a **${activeTelemetria.provincia_nombre}** con un **${activeTelemetria.agrometeorologia.humedad_suelo_porcentaje_campo}% de humedad en el suelo** y **${activeTelemetria.condiciones.temperatura_c}°C**. ¿Necesitas recomendaciones para ${activeTelemetria.cultivos_principales.slice(0, 2).join(" o ")} o manejo de riego?`,
          timestamp: new Date().toLocaleTimeString("es-DO", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          dosis_tarea: `Horario sugerido: ${activeTelemetria.agrometeorologia.ventana_riego_optima}`,
          cruce_clima: `${activeTelemetria.provincia_nombre} (${activeTelemetria.elevacion_msnm} msnm) · Alerta ${activeTelemetria.boletin_indomet.nivel_alerta}`,
        },
      ];
    });
  }, [activeTelemetria]);

  // Si recibe un prompt inicial desde el mapa o botón contextual
  useEffect(() => {
    if (initialPrompt && initialPrompt !== lastProcessedPromptRef.current) {
      lastProcessedPromptRef.current = initialPrompt;
      handleEnviarMensaje(initialPrompt);
    }
  }, [initialPrompt]);

  useEffect(() => {
    mensajesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensajes]);

  // Contexto oculto (system_context) con todas las métricas agroclimáticas actuales de la provincia seleccionada
  const buildSystemContext = () => ({
    provincia_id: activeTelemetria.provincia_id,
    provincia_nombre: activeTelemetria.provincia_nombre,
    codigo_iso: activeTelemetria.codigo_iso,
    macro_region: activeTelemetria.macro_region,
    region: activeTelemetria.region,
    elevacion_msnm: activeTelemetria.elevacion_msnm,
    temperatura_c: activeTelemetria.condiciones.temperatura_c,
    sensacion_termica_c: activeTelemetria.condiciones.sensacion_termica_c,
    humedad_suelo_pct:
      activeTelemetria.agrometeorologia.humedad_suelo_porcentaje_campo,
    perdida_agua_mm:
      activeTelemetria.agrometeorologia.evapotranspiracion_fao_et0_mm,
    viento_kmh: activeTelemetria.condiciones.velocidad_viento_kmh,
    rafaga_viento_kmh: activeTelemetria.condiciones.rafaga_viento_kmh,
    cultivos_principales: activeTelemetria.cultivos_principales,
    suelo_predominante: activeTelemetria.suelo_predominante,
    horario_riego_recomendado:
      activeTelemetria.agrometeorologia.ventana_riego_optima,
    lamina_recomendada_m3_tarea:
      activeTelemetria.agrometeorologia.lamina_recomendada_m3_tarea,
    promedio_hidratacion_7d: activeTelemetria.promedio_hidratacion_7d,
    alerta_indomet: activeTelemetria.boletin_indomet.nivel_alerta,
    fenomeno_indomet: activeTelemetria.boletin_indomet.fenomeno,
    aviso_indomet: activeTelemetria.boletin_indomet.aviso_oficial,
    capas_mapa_activas: activeLayers,
    unidad_superficie: "1 Tarea dominicana = 628.86 m²",
  });

  const handleEnviarMensaje = async (textoAEnviar?: string) => {
    const texto = (textoAEnviar || inputTexto).trim();
    if (!texto || cargando) return;

    const userMsg: MensajeChat = {
      id: `usr-${Date.now()}`,
      remitente: "usuario",
      texto,
      timestamp: new Date().toLocaleTimeString("es-DO", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMensajes((prev) => [...prev, userMsg]);
    setInputTexto("");
    setCargando(true);

    const systemContext = buildSystemContext();

    try {
      const res = await fetch("/api/agente/consultar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mensaje: texto,
          provincia_id: activeTelemetria.provincia_id,
          capas_activas: activeLayers,
          modelo_inferencia: "llama3",
          system_context: systemContext,
        }),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      const agentMsg: MensajeChat = {
        id: `agt-${Date.now()}`,
        remitente: "agente",
        texto: data.respuesta,
        timestamp: new Date().toLocaleTimeString("es-DO", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        dosis_tarea: data.dosis_organica_por_tarea,
        cruce_clima: data.cruce_clima_iot,
      };

      setMensajes((prev) => [...prev, agentMsg]);
    } catch {
      // Respuesta agronómica local basada directamente en el system_context de la provincia activa
      const fallbackMsg: MensajeChat = {
        id: `agt-fallback-${Date.now()}`,
        remitente: "agente",
        texto: `¡Saludos distinguido agricultor de **${activeTelemetria.provincia_nombre}** (${activeTelemetria.macro_region}, ${activeTelemetria.elevacion_msnm} msnm)!\n\nBasándome en los datos en tiempo real de su demarcación (**${activeTelemetria.condiciones.temperatura_c}°C**, humedad del suelo al **${activeTelemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%**, pérdida de agua de **${activeTelemetria.agrometeorologia.evapotranspiracion_fao_et0_mm} mm/día** y viento de **${activeTelemetria.condiciones.velocidad_viento_kmh} km/h**):\n• **Plan de Riego por Tarea (628.86 m²)**: ${activeTelemetria.agrometeorologia.ventana_riego_optima}.\n• **Manejo en ${activeTelemetria.cultivos_principales.slice(0, 2).join(" y ")}**: ${activeTelemetria.agrometeorologia.diagnostico_estres}\n• **Alerta INDOMET (${activeTelemetria.boletin_indomet.nivel_alerta})**: ${activeTelemetria.boletin_indomet.aviso_oficial}\n• **Protección Orgánica**: Aplique 1.5 lb de Caldo Bordelés + 200 g de Trichoderma por tarea al final de la tarde.`,
        timestamp: new Date().toLocaleTimeString("es-DO", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        dosis_tarea: `${activeTelemetria.agrometeorologia.lamina_recomendada_m3_tarea} m³/tarea · 1.5 lb Caldo Bordelés / Tarea (628.86 m²)`,
        cruce_clima: `${activeTelemetria.provincia_nombre} · ${activeTelemetria.condiciones.temperatura_c}°C · Humedad ${activeTelemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%`,
      };
      setMensajes((prev) => [...prev, fallbackMsg]);
    } finally {
      setCargando(false);
    }
  };

  const handleCopiar = (id: string, texto: string) => {
    navigator.clipboard.writeText(texto);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const sugerenciasRapidas = [
    `¿Conviene regar hoy en ${activeTelemetria.provincia_nombre} (${activeTelemetria.agrometeorologia.humedad_suelo_porcentaje_campo}% humedad)?`,
    `Recomendación por Tarea para ${activeTelemetria.cultivos_principales[0] || "mi cultivo"}`,
    "Dosis de Caldo Bordelés y Trichoderma por Tarea",
    `Precios en MERCADOM para ${activeTelemetria.cultivos_principales[0] || "rubros"}`,
  ];

  return (
    <div
      className={`bg-slate-950/95 backdrop-blur-xl border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
        isFloatingDrawer ? "h-[600px] w-full" : "h-[620px] w-full"
      }`}
    >
      {/* Cabecera del Panel Inteligente */}
      <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-emerald-500 flex items-center justify-center text-slate-950 shadow-md">
              <Bot className="w-5 h-5" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-slate-950" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-slate-100 text-sm">Don AgroRD</h3>
              <span className="text-[10px] font-mono bg-emerald-950 text-emerald-400 border border-emerald-800/40 px-1.5 py-0.5 rounded">
                Ing. Agrónomo Senior · Contexto Activo
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Sincronizado con {activeTelemetria.provincia_nombre} (
              {activeTelemetria.macro_region} ·{" "}
              {activeTelemetria.elevacion_msnm} msnm)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-medium px-2.5 py-0.5 rounded-full border ${
              activeTelemetria.boletin_indomet.nivel_alerta === "Roja"
                ? "text-rose-300 bg-rose-950/60 border-rose-800/40"
                : activeTelemetria.boletin_indomet.nivel_alerta === "Amarilla"
                ? "text-amber-300 bg-amber-950/60 border-amber-800/40"
                : "text-emerald-300 bg-emerald-950/60 border-emerald-800/40"
            }`}
          >
            <ShieldAlert className="w-3 h-3" />
            Alerta {activeTelemetria.boletin_indomet.nivel_alerta} INDOMET
          </span>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Barra de Contexto Agroclimático en Vivo Inyectado al Asistente */}
      <div className="px-4 py-2 bg-slate-900/75 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span className="flex items-center gap-1 font-mono text-amber-400">
            <Thermometer className="w-3.5 h-3.5" />
            {activeTelemetria.condiciones.temperatura_c}°C
          </span>
          <span className="flex items-center gap-1 font-mono text-emerald-400">
            <Droplets className="w-3.5 h-3.5" />
            Suelo: {activeTelemetria.agrometeorologia.humedad_suelo_porcentaje_campo}%
          </span>
          <span className="flex items-center gap-1 font-mono text-blue-400">
            <Sun className="w-3.5 h-3.5" />
            ET0: {activeTelemetria.agrometeorologia.evapotranspiracion_fao_et0_mm} mm
          </span>
          <span className="flex items-center gap-1 font-mono text-cyan-400">
            <Wind className="w-3.5 h-3.5" />
            {activeTelemetria.condiciones.velocidad_viento_kmh} km/h
          </span>
          <span className="flex items-center gap-1 font-mono text-slate-400">
            <Mountain className="w-3.5 h-3.5 text-amber-300" />
            {activeTelemetria.elevacion_msnm} msnm
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-slate-400">
          <Layers className="w-3 h-3 text-emerald-400" />
          <span className="text-[10px]">
            {activeLayers.length} capas activas
          </span>
        </div>
      </div>

      {/* Área de Conversación */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {mensajes.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.remitente === "usuario" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-md ${
                msg.remitente === "usuario"
                  ? "bg-emerald-600 text-white rounded-br-none"
                  : "bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-none"
              }`}
            >
              <div className="whitespace-pre-line">{msg.texto}</div>

              {msg.cruce_clima && (
                <div className="mt-2 text-[10px] font-mono text-cyan-300/90 bg-slate-950/70 border border-slate-800 px-2.5 py-1 rounded-lg">
                  Contexto Mapa 3D: {msg.cruce_clima}
                </div>
              )}

              {msg.dosis_tarea && (
                <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-emerald-400 font-mono">
                  <span>{msg.dosis_tarea}</span>
                  <button
                    onClick={() => handleCopiar(msg.id, msg.texto)}
                    className="text-slate-400 hover:text-slate-200 transition ml-2 cursor-pointer"
                    title="Copiar recomendación"
                  >
                    {copiedId === msg.id ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>
              )}
            </div>
            <span className="text-[10px] text-slate-500 mt-1 px-1">
              {msg.timestamp}
            </span>
          </div>
        ))}

        {cargando && (
          <div className="flex items-center gap-2 text-xs text-slate-400 italic py-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
            <span>
              Don AgroRD está analizando el microclima de{" "}
              {activeTelemetria.provincia_nombre}...
            </span>
          </div>
        )}
        <div ref={mensajesEndRef} />
      </div>

      {/* Sugerencias Rápidas Contextualizadas a la Provincia */}
      <div className="px-4 py-2 border-t border-slate-800/80 bg-slate-900/40 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {sugerenciasRapidas.map((sug, i) => (
          <button
            key={i}
            onClick={() => handleEnviarMensaje(sug)}
            className="text-[10px] bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700/80 px-2.5 py-1 rounded-lg whitespace-nowrap transition cursor-pointer"
          >
            {sug}
          </button>
        ))}
      </div>

      {/* Formulario de Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleEnviarMensaje();
        }}
        className="p-3 border-t border-slate-800 bg-slate-900/80 flex items-center gap-2"
      >
        <input
          type="text"
          value={inputTexto}
          onChange={(e) => setInputTexto(e.target.value)}
          placeholder={`Consulte a Don AgroRD sobre ${activeTelemetria.cultivos_principales[0] || "cultivos"} o riego en ${activeTelemetria.provincia_nombre}...`}
          className="flex-1 bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-xl px-3.5 py-2.5 outline-none focus:ring-1 focus:ring-emerald-500 placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={!inputTexto.trim() || cargando}
          className="p-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 text-slate-950 font-bold rounded-xl transition cursor-pointer shadow-md shadow-emerald-500/20"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
