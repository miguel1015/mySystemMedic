"use client"

import { useEffect, useState } from "react"
import toast from "react-hot-toast"
import { useForm, type DefaultValues, type FieldValues } from "react-hook-form"
import {
  useSaveVisitDocument,
  useVisitDocument,
  type VisitDocumentKind,
} from "@/core/hooks/dentistry/useDentistry"

// Estado de edición de un documento JSON de la atención. Si la atención aún no lo tiene, el
// backend ofrece el de la atención anterior como punto de partida (isCurrentVisit = false):
// se muestra precargado y se guarda en esta atención al confirmar.
export function useVisitDocumentForm<T extends object>(visitId: number, kind: VisitDocumentKind, empty: T) {
  const query = useVisitDocument<T>(visitId, kind)
  const save = useSaveVisitDocument<T>(visitId, kind)
  const [data, setData] = useState<T>(empty)
  const [notes, setNotes] = useState<string>("")
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!query.data) return
    const value = query.data.data
    setData(value && typeof value === "object" && Object.keys(value).length ? { ...empty, ...value } : empty)
    setNotes(query.data.notes ?? "")
    setDirty(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data])

  const patch = (p: Partial<T>) => {
    setData((d) => ({ ...d, ...p }))
    setDirty(true)
  }

  const replace = (next: T) => {
    setData(next)
    setDirty(true)
  }

  const submit = (successMessage = "Guardado") =>
    save.mutate(
      { data, notes: notes || null },
      {
        onSuccess: () => {
          toast.success(successMessage)
          setDirty(false)
        },
        onError: (e: Error) => toast.error(e.message),
      },
    )

  return {
    data,
    notes,
    setNotes: (v: string) => {
      setNotes(v)
      setDirty(true)
    },
    patch,
    replace,
    submit,
    dirty,
    saving: save.isPending,
    loading: query.isLoading,
    document: query.data,
    fromPrevious: !!query.data && !query.data.isCurrentVisit && query.data.id !== null,
  }
}

// Variante con react-hook-form para los documentos que se editan como formulario
// (anamnesis, examen). Mismo comportamiento: precarga lo de la atención anterior si esta
// aún no tiene el documento.
export function useVisitDocumentRhf<T extends FieldValues>(visitId: number, kind: VisitDocumentKind, empty: T) {
  const query = useVisitDocument<T>(visitId, kind)
  const save = useSaveVisitDocument<T>(visitId, kind)
  const form = useForm<T>({ defaultValues: empty as DefaultValues<T> })
  const { reset } = form

  useEffect(() => {
    if (!query.data) return
    const value = query.data.data
    reset((value && typeof value === "object" && Object.keys(value).length ? { ...empty, ...value } : empty) as T)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data, reset])

  const submit = (successMessage = "Guardado") =>
    form.handleSubmit((data) =>
      save.mutate(
        { data, notes: query.data?.notes ?? null },
        {
          onSuccess: () => {
            toast.success(successMessage)
            reset(data)
          },
          onError: (e: Error) => toast.error(e.message),
        },
      ),
    )()

  return {
    form,
    submit,
    dirty: form.formState.isDirty,
    saving: save.isPending,
    loading: query.isLoading,
    document: query.data,
    fromPrevious: !!query.data && !query.data.isCurrentVisit && query.data.id !== null,
  }
}
