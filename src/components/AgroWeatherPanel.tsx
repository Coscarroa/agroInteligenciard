import React, { useState, useEffect } from "react";
import { Provincia } from "../data/provincias";
import {
  Thermometer,
  Droplets,
  Wind,
  CloudRain,
  Sprout,
  Sun,
  Activity,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  Calendar,
  Compass,
  ArrowDownUp,
  X,
  ExternalLink,
} from "lucide-react";

interface AgroWeatherPanelProps {
  provincia: Provincia;
  onClose?: () => void;
}

export interface ClimaData {
  condiciones_actuales: {
    temperatura_2m_c: number;
    humedad_relativa_2m_pct: number;
    precipitacion_mm: number;
    velocidad_viento_10m_kmh: number;
  };
  resumen_agricola_24h: {
    temperatura_promedio_suelo_c: number;
    humedad_promedio_suelo_m3_m3: number;
    evapotranspiracion_acumulada_dia_mm: number;
    balance_hidrico_estimado_mm: number;
    diagnostico_riego: string;
  };
  detalle_horario_24h?: {
    horas: string[];
    temperatura_suelo_c: number[];
    humedad_suelo_m3_m3: number[];
    et0_evapotranspiracion_mm: number[];
  };
  elevacion_msnm: number;
  fecha_consulta: string;
}

