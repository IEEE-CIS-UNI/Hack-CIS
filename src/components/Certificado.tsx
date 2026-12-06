"use client";

/**
 * /certificado: cada participante que entregó proyecto saca sus certificados con su DNI.
 * Si no tenemos su DNI registrado, se le pide el correo de inscripción y ahí mismo se registra el DNI.
 * Quien ganó un puesto ve dos certificados (puesto y participación) en una galería.
 */

import { useEffect, useRef, useState } from "react";
import { Check, FileText, Image as Icono, Loader2, ShieldCheck } from "lucide-react";
import CertificadoHoja, { type Cert } from "./CertificadoHoja";
import s from "./CertificadoPagina.module.css";

const ANCHO = 1123, ALTO = 793;
const bonito = (n: string) => n.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());
const archivo = (c: Cert, ext: string) =>
  `Certificado HACKCIS - ${c.tipo === "puesto" ? `puesto ${c.puesto}` : "participacion"} - ${c.nombre.normalize("NFD").replace(/[^\w\s-]/g, "").trim()}.${ext}`;
const nombreTrack: Record<string, string> = { energia: "Energía", cloud: "Educación", fintech: "Fintech" };
const PUESTO = ["", "Primer puesto", "Segundo puesto", "Tercer puesto"];

function Tarjeta({ c, destacada, firmas }: { c: Cert; destacada: boolean; firmas: Record<string, string> }) {
  const caja = useRef<HTMLDivElement>(null);
  const hoja = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0.4);
  const [haciendo, setHaciendo] = useState<"pdf" | "png" | null>(null);
  const [hecho, setHecho] = useState<"pdf" | "png" | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ajustar = () => setEscala(el.clientWidth / ANCHO);
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const exportar = async (tipo: "pdf" | "png") => {
    if (!hoja.current || haciendo) return;
    setHaciendo(tipo); setFallo(false); setHecho(null);
    try {
      const { toPng } = await import("html-to-image");
      await document.fonts.ready;
      const opciones = { width: ANCHO, height: ALTO, pixelRatio: 2, cacheBust: true, backgroundColor: "#07030f", style: { transform: "none" } };
      await toPng(hoja.current, opciones); // el primer intento calienta fuentes e imágenes
      const url = await toPng(hoja.current, opciones);
      if (tipo === "png") {
        const a = document.createElement("a");
        a.href = url; a.download = archivo(c, "png"); a.click();
      } else {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
        pdf.setFillColor(7, 3, 15);
        pdf.rect(0, 0, 297, 210, "F");
        pdf.addImage(url, "PNG", -0.6, -0.6, 298.2, 211.2, undefined, "FAST"); // se pasa un poco del borde: sin franjas blancas
        pdf.save(archivo(c, "pdf"));
      }
      setHecho(tipo);
      setTimeout(() => setHecho(null), 4000);
    } catch { setFallo(true); }
    finally { setHaciendo(null); }
  };

  const esPuesto = c.tipo === "puesto" && c.puesto;
  return (
    <article className={`${s.tarjeta} ${destacada ? s.destacada : ""}`}>
      <header className={s.cab}>
        <span className={`${s.sello} ${esPuesto ? s.selloPuesto : ""}`}>{esPuesto ? `${PUESTO[c.puesto!]} · Track ${nombreTrack[c.track] ?? ""}` : "Certificado de participación"}</span>
        <span className={s.codigo}>{c.codigo}</span>
      </header>
      <div ref={caja} className={s.vista} style={{ height: ALTO * escala }}>
        <div className={s.escala} style={{ transform: `scale(${escala})` }}><div ref={hoja}><CertificadoHoja c={c} firmas={firmas} /></div></div>
      </div>
      <div className={s.botones}>
        <button type="button" className={s.pdf} onClick={() => exportar("pdf")} disabled={!!haciendo}>
          {haciendo === "pdf" ? <Loader2 className={s.gira} size={20} aria-hidden /> : hecho === "pdf" ? <Check size={20} aria-hidden /> : <FileText size={20} aria-hidden />}
          <span><b>{haciendo === "pdf" ? "Preparando…" : hecho === "pdf" ? "¡Descargado!" : "Descargar PDF"}</b><small>Hoja A4 lista para imprimir</small></span>
        </button>
        <button type="button" className={s.img} onClick={() => exportar("png")} disabled={!!haciendo}>
          {haciendo === "png" ? <Loader2 className={s.gira} size={20} aria-hidden /> : hecho === "png" ? <Check size={20} aria-hidden /> : <Icono size={20} aria-hidden />}
          <span><b>{haciendo === "png" ? "Preparando…" : hecho === "png" ? "¡Descargada!" : "Descargar imagen"}</b><small>PNG de alta calidad para redes</small></span>
        </button>
      </div>
      {fallo && <p className={s.fallo} role="status">No pudimos generar el archivo. Prueba de nuevo o desde otro navegador.</p>}
    </article>
  );
}

