import React, { useState } from "react";
import { Sprout, ShieldCheck, FileText, UserCheck } from "lucide-react";
import { CreatorContactModal } from "./CreatorContactModal";
import { LegalModal, LegalDocumentType } from "./LegalModal";

export interface FooterProps {
  brandName?: string;
  className?: string;
}

export const Footer: React.FC<FooterProps> = ({
  brandName = "AgroInteligencia RD",
  className = "",
}) => {
  const [activeLegalModal, setActiveLegalModal] =
    useState<LegalDocumentType | null>(null);
  const [isCreatorModalOpen, setIsCreatorModalOpen] = useState<boolean>(false);

  const currentYear = Math.max(2026, new Date().getFullYear());

  const handleOpenPrivacy = () => {
    setIsCreatorModalOpen(false);
    setActiveLegalModal("privacy");
  };

  const handleOpenTerms = () => {
    setIsCreatorModalOpen(false);
    setActiveLegalModal("terms");
  };

  const handleOpenContact = () => {
    setActiveLegalModal(null);
    setIsCreatorModalOpen(true);
  };

  return (
    <>
      <footer
        className={`w-full bg-[#090A0F] border-t border-zinc-800/80 text-zinc-400 px-4 sm:px-6 lg:px-8 pt-3.5 pb-24 md:pb-8 ${className}`}
      >
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
          {/* Izquierda: Logo / nombre de la app + derechos reservados dinámicos */}
          <div className="flex items-center gap-2 text-center md:text-left">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 shrink-0">
              <Sprout className="w-3 h-3" />
            </span>
            <p className="text-zinc-400">
              © {currentYear}{" "}
              <strong className="text-zinc-200 font-semibold">
                {brandName}
              </strong>
              . Todos los derechos reservados.
            </p>
          </div>

          {/* Centro / Derecha: Enlaces interactivos a los modales legales y de contacto */}
          <nav
            aria-label="Enlaces legales y contacto del creador"
            className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5"
          >
            <button
              type="button"
              onClick={handleOpenPrivacy}
              className="text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-500" />
              <span>Política de Privacidad</span>
            </button>

            <span className="text-zinc-700 select-none" aria-hidden="true">
              |
            </span>

            <button
              type="button"
              onClick={handleOpenTerms}
              className="text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-zinc-500" />
              <span>Términos de Uso</span>
            </button>

            <span className="text-zinc-700 select-none" aria-hidden="true">
              |
            </span>

            <button
              type="button"
              onClick={handleOpenContact}
              className="text-amber-400 hover:text-amber-300 font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Contacto</span>
            </button>
          </nav>
        </div>
      </footer>

      {/* Modal de Política de Privacidad y Términos de Uso */}
      <LegalModal
        isOpen={activeLegalModal !== null}
        type={activeLegalModal}
        brandName={brandName}
        onClose={() => setActiveLegalModal(null)}
      />

      {/* Modal de Contacto: Creador y Arquitecto del Proyecto (Cesil Roa) */}
      <CreatorContactModal
        isOpen={isCreatorModalOpen}
        onClose={() => setIsCreatorModalOpen(false)}
      />
    </>
  );
};

export default Footer;
