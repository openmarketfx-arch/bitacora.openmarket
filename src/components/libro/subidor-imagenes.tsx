"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import {
  BUCKET_LIBRO,
  MAX_BYTES_IMAGEN,
  MAX_IMAGENES_POR_REGISTRO,
  TIPOS_IMAGEN_OK,
} from "@/lib/libro";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** Una foto en el formulario: la ya guardada o la recién subida que aún no se guardó. */
export interface FotoForm {
  ruta: string;
  pie: string;
  /** Con qué se ve: la URL firmada de una foto guardada o la local de una recién subida. */
  url: string | null;
  /** Subida en esta sesión de edición y todavía sin guardar con el registro. */
  nueva: boolean;
}

interface Props {
  valor: FotoForm[];
  onChange: (fotos: FotoForm[]) => void;
}

/** Borra del almacenamiento las fotos subidas que no llegaron a guardarse (al cancelar). */
export async function descartarNuevas(fotos: FotoForm[]) {
  const rutas = fotos.filter((f) => f.nueva).map((f) => f.ruta);
  if (rutas.length === 0) return;
  await createClient().storage.from(BUCKET_LIBRO).remove(rutas);
}

/**
 * Varias fotos con un pie cada una. Se pueden elegir, arrastrar o pegar (Ctrl+V) desde el
 * portapapeles, que es lo cómodo para las capturas de pantalla de un gráfico.
 */
export function SubidorImagenes({ valor, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(0);
  const [arrastrando, setArrastrando] = useState(false);

  async function subir(archivos: File[]) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Se perdió la sesión. Vuelve a entrar.");
      return;
    }

    const cupo = Math.max(MAX_IMAGENES_POR_REGISTRO - valor.length, 0);
    if (archivos.length > cupo) {
      toast.error(`Máximo ${MAX_IMAGENES_POR_REGISTRO} fotos por registro.`);
    }

    const nuevas: FotoForm[] = [];
    setSubiendo(Math.min(archivos.length, cupo));
    for (const archivo of archivos.slice(0, cupo)) {
      if (!TIPOS_IMAGEN_OK.includes(archivo.type)) {
        toast.error(`${archivo.name || "La imagen"}: solo PNG, JPG, WEBP o GIF.`);
        continue;
      }
      if (archivo.size > MAX_BYTES_IMAGEN) {
        toast.error(`${archivo.name || "La imagen"} pesa más de 5 MB.`);
        continue;
      }

      // El primer segmento de la ruta es el user_id: lo usan las políticas del bucket.
      const extension = archivo.type === "image/jpeg" ? "jpg" : archivo.type.split("/")[1];
      const ruta = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage
        .from(BUCKET_LIBRO)
        .upload(ruta, archivo, { cacheControl: "3600", upsert: false });
      if (error) {
        toast.error(`No se pudo subir la foto: ${error.message}`);
        continue;
      }
      nuevas.push({ ruta, pie: "", url: URL.createObjectURL(archivo), nueva: true });
    }
    setSubiendo(0);
    if (nuevas.length > 0) onChange([...valor, ...nuevas]);
  }

  async function quitar(indice: number) {
    const foto = valor[indice];
    // Una foto recién subida no la usa nadie más: se borra ya. Una guardada se borra al guardar.
    if (foto.nueva) await createClient().storage.from(BUCKET_LIBRO).remove([foto.ruta]);
    onChange(valor.filter((_, i) => i !== indice));
  }

  function mover(indice: number, delta: -1 | 1) {
    const destino = indice + delta;
    if (destino < 0 || destino >= valor.length) return;
    const copia = [...valor];
    [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
    onChange(copia);
  }

  function cambiarPie(indice: number, pie: string) {
    onChange(valor.map((f, i) => (i === indice ? { ...f, pie } : f)));
  }

  function alPegar(e: React.ClipboardEvent) {
    const imagenes = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
    if (imagenes.length === 0) return;
    e.preventDefault();
    void subir(imagenes);
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={TIPOS_IMAGEN_OK.join(",")}
        className="hidden"
        onChange={(e) => {
          const archivos = Array.from(e.target.files ?? []);
          if (archivos.length > 0) void subir(archivos);
          e.target.value = "";
        }}
      />

      {valor.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {valor.map((foto, i) => (
            <li key={foto.ruta} className="space-y-2 rounded-lg border border-border bg-card/40 p-2">
              <div className="relative overflow-hidden rounded-md bg-muted">
                {foto.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={foto.url} alt={foto.pie || `Foto ${i + 1}`} className="h-40 w-full object-cover" />
                ) : (
                  <div className="flex h-40 items-center justify-center">
                    <ImagePlus className="h-5 w-5 text-muted-foreground" />
                  </div>
                )}
                <div className="absolute right-1.5 top-1.5 flex gap-1">
                  <BotonMini titulo="Subir" desactivado={i === 0} onClick={() => mover(i, -1)}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </BotonMini>
                  <BotonMini
                    titulo="Bajar"
                    desactivado={i === valor.length - 1}
                    onClick={() => mover(i, 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </BotonMini>
                  <BotonMini titulo="Quitar foto" onClick={() => void quitar(i)}>
                    <X className="h-3.5 w-3.5" />
                  </BotonMini>
                </div>
                <span className="absolute left-1.5 top-1.5 rounded bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">
                  {i + 1}
                </span>
              </div>
              <Input
                value={foto.pie}
                onChange={(e) => cambiarPie(i, e.target.value)}
                maxLength={300}
                placeholder="Pie de foto: qué se ve y por qué importa"
                aria-label={`Pie de la foto ${i + 1}`}
                className="h-8 text-xs"
              />
            </li>
          ))}
        </ul>
      )}

      {valor.length < MAX_IMAGENES_POR_REGISTRO && (
        <div
          tabIndex={0}
          role="button"
          aria-label="Añadir fotos"
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
          onPaste={alPegar}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastrando(false);
            const archivos = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
            if (archivos.length > 0) void subir(archivos);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed px-4 py-6 text-center transition-colors focus:outline-none focus:ring-2 focus:ring-ring",
            arrastrando ? "border-primary bg-primary/10" : "border-border hover:bg-accent/40",
          )}
        >
          {subiendo > 0 ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Subiendo {subiendo}…</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm">Añade fotos</span>
              <span className="text-xs text-muted-foreground">
                Elígelas, arrástralas o pega una captura con Ctrl+V. PNG, JPG, WEBP o GIF de hasta 5 MB.
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function BotonMini({
  titulo,
  onClick,
  desactivado,
  children,
}: {
  titulo: string;
  onClick: () => void;
  desactivado?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={titulo}
      aria-label={titulo}
      disabled={desactivado}
      onClick={onClick}
      className="flex h-6 w-6 items-center justify-center rounded bg-background/80 text-foreground transition-colors hover:bg-background disabled:opacity-30"
    >
      {children}
    </button>
  );
}
