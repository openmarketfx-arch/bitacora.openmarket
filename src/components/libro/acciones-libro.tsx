"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  cambiarEstadoNota,
  eliminarCaso,
  eliminarNota,
  fijarNota,
} from "@/app/(app)/libro/acciones";
import { Button } from "@/components/ui/button";
import { DialogoConfirmacion } from "@/components/ui/dialogo-confirmacion";
import { ESTADOS_NOTA, ESTADO_MAP, type EstadoNota } from "@/lib/libro";
import { cn } from "@/lib/utils";

export function AccionesNota({
  id,
  titulo,
  fijada,
}: {
  id: string;
  titulo: string;
  fijada: boolean;
}) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [pendiente, iniciarTransicion] = useTransition();

  function alternarFijada() {
    iniciarTransicion(async () => {
      const r = await fijarNota(id, !fijada);
      if (!r.ok) toast.error(r.mensaje ?? "No se pudo fijar la nota.");
      else router.refresh();
    });
  }

  function borrar() {
    iniciarTransicion(async () => {
      const r = await eliminarNota(id);
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudo borrar la nota.");
        setConfirmando(false);
        return;
      }
      toast.success("Nota borrada.");
      router.push("/libro");
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        <Button variant="ghost" size="sm" onClick={alternarFijada} disabled={pendiente}>
          {fijada ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
          <span className="hidden sm:inline">{fijada ? "Soltar" : "Fijar"}</span>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/libro/notas/${id}/editar`}>
            <Pencil className="h-4 w-4" />
            <span className="hidden sm:inline">Editar</span>
          </Link>
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirmando(true)} aria-label="Borrar nota">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <DialogoConfirmacion
        abierto={confirmando}
        onOpenChange={(a) => !pendiente && setConfirmando(a)}
        titulo="Borrar nota"
        descripcion={`"${titulo}" y sus fotos se borrarán para siempre.`}
        etiquetaConfirmar="Borrar"
        destructivo
        procesando={pendiente}
        onConfirmar={borrar}
      />
    </>
  );
}

/** Cambia el estado de la nota sin entrar a editarla: es lo que más se toca al ir probando la idea. */
export function CambiarEstado({ id, estado }: { id: string; estado: EstadoNota }) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();

  function cambiar(nuevo: EstadoNota) {
    if (nuevo === estado) return;
    iniciarTransicion(async () => {
      const r = await cambiarEstadoNota(id, nuevo);
      if (!r.ok) toast.error(r.mensaje ?? "No se pudo cambiar el estado.");
      else {
        toast.success(`Marcada como ${ESTADO_MAP[nuevo].etiqueta.toLowerCase()}.`);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-1.5">
      <div
        role="group"
        aria-label="Estado de la nota"
        className="grid grid-cols-2 gap-1 rounded-md border border-border p-1 sm:grid-cols-4"
      >
        {ESTADOS_NOTA.map((e) => (
          <button
            key={e.valor}
            type="button"
            aria-pressed={estado === e.valor}
            disabled={pendiente}
            onClick={() => cambiar(e.valor)}
            className={cn(
              "rounded border px-2.5 py-1 text-xs transition-colors disabled:opacity-60",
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
  );
}

export function AccionesCaso({ id, titulo }: { id: string; titulo: string }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [pendiente, iniciarTransicion] = useTransition();

  function borrar() {
    iniciarTransicion(async () => {
      const r = await eliminarCaso(id);
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudo borrar el caso.");
        setConfirmando(false);
        return;
      }
      toast.success("Caso borrado.");
      router.push("/libro?vista=galeria");
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="sm" asChild>
          <Link href={`/libro/casos/${id}/editar`}>
            <Pencil className="h-4 w-4" />
            <span className="hidden sm:inline">Editar</span>
          </Link>
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirmando(true)} aria-label="Borrar caso">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>

      <DialogoConfirmacion
        abierto={confirmando}
        onOpenChange={(a) => !pendiente && setConfirmando(a)}
        titulo="Borrar caso"
        descripcion={`"${titulo}", sus fotos y sus notas cortas se borrarán para siempre.`}
        etiquetaConfirmar="Borrar"
        destructivo
        procesando={pendiente}
        onConfirmar={borrar}
      />
    </>
  );
}
