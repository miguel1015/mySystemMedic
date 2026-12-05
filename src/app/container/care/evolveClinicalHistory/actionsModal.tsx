"use client"

import Modal from "@/components/modal"
import {
  CLINICAL_RECORD_MODULES,
  ClinicalRecordModuleType,
} from "@/core/constants/clinicalRecordModules"
import { useNavigationAccess } from "@/core/hooks/authentication/useNavigationAccess"
import { ActiveAdmission } from "@/core/interfaces/care/types"
import {
  AlertOutlined,
  ExperimentOutlined,
  FileAddOutlined,
  FileTextOutlined,
  FormOutlined,
  HeartOutlined,
  InboxOutlined,
  MedicineBoxOutlined,
  MonitorOutlined,
  ProfileOutlined,
  RadarChartOutlined,
  ScissorOutlined,
  SwapOutlined,
} from "@ant-design/icons"
import { Empty, Skeleton } from "antd"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import TransferServiceForm from "./transferServiceForm"

interface ActionsModalProps {
  open: boolean
  onClose: () => void
  patient: ActiveAdmission | null
}

// Las claves deben coincidir con NavigationActions.Key en el backend (PatientActions). Qué
// acciones ve cada rol y en qué orden se decide en "Roles y permisos" (EVOLUCIONAR HC); aquí
// solo se define cómo se ve y a dónde lleva cada una.
const actions = [
  {
    key: "evolve",
    label: "Evolucionar Historia Clínica",
    icon: <FileTextOutlined style={{ fontSize: 28 }} />,
    path: "",
    color: "var(--theme-primary, #0F6F5C)",
    hoverBackground: "rgba(var(--theme-primary-rgb, 15,111,92), 0.12)",
    iconBackground: "rgba(var(--theme-primary-rgb, 15,111,92), 0.15)",
    shadowColor: "rgba(var(--theme-primary-rgb, 15,111,92), 0.25)",
  },
  {
    key: "nursing-notes",
    label: "Notas de Enfermería",
    icon: <ProfileOutlined style={{ fontSize: 28 }} />,
    path: "/care/clinicalRecords/nursingNotes",
    color: "#7cb305",
    hoverBackground: "#7cb30512",
    iconBackground: "#7cb30515",
    shadowColor: "#7cb30525",
  },
  {
    key: "diagnostic-procedures",
    label: "Procedimientos Diagnósticos",
    icon: <MonitorOutlined style={{ fontSize: 28 }} />,
    path: "/care/clinicalRecords/diagnosticProcedures",
    color: "#2f54eb",
    hoverBackground: "#2f54eb12",
    iconBackground: "#2f54eb15",
    shadowColor: "#2f54eb25",
  },
  {
    key: "expense-urgency",
    label: "Hoja de Gastos de Urgencias",
    icon: <AlertOutlined style={{ fontSize: 28 }} />,
    path: "/care/expenseSheet/urgency",
    color: "#d4380d",
    hoverBackground: "#d4380d12",
    iconBackground: "#d4380d15",
    shadowColor: "#d4380d25",
  },
  {
    key: "expense-hospitalization",
    label: "Hoja de Gastos Hospitalizacion",
    icon: <InboxOutlined style={{ fontSize: 28 }} />,
    path: "/care/expenseSheet/hospitalization",
    color: "#1677ff",
    hoverBackground: "#1677ff12",
    iconBackground: "#1677ff15",
    shadowColor: "#1677ff25",
  },
  {
    key: "expense-surgery",
    label: "Hoja Gastos de Cirugia",
    icon: <ScissorOutlined style={{ fontSize: 28 }} />,
    path: "/care/expenseSheet/surgery",
    color: "#531dab",
    hoverBackground: "#531dab12",
    iconBackground: "#531dab15",
    shadowColor: "#531dab25",
  },
  {
    key: "anesthesia-record",
    label: "Record de Anestesia",
    icon: <HeartOutlined style={{ fontSize: 28 }} />,
    path: "/care/anesthesiaRecord",
    color: "#cf1322",
    hoverBackground: "#cf132212",
    iconBackground: "#cf132215",
    shadowColor: "#cf132225",
  },
  {
    key: "lab-sheet",
    label: "Laboratorios",
    icon: <ExperimentOutlined style={{ fontSize: 28 }} />,
    path: "/care/labSheet",
    color: "#08979c",
    hoverBackground: "#08979c12",
    iconBackground: "#08979c15",
    shadowColor: "#08979c25",
  },
  {
    key: "medication",
    label: "Aplicacion de Medicamentos",
    icon: <MedicineBoxOutlined style={{ fontSize: 28 }} />,
    path: "/care/medicationApplication",
    color: "#389e0d",
    hoverBackground: "#389e0d12",
    iconBackground: "#389e0d15",
    shadowColor: "#389e0d25",
  },
  {
    key: "xray",
    label: "Rayos X",
    icon: <RadarChartOutlined style={{ fontSize: 28 }} />,
    path: "/care/xray",
    color: "#d46b08",
    hoverBackground: "#d46b0812",
    iconBackground: "#d46b0815",
    shadowColor: "#d46b0825",
  },
  {
    key: "medication-pos",
    label: "Medicamentos POS",
    icon: <FormOutlined style={{ fontSize: 28 }} />,
    path: "/care/medicationPos",
    color: "#c41d7f",
    hoverBackground: "#c41d7f12",
    iconBackground: "#c41d7f15",
    shadowColor: "#c41d7f25",
  },
  {
    key: "medical-orders",
    label: "Órdenes Médicas",
    icon: <FileAddOutlined style={{ fontSize: 28 }} />,
    path: "/care/medicalOrders",
    color: "#13a8a8",
    hoverBackground: "#13a8a812",
    iconBackground: "#13a8a815",
    shadowColor: "#13a8a825",
  },
  {
    key: "transfer-service",
    label: "Trasladar servicios",
    icon: <SwapOutlined style={{ fontSize: 28 }} />,
    path: "",
    color: "#0958d9",
    hoverBackground: "#0958d912",
    iconBackground: "#0958d915",
    shadowColor: "#0958d925",
  },
]

