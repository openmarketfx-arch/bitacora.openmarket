import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, StickyNote } from "lucide-react";
import { AccionesCaso } from "@/components/libro/acciones-libro";
import { VisorImagenes } from "@/components/libro/visor-imagenes";
import { Topbar } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { requerirUsuario } from "@/lib/auth";
import { listarTemas, obtenerCaso } from "@/lib/datos/libro";
import { formatFecha, plural } from "@/lib/format";
import { puntoDeTema } from "@/lib/libro";
import { obtenerZona } from "@/lib/zona-servidor";
import { cn } from "@/lib/utils";

export const metadata = { title: "Caso — Mi libro" };

export default async function CasoPage({ params }: { params: Promise<{ id: string }> }) {
  await requerirUsuario();
  const [{ id }, zona] = await Promise.all([params, obtenerZona()]);

  const [caso, temas] = await Promise.all([obtenerCaso(id), listarTemas()]);
  if (!caso) notFound();

  const tema = temas.find((t) => t.id === caso.tema_id);

  return (
    <>
      <Topbar
        titulo={caso.titulo}
        descripcion={`Galería · ${tema?.nombre ?? "Sin tema"}`}
        acciones={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/libro?vista=galeria">
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Volver</span>
              </Link>
            </Button>
            <AccionesCaso id={caso.id} titulo={caso.titulo} />
          </div>
        }
      />

      <main className="mx-auto max-w-4xl space-y-8 p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", puntoDeTema(tema?.color))} />
            {tema?.nombre ?? "Sin tema"}
          </span>
          {caso.fecha_caso && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3 w-3" />
              {formatFecha(`${caso.fecha_caso}T12:00:00Z`, "UTC")}
            </span>
          )}
          <span>Registrado el {formatFecha(caso.created_at, zona)}</span>
        </div>

        {caso.fotos.length > 0 ? (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">{plural(caso.fotos.length, "foto", "fotos")}</h2>
            <VisorImagenes fotos={caso.fotos} titulo={caso.titulo} />
          </section>
        ) : (
          <p className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
            Este caso no tiene fotos todavía.
          </p>
        )}

        {caso.notas_cortas.length > 0 && (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <StickyNote className="h-4 w-4 text-muted-foreground" />
              {plural(caso.notas_cortas.length, "nota corta", "notas cortas")}
            </h2>
            <ol className="space-y-2">
              {caso.notas_cortas.map((nota, i) => (
                <li
                  key={`${i}-${nota}`}
                  className="flex gap-3 rounded-md border border-border bg-card/40 px-3 py-2.5"
                >
                  <span className="mt-0.5 font-mono text-[11px] text-muted-foreground">{i + 1}</span>
                  <span className="whitespace-pre-wrap break-words text-sm">{nota}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </main>
    </>
  );
}
