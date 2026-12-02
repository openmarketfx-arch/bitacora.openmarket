"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { crearTema } from "@/app/(app)/libro/acciones";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TemaLibro } from "@/lib/datos/libro";
import { COLORES_TEMA, puntoDeTema } from "@/lib/libro";
import { cn } from "@/lib/utils";

const SIN_TEMA = "__sin_tema__";

interface Props {
  id?: string;
  temas: TemaLibro[];
  valor: string | null;
  onChange: (id: string | null) => void;
  /** Se avisa al crear un tema nuevo para que el formulario lo sume a su lista. */
  onTemaCreado: (tema: TemaLibro) => void;
}

/** Elige el tema de un registro, o crea uno nuevo sin salir del formulario. */
export function SelectorTema({ id, temas, valor, onChange, onTemaCreado }: Props) {
  const [creando, setCreando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [color, setColor] = useState<string>(COLORES_TEMA[0].valor);
  const [pendiente, iniciarTransicion] = useTransition();

  function crear() {
    const limpio = nombre.trim();
    if (!limpio) return;
    iniciarTransicion(async () => {
      const r = await crearTema({ nombre: limpio, color });
      if (!r.ok || !r.id) {
        toast.error(r.mensaje ?? "No se pudo crear el tema.");
        return;
      }
      onTemaCreado({ id: r.id, nombre: limpio, color });
      onChange(r.id);
      setNombre("");
      setCreando(false);
      toast.success(`Tema "${limpio}" creado.`);
    });
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Select
          value={valor ?? SIN_TEMA}
          onValueChange={(v) => onChange(v === SIN_TEMA ? null : v)}
        >
          <SelectTrigger id={id} className="flex-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SIN_TEMA}>Sin tema</SelectItem>
            {temas.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                <span className="inline-flex items-center gap-2">
                  <span className={cn("h-2 w-2 rounded-full", puntoDeTema(t.color))} />
                  {t.nombre}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" onClick={() => setCreando((v) => !v)}>
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Nuevo tema</span>
        </Button>
      </div>

      {creando && (
        <div className="space-y-2 rounded-md border border-border bg-card/40 p-3">
          <Input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                crear();
              }
            }}
            maxLength={60}
            placeholder="Nombre del tema (p. ej. Barridos de liquidez)"
            aria-label="Nombre del tema nuevo"
            autoFocus
          />
          <div className="flex flex-wrap items-center gap-2">
            {COLORES_TEMA.map((c) => (
              <button
                key={c.valor}
                type="button"
                title={c.etiqueta}
                aria-label={c.etiqueta}
                aria-pressed={color === c.valor}
                onClick={() => setColor(c.valor)}
                className={cn(
                  "h-5 w-5 rounded-full ring-offset-2 ring-offset-background transition",
                  c.punto,
                  color === c.valor ? "ring-2 ring-foreground" : "opacity-70 hover:opacity-100",
                )}
              />
            ))}
            <Button
              type="button"
              size="sm"
              className="ml-auto"
              disabled={pendiente || !nombre.trim()}
              onClick={crear}
            >
              {pendiente && <Loader2 className="h-4 w-4 animate-spin" />}
              Crear tema
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
