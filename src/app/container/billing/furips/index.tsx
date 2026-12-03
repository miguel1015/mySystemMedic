"use client"

import { Container } from "@/components/container"
import PageHeader from "@/components/dataTable/PageHeader"
import { Alert, Button, Empty, Input, Select, Space, Spin } from "antd"
import { CarOutlined, SearchOutlined } from "@ant-design/icons"
import { useSearchParams } from "next/navigation"
import { useState } from "react"
import toast from "react-hot-toast"
import {
  type FuripsSearchCriteria,
  useSearchFurips,
} from "@/core/hooks/care/furips/useFurips"
import FuripsForm from "./FuripsForm"

type SearchField = "factura" | "admissionId"

const SEARCH_FIELD_OPTIONS = [
  { value: "factura", label: "N° de factura" },
  { value: "admissionId", label: "N° de admisión" },
]

// Búsqueda inicial desde la URL (?admissionId=5 o ?factura=FE11186): así otras vistas, como
// los errores de Radicación, abren directamente el FURIPS que hay que corregir.
const initialSearch = (params: URLSearchParams): { field: SearchField; term: string } | null => {
  const admissionId = params.get("admissionId")?.trim()
  if (admissionId && /^\d+$/.test(admissionId)) return { field: "admissionId", term: admissionId }
  const factura = params.get("factura")?.trim()
  return factura ? { field: "factura", term: factura } : null
}

const toCriteria = ({ field, term }: { field: SearchField; term: string }): FuripsSearchCriteria =>
  field === "admissionId" ? { admissionId: Number(term) } : { factura: term }

// Facturación edita el FURIPS que se registró en Admisiones: agrega el radicado y los
// amparos que se reclaman, y genera el documento.
export default function FuripsContainer() {
  const searchParams = useSearchParams()
  const [initial] = useState(() => initialSearch(searchParams))
  const [searchField, setSearchField] = useState<SearchField>(initial?.field ?? "factura")
  const [searchTerm, setSearchTerm] = useState(initial?.term ?? "")
  const [criteria, setCriteria] = useState<FuripsSearchCriteria | null>(initial ? toCriteria(initial) : null)
  const { data: furips, error, isFetching } = useSearchFurips(criteria)

  const handleSearch = () => {
    const term = searchTerm.trim()
    if (!term) {
      toast.error("Ingrese el número de factura o de admisión")
      return
    }
    if (searchField === "admissionId" && !/^\d+$/.test(term)) {
      toast.error("El número de admisión debe ser numérico")
      return
    }
    setCriteria(toCriteria({ field: searchField, term }))
  }

  return (
    <Container>
      <PageHeader
        icon={<CarOutlined />}
        title="FURIPS"
        subtitle="Información del accidente de tránsito o evento catastrófico de una admisión o factura"
      />

      <Space.Compact style={{ width: "100%", maxWidth: 640, marginBottom: 16 }}>
        <Select
          size="large"
          value={searchField}
          options={SEARCH_FIELD_OPTIONS}
          onChange={(value: SearchField) => setSearchField(value)}
          style={{ width: 200 }}
        />
        <Input
          size="large"
          placeholder={
            searchField === "factura" ? "Ej: FE11186" : "Ingrese el número de admisión"
          }
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          onPressEnter={handleSearch}
          allowClear
        />
        <Button
          size="large"
          type="primary"
          icon={<SearchOutlined />}
          loading={isFetching}
          onClick={handleSearch}
        >
          Buscar
        </Button>
      </Space.Compact>

      {!criteria ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Busque el FURIPS por número de factura o de admisión"
          style={{ padding: 40 }}
        />
      ) : isFetching && !furips ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
          <Spin size="large" />
        </div>
      ) : error ? (
        <Alert type="warning" showIcon message={error.message} />
      ) : furips ? (
        <FuripsForm key={furips.admissionId} admissionId={furips.admissionId} mode="billing" />
      ) : null}
    </Container>
  )
}
