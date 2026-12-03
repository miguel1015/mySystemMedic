import { proxyToBackend } from "../../_backendProxy"

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  return proxyToBackend("/api/radicacion/furips", { method: "POST", body: JSON.stringify(body ?? {}) })
}
