"use client";

/**
 * /mentorias (supabase/054): galería de mentores. La base decide si entrega el enlace para agendar: solo a quien está
 * inscrito en la hackathon con su sesión iniciada.
 */
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Loader2, LogIn } from "lucide-react";
import { navegador } from "@/lib/supabase";
import s from "./Mentorias.module.css";

const ENFOQUES = {
  diseno: ["Diseño UI/UX", "#ff8fd8"], vibecoding: ["Vibecoding", "#4de3ff"], ia: ["Nuevas tecnologías e IA", "#b69cff"],
  tecnica: ["Parte técnica", "#8ef0b8"], pitch: ["Pitch y negocio", "#ffb37a"],
} as const;
type Enfoque = keyof typeof ENFOQUES;
type Mentor = {
  nombre: string; cargo: string | null; enfoque: Enfoque; titulo: string; bio: string | null; horario: string | null;
  minutos: number | null; linkedin: string | null; foto: string | null; enlace: string | null;
};
type Datos = { puede_agendar: boolean; con_sesion: boolean; abierto: boolean; mentores: Mentor[] };

const iniciales = (n: string) => n.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export default function Mentorias() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState(false);
  const [filtro, setFiltro] = useState<Enfoque | "">("");

  const cargar = useCallback(async () => {
    try {
      const r = await navegador().rpc("mentores_ver");
      if (r.error) { setError(true); return; }
      setDatos(r.data as Datos); setError(false);
    } catch { setError(true); }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [cargar]);

  if (error && !datos) return <div className="box" style={{ marginTop: 26 }}><p className="rg-msg err">No pudimos cargar las mentorías.</p><div className="rg-actions"><button type="button" className="more solid" onClick={cargar}>Reintentar</button></div></div>;
  if (!datos) return <p className="rg-help" style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 24 }}><Loader2 className="size-5 animate-spin" aria-hidden /> Cargando…</p>;

  const usados = (Object.keys(ENFOQUES) as Enfoque[]).filter((e) => datos.mentores.some((m) => m.enfoque === e));
  const visibles = datos.mentores.filter((m) => !filtro || m.enfoque === filtro);

  return (
    <div className={s.col}>
      <p className={s.intro}>Sesiones de 15 a 30 minutos, según cada mentor. Reserven <b>una por equipo con cada mentor</b>, para que alcance para todos.</p>
      {!datos.abierto ? <p className={s.aviso}>Las reservas cerraron el miércoles 2 a las 12:00 m.</p>
        : !datos.puede_agendar && datos.mentores.length > 0 && (
          <div className={s.aviso}>
            <p>{datos.con_sesion ? "Para agendar necesitas una inscripción con cupo en la hackathon." : "Inicia sesión con tu cuenta para ver los botones de reserva."}</p>
            {!datos.con_sesion && <Link href="/mi-inscripcion" className="more solid"><LogIn aria-hidden size={14} /> Iniciar sesión</Link>}
          </div>
        )}
      {usados.length > 1 && (
        <div className={s.filtros}>
          <button type="button" aria-pressed={filtro === ""} onClick={() => setFiltro("")}>Todos</button>
          {usados.map((e) => <button key={e} type="button" aria-pressed={filtro === e} onClick={() => setFiltro(e)}>{ENFOQUES[e][0]}</button>)}
        </div>
      )}
      {datos.mentores.length === 0 ? <p className={s.vacio}>Muy pronto publicamos aquí a las mentoras y los mentores.</p> : (
        <div className={s.rejilla}>
          {visibles.map((m) => (
            <article key={m.nombre} className={s.card} style={{ "--tone": ENFOQUES[m.enfoque][1] } as CSSProperties}>
              <div className={s.foto}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {m.foto ? <img src={m.foto} alt="" width={112} height={112} loading="lazy" /> : <span aria-hidden>{iniciales(m.nombre)}</span>}
              </div>
              <p className={s.enfoque}>{ENFOQUES[m.enfoque][0]}</p>
              <h2>{m.nombre}</h2>
              {m.cargo && <p className={s.cargo}>{m.cargo}</p>}
              <p className={s.titulo}>{m.titulo}</p>
              {m.bio && <p className={s.bio}>{m.bio}</p>}
              {m.horario && <p className={s.horario}><CalendarDays aria-hidden size={13} /> {m.horario}{m.minutos ? ` · ${m.minutos} min` : ""}</p>}
              <div className={s.pie}>
                {m.enlace && <a className="more solid" href={m.enlace} target="_blank" rel="noopener noreferrer">Agendar <ArrowUpRight aria-hidden size={15} /></a>}
                {m.linkedin && <a className={s.linkedin} href={m.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
