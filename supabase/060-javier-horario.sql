-- 060 · Horario y duración de Javier Blanco (según su agenda de Google Calendar). Va después de 058. Idempotente.
-- Solo se vio el martes 1: citas de 30 minutos desde las 9:00 a. m. hasta las 12:30 p. m. (la última termina a la 1:00 p. m.).
-- Cada « y » separa una casilla en la tarjeta: queda un intervalo por cada cita de 30 minutos.

update public.mentores
set minutos = 30,
    horario = 'Mar 1, 9:00–9:30 a. m. y 9:30–10:00 a. m. y 10:00–10:30 a. m. y 10:30–11:00 a. m. y 11:00–11:30 a. m. y 11:30 a. m.–12:00 p. m. y 12:00–12:30 p. m. y 12:30–1:00 p. m.'
where nombre = 'Javier Blanco';

select nombre, minutos, horario from public.mentores where nombre = 'Javier Blanco';
