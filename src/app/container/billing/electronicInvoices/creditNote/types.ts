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
