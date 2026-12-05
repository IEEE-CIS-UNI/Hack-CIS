import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AVISO_GENERAL, GENERAL_POR_REVELAR, iniciales, JURADO_GENERAL, JURADO_TRACKS, type Jurado } from "@/lib/jurados";
import s from "./Jurados.module.css";

/* eslint-disable @next/next/no-img-element */
function Tarjeta({ j }: { j: Jurado }) {
  return (
    <article className={s.card}>
      {j.linkedin && <a className={s.enlace} href={j.linkedin} target="_blank" rel="noopener" aria-label={`LinkedIn de ${j.nombre}`} />}
      <div className={s.figura}>
        {j.foto ? <img src={j.foto} alt={`Foto de ${j.nombre}`} loading="lazy" /> : <div className={s.ini} aria-hidden>{iniciales(j.nombre)}</div>}
      </div>
      <div className={s.info}>
        {j.track && <span className={s.tag}>Jurado · {j.track}</span>}
        <h4 className={s.nombre}>{j.nombre}</h4>
        <p className={s.cargo}>{j.cargo} <b>· {j.empresa}</b></p>
        {j.linkedin && <span className={s.li} aria-hidden>LinkedIn ↗</span>}
        {j.logo && <img className={s.logo} src={j.logo} alt={j.empresa} loading="lazy" style={j.logoAlto ? { height: j.logoAlto * 0.75 } : undefined} />}
      </div>
    </article>
  );
}

function PorRevelar() {
  return <div className={`${s.card} ${s.oculto}`} aria-label="Jurado por anunciar"><div className={s.figura}><span>?</span></div></div>;
}

/** Las dos filas del jurado. En la portada van con el enlace a /jurados; en /jurados, con lo que hace cada uno. */
export function JuradoFilas({ conRol = false }: { conRol?: boolean }) {
  return (
    <>
      <div className={s.fila}>
        <h3>Jurado de los tracks</h3>
        {conRol && <p className={s.rol}>Uno por empresa sponsor. Su equipo eligió a los <b>5 finalistas</b> de cada track y, en la Gran Final, ellos <b>definen al ganador</b> de su track.</p>}
        <div className={s.grid}>{JURADO_TRACKS.map((j) => <Tarjeta key={j.nombre} j={j} />)}</div>
      </div>
      <div className={s.fila}>
        <h3>Jurado general · Gran Final</h3>
        {conRol && <p className={s.rol}>Acompaña al jurado de cada track en la evaluación de los pitches de los <b>15 finalistas</b>, el sábado 5 de diciembre en el Auditorio FIEE-UNI.</p>}
        <div className={`${s.grid} ${s.centrado}`}>
          {JURADO_GENERAL.map((j) => <Tarjeta key={j.nombre} j={j} />)}
          {Array.from({ length: GENERAL_POR_REVELAR }, (_, i) => <PorRevelar key={i} />)}
        </div>
        {AVISO_GENERAL && <p className={s.rol} style={{ marginTop: 14, textAlign: "center", marginInline: "auto" }}>{AVISO_GENERAL}</p>}
      </div>
    </>
  );
}

/** Portada: la sala oscura se ilumina y presenta al jurado. */
export default function Jurados() {
  return (
    <section id="jurado" className="pad film" style={{ "--fondo": "#030208" } as React.CSSProperties}>
      <div className="letterbox t" aria-hidden />
      <div className="letterbox b" aria-hidden />
      <div className="wrap" style={{ paddingTop: 34, paddingBottom: 30 }}>
        <p className="kick">Se encienden las luces · HACK[CIS] UNI 2026 presenta</p>
        <h2 className="bk soon" style={{ wordSpacing: "-.5em" }}>El jurado</h2>
        <p className="film-note">Quienes deciden qué equipos se llevan los premios de The Agentic Era.</p>
        <JuradoFilas />
        <Link href="/jurados" className={s.mas}>Conoce al jurado <ArrowRight aria-hidden size={14} /></Link>
      </div>
    </section>
  );
}
