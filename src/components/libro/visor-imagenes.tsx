"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ImagenLibro } from "@/lib/datos/libro";
import { cn } from "@/lib/utils";

interface Props {
  fotos: ImagenLibro[];
  /** Cómo se llama el registro, para el lector de pantalla. */
  titulo: string;
  /** Cuántas columnas ocupa la rejilla de miniaturas. */
  compacto?: boolean;
}

/** Las fotos de un registro: miniaturas con su pie, y un visor grande con flechas al abrirlas. */
export function VisorImagenes({ fotos, titulo, compacto = false }: Props) {
  const [abierta, setAbierta] = useState<number | null>(null);

  useEffect(() => {
    if (abierta === null) return;
    function alTeclear(e: KeyboardEvent) {
      if (e.key === "ArrowRight") setAbierta((i) => (i === null ? i : Math.min(i + 1, fotos.length - 1)));
      if (e.key === "ArrowLeft") setAbierta((i) => (i === null ? i : Math.max(i - 1, 0)));
    }
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [abierta, fotos.length]);

  if (fotos.length === 0) return null;
  const actual = abierta === null ? null : fotos[abierta];

  return (
    <>
      <ul className={cn("grid gap-3", compacto ? "grid-cols-2 sm:grid-cols-3" : "sm:grid-cols-2")}>
        {fotos.map((foto, i) => (
          <li key={foto.id} className="space-y-1.5">
            <button
              type="button"
              onClick={() => setAbierta(i)}
              aria-label={`Ampliar la foto ${i + 1} de ${titulo}`}
              className="group relative block w-full overflow-hidden rounded-lg border border-border bg-muted focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {foto.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={foto.url}
                  alt={foto.pie || `Foto ${i + 1} de ${titulo}`}
                  className="aspect-video w-full object-cover transition-transform group-hover:scale-[1.02]"
                />
              ) : (
                <div className="flex aspect-video items-center justify-center">
                  <ImageOff className="h-5 w-5 text-muted-foreground" />
                </div>
              )}
              <span className="absolute left-1.5 top-1.5 rounded bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">
                {i + 1}/{fotos.length}
              </span>
            </button>
            {foto.pie && <p className="text-xs text-muted-foreground">{foto.pie}</p>}
          </li>
        ))}
      </ul>

      <Dialog open={actual !== null} onOpenChange={(a) => !a && setAbierta(null)}>
        <DialogContent className="max-w-5xl gap-3">
          <DialogTitle className="sr-only">
            {titulo}: foto {(abierta ?? 0) + 1} de {fotos.length}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Usa las flechas del teclado para pasar de una foto a otra.
          </DialogDescription>
          {actual?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={actual.url}
              alt={actual.pie || titulo}
              className="max-h-[75vh] w-full rounded-md object-contain"
            />
          ) : (
            <div className="flex h-60 items-center justify-center">
              <ImageOff className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Foto anterior"
              disabled={abierta === 0}
              onClick={() => setAbierta((i) => (i === null ? i : i - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border transition-colors hover:bg-accent disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="min-w-0 flex-1 text-center text-sm text-muted-foreground">
              {actual?.pie || `Foto ${(abierta ?? 0) + 1} de ${fotos.length}`}
            </p>
            <button
              type="button"
              aria-label="Foto siguiente"
              disabled={abierta === fotos.length - 1}
              onClick={() => setAbierta((i) => (i === null ? i : i + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-md border border-border transition-colors hover:bg-accent disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
