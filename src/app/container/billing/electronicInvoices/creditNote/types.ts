import type { Dayjs } from "dayjs"

// Motivos de la nota crédito: tabla 13.2.4 del Anexo Técnico de Factura Electrónica
// de la DIAN (CreditNoteTypeCode / DiscrepancyResponse).
export const CREDIT_NOTE_CONCEPTS = [
  { code: "1", label: "Devolución de parte de los bienes" },
  { code: "2", label: "Anulación de factura electrónica" },
  { code: "3", label: "Rebaja total aplicada" },
  { code: "4", label: "Ajuste de precio" },
  { code: "5", label: "Descuento comercial por pronto pago" },
  { code: "6", label: "Descuento comercial por volumen de ventas" },
] as const

export type CreditNoteConceptCode = (typeof CREDIT_NOTE_CONCEPTS)[number]["code"]

// Anulación: acredita la factura completa, línea por línea.
export const CANCELLATION_CONCEPT: CreditNoteConceptCode = "2"
// Devolución de bienes: en el modo por ítems se edita la cantidad devuelta.
export const RETURN_CONCEPT: CreditNoteConceptCode = "1"

export function conceptLabel(code: string) {
  return CREDIT_NOTE_CONCEPTS.find((c) => c.code === code)?.label ?? `Motivo ${code}`
}

// "value": un solo valor sobre la factura. "items": se eligen líneas de la factura.
export type CreditNoteMode = "value" | "items"

export type CreditNoteDianStatus = "approved" | "rejected" | "pending"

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

export interface CreditNoteLine {
  lineIndex: number
  code: string
  description: string
  // Solo en devoluciones (motivo 1): unidades devueltas.
  quantity: number | null
  amount: number
}

export interface CreditNote {
  id: number
  prefix: string
  number: number
  issuedAt: string
  conceptCode: string
  mode: CreditNoteMode
  amount: number
  note: string | null
  dianStatus: CreditNoteDianStatus
  lines: CreditNoteLine[]
}

export interface CreditNoteFormValues {
  prefix: string
  issueDate: Dayjs
  conceptCode: CreditNoteConceptCode
  amount: number | null
  note?: string
}

// Lo que el usuario eligió acreditar de una línea en el modo por ítems.
export interface LineSelection {
  quantity: number | null
  amount: number
}
