"use client"

import { useState } from "react"
import { Button, Progress, Select } from "antd"
import type { ColumnsType } from "antd/es/table"
import { FileDoneOutlined, PlusOutlined } from "@ant-design/icons"
import { Container } from "@/components/container"
import DataTable from "@/components/dataTable/DataTable"
import PageHeader from "@/components/dataTable/PageHeader"
import { usePlans } from "@/core/hooks/dentistry/useDentistry"
import type { DentalPlanListItem } from "@/core/interfaces/dentistry/types"
import { Money, PlanStatusTag, PopupLayer, personName } from "../shared/components"
import { fmtDate } from "../shared/format"
import PlanDetail from "./PlanDetail"
import PlanEditor from "./PlanEditor"
import styles from "../shared/dentistry.module.scss"

const STATUSES = ["Borrador", "Aprobado", "En curso", "Finalizado", "Cancelado"]

export default function TreatmentPlansContainer() {
  const [status, setStatus] = useState<string | null>(null)
  const { data = [], isLoading, isError, refetch } = usePlans({ status })
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState<number | null>(null)

  const columns: ColumnsType<DentalPlanListItem> = [
    {
      title: "Paciente",
      key: "patient",
      render: (_, p) => (
        <span className={styles.cell}>
          <span className={styles.cellMain}>{personName(p.patientName)}</span>
          <span className={styles.sub}>{p.patientDocument}</span>
        </span>
      ),
    },
    {
      title: "Plan",
      key: "title",
      render: (_, p) => (
        <span className={styles.cell}>
          <span>{p.title}</span>
          <span className={styles.sub}>
            {fmtDate(p.createdAt)} · {personName(p.professionalName)}
          </span>
        </span>
      ),
    },
    { title: "Pagador", key: "payer", render: (_, p) => p.contractName ?? p.payerType },
    {
      title: "Avance",
      key: "progress",
      width: 160,
      render: (_, p) => (
        <span className={styles.cell}>
          <Progress percent={p.itemsCount ? Math.round((p.itemsDone * 100) / p.itemsCount) : 0} size="small" />
          <span className={styles.sub}>
            {p.itemsDone} de {p.itemsCount} tratamientos
          </span>
        </span>
      ),
    },
    { title: "Valor", key: "net", align: "right", render: (_, p) => <Money value={p.netTotal} /> },
    { title: "Abonado", key: "paid", align: "right", render: (_, p) => <Money value={p.paid} /> },
    { title: "Estado", key: "status", render: (_, p) => <PlanStatusTag status={p.status} /> },
  ]

  return (
    <PopupLayer>
      <Container>
        <PageHeader
          icon={<FileDoneOutlined />}
          title="Planes de tratamiento"
          subtitle="Presupuestos por fases, aprobación del paciente y seguimiento de lo realizado"
          actions={
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Nuevo plan
            </Button>
          }
        />
        <div className={styles.toolbar}>
          <Select
            allowClear
            placeholder="Todos los estados"
            style={{ width: 200 }}
            value={status ?? undefined}
            onChange={(v) => setStatus(v ?? null)}
            options={STATUSES.map((s) => ({ value: s, label: s }))}
          />
        </div>
        <DataTable<DentalPlanListItem>
          data={data}
          columns={columns}
          rowKey="id"
          entity={["plan", "planes"]}
          loading={isLoading}
          error={isError}
          onRetry={() => refetch()}
          searchPlaceholder="Buscar por paciente, documento o plan…"
          searchText={(p) => `${p.patientName} ${p.patientDocument ?? ""} ${p.title}`}
          onRowClick={(p) => setOpenId(p.id)}
          emptyAction={{ label: "Crear el primer plan", onClick: () => setCreating(true) }}
        />
        <PlanEditor open={creating} onClose={() => setCreating(false)} onSaved={(p) => setOpenId(p.id)} />
        <PlanDetail planId={openId} open={!!openId} onClose={() => setOpenId(null)} />
      </Container>
    </PopupLayer>
  )
}
