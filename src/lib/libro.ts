/**
 * Mi libro: las reglas puras de la sección de estudio, compartidas por las páginas, las
 * acciones y los componentes.
 *
 * Las notas siguen el método de casos: se describe el contexto, se anota lo observado, se
 * analiza por qué ocurrió, se extrae una lección y se fija una regla que aplicar la próxima
 * vez. El estado evita dar por cierta una corazonada (hipótesis → en prueba → confirmada o
 * descartada), y el repaso espaciado hace que lo aprendido se recuerde de verdad.
 */

import { sumarDias } from "@/lib/zona";

export const TIPOS_NOTA = [
  {
    valor: "observacion",
    etiqueta: "Observación",
    ayuda: "Algo que viste y quieres estudiar.",
  },
  {
    valor: "caso_estudio",
    etiqueta: "Caso de estudio",
    ayuda: "Un caso concreto analizado a fondo.",
  },
] as const;
export type TipoNota = (typeof TIPOS_NOTA)[number]["valor"];

export const ESTADOS_NOTA = [
  {
    valor: "hipotesis",
    etiqueta: "Hipótesis",
    ayuda: "Una idea todavía sin comprobar.",
    clase: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  },
  {
    valor: "en_prueba",
    etiqueta: "En prueba",
    ayuda: "La estás comprobando con más casos.",
    clase: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  },
  {
    valor: "confirmada",
    etiqueta: "Confirmada",
    ayuda: "Se cumple en varios casos: ya es una regla.",
    clase: "border-positive/40 bg-positive/10 text-positive",
  },
  {
    valor: "descartada",
    etiqueta: "Descartada",
    ayuda: "No se sostuvo. Conservarla evita repetir el error.",
    clase: "border-border bg-muted/40 text-muted-foreground",
  },
] as const;
export type EstadoNota = (typeof ESTADOS_NOTA)[number]["valor"];

export const ESTADO_MAP = Object.fromEntries(ESTADOS_NOTA.map((e) => [e.valor, e])) as Record<
  EstadoNota,
  (typeof ESTADOS_NOTA)[number]
>;
export const TIPO_MAP = Object.fromEntries(TIPOS_NOTA.map((t) => [t.valor, t])) as Record<
  TipoNota,
  (typeof TIPOS_NOTA)[number]
>;

/** Las secciones del método de casos, en el orden en que se piensan. */
export const SECCIONES_NOTA = [
  {
    campo: "contexto",
    etiqueta: "Contexto",
    ayuda: "¿En qué situación ocurrió? Mercado, momento, estructura, lo que tenías delante.",
    ejemplo: "Apertura de Londres, tendencia alcista en H4, precio llegando a un máximo previo…",
  },
  {
    campo: "observacion",
    etiqueta: "Qué observé",
    ayuda: "Solo los hechos, sin interpretar todavía.",
    ejemplo: "El precio barrió el máximo por 8 pips y volvió a caer dentro del rango.",
  },
  {
    campo: "analisis",
    etiqueta: "Por qué creo que pasó",
    ayuda: "Tu explicación. Si hay alternativas, anótalas: así se distingue lo cierto de lo cómodo.",
    ejemplo: "Había liquidez de stops sobre el máximo; el movimiento fue un barrido, no una ruptura.",
  },
  {
    campo: "leccion",
    etiqueta: "Lección",
    ayuda: "Lo que este caso enseña, en una o dos frases que puedas recordar.",
    ejemplo: "Un máximo previo muy limpio atrae un barrido antes de decidir la dirección.",
  },
  {
    campo: "accion",
    etiqueta: "Regla para la próxima vez",
    ayuda: "Qué harás distinto, de forma concreta y comprobable.",
    ejemplo: "Esperar el cierre de vela bajo el máximo barrido antes de entrar en corto.",
  },
] as const;
export type CampoSeccion = (typeof SECCIONES_NOTA)[number]["campo"];

/** Los colores con que se distinguen los temas. */
export const COLORES_TEMA = [
  { valor: "azul", etiqueta: "Azul", punto: "bg-sky-400" },
  { valor: "verde", etiqueta: "Verde", punto: "bg-emerald-400" },
  { valor: "ambar", etiqueta: "Ámbar", punto: "bg-amber-400" },
  { valor: "rojo", etiqueta: "Rojo", punto: "bg-rose-400" },
  { valor: "violeta", etiqueta: "Violeta", punto: "bg-violet-400" },
  { valor: "rosa", etiqueta: "Rosa", punto: "bg-pink-400" },
  { valor: "turquesa", etiqueta: "Turquesa", punto: "bg-teal-400" },
  { valor: "gris", etiqueta: "Gris", punto: "bg-zinc-400" },
] as const;
export type ColorTema = (typeof COLORES_TEMA)[number]["valor"];

export const COLOR_MAP = Object.fromEntries(COLORES_TEMA.map((c) => [c.valor, c])) as Record<
  ColorTema,
  (typeof COLORES_TEMA)[number]
>;

export function esColorTema(valor: unknown): valor is ColorTema {
  return typeof valor === "string" && valor in COLOR_MAP;
}

/** Punto de color de un tema; los casos sin tema usan el gris. */
export function puntoDeTema(color: string | null | undefined): string {
  return esColorTema(color) ? COLOR_MAP[color].punto : COLOR_MAP.gris.punto;
}

/** Días hasta el siguiente repaso según cuántos seguidos se han acertado. */
export const INTERVALOS_REPASO = [1, 3, 7, 14, 30, 60] as const;

export interface ResultadoRepaso {
  repasos: number;
  proximaRevision: string;
}

/**
 * Qué pasa tras repasar una nota. Acertar la aleja (1, 3, 7, 14, 30, 60 días); fallar
 * la devuelve al principio para verla mañana. `hoy` es la clave de día (AAAA-MM-DD).
 */
export function siguienteRepaso(
  repasosActuales: number,
  recordada: boolean,
  hoy: string,
): ResultadoRepaso {
  const repasos = recordada ? Math.min(repasosActuales + 1, INTERVALOS_REPASO.length) : 0;
  // La nota nace con su primer repaso a 1 día; cada acierto la aleja al siguiente intervalo.
  const dias = INTERVALOS_REPASO[Math.min(repasos, INTERVALOS_REPASO.length - 1)];
  return { repasos, proximaRevision: sumarDias(hoy, recordada ? dias : 1) };
}

/** ¿Toca repasar esta nota hoy? Una nota sin fecha de repaso no entra en la rotación. */
export function tocaRepasar(proximaRevision: string | null, hoy: string): boolean {
  return proximaRevision !== null && proximaRevision <= hoy;
}

/** Una nota entra en el repaso si tiene algo que recordar: una lección o una regla. */
export function esRepasable(nota: { leccion: string; accion: string; pregunta: string }): boolean {
  return [nota.leccion, nota.accion, nota.pregunta].some((t) => t.trim().length > 0);
}

/** Bucket privado de Supabase Storage con las fotos del libro: <user_id>/<uuid>.<ext>. */
export const BUCKET_LIBRO = "libro-imagenes";
export const TIPOS_IMAGEN_OK = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const MAX_BYTES_IMAGEN = 5 * 1024 * 1024;

export const MAX_IMAGENES_POR_REGISTRO = 30;
export const MAX_NOTAS_CORTAS = 30;
export const MAX_LARGO_NOTA_CORTA = 240;
