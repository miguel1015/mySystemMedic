// ─────────────────────────────────────────────────────────────────────────────
// VISTA PREVIA: datos de ejemplo mientras no existe el backend de notas crédito.
// Al conectar MediNexus, este archivo se reemplaza por hooks de React Query
// (líneas de la factura, notas de una factura, siguiente consecutivo y emitir).
// ─────────────────────────────────────────────────────────────────────────────

import type { CreditNote, InvoiceLine } from "./types"

export const MOCK_PREFIXES = ["NCV"]

export const MOCK_NEXT_NUMBER = 206

type RawLine = Omit<InvoiceLine, "index" | "subtotal">

const APPENDECTOMY = "471101 - APENDICECTOMÍA"

// Misma forma y orden de secciones que arma ElectronicInvoiceMapper en MediNexus.
const RAW_LINES: RawLine[] = [
  { code: "890201", description: "Consulta de primera vez por medicina general", section: "CONSULTA", group: null, quantity: 1, unitPrice: 45_000 },
  { code: "890701", description: "Consulta de urgencias por medicina general", section: "CONSULTA", group: null, quantity: 1, unitPrice: 62_000 },
  { code: "871121", description: "Radiografía de abdomen simple", section: "IMAGEN DIAGNÓSTICA / RX", group: null, quantity: 1, unitPrice: 58_400 },
  { code: "902210", description: "Hemograma IV (hemoglobina, hematocrito, recuento de eritrocitos)", section: "LABORATORIO", group: null, quantity: 1, unitPrice: 25_000 },
  { code: "907106", description: "Uroanálisis", section: "LABORATORIO", group: null, quantity: 1, unitPrice: 12_000 },
  { code: "1", description: "Honorarios cirujano", section: "PROCEDIMIENTO QUIRÚRGICO", group: APPENDECTOMY, quantity: 1, unitPrice: 850_000 },
  { code: "2", description: "Honorarios anestesiólogo", section: "PROCEDIMIENTO QUIRÚRGICO", group: APPENDECTOMY, quantity: 1, unitPrice: 520_000 },
  { code: "4", description: "Derechos de sala", section: "PROCEDIMIENTO QUIRÚRGICO", group: APPENDECTOMY, quantity: 1, unitPrice: 610_000 },
  { code: "5", description: "Materiales de cirugía", section: "PROCEDIMIENTO QUIRÚRGICO", group: APPENDECTOMY, quantity: 1, unitPrice: 180_000 },
  { code: "S12101", description: "Habitación bipersonal - día", section: "ESTANCIA", group: null, quantity: 2, unitPrice: 180_000 },
  { code: "INS-0412", description: "Catéter intravenoso periférico N.º 18", section: "INSUMOS", group: null, quantity: 2, unitPrice: 3_200 },
  { code: "INS-0090", description: "Equipo de macrogoteo", section: "INSUMOS", group: null, quantity: 1, unitPrice: 4_500 },
  { code: "INS-0233", description: "Jeringa desechable 5 ml", section: "INSUMOS", group: null, quantity: 6, unitPrice: 450 },
  { code: "19943544-01", description: "Acetaminofén 500 mg tableta", section: "MEDICAMENTOS", group: null, quantity: 10, unitPrice: 800 },
  { code: "20019853-02", description: "Dipirona 1 g/2 ml solución inyectable", section: "MEDICAMENTOS", group: null, quantity: 3, unitPrice: 2_400 },
  { code: "19960542-03", description: "Cefazolina 1 g polvo para inyección", section: "MEDICAMENTOS", group: null, quantity: 4, unitPrice: 9_800 },
  { code: "20057821-01", description: "Lactato de Ringer 500 ml", section: "MEDICAMENTOS", group: null, quantity: 2, unitPrice: 6_500 },
]

export function mockInvoiceLines(): InvoiceLine[] {
  return RAW_LINES.map((l, index) => ({ ...l, index, subtotal: l.quantity * l.unitPrice }))
}

export function mockInvoiceTotal() {
  return mockInvoiceLines().reduce((sum, l) => sum + l.subtotal, 0)
}

// Algunas facturas traen notas previas (una por ítems y otra por valor) para ver el
// historial, los topes por línea y el saldo en acción.
export function mockCreditNotes(invoiceId: number, invoiceNum: string): CreditNote[] {
  if (invoiceId % 3 !== 0) return []
  const lines = mockInvoiceLines()
  const acetaminophen = lines[13]
  const cefazolin = lines[15]
  return [
    {
      id: invoiceId * 100 + 2,
      prefix: "NCV",
      number: 205,
      issuedAt: "2026-11-21T10:14:00",
      conceptCode: "1",
      mode: "items",
      amount: 4 * acetaminophen.unitPrice + 2 * cefazolin.unitPrice,
      note: "Medicamentos devueltos sin abrir por el servicio de hospitalización.",
      dianStatus: "approved",
      lines: [
        {
          lineIndex: acetaminophen.index,
          code: acetaminophen.code,
          description: acetaminophen.description,
          quantity: 4,
          amount: 4 * acetaminophen.unitPrice,
        },
        {
          lineIndex: cefazolin.index,
          code: cefazolin.code,
          description: cefazolin.description,
          quantity: 2,
          amount: 2 * cefazolin.unitPrice,
        },
      ],
    },
    {
      id: invoiceId * 100 + 1,
      prefix: "NCV",
      number: 198,
      issuedAt: "2026-11-12T16:40:00",
      conceptCode: "5",
      mode: "value",
      amount: 50_000,
      note: `Descuento por pronto pago de la factura ${invoiceNum}.`,
      dianStatus: "approved",
      lines: [],
    },
  ]
}
