import { ENDPOINTS } from "@/core/api/endpoints"
import type {
  ElectronicCreditNote,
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

// Saldo, próximo consecutivo e historial de notas crédito de una factura.
export function useGetCreditNotes(invoiceId?: number | null) {
  return useQuery({
    queryKey: summaryKey(invoiceId),
    queryFn: () =>
      request<ElectronicCreditNoteSummary>(ENDPOINTS.ELECTRONIC_INVOICE.CREDIT_NOTES(invoiceId!)),
    enabled: !!invoiceId,
  })
}

// Emite una nota crédito por valor. La respuesta llega con 200 aunque la DIAN la rechace:
// el resultado va en `success` / `errorMessage`.
export function useCreateCreditNote() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ invoiceId, amount }: { invoiceId: number; amount: number }) =>
      request<ElectronicCreditNote>(ENDPOINTS.ELECTRONIC_INVOICE.CREDIT_NOTES(invoiceId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      }),
    onSettled: (_data, _error, { invoiceId }) => {
      queryClient.invalidateQueries({ queryKey: summaryKey(invoiceId) })
      // El consecutivo es compartido con las facturas.
      queryClient.invalidateQueries({ queryKey: ["electronic-invoices", "next-number"] })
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
