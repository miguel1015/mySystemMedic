"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button, Empty, Result, Select, Skeleton, Table, Tabs, Tag } from "antd"
import { ArrowLeftOutlined, DollarOutlined, EditOutlined, MedicineBoxOutlined, PlusOutlined } from "@ant-design/icons"
import { Container } from "@/components/container"
import {
  useDentalCatalogs,
  useDentalPatient,
  useOdontogramById,
  usePatientOdontograms,
  usePatientProcedures,
} from "@/core/hooks/dentistry/useDentistry"
import type { DentalAccountMovement, DentalProcedure, DentalVisitListItem } from "@/core/interfaces/dentistry/types"
import PaymentModal from "../cashier/PaymentModal"
import {
  AlertsBar,
  AppointmentStatusTag,
  DENTAL_ROUTES,
  Money,
  Panel,
  PatientAvatar,
  PlanStatusTag,
  PopupLayer,
  Stat,
  VisitStatusTag,
  personName,
  useDentalAccess,
} from "../shared/components"
import { fmtDate, fmtDateTime, fmtMoney, fmtTime } from "../shared/format"
import DentalPatientForm from "../shared/DentalPatientForm"
import ImagesPanel from "../shared/ImagesPanel"
import { OdontogramChart, OdontogramLegend, copIndex } from "../shared/Odontogram"
import PlanDetail from "../treatmentPlans/PlanDetail"
import PlanEditor from "../treatmentPlans/PlanEditor"
import NewVisitModal from "../visits/NewVisitModal"
import DocumentsPanel from "./DocumentsPanel"
import styles from "../shared/dentistry.module.scss"

function OdontogramHistory({ patientId }: { patientId: number }) {
  const { data: catalogs } = useDentalCatalogs()
  const { data: history = [] } = usePatientOdontograms(patientId)
  const [selected, setSelected] = useState<number | null>(null)
  const id = selected ?? history[0]?.id ?? null
  const { data: odontogram } = useOdontogramById(id)

  if (!history.length) return <Empty description="Aún no hay odontogramas" image={Empty.PRESENTED_IMAGE_SIMPLE} />
  const index = odontogram && catalogs ? copIndex(odontogram.entries, catalogs.findings) : null

  return (
    <Panel
      title="Odontograma"
      actions={
        <Select
          style={{ width: 300 }}
          value={id ?? undefined}
          onChange={setSelected}
          options={history.map((h) => ({
            value: h.id,
            label: `${fmtDate(h.createdAt)} · ${h.kind} · atención #${h.visitId}`,
          }))}
        />
      }
    >
      {odontogram && catalogs ? (
        <>
          <OdontogramChart dentition={odontogram.dentition} entries={odontogram.entries} findings={catalogs.findings} />
          <div className="d-flex justify-content-between flex-wrap gap-2 mt-2">
            <OdontogramLegend />
            {index && (
              <span className={styles.sub}>
                COP {index.cop.total} (C{index.cop.c} O{index.cop.o} P{index.cop.p}) · ceo {index.ceo.total}
              </span>
            )}
          </div>
        </>
      ) : (
        <Skeleton active />
      )}
    </Panel>
  )
}

