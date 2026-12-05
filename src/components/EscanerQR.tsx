"use client";

/** Cámara a pantalla completa que lee un QR de stand y devuelve su código (?s=). */

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import jsQR from "jsqr";
import s from "./Pasaporte.module.css";

export default function EscanerQR({ titulo, onCodigo, onCerrar }: { titulo: string; onCodigo: (c: string) => void; onCerrar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    let stream: MediaStream | null = null, raf = 0, vivo = true;
    const lienzo = document.createElement("canvas"), ctx = lienzo.getContext("2d", { willReadFrequently: true });
    const leer = () => {
      const v = video.current;
      if (!vivo || !v || !ctx) return;
      if (v.readyState >= 2 && v.videoWidth) {
        const k = Math.min(1, 640 / v.videoWidth);
        lienzo.width = v.videoWidth * k; lienzo.height = v.videoHeight * k;
        ctx.drawImage(v, 0, 0, lienzo.width, lienzo.height);
        const r = jsQR(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height, { inversionAttempts: "dontInvert" });
        if (r?.data) {
          let cod: string | null = null;
          try { cod = new URL(r.data).searchParams.get("s"); } catch { /* no es un enlace */ }
          if (cod) { vivo = false; navigator.vibrate?.(80); onCodigo(cod); return; }
          setAviso("Ese QR no es de un stand del pasaporte.");
        }
      }
      raf = requestAnimationFrame(leer);
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!vivo) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!; v.srcObject = stream; await v.play(); leer();
      } catch {
        setError("No pudimos abrir la cámara. Dale permiso de cámara al navegador, o escanea el QR con la cámara normal del celular.");
      }
    })();
    return () => { vivo = false; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onCodigo]);

  return (
    <div className={s.escaner} role="dialog" aria-label="Escanear QR">
      <video ref={video} className={s.camara} playsInline muted />
      <div className={s.mira} aria-hidden><i /></div>
      <div className={s.escArriba}>
        <p>{titulo}</p>
        <button onClick={onCerrar} aria-label="Cerrar"><X size={22} /></button>
      </div>
      <p className={s.escAbajo}>{error || aviso || "Apunta al QR del stand y mantenlo dentro del cuadro."}</p>
    </div>
  );
}
