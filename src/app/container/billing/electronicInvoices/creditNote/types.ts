import type { CreditNoteConcept } from "@/core/interfaces/care/billing"

// Los motivos de la nota crédito (tabla 13.2.4 de la DIAN) vienen de la tabla
// CreditNoteConcepts del backend. Aquí solo están los códigos con comportamiento propio.

// Anulación: acredita la factura completa, línea por línea.
export const CANCELLATION_CONCEPT = "2"
// Devolución de bienes: en el modo por ítems se edita la cantidad devuelta.
export const RETURN_CONCEPT = "1"

export function conceptLabel(concepts: readonly CreditNoteConcept[], code: string) {
  return concepts.find((c) => c.code === code)?.name ?? `Motivo ${code}`
}

// "value": un solo valor sobre la factura. "items": se eligen líneas de la factura.
export type CreditNoteMode = "value" | "items"

// Línea de la factura tal como se envió a la DIAN (Details del RequestPayload).
export interface InvoiceLine {
  // Posición de la línea en la factura: es la referencia estable entre notas.
  index: number
  code: string
  description: string
  // TipoItem del mapper de MediNexus (CONSULTA, MEDICAMENTOS…).
  section: string
  // GrupoItems: procedimiento quirúrgico al que pertenece un concepto (cirujano, sala…).
  group: string | null
  quantity: number
  unitPrice: number
  subtotal: number
}

// Lo que el usuario eligió acreditar de una línea en el modo por ítems.
export interface LineSelection {
  quantity: number | null
  amount: number
}