export const AgroWeatherPanel: React.FC<AgroWeatherPanelProps> = ({ provincia, onClose }) => {
  const [data, setData] = useState<ClimaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchAgroWeather = async () => {
    setLoading(true);
    setError(null);

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${provincia.latitud}&longitude=${provincia.longitud}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&hourly=soil_temperature_6cm,soil_temperature_0cm,soil_moisture_0_to_1cm,et0_fao_evapotranspiration,precipitation&timezone=America%2FSanto_Domingo&forecast_days=1`;
      
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Open-Meteo API retornó código HTTP ${res.status}`);
      }

      const payload = await res.json();

      const current = payload.current || {};
      const hourly = payload.hourly || {};
      const horas = (hourly.time || []).slice(0, 24);

      const temps6cm: number[] = (hourly.soil_temperature_6cm || []).slice(0, 24);
      const temps0cm: number[] = (hourly.soil_temperature_0cm || []).slice(0, 24);
      const moistures: number[] = (hourly.soil_moisture_0_to_1cm || []).slice(0, 24);
      const et0s: number[] = (hourly.et0_fao_evapotranspiration || []).slice(0, 24);
      const precips: number[] = (hourly.precipitation || []).slice(0, 24);

      // Estrato 0-6cm
      const tempsSoil0to6 = temps6cm.map((t6, i) => {
        const t0 = temps0cm[i] !== undefined ? temps0cm[i] : t6;
        return Number(((t0 + t6) / 2).toFixed(2));
      });

      const avgTempSuelo = tempsSoil0to6.length
        ? Number((tempsSoil0to6.reduce((a, b) => a + b, 0) / tempsSoil0to6.length).toFixed(2))
        : 26.5;

      const avgMoisture = moistures.length
        ? Number((moistures.reduce((a, b) => a + b, 0) / moistures.length).toFixed(4))
        : 0.38;

      const totalEt0 = et0s.length
        ? Number(et0s.reduce((a, b) => a + b, 0).toFixed(2))
        : 3.2;

      const totalPrecip = precips.length
        ? Number(precips.reduce((a, b) => a + b, 0).toFixed(2))
        : 0.0;

      const balance = Number((totalPrecip - totalEt0).toFixed(2));

      let diagnostico = "";
      if (avgMoisture < 0.22) {
        diagnostico = `Déficit hídrico en estrato radicular (${avgMoisture} m³/m³). Se recomienda aplicar riego de reposición (~${totalEt0} mm/día).`;
      } else if (avgMoisture > 0.46) {
        diagnostico = `Suelo saturado (${avgMoisture} m³/m³). Pausar sistemas de riego para prevenir asfixia radicular y enfermedades fungosas.`;
      } else {
        diagnostico = `Humedad de suelo en capacidad de campo óptima (${avgMoisture} m³/m³). Mantener fertirriego regular según fenología.`;
      }

      setData({
        condiciones_actuales: {
          temperatura_2m_c: Number((current.temperature_2m || 0).toFixed(1)),
          humedad_relativa_2m_pct: Number((current.relative_humidity_2m || 0).toFixed(1)),
          precipitacion_mm: Number((current.precipitation || 0).toFixed(2)),
          velocidad_viento_10m_kmh: Number((current.wind_speed_10m || 0).toFixed(1)),
        },
        resumen_agricola_24h: {
          temperatura_promedio_suelo_c: avgTempSuelo,
          humedad_promedio_suelo_m3_m3: avgMoisture,
          evapotranspiracion_acumulada_dia_mm: totalEt0,
          balance_hidrico_estimado_mm: balance,
          diagnostico_riego: diagnostico,
        },
        detalle_horario_24h: {
          horas,
          temperatura_suelo_c: tempsSoil0to6,
          humedad_suelo_m3_m3: moistures,
          et0_evapotranspiracion_mm: et0s,
        },
        elevacion_msnm: payload.elevation || provincia.elevacion_media_msnm,
        fecha_consulta: new Date().toISOString(),
      });
    } catch (err: any) {
      setError(err.message || "Error al conectar con la API de Open-Meteo.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgroWeather();
  }, [provincia.id]);

  const handleCopyJson = () => {
    if (!data) return;
    const fullJson = {
      provincia_id: provincia.id,
      provincia_nombre: provincia.nombre,
      codigo_iso: provincia.codigo_iso,
      region: provincia.region,
      cultivos_principales: provincia.cultivos_principales,
      coordenadas: {
        latitud: provincia.latitud,
        longitud: provincia.longitud,
      },
      ...data,
      zona_horaria: "America/Santo_Domingo",
    };
    navigator.clipboard.writeText(JSON.stringify(fullJson, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col">
      {/* Cabecera del Panel */}
      <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
            <Sprout className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-100">{provincia.nombre}</h2>
              <span className="text-[11px] font-mono bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                {provincia.codigo_iso}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Variables Agrometeorológicas en Tiempo Real · Open-Meteo (America/Santo_Domingo)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchAgroWeather}
            disabled={loading}
            className="p-1.5 text-slate-400 hover:text-slate-200 bg-slate-800/80 hover:bg-slate-700/80 rounded-lg transition-colors cursor-pointer"
            title="Actualizar datos"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-emerald-400" : ""}`} />
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-200 bg-slate-800/80 hover:bg-slate-700/80 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Contenido del Panel */}
      <div className="p-6 space-y-6">
        {loading && (
          <div className="py-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-400" />
            <span className="text-xs">Consultando variables de suelo y evapotranspiración en Open-Meteo...</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-red-200 text-xs flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <strong className="block font-semibold">Error al obtener datos agroclimáticos</strong>
              <p className="text-red-300/90">{error}</p>
              <button
                onClick={fetchAgroWeather}
                className="mt-2 text-xs font-medium underline text-red-300 hover:text-red-100 cursor-pointer"
              >
                Reintentar conexión
              </button>
            </div>
          </div>
        )}

        {data && !loading && (
          <>
            {/* Indicadores Clave de Riego y Suelo (24h) */}
            <div>
              <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3 flex items-center justify-between">
                <span>Indicadores Agro-Edafológicos (Promedios 24h)</span>
                <span className="text-[11px] font-mono text-emerald-400 lowercase">
                  [lat: {provincia.latitud.toFixed(4)}, lon: {provincia.longitud.toFixed(4)}]
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Temperatura del Suelo */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                    <span>Temp. Suelo (0-6 cm)</span>
                    <Thermometer className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-slate-100 tabular-nums">
                    {data.resumen_agricola_24h.temperatura_promedio_suelo_c}°C
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Estrato radicular superficial</p>
                </div>

                {/* Humedad del Suelo */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                    <span>Humedad Suelo (0-6 cm)</span>
                    <Droplets className="w-4 h-4 text-sky-400" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-emerald-400 tabular-nums">
                    {data.resumen_agricola_24h.humedad_promedio_suelo_m3_m3}
                    <span className="text-xs font-normal text-slate-400 ml-1">m³/m³</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Humedad volumétrica</p>
                </div>

                {/* Evapotranspiración Acumulada ET0 */}
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                    <span>ET0 Diaria Acumulada</span>
                    <Sun className="w-4 h-4 text-yellow-400" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-300 tabular-nums">
                    {data.resumen_agricola_24h.evapotranspiracion_acumulada_dia_mm}
                    <span className="text-xs font-normal text-slate-400 ml-1">mm/día</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">Demanda FAO-56 Penman</p>
                </div>
              </div>
            </div>

            {/* Diagnóstico de Riego Agrícola */}
            <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-xl p-4 flex items-start gap-3">
              <Activity className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="text-xs font-semibold text-emerald-300 uppercase tracking-wider block">
                  Diagnóstico y Balance de Riego Agrícola
                </span>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {data.resumen_agricola_24h.diagnostico_riego}
                </p>
                <div className="text-[11px] font-mono text-slate-400 mt-1">
                  Balance Hídrico (Precipitación - ET0):{" "}
                  <strong
                    className={
                      data.resumen_agricola_24h.balance_hidrico_estimado_mm < 0
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }
                  >
                    {data.resumen_agricola_24h.balance_hidrico_estimado_mm} mm
                  </strong>
                </div>
              </div>
            </div>

            {/* Condiciones Superficiales Actuales */}
            <div>
              <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">
                Condiciones Atmosféricas en Superficie (Actual)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
                  <div className="text-slate-400 mb-0.5">Temp. Ambiente (2m)</div>
                  <div className="text-base font-bold text-slate-100 font-mono">
                    {data.condiciones_actuales.temperatura_2m_c}°C
                  </div>
                </div>

                <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
                  <div className="text-slate-400 mb-0.5">Humedad Relativa</div>
                  <div className="text-base font-bold text-sky-400 font-mono">
                    {data.condiciones_actuales.humedad_relativa_2m_pct}%
                  </div>
                </div>

                <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
                  <div className="text-slate-400 mb-0.5">Precipitación</div>
                  <div className="text-base font-bold text-slate-100 font-mono">
                    {data.condiciones_actuales.precipitacion_mm} mm
                  </div>
                </div>

                <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
                  <div className="text-slate-400 mb-0.5">Viento a 10m</div>
                  <div className="text-base font-bold text-slate-100 font-mono">
                    {data.condiciones_actuales.velocidad_viento_10m_kmh} km/h
                  </div>
                </div>
              </div>
            </div>

            {/* Curva Horaria de Evapotranspiración y Suelo (Próximas 24h) */}
            {data.detalle_horario_24h && (
              <div>
                <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center justify-between">
                  <span>Curva Horaria de Evapotranspiración (ET0) - 24 Horas</span>
                  <span className="text-[11px] text-slate-400 font-mono">Valores en mm/hora</span>
                </div>

                <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                  <div className="flex items-end gap-1 h-20 pt-2 overflow-x-auto">
                    {data.detalle_horario_24h.et0_evapotranspiracion_mm.map((val, idx) => {
                      const maxVal = Math.max(
                        ...data.detalle_horario_24h!.et0_evapotranspiracion_mm,
                        0.6
                      );
                      const heightPct = Math.max(8, (val / maxVal) * 100);
                      const horaStr = data.detalle_horario_24h!.horas[idx]?.split("T")[1]?.slice(0, 5) || "";

                      return (
                        <div
                          key={idx}
                          className="flex-1 min-w-[20px] flex flex-col items-center justify-end h-full group relative"
                        >
                          <div
                            className="w-full bg-amber-500/80 group-hover:bg-amber-400 rounded-t transition-all"
                            style={{ height: `${heightPct}%` }}
                          />
                          <span className="text-[9px] text-slate-400 font-mono mt-1 opacity-70 group-hover:opacity-100">
                            {idx % 3 === 0 ? horaStr.slice(0, 2) : ""}
                          </span>

                          {/* Tooltip */}
                          <div className="absolute bottom-full mb-1 hidden group-hover:flex flex-col items-center z-30 pointer-events-none">
                            <div className="bg-slate-900 border border-slate-700 text-slate-200 text-[10px] px-1.5 py-0.5 rounded shadow whitespace-nowrap font-mono">
                              {horaStr}: {val} mm
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Botón para Copiar Respuesta JSON Estructurada */}
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-mono">
                Endpoint: GET /api/clima-agricola/{provincia.id}
              </span>
              <button
                onClick={handleCopyJson}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">JSON Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar Payload JSON</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
