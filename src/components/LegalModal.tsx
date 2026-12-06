import React, { useEffect } from "react";
import {
  ShieldCheck,
  FileText,
  X,
  Lock,
  Bot,
  Database,
  MapPin,
  Landmark,
  CloudSun,
  Scale,
} from "lucide-react";

export type LegalDocumentType = "privacy" | "terms";

export interface LegalModalProps {
  isOpen: boolean;
  type: LegalDocumentType | null;
  brandName?: string;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  type,
  brandName = "AgroInteligencia RD",
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !type) return null;

  const isPrivacy = type === "privacy";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div
        className="bg-[#0F1420] border border-zinc-800 rounded-2xl max-w-2xl w-full shadow-2xl text-zinc-200 flex flex-col max-h-[88vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera del Modal Legal */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-zinc-800 bg-[#090A0F]/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              {isPrivacy ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <FileText className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2
                id="legal-modal-title"
                className="text-base sm:text-lg font-bold text-white tracking-tight"
              >
                {isPrivacy ? "Política de Privacidad" : "Términos de Uso"}
              </h2>
              <p className="text-xs text-zinc-400">
                {brandName} · Inteligencia Geoespacial 3D y Finanzas Rurales · Vigente en 2026
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-[#161D2E] hover:bg-zinc-800 border border-zinc-700/80 text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Cerrar</span>
          </button>
        </div>

        {/* Contenido con Scroll Interno Adaptado a AgroInteligencia RD */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm text-zinc-300 leading-relaxed">
          {isPrivacy ? (
            <>
              <div className="bg-[#161D2E]/80 border border-zinc-800 rounded-xl p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs uppercase tracking-wider">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Protección de Datos del Productor y Soberanía de Finca</span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  En <strong>{brandName}</strong> protegemos la confidencialidad
                  de la información productiva, geoespacial y financiera de los
                  agricultores, técnicos y agroempresas de la República
                  Dominicana. Los datos ingresados en las calculadoras y en el
                  mapa 3D pertenecen exclusivamente al productor.
                </p>
              </div>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                  1. Coordenadas GPS, Trazabilidad de Parcelas (EUDR) y Cartografía 3D
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300">
                  Los polígonos de parcelas trazados sobre el mapa satelital 3D,
                  las coordenadas WGS84, el cálculo de superficie en Tareas
                  Dominicanas (1 tarea = 628.86 m²) o Hectáreas, y la validación
                  de cumplimiento de no deforestación (EUDR / SINAP) se procesan
                  localmente en su sesión para generar su Certificado GeoJSON o
                  PDF. No compartimos ni comercializamos la ubicación de sus
                  terrenos con terceros.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-amber-400 shrink-0" />
                  2. Datos Financieros, Agro-Score RD y Documentos Bancarios / AGRODOSA
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300">
                  La información utilizada en la Suite Agronómica y Financiera
                  (estructura de costos por tarea, proyecciones de ingresos,
                  tablas de amortización al corte, calificación{" "}
                  <strong>Agro-Score RD 300–850 pts</strong>, Perfil Técnico de
                  Finca para el Banco Agrícola y Pre-Notificaciones de Siniestro
                  AGRODOSA) se procesa directamente en el navegador del usuario
                  mediante generación local de PDF. Ningún expediente crediticio
                  es enviado automáticamente a entidades financieras sin la
                  acción directa del productor.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Bot className="w-4 h-4 text-emerald-400 shrink-0" />
                  3. Consultas al Asistente Agronómico Don AgroRD (IA)
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300">
                  Las preguntas técnicas enviadas al asistente{" "}
                  <strong>Don AgroRD (IA)</strong> incluyen únicamente el
                  contexto agroclimático de la provincia seleccionada (tipo de
                  suelo, temperatura, humedad, ET₀ y cultivo de referencia) para
                  brindar recomendaciones agronómicas precisas. No se requiere
                  ni se almacena identificación personal o fiscal para utilizar
                  el asistente.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-sky-400 shrink-0" />
                  4. Bitácora de Campo Offline (localStorage) y Telemetría Técnica Rural
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300">
                  Para garantizar la operación continua en zonas rurales con
                  conectividad móvil intermitente (2G/3G/4G), la aplicación
                  utiliza el almacenamiento local del dispositivo (
                  <code className="text-emerald-300 font-mono">localStorage</code>
                  ) para guardar su Bitácora de Campo, configuración de capas 3D
                  y catálogos de precios de Merca Santo Domingo. Asimismo, se
                  registra telemetría técnica anónima (estado de red y
                  rendimiento WebGL mediante Sentry) exclusivamente para
                  prevenir fallos en dispositivos móviles de gama baja.
                </p>
              </section>
            </>
          ) : (
            <>
              <div className="bg-[#161D2E]/80 border border-zinc-800 rounded-xl p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs uppercase tracking-wider">
                  <Scale className="w-3.5 h-3.5" />
                  <span>Condiciones de Uso de la Plataforma AgTech y FinTech Rural</span>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Al utilizar <strong>{brandName}</strong>, sus visores
                  geoespaciales 3D, calculadoras agronómicas y simuladores
                  financieros, el usuario acepta los siguientes términos
                  diseñados para el sector agropecuario de la República
                  Dominicana.
                </p>
              </div>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  1. Carácter Técnico-Referencial de Dosis NPK, Riego y Recomendaciones IA
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300">
                  Los cálculos de fertilización (NPK en quintales o kilogramos
                  por Tarea Dominicana), requerimientos hídricos basados en
                  evapotranspiración FAO Penman-Monteith (ET₀), calendarios
                  fenológicos y sugerencias de <strong>Don AgroRD (IA)</strong>{" "}
                  constituyen herramientas de apoyo a la toma de decisiones.
                  Antes de aplicar agroquímicos o esquemas de fertilización a
                  escala comercial, el productor debe contrastar los resultados
                  con un análisis físico-químico de suelo de laboratorio y el
                  criterio de un ingeniero agrónomo colegiado.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <CloudSun className="w-4 h-4 text-sky-400 shrink-0" />
                  2. Monitoreo Agroclimático, Alertas INDOMET y Vedas Fitosanitarias
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300">
                  Los modelos microclimáticos provinciales, el Visor Volumétrico
                  3D de Riesgo Climático (escenarios El Niño / La Niña) y el
                  monitor de ciclones y vaguadas integran parámetros históricos
                  y telemetría en tiempo real. No obstante, ante eventos
                  hidrometeorológicos extremos o alertas fitosanitarias (como
                  periodos de veda de Mosca Blanca), el productor debe acatar
                  siempre los boletines oficiales del{" "}
                  <strong>INDOMET</strong>, el{" "}
                  <strong>COE</strong> y las resoluciones del{" "}
                  <strong>Ministerio de Agricultura</strong>.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-amber-400 shrink-0" />
                  3. Simulaciones de Crédito (BAGRICOLA), Seguros (AGRODOSA) y Precios Merca SD
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300">
                  Las proyecciones de rentabilidad basadas en precios de
                  referencia de Merca Santo Domingo y mercados internacionales
                  (ICE NY / USDA), así como el puntaje{" "}
                  <strong>Agro-Score RD (300–850 pts)</strong>, las tablas de
                  amortización con período de gracia y los reportes PDF
                  generados por la plataforma, son instrumentos técnicos de
                  respaldo y pre-evaluación. No representan una aprobación
                  crediticia vinculante por parte del Banco Agrícola de la
                  República Dominicana (BAGRICOLA), la banca privada ni una
                  póliza emitida por AGRODOSA.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                  4. Exactitud Cartográfica y Delimitación de Parcelas
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300">
                  La delimitación de polígonos sobre el mapa 3D y el certificado
                  de pre-validación ambiental EUDR tienen validez técnica para
                  trazabilidad agroexportadora y gestión de finca, pero no
                  sustituyen una mensura catastral oficial ni un título de
                  propiedad emitido por la Jurisdicción Inmobiliaria de la
                  República Dominicana.
                </p>
              </section>
            </>
          )}
        </div>

        {/* Pie del Modal Legal */}
        <div className="px-6 py-3.5 border-t border-zinc-800 bg-[#090A0F]/80 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs transition-colors cursor-pointer"
          >
            ✕ Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

export default LegalModal;
