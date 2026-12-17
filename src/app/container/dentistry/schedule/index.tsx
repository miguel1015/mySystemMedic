"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Button, DatePicker, Segmented, Select } from "antd"
import { CalendarOutlined, LeftOutlined, PlusOutlined, RightOutlined } from "@ant-design/icons"
import dayjs from "dayjs"
import toast from "react-hot-toast"
import { Container } from "@/components/container"
import PageHeader from "@/components/dataTable/PageHeader"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import { useForm } from "react-hook-form"
import { z } from "zod"
import {
  useAppointmentStatus,
  useAppointments,
  useDentalCatalogs,
  useSaveAppointment,
} from "@/core/hooks/dentistry/useDentistry"
import type { AppointmentRequest, AppointmentStatus, DentalAppointment } from "@/core/interfaces/dentistry/types"
import NewVisitModal, { type NewVisitDefaults } from "../visits/NewVisitModal"
import {
  AppointmentStatusTag,
  PatientSelect,
  PopupLayer,
  ProfessionalSelect,
  personName,
} from "../shared/components"
import { FormField, REQUIRED, dentalResolver, zOptionalId, zOptionalText, zRequiredId } from "../shared/form"
import { APPOINTMENT_STATUS_STYLE, addDays, fmtTime, isoDate, startOfWeekIso, todayIso } from "../shared/format"
import { CHAIRS_EMPTY } from "../shared/pickers"
import styles from "../shared/dentistry.module.scss"

const START_HOUR = 7
const END_HOUR = 20
const SLOT_MINUTES = 30
const SLOT_PX = 28
const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]

interface Draft {
  id?: number
  patientId: number | null
  patientLabel?: string
  professionalUserId: number | null
  chairId: number | null
  date: string
  start: string
  duration: number
  reason: string
  notes: string
}

const appointmentSchema = z.object({
  patientId: zRequiredId,
  professionalUserId: zRequiredId,
  chairId: zOptionalId,
  date: z.string().min(1, REQUIRED),
  start: z.string().regex(/^\d{2}:\d{2}$/, REQUIRED),
  duration: z.number({ required_error: REQUIRED, invalid_type_error: REQUIRED }).int().positive(),
  reason: zOptionalText(300),
  notes: zOptionalText(1000),
})

function AppointmentForm({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { data: catalogs } = useDentalCatalogs()
  const save = useSaveAppointment()
  const [patientLabel, setPatientLabel] = useState(draft.patientLabel)
  const { control, handleSubmit } = useForm<z.input<typeof appointmentSchema>, unknown, z.output<typeof appointmentSchema>>({
    resolver: dentalResolver(appointmentSchema),
    defaultValues: {
      patientId: draft.patientId as number,
      professionalUserId: draft.professionalUserId as number,
      chairId: draft.chairId,
      date: draft.date,
      start: draft.start,
      duration: draft.duration,
      reason: draft.reason,
      notes: draft.notes,
    },
  })

  const submit = handleSubmit((form) => {
    const start = dayjs(`${form.date}T${form.start}`)
    const data: AppointmentRequest = {
      patientId: form.patientId,
      professionalUserId: form.professionalUserId,
      chairId: form.chairId,
      startAt: start.toISOString(),
      endAt: start.add(form.duration, "minute").toISOString(),
      reason: form.reason,
      notes: form.notes,
    }
    save.mutate(
      { id: draft.id, data },
      {
        onSuccess: () => {
          toast.success(draft.id ? "Cita actualizada" : "Cita agendada")
          onClose()
        },
        onError: (e: Error) => toast.error(e.message),
      },
    )
  })

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={draft.id ? "Editar cita" : "Nueva cita"}
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="primary" onClick={() => void submit()} loading={save.isPending}>
            {draft.id ? "Guardar" : "Agendar"}
          </Button>
        </>
      }
    >
      <PopupLayer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <FormField name="patientId" control={control} label="Paciente *">
            {(field) => (
              <PatientSelect
                value={field.value}
                initialLabel={patientLabel}
                onChange={(id, label) => {
                  field.onChange(id)
                  setPatientLabel(label)
                }}
              />
            )}
          </FormField>
        </GridContainer>
        <GridContainer columns="col-6" gap="g-3" container={false}>
          <FormField name="professionalUserId" control={control} label="Profesional *">
            {(field) => <ProfessionalSelect value={field.value} onChange={field.onChange} />}
          </FormField>
          <SelectAutocomplete
            name="chairId"
            control={control}
            label="Unidad / sillón"
            placeholder="Sin asignar"
            options={(catalogs?.chairs ?? []).filter((c) => c.isActive).map((c) => ({ value: c.id, label: c.name }))}
            notFoundContent={CHAIRS_EMPTY}
          />
        </GridContainer>
        <GridContainer columns="col-4" gap="g-3" container={false}>
          <Input type="date" name="date" control={control} label="Fecha *" />
          <Input type="time" name="start" control={control} label="Hora *" step={300} />
          <SelectAutocomplete
            name="duration"
            control={control}
            label="Duración *" placeholder="Seleccione"
            options={[15, 20, 30, 45, 60, 90, 120, 180].map((m) => ({ value: m, label: `${m} min` }))}
          />
        </GridContainer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <Input name="reason" control={control} label="Motivo" maxLength={300} placeholder="Control, valoración, resina…" />
          <TextArea name="notes" control={control} label="Notas" placeholder="Notas" rows={2} />
        </GridContainer>
      </PopupLayer>
    </Modal>
  )
}

