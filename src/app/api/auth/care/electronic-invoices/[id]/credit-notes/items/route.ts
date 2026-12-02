import { proxyToBackend } from "../../../../_backendProxy"

// Emite una nota crédito por ítems (llega hasta la DIAN).

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}))
  return proxyToBackend(`/api/electronic-invoices/${encodeURIComponent(params.id)}/credit-notes/items`, {
    method: "POST",
    body: JSON.stringify(body ?? {}),
  })
}
