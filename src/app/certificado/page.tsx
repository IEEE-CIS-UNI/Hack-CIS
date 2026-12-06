import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import Certificado from "@/components/Certificado";

export const metadata: Metadata = {
  title: "Tu certificado · HACK[CIS] UNI 2026",
  description: "Descarga tu certificado de participación de la Gran Final de HACK[CIS] UNI 2026 con tu DNI.",
  robots: { index: false },
};

export default function CertificadoPage() {
  return (
    <PageShell>
      <Certificado />
    </PageShell>
  );
}
