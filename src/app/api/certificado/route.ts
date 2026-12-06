/**
 * POST /api/certificado — entrega el certificado de participación de la Gran Final.
 *
 * Con { dni } busca a la persona por su DNI. Si no tenemos su DNI registrado, la pantalla pide el correo y se manda
 * { dni, correo }: la base comprueba el correo y, si ahí no hay DNI, lo registra. Solo este servidor puede llamar a la
 * base (lleva el secreto compartido); el DNI se guarda cifrado igual que en la inscripción.
 */

import { createClient } from "@supabase/supabase-js";
import { SUPABASE_CLAVE, SUPABASE_URL } from "@/lib/supabase";
import { hashDni, validarDni } from "@/lib/validacion";
import { dentroDelLimite, ipDe, json, leerCuerpo, RespuestaMala } from "@/lib/limite";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const lim = dentroDelLimite(ipDe(req), "certificado", 12);
  if (!lim.ok) return json({ ok: false, motivo: "Vamos muy rápido. Espera un minuto y vuelve a intentar." }, 429);

  let cuerpo;
  try { cuerpo = await leerCuerpo(req); }
  catch (e) { return json({ ok: false, motivo: (e as RespuestaMala).message }, 400); }

  const dni = validarDni(cuerpo.dni);
  if (!dni.ok) return json({ ok: false, motivo: dni.motivo }, 422);
  const correo = String(cuerpo.correo ?? "").trim().toLowerCase();
  if (correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return json({ ok: false, motivo: "Ese correo no parece estar bien escrito." }, 422);

  const secreto = process.env.INSCRIPCION_SECRETO;
  if (!secreto || !SUPABASE_URL || !SUPABASE_CLAVE) return json({ ok: false, motivo: "El servicio no está disponible por ahora." }, 503);
  const sb = createClient(SUPABASE_URL, SUPABASE_CLAVE, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const hash = hashDni(dni.dni);

  const firmasDe = async () => { const { data } = await sb.rpc("certificado_firmas", { p_secreto: secreto }); return (data ?? {}) as Record<string, string>; };

  if (!correo) {
    const { data, error } = await sb.rpc("certificado_por_dni", { p_secreto: secreto, p_hash: hash });
    if (error) { console.error("[certificado]", error.message); return json({ ok: false, motivo: "No pudimos buscar tu certificado. Inténtalo en un momento." }, 500); }
    if (!data) return json({ ok: false, pedirCorreo: true, motivo: "No encontramos un certificado con ese DNI. Si no tenemos tu DNI registrado, escribe el correo con el que te inscribiste y lo registramos." }, 404);
    return json({ ok: true, certificados: data, firmas: await firmasDe() });
  }

  const { data, error } = await sb.rpc("certificado_por_correo", { p_secreto: secreto, p_correo: correo, p_hash: hash });
  if (error) {
    if (/dni_distinto/.test(error.message)) return json({ ok: false, pedirCorreo: true, motivo: "Ese correo ya tiene otro DNI registrado. Revisa el número o escríbenos." }, 409);
    if (/dni_en_uso/.test(error.message)) return json({ ok: false, pedirCorreo: true, motivo: "Ese DNI ya está registrado con otra cuenta. Escríbenos y lo resolvemos." }, 409);
    console.error("[certificado]", error.message);
    return json({ ok: false, motivo: "No pudimos buscar tu certificado. Inténtalo en un momento." }, 500);
  }
  if (!data) return json({ ok: false, pedirCorreo: true, motivo: "No encontramos un certificado con ese correo. Usa el correo con el que te inscribiste al hackathon." }, 404);
  return json({ ok: true, certificados: data, firmas: await firmasDe(), registrado: true });
}
