"use client"

import { formatCOP } from "@/components/dataTable/cells"
import { SearchOutlined } from "@ant-design/icons"
import { Button, Checkbox, Input, InputNumber } from "antd"
import { Fragment, useMemo, useState } from "react"
import styles from "./creditNoteItems.module.scss"
import type { InvoiceLine, LineSelection } from "./types"

// Lo que queda por acreditar de una línea después de las notas anteriores.
export interface LineRoom {
  amount: number
  quantity: number
}

export function lineRoom(line: InvoiceLine, credited?: { amount: number; quantity: number }): LineRoom {
  const amount = Math.max(line.subtotal - (credited?.amount ?? 0), 0)
  // Una nota por valor sobre la línea también reduce las unidades que se pueden devolver.
  const quantity = Math.max(
    Math.min(line.quantity - (credited?.quantity ?? 0), Math.floor(amount / line.unitPrice)),
    0,
  )
  return { amount, quantity }
}

// Selección por defecto al marcar una línea: todo lo que le queda.
export function fullSelection(room: LineRoom, byQuantity: boolean, unitPrice: number): LineSelection {
  return byQuantity
    ? { quantity: room.quantity, amount: room.quantity * unitPrice }
    : { quantity: null, amount: room.amount }
}

const copInput = {
  formatter: (value?: string | number) =>
    value === undefined || value === "" ? "" : `$ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, "."),
  parser: (value?: string) => Number((value ?? "").replace(/[^\d]/g, "")) || 0,
}

const qty = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 })

// "PROCEDIMIENTO QUIRÚRGICO" -> "Procedimiento quirúrgico"
function sectionLabel(section: string) {
  const lower = section.toLocaleLowerCase("es-CO")
  return lower.charAt(0).toLocaleUpperCase("es-CO") + lower.slice(1)
}

interface CreditNoteItemsProps {
  lines: InvoiceLine[]
  rooms: Map<number, LineRoom>
  selections: Record<number, LineSelection>
  onChange: (next: Record<number, LineSelection>) => void
  // Devolución (motivo 1): se edita la cantidad; los demás motivos editan el valor.
  byQuantity: boolean
  // Anulación: todas las líneas marcadas y sin edición.
  locked: boolean
  balance: number
}

export default function CreditNoteItems({
  lines,
  rooms,
  selections,
  onChange,
  byQuantity,
  locked,
  balance,
}: CreditNoteItemsProps) {
  const [search, setSearch] = useState("")

  const term = search.trim().toLocaleLowerCase("es-CO")
  const visible = useMemo(
    () =>
      term
        ? lines.filter(
            (l) =>
              l.description.toLocaleLowerCase("es-CO").includes(term) ||
              l.code.toLocaleLowerCase("es-CO").includes(term) ||
              (l.group ?? "").toLocaleLowerCase("es-CO").includes(term),
          )
        : lines,
    [lines, term],
  )

  const sections = useMemo(() => {
    const map = new Map<string, InvoiceLine[]>()
    for (const l of visible) map.set(l.section, [...(map.get(l.section) ?? []), l])
    return [...map.entries()]
  }, [visible])

  const selectable = (l: InvoiceLine) => (rooms.get(l.index)?.amount ?? 0) > 0

  const toggle = (l: InvoiceLine, checked: boolean) => {
    const next = { ...selections }
    if (checked) next[l.index] = fullSelection(rooms.get(l.index)!, byQuantity, l.unitPrice)
    else delete next[l.index]
    onChange(next)
  }

  const toggleMany = (group: InvoiceLine[], checked: boolean) => {
    const next = { ...selections }
    for (const l of group.filter(selectable)) {
      if (checked) next[l.index] ??= fullSelection(rooms.get(l.index)!, byQuantity, l.unitPrice)
      else delete next[l.index]
    }
    onChange(next)
  }

  const setLine = (l: InvoiceLine, selection: LineSelection) => onChange({ ...selections, [l.index]: selection })

  const selectedCount = Object.keys(selections).length
  const total = Object.values(selections).reduce((sum, s) => sum + s.amount, 0)
  const overBalance = total > balance
  const visibleSelectable = visible.filter(selectable)
  const allVisibleChecked = visibleSelectable.length > 0 && visibleSelectable.every((l) => selections[l.index])

  return (
    <div className={styles.root}>
      <div className={styles.toolbar}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Buscar por código, descripción o procedimiento…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={styles.search}
          aria-label="Buscar ítems de la factura"
        />
        {!locked && (
          <Button
            type="link"
            size="small"
            disabled={visibleSelectable.length === 0}
            onClick={() => toggleMany(visible, !allVisibleChecked)}
          >
            {allVisibleChecked ? "Quitar selección" : term ? "Marcar resultados" : "Marcar todo"}
          </Button>
        )}
      </div>

      <div className={styles.scroller}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.checkCol}>
                <span className="visually-hidden">Seleccionar</span>
              </th>
              <th>Ítem</th>
              <th className={`${styles.num} ${styles.hideSm}`}>Facturado</th>
              <th className={`${styles.num} ${styles.hideSm}`}>Ya acreditado</th>
              <th className={styles.creditCol}>{byQuantity ? "Unidades a devolver" : "Valor a acreditar"}</th>
            </tr>
          </thead>
          <tbody>
            {sections.length === 0 && (
              <tr>
                <td colSpan={5} className={styles.noResults}>
                  Ningún ítem coincide con “{search.trim()}”.
                </td>
              </tr>
            )}
            {sections.map(([section, sectionLines]) => {
              const enabled = sectionLines.filter(selectable)
              const checkedCount = enabled.filter((l) => selections[l.index]).length
              const sectionTotal = sectionLines.reduce((sum, l) => sum + l.subtotal, 0)
              return (
                <Fragment key={section}>
                  <tr className={styles.sectionRow}>
                    <td className={styles.checkCol}>
                      <Checkbox
                        aria-label={`Marcar todos los ítems de ${sectionLabel(section)}`}
                        disabled={locked || enabled.length === 0}
                        checked={enabled.length > 0 && checkedCount === enabled.length}
                        indeterminate={checkedCount > 0 && checkedCount < enabled.length}
                        onChange={(e) => toggleMany(sectionLines, e.target.checked)}
                      />
                    </td>
                    <th colSpan={4} scope="rowgroup">
                      <span className={styles.sectionName}>{sectionLabel(section)}</span>
                      <span className={styles.sectionMeta}>
                        {sectionLines.length} {sectionLines.length === 1 ? "ítem" : "ítems"} · {formatCOP(sectionTotal)}
                      </span>
                    </th>
                  </tr>
                  {sectionLines.map((l, i) => {
                    const room = rooms.get(l.index)!
                    const credited = l.subtotal - room.amount
                    const selection = selections[l.index]
                    const done = room.amount === 0
                    const newGroup = l.group && l.group !== sectionLines[i - 1]?.group
                    return (
                      <Fragment key={l.index}>
                        {newGroup && (
                          <tr className={styles.groupRow}>
                            <td />
                            <td colSpan={4}>{l.group}</td>
                          </tr>
                        )}
                        <tr
                          className={[
                            styles.lineRow,
                            selection ? styles.lineSelected : "",
                            done ? styles.lineDone : "",
                            l.group ? styles.lineInGroup : "",
                          ].join(" ")}
                        >
                          <td className={styles.checkCol}>
                            <Checkbox
                              aria-label={`Acreditar ${l.description}`}
                              disabled={locked || done}
                              checked={!!selection}
                              onChange={(e) => toggle(l, e.target.checked)}
                            />
                          </td>
                          <td>
                            <span className={styles.itemName}>{l.description}</span>
                            <span className={styles.itemMeta}>
                              <span className={styles.code}>{l.code}</span>
                              <span className={styles.showSm}>
                                {" · "}
                                {qty.format(l.quantity)} × {formatCOP(l.unitPrice)}
                                {credited > 0 && ` · acreditado ${formatCOP(credited)}`}
                              </span>
                            </span>
                          </td>
                          <td className={`${styles.num} ${styles.hideSm}`}>
                            <span className={styles.amount}>{formatCOP(l.subtotal)}</span>
                            <span className={styles.itemMeta}>
                              {qty.format(l.quantity)} × {formatCOP(l.unitPrice)}
                            </span>
                          </td>
                          <td className={`${styles.num} ${styles.hideSm}`}>
                            {credited > 0 ? (
                              <span className={styles.credited}>{formatCOP(credited)}</span>
                            ) : (
                              <span className={styles.muted}>—</span>
                            )}
                          </td>
                          <td className={styles.creditCol}>
                            {done ? (
                              <span className={styles.doneLabel}>Acreditado</span>
                            ) : !selection ? (
                              <span className={styles.muted}>—</span>
                            ) : locked ? (
                              <span className={styles.amount}>{formatCOP(selection.amount)}</span>
                            ) : byQuantity ? (
                              <span className={styles.editor}>
                                <InputNumber<number>
                                  size="small"
                                  min={0}
                                  max={room.quantity}
                                  precision={0}
                                  value={selection.quantity ?? 0}
                                  onChange={(v) => {
                                    const units = Math.min(v ?? 0, room.quantity)
                                    setLine(l, { quantity: units, amount: units * l.unitPrice })
                                  }}
                                  className={styles.qtyInput}
                                  aria-label={`Unidades a devolver de ${l.description}`}
                                />
                                <span className={styles.ofMax}>de {qty.format(room.quantity)}</span>
                                <span className={styles.amount}>{formatCOP(selection.amount)}</span>
                              </span>
                            ) : (
                              <span className={styles.editor}>
                                <InputNumber<number>
                                  size="small"
                                  min={0}
                                  max={room.amount}
                                  precision={0}
                                  value={selection.amount}
                                  onChange={(v) => setLine(l, { quantity: null, amount: Math.min(v ?? 0, room.amount) })}
                                  className={styles.valueInput}
                                  aria-label={`Valor a acreditar de ${l.description}`}
                                  {...copInput}
                                />
                                <Button
                                  type="link"
                                  size="small"
                                  className={styles.allButton}
                                  disabled={selection.amount === room.amount}
                                  onClick={() => setLine(l, { quantity: null, amount: room.amount })}
                                >
                                  Todo
                                </Button>
                              </span>
                            )}
                          </td>
                        </tr>
                      </Fragment>
                    )
                  })}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className={`${styles.summary} ${overBalance ? styles.summaryError : ""}`} aria-live="polite">
        <span>
          <strong className={styles.summaryCount}>{selectedCount}</strong>{" "}
          {selectedCount === 1 ? "ítem seleccionado" : "ítems seleccionados"}
        </span>
        <span className={styles.summaryFigures}>
          <span>
            A acreditar <strong>{formatCOP(total)}</strong>
          </span>
          <span className={styles.summaryRest}>
            {overBalance
              ? `Supera el saldo de la factura (${formatCOP(balance)})`
              : `Saldo después ${formatCOP(balance - total)}`}
          </span>
        </span>
      </div>
    </div>
  )
}
