import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import Pasaporte from "@/components/Pasaporte";

export const metadata: Metadata = {
  title: "Pasaporte de stands · HACK[CIS] UNI 2026",
  description: "Tu pasaporte de la Gran Final: escanea el QR de cada stand, junta todos los sellos y entra al sorteo final.",
  robots: { index: false },
};

export default function PasaportePage() {
  return (
    <PageShell>
      <Pasaporte />
    </PageShell>
  );
}
