"use client";

import { Check, FileText, Image as Icono, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import s from "./Ranking.module.css";
import RankingPoster, { MEDIDAS, type Formato, type PistaRanking } from "./RankingPoster";

export type { PistaRanking };

/** Cuenta de 0 al puntaje cuando el track entra en pantalla. Sin JS el número final ya está en el HTML. */
function Cuenta({ hasta, on }: { hasta: number; on: boolean }) {
  const [v, setV] = useState(hasta);
  useEffect(() => {
    if (!on) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t0 = performance.now();
    let id = 0;
    const paso = (t: number) => {
      const p = Math.min(1, (t - t0) / 1600);
      setV(hasta * (1 - Math.pow(1 - p, 3)));
      if (p < 1) id = requestAnimationFrame(paso);
    };
    setV(0);
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [on, hasta]);
  const f = Number.isInteger(hasta) ? Math.round(v).toString() : v.toFixed(1);
  return <>{f}</>;
}

const ORDEN = [1, 0, 2]; // 2.º, 1.º, 3.º (el primero va al centro)
const slug = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Accion = string | null; // "png-energia", "pdf-todo", …

export default function Ranking({ pistas }: { pistas: PistaRanking[] }) {
  const [formato, setFormato] = useState<Formato>("feed");
  const [haciendo, setHaciendo] = useState<Accion>(null);
  const [hecho, setHecho] = useState<Accion>(null);
  const [fallo, setFallo] = useState(false);
  const posters = useRef<Record<string, HTMLDivElement | null>>({});

  /** Pasa un póster a PNG. El primer intento calienta fuentes e imágenes; el segundo es el bueno. */
  const aPng = async (nombre: string) => {
    const el = posters.current[nombre];
    if (!el) throw new Error("sin poster");
    const { toPng } = await import("html-to-image");
    await document.fonts.ready;
    const { w, h } = MEDIDAS[formato];
    const o = { width: w, height: h, pixelRatio: 1, cacheBust: true, backgroundColor: "#08030f" };
    await toPng(el, o);
    return toPng(el, o);
  };
  const bajar = (url: string, archivo: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = archivo;
    a.click();
  };
  const correr = async (id: string, fn: () => Promise<void>) => {
    if (haciendo) return;
    setHaciendo(id);
    setFallo(false);
    setHecho(null);
    try {
      await fn();
      setHecho(id);
      setTimeout(() => setHecho(null), 3500);
    } catch {
      setFallo(true);
    } finally {
      setHaciendo(null);
    }
  };
  const archivo = (nombre: string, ext: string) => `ranking-hackcis-uni-2026-${slug(nombre)}-${formato}.${ext}`;

  const imagen = (p: PistaRanking) => correr(`png-${p.nombre}`, async () => bajar(await aPng(p.nombre), archivo(p.nombre, "png")));
  const imagenes = () =>
    correr("png-todo", async () => {
      for (const p of pistas) {
        bajar(await aPng(p.nombre), archivo(p.nombre, "png"));
        await new Promise((r) => setTimeout(r, 400)); // el navegador bloquea descargas pegadas
      }
    });
  const pdf = () =>
    correr("pdf-todo", async () => {
      const { jsPDF } = await import("jspdf");
      const { w, h } = MEDIDAS[formato];
      const doc = new jsPDF({ orientation: "portrait", unit: "px", format: [w, h], compress: true, hotfixes: ["px_scaling"] });
      for (let i = 0; i < pistas.length; i++) {
        if (i > 0) doc.addPage([w, h], "portrait");
        doc.addImage(await aPng(pistas[i].nombre), "PNG", 0, 0, w, h, undefined, "FAST");
      }
      doc.save(`ranking-hackcis-uni-2026-${formato}.pdf`);
    });

  const icono = (id: string, Normal: typeof Icono) =>
    haciendo === id ? <Loader2 className={s.gira} size={18} aria-hidden /> : hecho === id ? <Check size={18} aria-hidden /> : <Normal size={18} aria-hidden />;

  return (
    <>
      <div className={s.barraAcciones}>
        <div className={s.formato} role="group" aria-label="Formato de exportación">
          {(Object.keys(MEDIDAS) as Formato[]).map((f) => (
            <button key={f} type="button" aria-pressed={formato === f} className={formato === f ? s.activo : ""} onClick={() => setFormato(f)}>
              {MEDIDAS[f].etiqueta}
            </button>
          ))}
        </div>
        <div className={s.exportar}>
          <button type="button" className={s.boton} onClick={imagenes} disabled={!!haciendo}>
            {icono("png-todo", Icono)}
            <span>{haciendo === "png-todo" ? "Preparando…" : hecho === "png-todo" ? "¡Listo!" : "Las 3 imágenes"}</span>
          </button>
          <button type="button" className={`${s.boton} ${s.primario}`} onClick={pdf} disabled={!!haciendo}>
            {icono("pdf-todo", FileText)}
            <span>{haciendo === "pdf-todo" ? "Preparando…" : hecho === "pdf-todo" ? "¡Descargado!" : "PDF completo"}</span>
          </button>
        </div>
      </div>
      {fallo && <p className={s.error}>No se pudo preparar la descarga. Prueba de nuevo o desde otro navegador.</p>}

      {pistas.map((p) => (
        <Pista key={p.nombre} p={p} accion={() => imagen(p)} icono={icono(`png-${p.nombre}`, Icono)} estado={haciendo === `png-${p.nombre}` ? "hace" : hecho === `png-${p.nombre}` ? "listo" : ""} bloqueado={!!haciendo} />
      ))}

      {/* Pósters para exportar: fuera de pantalla, mismo contenido que la página. */}
      <div className={s.fuera} aria-hidden>
        {pistas.map((p) => (
          <RankingPoster key={`${p.nombre}-${formato}`} ref={(el) => { posters.current[p.nombre] = el; }} p={p} formato={formato} />
        ))}
      </div>
    </>
  );
}

function Pista({ p, accion, icono, estado, bloqueado }: { p: PistaRanking; accion: () => void; icono: React.ReactNode; estado: string; bloqueado: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const top = p.equipos.slice(0, 3);
  const resto = p.equipos.slice(3);
  return (
    <section ref={ref} className={`${s.track} ${on ? s.on : ""}`}>
      <div className={s.head}>
        <div>
          <span className="hud text-lavender">Track</span>
          <h2 className="display mt-1 text-[clamp(2rem,6vw,3.2rem)]">{p.nombre}</h2>
        </div>
        <button type="button" className={s.mini} onClick={accion} disabled={bloqueado} aria-label={`Descargar imagen del track ${p.nombre}`}>
          {icono}
          <span>{estado === "hace" ? "Preparando…" : estado === "listo" ? "¡Listo!" : "Imagen"}</span>
        </button>
      </div>

      <div className={s.podio}>
        {ORDEN.map((idx) => {
          const e = top[idx];
          if (!e) return <div key={idx} />;
          // Altura: exagera las diferencias (base 120 pts) para que el podio se note.
          const alto = 6 + Math.max(0, (e.puntos - 120) / (p.max - 120)) * 12;
          return (
            <div key={e.nombre} className={`${s.col} ${idx === 0 ? s.first : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/ranking/${p.poses[idx]}.webp`}
                alt=""
                className={s.robot}
                style={{ ["--rd" as string]: `${0.9 + idx * 0.15}s` }}
                loading="lazy"
                decoding="async"
              />
              <p className={s.nombre}>{e.nombre}</p>
              <div className={s.hueco} style={{ ["--h" as string]: `${alto.toFixed(2)}rem` }}>
                <div className={s.barra} style={{ ["--bd" as string]: `${0.15 + idx * 0.12}s` }}>
                  <span className={s.puesto}>{idx + 1}</span>
                  <span className={s.pts}>
                    <Cuenta hasta={e.puntos} on={on} /> PTS
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {resto.length > 0 && (
        <div className={s.resto}>
          {resto.map((e, i) => (
            <div key={e.nombre} className={s.fila}>
              <span className={`hud ${s.n}`}>{i + 4}.º</span>
              <div className={s.carril}>
                <div className={s.relleno} style={{ ["--w" as string]: `${(e.puntos / p.max) * 100}%` }} />
                <span>{e.nombre}</span>
              </div>
              <span className={`hud ${s.valor}`}>{e.puntos}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