export default function PatientFile({ patientId }: { patientId: number }) {
  const router = useRouter()
  const can = useDentalAccess()
  const { data, isLoading, isError } = useDentalPatient(patientId)
  const { data: procedures = [] } = usePatientProcedures(patientId)
  const [newVisit, setNewVisit] = useState(false)
  const [paying, setPaying] = useState(false)
  const [editing, setEditing] = useState(false)
  const [creatingPlan, setCreatingPlan] = useState(false)
  const [planId, setPlanId] = useState<number | null>(null)

  if (isLoading) {
    return (
      <Container>
        <Skeleton active paragraph={{ rows: 10 }} />
      </Container>
    )
  }
  if (isError || !data) {
    return (
      <Container>
        <Result status="404" title="Paciente no encontrado" extra={<Button onClick={() => router.push(DENTAL_ROUTES.patients)}>Volver</Button>} />
      </Container>
    )
  }

  const p = data.patient
  const account = data.account

  return (
    <PopupLayer>
      <Container>
        <div className="mb-2">
          <Link href={DENTAL_ROUTES.patients} className={styles.sub}>
            <ArrowLeftOutlined /> Pacientes
          </Link>
        </div>

        <div className={styles.visitHeader}>
          <PatientAvatar patientId={p.id} name={p.fullName} hasPhoto={p.hasPhoto} size={72} />
          <div className={styles.visitPatient}>
            <span className={styles.visitName}>{personName(p.fullName)}</span>
            <span className={styles.metaList}>
              <span>
                {p.documentTypeCode} {p.documentNumber}
              </span>
              <span>
                {p.age} años · nació el {fmtDate(p.birthDate)}
              </span>
              {p.sex && <span>{p.sex}</span>}
              {p.phone && <span>Tel. {p.phone}</span>}
              {p.email && <span>{p.email}</span>}
              <span>{p.insurerName ?? "Particular"}</span>
            </span>
            {p.guardianName && (
              <span className={styles.sub}>
                Acudiente: {personName(p.guardianName)}
                {p.guardianRelationship ? ` (${p.guardianRelationship})` : ""}
                {p.guardianPhone ? ` · Tel. ${p.guardianPhone}` : ""}
              </span>
            )}
            <AlertsBar alerts={data.alerts} />
          </div>
          <div className="d-flex gap-2 flex-wrap ms-auto">
            <Button icon={<EditOutlined />} onClick={() => setEditing(true)}>
              Datos personales
            </Button>
            {can(DENTAL_ROUTES.cashier) && (
              <Button icon={<DollarOutlined />} onClick={() => setPaying(true)}>
                Registrar pago
              </Button>
            )}
            {data.openVisitId ? (
              <Button type="primary" icon={<MedicineBoxOutlined />} onClick={() => router.push(`/dentistry/visits/${data.openVisitId}`)}>
                Continuar atención abierta
              </Button>
            ) : (
              can(DENTAL_ROUTES.visits) && (
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setNewVisit(true)}>
                  Nueva atención
                </Button>
              )
            )}
          </div>
        </div>

        <div className={styles.stats}>
          <Stat label="Atenciones" value={data.visits.length} hint={data.visits[0] ? `Última ${fmtDate(data.visits[0].startedAt)}` : undefined} />
          <Stat
            label="Saldo"
            value={fmtMoney(account.balance)}
            hint={account.balance < 0 ? "A favor del paciente" : account.balance > 0 ? "Pendiente por pagar" : "Al día"}
          />
          <Stat label="Por realizar (planes aprobados)" value={fmtMoney(account.approvedPlansPending)} />
          <Stat label="Índice de placa" value={data.lastPlaqueIndex != null ? `${data.lastPlaqueIndex.toFixed(1)} %` : "—"} />
        </div>

        <Tabs
          items={[
            {
              key: "summary",
              label: "Resumen",
              children: (
                <div className={styles.layout}>
                  <div className={styles.stack}>
                    {data.currentOdontogram ? (
                      <OdontogramHistory patientId={patientId} />
                    ) : (
                      <Panel title="Odontograma">
                        <Empty description="Aún no hay odontogramas" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                      </Panel>
                    )}
                  </div>
                  <div className={styles.stack}>
                    <Panel title="Próximas citas">
                      {data.upcomingAppointments.length === 0 ? (
                        <span className={styles.sub}>Sin citas programadas</span>
                      ) : (
                        <div className={styles.list}>
                          {data.upcomingAppointments.map((a) => (
                            <div key={a.id} className={styles.listItem}>
                              <div className={styles.listItemHead}>
                                <span className={styles.cell}>
                                  <span className={styles.cellMain}>
                                    {fmtDate(a.startAt)} · {fmtTime(a.startAt)}
                                  </span>
                                  <span className={styles.sub}>
                                    {personName(a.professionalName)}
                                    {a.reason ? ` · ${a.reason}` : ""}
                                  </span>
                                </span>
                                <AppointmentStatusTag status={a.status} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Panel>
                    <Panel
                      title="Planes de tratamiento"
                      actions={
                        can(DENTAL_ROUTES.plans) && (
                          <Button size="small" icon={<PlusOutlined />} onClick={() => setCreatingPlan(true)}>
                            Nuevo
                          </Button>
                        )
                      }
                    >
                      {data.plans.length === 0 ? (
                        <span className={styles.sub}>Sin planes</span>
                      ) : (
                        <div className={styles.list}>
                          {data.plans.map((pl) => (
                            <button
                              key={pl.id}
                              type="button"
                              className={styles.listItem}
                              style={{ textAlign: "left", cursor: "pointer" }}
                              onClick={() => setPlanId(pl.id)}
                            >
                              <div className={styles.listItemHead}>
                                <span className={styles.cell}>
                                  <span className={styles.cellMain}>{pl.title}</span>
                                  <span className={styles.sub}>
                                    {pl.itemsDone}/{pl.itemsCount} · {fmtMoney(pl.netTotal)}
                                  </span>
                                </span>
                                <PlanStatusTag status={pl.status} />
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </Panel>
                  </div>
                </div>
              ),
            },
            {
              key: "visits",
              label: `Atenciones (${data.visits.length})`,
              children: (
                <Table<DentalVisitListItem>
                  rowKey="id"
                  size="small"
                  dataSource={data.visits}
                  pagination={{ pageSize: 15, hideOnSinglePage: true }}
                  onRow={(v) => ({ onClick: () => router.push(`/dentistry/visits/${v.id}`), style: { cursor: "pointer" } })}
                  locale={{ emptyText: "Sin atenciones" }}
                  columns={[
                    { title: "Fecha", key: "d", render: (_, v) => fmtDateTime(v.startedAt) },
                    { title: "Profesional", key: "p", render: (_, v) => personName(v.professionalName) },
                    {
                      title: "Diagnóstico",
                      key: "dx",
                      render: (_, v) => (v.principalDiagnosisCode ? `${v.principalDiagnosisCode} · ${v.principalDiagnosisName}` : v.reasonForVisit ?? "—"),
                    },
                    { title: "Proced.", dataIndex: "proceduresCount", align: "center" },
                    { title: "Cargos", key: "c", align: "right", render: (_, v) => <Money value={v.chargesTotal} /> },
                    { title: "Estado", key: "s", render: (_, v) => <VisitStatusTag status={v.status} /> },
                  ]}
                />
              ),
            },
            {
              key: "procedures",
              label: "Tratamientos realizados",
              children: (
                <Table<DentalProcedure>
                  rowKey="id"
                  size="small"
                  dataSource={procedures.filter((x) => x.isActive)}
                  pagination={{ pageSize: 20, hideOnSinglePage: true }}
                  locale={{ emptyText: "Sin tratamientos" }}
                  columns={[
                    { title: "Fecha", key: "d", render: (_, x) => fmtDate(x.createdAt) },
                    { title: "Diente", key: "t", render: (_, x) => (x.tooth ? `${x.tooth}${x.surfaces ? ` ${x.surfaces}` : ""}` : "—") },
                    {
                      title: "Procedimiento",
                      key: "n",
                      render: (_, x) => (
                        <span>
                          <span className={styles.mono}>{x.cupsCode}</span> · {x.name}
                        </span>
                      ),
                    },
                    { title: "Profesional", key: "p", render: (_, x) => personName(x.professionalName) },
                    { title: "Valor", key: "v", align: "right", render: (_, x) => <Money value={x.total} /> },
                  ]}
                />
              ),
            },
            {
              key: "account",
              label: "Estado de cuenta",
              children: (
                <Panel
                  title="Estado de cuenta (particular)"
                  hint={`Cargos ${fmtMoney(account.totalCharges)} · Pagos ${fmtMoney(account.totalPayments)} · Saldo ${fmtMoney(account.balance)}`}
                >
                  <Table<DentalAccountMovement>
                    rowKey={(m) => `${m.kind}-${m.paymentId ?? ""}-${m.date}-${m.description}`}
                    size="small"
                    dataSource={account.movements}
                    pagination={{ pageSize: 20, hideOnSinglePage: true }}
                    locale={{ emptyText: "Sin movimientos" }}
                    columns={[
                      { title: "Fecha", key: "d", render: (_, m) => fmtDateTime(m.date) },
                      { title: "", key: "k", render: (_, m) => <Tag color={m.kind === "Pago" ? "green" : "blue"}>{m.kind}</Tag> },
                      { title: "Detalle", dataIndex: "description" },
                      { title: "Cargo", key: "c", align: "right", render: (_, m) => (m.charge ? <Money value={m.charge} /> : "") },
                      { title: "Pago", key: "p", align: "right", render: (_, m) => (m.payment ? <Money value={m.payment} /> : "") },
                    ]}
                  />
                </Panel>
              ),
            },
            { key: "documents", label: "Documentos", children: <DocumentsPanel patientId={patientId} /> },
            { key: "images", label: "Imágenes clínicas", children: <ImagesPanel patientId={patientId} /> },
          ]}
        />

        <NewVisitModal
          open={newVisit}
          onClose={() => setNewVisit(false)}
          defaults={{ patientId, patientLabel: `${personName(p.fullName)} · ${p.documentNumber}` }}
        />
        <PaymentModal open={paying} onClose={() => setPaying(false)} patientId={patientId} patientLabel={p.fullName} />
        <PlanEditor open={creatingPlan} onClose={() => setCreatingPlan(false)} patientId={patientId} patientLabel={p.fullName} onSaved={(pl) => setPlanId(pl.id)} />
        <PlanDetail planId={planId} open={!!planId} onClose={() => setPlanId(null)} />
        <DentalPatientForm open={editing} onClose={() => setEditing(false)} patientId={patientId} />
      </Container>
    </PopupLayer>
  )
}
