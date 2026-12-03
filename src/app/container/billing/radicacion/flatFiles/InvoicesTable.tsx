"use client"

import { formatCOP, formatDocument } from "@/components/dataTable/cells"
import cellStyles from "@/components/dataTable/dataTable.module.scss"
import type { RadicacionFactura } from "@/core/interfaces/care/radicacion"
import { formatDateTime } from "@/core/utils/date"
import { formatInstitutionName, formatPersonName } from "@/core/utils/displayText"
import { ExclamationCircleOutlined, WarningOutlined } from "@ant-design/icons"
import { Table, Tag, Tooltip } from "antd"
import type { ColumnsType } from "antd/es/table"

interface Props {
  facturas: RadicacionFactura[]
  loading: boolean
  selectedIds: number[]
  onSelectionChange: (ids: number[]) => void
  // Facturas que no pasaron la última validación.
  conErrores: Set<number>
}

export default function InvoicesTable({ facturas, loading, selectedIds, onSelectionChange, conErrores }: Props) {
  const columns: ColumnsType<RadicacionFactura> = [
    {
      title: "Factura",
      dataIndex: "numeroFactura",
      width: 130,
      sorter: (a, b) => a.numeroFactura.localeCompare(b.numeroFactura, "es", { numeric: true }),
      render: (numero: string) => (
        <span className={`${cellStyles.personName} ${cellStyles.tabular}`}>{numero}</span>
      ),
    },
    {
      title: "Identificación",
      key: "documento",
      width: 160,
      render: (_, f) => (
        <span className={cellStyles.tabular}>
          {formatDocument(f.pacienteTipoDocumento, f.pacienteDocumento)}
        </span>
      ),
    },
    {
      title: "Paciente",
      dataIndex: "pacienteNombre",
      sorter: (a, b) => a.pacienteNombre.localeCompare(b.pacienteNombre, "es"),
      render: (nombre: string) => formatPersonName(nombre),
    },
    {
      title: "Fecha factura",
      dataIndex: "fecha",
      width: 170,
      defaultSortOrder: "ascend",
      sorter: (a, b) => a.fecha.localeCompare(b.fecha),
      render: (fecha: string) => <span className={cellStyles.tabular}>{formatDateTime(fecha)}</span>,
    },
    {
      title: "Valor",
      dataIndex: "valor",
      width: 140,
      align: "right",
      sorter: (a, b) => (a.valor ?? 0) - (b.valor ?? 0),
      render: (valor: number | null) => <span className={cellStyles.tabular}>{formatCOP(valor)}</span>,
    },
    {
      title: "Aseguradora",
      dataIndex: "aseguradora",
      width: 170,
      render: (aseguradora: string) => {
        const nombre = formatInstitutionName(aseguradora)
        return (
          <span className={cellStyles.oneLine} style={{ maxWidth: 150 }} title={nombre}>
            {nombre}
          </span>
        )
      },
    },
    {
      title: "Contrato",
      dataIndex: "contrato",
      width: 170,
      render: (contrato: string) => (
        <span className={cellStyles.oneLine} style={{ maxWidth: 150 }} title={contrato}>
          {contrato}
        </span>
      ),
    },
    {
      title: "Estado",
      key: "estado",
      width: 150,
      render: (_, f) => <EstadoTags factura={f} conErrores={conErrores.has(f.id)} />,
    },
  ]

  return (
    <Table<RadicacionFactura>
      rowKey="id"
      size="middle"
      columns={columns}
      dataSource={facturas}
      loading={loading}
      scroll={{ x: 1100 }}
      pagination={{ defaultPageSize: 50, showSizeChanger: true, pageSizeOptions: [20, 50, 100] }}
      rowSelection={{
        selectedRowKeys: selectedIds,
        onChange: (keys) => onSelectionChange(keys as number[]),
        // La casilla del encabezado marca la página; el menú permite marcar todo el listado.
        selections: [Table.SELECTION_ALL, Table.SELECTION_NONE],
        preserveSelectedRowKeys: true,
      }}
    />
  )
}

function EstadoTags({ factura, conErrores }: { factura: RadicacionFactura; conErrores: boolean }) {
  if (!factura.tieneFurips || conErrores || factura.tieneNotaCredito) {
    return (
      <span className={cellStyles.stack} style={{ alignItems: "flex-start" }}>
        {!factura.tieneFurips && (
          <Tooltip title="La admisión no tiene FURIPS: regístrelo desde Admisiones antes de radicar.">
            <Tag color="warning" icon={<WarningOutlined />}>
              Sin FURIPS
            </Tag>
          </Tooltip>
        )}
        {conErrores && factura.tieneFurips && (
          <Tag color="error" icon={<ExclamationCircleOutlined />}>
            Con errores
          </Tag>
        )}
        {factura.tieneNotaCredito && (
          <Tooltip title="Tiene una nota crédito parcial. Se radica con el valor original de la factura.">
            <Tag>Nota crédito</Tag>
          </Tooltip>
        )}
      </span>
    )
  }
  // Tener FURIPS no garantiza que esté completo: eso lo dice la validación al generar.
  return <span className={cellStyles.personDetail}>FURIPS registrado</span>
}
