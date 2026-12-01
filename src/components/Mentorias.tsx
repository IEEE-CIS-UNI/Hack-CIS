"use client";

/**
 * /mentorias (supabase/054): galería de mentores. La base decide si entrega el enlace para agendar: solo a quien está
 * inscrito en la hackathon con su sesión iniciada.
 */
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Loader2, LogIn } from "lucide-react";
import { navegador } from "@/lib/supabase";
import s from "./Mentorias.module.css";

const ENFOQUES = {
  diseno: ["Diseño UI/UX", "#ff8fd8"], vibecoding: ["Vibecoding", "#4de3ff"], ia: ["Nuevas tecnologías e IA", "#b69cff"],
  tecnica: ["Parte técnica", "#8ef0b8"], pitch: ["Pitch y negocio", "#ffb37a"],
} as const;
type Enfoque = keyof typeof ENFOQUES;
type Mentor = {
  nombre: string; cargo: string | null; enfoque: Enfoque; titulo: string; bio: string | null; horario: string | null;
  minutos: number | null; linkedin: string | null; foto: string | null; enlace: string | null; pronto?: boolean;
};
type Datos = { puede_agendar: boolean; con_sesion: boolean; abierto: boolean; mentores: Mentor[] };

/**
 * Mentores escritos aquí en vez de en la tabla `mentores`. Se suman a los de la base (si alguno se carga luego allí con
 * el mismo nombre, manda el de la base) y el enlace para agendar sigue la misma regla: solo se muestra a quien puede
 * agendar y mientras las reservas están abiertas. Ojo: al estar en el código, el enlace viaja en el JS de la página.
 */
const L_V = (h: string) => ["Lun", "Mar", "Mié", "Jue", "Vie"].map((d) => `${d} ${h}`).join(" · ");
const MENTORES_FIJOS: Mentor[] = [
  {
    nombre: "Anthony Cueva", cargo: "Founder in Stealth", enfoque: "tecnica", titulo: "Technical & Pitch advice",
    bio: "Construye herramientas de IA que ayudan a equipos de construcción a detectar sobrecostos a tiempo. Ingeniero civil que pasó al software. Corre maratones, ama los libros de Asimov y disfruta hablar de startups.",
    horario: L_V("10:00 a. m.–7:00 p. m."), minutos: 15, linkedin: "https://www.linkedin.com/in/cuevaio/", foto: null,
    enlace: "https://cal.com/cuevaio/15min",
  },
  {
    nombre: "Javier Blanco", cargo: "Cloud DevOps Engineer · Manantial Tecnológico", enfoque: "pitch",
    titulo: "Presenta tu idea sin morir en el intento", bio: null, horario: null, minutos: null,
    linkedin: "https://pe.linkedin.com/in/javier-esmith-blanco-chuquizuta", foto: null,
    enlace: "https://calendar.app.google/PhsnaxXScajbJ17m6",
  },
];

const iniciales = (n: string) => n.split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

/** «Lun 7:00–8:30 a. m. y 10:15 p. m. · Mar …» → un día por fila, con sus bloques. */
const porDia = (horario: string) => horario.split(" · ").map((parte) => {
  const x = parte.trim().match(/^((?:Lun|Mar|Mié|Jue|Vie|Sáb|Dom)(?: \d{1,2})?),? (.+)$/);
  return x ? { dia: x[1], bloques: x[2].split(" y ") } : { dia: "", bloques: [parte.trim()] };
});

const IconoLinkedin = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
    <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zm1.78 13.02H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
  </svg>
);

/** Como la card para compartir: foto que se disuelve y nombre grande. Al tocarla gira y atrás está el detalle. */
function Card({ m }: { m: Mentor }) {
  const [vuelta, setVuelta] = useState(false);
  const [nombre, ...resto] = m.nombre.split(" ");
  return (
    <article className={s.item} style={{ "--tone": ENFOQUES[m.enfoque][1] } as CSSProperties}>
      <div className={`${s.giro} ${vuelta ? s.vuelta : ""}`}>
        <button type="button" className={s.frente} onClick={() => setVuelta(true)} inert={vuelta} aria-label={`Ver más de ${m.nombre}`}>
          <span className={s.foto}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {m.foto ? <img src={m.foto} alt="" loading="lazy" /> : <span aria-hidden>{iniciales(m.nombre)}</span>}
          </span>
          <span className={s.marca}>HACK<i>[CIS]</i><small>UNI 2026</small></span>
          <span className={s.datos}>
            <span className={s.rol}>Mentor</span>
            <span className={s.nombre}>{nombre}<em>{resto.join(" ")}</em></span>
            {m.cargo && <span className={s.cargo}>{m.cargo}</span>}
            <span className={s.enfoque}>{m.titulo}</span>
            <span className={s.toca}>Toca para ver más <i aria-hidden><ArrowRight size={14} /></i></span>
          </span>
        </button>
        {/* toda la cara de atrás devuelve la card; el botón de abajo hace lo mismo con teclado */}
        <div className={s.dorso} inert={!vuelta} onClick={() => setVuelta(false)}>
          <p className={s.rol}>Mentor · {m.nombre}</p>
          <h2 className={s.titulo}>{m.titulo}</h2>
          {m.bio && <p className={s.bio}>{m.bio}</p>}
          {m.horario && (
            <dl className={s.horario}>
              {porDia(m.horario).map((d, k) => <div key={k}><dt>{d.dia}</dt><dd>{d.bloques.map((b) => <span key={b}>{b}</span>)}</dd></div>)}
            </dl>
          )}
          {m.minutos && <p className={s.minutos}>Sesiones de {m.minutos} minutos</p>}
          <button type="button" className={`${s.toca} ${s.atras}`}><i aria-hidden><ArrowLeft size={14} /></i> Toca para volver</button>
        </div>
      </div>
      <div className={s.pie}>
        {m.pronto ? <span className={s.pronto}>Pronto</span> : m.enlace
          ?<a className="more solid" href={m.enlace} target="_blank" rel="noopener noreferrer">Agendar <ArrowUpRight aria-hidden size={15} /></a>
          : <button type="button" className="more" onClick={() => setVuelta((v) => !v)}>{vuelta ? "Volver" : "Ver horarios"}</button>}
        {m.linkedin && <a className={s.linkedin} href={m.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`LinkedIn de ${m.nombre}`}><IconoLinkedin /></a>}
      </div>
    </article>
  );
}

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

  const fijos = MENTORES_FIJOS.filter((f) => !datos.mentores.some((m) => m.nombre === f.nombre))
    .map((f) => ({ ...f, enlace: datos.puede_agendar && datos.abierto ? f.enlace : null }));
  const mentores = [...datos.mentores, ...fijos];
  const usados = (Object.keys(ENFOQUES) as Enfoque[]).filter((e) => mentores.some((m) => m.enfoque === e));
  const visibles = mentores.filter((m) => !filtro || m.enfoque === filtro);

  return (
    <div className={s.col}>
      <p className={s.intro}>Sesiones de 15 a 30 minutos, según cada mentor. Reserven <b>una por equipo con cada mentor</b>, para que alcance para todos.</p>
      {!datos.abierto ? <p className={s.aviso}>Las reservas cerraron el miércoles 2 a las 12:00 m.</p>
        : !datos.puede_agendar && mentores.length > 0 && (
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
      {mentores.length === 0 ? <p className={s.vacio}>Muy pronto publicamos aquí a las mentoras y los mentores.</p> : (
        <div className={s.rejilla}>
          {visibles.map((m) => <Card key={m.nombre} m={m} />)}
        </div>
      )}
    </div>
  );
}
