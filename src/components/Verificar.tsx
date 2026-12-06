"use client";

/** /verificar: comprueba un certificado de la Gran Final con su código (HCIS-26-XXXXXX). */

import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Loader2, SearchX } from "lucide-react";
import { llamar } from "@/lib/equipos";
import s from "./Verificar.module.css";

type Cert = { codigo: string; nombre: string; equipo: string; track: string; finalista: boolean };
const TRACKS: Record<string, string> = { energia: "Energía", cloud: "Educación", fintech: "Fintech" };

export default function Verificar({ inicial }: { inicial: string }) {
  const [codigo, setCodigo] = useState(inicial);
  const [cargando, setCargando] = useState(false);
  const [res, setRes] = useState<Cert | "no" | "error" | null>(null);
  const arranque = useRef(false);

  const buscar = async (c: string) => {
    const limpio = c.trim();
    if (!limpio) return;
    setCargando(true);
    const r = await llamar<Cert | null>("certificado_verificar", { p_codigo: limpio });
    setCargando(false);
    setRes(!r.ok ? "error" : r.data ? r.data : "no");
  };
  useEffect(() => { if (inicial && !arranque.current) { arranque.current = true; void buscar(inicial); } }, [inicial]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={s.wrap}>
      <p className={s.kick}>HACK[CIS] UNI 2026 · Gran Final</p>
      <h1 className={s.tit}>Verificar certificado</h1>
      <p className={s.txt}>Escribe el código que aparece abajo a la izquierda del certificado.</p>
      <form className={s.form} onSubmit={(e) => { e.preventDefault(); void buscar(codigo); }}>
        <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="HCIS-26-XXXXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} aria-label="Código del certificado" />
        <button type="submit" className="btn" disabled={cargando}>{cargando ? <Loader2 className={s.gira} size={16} aria-hidden /> : "Verificar"}</button>
      </form>
      {res && typeof res === "object" && (
        <div className={s.ok} role="status">
          <BadgeCheck size={28} aria-hidden />
          <b>Certificado auténtico</b>
          <p className={s.nombre}>{res.nombre}</p>
          <p>{res.finalista ? "Finalista · llegó a la Gran Final y presentó su proyecto" : "Participó y entregó su proyecto"}</p>
          <p className={s.det}>Equipo {res.equipo} · Track {TRACKS[res.track] ?? res.track}</p>
          <p className={s.cod}>{res.codigo}</p>
        </div>
      )}
      {res === "no" && <div className={s.no} role="status"><SearchX size={26} aria-hidden /><b>No encontramos ese código</b><p>Revisa que esté bien escrito. Si crees que es un error, escríbenos.</p></div>}
      {res === "error" && <div className={s.no} role="status"><b>No pudimos conectarnos</b><p>Revisa tu internet e inténtalo de nuevo.</p></div>}
    </div>
  );
}
