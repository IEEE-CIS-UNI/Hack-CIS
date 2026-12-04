/** El jurado de HACK[CIS] UNI 2026: el de cada track (de la empresa sponsor) y el general de la Gran Final. */
export type Jurado = {
  nombre: string; cargo: string; empresa: string;
  foto?: string;            // silueta recortada (PNG/WebP con fondo transparente); sin foto, sus iniciales
  logo?: string; logoAlto?: number; // logo blanco de la empresa y su alto en px (22 por defecto)
  track?: string; dorado?: boolean;
};

export const JURADO_TRACKS: Jurado[] = [
  { nombre: "Bryan Vera", cargo: "Cloud Specialist", empresa: "Zeia", foto: "/fotos/jurados/silueta/bryan-vera.webp", logo: "/logos/zeia-blanco.png", track: "IA & Energía" },
  { nombre: "Jesús Ramírez", cargo: "CEO", empresa: "Manantial", foto: "/fotos/jurados/silueta/jesus-ramirez.webp", logo: "/logos/manantial.png", logoAlto: 30, track: "IA & Educación" },
  { nombre: "Henry Saldaña", cargo: "COO", empresa: "Millennium", foto: "/fotos/jurados/silueta/henry-saldana.webp", logo: "/logos/millennium-blanco.png", logoAlto: 40, track: "IA & Fintech" },
];

export const JURADO_GENERAL: Jurado[] = [
  { nombre: "Aldo Díaz", cargo: "Product Designer", empresa: "Yape", foto: "/fotos/jurados/silueta/aldo-diaz.webp" },
  { nombre: "José Guerra", cargo: "Cloud Engineer", empresa: "AXMOS Technologies", foto: "/fotos/jurados/silueta/jose-guerra.webp" },
  { nombre: "Arturo Linares", cargo: "CTO", empresa: "A4F", foto: "/fotos/jurados/silueta/arturo-linares.webp" },
];
/** Lugares del jurado general que aún no se anuncian. */
export const GENERAL_POR_REVELAR = 0;

export const iniciales = (n: string) => n.split(" ").map((p) => p[0]).slice(0, 2).join("");
