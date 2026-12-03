export type BillingMovementType = "service" | "medicine" | "supply" | "surgery"

export const BILLING_SERVICE_CATEGORIES = [
  "Consulta",
  "Procedimiento",
  "Imagen diagnóstica / RX",
  "Laboratorio",
  "Procedimiento quirúrgico",
  "Estancia",
] as const

export type BillingServiceCategory = (typeof BILLING_SERVICE_CATEGORIES)[number]

export const SURGICAL_CONCEPT_TYPES = [
  { value: "HONORARIO_CIRUJANO", label: "Honorario cirujano" },
  { value: "HONORARIO_ANESTESIOLOGO", label: "Honorario anestesiólogo" },
  { value: "HONORARIO_AYUDANTIA", label: "Honorario ayudantía" },
  { value: "DERECHO_SALA", label: "Derechos de sala" },
  { value: "MATERIALES", label: "Materiales de cirugía" },
] as const

export type SurgicalConceptType = (typeof SURGICAL_CONCEPT_TYPES)[number]["value"]

// Rango de códigos del tarifario válido para cada concepto quirúrgico. Se usa para que,
// al cambiar el código de un concepto, solo se ofrezcan códigos compatibles con él.
export const SURGICAL_CONCEPT_CODE_RANGES: Record<SurgicalConceptType, { min: number; max: number }> = {
  HONORARIO_CIRUJANO: { min: 39000, max: 39099 },
  HONORARIO_ANESTESIOLOGO: { min: 39100, max: 39116 },
  HONORARIO_AYUDANTIA: { min: 39117, max: 39199 },
  DERECHO_SALA: { min: 39200, max: 39299 },
  MATERIALES: { min: 39300, max: 39399 },
}

export function isCodeCompatibleWithConcept(conceptType: string, code: number): boolean {
  const range = SURGICAL_CONCEPT_CODE_RANGES[conceptType as SurgicalConceptType]
  return Boolean(range) && code >= range.min && code <= range.max
}

export interface SurgicalConceptDetail {
  itemId: number
  conceptType: string
  code: number
  label: string
  qxGroup: string | null
  unitValue: number
  percentageApplied?: number
}

