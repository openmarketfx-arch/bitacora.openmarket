"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requerirUsuario } from "@/lib/auth";
import { evaluarPrueba } from "@/lib/datos/fondeo";
import { listarOperaciones } from "@/lib/datos/operaciones";
import { revalidarRiesgo } from "@/lib/revalidar-riesgo";
import { createClient } from "@/lib/supabase/server";
import type { TradingAccount } from "@/lib/types";
import { obtenerZona } from "@/lib/zona-servidor";
import type { Resultado } from "@/app/(app)/configuracion/acciones";

export interface ResultadoFase extends Resultado {
  /** La prueba quedó aprobada: la cuenta pasó a ser fondeada. */
  aprobada?: boolean;
}

/**
 * El usuario confirma que la fase actual de su prueba de fondeo está superada y pasa a la
 * siguiente. Si era la última, la prueba queda aprobada y la cuenta pasa a ser fondeada.
 *
 * Nada avanza solo: al llegar al objetivo todavía pueden faltar operaciones por registrar, y
 * si son pérdidas el objetivo deja de estar cumplido. Por eso solo se confirma lo que se
 * cumple ahora mismo, y se guarda el último cierre como corte: lo que se registre después
 * cuenta para la fase siguiente.
 */
export async function confirmarFase(cuentaId: unknown): Promise<ResultadoFase> {
  const id = z.string().uuid().safeParse(cuentaId);
  if (!id.success) return { ok: false, mensaje: "Cuenta inválida." };

  await requerirUsuario();
  const supabase = await createClient();

  // RLS limita la lectura a las cuentas del usuario.
  const { data } = await supabase.from("trading_accounts").select("*").eq("id", id.data).maybeSingle();
  const cuenta = data as TradingAccount | null;
  if (!cuenta) return { ok: false, mensaje: "No se encontró la cuenta." };
  if (cuenta.tipo !== "prueba_fondeo" || cuenta.prueba_estado !== "en_curso") {
    return { ok: false, mensaje: "Esta cuenta no tiene una prueba en curso." };
  }

  const [operaciones, zona] = await Promise.all([listarOperaciones({ limite: 2000 }), obtenerZona()]);
  const evaluacion = evaluarPrueba(cuenta, operaciones, zona);
  if (!evaluacion || evaluacion.estado !== "en_curso") {
    return { ok: false, mensaje: "La prueba ya no está en curso." };
  }
  if (!evaluacion.objetivoAlcanzado || !evaluacion.ultimoCierreEn) {
    return { ok: false, mensaje: "La fase todavía no ha llegado a su objetivo." };
  }

  const corte = evaluacion.ultimoCierreEn;
  const confirmadas = [...(cuenta.prueba_fases_confirmadas ?? []), corte];
  const aprobada = evaluacion.esUltimaFase;

  // El filtro por estado evita pisar una resolución que otra petición ya guardó.
  const { data: filas, error } = await supabase
    .from("trading_accounts")
    .update(
      aprobada
        ? {
            tipo: "fondeada",
            prueba_estado: "aprobada",
            prueba_resuelta_en: corte,
            prueba_fases_confirmadas: confirmadas,
          }
        : { prueba_fases_confirmadas: confirmadas },
    )
    .eq("id", cuenta.id)
    .eq("prueba_estado", "en_curso")
    .select("id");

  if (error) return { ok: false, mensaje: error.message };
  if (!filas || filas.length === 0) {
    return { ok: false, mensaje: "La prueba cambió mientras tanto. Recarga la página." };
  }

  revalidarRiesgo();
  revalidatePath("/");
  revalidatePath("/operaciones");
  revalidatePath("/configuracion");
  return { ok: true, aprobada };
}
