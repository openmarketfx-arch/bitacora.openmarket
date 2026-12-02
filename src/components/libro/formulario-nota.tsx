"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Pin } from "lucide-react";
import { toast } from "sonner";
import { actualizarNota, crearNota } from "@/app/(app)/libro/acciones";
import { SelectorTema } from "@/components/libro/selector-tema";
import {
  SubidorImagenes,
  descartarNuevas,
  type FotoForm,
} from "@/components/libro/subidor-imagenes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { NotaCompleta, TemaLibro } from "@/lib/datos/libro";
import {
  ESTADOS_NOTA,
  ESTADO_MAP,
  SECCIONES_NOTA,
  TIPOS_NOTA,
  type CampoSeccion,
  type EstadoNota,
  type TipoNota,
} from "@/lib/libro";
import { cn } from "@/lib/utils";

interface Props {
  temas: TemaLibro[];
  /** Presente al editar; ausente al crear. */
  nota?: NotaCompleta;
  /** El tema con el que arranca una nota nueva (el que se estaba mirando). */
  temaInicial?: string | null;
}

export function FormularioNota({ temas: temasIniciales, nota, temaInicial = null }: Props) {
  const router = useRouter();
  const [temas, setTemas] = useState(temasIniciales);
  const [temaId, setTemaId] = useState<string | null>(nota ? nota.tema_id : temaInicial);
  const [tipo, setTipo] = useState<TipoNota>(nota?.tipo ?? "observacion");
  const [estado, setEstado] = useState<EstadoNota>(nota?.estado ?? "hipotesis");
  const [titulo, setTitulo] = useState(nota?.titulo ?? "");
  const [fijada, setFijada] = useState(nota?.fijada ?? false);
  const [pregunta, setPregunta] = useState(nota?.pregunta ?? "");
  const [secciones, setSecciones] = useState<Record<CampoSeccion, string>>({
    contexto: nota?.contexto ?? "",
    observacion: nota?.observacion ?? "",
    analisis: nota?.analisis ?? "",
    leccion: nota?.leccion ?? "",
    accion: nota?.accion ?? "",
  });
  const [fotos, setFotos] = useState<FotoForm[]>(
    (nota?.fotos ?? []).map((f) => ({ ruta: f.ruta, pie: f.pie, url: f.url, nueva: false })),
  );
  const [pendiente, iniciarTransicion] = useTransition();

  const volver = nota ? `/libro/notas/${nota.id}` : "/libro";

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    iniciarTransicion(async () => {
      const datos = {
        tema_id: temaId,
        tipo,
        estado,
        titulo,
        ...secciones,
        pregunta,
        fijada,
        imagenes: fotos.map(({ ruta, pie }) => ({ ruta, pie })),
      };
      const r = nota ? await actualizarNota(nota.id, datos) : await crearNota(datos);
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudo guardar la nota.");
        return;
      }
      toast.success(nota ? "Nota actualizada." : "Nota guardada.");
      router.push(`/libro/notas/${r.id ?? nota?.id}`);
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
        <Label htmlFor="titulo-nota">Título</Label>
        <Input
          id="titulo-nota"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          maxLength={120}
          required
          autoFocus={!nota}
          placeholder="Una frase que describa lo observado"
          className="text-base"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Tipo</Label>
          <div className="grid grid-cols-2 gap-1 rounded-md border border-border p-1">
            {TIPOS_NOTA.map((t) => (
              <button
                key={t.valor}
                type="button"
                aria-pressed={tipo === t.valor}
                onClick={() => setTipo(t.valor)}
                className={cn(
                  "rounded px-3 py-1.5 text-sm transition-colors",
                  tipo === t.valor
                    ? "bg-primary/15 font-medium text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.etiqueta}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {TIPOS_NOTA.find((t) => t.valor === tipo)?.ayuda}
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="tema-nota">Tema</Label>
          <SelectorTema
            id="tema-nota"
            temas={temas}
            valor={temaId}
            onChange={setTemaId}
            onTemaCreado={(t) => setTemas((previos) => [...previos, t])}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>¿Qué tan firme es esta idea?</Label>
        <div className="grid grid-cols-2 gap-1 rounded-md border border-border p-1 sm:grid-cols-4">
          {ESTADOS_NOTA.map((e) => (
            <button
              key={e.valor}
              type="button"
              aria-pressed={estado === e.valor}
              onClick={() => setEstado(e.valor)}
              className={cn(
                "rounded border px-3 py-1.5 text-sm transition-colors",
                estado === e.valor
                  ? e.clase
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {e.etiqueta}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{ESTADO_MAP[estado].ayuda}</p>
      </div>

      <section className="space-y-5">
        <div>
          <h2 className="text-sm font-semibold">Método de casos</h2>
          <p className="text-xs text-muted-foreground">
            Escribirlo en este orden separa lo que viste de lo que crees y obliga a cerrar con algo
            que puedas aplicar. Rellena lo que aplique: ninguna sección es obligatoria.
          </p>
        </div>

        {SECCIONES_NOTA.map((s, i) => (
          <div key={s.campo} className="space-y-1.5">
            <Label htmlFor={`seccion-${s.campo}`} className="flex items-baseline gap-2">
              <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
              {s.etiqueta}
            </Label>
            <p className="text-xs text-muted-foreground">{s.ayuda}</p>
            <Textarea
              id={`seccion-${s.campo}`}
              value={secciones[s.campo]}
              onChange={(e) => setSecciones((prev) => ({ ...prev, [s.campo]: e.target.value }))}
              maxLength={4000}
              rows={s.campo === "leccion" || s.campo === "accion" ? 3 : 4}
              placeholder={s.ejemplo}
            />
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <div>
          <Label htmlFor="pregunta-nota">Pregunta de repaso</Label>
          <p className="pt-1 text-xs text-muted-foreground">
            Recordar sin mirar fija mucho más que releer. Escribe una pregunta cuya respuesta sea
            tu lección; en el repaso se te muestra primero la pregunta. Si la dejas vacía, se
            repasa la lección tal cual.
          </p>
        </div>
        <Input
          id="pregunta-nota"
          value={pregunta}
          onChange={(e) => setPregunta(e.target.value)}
          maxLength={300}
          placeholder="¿Qué suele pasar cuando el precio llega a un máximo muy limpio?"
        />
      </section>

      <section className="space-y-2">
        <div>
          <h2 className="text-sm font-semibold">Fotos</h2>
          <p className="text-xs text-muted-foreground">
            Gráficos, capturas o esquemas. Ponles un pie que diga qué mirar: dentro de un mes
            será lo que te ahorre volver a analizarlo.
          </p>
        </div>
        <SubidorImagenes valor={fotos} onChange={setFotos} />
      </section>

      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
        <button
          type="button"
          aria-pressed={fijada}
          onClick={() => setFijada((v) => !v)}
          className={cn(
            "flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-colors",
            fijada
              ? "border-primary/50 bg-primary/10 text-primary"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          <Pin className="h-3.5 w-3.5" />
          {fijada ? "Fijada arriba" : "Fijar arriba"}
        </button>

        <div className="ml-auto flex gap-2">
          <Button type="button" variant="ghost" onClick={() => void cancelar()} disabled={pendiente}>
            Cancelar
          </Button>
          <Button type="submit" disabled={pendiente || !titulo.trim()}>
            {pendiente && <Loader2 className="h-4 w-4 animate-spin" />}
            {nota ? "Guardar cambios" : "Guardar nota"}
          </Button>
        </div>
      </div>
    </form>
  );
}
