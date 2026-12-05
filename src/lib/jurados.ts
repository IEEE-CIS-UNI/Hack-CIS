/** El jurado de HACK[CIS] UNI 2026: el de cada track (de la empresa sponsor) y el general de la Gran Final. */
export type Jurado = {
  nombre: string; cargo: string; empresa: string;
  foto?: string;            // silueta recortada (PNG/WebP con fondo transparente); sin foto, sus iniciales
  linkedin?: string;
  logo?: string; logoAlto?: number; // logo blanco de la empresa y su alto en px (22 por defecto)
  track?: string; dorado?: boolean;
};

export const JURADO_TRACKS: Jurado[] = [
  { nombre: "Jesús Ramírez", cargo: "CEO", empresa: "Zeia", foto: "/fotos/jurados/silueta/jesus-ramirez.webp", linkedin: "https://www.linkedin.com/in/jesusramirezugas/", logo: "/logos/zeia-blanco.png", track: "IA & Energía" },
  { nombre: "Bryan Vera", cargo: "Cloud Specialist", empresa: "Manantial", foto: "/fotos/jurados/silueta/bryan-vera.webp", linkedin: "https://www.linkedin.com/in/bryan-alexander-vera-leon-b3a181218/", logo: "/logos/manantial.png", logoAlto: 30, track: "IA & Educación" },
  { nombre: "Henry Saldaña", cargo: "COO", empresa: "Millennium", foto: "/fotos/jurados/silueta/henry-saldana.webp", linkedin: "https://www.linkedin.com/in/henrysaldana/", logo: "/logos/millennium-blanco.png", logoAlto: 40, track: "IA & Fintech" },
];

export const JURADO_GENERAL: Jurado[] = [
  { nombre: "José Guerra", linkedin: "https://www.linkedin.com/in/jose-carlos-guerra-martinez/", cargo: "Cloud Engineer", empresa: "AXMOS Technologies", foto: "/fotos/jurados/silueta/jose-guerra.webp" },
  { nombre: "Arturo Linares", linkedin: "https://www.linkedin.com/in/arturolinaresmartinez/", cargo: "CTO", empresa: "A4F", foto: "/fotos/jurados/silueta/arturo-linares.webp" },
];
/** Aviso bajo el jurado general (vacío si no hay). */
export const AVISO_GENERAL = "Por motivos de fuerza mayor, Aldo Díaz (Yape) no podrá acompañarnos en la Gran Final.";
/** Lugares del jurado general que aún no se anuncian. */
export const GENERAL_POR_REVELAR = 0;

export const iniciales = (n: string) => n.split(" ").map((p) => p[0]).slice(0, 2).join("");
