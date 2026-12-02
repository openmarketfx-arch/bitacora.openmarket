import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FormularioNota } from "@/components/libro/formulario-nota";
import { Topbar } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { requerirUsuario } from "@/lib/auth";
import { listarTemas } from "@/lib/datos/libro";

export const metadata = { title: "Nueva nota — Mi libro" };

export default async function NuevaNotaPage({
  searchParams,
}: {
  searchParams: Promise<{ tema?: string }>;
}) {
  await requerirUsuario();
  const temas = await listarTemas();

  // Solo se acepta como tema inicial uno que exista de verdad.
  const pedido = (await searchParams).tema;
  const temaInicial = temas.some((t) => t.id === pedido) ? (pedido ?? null) : null;

  return (
    <>
      <Topbar
        titulo="Nueva nota"
        descripcion="Mi libro · observación o caso de estudio"
        acciones={
          <Button variant="ghost" size="sm" asChild>
            <Link href="/libro">
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Volver</span>
            </Link>
          </Button>
        }
      />
      <main className="mx-auto max-w-3xl p-5 sm:p-8">
        <FormularioNota temas={temas} temaInicial={temaInicial} />
      </main>
    </>
  );
}
