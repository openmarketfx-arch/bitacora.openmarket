"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ImageIcon, ImageOff, Images, Plus, Search, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CasoResumen, TemaLibro } from "@/lib/datos/libro";
import { plural } from "@/lib/format";
import { puntoDeTema } from "@/lib/libro";
import { cn } from "@/lib/utils";

interface Props {
  temas: TemaLibro[];
  casos: CasoResumen[];
}

/** AAAA-MM-DD → "12 dic 2026", sin pasar por zonas horarias (es una fecha, no un instante). */
function fechaCorta(clave: string): string {
  const [anio, mes, dia] = clave.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia)).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function GaleriaCasos({ temas, casos }: Props) {
  const [tema, setTema] = useState<string>("todos");
  const [busqueda, setBusqueda] = useState("");
  const temaPorId = useMemo(() => new Map(temas.map((t) => [t.id, t])), [temas]);

  // Solo se ofrecen los temas que tienen algún caso, para no filtrar a la nada.
  const conCasos = temas.filter((t) => casos.some((c) => c.tema_id === t.id));
  const sinTema = casos.filter((c) => c.tema_id === null).length;

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return casos
      .filter((c) =>
        tema === "todos" ? true : tema === "sin" ? c.tema_id === null : c.tema_id === tema,
      )
      .filter((c) => !q || [c.titulo, ...c.notas_cortas].join(" ").toLowerCase().includes(q));
  }, [casos, tema, busqueda]);

  const hrefNuevo =
    tema !== "todos" && tema !== "sin" ? `/libro/casos/nuevo?tema=${tema}` : "/libro/casos/nuevo";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar casos por título o nota corta…"
            aria-label="Buscar casos"
            className="pl-9"
          />
        </div>
        <Button asChild>
          <Link href={hrefNuevo}>
            <Plus className="h-4 w-4" />
            Nuevo caso
          </Link>
        </Button>
      </div>

      {(conCasos.length > 0 || sinTema > 0) && (
        <div className="flex flex-wrap gap-1.5">
          <Chip activo={tema === "todos"} onClick={() => setTema("todos")}>
            Todos <span className="font-mono opacity-70">{casos.length}</span>
          </Chip>
          {conCasos.map((t) => (
            <Chip key={t.id} activo={tema === t.id} onClick={() => setTema(tema === t.id ? "todos" : t.id)}>
              <span className={cn("h-2 w-2 rounded-full", puntoDeTema(t.color))} />
              {t.nombre}{" "}
              <span className="font-mono opacity-70">{casos.filter((c) => c.tema_id === t.id).length}</span>
            </Chip>
          ))}
          {sinTema > 0 && (
            <Chip activo={tema === "sin"} onClick={() => setTema(tema === "sin" ? "todos" : "sin")}>
              Sin tema <span className="font-mono opacity-70">{sinTema}</span>
            </Chip>
          )}
        </div>
      )}

      {casos.length === 0 ? (
        <div className="space-y-3 rounded-lg border border-dashed border-border px-6 py-12 text-center">
          <Images className="mx-auto h-6 w-6 text-muted-foreground" />
          <h3 className="text-sm font-medium">La galería está vacía</h3>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            Cada registro es un caso: sus fotos (las que hagan falta) y unas notas cortas. Con
            el tiempo, comparar casos del mismo tema muestra qué se repite y qué fue casualidad.
          </p>
        </div>
      ) : visibles.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
          Ningún caso coincide con estos filtros.
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibles.map((caso) => {
            const t = caso.tema_id ? temaPorId.get(caso.tema_id) : null;
            return (
              <li key={caso.id}>
                <Link
                  href={`/libro/casos/${caso.id}`}
                  className="group block overflow-hidden rounded-lg border border-border bg-card/40 transition-colors hover:bg-accent/40"
                >
                  <div className="relative aspect-video bg-muted">
                    {caso.portada ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={caso.portada}
                        alt=""
                        className="h-full w-full object-cover transition-transform group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ImageOff className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    {caso.imagenes > 1 && (
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded bg-background/80 px-1.5 py-0.5 font-mono text-[11px]">
                        <ImageIcon className="h-3 w-3" />
                        {caso.imagenes}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 p-3">
                    <h3 className="truncate text-sm font-medium">{caso.titulo}</h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={cn("h-2 w-2 rounded-full", puntoDeTema(t?.color))} />
                        {t?.nombre ?? "Sin tema"}
                      </span>
                      {caso.fecha_caso && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" />
                          {fechaCorta(caso.fecha_caso)}
                        </span>
                      )}
                      {caso.notas_cortas.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <StickyNote className="h-3 w-3" />
                          {plural(caso.notas_cortas.length, "nota", "notas")}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Chip({
  activo,
  onClick,
  children,
}: {
  activo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
        activo
          ? "border-primary/50 bg-primary/15 text-primary"
          : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
