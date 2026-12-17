"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button, DatePicker, Select } from "antd"
import type { ColumnsType } from "antd/es/table"
import { PlusOutlined, UserOutlined } from "@ant-design/icons"
import dayjs from "dayjs"
import { Container } from "@/components/container"
import DataTable from "@/components/dataTable/DataTable"
import PageHeader from "@/components/dataTable/PageHeader"
import { useVisits } from "@/core/hooks/dentistry/useDentistry"
import type { DentalVisitListItem } from "@/core/interfaces/dentistry/types"
import { Money, PopupLayer, ProfessionalSelect, VisitStatusTag, personName } from "../shared/components"
import { addDays, fmtDateTime, todayIso } from "../shared/format"
import NewVisitModal from "./NewVisitModal"
import styles from "../shared/dentistry.module.scss"

export default function DentalVisitsContainer() {
  const router = useRouter()
  const [range, setRange] = useState<[string, string]>([addDays(todayIso(), -30), todayIso()])
  const [status, setStatus] = useState<string | null>(null)
  const [professionalId, setProfessionalId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)

  const { data = [], isLoading, isError, refetch } = useVisits({
    from: range[0],
    to: range[1],
    status,
    professionalId,
  })

  const columns: ColumnsType<DentalVisitListItem> = [
    {
      title: "Fecha",
      key: "date",
      render: (_, v) => <span className={styles.mono}>{fmtDateTime(v.startedAt)}</span>,
      sorter: (a, b) => a.startedAt.localeCompare(b.startedAt),
      defaultSortOrder: "descend",
    },
    {
      title: "Paciente",
      key: "patient",
      render: (_, v) => (
        <span className={styles.cell}>
          <span className={styles.cellMain}>{personName(v.patientName)}</span>
          <span className={styles.sub}>{v.patientDocument}</span>
        </span>
      ),
    },
    { title: "Profesional", key: "professional", render: (_, v) => personName(v.professionalName) },
    {
      title: "Diagnóstico",
      key: "dx",
      render: (_, v) =>
        v.principalDiagnosisCode ? (
          <span className={styles.cell}>
            <span className={styles.mono}>{v.principalDiagnosisCode}</span>
            <span className={styles.sub}>{v.principalDiagnosisName}</span>
          </span>
        ) : (
          <span className={styles.sub}>{v.reasonForVisit ?? "—"}</span>
        ),
    },
    { title: "Pagador", key: "payer", render: (_, v) => v.contractName ?? v.payerType },
    { title: "Proced.", key: "procs", align: "center", render: (_, v) => v.proceduresCount },
    { title: "Cargos", key: "charges", align: "right", render: (_, v) => <Money value={v.chargesTotal} /> },
    { title: "Estado", key: "status", render: (_, v) => <VisitStatusTag status={v.status} /> },
  ]

  return (
    <PopupLayer>
      <Container>
        <PageHeader
          icon={<UserOutlined />}
          title="Atenciones"
          subtitle="Consultas y procedimientos odontológicos, sin admisión ni triage"
          actions={
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Nueva atención
            </Button>
          }
        />

        <div className={styles.toolbar}>
          <DatePicker.RangePicker
            value={[dayjs(range[0]), dayjs(range[1])]}
            format="DD/MM/YYYY"
            allowClear={false}
            onChange={(v) => v?.[0] && v[1] && setRange([v[0].format("YYYY-MM-DD"), v[1].format("YYYY-MM-DD")])}
          />
          <Select
            allowClear
            placeholder="Estado"
            style={{ width: 150 }}
            value={status ?? undefined}
            onChange={(v) => setStatus(v ?? null)}
            options={["Abierta", "Cerrada", "Anulada"].map((s) => ({ value: s, label: s }))}
          />
          <ProfessionalSelect
            allowClear
            value={professionalId}
            onChange={setProfessionalId}
            placeholder="Todos los profesionales"
            style={{ width: 260 }}
          />
        </div>

        <DataTable<DentalVisitListItem>
          data={data}
          columns={columns}
          rowKey="id"
          entity={["atención", "atenciones"]}
          feminine
          loading={isLoading}
          error={isError}
          onRetry={() => refetch()}
          searchPlaceholder="Buscar por paciente, documento o diagnóstico…"
          searchText={(v) =>
            `${v.patientName} ${v.patientDocument ?? ""} ${v.principalDiagnosisCode ?? ""} ${v.principalDiagnosisName ?? ""}`
          }
          onRowClick={(v) => router.push(`/dentistry/visits/${v.id}`)}
          emptyAction={{ label: "Abrir la primera atención", onClick: () => setCreating(true) }}
        />

        <NewVisitModal open={creating} onClose={() => setCreating(false)} />
      </Container>
    </PopupLayer>
  )
}
