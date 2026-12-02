"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, Loader2, ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { repasarNota } from "@/app/(app)/libro/acciones";
import { VisorImagenes } from "@/components/libro/visor-imagenes";
import { Button } from "@/components/ui/button";
import type { NotaCompleta } from "@/lib/datos/libro";
import { plural } from "@/lib/format";
import { INTERVALOS_REPASO } from "@/lib/libro";

/** Cuántos días se aleja una nota si se recuerda ahora, según cuántos repasos seguidos lleva. */
function diasSiSeRecuerda(repasos: number): number {
  return INTERVALOS_REPASO[Math.min(repasos + 1, INTERVALOS_REPASO.length - 1)];
}

/**
 * El repaso de las notas que tocan hoy. Primero la pregunta, sin la respuesta: intentar
 * recordar antes de mirar es lo que fija el aprendizaje. Luego se revela la lección y se
 * dice con honestidad si se recordó, y de eso depende cuándo vuelve a aparecer la nota.
 */
export function SesionRepaso({ notas }: { notas: NotaCompleta[] }) {
  const router = useRouter();
  const [indice, setIndice] = useState(0);
  const [revelada, setRevelada] = useState(false);
  const [recordadas, setRecordadas] = useState(0);
  const [pendiente, iniciarTransicion] = useTransition();

  const nota = notas[indice];

  if (!nota) {
    return (
      <div className="space-y-3 rounded-lg border border-dashed border-border px-6 py-14 text-center">
        <CheckCircle2 className="mx-auto h-6 w-6 text-positive" />
        <h3 className="text-sm font-medium">
          {notas.length === 0 ? "Nada que repasar hoy" : "Repaso terminado"}
        </h3>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          {notas.length === 0
            ? "Las notas con una lección, una regla o una pregunta vuelven aquí a 1, 3, 7, 14, 30 y 60 días de haberlas recordado."
            : `Recordaste ${recordadas} de ${plural(notas.length, "nota", "notas")}. Las que fallaste vuelven mañana.`}
        </p>
      </div>
    );
  }

  function responder(recordada: boolean) {
    iniciarTransicion(async () => {
      const r = await repasarNota(nota.id, recordada);
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudo registrar el repaso.");
        return;
      }
      if (recordada) setRecordadas((n) => n + 1);
      setRevelada(false);
      setIndice((i) => i + 1);
      router.refresh();
    });
  }

  const dias = diasSiSeRecuerda(nota.repasos);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <div
          role="progressbar"
          aria-label="Progreso del repaso"
          aria-valuemin={0}
          aria-valuemax={notas.length}
          aria-valuenow={indice}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/60"
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${(indice / notas.length) * 100}%` }}
          />
        </div>
        <span className="font-mono">
          {indice + 1} / {notas.length}
        </span>
      </div>

      <article className="space-y-5 rounded-lg border border-border bg-card/40 p-5 sm:p-6">
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{nota.titulo}</p>
          <h2 className="text-lg font-semibold leading-snug">
            {nota.pregunta || "¿Qué enseña este caso y qué harás distinto la próxima vez?"}
          </h2>
        </div>

        {nota.fotos.length > 0 && <VisorImagenes fotos={nota.fotos} titulo={nota.titulo} compacto />}

        {!revelada ? (
          <div className="space-y-2 pt-1">
            <p className="text-xs text-muted-foreground">
              Intenta responder en voz alta o por escrito antes de mirar.
            </p>
            <Button onClick={() => setRevelada(true)}>
              <Eye className="h-4 w-4" />
              Mostrar la respuesta
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {nota.leccion && (
              <Respuesta etiqueta="Lección" texto={nota.leccion} />
            )}
            {nota.accion && <Respuesta etiqueta="Regla para la próxima vez" texto={nota.accion} />}
            {!nota.leccion && !nota.accion && nota.observacion && (
              <Respuesta etiqueta="Qué observé" texto={nota.observacion} />
            )}

            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-sm">¿La recordaste?</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={pendiente} onClick={() => responder(false)}>
                  {pendiente ? <Loader2 className="h-4 w-4 animate-spin" /> : <ThumbsDown className="h-4 w-4" />}
                  No · verla mañana
                </Button>
                <Button disabled={pendiente} onClick={() => responder(true)}>
                  {pendiente ? <Loader2 className="h-4 w-4 animate-spin" /> : <ThumbsUp className="h-4 w-4" />}
                  Sí · verla en {plural(dias, "día", "días")}
                </Button>
              </div>
            </div>
          </div>
        )}
      </article>

      <p className="text-center text-xs text-muted-foreground">
        <Link href={`/libro/notas/${nota.id}`} className="hover:text-foreground hover:underline">
          Abrir la nota completa
        </Link>
      </p>
    </div>
  );
}

function Respuesta({ etiqueta, texto }: { etiqueta: string; texto: string }) {
  return (
    <div className="space-y-1 rounded-md border border-primary/30 bg-primary/5 px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-primary">{etiqueta}</p>
      <p className="whitespace-pre-wrap text-sm">{texto}</p>
    </div>
  );
}