function AppointmentDetail({
  appointment,
  onClose,
  onEdit,
  onAttend,
}: {
  appointment: DentalAppointment
  onClose: () => void
  onEdit: () => void
  onAttend: () => void
}) {
  const router = useRouter()
  const changeStatus = useAppointmentStatus()
  const a = appointment
  const active = ["Programada", "Confirmada"].includes(a.status)

  const setStatus = (status: AppointmentStatus) =>
    changeStatus.mutate(
      { id: a.id, status },
      {
        onSuccess: () => {
          toast.success(`Cita ${status.toLowerCase()}`)
          onClose()
        },
        onError: (e: Error) => toast.error(e.message),
      },
    )

  return (
    <Modal
      open
      onClose={onClose}
      title="Cita"
      footer={
        <div className="d-flex gap-2 flex-wrap justify-content-end">
          {active && (
            <>
              <Button danger onClick={() => setStatus("Cancelada")} loading={changeStatus.isPending}>
                Cancelar cita
              </Button>
              <Button onClick={() => setStatus("Inasistencia")} loading={changeStatus.isPending}>
                No asistió
              </Button>
              {a.status === "Programada" && (
                <Button onClick={() => setStatus("Confirmada")} loading={changeStatus.isPending}>
                  Confirmar
                </Button>
              )}
              <Button onClick={onEdit}>Editar</Button>
              <Button type="primary" onClick={onAttend}>
                Atender
              </Button>
            </>
          )}
          {a.status === "Cancelada" || a.status === "Inasistencia" ? (
            <Button onClick={() => setStatus("Programada")} loading={changeStatus.isPending}>
              Reprogramar
            </Button>
          ) : null}
          {a.visitId && (
            <Button type="primary" onClick={() => router.push(`/dentistry/visits/${a.visitId}`)}>
              Ver atención
            </Button>
          )}
        </div>
      }
    >
      <div className={styles.stack}>
        <div className={styles.cell}>
          <span className={styles.visitName}>{personName(a.patientName)}</span>
          <span className={styles.sub}>
            {a.patientDocument} {a.patientPhone ? `· Tel. ${a.patientPhone}` : ""}
          </span>
        </div>
        <div className={styles.metaList}>
          <span>
            {new Date(a.startAt).toLocaleDateString("es-CO", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })} · {fmtTime(a.startAt)} – {fmtTime(a.endAt)}
          </span>
          <span>{personName(a.professionalName)}</span>
          {a.chairName && <span>{a.chairName}</span>}
          <AppointmentStatusTag status={a.status} />
        </div>
        {a.reason && <div>{a.reason}</div>}
        {a.notes && <div className={styles.sub}>{a.notes}</div>}
      </div>
    </Modal>
  )
}

