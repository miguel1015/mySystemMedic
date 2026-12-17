"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Button, Empty, Result, Skeleton, Tabs } from "antd"
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  PlusOutlined,
  RollbackOutlined,
  StopOutlined,
} from "@ant-design/icons"
import toast from "react-hot-toast"
import { Container } from "@/components/container"
import ModalConfirm from "@/components/modalConfirmation.tsx"
import { usePlans, useVisit, useVisitAction } from "@/core/hooks/dentistry/useDentistry"
import type { DentalVisit } from "@/core/interfaces/dentistry/types"
import PaymentModal from "../../cashier/PaymentModal"
import {
  AlertsBar,
  DENTAL_ROUTES,
  Money,
  Panel,
  PlanStatusTag,
  PopupLayer,
  VisitStatusTag,
  personName,
  useDentalAccess,
} from "../../shared/components"
import { fmtDate, fmtDateTime } from "../../shared/format"
import ImagesPanel from "../../shared/ImagesPanel"
import PlanDetail from "../../treatmentPlans/PlanDetail"
import PlanEditor from "../../treatmentPlans/PlanEditor"
import { AnamnesisTab, ExamTab } from "./AnamnesisTab"
import ConsentsTab from "./ConsentsTab"
import GeneralTab from "./GeneralTab"
import OdontogramTab from "./OdontogramTab"
import PeriodontalTab from "./PeriodontalTab"
import PrescriptionsTab from "./PrescriptionsTab"
import ProceduresTab from "./ProceduresTab"
import styles from "../../shared/dentistry.module.scss"

