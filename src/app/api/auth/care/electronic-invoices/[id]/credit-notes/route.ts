import { proxyToBackend } from "../../../_backendProxy"

const path = (id: string) => `/api/electronic-invoices/${encodeURIComponent(id)}/credit-notes`

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  return proxyToBackend(path(params.id))
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const body = await req.json().catch(() => ({}))
  return proxyToBackend(path(params.id), { method: "POST", body: JSON.stringify(body ?? {}) })
}
