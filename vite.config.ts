import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, Plugin} from 'vite';

import {PROVINCIAS_DOMINICANAS} from './src/data/provincias';

function buildProvinceTelemetryForApi(provId: string) {
  const prov =
    PROVINCIAS_DOMINICANAS.find((p) => p.id === provId) ||
    PROVINCIAS_DOMINICANAS[14];
  const seed = prov.id
    .split('')
    .reduce((acc, ch, idx) => acc + ch.charCodeAt(0) * (idx + 3), 0);

  const id = prov.id;
  const esMontanaFresca =
    id === 'la-vega' ||
    id === 'monsenor-nouel' ||
    id === 'san-jose-de-ocoa' ||
    id === 'santiago-rodriguez' ||
    id === 'elias-pina' ||
    prov.elevacion_media_msnm >= 220;

  const esSecoNoroesteOSur =
    id === 'valverde' ||
    id === 'monte-cristi' ||
    id === 'dajabon' ||
    id === 'azua' ||
    id === 'peravia' ||
    id === 'independencia' ||
    id === 'pedernales' ||
    id === 'baoruco' ||
    prov.clima.toLowerCase().includes('semi') ||
    prov.clima.toLowerCase().includes('seco');

  const esCuencaHumedaArrocera =
    id === 'duarte' ||
    id === 'maria-trinidad-sanchez' ||
    id === 'samana' ||
    id === 'sanchez-ramirez' ||
    id === 'hato-mayor' ||
    id === 'el-seibo' ||
    id === 'monte-plata';

  const esCosteroEsteOSur =
    id === 'san-pedro-de-macoris' ||
    id === 'la-romana' ||
    id === 'la-altagracia' ||
    id === 'santo-domingo' ||
    id === 'distrito-nacional' ||
    id === 'san-cristobal' ||
    id === 'barahona';

  let baseTemp = 28.8;
  if (esMontanaFresca) {
    baseTemp =
      23.4 - Math.min(3.2, (prov.elevacion_media_msnm - 200) / 350);
  } else if (esSecoNoroesteOSur) {
    baseTemp = 31.6 + ((seed % 7) - 3) * 0.25;
  } else if (esCuencaHumedaArrocera) {
    baseTemp = 27.6 + ((seed % 5) - 2) * 0.2;
  } else if (esCosteroEsteOSur) {
    baseTemp = 29.4 + ((seed % 6) - 3) * 0.2;
  } else {
    baseTemp =
      28.4 -
      (prov.elevacion_media_msnm / 100) * 0.45 +
      ((seed % 9) - 4) * 0.15;
  }

  const temperatura_c = Number(baseTemp.toFixed(1));
  const sensacion_termica_c = Number(
    (
      temperatura_c +
      (esCuencaHumedaArrocera || esCosteroEsteOSur ? 2.6 : 1.7)
    ).toFixed(1)
  );

  let baseHumedadSuelo = 68.5;
  if (esSecoNoroesteOSur) {
    baseHumedadSuelo = 46.5 + (seed % 9) * 1.1;
  } else if (esCuencaHumedaArrocera) {
    baseHumedadSuelo = 79.0 + (seed % 8) * 1.1;
  } else if (esMontanaFresca) {
    baseHumedadSuelo = 71.5 + (seed % 7) * 1.0;
  } else if (esCosteroEsteOSur) {
    baseHumedadSuelo = 62.0 + (seed % 8) * 0.9;
  } else {
    baseHumedadSuelo = 66.0 + (seed % 7) * 0.9;
  }
  const humedad_suelo_porcentaje_campo = Number(baseHumedadSuelo.toFixed(1));
  const humedad_relativa_pct = Number(
    Math.min(92, Math.max(52, Math.round(humedad_suelo_porcentaje_campo + 7)))
  );

  let baseEt0 = 3.8;
  if (esSecoNoroesteOSur) {
    baseEt0 = 4.9 + (seed % 5) * 0.15;
  } else if (esMontanaFresca) {
    baseEt0 = 2.9 + (seed % 4) * 0.15;
  } else if (esCosteroEsteOSur) {
    baseEt0 = 4.2 + (seed % 4) * 0.12;
  } else if (esCuencaHumedaArrocera) {
    baseEt0 = 3.5 + (seed % 4) * 0.1;
  }
  const evapotranspiracion_fao_et0_mm = Number(baseEt0.toFixed(1));

  let baseViento = 15.2;
  if (esCosteroEsteOSur) {
    baseViento = 19.5 + (seed % 6) * 0.8;
  } else if (esSecoNoroesteOSur) {
    baseViento = 17.4 + (seed % 5) * 0.7;
  } else if (esMontanaFresca) {
    baseViento = 12.6 + (seed % 5) * 0.6;
  } else {
    baseViento = 14.5 + (seed % 6) * 0.6;
  }
  const velocidad_viento_kmh = Number(baseViento.toFixed(1));
  const rafaga_viento_kmh = Number((velocidad_viento_kmh * 1.42).toFixed(1));

  const deficitFactor = Math.max(
    0.6,
    (100 - humedad_suelo_porcentaje_campo) / 35
  );
  const lamina_recomendada_m3_tarea = Math.round(
    Math.min(38, Math.max(16, 18 + deficitFactor * 9))
  );

  let ventana_riego_optima = '';
  let diagnostico_estres = '';

  if (esSecoNoroesteOSur || humedad_suelo_porcentaje_campo < 55) {
    ventana_riego_optima = `5:30 AM - 7:30 AM y 5:30 PM - 6:30 PM (Aplicar ${lamina_recomendada_m3_tarea} m³/tarea por goteo para compensar ${evapotranspiracion_fao_et0_mm} mm de pérdida de agua)`;
    diagnostico_estres = `Déficit hídrico moderado en ${prov.nombre}. Priorizar riego temprano antes de la radiación máxima.`;
  } else if (esCuencaHumedaArrocera || humedad_suelo_porcentaje_campo >= 78) {
    ventana_riego_optima = `6:30 AM - 8:00 AM (Mantenimiento ligero de ${lamina_recomendada_m3_tarea} m³/tarea; vigilar drenaje parcelario)`;
    diagnostico_estres = `Humedad óptima en capacidad de campo (${humedad_suelo_porcentaje_campo}%). Reducir lámina si se registran lluvias vespertinas.`;
  } else {
    ventana_riego_optima = `6:00 AM - 8:00 AM (Aplicar ${lamina_recomendada_m3_tarea} a ${lamina_recomendada_m3_tarea + 4} m³/tarea en ${prov.cultivos_principales[0] || 'cultivos activos'})`;
    diagnostico_estres = `Balance hídrico favorable en ${prov.nombre} (${prov.region}).`;
  }

  let nivel_alerta: 'Verde' | 'Amarilla' | 'Roja' = 'Verde';
  let fenomeno =
    'Vientos alisios del Este-Noreste con condiciones favorables para labores agrícolas';
  let aviso_oficial = `INDOMET reporta estabilidad atmosférica en ${prov.nombre} (${prov.region}). Condiciones óptimas para manejo de ${prov.cultivos_principales.slice(0, 2).join(' y ')}.`;

  if (esCuencaHumedaArrocera || id === 'la-vega' || id === 'duarte' || id === 'samana') {
    nivel_alerta = 'Amarilla';
    fenomeno = 'Vaguada prefrontal sobre el Cibao y Nordeste con aguaceros locales';
    aviso_oficial = `INDOMET mantiene vigilancia en ${prov.nombre} por nubosidad y chubascos moderados en la tarde. Vigilar drenaje en parcelas de ${prov.cultivos_principales[0] || 'cultivo'}.`;
  } else if (esSecoNoroesteOSur && humedad_suelo_porcentaje_campo < 52) {
    nivel_alerta = 'Amarilla';
    fenomeno = 'Alta radiación solar y tasa elevada de evaporación diaria';
    aviso_oficial = `INDOMET recomienda programar el riego a primera hora de la mañana en ${prov.nombre} para reducir pérdida de agua por evaporación (${evapotranspiracion_fao_et0_mm} mm/día).`;
  }

  return {
    provincia_id: prov.id,
    provincia_nombre: prov.nombre,
    region: prov.region,
    elevacion_msnm: prov.elevacion_media_msnm,
    cultivos_principales: prov.cultivos_principales,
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
      presion_hpa: 1013.0,
      estado_cielo: esCuencaHumedaArrocera
        ? 'Nublado con lluvias dispersas'
        : esSecoNoroesteOSur
        ? 'Despejado y soleado'
        : 'Parcialmente nublado',
    },
    agrometeorologia: {
      temperatura_suelo_0cm_c: Number((temperatura_c - 1.2).toFixed(1)),
      temperatura_suelo_6cm_c: Number((temperatura_c - 2.4).toFixed(1)),
      humedad_volumetrica_suelo_m3_m3: Number((humedad_suelo_porcentaje_campo / 200).toFixed(2)),
      humedad_suelo_porcentaje_campo,
      evapotranspiracion_fao_et0_mm,
      balance_hidrico_mm: Number(((esCuencaHumedaArrocera ? 3.4 : 1.1) - evapotranspiracion_fao_et0_mm).toFixed(1)),
      ventana_riego_optima,
      lamina_recomendada_m3_tarea,
      diagnostico_estres,
    },
    alertas_viento: {
      nivel_alerta: `${nivel_alerta} - ${nivel_alerta === 'Amarilla' ? 'Precaución' : 'Normal'}`,
      color_hex: nivel_alerta === 'Amarilla' ? '#F59E0B' : '#10B981',
      velocidad_sostenida_kmh: velocidad_viento_kmh,
      rafaga_maxima_kmh: rafaga_viento_kmh,
      direccion_grados: 75,
      impacto_agricola:
        velocidad_viento_kmh > 20
          ? `Brisa sostenida en ${prov.nombre}. Evitar aspersiones foliares al mediodía para prevenir deriva.`
          : `Vientos alisios favorables en ${prov.nombre}. Buena aireación foliar sin riesgo de encame.`,
    },
    boletin_indomet: {
      nivel_alerta,
      color_hex: nivel_alerta === 'Amarilla' ? '#F59E0B' : '#10B981',
      fenomeno,
      aviso_oficial,
      fuente: 'INDOMET (Instituto Dominicano de Meteorología)',
    },
    sintesis_don_agro: `${diagnostico_estres} ${ventana_riego_optima}`,
  };
}

