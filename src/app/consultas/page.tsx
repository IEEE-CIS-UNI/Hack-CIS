import type { Metadata } from "next";
import Consultas from "@/components/Consultas";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "Consultas privadas · HACK[CIS] UNI 2026",
  description: "Canal privado entre cada equipo y los responsables de su track.",
  robots: { index: false, follow: false },
};

export default function ConsultasPage() {
  return (
    <PageShell>
      <p className="pg-kick">Equipos y responsables de track</p>
      <h1 className="pg-title">Consultas <span className="lav">privadas</span></h1>
      <Consultas />
    </PageShell>
  );
}
