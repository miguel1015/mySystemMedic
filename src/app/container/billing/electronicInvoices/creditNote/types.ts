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

// Anulación: acredita la factura completa.
export const CANCELLATION_CONCEPT: CreditNoteConceptCode = "2"

export function conceptLabel(code: string) {
  return CREDIT_NOTE_CONCEPTS.find((c) => c.code === code)?.label ?? `Motivo ${code}`
}

export type CreditNoteDianStatus = "approved" | "rejected" | "pending"

export interface CreditNote {
  id: number
  prefix: string
  number: number
  issuedAt: string
  conceptCode: string
  amount: number
  note: string | null
  dianStatus: CreditNoteDianStatus
}

export interface CreditNoteFormValues {
  prefix: string
  issueDate: import("dayjs").Dayjs
  conceptCode: CreditNoteConceptCode
  amount: number | null
  singleValue: boolean
  note?: string
}