function devApiPlugin(): Plugin {
  return {
    name: 'dev-api-plugin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/api/clima/indomet/')) {
          const provId = req.url.split('/api/clima/indomet/')[1]?.split('?')[0] || 'la-vega';
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(buildProvinceTelemetryForApi(provId)));
          return;
        }

        if (req.url && req.url.startsWith('/api/alertas-indomet')) {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              nivel_maximo: 'Amarilla',
              boletin: 'Vigilancia agroclimática INDOMET activa en cuencas del Cibao y Nordeste',
            })
          );
          return;
        }

        if (req.url && req.url.startsWith('/api/agente/consultar') && req.method === 'POST') {
          let bodyStr = '';
          req.on('data', (chunk) => {
            bodyStr += chunk;
          });
          req.on('end', () => {
            try {
              const payload = JSON.parse(bodyStr || '{}');
              const provId = payload.provincia_id || 'la-vega';
              const telem = buildProvinceTelemetryForApi(provId);
              const ctx = payload.system_context || {};
              const provNombre = ctx.provincia_nombre || telem.provincia_nombre;
              const macroRegion = ctx.macro_region || telem.region;
              const elevacion = ctx.elevacion_msnm ?? telem.elevacion_msnm;
              const temp = ctx.temperatura_c ?? telem.condiciones.temperatura_c;
              const humedad =
                ctx.humedad_suelo_pct ??
                telem.agrometeorologia.humedad_suelo_porcentaje_campo;
              const perdida =
                ctx.perdida_agua_mm ??
                telem.agrometeorologia.evapotranspiracion_fao_et0_mm;
              const viento =
                ctx.viento_kmh ?? telem.condiciones.velocidad_viento_kmh;
              const cultivos =
                (Array.isArray(ctx.cultivos_principales) &&
                  ctx.cultivos_principales.join(', ')) ||
                telem.cultivos_principales.join(', ');
              const horario =
                ctx.horario_riego_recomendado ||
                telem.agrometeorologia.ventana_riego_optima;
              const alerta =
                ctx.alerta_indomet || telem.boletin_indomet.nivel_alerta;

              const q = String(payload.mensaje || '').toLowerCase();
              let respuesta = '';
              let dosis = `${telem.agrometeorologia.lamina_recomendada_m3_tarea} m³/tarea (1 Tarea = 628.86 m²)`;

              if (q.includes('caldo') || q.includes('hongo') || q.includes('plaga') || q.includes('dosis')) {
                respuesta = `¡Saludos distinguido productor de **${provNombre}** (${macroRegion}, ${elevacion} msnm)!\n\nAnalizando su telemetría actual (**${temp}°C**, humedad del suelo al **${humedad}%** y alerta **${alerta}** de INDOMET) para sus cultivos de **${cultivos}**:\n• **Manejo Fitosanitario por Tarea (628.86 m²)**: Con una humedad edáfica de ${humedad}% y viento de ${viento} km/h, aplique **1.5 lb de Caldo Bordelés al 1% por tarea** o **200 g de Trichoderma harzianum por tarea** en horas frescas (después de las 5:00 PM).\n• **Precaución con el Viento**: Con ráfagas de ${telem.condiciones.rafaga_viento_kmh} km/h, utilice boquilla de cono lleno a baja presión para evitar deriva.\n• **Riego Sincronizado**: ${horario}.`;
                dosis = `1.5 lb Caldo Bordelés + 200 g Trichoderma / Tarea (628.86 m²)`;
              } else if (q.includes('precio') || q.includes('mercado') || q.includes('mercadom')) {
                respuesta = `¡Claro que sí, compatriota! Para la producción de **${provNombre}** (**${cultivos}**):\n• **Referencia MERCADOM / Hospedaje Yaque**: Los rubros líderes de ${provNombre} (${telem.cultivos_principales[0]}) presentan alta demanda comercial esta semana.\n• **Recomendación de Cosecha y Postcosecha**: Con temperatura actual de **${temp}°C** y pérdida de agua de **${perdida} mm/día**, programe el corte en las primeras horas de la mañana (6:00 AM - 9:00 AM) para conservar turgencia y peso comercial por quintal/ciento.\n• **Hidratación Pre-cosecha**: Mantenga la humedad de campo en torno al ${humedad}% (${horario}).`;
                dosis = `Cosecha matutina recomendada · ${telem.agrometeorologia.lamina_recomendada_m3_tarea} m³/tarea`;
              } else {
                respuesta = `¡Saludos distinguido agricultor! He cruzado en tiempo real el mapa 3D y la estación de **${provNombre}** (${macroRegion} · Elevación: **${elevacion} msnm**):\n\n• **Diagnóstico de Suelo y Clima**: Su terreno registra **${humedad}% de humedad en capacidad de campo**, temperatura de **${temp}°C** (sensación de ${telem.condiciones.sensacion_termica_c}°C), pérdida de agua por evaporación de **${perdida} mm/día** y viento de **${viento} km/h**.\n• **Plan de Riego por Tarea (628.86 m²)**: ${horario}.\n• **Vocación y Cultivos (${cultivos})**: ${telem.boletin_indomet.aviso_oficial}\n• **Nutrición Recomendada**: Aplique **3.5 quintales de Bocashi estabilizado por tarea** alrededor de la zona radicular para conservar la humedad de ${humedad}%.`;
              }

              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  respuesta,
                  dosis_organica_por_tarea: dosis,
                  cruce_clima_iot: `${provNombre} (${elevacion} msnm) · ${temp}°C · Suelo ${humedad}% · ET0 ${perdida} mm`,
                })
              );
            } catch (e) {
              res.statusCode = 400;
              res.end(JSON.stringify({error: 'Payload inválido'}));
            }
          });
          return;
        }

        if (req.url && req.url.startsWith('/api/sensores-iot')) {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify([
              {
                id: 'iot-constanza-1',
                nombre: 'Finca El Valle (Constanza)',
                cultivo: 'Papa / Hortalizas',
                latitud: 18.9084,
                longitud: -70.7441,
                humedad_suelo_pct: 74.5,
                temperatura_suelo_c: 19.8,
                estado: 'normal',
                provincia_nombre: 'La Vega',
              },
              {
                id: 'iot-sanjuan-1',
                nombre: 'Parcela Las Matas (San Juan)',
                cultivo: 'Habichuela Negra',
                latitud: 18.8059,
                longitud: -71.2299,
                humedad_suelo_pct: 52.4,
                temperatura_suelo_c: 26.2,
                estado: 'alerta_riego',
                provincia_nombre: 'San Juan',
              },
              {
                id: 'iot-mao-1',
                nombre: 'Bananera Yaque (Mao)',
                cultivo: 'Banano Orgánico',
                latitud: 19.5519,
                longitud: -71.0781,
                humedad_suelo_pct: 48.7,
                temperatura_suelo_c: 29.8,
                estado: 'alerta_riego',
                provincia_nombre: 'Valverde',
              },
              {
                id: 'iot-bani-1',
                nombre: 'Plantación Don Pedro (Baní)',
                cultivo: 'Mango Mingolo',
                latitud: 18.2796,
                longitud: -70.3318,
                humedad_suelo_pct: 47.6,
                temperatura_suelo_c: 29.4,
                estado: 'alerta_riego',
                provincia_nombre: 'Peravia',
              },
              {
                id: 'iot-duarte-1',
                nombre: 'Arrocería Yuna (San Fco. de Macorís)',
                cultivo: 'Arroz Prosequisa',
                latitud: 19.2975,
                longitud: -70.2528,
                humedad_suelo_pct: 84.5,
                temperatura_suelo_c: 25.4,
                estado: 'normal',
                provincia_nombre: 'Duarte',
              },
            ])
          );
          return;
        }

        if (req.url && req.url.startsWith('/api/capas/radar-precipitacion')) {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              celdas: [
                {
                  id: 'celda-vega-constanza',
                  nombre: 'La Vega y Valle de Constanza',
                  lat: 19.04,
                  lng: -70.62,
                  intensidad_mm_h: 14.8,
                  radio_km: 26,
                },
                {
                  id: 'celda-duarte-yuna',
                  nombre: 'Duarte y Cuenca del Bajo Yuna',
                  lat: 19.28,
                  lng: -70.18,
                  intensidad_mm_h: 16.4,
                  radio_km: 25,
                },
                {
                  id: 'celda-samana',
                  nombre: 'Bahía de Samaná y Nordeste',
                  lat: 19.2056,
                  lng: -69.3369,
                  intensidad_mm_h: 18.5,
                  radio_km: 26,
                },
                {
                  id: 'celda-santo-domingo',
                  nombre: 'Litoral Sur / Santo Domingo',
                  lat: 18.4861,
                  lng: -69.9312,
                  intensidad_mm_h: 4.5,
                  radio_km: 18,
                },
              ],
            })
          );
          return;
        }

        if (req.url && req.url.startsWith('/api/capas/ndvi-humedad')) {
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              puntos: [
                {lat: 18.9084, lng: -70.7441, humedad_suelo_pct: 85},
                {lat: 18.8059, lng: -71.2299, humedad_suelo_pct: 52},
                {lat: 19.5519, lng: -71.0781, humedad_suelo_pct: 48},
                {lat: 18.2796, lng: -70.3318, humedad_suelo_pct: 47},
                {lat: 19.2975, lng: -70.2528, humedad_suelo_pct: 88},
                {lat: 19.4517, lng: -70.697, humedad_suelo_pct: 72},
              ],
            })
          );
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), devApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