type PatientAction = (typeof actions)[number]

const actionsByKey = new Map<string, PatientAction>(actions.map((action) => [action.key, action]))

// Notas de enfermería y Procedimientos diagnósticos ya son acciones del paciente; no se
// repiten dentro de "Evolucionar historia clínica".
const MOVED_TO_PATIENT_ACTIONS = new Set<ClinicalRecordModuleType>([
  "nursing-notes",
  "diagnostic-procedures",
])

const clinicalEvolutionOptions = CLINICAL_RECORD_MODULES.filter(
  (module) => !MOVED_TO_PATIENT_ACTIONS.has(module.key),
)

const patientSummaryStyle = {
  backgroundColor: "rgba(var(--theme-primary-rgb, 15,111,92), 0.08)",
  borderLeft: "4px solid var(--theme-primary, #0F6F5C)",
  padding: "12px 16px",
  borderRadius: "0 8px 8px 0",
}

const ActionsModal = ({ open, onClose, patient }: ActionsModalProps) => {
  const router = useRouter()
  const [evolutionModalOpen, setEvolutionModalOpen] = useState(false)
  const [transferModalOpen, setTransferModalOpen] = useState(false)
  const { data: access, isLoading: loadingAccess } = useNavigationAccess()

  // Acciones que el rol tiene permitidas, en el orden configurado en el backend.
  // Con acceso total y sin acciones registradas aún en la BD, se muestran todas.
  const visibleActions = useMemo(() => {
    const allowed = access?.allowedActions ?? []
    if (access?.hasFullAccess && allowed.length === 0) return actions

    return allowed
      .map((key) => actionsByKey.get(key))
      .filter((action): action is PatientAction => action !== undefined)
  }, [access])

  const closeActionsModal = () => {
    setEvolutionModalOpen(false)
    setTransferModalOpen(false)
    onClose()
  }

  const buildPatientParams = () => {
    if (!patient) return null

    return new URLSearchParams({
      admissionId: String(patient.id),
      patientId: String(patient.patientId),
      patientName: patient.patientFullName,
      documentNumber: patient.documentNumber,
      careScope: patient.careScope,
      admissionDate: patient.admissionDate,
    })
  }

  const handleAction = (action: PatientAction) => {
    if (!visibleActions.includes(action)) return

    if (action.key === "evolve") {
      setEvolutionModalOpen(true)
      return
    }

    if (action.key === "transfer-service") {
      setTransferModalOpen(true)
      return
    }

    const params = buildPatientParams()
    if (!params) return

    router.push(`${action.path}?${params.toString()}`)
    closeActionsModal()
  }

  const handleEvolutionOption = (
    option: (typeof clinicalEvolutionOptions)[number],
  ) => {
    if (!patient) return

    // La historia clínica inicial obtiene los datos del paciente desde el
    // backend (useGetAdmissionById), así que no hace falta duplicarlos en la URL.
    if (option.key === "initial-clinical-history") {
      const params = new URLSearchParams({ admissionId: String(patient.id) })
      router.push(`${option.path}?${params.toString()}`)
      closeActionsModal()
      return
    }

    const params = buildPatientParams()
    if (!params) return

    params.set("recordType", option.key)
    params.set("recordLabel", option.label)

    router.push(`${option.path}?${params.toString()}`)
    closeActionsModal()
  }

  const renderPatientSummary = () => {
    if (!patient) return null

    return (
      <div style={{ marginBottom: 20 }}>
        <div style={patientSummaryStyle}>
          <span style={{ fontWeight: 600, color: "var(--theme-primary, #0F6F5C)" }}>
            Paciente:{" "}
          </span>
          <span style={{ fontWeight: 500 }}>{patient.patientFullName}</span>
          <span style={{ color: "var(--dash-text-secondary, #6b7280)", marginLeft: 12 }}>
            Doc: {patient.documentNumber}
          </span>
        </div>
      </div>
    )
  }

  return (
    <>
      <Modal
        open={open && !evolutionModalOpen && !transferModalOpen}
        onClose={closeActionsModal}
        title="Acciones del Paciente"
        size="lg"
      >
        {renderPatientSummary()}

        {loadingAccess && <Skeleton active paragraph={{ rows: 4 }} />}

        {!loadingAccess && visibleActions.length === 0 && (
          <Empty description="Tu rol no tiene acciones habilitadas para este paciente. Pídele al SuperAdmin que te las asigne en Roles y permisos." />
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
            gap: 16,
          }}
        >
          {visibleActions.map((action) => (
            <button
              key={action.key}
              onClick={() => handleAction(action)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
                padding: "24px 16px",
                border: "1px solid var(--dash-border, #e5e7eb)",
                borderRadius: 12,
                backgroundColor: "var(--dash-surface, #ffffff)",
                cursor: "pointer",
                transition: "all 0.25s ease",
                minHeight: 140,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = action.hoverBackground
                e.currentTarget.style.borderColor = action.color
                e.currentTarget.style.transform = "translateY(1px)"
                e.currentTarget.style.boxShadow = `inset 0 2px 5px ${action.shadowColor}`
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "var(--dash-surface, #ffffff)"
                e.currentTarget.style.borderColor = "var(--dash-border, #e5e7eb)"
                e.currentTarget.style.transform = "translateY(0)"
                e.currentTarget.style.boxShadow = "none"
              }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: "50%",
                  backgroundColor: action.iconBackground,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: action.color,
                }}
              >
                {action.icon}
              </div>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  textAlign: "center",
                  color: "var(--dash-text-primary, #111827)",
                  lineHeight: 1.3,
                }}
              >
                {action.label}
              </span>
            </button>
          ))}
        </div>
      </Modal>

      <Modal
        open={open && evolutionModalOpen}
        onClose={() => setEvolutionModalOpen(false)}
        title="Evolucionar historia clínica"
        size="lg"
      >
        {renderPatientSummary()}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: 12,
          }}
        >
          {clinicalEvolutionOptions.map((option) => (
            <button
              key={option.key}
              onClick={() => handleEvolutionOption(option)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                minHeight: 64,
                padding: "14px 16px",
                border: "1px solid var(--dash-border, #e5e7eb)",
                borderRadius: 8,
                backgroundColor: "var(--dash-surface, #ffffff)",
                color: "var(--dash-text-primary, #111827)",
                cursor: "pointer",
                fontSize: 14,
                fontWeight: 600,
                textAlign: "left",
                transition: "all 0.2s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor =
                  "rgba(var(--theme-primary-rgb, 15,111,92), 0.08)"
                e.currentTarget.style.borderColor = option.color
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "var(--dash-surface, #ffffff)"
                e.currentTarget.style.borderColor = "var(--dash-border, #e5e7eb)"
              }}
            >
              <span style={{ color: option.color, display: "flex" }}>
                {option.icon}
              </span>
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </Modal>

      <Modal
        open={open && transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="Trasladar servicios"
        size="md"
      >
        {renderPatientSummary()}
        <TransferServiceForm
          admissionId={patient?.id ?? null}
          onDone={closeActionsModal}
        />
      </Modal>
    </>
  )
}

export default ActionsModal
