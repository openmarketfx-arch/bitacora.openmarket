"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requerirUsuario } from "@/lib/auth";
import {
  BUCKET_LIBRO,
  COLORES_TEMA,
  ESTADOS_NOTA,
  MAX_IMAGENES_POR_REGISTRO,
  MAX_LARGO_NOTA_CORTA,
  MAX_NOTAS_CORTAS,
  TIPOS_NOTA,
  esRepasable,
  siguienteRepaso,
} from "@/lib/libro";
import { createClient } from "@/lib/supabase/server";
import { claveHoy, sumarDias } from "@/lib/zona";
import { obtenerZona } from "@/lib/zona-servidor";
import type { Resultado } from "@/app/(app)/configuracion/acciones";

export interface ResultadoLibro extends Resultado {
  /** El id del registro creado, para ir a verlo. */
  id?: string;
}

const MENSAJE_INVALIDO = "Datos inválidos.";

function primerError(error: z.ZodError): string {
  return error.issues[0]?.message ?? MENSAJE_INVALIDO;
}

/** Tras cualquier cambio se refresca toda la sección. */
function refrescar() {
  revalidatePath("/libro", "layout");
}

// ---------- Esquemas ----------

const idOpcional = z.string().uuid().nullable();

const imagenes = z
  .array(
    z.object({
      // <user_id>/<uuid>.<ext>: la pertenencia al usuario se comprueba al guardar.
      ruta: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpe?g|webp|gif)$/i, "Foto inválida."),
      pie: z.string().trim().max(300, "El pie de foto no puede pasar de 300 caracteres."),
    }),
  )
  .max(MAX_IMAGENES_POR_REGISTRO, `Máximo ${MAX_IMAGENES_POR_REGISTRO} fotos por registro.`)
  .refine((lista) => new Set(lista.map((i) => i.ruta)).size === lista.length, "Foto repetida.");

const texto = (max: number, nombre: string) =>
  z.string().trim().max(max, `${nombre} no puede pasar de ${max} caracteres.`);

const esquemaTema = z.object({
  nombre: z.string().trim().min(1, "Ponle un nombre al tema.").max(60, "Máximo 60 caracteres."),
  color: z.enum(COLORES_TEMA.map((c) => c.valor) as [string, ...string[]]),
});

const esquemaNota = z.object({
  tema_id: idOpcional,
  tipo: z.enum(TIPOS_NOTA.map((t) => t.valor) as [string, ...string[]]),
  estado: z.enum(ESTADOS_NOTA.map((e) => e.valor) as [string, ...string[]]),
  titulo: z.string().trim().min(1, "Ponle un título a la nota.").max(120, "Máximo 120 caracteres."),
  contexto: texto(4000, "El contexto"),
  observacion: texto(4000, "La observación"),
  analisis: texto(4000, "El análisis"),
  leccion: texto(4000, "La lección"),
  accion: texto(4000, "La regla"),
  pregunta: texto(300, "La pregunta de repaso"),
  fijada: z.boolean(),
  imagenes,
});

const esquemaCaso = z.object({
  tema_id: idOpcional,
  titulo: z.string().trim().min(1, "Ponle un título al caso.").max(120, "Máximo 120 caracteres."),
  fecha_caso: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida.")
    .nullable(),
  notas_cortas: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(MAX_LARGO_NOTA_CORTA, `Cada nota corta admite hasta ${MAX_LARGO_NOTA_CORTA} caracteres.`),
    )
    .max(MAX_NOTAS_CORTAS, `Máximo ${MAX_NOTAS_CORTAS} notas cortas.`),
  imagenes,
});

type Cliente = Awaited<ReturnType<typeof createClient>>;
type Dueno = "nota_id" | "caso_id";

/**
 * Deja las fotos de una nota o un caso exactamente como llegan: crea las nuevas, actualiza el
 * pie y el orden de las que siguen y borra las que ya no están, también del almacenamiento.
 * Las rutas deben colgar de la carpeta del propio usuario.
 */
async function sincronizarImagenes(
  supabase: Cliente,
  usuarioId: string,
  columna: Dueno,
  duenoId: string,
  lista: z.infer<typeof imagenes>,
): Promise<string | null> {
  if (lista.some((i) => !i.ruta.startsWith(`${usuarioId}/`))) return "Foto inválida.";

  const { data: actuales, error: errorLectura } = await supabase
    .from("libro_imagenes")
    .select("id, ruta")
    .eq(columna, duenoId);
  if (errorLectura) return errorLectura.message;

  if (lista.length > 0) {
    const { error } = await supabase.from("libro_imagenes").upsert(
      lista.map((imagen, orden) => ({
        user_id: usuarioId,
        [columna]: duenoId,
        ruta: imagen.ruta,
        pie: imagen.pie,
        orden,
      })),
      { onConflict: "ruta" },
    );
    if (error) return error.message;
  }

  const quedan = new Set(lista.map((i) => i.ruta));
  const sobran = (actuales ?? []).filter((a) => !quedan.has(a.ruta as string));
  if (sobran.length > 0) {
    await supabase
      .from("libro_imagenes")
      .delete()
      .in(
        "id",
        sobran.map((s) => s.id),
      );
    await supabase.storage.from(BUCKET_LIBRO).remove(sobran.map((s) => s.ruta as string));
  }
  return null;
}

