"use client"

import { useMemo } from "react"
import { Button, Input, Skeleton, Tooltip } from "antd"
import { SaveOutlined } from "@ant-design/icons"
import type { PeriodontogramData, PerioToothData, PlaqueData, Surface } from "@/core/interfaces/dentistry/types"
import { Panel, Stat } from "../../shared/components"
import { useVisitDocumentForm } from "./useVisitDocumentForm"
import styles from "../../shared/dentistry.module.scss"

const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28]
const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]
const PLAQUE_SURFACES: Surface[] = ["V", "L", "M", "D"]

// ───────────────────────── Índice de O'Leary ─────────────────────────

function PlaqueTooth({
  tooth,
  surfaces,
  present,
  readOnly,
  onToggleSurface,
  onTogglePresent,
}: {
  tooth: number
  surfaces: Surface[]
  present: boolean
  readOnly: boolean
  onToggleSurface: (s: Surface) => void
  onTogglePresent: () => void
}) {
  const upper = tooth < 30
  const leftSide = [1, 4].includes(Math.floor(tooth / 10))
  // Posición de cada superficie en la cruz: vestibular hacia afuera, mesial hacia la línea media.
  const pos: Record<Surface, string> = {
    V: upper ? "0,0 28,0 14,14" : "0,28 28,28 14,14",
    L: upper ? "0,28 28,28 14,14" : "0,0 28,0 14,14",
    M: leftSide ? "28,0 28,28 14,14" : "0,0 0,28 14,14",
    D: leftSide ? "0,0 0,28 14,14" : "28,0 28,28 14,14",
    O: "",
  }
  return (
    <div className={styles.plaqueTooth}>
      <button
        type="button"
        onClick={readOnly ? undefined : onTogglePresent}
        style={{ all: "unset", cursor: readOnly ? "default" : "pointer", fontWeight: 600 }}
        title={present ? "Marcar como ausente" : "Marcar como presente"}
      >
        {tooth}
      </button>
      <svg width={30} height={30} viewBox="-1 -1 30 30" aria-label={`Diente ${tooth}`}>
        {present ? (
          PLAQUE_SURFACES.map((s) => (
            <polygon
              key={s}
              points={pos[s]}
              fill={surfaces.includes(s) ? "#dc2626" : "#fff"}
              stroke="#64748b"
              strokeWidth={0.8}
              style={{ cursor: readOnly ? "default" : "pointer" }}
              onClick={readOnly ? undefined : () => onToggleSurface(s)}
            >
              <title>{`${tooth} ${s}`}</title>
            </polygon>
          ))
        ) : (
          <g stroke="#94a3b8" strokeWidth={2}>
            <line x1={2} y1={2} x2={26} y2={26} />
            <line x1={26} y1={2} x2={2} y2={26} />
          </g>
        )}
      </svg>
    </div>
  )
}

function PlaqueIndexPanel({ visitId, readOnly }: { visitId: number; readOnly: boolean }) {
  const defaultTeeth = useMemo(
    () => Object.fromEntries([...UPPER, ...LOWER].map((t) => [String(t), [] as Surface[]])),
    [],
  )
  const doc = useVisitDocumentForm<PlaqueData>(visitId, "plaque-index", { teeth: defaultTeeth })
  const teeth = doc.data.teeth ?? {}
  const present = Object.keys(teeth).length
  const stained = Object.values(teeth).reduce((n, s) => n + new Set(s.filter((x) => x !== "O")).size, 0)
  const pct = present ? Math.round((stained * 10000) / (present * 4)) / 100 : 0

  if (doc.loading) return <Skeleton active />

  const toggleSurface = (tooth: number, s: Surface) => {
    const key = String(tooth)
    const current = teeth[key] ?? []
    doc.replace({ teeth: { ...teeth, [key]: current.includes(s) ? current.filter((x) => x !== s) : [...current, s] } })
  }
  const togglePresent = (tooth: number) => {
    const key = String(tooth)
    const next = { ...teeth }
    if (key in next) delete next[key]
    else next[key] = []
    doc.replace({ teeth: next })
  }

  const row = (list: number[]) => (
    <div className={styles.plaqueGrid}>
      {list.map((t) => (
        <PlaqueTooth
          key={t}
          tooth={t}
          present={String(t) in teeth}
          surfaces={teeth[String(t)] ?? []}
          readOnly={readOnly}
          onToggleSurface={(s) => toggleSurface(t, s)}
          onTogglePresent={() => togglePresent(t)}
        />
      ))}
    </div>
  )

  return (
    <Panel
      title="Índice de placa (O'Leary)"
      hint="Clic en la superficie teñida; clic en el número para marcar el diente ausente"
      actions={
        !readOnly && (
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={() => doc.submit("Índice de placa guardado")}
            loading={doc.saving}
            disabled={!doc.dirty}
          >
            Guardar
          </Button>
        )
      }
    >
      <div className={styles.stats}>
        <Stat label="Índice" value={`${pct.toFixed(1)} %`} hint={pct <= 15 ? "Aceptable (≤ 15 %)" : "Por encima de lo aceptable"} />
        <Stat label="Dientes presentes" value={present} />
        <Stat label="Superficies con placa" value={`${stained} / ${present * 4}`} />
      </div>
      <div className={styles.stack}>
        {row(UPPER)}
        {row(LOWER)}
      </div>
    </Panel>
  )
}