export default function DentalScheduleContainer() {
  const [view, setView] = useState<"Semana" | "Día">("Semana")
  const [anchor, setAnchor] = useState(todayIso())
  const [professionalId, setProfessionalId] = useState<number | null>(null)
  const [chairId, setChairId] = useState<number | null>(null)
  const { data: catalogs } = useDentalCatalogs()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [detail, setDetail] = useState<DentalAppointment | null>(null)
  const [attend, setAttend] = useState<NewVisitDefaults | null>(null)

  const days = useMemo(() => {
    if (view === "Día") return [anchor]
    const monday = startOfWeekIso(anchor)
    return Array.from({ length: 6 }, (_, i) => addDays(monday, i))
  }, [view, anchor])

  const { data: appointments = [] } = useAppointments({
    from: days[0],
    to: days[days.length - 1],
    professionalId,
    chairId,
  })

  const slots = ((END_HOUR - START_HOUR) * 60) / SLOT_MINUTES
  const today = todayIso()

  const newDraft = (date: string, start: string): Draft => ({
    patientId: null,
    professionalUserId: professionalId,
    chairId,
    date,
    start,
    duration: 30,
    reason: "",
    notes: "",
  })

  const editDraft = (a: DentalAppointment): Draft => ({
    id: a.id,
    patientId: a.patientId,
    patientLabel: `${personName(a.patientName)} · ${a.patientDocument ?? ""}`,
    professionalUserId: a.professionalUserId,
    chairId: a.chairId,
    date: isoDate(new Date(a.startAt)),
    start: dayjs(a.startAt).format("HH:mm"),
    duration: Math.max(5, dayjs(a.endAt).diff(dayjs(a.startAt), "minute")),
    reason: a.reason ?? "",
    notes: a.notes ?? "",
  })

  const move = (dir: number) => setAnchor(addDays(anchor, dir * (view === "Día" ? 1 : 7)))

  return (
    <PopupLayer>
      <Container>
        <PageHeader
          icon={<CalendarOutlined />}
          title="Agenda"
          subtitle="Citas por profesional y unidad odontológica"
          actions={
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setDraft(newDraft(anchor, "08:00"))}>
              Nueva cita
            </Button>
          }
        />

        <div className={styles.toolbar}>
          <Button icon={<LeftOutlined />} onClick={() => move(-1)} aria-label="Anterior" />
          <Button onClick={() => setAnchor(todayIso())}>Hoy</Button>
          <Button icon={<RightOutlined />} onClick={() => move(1)} aria-label="Siguiente" />
          <DatePicker format="DD/MM/YYYY" allowClear={false} value={dayjs(anchor)} onChange={(d) => d && setAnchor(d.format("YYYY-MM-DD"))} />
          <Segmented value={view} onChange={(v) => setView(v as "Semana" | "Día")} options={["Semana", "Día"]} />
          <ProfessionalSelect
            allowClear
            value={professionalId}
            onChange={setProfessionalId}
            placeholder="Todos los profesionales"
            style={{ width: 240 }}
          />
          <Select
            allowClear
            placeholder="Todos los sillones"
            style={{ width: 180 }}
            value={chairId ?? undefined}
            onChange={(v) => setChairId(v ?? null)}
            options={(catalogs?.chairs ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />
          <span className={styles.toolbarEnd}>{appointments.filter((a) => a.status !== "Cancelada").length} citas</span>
        </div>

        <div className={styles.calendar} style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(140px, 1fr))` }}>
          <div className={styles.calendarHead} style={{ borderLeft: "none" }} />
          {days.map((d, i) => (
            <div key={d} className={`${styles.calendarHead} ${d === today ? styles.calendarToday : ""}`}>
              {view === "Día" ? new Date(`${d}T00:00:00`).toLocaleDateString("es-CO", { weekday: "long", day: "2-digit", month: "2-digit" }) : `${DAY_NAMES[i]} ${dayjs(d).format("DD/MM")}`}
            </div>
          ))}

          <div className={styles.calendarHours}>
            {Array.from({ length: END_HOUR - START_HOUR }, (_, h) => (
              <div key={h} className={styles.calendarHour} style={{ height: SLOT_PX * (60 / SLOT_MINUTES) }}>
                {dayjs().hour(START_HOUR + h).minute(0).format("h a")}
              </div>
            ))}
          </div>

          {days.map((d) => {
            const dayAppointments = appointments.filter((a) => isoDate(new Date(a.startAt)) === d)
            return (
              <div key={d} className={styles.calendarDay}>
                {Array.from({ length: slots }, (_, s) => {
                  const minutes = START_HOUR * 60 + s * SLOT_MINUTES
                  const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
                  return (
                    <div
                      key={s}
                      className={styles.calendarSlot}
                      style={{ height: SLOT_PX }}
                      onClick={() => setDraft(newDraft(d, time))}
                      title={`Agendar ${time}`}
                    />
                  )
                })}
                {dayAppointments.map((a) => {
                  const start = new Date(a.startAt)
                  const end = new Date(a.endAt)
                  const startMin = start.getHours() * 60 + start.getMinutes() - START_HOUR * 60
                  const duration = Math.max(15, (end.getTime() - start.getTime()) / 60000)
                  const top = (startMin / SLOT_MINUTES) * SLOT_PX
                  const height = (duration / SLOT_MINUTES) * SLOT_PX - 2
                  const style = APPOINTMENT_STATUS_STYLE[a.status]
                  return (
                    <button
                      key={a.id}
                      type="button"
                      className={styles.appointment}
                      style={{ top, height, background: style.bg, borderColor: style.border, color: style.text }}
                      onClick={(e) => {
                        e.stopPropagation()
                        setDetail(a)
                      }}
                      title={`${fmtTime(a.startAt)} ${a.patientName} · ${a.status}`}
                    >
                      <span className={styles.appointmentTitle}>
                        {fmtTime(a.startAt)} {personName(a.patientName)}
                      </span>
                      {height > 30 && (
                        <span style={{ display: "block", opacity: 0.85 }}>
                          {[a.reason, !professionalId && a.professionalName ? personName(a.professionalName) : null]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>

        {draft && <AppointmentForm draft={draft} onClose={() => setDraft(null)} />}
        {detail && (
          <AppointmentDetail
            appointment={detail}
            onClose={() => setDetail(null)}
            onEdit={() => {
              setDraft(editDraft(detail))
              setDetail(null)
            }}
            onAttend={() => {
              setAttend({
                patientId: detail.patientId,
                patientLabel: `${personName(detail.patientName)} · ${detail.patientDocument ?? ""}`,
                professionalUserId: detail.professionalUserId,
                chairId: detail.chairId,
                appointmentId: detail.id,
                reason: detail.reason,
              })
              setDetail(null)
            }}
          />
        )}
        <NewVisitModal open={!!attend} onClose={() => setAttend(null)} defaults={attend ?? undefined} />
      </Container>
    </PopupLayer>
  )
}
