"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button, Input, Table } from "antd"
import type { ColumnsType } from "antd/es/table"
import { SearchOutlined, TeamOutlined, UserAddOutlined } from "@ant-design/icons"
import { Container } from "@/components/container"
import PageHeader from "@/components/dataTable/PageHeader"
import DentalPatientForm from "../shared/DentalPatientForm"
import { useDentalPatients } from "@/core/hooks/dentistry/useDentistry"
import type { DentalPatientListItem } from "@/core/interfaces/dentistry/types"
import { Money, PatientAvatar, PopupLayer, personName, useDebounced } from "../shared/components"
import { fmtDate } from "../shared/format"
import styles from "../shared/dentistry.module.scss"

export default function DentalPatientsContainer() {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const debounced = useDebounced(search, 350)
  const { data = [], isFetching, isError, refetch } = useDentalPatients(debounced)
  const [creating, setCreating] = useState(false)

  const columns: ColumnsType<DentalPatientListItem> = [
    {
      title: "Paciente",
      key: "name",
      render: (_, p) => (
        <span className="d-flex align-items-center gap-2">
          <PatientAvatar patientId={p.id} name={p.fullName} hasPhoto={p.hasPhoto} size={34} />
          <span className={styles.cell}>
            <span className={styles.cellMain}>{personName(p.fullName)}</span>
            <span className={styles.sub}>
              {p.documentTypeCode} {p.documentNumber} · {p.age} años
            </span>
          </span>
        </span>
      ),
    },
    { title: "Teléfono", key: "phone", render: (_, p) => p.phone ?? "—" },
    { title: "Aseguradora", key: "insurer", render: (_, p) => p.insurerName ?? "—" },
    { title: "Última atención", key: "last", render: (_, p) => fmtDate(p.lastVisitAt) },
    { title: "Atenciones", dataIndex: "visitsCount", align: "center" },
    { title: "Planes activos", dataIndex: "activePlans", align: "center" },
    { title: "Saldo", key: "balance", align: "right", render: (_, p) => <Money value={p.balance} signed /> },
  ]

  return (
    <PopupLayer>
      <Container>
        <PageHeader
          icon={<TeamOutlined />}
          title="Pacientes"
          subtitle="Pacientes registrados en Odontología"
          actions={
            <Button type="primary" icon={<UserAddOutlined />} onClick={() => setCreating(true)}>
              Registrar paciente
            </Button>
          }
        />
        <div className={styles.toolbar}>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            style={{ width: "min(100%, 420px)" }}
            placeholder="Buscar cualquier paciente por nombre o documento…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span className={styles.toolbarEnd}>
            {debounced.trim().length >= 2 ? `${data.length} resultados` : "Atendidos, agendados o registrados recientemente"}
          </span>
        </div>
        <Table<DentalPatientListItem>
          rowKey="id"
          loading={isFetching}
          dataSource={data}
          columns={columns}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          onRow={(p) => ({ onClick: () => router.push(`/dentistry/patients/${p.id}`), style: { cursor: "pointer" } })}
          locale={{
            emptyText: isError ? (
              <span>
                No se pudieron cargar los pacientes. <Button type="link" onClick={() => refetch()}>Reintentar</Button>
              </span>
            ) : debounced.trim().length >= 2 ? (
              "Ningún paciente coincide con la búsqueda"
            ) : (
              "Sin pacientes recientes: búsquelo por nombre o documento"
            ),
          }}
        />
        <DentalPatientForm
          open={creating}
          onClose={() => setCreating(false)}
          onSaved={(p) => router.push(`/dentistry/patients/${p.id}`)}
        />
      </Container>
    </PopupLayer>
  )
}
