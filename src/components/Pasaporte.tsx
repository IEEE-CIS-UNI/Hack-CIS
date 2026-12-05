"use client";

/**
 * /pasaporte: pasaporte de stands de la Gran Final.
 *
 * La persona crea su pasaporte con nombre y correo (queda guardado en este celular). Cada stand tiene un QR que abre
 * /pasaporte?s=<código>: al entrar, se sella ese stand. Con todos los sellos entra sola al sorteo final.
 */

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Camera, Loader2 } from "lucide-react";
import EscanerQR from "./EscanerQR";
import { navegador } from "@/lib/supabase";
import s from "./Pasaporte.module.css";

type Stand = { slug: string; nombre: string; lema: string; sellado: string | null };
type Datos = { numero: number; nombre: string; creado: string; completo: boolean; en_sorteo: boolean; stands: Stand[]; token?: string; sello?: string; nuevo?: boolean };

const CLAVE = "hackcis-pasaporte";
const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const guardar = (t: string | null) => { try { if (t) localStorage.setItem(CLAVE, t); else localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };
const ERRORES: Record<string, string> = {
  correo_invalido: "Revisa tu correo: parece que le falta algo.",
  nombre_invalido: "Escribe tu primer nombre y tu primer apellido, solo con letras (ej.: Ana Quispe).",
  codigo_invalido: "Ese QR no es de un stand de la Gran Final.",
  stand_inactivo: "Ese stand todavía no está sellando. Vuelve en un rato.",
  sin_pasaporte: "No encontramos tu pasaporte. Créalo de nuevo con tu correo.",
};
const motivo = (m: string) => { const k = Object.keys(ERRORES).find((x) => m.includes(x)); return k ? ERRORES[k] : "No pudimos conectar. Revisa tu internet e inténtalo de nuevo."; };

// Colores de tinta de los sellos (se reparten por orden) y giro fijo por stand para que parezcan sellados a mano.
const TINTAS = ["#6d28d9", "#0f766e", "#b45309", "#be123c", "#1d4ed8", "#4d7c0f", "#7e22ce", "#c2410c"];
const giro = (slug: string) => ((slug.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % 23) - 11);
const fecha = (iso: string) => new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function Sello({ st, i, nuevo, onEscanear }: { st: Stand; i: number; nuevo: boolean; onEscanear: () => void }) {
  const tinta = TINTAS[i % TINTAS.length], id = `arco-${st.slug}`;
  if (!st.sellado) {
    return (
      <button type="button" className={s.hueco} onClick={onEscanear}>
        <Camera className={s.icoCam} size={20} aria-hidden />
        <span className={s.huecoNom}>{st.nombre}</span>
        <span className={s.huecoTxt}>Toca y escanea</span>
      </button>
    );
  }
  return (
    <div className={`${s.sello} ${nuevo ? s.cae : ""}`} style={{ color: tinta, transform: `rotate(${giro(st.slug)}deg)` }}>
      <svg viewBox="0 0 120 120" aria-label={`Sello de ${st.nombre}`}>
        <defs><path id={id} d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" /></defs>
        <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="3" />
        <circle cx="60" cy="60" r="34" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <text fontSize="10.5" letterSpacing="2" fill="currentColor" fontWeight="700"><textPath href={`#${id}`}>{`${st.nombre.toUpperCase()} · GRAN FINAL · 05.12.26 ·`}</textPath></text>
        <text x="60" y="56" textAnchor="middle" fontSize="7" fill="currentColor" fontWeight="700" textLength={st.lema.length > 11 ? 56 : undefined} lengthAdjust="spacingAndGlyphs">{st.lema.toUpperCase()}</text>
        <text x="60" y="72" textAnchor="middle" fontSize="10" fill="currentColor" fontWeight="700">★ {fecha(st.sellado)} ★</text>
      </svg>
    </div>
  );
}

export default function Pasaporte() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [nuevo, setNuevo] = useState<string | null>(null);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [escaner, setEscaner] = useState<string | null>(null);

  const sellar = useCallback(async (token: string, cod: string) => {
    const { data, error: e } = await navegador().rpc("pasaporte_sellar", { p_token: token, p_codigo: cod });
    if (e) { setError(motivo(e.message)); return false; }
    const d = data as Datos; setDatos(d);
    const st = d.stands.find((x) => x.slug === d.sello);
    if (st) { setNuevo(st.slug); setAviso(d.nuevo ? `¡Sello de ${st.nombre}!` : `Ya tenías el sello de ${st.nombre}.`); }
    return true;
  }, []);

  // Al abrir: lee el código del QR (si vino de uno) y el pasaporte guardado en este celular.
  useEffect(() => {
    const cod = new URLSearchParams(window.location.search).get("s");
    if (cod) window.history.replaceState(null, "", "/pasaporte");
    const token = leer();
    (async () => {
      if (cod) setCodigo(cod);
      if (token) {
        if (cod) { if (await sellar(token, cod)) setCodigo(null); }
        else {
          const { data, error: e } = await navegador().rpc("pasaporte_ver", { p_token: token });
          if (e) { if (e.message.includes("sin_pasaporte")) guardar(null); else setError(motivo(e.message)); } else setDatos(data as Datos);
        }
      }
      setCargando(false);
    })();
  }, [sellar]);

  const crear = async (ev: React.FormEvent) => {
    ev.preventDefault(); setError(""); setEnviando(true);
    const { data, error: e } = await navegador().rpc("pasaporte_crear", { p_nombre: nombre, p_correo: correo });
    if (e) { setError(motivo(e.message)); setEnviando(false); return; }
    const d = data as Datos; guardar(d.token!); setDatos(d);
    if (codigo) { await sellar(d.token!, codigo); setCodigo(null); }
    setEnviando(false);
  };

  const leido = useCallback(async (cod: string) => {
    setEscaner(null); setError("");
    const token = leer();
    if (token) await sellar(token, cod); else setCodigo(cod);
  }, [sellar]);

  if (cargando) return <div className={s.cargando}><Loader2 className="spin" /> Abriendo tu pasaporte…</div>;

  // Sin pasaporte: la tapa y el formulario para emitirlo.
  if (!datos) {
    return (
      <div className={s.wrap}>
        <div className={s.tapa}>
          <p className={s.tapaArriba}>HACK[CIS] UNI 2026</p>
          <svg className={s.escudo} viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" />
            <rect x="32" y="30" width="36" height="28" rx="8" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <path d="M41 44 q3 -4 6 0 M53 44 q3 -4 6 0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M38 30 l-4 -9 M62 30 l4 -9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="38" y="60" width="24" height="16" rx="6" fill="none" stroke="currentColor" strokeWidth="2.5" />
          </svg>
          <p className={s.tapaTit}>Pasaporte</p>
          <p className={s.tapaSub}>The Agentic Era · Gran Final</p>
          <span className={s.chip} aria-hidden />
        </div>
        <form className={s.form} onSubmit={crear}>
          <p className={s.formTit}>{codigo ? "Emite tu pasaporte para recibir este sello" : "Emite tu pasaporte"}</p>
          <p className={s.formTxt}>Visita los stands, escanea su QR y junta todos los sellos: con el pasaporte completo entras al sorteo final. Solo gana quien está en la sala.</p>
          <label><span>Primer nombre y primer apellido</span><input className="rg-input" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" required maxLength={80} /></label>
          <label><span>Correo</span><input className="rg-input" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="email" inputMode="email" required maxLength={200} /></label>
          <button className="more solid" disabled={enviando}>{enviando ? <Loader2 className="spin" size={16} /> : null} Emitir mi pasaporte</button>
          <p className={s.nota}>¿Ya tenías uno en otro celular? Escribe el mismo correo y lo recuperas.</p>
          {error && <p className={s.error}>{error}</p>}
        </form>
      </div>
    );
  }

  const hechos = datos.stands.filter((x) => x.sellado).length, total = datos.stands.length;
  const num = `HCK${String(datos.numero).padStart(5, "0")}`;
  const mrzNom = datos.nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z ]/g, "").trim().replace(/\s+/g, "<");
  const mrz1 = `P<HCK${mrzNom}`.padEnd(44, "<").slice(0, 44), mrz2 = `${num}<<<PER261205<GRANFINAL<FIEE<UNI`.padEnd(44, "<").slice(0, 44);

  return (
    <div className={s.wrap}>
      {escaner !== null && <EscanerQR titulo={escaner || "Escanear sello"} onCodigo={leido} onCerrar={() => setEscaner(null)} />}
      {aviso && <p className={s.toast} onAnimationEnd={() => setAviso("")}>{aviso}</p>}
      {/* página de datos */}
      <section className={`${s.hoja} ${s.datos}`}>
        <div className={s.cab}><span>PASAPORTE</span><span>HACK[CIS] UNI 2026</span></div>
        <div className={s.cuerpo}>
          <div className={s.foto} aria-hidden><Image src="/pasaporte-foto.webp" width={184} height={228} alt="" unoptimized /></div>
          <dl className={s.campos}>
            <div><dt>Tipo</dt><dd>P</dd></div>
            <div><dt>Nº de pasaporte</dt><dd>{num}</dd></div>
            <div className={s.ancho}><dt>Titular</dt><dd className={s.nom}>{datos.nombre}</dd></div>
            <div><dt>Emisión</dt><dd>05 DIC 2026</dd></div>
            <div><dt>Válido en</dt><dd>Auditorio FIEE-UNI</dd></div>
          </dl>
        </div>
        <p className={s.mrz}>{mrz1}<br />{mrz2}</p>
      </section>

      {/* progreso */}
      <div className={s.progreso}>
        <div className={s.barra}><i style={{ width: `${total ? (hechos / total) * 100 : 0}%` }} /></div>
        <p><b>{hechos}</b> de {total} sellos</p>
      </div>
      {datos.completo && (
        <p className={s.listo}>{datos.en_sorteo ? "¡Pasaporte completo! Ya estás en el sorteo final. Quédate en la sala: solo gana quien está presente." : "¡Pasaporte completo!"}</p>
      )}

      {/* página de sellos */}
      <section className={`${s.hoja} ${s.visas}`}>
        <div className={s.cab}><span>SELLOS · STANDS</span><span>{hechos}/{total}</span></div>
        <div className={s.grilla}>{datos.stands.map((st, i) => <Sello key={st.slug} st={st} i={i} nuevo={nuevo === st.slug} onEscanear={() => setEscaner(st.nombre)} />)}</div>
      </section>
      {error && <p className={s.error}>{error}</p>}
      {!datos.completo && <button type="button" className={`more solid ${s.escanear}`} onClick={() => setEscaner("")}><Camera size={18} /> Escanear sello</button>}
      <p className={s.nota}>Toca un círculo o «Escanear sello» y apunta al QR del stand. También funciona con la cámara normal del celular. Tu pasaporte queda guardado aquí.</p>
    </div>
  );
}
