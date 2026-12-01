-- 058 · Nuevos mentores para /mentorias: Anthony Cueva, Javier Blanco y Ronald. Va después de 054 y 057.
-- Idempotente: si ya existe un mentor con el mismo nombre, se actualizan sus datos. Las fotos quedan pendientes
-- (sin foto se muestran las iniciales); para agregarlas, actualizar la columna foto con una URL https.

insert into public.mentores (nombre, cargo, enfoque, titulo, bio, horario, minutos, enlace, linkedin, foto) values
  ('Anthony Cueva', 'Founder in Stealth', 'tecnica', 'Technical & Pitch advice',
   'Construye herramientas de IA que ayudan a equipos de construcción a detectar sobrecostos a tiempo. Ingeniero civil que pasó al software. Corre maratones, ama a Asimov y disfruta hablar de startups.',
   'Lun 10:00 a. m.–7:00 p. m. · Mar 10:00 a. m.–7:00 p. m. · Mié 10:00 a. m.–7:00 p. m. · Jue 10:00 a. m.–7:00 p. m. · Vie 10:00 a. m.–7:00 p. m.',
   15, 'https://cal.com/cuevaio/15min', 'https://www.linkedin.com/in/cuevaio/', null),
  ('Javier Blanco', 'Cloud DevOps Engineer · Manantial Tecnológico', 'pitch', 'Presenta tu idea sin morir en el intento',
   null, null, null,
   'https://calendar.app.google/PhsnaxXScajbJ17m6', 'https://pe.linkedin.com/in/javier-esmith-blanco-chuquizuta', null),
  ('Ronald', 'Ingeniero IoT · ZEIA', 'tecnica', 'Traduce lo técnico a la vida real',
   'Ingeniero electrónico con amplia experiencia en el internet de las cosas y las tecnologías emergentes.',
   'Lun 8:00 a. m.–1:00 p. m. · Mar 8:00 a. m.–1:00 p. m. · Mié 8:00 a. m.–1:00 p. m. · Jue 8:00 a. m.–1:00 p. m. · Vie 8:00 a. m.–1:00 p. m.',
   20, 'https://calendar.app.google/oNBHrUmvYbjfWC9aA', 'https://www.linkedin.com/in/ronald-felices-jihuallanca-b3948b1ba', null)
on conflict (nombre) do update set
  cargo = excluded.cargo, enfoque = excluded.enfoque, titulo = excluded.titulo, bio = excluded.bio,
  horario = excluded.horario, minutos = excluded.minutos, enlace = excluded.enlace, linkedin = excluded.linkedin;

-- Comprobación: deben aparecer los tres.
select nombre, enfoque, minutos, enlace is not null as con_enlace from public.mentores
where nombre in ('Anthony Cueva', 'Javier Blanco', 'Ronald') order by nombre;