export default function Certificado() {
  const [dni, setDni] = useState("");
  const [correo, setCorreo] = useState("");
  const [pedirCorreo, setPedirCorreo] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [certs, setCerts] = useState<Cert[] | null>(null);
  const [firmas, setFirmas] = useState<Record<string, string>>({});
  const [activa, setActiva] = useState(0);
  const galeria = useRef<HTMLDivElement>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(""); setCargando(true);
    try {
      const r = await fetch("/api/certificado", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dni, correo: pedirCorreo ? correo : "" }) });
      const d = await r.json();
      if (d.ok) { setFirmas(d.firmas ?? {}); setCerts(d.certificados); return; }
      if (d.pedirCorreo) setPedirCorreo(true);
      setAviso(d.motivo ?? "No pudimos buscar tu certificado.");
    } catch { setAviso("No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo."); }
    finally { setCargando(false); }
  };

  if (certs?.length) {
    const nombre = bonito(certs[0].nombre.split(" ")[0]);
    const dos = certs.length > 1;
    return (
      <div className={s.pagina}>
        <p className={s.kick}>{dos ? "¡Ganaste un puesto!" : "¡Felicitaciones!"}</p>
        <h1 className={s.tit}>{nombre}, {dos ? "tienes 2 certificados" : "este es tu certificado"}</h1>
        <p className={s.sub}>Descárgalos en PDF para imprimir o en imagen para compartir. Cada uno tiene su código para verificarlo en <b>hackcis.lat/verificar</b>.</p>
        <div ref={galeria} className={`${s.galeria} ${dos ? s.dos : ""}`} onScroll={(e) => { const el = e.currentTarget; setActiva(Math.round(el.scrollLeft / (el.clientWidth * 0.86))); }}>
          {certs.map((c, i) => <Tarjeta key={c.codigo} c={c} destacada={i === 0 && dos} firmas={firmas} />)}
        </div>
        {dos && <div className={s.puntos} aria-hidden>{certs.map((c, i) => <i key={c.codigo} className={i === activa ? s.punto : ""} />)}</div>}
        <p className={s.nota}><ShieldCheck size={14} aria-hidden /> <span>Certificados oficiales de HACK[CIS] UNI 2026, organizado por IEEE CIS UNI y DSC UNI.</span></p>
      </div>
    );
  }

  return (
    <div className={s.pagina}>
      <p className={s.kick}>HACK[CIS] UNI 2026 · Gran Final</p>
      <h1 className={s.tit}>Tu certificado</h1>
      <p className={s.sub}>Para quienes entregaron su proyecto en The Agentic Era. Escribe tu DNI y descárgalo.</p>
      <form className={s.form} onSubmit={enviar}>
        <label>DNI<input inputMode="numeric" autoComplete="off" maxLength={12} value={dni} onChange={(e) => setDni(e.target.value)} placeholder="8 dígitos" required /></label>
        {pedirCorreo && <label>Correo de tu inscripción<input type="email" autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="tucorreo@uni.pe" required /></label>}
        {aviso && <p className={s.aviso} role="status">{aviso}</p>}
        <button type="submit" className={s.pdf} disabled={cargando}>{cargando ? <Loader2 className={s.gira} size={20} aria-hidden /> : <span><b>{pedirCorreo ? "Registrar mi DNI y ver certificados" : "Ver mi certificado"}</b></span>}</button>
      </form>
    </div>
  );
}