function PlanTab({ visit, readOnly }: { visit: DentalVisit; readOnly: boolean }) {
  const { data: plans = [] } = usePlans({ patientId: visit.patientId })
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)

  return (
    <Panel
      title="Planes de tratamiento del paciente"
      hint="El plan se puede proponer desde los hallazgos del odontograma de esta atención"
      actions={
        !readOnly && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
            Nuevo plan
          </Button>
        )
      }
    >
      {plans.length === 0 ? (
        <Empty description="El paciente no tiene planes" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <div className={styles.list}>
          {plans.map((p) => (
            <button
              key={p.id}
              type="button"
              className={styles.listItem}
              style={{ textAlign: "left", cursor: "pointer" }}
              onClick={() => setOpenId(p.id)}
            >
              <div className={styles.listItemHead}>
                <span className={styles.cell}>
                  <span className={styles.cellMain}>{p.title}</span>
                  <span className={styles.sub}>
                    {fmtDate(p.createdAt)} · {p.itemsDone} de {p.itemsCount} realizados · abonado <Money value={p.paid} />
                  </span>
                </span>
                <span className="d-flex gap-2 align-items-center">
                  <Money value={p.netTotal} />
                  <PlanStatusTag status={p.status} />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
      <PlanEditor
        open={creating}
        onClose={() => setCreating(false)}
        patientId={visit.patientId}
        patientLabel={visit.patient?.fullName}
        visitId={visit.id}
        payerType={visit.payerType}
        contractId={visit.contractId}
        professionalUserId={visit.professionalUserId}
        onSaved={(p) => setOpenId(p.id)}
      />
      <PlanDetail planId={openId} open={!!openId} onClose={() => setOpenId(null)} />
    </Panel>
  )
}

export default function VisitWorkspace({ visitId }: { visitId: number }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const can = useDentalAccess()
  const { data: visit, isLoading, isError } = useVisit(visitId)
  const action = useVisitAction()
  const [tab, setTab] = useState(searchParams.get("tab") ?? "general")
  const [cancelling, setCancelling] = useState(false)
  const [paying, setPaying] = useState(false)

  if (isLoading) {
    return (
      <Container>
        <Skeleton active paragraph={{ rows: 8 }} />
      </Container>
    )
  }

  if (isError || !visit) {
    return (
      <Container>
        <Result
          status="404"
          title="Atención no encontrada"
          extra={<Button onClick={() => router.push(DENTAL_ROUTES.visits)}>Volver a atenciones</Button>}
        />
      </Container>
    )
  }

  const readOnly = visit.status !== "Abierta"
  const p = visit.patient

  const run = (kind: "close" | "reopen" | "cancel", message: string) =>
    action.mutate(
      { id: visit.id, action: kind },
      {
        onSuccess: () => {
          toast.success(message)
          setCancelling(false)
        },
        onError: (e: Error) => toast.error(e.message),
      },
    )

  const changeTab = (key: string) => {
    setTab(key)
    const url = new URL(window.location.href)
    url.searchParams.set("tab", key)
    window.history.replaceState(null, "", url.toString())
  }

  return (
    <PopupLayer>
      <Container>
        <div className="mb-2">
          <Link href={DENTAL_ROUTES.visits} className={styles.sub}>
            <ArrowLeftOutlined /> Atenciones
          </Link>
        </div>

        <div className={styles.visitHeader}>
          <div className={styles.visitPatient}>
            <span className={styles.visitName}>
              {personName(p?.fullName)} <VisitStatusTag status={visit.status} />
            </span>
            <span className={styles.metaList}>
              <span>
                {p?.documentTypeCode} {p?.documentNumber}
              </span>
              <span>{p?.age} años</span>
              {p?.sex && <span>{p.sex}</span>}
              {p?.phone && <span>Tel. {p.phone}</span>}
              <span>{visit.contractName ?? visit.payerType}</span>
              <span>Inicio {fmtDateTime(visit.startedAt)}</span>
              {visit.closedAt && <span>Cierre {fmtDateTime(visit.closedAt)}</span>}
              <span>{personName(visit.professionalName)}</span>
              {visit.chairName && <span>{visit.chairName}</span>}
            </span>
            <AlertsBar alerts={visit.alerts} />
          </div>
          <div className="d-flex gap-2 flex-wrap ms-auto">
            {can(DENTAL_ROUTES.patients) && (
              <Button onClick={() => router.push(`${DENTAL_ROUTES.patients}/${visit.patientId}`)}>Ficha del paciente</Button>
            )}
            {visit.payerType === "Particular" && visit.status !== "Anulada" && can(DENTAL_ROUTES.cashier) && (
              <Button icon={<DollarOutlined />} onClick={() => setPaying(true)}>
                Registrar pago
              </Button>
            )}
            {visit.status === "Abierta" && (
              <>
                <Button danger icon={<StopOutlined />} onClick={() => setCancelling(true)}>
                  Anular
                </Button>
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  loading={action.isPending}
                  onClick={() => run("close", "Atención cerrada")}
                >
                  Cerrar atención
                </Button>
              </>
            )}
            {visit.status === "Cerrada" && (
              <Button icon={<RollbackOutlined />} loading={action.isPending} onClick={() => run("reopen", "Atención reabierta")}>
                Reabrir
              </Button>
            )}
          </div>
        </div>

        <Tabs
          activeKey={tab}
          onChange={changeTab}
          destroyOnHidden
          items={[
            { key: "general", label: "Atención", children: <GeneralTab visit={visit} readOnly={readOnly} /> },
            { key: "anamnesis", label: "Anamnesis", children: <AnamnesisTab visitId={visit.id} readOnly={readOnly} /> },
            { key: "exam", label: "Examen", children: <ExamTab visitId={visit.id} readOnly={readOnly} /> },
            { key: "odontogram", label: "Odontograma", children: <OdontogramTab visitId={visit.id} readOnly={readOnly} /> },
            { key: "perio", label: "Periodontal", children: <PeriodontalTab visitId={visit.id} readOnly={readOnly} /> },
            { key: "plan", label: "Plan de tratamiento", children: <PlanTab visit={visit} readOnly={readOnly} /> },
            { key: "procedures", label: "Procedimientos y cargos", children: <ProceduresTab visit={visit} readOnly={readOnly} /> },
            { key: "consents", label: "Consentimientos", children: <ConsentsTab visit={visit} readOnly={readOnly} /> },
            { key: "rx", label: "Fórmulas y remisiones", children: <PrescriptionsTab visit={visit} readOnly={readOnly} /> },
            {
              key: "images",
              label: "Imágenes",
              children: <ImagesPanel patientId={visit.patientId} visitId={visit.id} readOnly={visit.status === "Anulada"} />,
            },
          ]}
        />

        <ModalConfirm
          open={cancelling}
          onClose={() => setCancelling(false)}
          title="Anular atención"
          subtitle="¿Anular la atención? Antes deben anularse sus cargos activos. La cita vuelve a quedar confirmada."
          loading={action.isPending}
          onConfirm={() => run("cancel", "Atención anulada")}
        />

        <PaymentModal
          open={paying}
          onClose={() => setPaying(false)}
          patientId={visit.patientId}
          patientLabel={p?.fullName}
          visitId={visit.id}
        />
      </Container>
    </PopupLayer>
  )
}
