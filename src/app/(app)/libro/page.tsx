import Link from "next/link";
import { BookOpen, Images, Repeat } from "lucide-react";
import { GaleriaCasos } from "@/components/libro/galeria-casos";
import { PanelEstudio } from "@/components/libro/panel-estudio";
import { SesionRepaso } from "@/components/libro/sesion-repaso";
import { Topbar } from "@/components/layout/topbar";
import { requerirUsuario } from "@/lib/auth";
import {
  contarPorRepasar,
  listarCasos,
  listarNotas,
  listarParaRepasar,
  listarTemas,
} from "@/lib/datos/libro";
import { plural } from "@/lib/format";
import { claveHoy } from "@/lib/zona";
import { obtenerZona } from "@/lib/zona-servidor";
import { cn } from "@/lib/utils";

export const metadata = { title: "Mi libro — Open Market" };

type Vista = "estudio" | "galeria" | "repaso";

function vistaDe(valor: string | undefined): Vista {
  return valor === "galeria" || valor === "repaso" ? valor : "estudio";
}

export default async function LibroPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string }>;
}) {
  await requerirUsuario();
  const vista = vistaDe((await searchParams).vista);
  const hoy = claveHoy(await obtenerZona());

  const [temas, porRepasar] = await Promise.all([listarTemas(), contarPorRepasar(hoy)]);

  const PESTANAS = [
    { vista: "estudio", etiqueta: "Estudio", icono: BookOpen, href: "/libro" },
    { vista: "galeria", etiqueta: "Galería", icono: Images, href: "/libro?vista=galeria" },
    { vista: "repaso", etiqueta: "Repaso", icono: Repeat, href: "/libro?vista=repaso", aviso: porRepasar },
  ] as const;

  return (
    <>
      <Topbar
        titulo="Mi libro"
        descripcion="Observaciones, casos de estudio y lo que has aprendido de ellos"
        acciones={<span />}
      />

      <main className="mx-auto max-w-6xl space-y-6 p-5 sm:p-8">
        <nav aria-label="Secciones de Mi libro" className="flex gap-1 border-b border-border">
          {PESTANAS.map(({ vista: clave, etiqueta, icono: Icono, href, ...resto }) => {
            const aviso = "aviso" in resto ? resto.aviso : 0;
            return (
              <Link
                key={clave}
                href={href}
                aria-current={vista === clave ? "page" : undefined}
                className={cn(
                  "-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm transition-colors",
                  vista === clave
                    ? "border-primary font-medium text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Icono className="h-4 w-4" />
                {etiqueta}
                {aviso > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                    {aviso}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {vista !== "repaso" && porRepasar > 0 && (
          <Link
            href="/libro?vista=repaso"
            className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm transition-colors hover:bg-amber-500/15"
          >
            <Repeat className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="flex-1">
              Tienes <strong>{plural(porRepasar, "nota", "notas")}</strong> para repasar hoy. Un
              repaso corto es lo que hace que lo estudiado se quede.
            </span>
            <span className="text-xs text-amber-300">Repasar →</span>
          </Link>
        )}

        {vista === "estudio" && <PanelEstudio temas={temas} notas={await listarNotas()} hoy={hoy} />}
        {vista === "galeria" && <GaleriaCasos temas={temas} casos={await listarCasos()} />}
        {vista === "repaso" && <SesionRepaso notas={await listarParaRepasar(hoy)} />}
      </main>
    </>
  );
}
