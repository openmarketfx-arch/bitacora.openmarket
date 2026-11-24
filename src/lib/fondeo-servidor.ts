import { listarOperaciones } from "@/lib/datos/operaciones";
import { evaluarPrueba } from "@/lib/datos/fondeo";
import { createClient } from "@/lib/supabase/server";
import type { TradingAccount } from "@/lib/types";
import { obtenerZona } from "@/lib/zona-servidor";

/**
 * Pone al día las pruebas de fondeo en curso.
 *
 * Si una prueba sobrepasó un límite de pérdida, queda como "fallida". Pasar de fase y
 * aprobar la prueba no se hace aquí: lo confirma el usuario. Solo se escribe cuando hay
 * un resultado nuevo, así que llamarla de más no cuesta nada: sin pruebas en curso no
 * hace ninguna consulta de operaciones.
 *
 * Se llama después de registrar, cerrar o editar una operación y al abrir el dashboard.
 * Nunca lanza: una prueba que no se pudo actualizar no debe tumbar la acción que la llamó.
 */
export async function sincronizarPruebasFondeo(): Promise<void> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("trading_accounts")
      .select("*")
      .eq("tipo", "prueba_fondeo")
      .eq("prueba_estado", "en_curso");

    const enCurso = (data ?? []) as TradingAccount[];
    if (enCurso.length === 0) return;

    const [operaciones, zona] = await Promise.all([
      listarOperaciones({ limite: 2000 }),
      obtenerZona(),
    ]);

    for (const cuenta of enCurso) {
      // Aprobar no es automático: al llegar al objetivo de la última fase el usuario lo confirma
      // (confirmarFase). Aquí solo se da por perdida la prueba que superó un límite.
      const evaluacion = evaluarPrueba(cuenta, operaciones, zona);
      if (!evaluacion || evaluacion.estado !== "fallida") continue;

      // El filtro por estado evita pisar una resolución que otra petición ya guardó.
      await supabase
        .from("trading_accounts")
        .update({ prueba_estado: "fallida", prueba_resuelta_en: evaluacion.resueltaEn })
        .eq("id", cuenta.id)
        .eq("prueba_estado", "en_curso");
    }
  } catch {
    // Se reintenta en la siguiente llamada.
  }
}
