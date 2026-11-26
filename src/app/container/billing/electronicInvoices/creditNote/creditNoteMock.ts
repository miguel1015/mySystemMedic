// ─────────────────────────────────────────────────────────────────────────────
// VISTA PREVIA: datos de ejemplo mientras no existe el backend de notas crédito.
// Al conectar MediNexus, este archivo se reemplaza por hooks de React Query
// (listar notas de una factura, siguiente consecutivo y emitir).
// ─────────────────────────────────────────────────────────────────────────────

import type { CreditNote } from "./types"

export const MOCK_PREFIXES = ["NCV"]

export const MOCK_NEXT_NUMBER = 206

// La lista de facturas aún no trae el valor total; se inventa uno estable por factura.
export function mockInvoiceTotal(invoiceId: number) {
  const values = [187_600, 14_441_700, 2_350_000, 640_500, 8_912_300]
  return values[invoiceId % values.length]
}

// Algunas facturas traen una nota previa para ver el historial y el saldo en acción.
export function mockCreditNotes(invoiceId: number, invoiceNum: string): CreditNote[] {
  if (invoiceId % 3 !== 0) return []
  const total = mockInvoiceTotal(invoiceId)
  return [
    {
      id: invoiceId * 100 + 1,
      prefix: "NCV",
      number: 205,
      issuedAt: "2026-11-21T10:14:00",
      conceptCode: "4",
      amount: Math.round(total * 0.3),
      note: `Ajuste de tarifa pactada en el contrato para la factura ${invoiceNum}.`,
      dianStatus: "approved",
    },
  ]
}
