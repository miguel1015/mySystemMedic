"use client"

import { ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Button, ConfigProvider, Select, Spin, Tag } from "antd"
import { ClearOutlined, PrinterOutlined, UserAddOutlined, WarningOutlined } from "@ant-design/icons"
import Modal from "@/components/modal"
import { InstitutionLogo } from "@/components/print/InstitutionLogo"
import { INSTITUTION_PROVIDER_ID } from "@/core/constants/institution"
import { useNavigationAccess } from "@/core/hooks/authentication/useNavigationAccess"
import { useDentalCatalogs, useDentalPatients, usePatientPhoto } from "@/core/hooks/dentistry/useDentistry"
import { useGetProvider } from "@/core/hooks/parameterization/providers/useGetProvider"
import type { AppointmentStatus, PlanStatus, VisitStatus } from "@/core/interfaces/dentistry/types"
import { canAccessRoute } from "@/core/utils/routeAccess"
import { formatPersonName } from "@/core/utils/displayText"
import { APPOINTMENT_STATUS_COLOR, PLAN_STATUS_COLOR, VISIT_STATUS_COLOR, fmtMoney } from "./format"
import DentalPatientForm from "./DentalPatientForm"
import styles from "./dentistry.module.scss"
import "./print.css"

export const DENTAL_ROUTES = {
  home: "/dentistry",
  schedule: "/dentistry/schedule",
  visits: "/dentistry/visits",
  patients: "/dentistry/patients",
  plans: "/dentistry/treatmentPlans",
  cashier: "/dentistry/cashier",
  billing: "/dentistry/billing",
  reports: "/dentistry/reports",
  settings: "/dentistry/settings",
} as const

// Muestra solo las acciones de las vistas que el rol puede abrir (el backend también lo
// valida). Mientras carga no muestra nada para no ofrecer botones que luego fallen.
export function useDentalAccess() {
  const { data } = useNavigationAccess()
  return (route: string) => (data ? canAccessRoute(route, data) : false)
}

// El modal del sistema usa z-index 1050: sin esto los desplegables de antd (selects,
// calendarios) se abren detrás de él.
export function PopupLayer({ children }: { children: ReactNode }) {
  return <ConfigProvider theme={{ token: { zIndexPopupBase: 1100 } }}>{children}</ConfigProvider>
}

export function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])
  return debounced
}

export const personName = (name?: string | null) => (name ? formatPersonName(name) : "—")

export function Stat({ label, value, hint }: { label: ReactNode; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.statValue}>{value}</span>
      {hint && <span className={styles.statHint}>{hint}</span>}
    </div>
  )
}

export function Money({ value, signed }: { value: number; signed?: boolean }) {
  const cls = signed ? (value > 0 ? styles.positive : value < 0 ? styles.negative : "") : ""
  return <span className={`${styles.money} ${cls}`}>{fmtMoney(value)}</span>
}

export const VisitStatusTag = ({ status }: { status: VisitStatus }) => (
  <Tag color={VISIT_STATUS_COLOR[status]}>{status}</Tag>
)

export const AppointmentStatusTag = ({ status }: { status: AppointmentStatus }) => (
  <Tag color={APPOINTMENT_STATUS_COLOR[status]}>{status}</Tag>
)

export const PlanStatusTag = ({ status }: { status: PlanStatus }) => <Tag color={PLAN_STATUS_COLOR[status]}>{status}</Tag>

export function AlertsBar({ alerts }: { alerts: string[] }) {
  if (!alerts.length) return null
  return (
    <div className={styles.alerts} role="note" aria-label="Alertas clínicas">
      {alerts.map((a) => (
        <span key={a} className={styles.alert}>
          <WarningOutlined /> {a}
        </span>
      ))}
    </div>
  )
}

export function Panel({
  title,
  hint,
  actions,
  children,
}: {
  title: ReactNode
  hint?: ReactNode
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}>
        <h3 className={styles.panelTitle}>{title}</h3>
        {hint && <p className={styles.panelHint}>{hint}</p>}
        {actions && <div className={styles.panelActions}>{actions}</div>}
      </div>
      {children}
    </section>
  )
}

// Buscador de pacientes de Odontología (registro propio del módulo). Permite registrar
// uno nuevo sin salir de la pantalla.
export function PatientSelect({
  value,
  onChange,
  initialLabel,
  allowCreate = true,
  placeholder = "Buscar por nombre o documento…",
  disabled,
}: {
  value?: number | null
  onChange: (id: number | null, label?: string) => void
  initialLabel?: string | null
  allowCreate?: boolean
  placeholder?: string
  disabled?: boolean
}) {
  const [search, setSearch] = useState("")
  const debounced = useDebounced(search, 300)
  const { data = [], isFetching } = useDentalPatients(debounced)
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<{ value: number; label: string } | null>(null)

  const options = useMemo(() => {
    const list = data.map((p) => ({
      value: p.id,
      label: `${formatPersonName(p.fullName)} · ${p.documentTypeCode ?? ""} ${p.documentNumber}`.trim(),
    }))
    if (value && !list.some((o) => o.value === value)) {
      const label = created?.value === value ? created.label : initialLabel
      if (label) list.unshift({ value, label })
    }
    return list
  }, [data, value, initialLabel, created])

  const onSaved = (p: { id: number; firstName: string; middleName: string | null; lastName: string; secondLastName: string | null; documentNumber: string }) => {
    const label = `${formatPersonName(
      [p.firstName, p.middleName, p.lastName, p.secondLastName].filter(Boolean).join(" "),
    )} · ${p.documentNumber}`
    setCreated({ value: p.id, label })
    onChange(p.id, label)
  }

  return (
    <div style={{ display: "flex", gap: 8 }}>
      <Select
        showSearch
        allowClear
        disabled={disabled}
        style={{ flex: 1, minWidth: 0 }}
        value={value ?? undefined}
        placeholder={placeholder}
        filterOption={false}
        onSearch={setSearch}
        onChange={(id, option) => {
          const label = Array.isArray(option) ? undefined : (option?.label as string | undefined)
          onChange(id ?? null, label)
        }}
        notFoundContent={isFetching ? <Spin size="small" /> : search.length < 2 ? "Escriba al menos 2 letras" : "Sin resultados"}
        options={options}
      />
      {allowCreate && !disabled && (
        <Button icon={<UserAddOutlined />} onClick={() => setCreating(true)} title="Registrar paciente nuevo">
          Nuevo
        </Button>
      )}
      <DentalPatientForm open={creating} onClose={() => setCreating(false)} onSaved={onSaved} />
    </div>
  )
}

