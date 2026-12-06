"use client";

/** Hoja del certificado de participación (A4 horizontal, 1123×793 px). Se dibuja en pantalla y se imprime tal cual. */

import { useLayoutEffect, useRef, useState } from "react";
import s from "./Certificado.module.css";

export type Cert = { codigo: string; nombre: string; equipo: string; track: string; finalista: boolean; tipo?: "participacion" | "puesto" | "organizador"; puesto?: number | null };

const PUESTOS: Record<number, { titulo: string; ordinal: string }> = {
  1: { titulo: "Primer puesto", ordinal: "primer" },
  2: { titulo: "Segundo puesto", ordinal: "segundo" },
  3: { titulo: "Tercer puesto", ordinal: "tercer" },
};

/** Firmas del certificado. Las imágenes de las firmas NO están en el repo: viven en la tabla certificado_firmas y llegan con la respuesta de /api/certificado. */
export const FIRMAS: { clave: string; nombre: string; cargo: string; alto?: number }[] = [
  { clave: "brenda", nombre: "Brenda Antara", cargo: "Presidenta de IEEE CIS UNI" },
  { clave: "alexandra", nombre: "Alexandra Cornejo", cargo: "Vicepresidenta de DSC UNI", alto: 78 },
];

const TRACKS: Record<string, { nombre: string; sponsor: string; logo: string }> = {
  energia: { nombre: "Energía", sponsor: "Zeia", logo: "zeia-blanco.png" },
  cloud: { nombre: "Educación", sponsor: "Manantial", logo: "manantial.png" },
  fintech: { nombre: "Fintech", sponsor: "Millennium", logo: "millennium-blanco.png" },
};
const frac = (x: number) => x - Math.floor(x);
const ESTRELLAS = Array.from({ length: 120 }, (_, i) => ({ l: frac(i * 0.618034) * 100, t: frac(i * 0.754877 + 0.2) * 100, d: 1 + (i % 3), o: 0.25 + (i % 5) * 0.12 }));

export default function CertificadoHoja({ c, firmas }: { c: Cert; firmas?: Record<string, string> }) {
  const t = TRACKS[c.track] ?? TRACKS.energia;
  const org = c.tipo === "organizador";
  const pu = c.tipo === "puesto" && c.puesto ? PUESTOS[c.puesto] : null;
  // El nombre se achica hasta caber en una línea (617 px de ancho útil).
  const nom = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState(76);
  useLayoutEffect(() => {
    const e = nom.current;
    if (!e) return;
    let t = 76;
    e.style.fontSize = `${t}px`;
    while (e.scrollWidth > 600 && t > 30) { t -= 2; e.style.fontSize = `${t}px`; }
    setTam(t);
  }, [c.nombre, org]);
  return (
    <div className={`${s.hoja} ${pu && c.puesto ? s[`p${c.puesto}`] : ""} ${s.flip} ${org ? s.izq : ""}`}>
      {(pu || org) && <i className={s.marco} aria-hidden />}
      <div className={pu || org ? s.cont : s.plano}>
      <div className={s.est} aria-hidden>{ESTRELLAS.map((e, i) => <i key={i} style={{ left: `${e.l}%`, top: `${e.t}%`, width: e.d, height: e.d, opacity: e.o }} />)}</div>
      <div className={s.gigante} aria-hidden>{org ? "" : "AGENTIC\nERA"}</div>
      <i className={`${s.aro} ${s.aroB}`} /><i className={s.aro} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.robot} src="/certificado/robot.png" alt="" />
      <div className={s.org}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logos/ieee-cis-uni.webp" alt="IEEE CIS UNI" /><span /><img className={s.d} src="/logos/dsc-uni.webp" alt="DSC UNI" />
      </div>
      <p className={s.ev}>{org ? "EQUIPO ORGANIZADOR · GRAN FINAL" : pu ? `TRACK ${t.nombre.toUpperCase()} · GRAN FINAL` : "HACK[CIS] UNI 2026 · GRAN FINAL"}</p>
      <p className={s.t1}>{org ? "Certificado a la" : "Certificado de"}</p>
      <p className={`${s.t2} ${org ? s.largo : pu ? s.chico : ""}`}>{org ? "Organización" : pu ? pu.titulo : "Participación"}</p>
      <p className={s.se}>Se otorga a</p>
      <div ref={nom} className={s.nom} style={{ fontSize: tam }} role="heading" aria-level={2}>{c.nombre}</div>
      <p className={s.txt} style={{ top: 386 + tam + 13 + 28 }}>
        {org ? (
          <>por haber hecho posible <b>HACK[CIS] UNI 2026</b>, la hackathon de inteligencia artificial agéntica <b>The&nbsp;Agentic&nbsp;Era</b>, y por su entrega como parte del equipo organizador de <b>IEEE&nbsp;CIS&nbsp;UNI</b> y <b>DSC&nbsp;UNI</b>.</>
        ) : pu ? (
          <>por obtener el <b>{pu.ordinal} puesto</b> del track <b>{t.nombre}</b> como integrante del equipo <b>{c.equipo}</b> en la hackathon de inteligencia artificial agéntica <b>The Agentic Era</b>, con el reto de <b>{t.sponsor}</b>.</>
        ) : (
          <>por construir <b>{c.equipo}</b> en la hackathon de inteligencia artificial agéntica <b>The Agentic Era</b>
          {c.finalista ? ", llegar a la Gran Final y presentar su proyecto ante el jurado" : " y entregar su proyecto"}, en el track <b>{t.nombre}</b> con el reto de <b>{t.sponsor}</b>.</>
        )}
      </p>
      <div className={s.firmas}>
        {FIRMAS.map((f) => (
          <div key={f.nombre} className={s.firma}>
            <div className={s.hueco}>{/* eslint-disable-next-line @next/next/no-img-element */}{firmas?.[f.clave] && <img style={f.alto ? { maxHeight: f.alto } : undefined} src={firmas[f.clave]} alt={`Firma de ${f.nombre}`} />}</div>
            <div className={s.raya} /><b>{f.nombre}</b><span>{f.cargo}</span>
          </div>
        ))}
      </div>
      {!org && <div className={s.sp}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.w} src="/logos/ravn.svg" alt="RAVN" /><img src={`/logos/${t.logo}`} alt={t.sponsor} style={{ height: c.track === "fintech" ? 32 : 21 }} />
      </div>}
      <div className={s.cod}>Certificado N°<b>{c.codigo}</b>Verifícalo en hackcis.lat/verificar</div>
      <div className={s.dato}>Lima · Auditorio FIEE-UNI<b>5 DE DICIEMBRE DE 2026</b></div>
      </div>
    </div>
  );
}
