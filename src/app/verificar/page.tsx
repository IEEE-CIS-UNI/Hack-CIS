import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import Verificar from "@/components/Verificar";

export const metadata: Metadata = {
  title: "Verificar certificado · HACK[CIS] UNI 2026",
  description: "Escribe el código de un certificado de la Gran Final de HACK[CIS] UNI 2026 para comprobar que es auténtico.",
  robots: { index: false },
};

export default async function VerificarPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  return (
    <PageShell>
      <Verificar inicial={c ?? ""} />
    </PageShell>
  );
}
