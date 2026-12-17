"use client"

import { useMemo } from "react"
import type {
  Dentition,
  DentalFinding,
  EntryStatus,
  OdontogramEntry,
  Surface,
} from "@/core/interfaces/dentistry/types"
import styles from "./dentistry.module.scss"

// Odontograma en notación FDI. Cada diente se dibuja con sus cinco superficies: vestibular
// hacia afuera de la boca (arriba en los superiores, abajo en los inferiores), mesial hacia
// la línea media y oclusal/incisal en el centro. Rojo = por tratar (diagnosticado), azul =
// existente o realizado.

export const STATUS_COLOR: Record<EntryStatus, string> = {
  Diagnosticado: "#d32f2f",
  Realizado: "#1565c0",
}

const PERMANENT_UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28]
const PERMANENT_LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]
const PRIMARY_UPPER = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65]
const PRIMARY_LOWER = [85, 84, 83, 82, 81, 71, 72, 73, 74, 75]

export const ALL_TEETH = [...PERMANENT_UPPER, ...PERMANENT_LOWER, ...PRIMARY_UPPER, ...PRIMARY_LOWER]

export const SURFACE_NAMES: Record<Surface, string> = {
  V: "Vestibular",
  L: "Lingual / palatino",
  M: "Mesial",
  D: "Distal",
  O: "Oclusal / incisal",
}

const SIZE = 38
const GAP = 9
const MIDLINE = 18
const LEFT = 20

const quadrantOf = (tooth: number) => Math.floor(tooth / 10)
const isUpper = (tooth: number) => [1, 2, 5, 6].includes(quadrantOf(tooth))
// Cuadrantes que se dibujan a la izquierda del observador (lado derecho del paciente).
const isChartLeft = (tooth: number) => [1, 4, 5, 8].includes(quadrantOf(tooth))

function surfaceAt(tooth: number, side: "top" | "bottom" | "left" | "right" | "center"): Surface {
  if (side === "center") return "O"
  if (side === "top") return isUpper(tooth) ? "V" : "L"
  if (side === "bottom") return isUpper(tooth) ? "L" : "V"
  if (side === "right") return isChartLeft(tooth) ? "M" : "D"
  return isChartLeft(tooth) ? "D" : "M"
}

// Posición x del diente: los temporales se alinean con los permanentes correspondientes
// (el 55 bajo el 15, el 51 bajo el 11).
function xOf(tooth: number) {
  const unit = tooth % 10
  const step = SIZE + GAP
  const leftSide = isChartLeft(tooth)
  const index = leftSide ? 8 - unit : 8 + unit - 1
  const midShift = leftSide ? 0 : MIDLINE
  return LEFT + index * step + midShift
}

interface ToothProps {
  tooth: number
  y: number
  entries: OdontogramEntry[]
  findingsByCode: Map<string, DentalFinding>
  selected: boolean
  labelAbove: boolean
  onClick?: (tooth: number, surface: Surface | null) => void
}

