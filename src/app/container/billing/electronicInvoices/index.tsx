"use client"

import { Container } from "@/components/container"
import { formatPersonName, formatInstitutionName } from "@/core/utils/displayText"
import Modal from "@/components/modal"
import DataTable from "@/components/dataTable/DataTable"
import PageHeader from "@/components/dataTable/PageHeader"
import { PersonCell, RowActions, formatDocument } from "@/components/dataTable/cells"
import cellStyles from "@/components/dataTable/dataTable.module.scss"
import { useGetCreditNotePdf } from "@/core/hooks/care/billing/useElectronicCreditNotes"
import {
  useDownloadAttachedDocument,
  useGetElectronicInvoicePdf,
} from "@/core/hooks/care/billing/useElectronicInvoiceDocuments"
import { useGetAllElectronicInvoices } from "@/core/hooks/care/billing/useGetAllElectronicInvoices"
import type { ElectronicInvoiceCreditStatus, ElectronicInvoiceListItem } from "@/core/interfaces/care/billing"
import { formatDateTime } from "@/core/utils/date"
import {
  CheckCircleOutlined,
  CodeOutlined,
  FileDoneOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  LinkOutlined,
  MailOutlined,
  MinusCircleOutlined,
  StopOutlined,
  SolutionOutlined,
} from "@ant-design/icons"
import { Empty, Spin, Tag, Tooltip, message } from "antd"
import type { ColumnsType } from "antd/es/table"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { RipsStatusTag } from "../rips/RipsStatusTag"
import SendEmailModal from "./sendEmailModal"
import CreditNoteModal from "./creditNote/creditNoteModal"

const DIAN_SEARCH_URL = "https://catalogo-vpfe-hab.dian.gov.co/User/SearchDocument"

const STATUS: Record<ElectronicInvoiceCreditStatus, { label: string; color: string; icon: React.ReactNode }> =
  {
    Billed: { label: "Facturada", color: "success", icon: <CheckCircleOutlined /> },
    Partial: { label: "Acreditada parcialmente", color: "warning", icon: <MinusCircleOutlined /> },
    Voided: { label: "Anulada", color: "error", icon: <StopOutlined /> },
  }

const invoiceStatus = (i: ElectronicInvoiceListItem): ElectronicInvoiceCreditStatus =>
  i.creditStatus ?? "Billed"

// Qué PDF se está viendo: el de la factura o el de su nota crédito.
type PdfPreview = { record: ElectronicInvoiceListItem; kind: "invoice" | "creditNote" }

