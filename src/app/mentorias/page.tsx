import type { Metadata } from "next";
import Mentorias from "@/components/Mentorias";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "Mentorías · HACK[CIS] UNI 2026",
  description: "Agenda una sesión corta con las mentoras y los mentores de la hackathon.",
};

export default function MentoriasPage() {
  return (
    <PageShell wide>
      <p className="pg-kick">Hasta el miércoles 2 de diciembre, 12:00 m.</p>
      <h1 className="pg-title">Mentorías <span className="lav">1 a 1</span></h1>
      <Mentorias />
    </PageShell>
  );
}
