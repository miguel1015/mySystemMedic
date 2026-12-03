import { ENDPOINTS } from "@/core/api/endpoints"
import type {
  CreditNoteConcept,
  ElectronicCreditNote,
  ElectronicCreditNoteItemInput,
  ElectronicCreditNoteSummary,
  ElectronicInvoicePdf,
} from "@/core/interfaces/care/billing"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { request } from "./useElectronicInvoiceDocuments"

const summaryKey = (invoiceId: number | null | undefined) => [
  "electronic-invoices",
  "credit-notes",
  invoiceId,
]

// Motivos de la nota crédito (tabla CreditNoteConcepts). Casi no cambian.
export function useGetCreditNoteConcepts() {
  return useQuery({
    queryKey: ["electronic-invoices", "credit-note-concepts"],
    queryFn: () => request<CreditNoteConcept[]>(ENDPOINTS.ELECTRONIC_INVOICE.CREDIT_NOTE_CONCEPTS),
    staleTime: Infinity,
  })
}

// Saldo, próximo consecutivo e historial de notas crédito de una factura.
export function useGetCreditNotes(invoiceId?: number | null) {
  return useQuery({
    queryKey: summaryKey(invoiceId),
    queryFn: () =>
      request<ElectronicCreditNoteSummary>(ENDPOINTS.ELECTRONIC_INVOICE.CREDIT_NOTES(invoiceId!)),
    enabled: !!invoiceId,
  })
}

// Anula la factura con una nota crédito por su saldo, que calcula el backend. La respuesta
// llega con 200 aunque la DIAN la rechace: el resultado va en `success` / `errorMessage`.
export function useCreateCreditNote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ invoiceId }: { invoiceId: number }) =>
      request<ElectronicCreditNote>(ENDPOINTS.ELECTRONIC_INVOICE.CREDIT_NOTES(invoiceId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
    onSettled: (_data, _error, { invoiceId }) => {
      queryClient.invalidateQueries({ queryKey: summaryKey(invoiceId) })
      // El consecutivo es compartido con las facturas.
      queryClient.invalidateQueries({ queryKey: ["electronic-invoices", "next-number"] })
      // La lista muestra si la factura quedó anulada.
      queryClient.invalidateQueries({ queryKey: ["electronic-invoices"], exact: true })
    },
  })
}

// Nota crédito por ítems: unidades o valor por línea. El backend valida contra lo que le
// queda a cada línea y contra el saldo de la factura.
export function useCreateCreditNoteItems() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      invoiceId,
      conceptCode,
      lines,
    }: {
      invoiceId: number
      conceptCode: string
      lines: ElectronicCreditNoteItemInput[]
    }) =>
      request<ElectronicCreditNote>(ENDPOINTS.ELECTRONIC_INVOICE.CREDIT_NOTES_ITEMS(invoiceId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conceptCode, lines }),
      }),
    onSettled: (_data, _error, { invoiceId }) => {
      queryClient.invalidateQueries({ queryKey: summaryKey(invoiceId) })
      queryClient.invalidateQueries({ queryKey: ["electronic-invoices", "next-number"] })
      queryClient.invalidateQueries({ queryKey: ["electronic-invoices"], exact: true })
    },
  })
}

// PDF de una nota crédito en Base64. Solo se pide al abrir la vista previa.
export function useGetCreditNotePdf(creditNoteId?: number | null) {
  return useQuery({
    queryKey: ["electronic-invoices", "credit-note-pdf", creditNoteId],
    queryFn: () =>
      request<ElectronicInvoicePdf>(ENDPOINTS.ELECTRONIC_INVOICE.CREDIT_NOTE_PDF(creditNoteId!)),
    enabled: !!creditNoteId,
    retry: false,
    staleTime: Infinity,
  })
}
