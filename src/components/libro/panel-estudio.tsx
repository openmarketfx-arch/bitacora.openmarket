"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  FolderOpen,
  ImageIcon,
  Loader2,
  Pencil,
  Pin,
  Plus,
  Repeat,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { actualizarTema, crearTema, eliminarTema } from "@/app/(app)/libro/acciones";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DialogoConfirmacion } from "@/components/ui/dialogo-confirmacion";
import { Input } from "@/components/ui/input";
import type { NotaResumen, TemaLibro } from "@/lib/datos/libro";
import { plural } from "@/lib/format";
import {
  COLORES_TEMA,
  ESTADOS_NOTA,
  ESTADO_MAP,
  TIPOS_NOTA,
  TIPO_MAP,
  puntoDeTema,
  tocaRepasar,
  type EstadoNota,
  type TipoNota,
} from "@/lib/libro";
import { cn } from "@/lib/utils";

type FiltroTema = "todas" | "sin" | string;

interface Props {
  temas: TemaLibro[];
  notas: NotaResumen[];
  /** El día de hoy (AAAA-MM-DD) en la zona del usuario, para el aviso de repaso. */
  hoy: string;
}

/** Un resumen de la nota para la lista: su lección, o lo observado si aún no la hay. */
function fragmento(nota: NotaResumen): string {
  const base = nota.leccion || nota.observacion || nota.analisis || nota.contexto || "";
  return base.length > 180 ? `${base.slice(0, 180).trimEnd()}…` : base;
}

