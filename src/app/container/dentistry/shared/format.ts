import type {
  AppointmentStatus,
  PlanItemStatus,
  PlanStatus,
  VisitStatus,
} from "@/core/interfaces/dentistry/types"

const moneyFormat = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
})

export const fmtMoney = (n?: number | null) => moneyFormat.format(Number(n ?? 0))

// "2026-01-31" -> "31/01/2026" sin pasar por Date (evita el corrimiento de zona horaria).
export function fmtDate(value?: string | null) {
  if (!value) return "—"
  const [y, m, d] = value.slice(0, 10).split("-")
  return y && m && d ? `${d}/${m}/${y}` : value
}

export function fmtDateTime(value?: string | null) {
  if (!value) return "—"
  const date = new Date(value)
  return `${date.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" })} ${fmtTime(value)}`
}

export function fmtTime(value?: string | null) {
  if (!value) return "—"
  return new Date(value).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })
}

const pad = (n: number) => String(n).padStart(2, "0")

// Fecha local del navegador como "yyyy-MM-dd".
export function isoDate(d: Date = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const todayIso = () => isoDate()

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number)
  return isoDate(new Date(y, m - 1, d + days))
}

export function startOfMonthIso(d: Date = new Date()) {
  return isoDate(new Date(d.getFullYear(), d.getMonth(), 1))
}

// Lunes de la semana de la fecha dada.
export function startOfWeekIso(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  const date = new Date(y, m - 1, d)
  const shift = (date.getDay() + 6) % 7
  return isoDate(new Date(y, m - 1, d - shift))
}

export const receiptNumber = (n: number) => `RC-${String(n).padStart(6, "0")}`

export const VISIT_STATUS_COLOR: Record<VisitStatus, string> = {
  Abierta: "blue",
  Cerrada: "green",
  Anulada: "default",
}

export const APPOINTMENT_STATUS_COLOR: Record<AppointmentStatus, string> = {
  Programada: "blue",
  Confirmada: "cyan",
  Atendida: "green",
  Cancelada: "default",
  Inasistencia: "red",
}

// Colores del bloque de la cita en la agenda (fondo, borde).
export const APPOINTMENT_STATUS_STYLE: Record<AppointmentStatus, { bg: string; border: string; text: string }> = {
  Programada: { bg: "#eff6ff", border: "#3b82f6", text: "#1e3a8a" },
  Confirmada: { bg: "#ecfeff", border: "#0891b2", text: "#164e63" },
  Atendida: { bg: "#f0fdf4", border: "#16a34a", text: "#14532d" },
  Cancelada: { bg: "#f4f4f5", border: "#a1a1aa", text: "#52525b" },
  Inasistencia: { bg: "#fef2f2", border: "#dc2626", text: "#7f1d1d" },
}

export const PLAN_STATUS_COLOR: Record<PlanStatus, string> = {
  Borrador: "default",
  Aprobado: "blue",
  "En curso": "gold",
  Finalizado: "green",
  Cancelado: "red",
}

export const PLAN_ITEM_STATUS_COLOR: Record<PlanItemStatus, string> = {
  Pendiente: "gold",
  Realizado: "green",
  Cancelado: "default",
}

// Descarga un archivo recibido en Base64.
export function downloadBase64(base64: string, fileName: string, contentType: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  downloadBlob(new Blob([bytes], { type: contentType }), fileName)
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function openBase64(base64: string, contentType: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: contentType }))
  window.open(url, "_blank", "noopener")
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

// Lee un archivo como data URL (para imágenes).
export function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

// "2026-12-17T15:30" (hora local del navegador) -> ISO UTC.
export const localToIso = (date: string, time: string) => new Date(`${date}T${time}:00`).toISOString()
