import React, { useState, useMemo } from "react";
import { Provincia, PROVINCIAS_DOMINICANAS, REGIONES_AGRICOLAS, toGeoJSON } from "../data/provincias";
import { Terminal, Copy, Check, Play, RefreshCw, Send, Code, Database, Sparkles, CloudSun, Bot, Camera, TrendingUp } from "lucide-react";

interface ApiTesterProps {
  selectedProvincia: Provincia | null;
}

export const ApiTester: React.FC<ApiTesterProps> = ({ selectedProvincia }) => {
  const [endpointType, setEndpointType] = useState<
    "agente_consultar" | "agente_analizar_hoja" | "agente_mercados" | "clima_agricola" | "list_json" | "list_geojson" | "detail_json" | "health"
  >("agente_consultar");
  const [selectedRegion, setSelectedRegion] = useState<string>("");
  const [selectedCrop, setSelectedCrop] = useState<string>("");
  const [provId, setProvId] = useState<string>(selectedProvincia ? selectedProvincia.id : "la-vega");
  const [copiedResponse, setCopiedResponse] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeView, setActiveView] = useState<"body" | "headers" | "curl">("body");
  const [modoOffline, setModoOffline] = useState(false);

  React.useEffect(() => {
    if (selectedProvincia) {
      setProvId(selectedProvincia.id);
    }
  }, [selectedProvincia]);

  const requestInfo = useMemo(() => {
    const base = "https://agrointeligencia-rd-xxxx-uc.a.run.app";
    if (endpointType === "agente_consultar") {
      return {
        method: "POST",
        url: `${base}/api/agente/consultar`,
        body: {
          mensaje: "¿Cómo controlo la roya del café y cuál es la dosis por tarea?",
          provincia_id: provId,
          datos_clima: {
            temperatura_2m_c: 27.5,
            humedad_relativa_2m_pct: 78,
            precipitacion_mm: 0.0,
            evapotranspiracion_dia_mm: 3.8,
          },
          datos_suelo: {
            temperatura_suelo_c: 25.8,
            humedad_suelo_m3_m3: 0.41,
          },
          modo_offline: modoOffline,
          modelo_inferencia: "llama3",
        },
      };
    }

    if (endpointType === "agente_analizar_hoja") {
      return {
        method: "POST",
        url: `${base}/api/agente/analizar-hoja`,
        body: {
          imagen_base64: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBD...[base64_truncated]",
          cultivo: "Café",
          provincia_id: provId,
          modo_offline: modoOffline,
        },
      };
    }

    if (endpointType === "agente_mercados") {
      return {
        method: "GET",
        url: `${base}/api/agente/mercados`,
        body: null,
      };
    }

    if (endpointType === "clima_agricola") {
      return {
        method: "GET",
        url: `${base}/api/clima-agricola/${provId}`,
        body: null,
      };
    }

    if (endpointType === "health") {
      return {
        method: "GET",
        url: `${base}/api/health`,
        body: null,
      };
    }

    const params = new URLSearchParams();
    if (endpointType === "list_geojson") params.append("format", "geojson");
    else params.append("format", "json");
    if (selectedRegion) params.append("region", selectedRegion);
    if (selectedCrop) params.append("cultivo", selectedCrop);

    return {
      method: "GET",
      url: `${base}/api/provincias?${params.toString()}`,
      body: null,
    };
  }, [endpointType, provId, modoOffline, selectedRegion, selectedCrop]);

  const responseData = useMemo(() => {
    if (endpointType === "agente_consultar") {
      return {
        respuesta: modoOffline
          ? "¡Saludos compatriota! Aplique caldo bordelés a 1.5 lb por tarea al atardecer. Suspenda riego por aspersión."
          : "¡Saludos, distinguido compatriota! Qué bendición saludarle. Para la roya en La Vega, con Dios por delante lo paramos:\n• **Poda fitosanitaria**: Retire hojas con pústulas anaranjadas activas.\n• **Dosis orgánica por TAREA**: Aplique Caldo Bordelés (1.5 lb de sulfato de cobre + 1.5 lb de cal hidratada) en 100 L de agua por cada TAREA (628.86 m²).\n• **Control biológico**: A los 15 días, asperje Trichoderma harzianum (200 g/tarea).\n• **Horario**: Aplicar después de las 5:00 PM con rocío bajo.",
        agente: "Don AgroRD (Ingeniero Agrónomo Senior)",
        provincia_contexto: "La Vega",
        dosis_organica_por_tarea: "Dosis calculada por Tarea dominicana (628.86 m²)",
        cruce_clima_iot: "Datos agrometeorológicos de Open-Meteo y sensores edáficos correlacionados",
        consejo_mercado: "Precios referenciados en Mercadom, La Duarte y Hospedaje Yaque",
        modo_offline: modoOffline,
        palabras_aproximadas: modoOffline ? 22 : 94,
        tiempo_respuesta_ms: 128.4,
      };
    }

    if (endpointType === "agente_analizar_hoja") {
      return {
        diagnostico_cv: {
          enfermedad: "Roya del Café",
          nombre_cientifico: "Hemileia vastatrix",
          confianza: 0.94,
          severidad: "Moderada (25% follaje)",
          sintomas_detectados: ["Pústulas anaranjadas en envés", "Clorosis foliar"],
        },
        tratamiento_don_agro:
          "¡Dios le bendiga compatriota! La cámara nos indica Roya del Café con 94% de certeza. Con Dios por delante aplicamos 1.5 lb de Caldo Bordelés por cada TAREA (628.86 m²) al atardecer.",
        dosis_organica_por_tarea: "1.5 lb Caldo Bordelés + 200 g Trichoderma por Tarea",
        tiempo_aplicacion_recomendado: "Entre 5:00 PM y 6:30 PM",
        costo_estimado_insumo_rd: "RD$ 380 - 450 por Tarea",
        modo_offline: modoOffline,
      };
    }

    if (endpointType === "agente_mercados") {
      return {
        fecha_actualizacion: "2026-11-10",
        mercados_monitoreados: [
          "MERCADOM (Merca Santo Domingo)",
          "Mercado Nuevo de la Duarte (Santo Domingo)",
          "Hospedaje Yaque (Santiago de los Caballeros)",
        ],
        moneda: "DOP (Pesos Dominicanos)",
        precios: {
          "platano-barahonero": { cultivo: "Plátano Barahonero", unidad: "Unidad", precio_mercadom: 24.50, precio_duarte: 22.00, precio_hospedaje_yaque: 23.00 },
          "yuca-mocana": { cultivo: "Yuca Mocana", unidad: "Quintal (100 lbs)", precio_mercadom: 1850.00, precio_duarte: 1700.00, precio_hospedaje_yaque: 1650.00 },
          "cacao-sanchez": { cultivo: "Cacao Sánchez Fino", unidad: "Quintal", precio_mercadom: 14200.00, precio_duarte: 13800.00, precio_hospedaje_yaque: 14100.00 },
        },
      };
    }

    if (endpointType === "clima_agricola") {
      return {
        provincia_id: provId,
        provincia_nombre: "La Vega",
        codigo_iso: "DO-14",
        condiciones_actuales: { temperatura_2m_c: 28.4, humedad_relativa_2m_pct: 76.0, precipitacion_mm: 0.0, velocidad_viento_10m_kmh: 12.8 },
        resumen_agricola_24h: { temperatura_promedio_suelo_c: 26.35, humedad_promedio_suelo_m3_m3: 0.412, evapotranspiracion_acumulada_dia_mm: 3.48, balance_hidrico_estimado_mm: -3.48, diagnostico_riego: "Humedad en capacidad de campo óptima." },
      };
    }

    return {
      status: "ok",
      service: "agrointeligencia-rd-backend",
      version: "1.2.0",
      total_provincias: 32,
    };
  }, [endpointType, provId, modoOffline]);

  const jsonString = JSON.stringify(responseData, null, 2);

  const curlCommand = requestInfo.body
    ? `curl -X POST "${requestInfo.url}" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(requestInfo.body, null, 2)}'`
    : `curl -X GET "${requestInfo.url}" \\
  -H "Accept: application/json"`;

  const copyToClipboard = (text: string, isCurl = false) => {
    navigator.clipboard.writeText(text);
    if (isCurl) {
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 2000);
    } else {
      setCopiedResponse(true);
      setTimeout(() => setCopiedResponse(false), 2000);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col">
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
            <Terminal className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
              Consola Interactiva FastAPI · Endpoints Don AgroRD & Clima
            </h2>
            <p className="text-xs text-slate-400">
              Prueba en vivo de inferencia LLM, Computer Vision, Open-Meteo y mercados dominicanos
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            setLoading(true);
            setTimeout(() => setLoading(false), 200);
          }}
          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Play className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Ejecutando..." : "Ejecutar Petición"}
        </button>
      </div>

      <div className="p-6 bg-slate-950/40 border-b border-slate-800 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300">Endpoint / Operación</label>
            <select
              value={endpointType}
              onChange={(e) => setEndpointType(e.target.value as any)}
              className="w-full bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:ring-1 focus:ring-emerald-500 outline-none"
            >
              <option value="agente_consultar">POST /api/agente/consultar (Don AgroRD LLM)</option>
              <option value="agente_analizar_hoja">POST /api/agente/analizar-hoja (Visión CV)</option>
              <option value="agente_mercados">GET /api/agente/mercados (MERCADOM / Yaque)</option>
              <option value="clima_agricola">GET /api/clima-agricola/{'{id}'} (Open-Meteo)</option>
              <option value="list_geojson">GET /api/provincias?format=geojson</option>
              <option value="health">GET /api/health (Cloud Run Healthcheck)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-300">Provincia en Foco</label>
            <select
              value={provId}
              onChange={(e) => setProvId(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:ring-1 focus:ring-emerald-500 outline-none"
            >
              {PROVINCIAS_DOMINICANAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({p.codigo_iso})
                </option>
              ))}
            </select>
          </div>

          {(endpointType === "agente_consultar" || endpointType === "agente_analizar_hoja") && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Modo Offline (≤ 50 palabras)</label>
              <div className="flex items-center gap-2 pt-1.5">
                <input
                  type="checkbox"
                  id="chk-offline"
                  checked={modoOffline}
                  onChange={(e) => setModoOffline(e.target.checked)}
                  className="rounded bg-slate-900 border-slate-700 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                />
                <label htmlFor="chk-offline" className="text-xs text-slate-300 cursor-pointer">
                  Activar respuesta ultracompacta
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 bg-slate-950 px-3 py-2 rounded-lg border border-slate-800 text-xs font-mono">
          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold text-[10px]">
            {requestInfo.method}
          </span>
          <span className="text-slate-300 truncate flex-1">{requestInfo.url}</span>
          <button
            onClick={() => copyToClipboard(requestInfo.url)}
            className="text-slate-400 hover:text-slate-200 text-[11px] p-1 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-slate-950">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 bg-slate-900/40">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveView("body")}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeView === "body"
                  ? "bg-slate-800 text-emerald-400 border border-slate-700"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Response Payload (JSON)
            </button>
            <button
              onClick={() => setActiveView("headers")}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeView === "headers"
                  ? "bg-slate-800 text-emerald-400 border border-slate-700"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Cabeceras HTTP
            </button>
            <button
              onClick={() => setActiveView("curl")}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                activeView === "curl"
                  ? "bg-slate-800 text-emerald-400 border border-slate-700"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Comando cURL
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded text-[11px]">
              200 OK · 128ms
            </span>
            <button
              onClick={() => copyToClipboard(activeView === "curl" ? curlCommand : jsonString, activeView === "curl")}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {(activeView === "curl" ? copiedCurl : copiedResponse) ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-4 overflow-auto max-h-[460px] text-xs font-mono">
          {activeView === "body" && (
            <pre className="text-emerald-300/90 leading-relaxed whitespace-pre-wrap">
              {jsonString}
            </pre>
          )}

          {activeView === "headers" && (
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg space-y-1.5 font-mono text-xs text-slate-300">
              <div><span className="text-slate-400">content-type:</span> application/json</div>
              <div><span className="text-slate-400">x-agent-personality:</span> Don AgroRD Senior</div>
              <div><span className="text-slate-400">x-area-unit-standard:</span> Tarea Dominicana (628.86 m2)</div>
              <div><span className="text-slate-400">x-offline-optimized:</span> {modoOffline ? "true" : "false"}</div>
            </div>
          )}

          {activeView === "curl" && (
            <pre className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-emerald-300 whitespace-pre-wrap">
              {curlCommand}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
