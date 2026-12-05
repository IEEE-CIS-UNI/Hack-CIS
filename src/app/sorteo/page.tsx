import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import Sorteo from "@/components/Sorteo";

export const metadata: Metadata = {
  title: "Sorteo en vivo · HACK[CIS] UNI 2026",
  description: "Sorteo en vivo de la Gran Final de HACK[CIS] UNI 2026 para quienes completan su pasaporte de stands.",
  robots: { index: false },
};

export default function SorteoPage() {
  return (
    <PageShell wide>
      <p className="pg-kick">Gran Final</p>
      <h1 className="pg-title">Sorteo <span className="lav">en vivo</span></h1>
      <Sorteo />
    </PageShell>
  );
}
