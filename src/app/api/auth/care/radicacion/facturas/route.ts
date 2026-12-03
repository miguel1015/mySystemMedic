import { proxyToBackend } from "../../_backendProxy"

export async function GET(req: Request) {
  const { search } = new URL(req.url)
  return proxyToBackend(`/api/radicacion/facturas${search}`)
}
