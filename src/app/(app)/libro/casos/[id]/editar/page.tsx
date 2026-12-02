import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { FormularioCaso } from "@/components/libro/formulario-caso";
import { Topbar } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { requerirUsuario } from "@/lib/auth";
import { listarTemas, obtenerCaso } from "@/lib/datos/libro";

export const metadata = { title: "Editar caso — Mi libro" };

export default async function EditarCasoPage({ params }: { params: Promise<{ id: string }> }) {
  await requerirUsuario();
  const { id } = await params;

  const [caso, temas] = await Promise.all([obtenerCaso(id), listarTemas()]);
  if (!caso) notFound();

  return (
    <>
      <Topbar
        titulo="Editar caso"
        descripcion={caso.titulo}
        acciones={
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/libro/casos/${caso.id}`}>
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Volver</span>
            </Link>
          </Button>
        }
      />
      <main className="mx-auto max-w-3xl p-5 sm:p-8">
        <FormularioCaso temas={temas} caso={caso} />
      </main>
    </>
  );
}