export default function ElectronicInvoicesContainer() {
  const { data: invoices, isLoading, isError, refetch } = useGetAllElectronicInvoices()
  const [preview, setPreview] = useState<PdfPreview | null>(null)
  const [emailInvoice, setEmailInvoice] = useState<ElectronicInvoiceListItem | null>(null)
  const [creditNoteInvoice, setCreditNoteInvoice] = useState<ElectronicInvoiceListItem | null>(null)
  const router = useRouter()
  const [messageApi, contextHolder] = message.useMessage()
  const downloadXml = useDownloadAttachedDocument()
  const invoicePdf = useGetElectronicInvoicePdf(preview?.kind === "invoice" ? preview.record.id : null)
  const creditNotePdf = useGetCreditNotePdf(
    preview?.kind === "creditNote" ? preview.record.creditNoteId : null,
  )
  const pdfQuery = preview?.kind === "creditNote" ? creditNotePdf : invoicePdf
  const pdf = pdfQuery.data
  const total = invoices?.length ?? 0

  const handleDownloadXml = (record: ElectronicInvoiceListItem) => {
    downloadXml.mutate(record.id, {
      onError: (error) => messageApi.error(error.message || "No se pudo descargar el XML"),
    })
  }

  const openInvoicePdf = (record: ElectronicInvoiceListItem) => {
    if (record.hasPdf) setPreview({ record, kind: "invoice" })
  }

  // Una factura con nota crédito (anulación o por ítems) muestra por defecto el PDF de la nota.
  const openPdf = (record: ElectronicInvoiceListItem) => {
    if (record.creditNoteId) {
      if (record.creditNoteHasPdf) setPreview({ record, kind: "creditNote" })
    } else openInvoicePdf(record)
  }

  const canOpenPdf = (record: ElectronicInvoiceListItem) =>
    record.creditNoteId ? record.creditNoteHasPdf : record.hasPdf

  const actionsFor = (record: ElectronicInvoiceListItem) => {
    const downloadingXml = downloadXml.isPending && downloadXml.variables === record.id
    const voided = !!record.creditNoteId
    return (
      <RowActions
        subject={`la factura ${record.invoiceNum}`}
        menuLabel="Acciones"
        editLabel={voided ? "Ver PDF de la nota crédito" : "Ver PDF"}
        editIcon={<FilePdfOutlined />}
        onEdit={canOpenPdf(record) ? () => openPdf(record) : undefined}
        items={[
          ...(voided
            ? [
                {
                  key: "original-pdf",
                  label: "Ver PDF de la factura original",
                  icon: <FileTextOutlined />,
                  disabled: !record.hasPdf,
                  onClick: () => openInvoicePdf(record),
                },
              ]
            : []),
          {
            key: "dian",
            label: "Ver en DIAN",
            icon: <LinkOutlined />,
            disabled: !record.cufe,
            onClick: () =>
              window.open(`${DIAN_SEARCH_URL}?DocumentKey=${record.cufe}`, "_blank", "noopener,noreferrer"),
          },
          {
            key: "xml",
            label: downloadingXml ? "Descargando XML…" : "Descargar XML (AttachedDocument)",
            icon: <CodeOutlined />,
            disabled: downloadingXml,
            onClick: () => handleDownloadXml(record),
          },
          {
            key: "email",
            label: "Enviar PDF y XML por correo",
            icon: <MailOutlined />,
            onClick: () => setEmailInvoice(record),
          },
          {
            key: "credit-note",
            label: "Nota crédito",
            icon: <FileExcelOutlined />,
            dividerBefore: true,
            disabled: !record.cufe,
            onClick: () => setCreditNoteInvoice(record),
          },
          {
            key: "rips",
            label: "RIPS",
            icon: <SolutionOutlined />,
            dividerBefore: true,
            onClick: () => router.push(`/billing/rips/${record.id}`),
          },
        ]}
      />
    )
  }

  const columns: ColumnsType<ElectronicInvoiceListItem> = [
    {
      title: "Factura",
      key: "invoice",
      width: 190,
      defaultSortOrder: "descend",
      sorter: (a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""),
      render: (_, r) => (
        <span className={cellStyles.stack}>
          <span className={`${cellStyles.personName} ${cellStyles.tabular}`}>{r.invoiceNum}</span>
          <span className={`${cellStyles.personDetail} ${cellStyles.tabular}`}>
            {formatDateTime(r.createdAt)}
          </span>
        </span>
      ),
    },
    {
      title: "Paciente",
      key: "patient",
      sorter: (a, b) => (a.patientName ?? "").localeCompare(b.patientName ?? "", "es"),
      render: (_, r) => (
        <PersonCell
          name={formatPersonName(r.patientName)}
          detail={formatDocument(null, r.patientDocument) || undefined}
        />
      ),
    },
    {
      title: "EPS",
      key: "insurer",
      width: 160,
      render: (_, r) => {
        const eps = formatInstitutionName(r.insurerName) || "—"
        return (
          <span className={cellStyles.oneLine} style={{ maxWidth: 140 }} title={eps}>
            {eps}
          </span>
        )
      },
    },
    {
      title: "CUFE",
      key: "cufe",
      width: 130,
      render: (_, r) =>
        r.cufe ? (
          <Tooltip title={r.cufe}>
            <span className={`${cellStyles.tabular} ${cellStyles.personDetail}`}>{r.cufe.slice(0, 10)}…</span>
          </Tooltip>
        ) : (
          <span className={cellStyles.personDetail}>—</span>
        ),
    },
    {
      // Sin ordenamiento: el filtro rápido "Estado" ya separa los tres estados.
      title: "Estado",
      key: "status",
      width: 120,
      render: (_, r) => {
        const s = STATUS[invoiceStatus(r)]
        const tip =
          r.creditStatus === "Voided"
            ? `Anulada con la nota crédito ${r.creditNoteNum}`
            : r.creditStatus === "Partial"
              ? `Tiene la nota crédito ${r.creditNoteNum}; no acreditó el total`
              : null
        // "Acreditada parcialmente" no cabe en la columna: la etiqueta dice "Parcial" y el
        // tooltip y el filtro llevan el nombre completo.
        const tag = (
          <Tag color={s.color} icon={s.icon} style={{ marginInlineEnd: 0 }}>
            {r.creditStatus === "Partial" ? "Parcial" : s.label}
          </Tag>
        )
        return tip ? <Tooltip title={tip}>{tag}</Tooltip> : tag
      },
    },
    {
      // Mientras no exista la integración con el MUV, todas las facturas quedan pendientes.
      title: "RIPS",
      key: "rips",
      width: 124,
      render: () => <RipsStatusTag status="pending" />,
    },
    {
      title: <span className="visually-hidden">Acciones</span>,
      key: "actions",
      width: 176,
      align: "right",
      fixed: "right",
      render: (_, r) => actionsFor(r),
    },
  ]

  return (
    <Container>
      {contextHolder}
      <PageHeader
        icon={<FileDoneOutlined />}
        title="Facturas electrónicas"
        subtitle={
          isLoading
            ? "Cargando facturas…"
            : `${total.toLocaleString("es-CO")} ${total === 1 ? "factura emitida" : "facturas emitidas"}`
        }
      />

      <DataTable<ElectronicInvoiceListItem>
        data={invoices ?? []}
        columns={columns}
        rowKey="id"
        entity={["factura", "facturas"]}
        feminine
        loading={isLoading}
        error={isError}
        onRetry={() => refetch()}
        emptyText="Aún no hay facturas electrónicas emitidas."
        rowNumbers
        syncUrl
        searchPlaceholder="Buscar por paciente, documento, factura, CUFE o EPS…"
        searchText={(i) =>
          `${i.patientName ?? ""} ${i.patientDocument ?? ""} ${i.invoiceNum ?? ""} ${i.cufe ?? ""} ${i.insurerName ?? ""}`
        }
        quickFilters={[
          {
            key: "estado",
            placeholder: "Estado",
            getValue: (i) => STATUS[invoiceStatus(i)].label,
          },
          {
            key: "eps",
            placeholder: "EPS",
            getValue: (i) => i.insurerName,
            formatLabel: formatInstitutionName,
          },
        ]}
        onRowClick={openPdf}
        renderCard={(i) => (
          <div className={cellStyles.rowCard}>
            <div className={cellStyles.rowCardBody}>
              <PersonCell
                name={formatPersonName(i.patientName)}
                detail={formatDocument(null, i.patientDocument) || undefined}
              />
              <span className={cellStyles.personDetail}>
                {i.invoiceNum} · {formatDateTime(i.createdAt)}
              </span>
              <span className={cellStyles.personDetail}>
                {formatInstitutionName(i.insurerName) || "Sin EPS"} · {STATUS[invoiceStatus(i)].label}
              </span>
            </div>
            {actionsFor(i)}
          </div>
        )}
      />

      <Modal
        open={!!preview}
        onClose={() => setPreview(null)}
        title={
          !preview
            ? ""
            : preview.kind === "creditNote"
              ? `Nota crédito ${preview.record.creditNoteNum} · Anula la factura ${preview.record.invoiceNum}`
              : `Factura ${preview.record.invoiceNum}`
        }
        size="xl"
      >
        {pdfQuery.isLoading ? (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "75vh" }}>
            <Spin size="large" />
          </div>
        ) : pdfQuery.error ? (
          <Empty description={(pdfQuery.error as Error).message || "No se pudo cargar el PDF"} />
        ) : (
          pdf && (
            <iframe
              src={`data:application/pdf;base64,${pdf.base64}`}
              title={pdf.invoiceNum}
              style={{ width: "100%", height: "75vh", border: "none" }}
            />
          )
        )}
      </Modal>

      <SendEmailModal invoice={emailInvoice} onClose={() => setEmailInvoice(null)} />
      <CreditNoteModal invoice={creditNoteInvoice} onClose={() => setCreditNoteInvoice(null)} />
    </Container>
  )
}
