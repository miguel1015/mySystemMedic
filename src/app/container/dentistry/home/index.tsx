"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button, Skeleton } from "antd"
import {
  CalendarOutlined,
  DollarOutlined,
  FileDoneOutlined,
  MedicineBoxOutlined,
  PlusOutlined,
  TeamOutlined,
} from "@ant-design/icons"
import { Container } from "@/components/container"
import PageHeader from "@/components/dataTable/PageHeader"
import { useMe } from "@/core/hooks/users/useMeUser"
import { useDentalCatalogs, useDentalDashboard } from "@/core/hooks/dentistry/useDentistry"
import type { DentalAppointment } from "@/core/interfaces/dentistry/types"
import {
  AppointmentStatusTag,
  DENTAL_ROUTES,
  Panel,
  PopupLayer,
  Stat,
  VisitStatusTag,
  personName,
  useDentalAccess,
} from "../shared/components"
import { fmtDate, fmtMoney, fmtTime } from "../shared/format"
import NewVisitModal, { type NewVisitDefaults } from "../visits/NewVisitModal"
import styles from "../shared/dentistry.module.scss"

const QUICK_LINKS = [
  { route: DENTAL_ROUTES.schedule, label: "Agenda", icon: <CalendarOutlined /> },
  { route: DENTAL_ROUTES.patients, label: "Pacientes", icon: <TeamOutlined /> },
  { route: DENTAL_ROUTES.visits, label: "Atenciones", icon: <MedicineBoxOutlined /> },
  { route: DENTAL_ROUTES.plans, label: "Planes de tratamiento", icon: <FileDoneOutlined /> },
  { route: DENTAL_ROUTES.cashier, label: "Caja", icon: <DollarOutlined /> },
]

export default function DentalHomeContainer() {
  const router = useRouter()
  const can = useDentalAccess()
  const { data: me } = useMe()
  const { data: catalogs } = useDentalCatalogs()
  // Un profesional ve por defecto su propia agenda; el resto del equipo ve la de todos.
  const isProfessional = !!me && !!catalogs?.professionals.some((p) => p.id === me.id)
  const [onlyMine, setOnlyMine] = useState(true)
  const professionalId = isProfessional && onlyMine ? me?.id : null
  const { data, isLoading } = useDentalDashboard(professionalId)
  const [visitDefaults, setVisitDefaults] = useState<NewVisitDefaults | null>(null)

  const attend = (a: DentalAppointment) => {
    if (a.visitId) return router.push(`/dentistry/visits/${a.visitId}`)
    setVisitDefaults({
      patientId: a.patientId,
      patientLabel: `${personName(a.patientName)}${a.patientDocument ? ` · ${a.patientDocument}` : ""}`,
      professionalUserId: a.professionalUserId,
      chairId: a.chairId,
      appointmentId: a.id,
      reason: a.reason,
    })
  }

  return (
    <PopupLayer>
      <Container>
        <PageHeader
          title="Odontología"
          subtitle={data ? `Hoy, ${fmtDate(data.date)}` : "Resumen del día"}
          actions={
            <div className="d-flex gap-2">
              {isProfessional && (
                <Button onClick={() => setOnlyMine((v) => !v)}>{onlyMine ? "Ver todo el equipo" : "Ver solo mi agenda"}</Button>
              )}
              {can(DENTAL_ROUTES.visits) && (
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setVisitDefaults({})}>
                  Nueva atención
                </Button>
              )}
            </div>
          }
        />

        {isLoading || !data ? (
          <Skeleton active paragraph={{ rows: 8 }} />
        ) : (
          <>
            <div className={styles.stats}>
              <Stat label="Citas de hoy" value={data.appointments.length} hint={data.noShowsToday ? `${data.noShowsToday} no asistieron` : undefined} />
              <Stat label="Atenciones abiertas" value={data.openVisits.length} />
              <Stat label="Recaudado hoy" value={fmtMoney(data.collectedToday)} hint={`${data.paymentsToday} pagos`} />
              <Stat label="Pendiente por facturar" value={fmtMoney(data.pendingToInvoice)} />
              <Stat label="Planes por aprobar" value={data.plansPendingApproval} />
            </div>

            <div className={styles.layout}>
              <Panel
                title="Agenda de hoy"
                actions={
                  can(DENTAL_ROUTES.schedule) && (
                    <Link href={DENTAL_ROUTES.schedule} className={styles.sub}>
                      Abrir agenda
                    </Link>
                  )
                }
              >
                {data.appointments.length === 0 ? (
                  <div className={styles.empty}>No hay citas para hoy</div>
                ) : (
                  <div className={styles.list}>
                    {data.appointments.map((a) => {
                      const canAttend = !["Cancelada", "Inasistencia", "Atendida"].includes(a.status) || !!a.visitId
                      return (
                        <div key={a.id} className={styles.listItem}>
                          <div className={styles.listItemHead}>
                            <span className={styles.cell}>
                              <span className={styles.cellMain}>
                                {fmtTime(a.startAt)} · {personName(a.patientName)}
                              </span>
                              <span className={styles.sub}>
                                {personName(a.professionalName)}
                                {a.chairName ? ` · ${a.chairName}` : ""}
                                {a.reason ? ` · ${a.reason}` : ""}
                              </span>
                            </span>
                            <span className="d-flex gap-2 align-items-center">
                              <AppointmentStatusTag status={a.status} />
                              {canAttend && can(DENTAL_ROUTES.visits) && (
                                <Button size="small" onClick={() => attend(a)}>
                                  {a.visitId ? "Abrir atención" : "Atender"}
                                </Button>
                              )}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Panel>

              <div className={styles.stack}>
                <Panel title="Atenciones abiertas">
                  {data.openVisits.length === 0 ? (
                    <div className={styles.empty}>No hay atenciones abiertas</div>
                  ) : (
                    <div className={styles.list}>
                      {data.openVisits.map((v) => (
                        <Link key={v.id} href={`/dentistry/visits/${v.id}`} className={styles.listItem}>
                          <div className={styles.listItemHead}>
                            <span className={styles.cell}>
                              <span className={styles.cellMain}>{personName(v.patientName)}</span>
                              <span className={styles.sub}>
                                {fmtDate(v.startedAt)} {fmtTime(v.startedAt)} · {personName(v.professionalName)}
                              </span>
                            </span>
                            <VisitStatusTag status={v.status} />
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </Panel>
                <Panel title="Accesos rápidos">
                  <div className="d-flex flex-wrap gap-2">
                    {QUICK_LINKS.filter((l) => can(l.route)).map((l) => (
                      <Button key={l.route} icon={l.icon} onClick={() => router.push(l.route)}>
                        {l.label}
                      </Button>
                    ))}
                  </div>
                </Panel>
              </div>
            </div>
          </>
        )}

        <NewVisitModal open={!!visitDefaults} onClose={() => setVisitDefaults(null)} defaults={visitDefaults ?? undefined} />
      </Container>
    </PopupLayer>
  )
}