// ───────────────────────── Periodontograma ─────────────────────────

const SITES_V = ["MV", "V", "DV"]
const SITES_L = ["ML", "L", "DL"]

function numberOrNull(v: string) {
  const n = Number(v)
  return v.trim() === "" || Number.isNaN(n) ? null : n
}

function PeriodontogramPanel({ visitId, readOnly }: { visitId: number; readOnly: boolean }) {
  const doc = useVisitDocumentForm<PeriodontogramData>(visitId, "periodontogram", { teeth: {} })
  const teeth = doc.data.teeth ?? {}

  const summary = useMemo(() => {
    let sites = 0
    let depthSum = 0
    let deep = 0
    let bleeding = 0
    let calSum = 0
    Object.values(teeth).forEach((t) => {
      if (t.missing) return
      for (let k = 0; k < 6; k++) {
        const depth = t.depth?.[k]
        if (depth == null) continue
        sites++
        depthSum += depth
        calSum += depth + (t.recession?.[k] ?? 0)
        if (depth >= 4) deep++
        if (t.bleeding?.[k]) bleeding++
      }
    })
    return {
      sites,
      meanDepth: sites ? depthSum / sites : 0,
      meanCal: sites ? calSum / sites : 0,
      deep,
      bleedingPct: sites ? (bleeding * 100) / sites : 0,
    }
  }, [teeth])

  if (doc.loading) return <Skeleton active />

  const updateTooth = (tooth: number, patch: Partial<PerioToothData>) =>
    doc.replace({ teeth: { ...teeth, [String(tooth)]: { ...teeth[String(tooth)], ...patch } } })

  const setSite = (tooth: number, field: "depth" | "recession", index: number, value: number | null) => {
    const current = [...(teeth[String(tooth)]?.[field] ?? Array(6).fill(null))]
    current[index] = value
    updateTooth(tooth, { [field]: current })
  }

  const toggleBleeding = (tooth: number, index: number) => {
    const current = [...(teeth[String(tooth)]?.bleeding ?? Array(6).fill(false))]
    current[index] = !current[index]
    updateTooth(tooth, { bleeding: current })
  }

  const siteInputs = (tooth: number, field: "depth" | "recession", offset: number) => {
    const t = teeth[String(tooth)]
    if (t?.missing) return <td colSpan={1} style={{ background: "#f1f5f9" }} />
    return (
      <td>
        <div style={{ display: "flex" }}>
          {[0, 1, 2].map((k) => {
            const value = t?.[field]?.[offset + k]
            return (
              <input
                key={k}
                className={`${styles.perioInput} ${field === "depth" && (value ?? 0) >= 4 ? styles.perioDeep : ""}`}
                disabled={readOnly}
                inputMode="numeric"
                value={value ?? ""}
                aria-label={`${tooth} ${field === "depth" ? "profundidad" : "recesión"} ${(offset ? SITES_L : SITES_V)[k]}`}
                onChange={(e) => setSite(tooth, field, offset + k, numberOrNull(e.target.value))}
              />
            )
          })}
        </div>
      </td>
    )
  }

  const bleedingRow = (tooth: number, offset: number) => {
    const t = teeth[String(tooth)]
    if (t?.missing) return <td style={{ background: "#f1f5f9" }} />
    return (
      <td>
        <div style={{ display: "flex", justifyContent: "space-around" }}>
          {[0, 1, 2].map((k) => {
            const on = !!t?.bleeding?.[offset + k]
            return (
              <button
                key={k}
                type="button"
                className={styles.perioDot}
                style={{ background: on ? "#dc2626" : "#fff" }}
                disabled={readOnly}
                onClick={() => toggleBleeding(tooth, offset + k)}
                aria-label={`${tooth} sangrado ${(offset ? SITES_L : SITES_V)[k]}`}
              />
            )
          })}
        </div>
      </td>
    )
  }

  const arch = (list: number[], upper: boolean) => (
    <div style={{ overflowX: "auto" }}>
      <table className={styles.perioTable}>
        <thead>
          <tr>
            <th />
            {list.map((t) => (
              <th key={t}>
                <Tooltip title={teeth[String(t)]?.missing ? "Marcar presente" : "Marcar ausente"}>
                  <button
                    type="button"
                    disabled={readOnly}
                    style={{ all: "unset", cursor: "pointer", textDecoration: teeth[String(t)]?.missing ? "line-through" : undefined }}
                    onClick={() => updateTooth(t, { missing: !teeth[String(t)]?.missing })}
                  >
                    {t}
                  </button>
                </Tooltip>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Movilidad</th>
            {list.map((t) => (
              <td key={t}>
                <input
                  className={styles.perioInput}
                  disabled={readOnly || teeth[String(t)]?.missing}
                  value={teeth[String(t)]?.mobility ?? ""}
                  onChange={(e) => updateTooth(t, { mobility: numberOrNull(e.target.value) ?? undefined })}
                  aria-label={`${t} movilidad`}
                />
              </td>
            ))}
          </tr>
          <tr>
            <th>Furca</th>
            {list.map((t) => (
              <td key={t}>
                <input
                  className={styles.perioInput}
                  disabled={readOnly || teeth[String(t)]?.missing}
                  value={teeth[String(t)]?.furcation ?? ""}
                  onChange={(e) => updateTooth(t, { furcation: numberOrNull(e.target.value) ?? undefined })}
                  aria-label={`${t} furca`}
                />
              </td>
            ))}
          </tr>
          <tr>
            <th>{upper ? "Vestibular" : "Lingual"} · PS</th>
            {list.map((t) => (
              <Fragmented key={t}>{siteInputs(t, "depth", upper ? 0 : 3)}</Fragmented>
            ))}
          </tr>
          <tr>
            <th>Recesión</th>
            {list.map((t) => (
              <Fragmented key={t}>{siteInputs(t, "recession", upper ? 0 : 3)}</Fragmented>
            ))}
          </tr>
          <tr>
            <th>Sangrado</th>
            {list.map((t) => (
              <Fragmented key={t}>{bleedingRow(t, upper ? 0 : 3)}</Fragmented>
            ))}
          </tr>
          <tr>
            <th>{upper ? "Palatino" : "Vestibular"} · PS</th>
            {list.map((t) => (
              <Fragmented key={t}>{siteInputs(t, "depth", upper ? 3 : 0)}</Fragmented>
            ))}
          </tr>
          <tr>
            <th>Recesión</th>
            {list.map((t) => (
              <Fragmented key={t}>{siteInputs(t, "recession", upper ? 3 : 0)}</Fragmented>
            ))}
          </tr>
          <tr>
            <th>Sangrado</th>
            {list.map((t) => (
              <Fragmented key={t}>{bleedingRow(t, upper ? 3 : 0)}</Fragmented>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )

  return (
    <Panel
      title="Periodontograma"
      hint="Profundidad al sondaje (PS) y recesión en mm, tres sitios por cara"
      actions={
        !readOnly && (
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={() => doc.submit("Periodontograma guardado")}
            loading={doc.saving}
            disabled={!doc.dirty && !doc.fromPrevious}
          >
            Guardar
          </Button>
        )
      }
    >
      <div className={styles.stats}>
        <Stat label="Sitios sondeados" value={summary.sites} />
        <Stat label="PS promedio" value={`${summary.meanDepth.toFixed(1)} mm`} />
        <Stat label="Nivel de inserción prom." value={`${summary.meanCal.toFixed(1)} mm`} />
        <Stat label="Sitios ≥ 4 mm" value={summary.deep} />
        <Stat label="Sangrado al sondaje" value={`${summary.bleedingPct.toFixed(0)} %`} />
      </div>
      <div className={styles.stack}>
        {arch(UPPER, true)}
        {arch(LOWER, false)}
        <Input.TextArea
          rows={2}
          disabled={readOnly}
          value={doc.notes}
          onChange={(e) => doc.setNotes(e.target.value)}
          placeholder="Diagnóstico periodontal y observaciones"
          maxLength={4000}
        />
      </div>
    </Panel>
  )
}

const Fragmented = ({ children }: { children: React.ReactNode }) => <>{children}</>

export default function PeriodontalTab({ visitId, readOnly }: { visitId: number; readOnly: boolean }) {
  return (
    <div className={styles.stack}>
      <PlaqueIndexPanel visitId={visitId} readOnly={readOnly} />
      <PeriodontogramPanel visitId={visitId} readOnly={readOnly} />
    </div>
  )
}
