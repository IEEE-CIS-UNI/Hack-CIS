import type { Metadata } from "next";
import { JuradoFilas } from "@/components/Jurados";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "Jurado · HACK[CIS] UNI 2026",
  description: "El jurado de HACK[CIS] UNI 2026: el de cada track, de Zeia, Manantial y Millennium, y el jurado general de la Gran Final.",
};

export default function JuradosPage() {
  return (
    <PageShell wide>
      <p className="pg-kick">Gran Final · sábado 5 de diciembre · Auditorio FIEE-UNI</p>
      <h1 className="pg-title">El <span className="lav">jurado</span></h1>
      <JuradoFilas conRol />
    </PageShell>
  );
}
