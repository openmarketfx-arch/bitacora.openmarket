"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Trophy } from "lucide-react";
import { toast } from "sonner";
import { confirmarFase } from "@/app/(app)/acciones-fondeo";
import { Button } from "@/components/ui/button";
import { DialogoConfirmacion } from "@/components/ui/dialogo-confirmacion";

interface Props {
  cuentaId: string;
  /** La fase que se está cerrando (1 en adelante). */
  fase: number;
  /** Es la última: confirmarla aprueba la prueba y la cuenta pasa a ser fondeada. */
  esUltima: boolean;
}

/** Al llegar al objetivo, la fase no avanza sola: el usuario decide cuándo continuar. */
export function BotonContinuarFase({ cuentaId, fase, esUltima }: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [pendiente, iniciarTransicion] = useTransition();

  const etiqueta = esUltima ? "Aprobar la prueba" : `Continuar a la fase ${fase + 1}`;

  function confirmar() {
    iniciarTransicion(async () => {
      const r = await confirmarFase(cuentaId);
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudo confirmar la fase.");
        setAbierto(false);
        router.refresh();
        return;
      }
      toast.success(
        r.aprobada ? "Prueba aprobada: la cuenta pasó a ser fondeada." : `Fase ${fase} superada.`,
      );
      setAbierto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" onClick={() => setAbierto(true)}>
        {esUltima ? <Trophy className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
        {etiqueta}
      </Button>

      <DialogoConfirmacion
        abierto={abierto}
        onOpenChange={(valor) => !pendiente && setAbierto(valor)}
        titulo={esUltima ? "¿Aprobar la prueba?" : `¿Continuar a la fase ${fase + 1}?`}
        descripcion={
          esUltima
            ? "Confirma que ya registraste todas tus operaciones de esta fase. La cuenta pasará a ser fondeada y no se puede deshacer."
            : `Confirma que ya registraste todas tus operaciones de la fase ${fase}. Lo que registres desde ahora cuenta para la fase ${fase + 1}.`
        }
        etiquetaConfirmar={etiqueta}
        procesando={pendiente}
        onConfirmar={confirmar}
      />
    </>
  );
}