export function PanelEstudio({ temas, notas, hoy }: Props) {
  const [filtroTema, setFiltroTema] = useState<FiltroTema>("todas");
  const [tipo, setTipo] = useState<TipoNota | "todos">("todos");
  const [estado, setEstado] = useState<EstadoNota | "todos">("todos");
  const [busqueda, setBusqueda] = useState("");

  const temaPorId = useMemo(() => new Map(temas.map((t) => [t.id, t])), [temas]);

  const deTema = useMemo(
    () =>
      notas.filter((n) =>
        filtroTema === "todas" ? true : filtroTema === "sin" ? n.tema_id === null : n.tema_id === filtroTema,
      ),
    [notas, filtroTema],
  );

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return deTema.filter((n) => {
      if (tipo !== "todos" && n.tipo !== tipo) return false;
      if (estado !== "todos" && n.estado !== estado) return false;
      if (!q) return true;
      return [n.titulo, n.contexto, n.observacion, n.analisis, n.leccion, n.accion, n.pregunta]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [deTema, tipo, estado, busqueda]);

  const porEstado = (e: EstadoNota) => deTema.filter((n) => n.estado === e).length;
  const sinTema = notas.filter((n) => n.tema_id === null).length;
  const temaActual = filtroTema !== "todas" && filtroTema !== "sin" ? temaPorId.get(filtroTema) : null;

  const hrefNueva =
    temaActual !== null && temaActual !== undefined
      ? `/libro/notas/nueva?tema=${temaActual.id}`
      : "/libro/notas/nueva";

  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
      <RailTemas
        temas={temas}
        notas={notas}
        sinTema={sinTema}
        filtro={filtroTema}
        onFiltro={setFiltroTema}
      />

      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar en títulos, lecciones, reglas…"
              aria-label="Buscar notas"
              className="pl-9"
            />
          </div>
          <div className="flex rounded-md border border-border p-0.5">
            {[{ valor: "todos", etiqueta: "Todas" }, ...TIPOS_NOTA].map((t) => (
              <button
                key={t.valor}
                type="button"
                aria-pressed={tipo === t.valor}
                onClick={() => setTipo(t.valor as TipoNota | "todos")}
                className={cn(
                  "rounded px-2.5 py-1 text-xs transition-colors",
                  tipo === t.valor
                    ? "bg-primary/15 font-medium text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.etiqueta}
              </button>
            ))}
          </div>
          <Button asChild>
            <Link href={hrefNueva}>
              <Plus className="h-4 w-4" />
              Nueva nota
            </Link>
          </Button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <ChipEstado activo={estado === "todos"} onClick={() => setEstado("todos")}>
            Todos los estados <span className="font-mono opacity-70">{deTema.length}</span>
          </ChipEstado>
          {ESTADOS_NOTA.map((e) => (
            <ChipEstado
              key={e.valor}
              activo={estado === e.valor}
              clase={e.clase}
              onClick={() => setEstado(estado === e.valor ? "todos" : e.valor)}
            >
              {e.etiqueta} <span className="font-mono opacity-70">{porEstado(e.valor)}</span>
            </ChipEstado>
          ))}
        </div>

        {notas.length === 0 ? (
          <VacioInicial />
        ) : visibles.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-14 text-center text-sm text-muted-foreground">
            Ninguna nota coincide con estos filtros.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {visibles.map((nota) => {
              const tema = nota.tema_id ? temaPorId.get(nota.tema_id) : null;
              const resumen = fragmento(nota);
              const repasar = tocaRepasar(nota.proxima_revision, hoy);
              return (
                <li key={nota.id}>
                  <Link
                    href={`/libro/notas/${nota.id}`}
                    className="block space-y-2 rounded-lg border border-border bg-card/40 p-4 transition-colors hover:bg-accent/40"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {nota.fijada && <Pin className="h-3.5 w-3.5 text-primary" aria-label="Fijada" />}
                      <h3 className="min-w-0 flex-1 truncate text-sm font-medium">{nota.titulo}</h3>
                      <span
                        className={cn(
                          "shrink-0 rounded border px-1.5 py-0.5 text-[11px]",
                          ESTADO_MAP[nota.estado].clase,
                        )}
                      >
                        {ESTADO_MAP[nota.estado].etiqueta}
                      </span>
                    </div>

                    {resumen && <p className="text-sm text-muted-foreground">{resumen}</p>}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>{TIPO_MAP[nota.tipo].etiqueta}</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className={cn("h-2 w-2 rounded-full", puntoDeTema(tema?.color))} />
                        {tema?.nombre ?? "Sin tema"}
                      </span>
                      {nota.imagenes > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <ImageIcon className="h-3 w-3" />
                          {plural(nota.imagenes, "foto", "fotos")}
                        </span>
                      )}
                      {repasar && (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <Repeat className="h-3 w-3" />
                          Toca repasar
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function ChipEstado({
  activo,
  clase,
  onClick,
  children,
}: {
  activo: boolean;
  clase?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={cn(
        "rounded-full border px-2.5 py-1 text-xs transition-colors",
        activo
          ? (clase ?? "border-primary/50 bg-primary/15 text-primary")
          : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function VacioInicial() {
  return (
    <div className="space-y-3 rounded-lg border border-dashed border-border px-6 py-12 text-center">
      <BookOpen className="mx-auto h-6 w-6 text-muted-foreground" />
      <h3 className="text-sm font-medium">Tu libro está vacío</h3>
      <p className="mx-auto max-w-md text-sm text-muted-foreground">
        Crea un tema (por ejemplo, un patrón o un mercado que quieras dominar) y anota tu primera
        observación. Cada nota sigue el método de casos: contexto, qué observaste, por qué crees
        que pasó, la lección y la regla para la próxima vez. Lo aprendido vuelve a ti en el
        repaso, para que no se quede solo guardado.
      </p>
    </div>
  );
}

// ---------- Temas ----------

function RailTemas({
  temas,
  notas,
  sinTema,
  filtro,
  onFiltro,
}: {
  temas: TemaLibro[];
  notas: NotaResumen[];
  sinTema: number;
  filtro: FiltroTema;
  onFiltro: (f: FiltroTema) => void;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [color, setColor] = useState<string>(COLORES_TEMA[0].valor);
  const [enEdicion, setEnEdicion] = useState<TemaLibro | null>(null);
  const [nombreEditado, setNombreEditado] = useState("");
  const [colorEditado, setColorEditado] = useState<string>(COLORES_TEMA[0].valor);
  const [porBorrar, setPorBorrar] = useState<TemaLibro | null>(null);
  const [pendiente, iniciarTransicion] = useTransition();

  const usos = (id: string) => notas.filter((n) => n.tema_id === id).length;

  function agregar(e: React.FormEvent) {
    e.preventDefault();
    const limpio = nombre.trim();
    if (!limpio) return;
    iniciarTransicion(async () => {
      const r = await crearTema({ nombre: limpio, color });
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudo crear el tema.");
        return;
      }
      toast.success(`Tema "${limpio}" creado.`);
      setNombre("");
      if (r.id) onFiltro(r.id);
      router.refresh();
    });
  }

  function guardarEdicion(e: React.FormEvent) {
    e.preventDefault();
    const tema = enEdicion;
    if (!tema) return;
    iniciarTransicion(async () => {
      const r = await actualizarTema(tema.id, { nombre: nombreEditado, color: colorEditado });
      if (!r.ok) {
        toast.error(r.mensaje ?? "No se pudo guardar.");
        return;
      }
      toast.success("Tema actualizado.");
      setEnEdicion(null);
      router.refresh();
    });
  }

  function confirmarBorrado() {
    const tema = porBorrar;
    if (!tema) return;
    iniciarTransicion(async () => {
      const r = await eliminarTema(tema.id);
      if (!r.ok) toast.error(r.mensaje ?? "No se pudo borrar el tema.");
      else {
        toast.success("Tema borrado.");
        if (filtro === tema.id) onFiltro("todas");
        router.refresh();
      }
      setPorBorrar(null);
    });
  }

  const fila = (activo: boolean) =>
    cn(
      "group flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors",
      activo ? "bg-primary/15 font-medium text-primary" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
    );

  return (
    <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
      <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Temas
      </h2>

      <nav className="space-y-0.5">
        <button type="button" onClick={() => onFiltro("todas")} className={cn(fila(filtro === "todas"), "w-full text-left")}>
          <FolderOpen className="h-3.5 w-3.5" />
          <span className="flex-1">Todas las notas</span>
          <span className="font-mono text-[11px]">{notas.length}</span>
        </button>

        {temas.map((t) => (
          <div key={t.id} className={fila(filtro === t.id)}>
            <button
              type="button"
              onClick={() => onFiltro(t.id)}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <span className={cn("h-2 w-2 shrink-0 rounded-full", puntoDeTema(t.color))} />
              <span className="flex-1 truncate">{t.nombre}</span>
              <span className="font-mono text-[11px]">{usos(t.id)}</span>
            </button>
            <span className="flex opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
              <button
                type="button"
                title="Editar tema"
                aria-label={`Editar ${t.nombre}`}
                onClick={() => {
                  setEnEdicion(t);
                  setNombreEditado(t.nombre);
                  setColorEditado(t.color);
                }}
                className="flex h-5 w-5 items-center justify-center rounded hover:bg-accent"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Borrar tema"
                aria-label={`Borrar ${t.nombre}`}
                onClick={() => setPorBorrar(t)}
                className="flex h-5 w-5 items-center justify-center rounded hover:bg-accent"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </span>
          </div>
        ))}

        {sinTema > 0 && (
          <button type="button" onClick={() => onFiltro("sin")} className={cn(fila(filtro === "sin"), "w-full text-left")}>
            <span className="h-2 w-2 shrink-0 rounded-full bg-zinc-500" />
            <span className="flex-1">Sin tema</span>
            <span className="font-mono text-[11px]">{sinTema}</span>
          </button>
        )}
      </nav>

      <form onSubmit={agregar} className="space-y-2 rounded-lg border border-border p-3">
        <Input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={60}
          placeholder="Nuevo tema…"
          aria-label="Nombre del tema nuevo"
          className="h-8 text-sm"
        />
        <div className="flex items-center gap-1.5">
          {COLORES_TEMA.map((c) => (
            <button
              key={c.valor}
              type="button"
              title={c.etiqueta}
              aria-label={c.etiqueta}
              aria-pressed={color === c.valor}
              onClick={() => setColor(c.valor)}
              className={cn(
                "h-4 w-4 rounded-full ring-offset-2 ring-offset-background transition",
                c.punto,
                color === c.valor ? "ring-2 ring-foreground" : "opacity-60 hover:opacity-100",
              )}
            />
          ))}
          <Button type="submit" size="sm" className="ml-auto h-7 px-2" disabled={pendiente || !nombre.trim()}>
            {pendiente ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </form>

      <Dialog open={enEdicion !== null} onOpenChange={(a) => !a && setEnEdicion(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Editar tema</DialogTitle>
            <DialogDescription>Las notas del tema conservan su vínculo.</DialogDescription>
          </DialogHeader>
          <form onSubmit={guardarEdicion} className="space-y-4">
            <Input
              value={nombreEditado}
              onChange={(e) => setNombreEditado(e.target.value)}
              maxLength={60}
              required
              aria-label="Nombre del tema"
            />
            <div className="flex flex-wrap gap-2">
              {COLORES_TEMA.map((c) => (
                <button
                  key={c.valor}
                  type="button"
                  title={c.etiqueta}
                  aria-label={c.etiqueta}
                  aria-pressed={colorEditado === c.valor}
                  onClick={() => setColorEditado(c.valor)}
                  className={cn(
                    "h-5 w-5 rounded-full ring-offset-2 ring-offset-background transition",
                    c.punto,
                    colorEditado === c.valor ? "ring-2 ring-foreground" : "opacity-60 hover:opacity-100",
                  )}
                />
              ))}
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEnEdicion(null)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={pendiente || !nombreEditado.trim()}>
                {pendiente && <Loader2 className="h-4 w-4 animate-spin" />}
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <DialogoConfirmacion
        abierto={porBorrar !== null}
        onOpenChange={(a) => !a && setPorBorrar(null)}
        titulo="Borrar tema"
        descripcion={
          porBorrar && usos(porBorrar.id) > 0
            ? `"${porBorrar.nombre}" se borrará. Sus ${plural(usos(porBorrar.id), "nota", "notas")} se conservan y pasan a "Sin tema".`
            : `"${porBorrar?.nombre ?? ""}" se borrará. No tiene notas.`
        }
        etiquetaConfirmar="Borrar tema"
        destructivo
        procesando={pendiente}
        onConfirmar={confirmarBorrado}
      />
    </aside>
  );
}
