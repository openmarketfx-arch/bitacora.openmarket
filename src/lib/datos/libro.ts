import { BUCKET_LIBRO, type EstadoNota, type TipoNota } from "@/lib/libro";
import { createClient } from "@/lib/supabase/server";

export interface TemaLibro {
  id: string;
  nombre: string;
  color: string;
}

export interface NotaLibro {
  id: string;
  tema_id: string | null;
  tipo: TipoNota;
  estado: EstadoNota;
  titulo: string;
  contexto: string;
  observacion: string;
  analisis: string;
  leccion: string;
  accion: string;
  pregunta: string;
  fijada: boolean;
  repasos: number;
  proxima_revision: string | null;
  created_at: string;
  updated_at: string;
}

/** Una foto de una nota o de un caso, con su URL firmada de corta vida. */
export interface ImagenLibro {
  id: string;
  ruta: string;
  pie: string;
  orden: number;
  url: string | null;
}

export interface NotaResumen extends NotaLibro {
  imagenes: number;
}

export interface NotaCompleta extends NotaLibro {
  fotos: ImagenLibro[];
}

export interface CasoLibro {
  id: string;
  tema_id: string | null;
  titulo: string;
  fecha_caso: string | null;
  notas_cortas: string[];
  created_at: string;
  updated_at: string;
}

export interface CasoResumen extends CasoLibro {
  imagenes: number;
  /** URL firmada de la primera foto, para la miniatura. */
  portada: string | null;
}

export interface CasoCompleto extends CasoLibro {
  fotos: ImagenLibro[];
}

/** URLs firmadas (1 h) de varias rutas del bucket privado, en una sola llamada. */
async function firmar(rutas: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>();
  if (rutas.length === 0) return urls;

  const supabase = await createClient();
  const { data } = await supabase.storage.from(BUCKET_LIBRO).createSignedUrls(rutas, 60 * 60);
  for (const fila of data ?? []) {
    if (fila.path && fila.signedUrl) urls.set(fila.path, fila.signedUrl);
  }
  return urls;
}

export async function listarTemas(): Promise<TemaLibro[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("libro_temas")
    .select("id, nombre, color")
    .order("nombre", { ascending: true });
  return (data ?? []) as TemaLibro[];
}

/** Todas las notas, las fijadas primero y luego las tocadas más recientemente. */
export async function listarNotas(): Promise<NotaResumen[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("libro_notas")
    .select("*, imagenes:libro_imagenes(count)")
    .order("fijada", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(1000);

  return (data ?? []).map((n) => {
    const { imagenes, ...resto } = n as NotaLibro & { imagenes: { count: number }[] };
    return { ...resto, imagenes: imagenes?.[0]?.count ?? 0 };
  });
}

async function fotosDe(columna: "nota_id" | "caso_id", id: string): Promise<ImagenLibro[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("libro_imagenes")
    .select("id, ruta, pie, orden")
    .eq(columna, id)
    .order("orden", { ascending: true })
    .order("created_at", { ascending: true });

  const filas = (data ?? []) as Omit<ImagenLibro, "url">[];
  const urls = await firmar(filas.map((f) => f.ruta));
  return filas.map((f) => ({ ...f, url: urls.get(f.ruta) ?? null }));
}

export async function obtenerNota(id: string): Promise<NotaCompleta | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("libro_notas").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  return { ...(data as NotaLibro), fotos: await fotosDe("nota_id", id) };
}

/** Los casos de la galería, con su miniatura y cuántas fotos tienen. */
export async function listarCasos(): Promise<CasoResumen[]> {
  const supabase = await createClient();
  const [{ data: casos }, { data: fotos }] = await Promise.all([
    supabase.from("libro_casos").select("*").order("created_at", { ascending: false }).limit(1000),
    supabase
      .from("libro_imagenes")
      .select("caso_id, ruta, orden, created_at")
      .not("caso_id", "is", null)
      .order("orden", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  const portadas = new Map<string, string>();
  const cuenta = new Map<string, number>();
  for (const f of (fotos ?? []) as { caso_id: string; ruta: string }[]) {
    cuenta.set(f.caso_id, (cuenta.get(f.caso_id) ?? 0) + 1);
    if (!portadas.has(f.caso_id)) portadas.set(f.caso_id, f.ruta);
  }

  const urls = await firmar(Array.from(portadas.values()));
  return ((casos ?? []) as CasoLibro[]).map((c) => ({
    ...c,
    imagenes: cuenta.get(c.id) ?? 0,
    portada: urls.get(portadas.get(c.id) ?? "") ?? null,
  }));
}

export async function obtenerCaso(id: string): Promise<CasoCompleto | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("libro_casos").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  return { ...(data as CasoLibro), fotos: await fotosDe("caso_id", id) };
}

/** Las notas que hoy toca repasar, las más atrasadas primero, con sus fotos. */
export async function listarParaRepasar(hoy: string): Promise<NotaCompleta[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("libro_notas")
    .select("*")
    .not("proxima_revision", "is", null)
    .lte("proxima_revision", hoy)
    .order("proxima_revision", { ascending: true })
    .limit(200);

  const notas = (data ?? []) as NotaLibro[];
  if (notas.length === 0) return [];

  const { data: fotos } = await supabase
    .from("libro_imagenes")
    .select("id, nota_id, ruta, pie, orden")
    .in(
      "nota_id",
      notas.map((n) => n.id),
    )
    .order("orden", { ascending: true });

  const filas = (fotos ?? []) as (Omit<ImagenLibro, "url"> & { nota_id: string })[];
  const urls = await firmar(filas.map((f) => f.ruta));

  return notas.map((n) => ({
    ...n,
    fotos: filas
      .filter((f) => f.nota_id === n.id)
      .map(({ nota_id: _omitida, ...f }) => ({ ...f, url: urls.get(f.ruta) ?? null })),
  }));
}

/** Cuántas notas tocan hoy, para el aviso de la sección. */
export async function contarPorRepasar(hoy: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("libro_notas")
    .select("id", { count: "exact", head: true })
    .not("proxima_revision", "is", null)
    .lte("proxima_revision", hoy);
  return count ?? 0;
}
