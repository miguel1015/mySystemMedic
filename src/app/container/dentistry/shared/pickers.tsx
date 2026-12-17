"use client"

import { useMemo, useState } from "react"
import { Select, Spin } from "antd"
import { useCie10Search, useDentalCatalogs } from "@/core/hooks/dentistry/useDentistry"
import type { DentalDiagnosis, DentalOption, RipsGroup } from "@/core/interfaces/dentistry/types"
import { useDebounced } from "./components"
import { formatPersonName } from "@/core/utils/displayText"
import { fmtMoney } from "./format"

// Diagnóstico CIE-10. Sin búsqueda muestra primero los de cavidad oral (K00-K14).
export function Cie10Select({
  value,
  onChange,
  placeholder = "Buscar diagnóstico CIE-10…",
  disabled,
}: {
  value?: DentalDiagnosis | null
  onChange: (value: DentalDiagnosis | null) => void
  placeholder?: string
  disabled?: boolean
}) {
  const [search, setSearch] = useState("")
  const debounced = useDebounced(search, 300)
  const { data = [], isFetching } = useCie10Search(debounced)

  const options = useMemo(() => {
    const list = data.map((d) => ({ value: d.code, label: `${d.code} · ${d.name}`, name: d.name }))
    if (value?.code && !list.some((o) => o.value === value.code)) {
      list.unshift({ value: value.code, label: `${value.code} · ${value.name}`, name: value.name })
    }
    return list
  }, [data, value])

  return (
    <Select
      showSearch
      allowClear
      disabled={disabled}
      value={value?.code || undefined}
      placeholder={placeholder}
      filterOption={false}
      onSearch={setSearch}
      notFoundContent={isFetching ? <Spin size="small" /> : "Sin resultados"}
      onChange={(code) => {
        const option = options.find((o) => o.value === code)
        onChange(code && option ? { code, name: option.name } : null)
      }}
      options={options}
      style={{ width: "100%" }}
    />
  )
}

export function Cie10MultiSelect({
  value,
  onChange,
  disabled,
}: {
  value: DentalDiagnosis[]
  onChange: (value: DentalDiagnosis[]) => void
  disabled?: boolean
}) {
  const [search, setSearch] = useState("")
  const debounced = useDebounced(search, 300)
  const { data = [], isFetching } = useCie10Search(debounced)
  const options = useMemo(() => {
    const map = new Map<string, string>()
    value.forEach((d) => map.set(d.code, d.name))
    data.forEach((d) => map.set(d.code, d.name))
    return Array.from(map, ([code, name]) => ({ value: code, label: `${code} · ${name}`, name }))
  }, [data, value])

  return (
    <Select
      mode="multiple"
      showSearch
      disabled={disabled}
      value={value.map((d) => d.code)}
      placeholder="Diagnósticos relacionados (hasta 3)"
      filterOption={false}
      onSearch={setSearch}
      maxCount={3}
      notFoundContent={isFetching ? <Spin size="small" /> : "Sin resultados"}
      onChange={(codes: string[]) =>
        onChange(codes.map((code) => ({ code, name: options.find((o) => o.value === code)?.name ?? "" })))
      }
      options={options}
      style={{ width: "100%" }}
    />
  )
}

export const OPERATION_TYPE_LABELS: Record<string, string> = {
  "SS-CUFE": "SS-CUFE · Con aporte del usuario",
  "SS-Recaudo": "SS-Recaudo · Recaudo del usuario",
  "SS-SinAporte": "SS-SinAporte · Sin aporte",
  "SS-Reporte": "SS-Reporte · Reporte",
}

// ───────── Opciones para SelectAutocomplete del sistema (@/components/select) ─────────

type Catalogs = ReturnType<typeof useDentalCatalogs>["data"]
type Option = { value: number | string; label: string }

export const catalogOptions = (list: DentalOption[] = []): Option[] =>
  list.map((o) => ({ value: o.id, label: o.code ? `${o.code} · ${o.name}` : o.name }))

export const contractOptions = (catalogs: Catalogs): Option[] =>
  (catalogs?.contracts ?? []).map((c) => ({ value: c.id, label: c.name }))

export const operationTypeOptions = (catalogs: Catalogs): Option[] =>
  (catalogs?.invoiceOperationTypes ?? []).map((t) => ({ value: t, label: OPERATION_TYPE_LABELS[t] ?? t }))

export const serviceOptions = (catalogs: Catalogs, ripsGroup?: RipsGroup): Option[] =>
  (catalogs?.services ?? [])
    .filter((s) => s.isActive && (!ripsGroup || s.ripsGroup === ripsGroup))
    .map((s) => ({ value: s.id, label: `${s.cupsCode} · ${s.name} · ${fmtMoney(s.price)}` }))

export const professionalOptions = (catalogs: Catalogs): Option[] =>
  (catalogs?.professionals ?? []).map((p) => ({
    value: p.id,
    label: `${formatPersonName(p.name)}${p.profileName ? ` · ${p.profileName}` : ""}`,
  }))

// Mensaje de la lista de profesionales cuando aún no hay usuarios de Odontología.
export const PROFESSIONALS_EMPTY =
  "No hay profesionales de Odontología. Cree un usuario con el rol Odontología y el perfil Odontólogo, Odontólogo especialista o Higienista oral."

export const CHAIRS_EMPTY = "No hay sillones registrados. Créelos en Configuración → Sillones (opcional)."

export const chairOptions = (catalogs: Catalogs): Option[] =>
  (catalogs?.chairs ?? []).filter((c) => c.isActive).map((c) => ({ value: c.id, label: c.name }))