/** Las rutas de las fotos de un registro, para borrarlas del almacenamiento al eliminarlo. */
async function rutasDe(supabase: Cliente, columna: Dueno, id: string): Promise<string[]> {
  const { data } = await supabase.from("libro_imagenes").select("ruta").eq(columna, id);
  return (data ?? []).map((f) => f.ruta as string);
}

// ---------- Temas ----------

export async function crearTema(datos: unknown): Promise<ResultadoLibro> {
  const parseado = esquemaTema.safeParse(datos);
  if (!parseado.success) return { ok: false, mensaje: primerError(parseado.error) };

  const usuario = await requerirUsuario();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("libro_temas")
    .insert({ user_id: usuario.id, ...parseado.data })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return { ok: false, mensaje: "Ya tienes un tema con ese nombre." };
    return { ok: false, mensaje: error.message };
  }
  refrescar();
  return { ok: true, id: data.id as string };
}

export async function actualizarTema(id: string, datos: unknown): Promise<ResultadoLibro> {
  const parseado = esquemaTema.safeParse(datos);
  if (!parseado.success) return { ok: false, mensaje: primerError(parseado.error) };

  await requerirUsuario();
  const supabase = await createClient();
  const { error } = await supabase.from("libro_temas").update(parseado.data).eq("id", id);

  if (error) {
    if (error.code === "23505") return { ok: false, mensaje: "Ya tienes un tema con ese nombre." };
    return { ok: false, mensaje: error.message };
  }
  refrescar();
  return { ok: true };
}

/** Borrar un tema no borra sus notas ni sus casos: pasan a "sin tema". */
export async function eliminarTema(id: string): Promise<ResultadoLibro> {
  await requerirUsuario();
  const supabase = await createClient();
  const { error } = await supabase.from("libro_temas").delete().eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  return { ok: true };
}

// ---------- Notas de estudio ----------

export async function crearNota(datos: unknown): Promise<ResultadoLibro> {
  const parseado = esquemaNota.safeParse(datos);
  if (!parseado.success) return { ok: false, mensaje: primerError(parseado.error) };
  const { imagenes: fotos, ...nota } = parseado.data;

  const usuario = await requerirUsuario();
  const supabase = await createClient();
  const hoy = claveHoy(await obtenerZona());

  // Con algo que recordar, la nota entra en el repaso desde mañana.
  const { data, error } = await supabase
    .from("libro_notas")
    .insert({
      user_id: usuario.id,
      ...nota,
      repasos: 0,
      proxima_revision: esRepasable(nota) ? sumarDias(hoy, 1) : null,
    })
    .select("id")
    .single();
  if (error) return { ok: false, mensaje: error.message };

  const id = data.id as string;
  const errorFotos = await sincronizarImagenes(supabase, usuario.id, "nota_id", id, fotos);
  if (errorFotos) {
    await supabase.from("libro_notas").delete().eq("id", id);
    return { ok: false, mensaje: `No se pudieron guardar las fotos: ${errorFotos}` };
  }

  refrescar();
  return { ok: true, id };
}

