"use client";

/**
 * /revision (supabase/053): jurados de track, revisores internos y organización. La base decide quién ve y puede qué.
 * No se actualiza sola mientras se escribe: hay un botón para volver a cargar.
 */
import { useCallback, useEffect, useState } from "react";
import { Loader2, LogOut, RefreshCw } from "lucide-react";
import { navegador } from "@/lib/supabase";
import s from "./Revision.module.css";

const CRITERIOS = [
  ["reto", "Problema y reto del track", 20],
  ["prototipo", "Prototipo funcionando", 25],
  ["agentes", "Uso de agentes de IA", 20],
  ["viabilidad", "Viabilidad técnica y de negocio", 20],
  ["presentacion", "Presentación de la entrega", 15],
] as const;
type Clave = (typeof CRITERIOS)[number][0];

type Nota = Record<Clave, number> & { comentario: string };
type Resultado = { n: number; total: number | null; falta_tercero: boolean; prototipo?: number; viabilidad?: number };
type Asignado = { email: string; nombre: string; rol: "jurado" | "interno"; conflicto: boolean; total: number | null; comentario: string | null };
type Equipo = {
  id: string; nombre: string; track: string; repo: string | null; video: string | null; laminas: string | null; idea: string | null;
  demo: string | null; demo_usuario: string | null; demo_clave: string | null; integrantes: { nombre: string; universidad: string | null }[] | null;
  elegido: boolean; conflicto: boolean; mio: Nota | null; resultado: Resultado | null; asignados: Asignado[] | null;
};
type Cuenta = { email: string; nombre: string; rol: "jurado" | "interno"; track: string | null; asignados: number; puntuados: number };
type Datos = {
  rol: "organizacion" | "jurado" | "interno"; nombre: string; track: string | null; abre: string; abierta: boolean;
  tracks: { slug: string; nombre: string; modo: "jurado" | "internos" }[]; cuentas: Cuenta[] | null; equipos: Equipo[];
};

