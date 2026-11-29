import type { Metadata } from "next";
import Revision from "@/components/Revision";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "Revisión de proyectos · HACK[CIS] UNI 2026",
  description: "Panel de jurados, revisores y organización.",
  robots: { index: false, follow: false },
};

export default function RevisionPage() {
  return (
    <PageShell wide>
      <p className="pg-kick">Jurados y organización</p>
      <h1 className="pg-title">Revisión de <span className="lav">proyectos</span></h1>
      <Revision />
    </PageShell>
  );
}