export async function actualizarNota(id: string, datos: unknown): Promise<ResultadoLibro> {
  const parseado = esquemaNota.safeParse(datos);
  if (!parseado.success) return { ok: false, mensaje: primerError(parseado.error) };
  const { imagenes: fotos, ...nota } = parseado.data;

  const usuario = await requerirUsuario();
  const supabase = await createClient();

  const { data: actual } = await supabase
    .from("libro_notas")
    .select("proxima_revision, repasos")
    .eq("id", id)
    .maybeSingle();
  if (!actual) return { ok: false, mensaje: "No se encontró la nota." };

  // Si deja de tener algo que recordar sale del repaso; si lo gana, entra desde mañana.
  const hoy = claveHoy(await obtenerZona());
  const repasable = esRepasable(nota);
  const proxima = repasable ? (actual.proxima_revision ?? sumarDias(hoy, 1)) : null;

  const { error } = await supabase
    .from("libro_notas")
    .update({
      ...nota,
      proxima_revision: proxima,
      repasos: repasable ? actual.repasos : 0,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return { ok: false, mensaje: error.message };

  const errorFotos = await sincronizarImagenes(supabase, usuario.id, "nota_id", id, fotos);
  if (errorFotos) return { ok: false, mensaje: `No se pudieron guardar las fotos: ${errorFotos}` };

  refrescar();
  return { ok: true, id };
}

export async function eliminarNota(id: string): Promise<ResultadoLibro> {
  await requerirUsuario();
  const supabase = await createClient();

  const rutas = await rutasDe(supabase, "nota_id", id);
  const { error } = await supabase.from("libro_notas").delete().eq("id", id);
  if (error) return { ok: false, mensaje: error.message };

  // Las filas de fotos se van en cascada; los archivos hay que borrarlos aparte.
  if (rutas.length > 0) await supabase.storage.from(BUCKET_LIBRO).remove(rutas);
  refrescar();
  return { ok: true };
}

export async function fijarNota(id: string, fijada: boolean): Promise<ResultadoLibro> {
  await requerirUsuario();
  const supabase = await createClient();
  const { error } = await supabase.from("libro_notas").update({ fijada }).eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  return { ok: true };
}

export async function cambiarEstadoNota(id: string, estado: unknown): Promise<ResultadoLibro> {
  const parseado = esquemaNota.shape.estado.safeParse(estado);
  if (!parseado.success) return { ok: false, mensaje: MENSAJE_INVALIDO };

  await requerirUsuario();
  const supabase = await createClient();
  const { error } = await supabase
    .from("libro_notas")
    .update({ estado: parseado.data, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  return { ok: true };
}

/** Registra un repaso: acertar aleja la nota (1, 3, 7, 14, 30, 60 días); fallar la trae a mañana. */
export async function repasarNota(id: string, recordada: boolean): Promise<ResultadoLibro> {
  await requerirUsuario();
  const supabase = await createClient();

  const { data: nota } = await supabase
    .from("libro_notas")
    .select("repasos, proxima_revision")
    .eq("id", id)
    .maybeSingle();
  if (!nota || nota.proxima_revision === null) {
    return { ok: false, mensaje: "Esta nota no está en el repaso." };
  }

  const hoy = claveHoy(await obtenerZona());
  const { repasos, proximaRevision } = siguienteRepaso(nota.repasos as number, recordada, hoy);

  const { error } = await supabase
    .from("libro_notas")
    .update({ repasos, proxima_revision: proximaRevision })
    .eq("id", id);
  if (error) return { ok: false, mensaje: error.message };
  refrescar();
  return { ok: true };
}

// ---------- Galería de casos ----------

export async function crearCaso(datos: unknown): Promise<ResultadoLibro> {
  const parseado = esquemaCaso.safeParse(datos);
  if (!parseado.success) return { ok: false, mensaje: primerError(parseado.error) };
  const { imagenes: fotos, ...caso } = parseado.data;

  const usuario = await requerirUsuario();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("libro_casos")
    .insert({ user_id: usuario.id, ...caso })
    .select("id")
    .single();
  if (error) return { ok: false, mensaje: error.message };

  const id = data.id as string;
  const errorFotos = await sincronizarImagenes(supabase, usuario.id, "caso_id", id, fotos);
  if (errorFotos) {
    await supabase.from("libro_casos").delete().eq("id", id);
    return { ok: false, mensaje: `No se pudieron guardar las fotos: ${errorFotos}` };
  }

  refrescar();
  return { ok: true, id };
}

export async function actualizarCaso(id: string, datos: unknown): Promise<ResultadoLibro> {
  const parseado = esquemaCaso.safeParse(datos);
  if (!parseado.success) return { ok: false, mensaje: primerError(parseado.error) };
  const { imagenes: fotos, ...caso } = parseado.data;

  const usuario = await requerirUsuario();
  const supabase = await createClient();

  const { data: existe } = await supabase.from("libro_casos").select("id").eq("id", id).maybeSingle();
  if (!existe) return { ok: false, mensaje: "No se encontró el caso." };

  const { error } = await supabase
    .from("libro_casos")
    .update({ ...caso, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, mensaje: error.message };

  const errorFotos = await sincronizarImagenes(supabase, usuario.id, "caso_id", id, fotos);
  if (errorFotos) return { ok: false, mensaje: `No se pudieron guardar las fotos: ${errorFotos}` };

  refrescar();
  return { ok: true, id };
}

export async function eliminarCaso(id: string): Promise<ResultadoLibro> {
  await requerirUsuario();
  const supabase = await createClient();

  const rutas = await rutasDe(supabase, "caso_id", id);
  const { error } = await supabase.from("libro_casos").delete().eq("id", id);
  if (error) return { ok: false, mensaje: error.message };

  if (rutas.length > 0) await supabase.storage.from(BUCKET_LIBRO).remove(rutas);
  refrescar();
  return { ok: true };
}
