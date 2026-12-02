"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { actualizarCaso, crearCaso } from "@/app/(app)/libro/acciones";
import { SelectorTema } from "@/components/libro/selector-tema";
import {
  SubidorImagenes,
  descartarNuevas,
  type FotoForm,
} from "@/components/libro/subidor-imagenes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CasoCompleto, TemaLibro } from "@/lib/datos/libro";
import { MAX_LARGO_NOTA_CORTA, MAX_NOTAS_CORTAS } from "@/lib/libro";

interface Props {
  temas: TemaLibro[];
  /** Presente al editar; ausente al crear. */
  caso?: CasoCompleto;
  /** El tema con el que arranca un caso nuevo (el que se estaba filtrando). */
  temaInicial?: string | null;
}

export function FormularioCaso({ temas: temasIniciales, caso, temaInicial = null }: Props) {
  const router = useRouter();
  const [temas, setTemas] = useState(temasIniciales);
  const [temaId, setTemaId] = useState<string | null>(caso ? caso.tema_id : temaInicial);
  const [titulo, setTitulo] = useState(caso?.titulo ?? "");
  const [fecha, setFecha] = useState(caso?.fecha_caso ?? "");
  const [notas, setNotas] = useState<string[]>(caso?.notas_cortas ?? []);
  const [borrador, setBorrador] = useState("");
  const [fotos, setFotos] = useState<FotoForm[]>(
    (caso?.fotos ?? []).map((f) => ({ ruta: f.ruta, pie: f.pie, url: f.url, nueva: false })),
  );
  const [pendiente, iniciarTransicion] = useTransition();

  const volver = caso ? `/libro/casos/${caso.id}` : "/libro?vista=galeria";

  function agregarNota() {
    const limpia = borrador.trim();
    if (!limpia) return;
    if (notas.length >= MAX_NOTAS_CORTAS) {
      toast.error(`Máximo ${MAX_NOTAS_CORTAS} notas cortas por caso.`);
      return;
    }
    setNotas((previas) => [...previas, limpia]);
    setBorrador("");
  }

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    iniciarTransicion(async () => {
      // Lo que quedó a medio escribir en el campo de nota corta también se guarda.
      const pendienteDeAgregar = borrador.trim();
      const datos = {
        tema_id: temaId,
        titulo,
        fecha_caso: fecha || null,
        notas_cortas: pendienteDeAgregar ? [...notas, pendienteDeAgregar] : notas,
        imagenes: fotos.map(({ ruta, pie }) => ({ ruta, pie })),
      };
      const r = caso ? await actualizarCaso(caso.id, datos) : await crearCaso(datos);
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudo guardar el caso.");
        return;
      }
      toast.success(caso ? "Caso actualizado." : "Caso guardado en la galería.");
      router.push(`/libro/casos/${r.id ?? caso?.id}`);
      router.refresh();
    });
  }

  async function cancelar() {
    await descartarNuevas(fotos);
    router.push(volver);
  }

  return (
    <form onSubmit={guardar} className="space-y-8">
      <div className="space-y-2">
        <Label htmlFor="titulo-caso">Título del caso</Label>
        <Input
          id="titulo-caso"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          maxLength={120}
          required
          autoFocus={!caso}
          placeholder="EURUSD, barrido del máximo de Asia en la apertura de Londres"
          className="text-base"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="tema-caso">Tema</Label>
          <SelectorTema
            id="tema-caso"
            temas={temas}
            valor={temaId}
            onChange={setTemaId}
            onTemaCreado={(t) => setTemas((previos) => [...previos, t])}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="fecha-caso">Fecha del caso</Label>
          <Input
            id="fecha-caso"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">Cuándo ocurrió, no cuándo lo registras.</p>
        </div>
      </div>

      <section className="space-y-2">
        <div>
          <h2 className="text-sm font-semibold">Fotos del caso</h2>
          <p className="text-xs text-muted-foreground">
            Las que hagan falta, en orden: la primera es la portada en la galería. Una secuencia
            (antes, durante, después) cuenta el caso mejor que una sola imagen.
          </p>
        </div>
        <SubidorImagenes valor={fotos} onChange={setFotos} />
      </section>

      <section className="space-y-2">
        <div>
          <h2 className="text-sm font-semibold">Notas cortas</h2>
          <p className="text-xs text-muted-foreground">
            Una idea por nota, de hasta {MAX_LARGO_NOTA_CORTA} caracteres: lo que notaste, lo que
            confirma o contradice otros casos. Para un análisis largo usa una nota de estudio.
          </p>
        </div>

        {notas.length > 0 && (
          <ul className="space-y-1.5">
            {notas.map((nota, i) => (
              <li
                key={`${i}-${nota}`}
                className="flex items-start gap-2 rounded-md border border-border bg-card/40 px-3 py-2"
              >
                <span className="mt-0.5 font-mono text-[11px] text-muted-foreground">{i + 1}</span>
                <span className="flex-1 whitespace-pre-wrap break-words text-sm">{nota}</span>
                <button
                  type="button"
                  aria-label={`Quitar la nota ${i + 1}`}
                  onClick={() => setNotas((previas) => previas.filter((_, j) => j !== i))}
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex gap-2">
          <Input
            value={borrador}
            onChange={(e) => setBorrador(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                agregarNota();
              }
            }}
            maxLength={MAX_LARGO_NOTA_CORTA}
            placeholder="Escribe una nota corta y pulsa Enter"
            aria-label="Nueva nota corta"
          />
          <Button type="button" variant="outline" onClick={agregarNota} disabled={!borrador.trim()}>
            <Plus className="h-4 w-4" />
            Añadir
          </Button>
        </div>
      </section>

      <div className="flex justify-end gap-2 border-t border-border pt-5">
        <Button type="button" variant="ghost" onClick={() => void cancelar()} disabled={pendiente}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pendiente || !titulo.trim()}>
          {pendiente && <Loader2 className="h-4 w-4 animate-spin" />}
          {caso ? "Guardar cambios" : "Guardar caso"}
        </Button>
      </div>
    </form>
  );
}