// Foto del paciente, o sus iniciales si no tiene.
export function PatientAvatar({
  patientId,
  name,
  hasPhoto,
  size = 40,
}: {
  patientId: number
  name: string
  hasPhoto: boolean
  size?: number
}) {
  const { data } = usePatientPhoto(patientId, hasPhoto)
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("")
  return (
    <span className={styles.avatar} style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }} aria-hidden>
      {data ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`data:${data.contentType};base64,${data.base64}`} alt="" />
      ) : (
        initials
      )}
    </span>
  )
}

export function ProfessionalSelect({
  value,
  onChange,
  allowClear,
  placeholder = "Profesional",
  style,
}: {
  value?: number | null
  onChange: (id: number | null) => void
  allowClear?: boolean
  placeholder?: string
  style?: React.CSSProperties
}) {
  const { data } = useDentalCatalogs()
  return (
    <Select
      showSearch
      allowClear={allowClear}
      style={style}
      value={value ?? undefined}
      placeholder={placeholder}
      optionFilterProp="label"
      onChange={(v) => onChange(v ?? null)}
      options={(data?.professionals ?? []).map((p) => ({
        value: p.id,
        label: `${formatPersonName(p.name)}${p.profileName ? ` · ${p.profileName}` : ""}`,
      }))}
    />
  )
}

// Documento imprimible: se muestra en un modal y se imprime una copia montada en un portal
// fuera del modal (imprimir la del modal deja una primera página en blanco).
export function PrintModal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const { data: provider } = useGetProvider(INSTITUTION_PROVIDER_ID)
  const sheet = (
    <div className="dental-print-page">
      <header className="dental-print-header">
        <InstitutionLogo provider={provider} className="dental-print-logo" />
        <div className="dental-print-institution">
          <strong>{provider?.name || "Institución Prestadora de Salud"}</strong>
          {provider?.nit && <span>NIT: {provider.nit}</span>}
          {provider?.address && <span>{provider.address}</span>}
          {provider?.phone && <span>Tel: {provider.phone}</span>}
        </div>
      </header>
      <h2 className="dental-print-title">{title}</h2>
      {children}
    </div>
  )

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={title}
        size="xl"
        footer={
          <>
            <Button onClick={onClose}>Cerrar</Button>
            <Button type="primary" icon={<PrinterOutlined />} onClick={() => window.print()}>
              Imprimir
            </Button>
          </>
        }
      >
        <div className="dental-print-screen">{sheet}</div>
      </Modal>
      {open && typeof window !== "undefined" && createPortal(<div className="dental-print-portal">{sheet}</div>, document.body)}
    </>
  )
}

// Firma manuscrita en un lienzo (dedo, lápiz o mouse). Devuelve la imagen como data URL PNG.
export function SignaturePad({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const hasInk = useRef(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ratio = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * ratio
    canvas.height = rect.height * ratio
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.strokeStyle = "#111827"
  }, [])

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext("2d")
    if (!ctx) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    const p = point(e)
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
  }

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const ctx = e.currentTarget.getContext("2d")
    if (!ctx) return
    const p = point(e)
    ctx.lineTo(p.x, p.y)
    ctx.stroke()
    hasInk.current = true
  }

  const end = () => {
    if (!drawing.current) return
    drawing.current = false
    if (hasInk.current && canvasRef.current) onChange(canvasRef.current.toDataURL("image/png"))
  }

  const clear = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
    hasInk.current = false
    onChange(null)
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        className={styles.signaturePad}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
        aria-label="Área de firma"
      />
      <div className="d-flex justify-content-between align-items-center mt-1">
        <span className={styles.sub}>Firme dentro del recuadro</span>
        <Button size="small" icon={<ClearOutlined />} onClick={clear}>
          Limpiar
        </Button>
      </div>
    </div>
  )
}

export function Bars({ items, money = true }: { items: { name: string; total: number; count: number }[]; money?: boolean }) {
  const max = Math.max(1, ...items.map((i) => (money ? i.total : i.count)))
  if (!items.length) return <div className={styles.empty}>Sin datos en el periodo</div>
  return (
    <div className={styles.bars}>
      {items.map((i) => {
        const value = money ? i.total : i.count
        return (
          <div key={i.name} className={styles.barRow}>
            <span className={styles.barLabel} title={i.name}>
              {i.name}
            </span>
            <span className={styles.barTrack}>
              <span className={styles.barFill} style={{ width: `${(value / max) * 100}%`, display: "block" }} />
            </span>
            <span className={styles.money}>{money ? fmtMoney(i.total) : i.count}</span>
          </div>
        )
      })}
    </div>
  )
}