const ERRORES: Record<string, string> = {
  revision_cerrada: "La revisión no está abierta en este momento.", no_asignado: "Ese proyecto no está asignado a tu cuenta.",
  con_conflicto: "Declaraste conflicto de interés con este equipo.", ya_son_cinco: "Ya hay 5 finalistas en el track. Quita uno antes de elegir otro.",
};
const motivo = (m: string) => { const k = Object.keys(ERRORES).find((x) => m.includes(x)); return k ? ERRORES[k] : "No pudimos guardar. Inténtalo de nuevo."; };
const suma = (n: Nota) => CRITERIOS.reduce((t, [k]) => t + n[k], 0);
const fecha = (t: string) => new Date(t).toLocaleString("es-PE", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Lima" });
type Marca = { total: number; prototipo: number; viabilidad: number };
const promedio = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
/** Puntaje con el que se ordena: la nota propia (jurado), el resultado de internos o, en un track con jurado, la de sus jurados. */
function marcaDe(e: Equipo, org: boolean, internos: boolean): Marca | null {
  if (!org) return e.mio ? { total: suma(e.mio), prototipo: e.mio.prototipo, viabilidad: e.mio.viabilidad } : null;
  if (internos) return e.resultado?.total != null ? { total: e.resultado.total, prototipo: e.resultado.prototipo ?? 0, viabilidad: e.resultado.viabilidad ?? 0 } : null;
  const notas = (e.asignados ?? []).filter((a) => a.rol === "jurado" && a.total != null);
  return notas.length ? { total: promedio(notas.map((a) => a.total!)), prototipo: 0, viabilidad: 0 } : null;
}
const pts = (n: number) => `${Math.round(n * 10) / 10} pts`;

type Accion = (fn: string, args: Record<string, unknown>) => Promise<string | null>;

function Proyecto({ equipo: e, datos, puesto, accion }: { equipo: Equipo; datos: Datos; puesto: number | null; accion: Accion }) {
  const [valores, setValores] = useState<Record<Clave, string>>(() => Object.fromEntries(CRITERIOS.map(([k]) => [k, e.mio ? String(e.mio[k]) : ""])) as Record<Clave, string>);
  const [comentario, setComentario] = useState(e.mio?.comentario ?? "");
  const [msg, setMsg] = useState<{ t: string; mal?: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const org = datos.rol === "organizacion";
  const completo = CRITERIOS.every(([k, , max]) => /^\d+$/.test(valores[k]) && Number(valores[k]) <= max);
  const total = CRITERIOS.reduce((t, [k]) => t + (Number(valores[k]) || 0), 0);

  async function hacer(fn: string, args: Record<string, unknown>, hecho: string) {
    setOcupado(true); setMsg(null);
    const error = await accion(fn, args);
    setOcupado(false); setMsg(error ? { t: motivo(error), mal: true } : { t: hecho });
  }

  const enlaces: [string, string | null][] = [["Repositorio", e.repo], ["Video", e.video], ["Láminas", e.laminas], ["Demo", e.demo]];
  const conJurado = datos.tracks.find((t) => t.slug === e.track)?.modo === "jurado";
  const delJurado = conJurado ? marcaDe(e, true, false) : null;
  const estado = org
    ? conJurado ? delJurado ? pts(delJurado.total) : "Sin puntaje del jurado" : e.resultado?.falta_tercero ? "Falta tercer revisor" : e.resultado?.total != null ? `${e.resultado.total} pts` : `${e.resultado?.n ?? 0}/2 revisiones`
    : e.conflicto ? "Conflicto declarado" : e.mio ? `${suma(e.mio)} pts` : "Por revisar";

  return (
    <details className={s.proyecto}>
      <summary>
        <span className={s.nombre}>{puesto ? `${puesto}. ` : ""}{e.nombre}</span>
        {e.elegido && <b className={s.finalista}>Finalista</b>}
        <span className={s.estado}>{estado}</span>
      </summary>
      <div className={s.cuerpo}>
        <div className={s.enlaces}>
          {enlaces.map(([t, u]) => u
            ? <a key={t} className="more" href={u} target="_blank" rel="noopener noreferrer">{t}</a>
            : t !== "Demo" && <span key={t} className={s.falta}>Sin {t.toLowerCase()}</span>)}
        </div>
        {e.demo_usuario && <p className={s.demo}>Usuario de prueba: <code>{e.demo_usuario}</code> · clave: <code>{e.demo_clave}</code></p>}
        {e.idea && <p className={s.idea}>{e.idea}</p>}
        <p className={s.gente}>{(e.integrantes ?? []).map((m) => m.universidad ? `${m.nombre} (${m.universidad})` : m.nombre).join(" · ")}</p>

        {!org && !e.conflicto && (
          <form onSubmit={(ev) => { ev.preventDefault(); hacer("revision_puntuar", { p_team: e.id, ...Object.fromEntries(CRITERIOS.map(([k]) => [`p_${k}`, Number(valores[k])])), p_comentario: comentario }, "Puntaje guardado."); }}>
            <div className={s.rubrica}>
              {CRITERIOS.map(([k, t, max]) => (
                <label key={k}><span>{t}</span>
                  <input className="rg-input" type="number" inputMode="numeric" min={0} max={max} step={1} required disabled={!datos.abierta} value={valores[k]} onChange={(ev) => setValores((v) => ({ ...v, [k]: ev.target.value }))} />
                  <small>de {max}</small></label>
              ))}
            </div>
            <textarea className="rg-input" rows={2} maxLength={1500} disabled={!datos.abierta} placeholder="Comentario (opcional, solo lo ve la organización)" aria-label="Comentario" value={comentario} onChange={(ev) => setComentario(ev.target.value)} />
            <div className={s.pie}>
              <button type="submit" className="more solid" disabled={!datos.abierta || !completo || ocupado}>Guardar puntaje</button>
              <b className={s.total}>{total} / 100</b>
              {datos.rol === "jurado" && <button type="button" className="more" aria-pressed={e.elegido} disabled={!datos.abierta || ocupado} onClick={() => hacer("revision_elegir", { p_team: e.id, p_si: !e.elegido }, e.elegido ? "Quitado de finalistas." : "Elegido como finalista.")}>{e.elegido ? "Quitar de finalistas" : "Elegir como finalista"}</button>}
            </div>
          </form>
        )}
        {!org && (
          <button type="button" className={s.enlaceBoton} disabled={!datos.abierta || ocupado}
            onClick={() => { if (e.conflicto || window.confirm(datos.rol === "interno" ? "Se borrará tu puntaje de este equipo y se asignará a otra persona. ¿Continuar?" : "Se borrará tu puntaje de este equipo y no podrás calificarlo. ¿Continuar?")) hacer("revision_conflicto", { p_team: e.id, p_si: !e.conflicto }, e.conflicto ? "Conflicto retirado." : "Conflicto declarado."); }}>
            {e.conflicto ? "Retirar el conflicto de interés" : "Conozco a este equipo: declarar conflicto de interés"}
          </button>
        )}

        {org && (
          <div className={s.notas}>
            {(e.asignados ?? []).map((a) => (
              <p key={a.email}><b>{a.nombre}</b> {a.rol === "jurado" ? "(jurado)" : ""} · {a.conflicto ? "conflicto de interés" : a.total != null ? `${a.total} pts` : "pendiente"}{a.comentario ? <span>{a.comentario}</span> : null}</p>
            ))}
            {datos.tracks.find((t) => t.slug === e.track)?.modo === "internos" && (
              <select className="rg-input" aria-label="Agregar revisor" value="" disabled={ocupado} onChange={(ev) => { if (ev.target.value) hacer("revision_asignar", { p_team: e.id, p_email: ev.target.value }, "Revisor agregado."); }}>
                <option value="">Agregar revisor…</option>
                {(datos.cuentas ?? []).filter((c) => c.rol === "interno" && !(e.asignados ?? []).some((a) => a.email === c.email)).map((c) => <option key={c.email} value={c.email}>{c.nombre}</option>)}
              </select>
            )}
          </div>
        )}
        {msg && <p className={`rg-msg ${msg.mal ? "err" : ""}`} role="status">{msg.t}</p>}
      </div>
    </details>
  );
}

export default function Revision() {
  const [d, setD] = useState<Datos | null>(null);
  const [estado, setEstado] = useState<"cargando" | "entrar" | "listo" | "error">("cargando");
  const [correo, setCorreo] = useState(""); const [clave, setClave] = useState("");
  const [msg, setMsg] = useState("");
  const [track, setTrack] = useState("");

  const cargar = useCallback(async () => {
    try {
      const { data: ses } = await navegador().auth.getSession();
      if (!ses.session) { setEstado("entrar"); return; }
      const { data, error } = await navegador().rpc("revision_ver");
      if (error) {
        if (/no_revisor|permission/i.test(error.message)) { setEstado("entrar"); setMsg("Esta cuenta no tiene acceso a la revisión."); }
        else setEstado((e) => (e === "listo" ? e : "error"));
        return;
      }
      setD(data as Datos); setEstado("listo");
    } catch { setEstado((e) => (e === "listo" ? e : "error")); }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar();
  }, [cargar]);

  const accion: Accion = async (fn, args) => {
    const { error } = await navegador().rpc(fn, args);
    if (!error) await cargar();
    return error?.message ?? null;
  };

  async function entrar(ev: React.FormEvent) {
    ev.preventDefault(); setMsg("");
    const { error } = await navegador().auth.signInWithPassword({ email: correo.trim(), password: clave });
    if (error) { setMsg("Correo o contraseña incorrectos."); return; }
    setClave(""); window.dispatchEvent(new Event("hackcis:sesion")); await cargar();
  }
  async function salir() { await navegador().auth.signOut(); window.dispatchEvent(new Event("hackcis:sesion")); setD(null); setMsg(""); setEstado("entrar"); }

  if (estado === "cargando") return <p className="rg-help" style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 24 }}><Loader2 className="size-5 animate-spin" aria-hidden /> Cargando…</p>;
  if (estado === "error") return <div className="box" style={{ marginTop: 26 }}><p className="rg-msg err">No pudimos cargar los proyectos.</p><div className="rg-actions"><button type="button" className="more solid" onClick={cargar}>Reintentar</button></div></div>;

  if (estado === "entrar" || !d) {
    return (
      <form className="box" style={{ marginTop: 26 }} onSubmit={entrar}>
        <p className="box-h">Entra con tu cuenta de jurado, revisor u organización</p>
        <div className={s.campos}>
          <input className="rg-input" type="email" required placeholder="usuario" aria-label="Usuario" value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="username" />
          <input className="rg-input" type="password" required placeholder="contraseña" aria-label="Contraseña" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" />
        </div>
        <div className="rg-actions"><button type="submit" className="more solid">Entrar</button></div>
        {msg && <p className="rg-msg err">{msg}</p>}
      </form>
    );
  }

  const org = d.rol === "organizacion";
  const conProyectos = d.tracks.filter((t) => org || d.equipos.some((e) => e.track === t.slug));
  const actual = conProyectos.find((t) => t.slug === track) ?? conProyectos[0];
  const lista = d.equipos.filter((e) => e.track === actual?.slug);
  const internos = actual?.modo === "internos";
  // ranking: organización y jurado. Quien revisa como interno no ve posiciones, solo su lista.
  const conRanking = d.rol !== "interno";
  const marcas = new Map(lista.map((e) => [e.id, conRanking ? marcaDe(e, org, internos) : null]));
  if (conRanking) lista.sort((a, b) => { const x = marcas.get(a.id), y = marcas.get(b.id);
    return (y?.total ?? -1) - (x?.total ?? -1) || (y?.prototipo ?? -1) - (x?.prototipo ?? -1) || (y?.viabilidad ?? -1) - (x?.viabilidad ?? -1) || a.nombre.localeCompare(b.nombre); });
  const top = lista.filter((e) => marcas.get(e.id)).slice(0, 5);
  const hechos = d.equipos.filter((e) => e.mio || e.conflicto).length;

  return (
    <div className={s.col}>
      <div className={s.cabecera}>
        <p className="rg-help" style={{ margin: 0 }}>
          <b>{org ? "Organización · todos los tracks" : d.rol === "jurado" ? `${d.nombre} · jurado del track` : `${d.nombre} · revisión interna`}</b><br />
          {org ? `${d.equipos.length} proyectos entregados` : `${hechos} de ${d.equipos.length} revisados`}
          {d.rol === "jurado" && ` · ${d.equipos.filter((e) => e.elegido).length} de 5 finalistas elegidos`}
          {!d.abierta && ` · la revisión ${new Date(d.abre) > new Date() ? `abre el ${fecha(d.abre)}` : "ya cerró"}`}
        </p>
        <div className={s.botones}>
          <button type="button" className="more" onClick={cargar}><RefreshCw aria-hidden size={14} /> Actualizar</button>
          <button type="button" className="more" onClick={salir}><LogOut aria-hidden size={14} /> Salir</button>
        </div>
      </div>

      {conProyectos.length > 1 && (
        <div className={s.pestanas}>
          {conProyectos.map((t) => <button key={t.slug} type="button" aria-pressed={t.slug === actual?.slug} onClick={() => setTrack(t.slug)}>{t.nombre} · {d.equipos.filter((e) => e.track === t.slug).length}</button>)}
        </div>
      )}

      {org && actual && (
        <div className={s.admin}>
          <label>Quién revisa {actual.nombre}
            <select className="rg-input" value={actual.modo} onChange={async (e) => { const error = await accion("revision_modo", { p_track: actual.slug, p_modo: e.target.value }); setMsg(error ? motivo(error) : ""); }}>
              <option value="jurado">El jurado del sponsor</option><option value="internos">Revisores internos (2 por proyecto)</option>
            </select>
          </label>
          {internos && <button type="button" className="more solid" onClick={async () => { const error = await accion("revision_repartir", {}); setMsg(error ? motivo(error) : "Reparto actualizado."); }}>Repartir proyectos</button>}
          {(d.cuentas ?? []).filter((c) => (internos ? c.rol === "interno" : c.track === actual.slug)).map((c) => (
            <p key={c.email}><b>{c.nombre}</b> · {c.puntuados}{internos ? ` de ${c.asignados}` : ""} puntuados</p>
          ))}
          {msg && <p className="rg-msg" role="status">{msg}</p>}
        </div>
      )}

      {conRanking && top.length > 0 && (
        <section className={s.top} aria-label="Cinco puntajes más altos">
          <h2>{org ? `Top 5 · ${actual?.nombre}` : "Tu top 5"}</h2>
          <ol>{top.map((e) => <li key={e.id}><span>{e.nombre}{e.elegido && <small>Finalista</small>}</span><b>{pts(marcas.get(e.id)!.total)}</b></li>)}</ol>
          <p>{lista.filter((e) => !marcas.get(e.id)).length > 0 ? `Provisional: faltan puntajes en ${lista.filter((e) => !marcas.get(e.id)).length} de ${lista.length} proyectos.` : "Todos los proyectos del track tienen puntaje."}</p>
        </section>
      )}

      {lista.length === 0
        ? <p className={s.vacio}>{d.equipos.length === 0 && !org ? "Todavía no tienes proyectos asignados." : "Todavía no hay proyectos entregados en este track."}</p>
        : <div className={s.lista}>{lista.map((e, i) => <Proyecto key={e.id} equipo={e} datos={d} puesto={marcas.get(e.id) ? i + 1 : null} accion={accion} />)}</div>}
    </div>
  );
}