function Tooth({ tooth, y, entries, findingsByCode, selected, labelAbove, onClick }: ToothProps) {
  const x = xOf(tooth)
  const s = SIZE
  const i = s * 0.3

  const surfaceEntry = (surface: Surface) =>
    entries.find((e) => e.surface === surface && findingsByCode.get(e.findingCode)?.scope !== "Diente")
  const toothEntries = entries.filter((e) => !e.surface || findingsByCode.get(e.findingCode)?.scope === "Diente")
  const hasCode = (codes: string[]) => toothEntries.find((e) => codes.includes(e.findingCode))

  const polys: { side: "top" | "bottom" | "left" | "right"; points: string }[] = [
    { side: "top", points: `${x},${y} ${x + s},${y} ${x + s - i},${y + i} ${x + i},${y + i}` },
    { side: "bottom", points: `${x},${y + s} ${x + s},${y + s} ${x + s - i},${y + s - i} ${x + i},${y + s - i}` },
    { side: "left", points: `${x},${y} ${x + i},${y + i} ${x + i},${y + s - i} ${x},${y + s}` },
    { side: "right", points: `${x + s},${y} ${x + s - i},${y + i} ${x + s - i},${y + s - i} ${x + s},${y + s}` },
  ]

  const fillFor = (surface: Surface) => {
    const e = surfaceEntry(surface)
    return e ? STATUS_COLOR[e.status] : "#ffffff"
  }

  const absent = hasCode(["AUS", "EXI", "RRD"])
  const crown = hasCode(["COR", "CRI", "CDA", "PFI"])
  const symbols = toothEntries
    .map((e) => ({ text: findingsByCode.get(e.findingCode)?.symbol ?? e.findingCode, color: STATUS_COLOR[e.status] }))
    .slice(0, 3)
  const labelY = labelAbove ? y - 6 : y + s + 13
  const symbolY = labelAbove ? y + s + 12 : y - 5
  const handle = (surface: Surface | null) => (onClick ? () => onClick(tooth, surface) : undefined)
  const title = (surface: Surface) => {
    const e = surfaceEntry(surface)
    const finding = e ? findingsByCode.get(e.findingCode) : undefined
    return `${tooth} · ${SURFACE_NAMES[surface]}${finding ? ` · ${finding.name} (${e!.status})` : ""}`
  }

  return (
    <g>
      <text
        x={x + s / 2}
        y={labelY}
        textAnchor="middle"
        className={`${styles.toothLabel} ${selected ? styles.toothLabelSelected : ""}`}
        style={{ cursor: onClick ? "pointer" : undefined }}
        onClick={handle(null)}
      >
        {tooth}
      </text>
      {polys.map((p) => {
        const surface = surfaceAt(tooth, p.side)
        return (
          <polygon
            key={p.side}
            points={p.points}
            fill={fillFor(surface)}
            stroke="#475569"
            strokeWidth={0.8}
            className={onClick ? styles.surface : undefined}
            onClick={handle(surface)}
          >
            <title>{title(surface)}</title>
          </polygon>
        )
      })}
      <rect
        x={x + i}
        y={y + i}
        width={s - 2 * i}
        height={s - 2 * i}
        fill={fillFor("O")}
        stroke="#475569"
        strokeWidth={0.8}
        className={onClick ? styles.surface : undefined}
        onClick={handle("O")}
      >
        <title>{title("O")}</title>
      </rect>
      {selected && (
        <rect x={x - 3} y={y - 3} width={s + 6} height={s + 6} fill="none" stroke="#0f6f5c" strokeWidth={2} rx={4} pointerEvents="none" />
      )}
      {crown && (
        <circle
          cx={x + s / 2}
          cy={y + s / 2}
          r={s / 2 + 2}
          fill="none"
          stroke={STATUS_COLOR[crown.status]}
          strokeWidth={2.2}
          pointerEvents="none"
        />
      )}
      {absent && (
        <g stroke={STATUS_COLOR[absent.status]} strokeWidth={3} strokeLinecap="round" pointerEvents="none">
          <line x1={x - 2} y1={y - 2} x2={x + s + 2} y2={y + s + 2} />
          <line x1={x + s + 2} y1={y - 2} x2={x - 2} y2={y + s + 2} />
        </g>
      )}
      {symbols.length > 0 && (
        <text x={x + s / 2} y={symbolY} textAnchor="middle" fontSize={9.5} fontWeight={700} pointerEvents="none">
          {symbols.map((sym, k) => (
            <tspan key={k} fill={sym.color}>
              {k > 0 ? " " : ""}
              {sym.text}
            </tspan>
          ))}
        </text>
      )}
    </g>
  )
}

export interface OdontogramChartProps {
  dentition: Dentition
  entries: OdontogramEntry[]
  findings: DentalFinding[]
  selectedTooth?: number | null
  onSurfaceClick?: (tooth: number, surface: Surface | null) => void
}

