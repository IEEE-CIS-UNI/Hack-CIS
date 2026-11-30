"use client";

/**
 * /consultas (supabase/050 y 055): canal privado entre cada equipo y los responsables de su track. La base decide
 * quién ve qué. Se actualiza sola cada 20 segundos sin borrar lo que se esté escribiendo.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, LogIn, LogOut, Send } from "lucide-react";
import { navegador } from "@/lib/supabase";
import s from "./Consultas.module.css";

type Mensaje = { id: number; de: "equipo" | "track" | "organizacion"; autor: string; texto: string; creado: string };
type Consulta = { id: number; titulo: string; equipo: string; track: string; creado: string; resuelta?: string | null; espera: "respuesta" | "equipo"; mensajes: Mensaje[] };
type Datos = { rol: "organizacion" | "responsable" | "lider" | "integrante" | "sin_equipo"; equipo?: string | null; track?: string | null; puede_crear?: boolean; consultas: Consulta[] };

const ERRORES: Record<string, string> = {
  solo_lider: "Solo la persona líder del equipo puede abrir una consulta.", sin_track: "Primero elijan su track.", sin_equipo: "Primero necesitas un equipo.",
  titulo_invalido: "El título debe tener entre 4 y 120 caracteres.", texto_invalido: "El mensaje está muy corto o pasa de 2000 caracteres.",
  demasiadas: "Llegaron al límite por ahora. Pueden seguir la conversación en una consulta abierta; las consultas nuevas son 5 por día.",no_existe: "Esa consulta ya se marcó como resuelta.",
};
const motivo = (m: string) => { const k = Object.keys(ERRORES).find((x) => m.includes(x)); return k ? ERRORES[k] : "No pudimos completar la acción. Inténtalo de nuevo."; };
const hora = (t: string) => new Date(t).toLocaleString("es-PE", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Lima" });

export default function Consultas() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [estado, setEstado] = useState<"cargando" | "entrar" | "listo" | "error">("cargando");
  const [correo, setCorreo] = useState(""); const [clave, setClave] = useState("");
  const [titulo, setTitulo] = useState(""); const [texto, setTexto] = useState("");
  const [respuestas, setRespuestas] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState(""); const [ocupado, setOcupado] = useState("");
  const [verResueltas, setVerResueltas] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const { data } = await navegador().auth.getSession();
      if (!data.session) { setEstado("entrar"); return; }
      const r = await navegador().rpc("consultas_ver");
      if (r.error) { setEstado((e) => (e === "listo" ? e : "error")); return; }
      setDatos(r.data as Datos); setEstado("listo");
    } catch { setEstado((e) => (e === "listo" ? e : "error")); }
  }, []);

  useEffect(() => {
    // Consulta al abrir la página; los estados se fijan cuando responde la base.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
    const t = setInterval(() => { if (!document.hidden) cargar(); }, 20000);
    return () => clearInterval(t);
  }, [cargar]);

  async function entrar(ev: React.FormEvent) {
    ev.preventDefault(); setOcupado("entrar"); setMsg("");
    const { error } = await navegador().auth.signInWithPassword({ email: correo.trim(), password: clave });
    setOcupado("");
    if (error) { setMsg("Correo o contraseña incorrectos."); return; }
    setClave(""); window.dispatchEvent(new Event("hackcis:sesion")); await cargar();
  }

  async function accion(clave_: string, fn: string, args: Record<string, unknown>, alTerminar?: () => void) {
    setOcupado(clave_); setMsg("");
    const { error } = await navegador().rpc(fn, args);
    setOcupado("");
    if (error) setMsg(motivo(error.message)); else alTerminar?.();
    await cargar();
  }

  if (estado === "cargando") return <p className="rg-help" style={{ display: "flex", gap: 10, alignItems: "center" }}><Loader2 className="size-5 animate-spin" aria-hidden /> Cargando…</p>;
  if (estado === "error") return <div className="box" style={{ marginTop: 26 }}><p className="rg-msg err">No pudimos cargar las consultas.</p><div className="rg-actions"><button type="button" className="more solid" onClick={cargar}>Reintentar</button></div></div>;

  if (estado === "entrar" || !datos) {
    return (
      <>
        <div className="box" style={{ marginTop: 26 }}>
          <p className="box-h">Participantes</p>
          <p className="rg-help" style={{ marginTop: 0 }}>Inicia sesión con tu cuenta y vuelve a esta página.</p>
          <div className="rg-actions"><Link href="/mi-inscripcion" className="more solid"><LogIn aria-hidden size={14} /> Iniciar sesión</Link></div>
        </div>
        <form className="box" style={{ marginTop: 18 }} onSubmit={entrar}>
          <p className="box-h">Responsables de track y organización</p>
          <div className={s.campos}>
            <input className="rg-input" type="email" required placeholder="usuario" aria-label="Usuario" value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="username" />
            <input className="rg-input" type="password" required placeholder="contraseña" aria-label="Contraseña" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" />
          </div>
          <div className="rg-actions"><button type="submit" className="more solid" disabled={ocupado === "entrar"}>Entrar</button></div>
          {msg && <p className="rg-msg err">{msg}</p>}
        </form>
      </>
    );
  }

  const atiende = datos.rol === "responsable" || datos.rol === "organizacion";
  const delEquipo = datos.rol === "lider" || datos.rol === "integrante";
  const escribe = atiende || delEquipo;
  const org = datos.rol === "organizacion";
  const abiertas = datos.consultas.filter((c) => !c.resuelta);
  const resueltas = datos.consultas.filter((c) => c.resuelta);
  const pendientes = abiertas.filter((c) => c.espera === "respuesta").length;
  const visibles = org && verResueltas ? resueltas : abiertas;
  const lista = atiende ? [...visibles].sort((a, b) => Number(b.espera === "respuesta") - Number(a.espera === "respuesta")) : visibles;
  const tracks = [...new Set(datos.consultas.map((c) => c.track))].sort();

  return (
    <div className={s.col}>
      {atiende && (
        <div className={s.cabecera}>
          <p className="rg-help" style={{ margin: 0 }}><b>{datos.rol === "organizacion" ? "Organización · todos los tracks" : `Responsable · track ${datos.track}`}</b><br />{abiertas.length} abiertas · {pendientes} esperan respuesta. La lista se actualiza sola.</p>
          <button type="button" className="more" onClick={async () => { await navegador().auth.signOut(); window.dispatchEvent(new Event("hackcis:sesion")); setDatos(null); setEstado("entrar"); }}><LogOut aria-hidden size={14} /> Salir</button>
        </div>
      )}

      {org && (
        <div className="box">
          <p className="box-h">Seguimiento por track</p>
          {tracks.length === 0 && <p className="rg-help" style={{ marginTop: 0 }}>Todavía no hay consultas.</p>}
          <ul className={s.resumen}>
            {tracks.map((t) => (
              <li key={t}><b>{t}</b><span>{abiertas.filter((c) => c.track === t && c.espera === "respuesta").length} sin responder · {abiertas.filter((c) => c.track === t && c.espera === "equipo").length} respondidas · {resueltas.filter((c) => c.track === t).length} resueltas</span></li>
            ))}
          </ul>
          <div className="rg-actions"><button type="button" className="more" onClick={() => setVerResueltas((v) => !v)}>{verResueltas ? `Ver abiertas (${abiertas.length})` : `Ver resueltas (${resueltas.length})`}</button></div>
        </div>
      )}

      {datos.rol === "sin_equipo" && <div className="box"><p className="rg-help" style={{ marginTop: 0 }}>Las consultas son por equipo. Primero arma o únete a uno.</p><div className="rg-actions"><Link href="/equipos" className="more solid">Ir a equipos</Link></div></div>}
      {delEquipo && !datos.puede_crear && <div className="box"><p className="rg-help" style={{ marginTop: 0 }}>Para consultar a los responsables, su equipo necesita tener un track.</p><div className="rg-actions"><Link href="/equipos/mi-equipo" className="more solid">Ir a mi equipo</Link></div></div>}
      {delEquipo && datos.puede_crear && <p className="rg-help">Consultas de <b>{datos.equipo}</b>. Cualquier integrante puede preguntar. <b>Pónganse de acuerdo antes de enviar</b> y junten sus dudas, para que puedan resolvérselas todas. Pueden abrir hasta 5 consultas por día y, mientras no esté resuelta, seguir la conversación en el mismo hilo.</p>}

      {datos.puede_crear && (
        <form className="box" onSubmit={(e) => { e.preventDefault(); accion("crear", "consulta_crear", { p_titulo: titulo, p_texto: texto }, () => { setTitulo(""); setTexto(""); setMsg("Consulta enviada. La respuesta aparecerá aquí."); }); }}>
          <p className="box-h">Nueva consulta · {datos.track}</p>
          <p className="rg-help" style={{ marginTop: 0, fontSize: ".9rem" }}>Solo la ven tu equipo, los responsables de tu track y la organización.</p>
          <div className={s.campos}>
            <input className="rg-input" required maxLength={120} placeholder="En una línea, ¿qué necesitas?" aria-label="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
            <textarea className="rg-input" required rows={4} maxLength={2000} placeholder="Junten aquí las dudas del equipo, con el detalle" aria-label="Detalle" value={texto} onChange={(e) => setTexto(e.target.value)} />
          </div>
          <div className="rg-actions"><button type="submit" className="more solid" disabled={ocupado === "crear"}><Send aria-hidden size={14} /> Enviar consulta</button></div>
        </form>
      )}

      {msg && <p className="rg-msg" role="status">{msg}</p>}
      {lista.length === 0 && datos.rol !== "sin_equipo" && <div className={s.vacio}>{org && verResueltas ? "Todavía no hay consultas resueltas." : "No hay consultas abiertas."}</div>}

      {lista.map((c) => (
        <article key={c.id} className={`box ${c.espera === "respuesta" && !c.resuelta ? s.pendiente : ""}`}>
          <p className={s.meta}>{atiende ? `${c.equipo} · ${c.track} · ` : ""}{c.resuelta ? `Resuelta · ${hora(c.resuelta)}` : c.espera === "respuesta" ? "Esperando respuesta" : "Respondida"}</p>
          <h2 className={s.titulo}>{c.titulo}</h2>
          <ul className={s.hilo}>
            {c.mensajes.map((m) => (
              <li key={m.id} className={m.de === "equipo" ? "" : s.equipoTrack}>
                <b>{m.autor}</b> <small>{hora(m.creado)}</small>
                <p>{m.texto}</p>
              </li>
            ))}
          </ul>
          {escribe && !c.resuelta && (
            <>
              <textarea className="rg-input" rows={3} maxLength={2000} placeholder={atiende ? "Escribe la respuesta" : "Escribe un mensaje"} aria-label={`Responder a ${c.titulo}`} value={respuestas[c.id] ?? ""} onChange={(e) => setRespuestas((r) => ({ ...r, [c.id]: e.target.value }))} />
              <div className="rg-actions">
                <button type="button" className="more solid" disabled={ocupado === `r${c.id}` || (respuestas[c.id] ?? "").trim().length < 2} onClick={() => accion(`r${c.id}`, "consulta_responder", { p_id: c.id, p_texto: respuestas[c.id] }, () => setRespuestas((r) => ({ ...r, [c.id]: "" })))}><Send aria-hidden size={14} /> Responder</button>
                <button type="button" className="more" disabled={ocupado === `x${c.id}`} onClick={() => { if (window.confirm("¿Marcar como resuelta? Dejará de verse para el equipo y los responsables.")) accion(`x${c.id}`, "consulta_resolver", { p_id: c.id }); }}><Check aria-hidden size={14} /> Resuelta</button>
              </div>
            </>
          )}
        </article>
      ))}
    </div>
  );
}
