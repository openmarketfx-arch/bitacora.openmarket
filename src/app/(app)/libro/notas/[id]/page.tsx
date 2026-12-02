import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, Lightbulb, Repeat, Target } from "lucide-react";
import { AccionesNota, CambiarEstado } from "@/components/libro/acciones-libro";
import { VisorImagenes } from "@/components/libro/visor-imagenes";
import { Topbar } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { requerirUsuario } from "@/lib/auth";
import { listarTemas, obtenerNota } from "@/lib/datos/libro";
import { formatFecha, plural } from "@/lib/format";
import { SECCIONES_NOTA, TIPO_MAP, puntoDeTema, tocaRepasar } from "@/lib/libro";
import { claveHoy } from "@/lib/zona";
import { obtenerZona } from "@/lib/zona-servidor";
import { cn } from "@/lib/utils";

export const metadata = { title: "Nota — Mi libro" };

/** Una fecha de calendario (AAAA-MM-DD) tal cual, sin que la zona horaria la mueva de día. */
const fechaDeDia = (clave: string) => formatFecha(`${clave}T12:00:00Z`, "UTC");

export default async function NotaPage({ params }: { params: Promise<{ id: string }> }) {
  await requerirUsuario();
  const [{ id }, zona] = await Promise.all([params, obtenerZona()]);

  const [nota, temas] = await Promise.all([obtenerNota(id), listarTemas()]);
  if (!nota) notFound();

  const tema = temas.find((t) => t.id === nota.tema_id);
  const hoy = claveHoy(zona);
  const resaltadas = new Set(["leccion", "accion"]);

  return (
    <>
      <Topbar
        titulo={nota.titulo}
        descripcion={`${TIPO_MAP[nota.tipo].etiqueta} · ${tema?.nombre ?? "Sin tema"}`}
        acciones={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/libro">
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Volver</span>
              </Link>
            </Button>
            <AccionesNota id={nota.id} titulo={nota.titulo} fijada={nota.fijada} />
          </div>
        }
      />

      <main className="mx-auto max-w-3xl space-y-8 p-5 sm:p-8">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2 w-2 rounded-full", puntoDeTema(tema?.color))} />
              {tema?.nombre ?? "Sin tema"}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="h-3 w-3" />
              Creada el {formatFecha(nota.created_at, zona)}
            </span>
            {nota.updated_at !== nota.created_at && (
              <span>Editada el {formatFecha(nota.updated_at, zona)}</span>
            )}
          </div>
          <CambiarEstado id={nota.id} estado={nota.estado} />
        </div>

        {SECCIONES_NOTA.map((s, i) => {
          const contenido = nota[s.campo];
          if (!contenido) return null;
          const destacada = resaltadas.has(s.campo);
          return (
            <section
              key={s.campo}
              className={cn(
                "space-y-1.5",
                destacada && "rounded-lg border border-primary/30 bg-primary/5 p-4",
              )}
            >
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                {s.campo === "leccion" ? (
                  <Lightbulb className="h-4 w-4 text-primary" />
                ) : s.campo === "accion" ? (
                  <Target className="h-4 w-4 text-primary" />
                ) : (
                  <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
                )}
                {s.etiqueta}
              </h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{contenido}</p>
            </section>
          );
        })}

        {nota.fotos.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">{plural(nota.fotos.length, "foto", "fotos")}</h2>
            <VisorImagenes fotos={nota.fotos} titulo={nota.titulo} />
          </section>
        )}

        <section className="space-y-1.5 rounded-lg border border-border p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Repeat className="h-4 w-4 text-muted-foreground" />
            Repaso
          </h2>
          {nota.proxima_revision === null ? (
            <p className="text-xs text-muted-foreground">
              Esta nota no está en el repaso. Escribe una lección, una regla o una pregunta de
              repaso para que vuelva a ti con el tiempo.
            </p>
          ) : (
            <>
              {nota.pregunta && (
                <p className="text-sm">
                  <span className="text-muted-foreground">Pregunta: </span>
                  {nota.pregunta}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {tocaRepasar(nota.proxima_revision, hoy) ? (
                  <Link href="/libro?vista=repaso" className="text-amber-300 hover:underline">
                    Toca repasarla hoy
                  </Link>
                ) : (
                  <>Próximo repaso el {fechaDeDia(nota.proxima_revision)}</>
                )}
                {" · "}
                {nota.repasos === 0
                  ? "todavía sin repasos acertados seguidos"
                  : `${plural(nota.repasos, "repaso acertado", "repasos acertados")} seguidos`}
              </p>
            </>
          )}
        </section>
      </main>
    </>
  );
}
