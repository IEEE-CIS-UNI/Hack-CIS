import { forwardRef } from "react";
import s from "./RankingPoster.module.css";

export type Equipo = { nombre: string; puntos: number };
export type PistaRanking = { nombre: string; max: number; equipos: Equipo[]; poses: [string, string, string] };
export type Formato = "feed" | "historia";

export const MEDIDAS: Record<Formato, { w: number; h: number; etiqueta: string }> = {
  feed: { w: 1080, h: 1350, etiqueta: "Feed 4:5" },
  historia: { w: 1080, h: 1920, etiqueta: "Historia 9:16" },
};

const ORDEN = [1, 0, 2];

/** Póster para redes de un track. Tamaños en px fijos: solo se usa para exportar. */
const RankingPoster = forwardRef<HTMLDivElement, { p: PistaRanking; formato: Formato }>(function RankingPoster({ p, formato }, ref) {
  const { w, h } = MEDIDAS[formato];
  const historia = formato === "historia";
  const top = p.equipos.slice(0, 3);
  const resto = p.equipos.slice(3);
  const barraMax = historia ? 600 : 290; // alto de la barra del puntaje más alto
  const barraMin = historia ? 260 : 150;
  const robot = (i: number) => (i === 0 ? (historia ? 400 : 280) : historia ? 310 : 200);
  return (
    <div ref={ref} className={s.poster} style={{ width: w, height: h }}>
      <div className={s.fondo} />
      <div className={s.estrellas} />
      <div className={s.contenido}>
        <div className={s.top}>
          <div className={s.logo}>
            HACK<b>[CIS]</b>
            <small>UNI 2026</small>
          </div>
          <div className={s.fecha}>
            Gran Final
            <br />
            5 de diciembre
          </div>
        </div>
        <div className={s.titulo}>
          <div className={s.tag}>Track</div>
          <div className={s.track}>{p.nombre}</div>
        </div>
        <div className={s.podio}>
          {ORDEN.map((idx) => {
            const e = top[idx];
            if (!e) return <div key={idx} />;
            const frac = Math.min(1, Math.max(0, (e.puntos - 120) / (p.max - 120)));
            const alto = Math.round(barraMin + frac * (barraMax - barraMin));
            return (
              <div key={e.nombre} className={`${s.col} ${idx === 0 ? s.first : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/ranking/${p.poses[idx]}.webp`} alt="" className={s.robot} width={robot(idx)} loading="eager" />
                <div className={s.nombre}>{e.nombre}</div>
                <div className={s.barra} style={{ height: alto }}>
                  <div className={s.num}>{idx + 1}</div>
                  <div className={s.pts}>{e.puntos} PTS</div>
                </div>
              </div>
            );
          })}
        </div>
        {resto.length > 0 && (
          <div className={s.resto}>
            {resto.map((e, i) => (
              <div key={e.nombre} className={s.fila}>
                <span className={s.n}>{i + 4}.º</span>
                <div className={s.carril}>
                  <div className={s.relleno} style={{ width: `${(e.puntos / p.max) * 100}%` }} />
                  <span>{e.nombre}</span>
                </div>
                <span className={s.v}>{e.puntos}</span>
              </div>
            ))}
          </div>
        )}
        <div className={s.pie}>
          <span>The Agentic Era</span>
          <span>IEEE CIS UNI · DSC UNI</span>
        </div>
      </div>
    </div>
  );
});

export default RankingPoster;
