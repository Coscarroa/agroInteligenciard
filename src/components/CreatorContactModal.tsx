import React, { useState, useEffect } from "react";
import {
  Sparkles,
  X,
  MapPin,
  Briefcase,
  Mail,
  Copy,
  Check,
  Send,
} from "lucide-react";

export interface CreatorContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ModalLanguage = "ES" | "EN";

const MODAL_CONTENT: Record<
  ModalLanguage,
  {
    headerBadge: string;
    professionalTitle: string;
    location: string;
    availability: string;
    summary: string;
    specialtiesTitle: string;
    linkedinCta: string;
    copyBtn: string;
    copiedBtn: string;
    sendEmailBtn: string;
    closeAriaLabel: string;
  }
> = {
  ES: {
    headerBadge: "CREADOR Y ARQUITECTO DEL PROYECTO",
    professionalTitle:
      "Analista Senior de Sistemas de Negocio | Gestión de Requerimientos y Mejora de Procesos",
    location: "Pennsylvania, United States",
    availability: "Open to Remote & Hybrid Opportunities in the US",
    summary:
      "Analista Senior de Sistemas de Negocio con más de 10 años de experiencia conectando necesidades estratégicas con soluciones tecnológicas mediante análisis de sistemas, documentación de requerimientos, automatización de procesos y visualización de datos. Aplicando su experiencia en estructurar información compleja y transformarla en herramientas prácticas, diseñó y desarrolló esta plataforma digital interactiva.",
    specialtiesTitle: "ESPECIALIDADES CLAVE",
    linkedinCta: "Conectar en LinkedIn",
    copyBtn: "Copiar Correo",
    copiedBtn: "¡Copiado! ✓",
    sendEmailBtn: "Enviar Email",
    closeAriaLabel: "Cerrar modal de contacto",
  },
  EN: {
    headerBadge: "PROJECT CREATOR & ARCHITECT",
    professionalTitle:
      "Senior Business Systems Analyst | Requirements Management & Process Improvement",
    location: "Pennsylvania, United States",
    availability: "Open to Remote & Hybrid Opportunities in the US",
    summary:
      "Senior Business Systems Analyst with over 10 years of experience connecting strategic business needs with technological solutions through systems analysis, requirements documentation, process automation, and data visualization. Applying his expertise in structuring complex information and transforming it into practical tools, he designed and developed this interactive digital platform.",
    specialtiesTitle: "KEY SPECIALTIES",
    linkedinCta: "Connect on LinkedIn",
    copyBtn: "Copy Email",
    copiedBtn: "Copied! ✓",
    sendEmailBtn: "Send Email",
    closeAriaLabel: "Close contact modal",
  },
};

const SPECIALTIES_LIST: string[] = [
  "Systems Analysis",
  "Requirements Management",
  "Process Improvement",
  "SQL & Power BI",
  "SharePoint / M365",
  "Agile / Azure DevOps",
  "Bilingual (EN/ES)",
];

const CREATOR_EMAIL = "cesil.roa@gmail.com";
const CREATOR_LINKEDIN = "https://www.linkedin.com/in/cesilroa/";

export const CreatorContactModal: React.FC<CreatorContactModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [language, setLanguage] = useState<ModalLanguage>("ES");
  const [copied, setCopied] = useState<boolean>(false);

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

  if (!isOpen) return null;

  const content = MODAL_CONTENT[language];

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CREATOR_EMAIL);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = CREATOR_EMAIL;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="creator-contact-title"
    >
      <div
        className="bg-[#0F1420] border border-zinc-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Barra Superior (Header) */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800/80 pb-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-bold tracking-wider text-amber-400 uppercase">
              {content.headerBadge}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Selector de idioma funcional EN | ES */}
            <div
              className="inline-flex items-center rounded-lg bg-[#141B2B] border border-zinc-800 p-0.5 text-xs font-bold"
              role="group"
              aria-label="Selector de idioma"
            >
              <button
                type="button"
                onClick={() => setLanguage("EN")}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  language === "EN"
                    ? "bg-amber-400 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                EN
              </button>
              <span className="text-zinc-700 px-0.5 select-none">|</span>
              <button
                type="button"
                onClick={() => setLanguage("ES")}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  language === "ES"
                    ? "bg-amber-400 text-zinc-950"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                ES
              </button>
            </div>

            {/* Botón circular de cierre ✕ */}
            <button
              type="button"
              onClick={onClose}
              aria-label={content.closeAriaLabel}
              className="w-8 h-8 rounded-full bg-[#161D2E] hover:bg-zinc-800 border border-zinc-700/80 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2. Cabecera de Perfil */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          {/* Avatar con iniciales CR */}
          <div className="w-16 h-16 rounded-full bg-[#111827] border-2 border-amber-400 flex items-center justify-center shrink-0">
            <span className="font-serif text-2xl font-bold text-amber-400">
              CR
            </span>
          </div>

          <div className="space-y-1.5 min-w-0">
            <h2
              id="creator-contact-title"
              className="text-2xl font-extrabold text-white"
            >
              Cesil Roa
            </h2>

            <p className="text-amber-400/90 text-sm font-medium leading-snug">
              {content.professionalTitle}
            </p>

            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{content.location}</span>
            </div>

            {/* Badge de Disponibilidad */}
            <div className="pt-1">
              <span className="inline-flex items-center gap-2 bg-emerald-950/60 border border-emerald-500/30 text-emerald-400 text-xs px-3 py-1 rounded-full">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-pulse shrink-0" />
                <span>{content.availability}</span>
              </span>
            </div>
          </div>
        </div>

        {/* 3. Tarjeta de Resumen Profesional */}
        <div className="bg-[#161D2E]/80 border border-zinc-800/90 rounded-xl p-4 text-sm text-zinc-300 leading-relaxed">
          {content.summary}
        </div>

        {/* 4. Sección "ESPECIALIDADES CLAVE" */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Briefcase className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="text-xs font-bold tracking-wider text-zinc-400 uppercase">
              {content.specialtiesTitle}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {SPECIALTIES_LIST.map((specialty) => (
              <span
                key={specialty}
                className="bg-[#182032] border border-zinc-700/80 text-zinc-200 text-xs px-3 py-1.5 rounded-lg"
              >
                {specialty}
              </span>
            ))}
          </div>
        </div>

        {/* 5. Botón Principal de LinkedIn */}
        <a
          href={CREATOR_LINKEDIN}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full bg-[#0A66C2] hover:bg-[#004182] text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors"
        >
          <svg
            className="w-4 h-4 fill-current shrink-0"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
          </svg>
          <span>{content.linkedinCta}</span>
        </a>

        {/* 6. Barra Inferior de Correo Electrónico (El modal termina exactamente aquí) */}
        <div className="bg-[#141B2B] border border-zinc-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Mail className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-sm text-zinc-200 font-medium truncate">
              {CREATOR_EMAIL}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyEmail}
              className="px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-zinc-800 border border-zinc-700/80 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">{content.copiedBtn}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{content.copyBtn}</span>
                </>
              )}
            </button>

            <a
              href={`mailto:${CREATOR_EMAIL}`}
              className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{content.sendEmailBtn}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreatorContactModal;