export function parseConceptDetails(json: string | null | undefined): SurgicalConceptDetail[] {
  if (!json) return []
  try {
    const parsed = JSON.parse(json)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function serializeConceptDetails(details: SurgicalConceptDetail[]): string {
  return JSON.stringify(details)
}

export interface BillingMovementResponse {
  id: number
  admissionId: number
  movementType: BillingMovementType
  itemId: number | null
  itemCode: string | null
  name: string
  quantity: number
  unitValue: number
  totalValue: number
  contractId: number | null
  contractName: string | null
  serviceCategory: string | null
  conceptType: string | null
  conceptDetails: string | null
  tipoItem: string | null
  notes: string | null
  // CUPS del detalle de tarifa (servicios y cirugías) que se reporta en el RIPS.
  cupsCode?: string | null
  // Tipo RIPS del código en la tabla CUPSRips: AC = consulta, AP = procedimiento,
  // AT = estancia / otros servicios. null si el código no está en la tabla.
  cupsRipsType?: string | null
  // Si el código está habilitado en CUPSRips (el MUV rechaza los deshabilitados).
  cupsEnabled?: boolean | null
  // Código de la unidad mínima de dispensación del medicamento (tabla UPR), ej. 66 = tableta.
  medicinePresentationCode?: string | null
  // Profesional que prestó, prescribió u ordenó el servicio; el RIPS reporta su documento.
  // Null en cargos anteriores a este campo (el RIPS usa el de la HC inicial).
  professionalUserId?: number | null
  professionalName?: string | null
  professionalDocumentTypeCode?: string | null
  professionalDocumentNumber?: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface BillingMovementCreateRequest {
  admissionId: number
  movementType: BillingMovementType
  itemId: number | null
  itemCode: string | null
  name: string
  quantity: number
  unitValue: number
  contractId: number | null
  serviceCategory: string | null
  conceptType: string | null
  conceptDetails: string | null
  // Tipo de servicio (serviceCategory) que el backend reenvía como TipoItem en cada
  // línea de la factura electrónica.
  tipoItem: string | null
  notes: string | null
  // Si se omite al actualizar, el backend conserva el profesional ya registrado.
  professionalUserId?: number | null
}

export type BillingMovementUpdateRequest = Omit<
  BillingMovementCreateRequest,
  "admissionId"
>

export interface BillingMovementBatchUpdateRequest {
  items: (BillingMovementUpdateRequest & { id: number })[]
}

export interface ElectronicInvoiceResponse {
  id: number
  admissionId: number
  invoiceNum: string
  success: boolean
  cufe: string | null
  stateDian: string | null
  pdfUrl: string | null
  pdfBase64: string | null
  errorMessage: string | null
  createdAt: string
}

export interface ElectronicInvoiceNextNumberResponse {
  prefix: string
  nextNumber: number
  invoiceNum: string
}

export interface ElectronicInvoiceListItem {
  id: number
  admissionId: number
  invoiceNum: string
  cufe: string | null
  stateDian: string | null
  pdfUrl: string | null
  // El PDF no viaja en la lista ni en el detalle; se pide aparte (ELECTRONIC_INVOICE.PDF).
  hasPdf: boolean
  createdAt: string
  patientName: string
  patientDocument: string | null
  insurerName: string | null
  patientEmail: string | null
  // Indica si MediNexus ya tiene guardado el XML (AttachedDocument). Si es false, el
  // backend lo pide a Facturación Electrónica la primera vez que se consulta.
  hasAttachedDocument: boolean
  creditStatus: ElectronicInvoiceCreditStatus
  // Nota crédito aprobada que dejó la factura sin saldo (la anuló); null si no está anulada.
  creditNoteId: number | null
  creditNoteNum: string | null
  creditNoteHasPdf: boolean
}

// AttachedDocument: XML de la factura firmada + respuesta de la DIAN, en Base64. Es el
// que se envía al adquiriente y el que exige el MUV (xmlFevFile) junto al RIPS.
export interface ElectronicInvoiceAttachedDocument {
  id: number
  invoiceNum: string
  fileName: string
  base64: string
}

// PDF de la factura en Base64 (GET /electronic-invoices/{id}/pdf).
export type ElectronicInvoicePdf = ElectronicInvoiceAttachedDocument

export interface ElectronicInvoiceSendEmailResponse {
  email: string
  message: string
}

// Motivo de la nota crédito (GET /electronic-invoices/credit-note-concepts). El code es el
// que se envía a la DIAN.
export interface CreditNoteConcept {
  id: number
  code: string
  name: string
}

// Nota crédito electrónica (GET/POST /electronic-invoices/{id}/credit-notes).
export interface ElectronicCreditNote {
  id: number
  electronicInvoiceId: number
  creditNoteNum: string
  amount: number
  // true solo si la DIAN la aceptó (estado "00").
  success: boolean
  cude: string | null
  // null cuando el intento no llegó a la DIAN.
  stateDian: string | null
  pdfUrl: string | null
  hasPdf: boolean
  errorMessage: string | null
  createdAt: string
  kind: ElectronicCreditNoteKind
  // Motivo DIAN (tabla 13.2.4). null en las notas anteriores al motivo.
  conceptCode: string | null
  // Dejó la factura sin saldo: con esta nota aprobada la factura queda anulada.
  closesInvoice: boolean
  // Solo en las notas por ítems: qué se acreditó de cada línea.
  lines: ElectronicCreditNoteLineCredit[]
}

// Annulment: por el total. Items: por líneas. Value: notas por valor anteriores.
export type ElectronicCreditNoteKind = "Annulment" | "Items" | "Value"

// Estado de la factura frente a las notas crédito.
export type ElectronicInvoiceCreditStatus = "Billed" | "Partial" | "Voided"

export interface ElectronicCreditNoteLineCredit {
  lineIndex: number
  code: string
  description: string
  // null cuando se acreditó por valor.
  quantity: number | null
  amount: number
}

// Lo que se envía al emitir una nota por ítems: unidades o valor por línea.
export interface ElectronicCreditNoteItemInput {
  index: number
  quantity: number | null
  amount: number
}

export interface ElectronicCreditNoteSummary {
  electronicInvoiceId: number
  invoiceNum: string
  invoiceAmount: number
  creditedAmount: number
  balance: number
  // Consecutivo de la próxima nota (compartido con las facturas). Informativo.
  nextPrefix: string | null
  nextNumber: number | null
  creditNotes: ElectronicCreditNote[]
  status: ElectronicInvoiceCreditStatus
  // La anulación solo se permite si la factura no tiene ninguna nota aprobada.
  canAnnul: boolean
  // Líneas de la factura tal como se enviaron a la DIAN, con lo ya acreditado de cada una.
  lines: ElectronicCreditNoteLine[]
}

export interface ElectronicCreditNoteLine {
  index: number
  code: string
  description: string
  section: string
  group: string | null
  quantity: number
  unitPrice: number
  subtotal: number
  // Acreditado por notas por ítems aprobadas.
  creditedAmount: number
  creditedQuantity: number
}
