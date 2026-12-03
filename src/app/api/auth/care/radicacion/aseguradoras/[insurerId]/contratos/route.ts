import { proxyToBackend } from "../../../../_backendProxy"

export async function GET(_req: Request, { params }: { params: { insurerId: string } }) {
  return proxyToBackend(`/api/radicacion/aseguradoras/${encodeURIComponent(params.insurerId)}/contratos`)
}
