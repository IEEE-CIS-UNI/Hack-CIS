import type { Metadata } from "next";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import Ranking, { type PistaRanking } from "@/components/Ranking";
import StarField from "@/components/StarField";

export const metadata: Metadata = {
  title: "Ranking · HACK[CIS] UNI 2026",
  description: "Podio de la Gran Final de HACK[CIS] UNI 2026: puntajes finales de los equipos de cada track.",
};

/** Resultados de la Gran Final (hojas de los jurados, 5/12/2026). Puntaje total de los tres criterios.
 *  poses: archivos de /public/ranking para el 1.º, 2.º y 3.º (frames del robot de los videos en pantalla verde). */
const PISTAS: PistaRanking[] = [
  {
    nombre: "Energía",
    max: 250,
    poses: ["celebra", "pulgar", "dedo"],
    equipos: [
      { nombre: "iwi", puntos: 220.5 },
      { nombre: "Gurús Mágicos", puntos: 208.5 },
      { nombre: "Software Factory", puntos: 172.5 },
      { nombre: "FisiOps", puntos: 170.5 },
      { nombre: "Full Gemini", puntos: 163 },
    ],
  },
  {
    nombre: "Educación",
    max: 250,
    poses: ["celebra", "saluda", "senala"],
    equipos: [
      { nombre: "Tecmasters IA", puntos: 229 },
      { nombre: "Kipu Labs", puntos: 200 },
      { nombre: "ProblemIA", puntos: 163 },
    ],
  },
  {
    nombre: "Fintech",
    max: 250,
    poses: ["celebra", "pulgar", "dedo"],
    equipos: [
      { nombre: "4for", puntos: 240 },
      { nombre: "AI Toque", puntos: 204 },
      { nombre: "Los Prompteros", puntos: 195 },
      { nombre: "The Clauders", puntos: 166 },
      { nombre: "El problema siempre fue el punto y coma", puntos: 161 },
    ],
  },
];

export default function RankingPage() {
  return (
    <>
      <StarField />
      <div className="nebula" aria-hidden />
      <Nav />
      <main className="px-4 pt-28 pb-20 sm:px-10">
        <div className="mx-auto w-full max-w-4xl">
          <p className="hud text-lavender">Gran Final · 5 de diciembre</p>
          <h1 className="display mt-3 text-[clamp(2.4rem,8vw,5rem)]">
            El <span className="text-lavender">podio</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-mist/85">
            Así quedaron los equipos de HACK[CIS] UNI 2026 · The Agentic Era. Puntaje total de los tres
            jurados. Felicitaciones a todos los finalistas.
          </p>
          <p className="mt-6 max-w-2xl rounded-xl border border-lavender/40 bg-lavender/10 px-4 py-3 text-sm text-mist">
            <strong className="text-white">Aviso:</strong> en las imágenes que compartimos antes hay errores de tipeo en
            algunos nombres de equipos. Los nombres de esta página son los correctos.
          </p>
          <Ranking pistas={PISTAS} />
        </div>
      </main>
      <Footer />
    </>
  );
}