export function OdontogramChart({ dentition, entries, findings, selectedTooth, onSurfaceClick }: OdontogramChartProps) {
  const findingsByCode = useMemo(() => new Map(findings.map((f) => [f.code, f])), [findings])
  const byTooth = useMemo(() => {
    const map = new Map<number, OdontogramEntry[]>()
    entries.forEach((e) => map.set(e.tooth, [...(map.get(e.tooth) ?? []), e]))
    return map
  }, [entries])

  const showPermanent = dentition !== "Temporal"
  const showPrimary = dentition !== "Permanente"
  const rowHeight = SIZE + 46

  type Row = { teeth: number[]; labelAbove: boolean }
  const rows: Row[] = []
  if (showPermanent) rows.push({ teeth: PERMANENT_UPPER, labelAbove: true })
  if (showPrimary) rows.push({ teeth: PRIMARY_UPPER, labelAbove: true })
  if (showPrimary) rows.push({ teeth: PRIMARY_LOWER, labelAbove: false })
  if (showPermanent) rows.push({ teeth: PERMANENT_LOWER, labelAbove: false })

  const width = LEFT * 2 + 16 * (SIZE + GAP) + MIDLINE
  const height = rows.length * rowHeight + 20
  const midX = LEFT + 8 * (SIZE + GAP) + MIDLINE / 2 - GAP / 2
  const upperRows = rows.filter((r) => r.labelAbove).length

  return (
    <div className={styles.odontogram}>
      <svg viewBox={`0 0 ${width} ${height}`} className={styles.odontogramSvg} role="img" aria-label="Odontograma">
        <line x1={midX} y1={6} x2={midX} y2={height - 6} stroke="#cbd5e1" strokeDasharray="4 4" />
        <line
          x1={LEFT}
          y1={upperRows * rowHeight + 8}
          x2={width - LEFT}
          y2={upperRows * rowHeight + 8}
          stroke="#cbd5e1"
          strokeDasharray="4 4"
        />
        {rows.map((row, r) => {
          const y = 22 + r * rowHeight + (row.labelAbove ? 0 : 6)
          return row.teeth.map((tooth) => (
            <Tooth
              key={tooth}
              tooth={tooth}
              y={y}
              entries={byTooth.get(tooth) ?? []}
              findingsByCode={findingsByCode}
              selected={selectedTooth === tooth}
              labelAbove={row.labelAbove}
              onClick={onSurfaceClick}
            />
          ))
        })}
      </svg>
    </div>
  )
}

export function OdontogramLegend() {
  return (
    <div className={styles.legend}>
      <span className={styles.legendItem}>
        <span className={styles.swatch} style={{ background: STATUS_COLOR.Diagnosticado }} /> Por tratar (diagnosticado)
      </span>
      <span className={styles.legendItem}>
        <span className={styles.swatch} style={{ background: STATUS_COLOR.Realizado }} /> Existente / realizado
      </span>
      <span className={styles.legendItem}>✕ Ausente o extracción · ◯ Corona</span>
    </div>
  )
}

// Índice COP / ceo: dientes cariados (C), obturados (O) y perdidos (P), contando cada diente
// una sola vez por componente.
export function copIndex(entries: OdontogramEntry[], findings: DentalFinding[]) {
  const byCode = new Map(findings.map((f) => [f.code, f]))
  const sets = {
    permanent: { C: new Set<number>(), O: new Set<number>(), P: new Set<number>() },
    primary: { C: new Set<number>(), O: new Set<number>(), P: new Set<number>() },
  }
  entries.forEach((e) => {
    const component = byCode.get(e.findingCode)?.copComponent as "C" | "O" | "P" | null | undefined
    if (!component) return
    const group = quadrantOf(e.tooth) >= 5 ? sets.primary : sets.permanent
    group[component].add(e.tooth)
  })
  // Un diente cariado no se cuenta también como obturado.
  ;[sets.permanent, sets.primary].forEach((g) => g.C.forEach((t) => g.O.delete(t)))
  const total = (g: typeof sets.permanent) => g.C.size + g.O.size + g.P.size
  return {
    cop: { c: sets.permanent.C.size, o: sets.permanent.O.size, p: sets.permanent.P.size, total: total(sets.permanent) },
    ceo: { c: sets.primary.C.size, e: sets.primary.P.size, o: sets.primary.O.size, total: total(sets.primary) },
  }
}
