import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FormularioNota } from "@/components/libro/formulario-nota";
import { Topbar } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { requerirUsuario } from "@/lib/auth";
import { listarTemas, obtenerNota } from "@/lib/datos/libro";

export const metadata = { title: "Editar nota — Mi libro" };

export default async function EditarNotaPage({ params }: { params: Promise<{ id: string }> }) {
  await requerirUsuario();
  const { id } = await params;

  const [nota, temas] = await Promise.all([obtenerNota(id), listarTemas()]);
  if (!nota) notFound();

  return (
    <>
      <Topbar
        titulo="Editar nota"
        descripcion={nota.titulo}
        acciones={
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/libro/notas/${nota.id}`}>
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Volver</span>
            </Link>
          </Button>
        }
      />
      <main className="mx-auto max-w-3xl p-5 sm:p-8">
        <FormularioNota temas={temas} nota={nota} />
      </main>
    </>
  );
}
