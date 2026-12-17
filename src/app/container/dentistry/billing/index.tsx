"use client"

import { useEffect, useState } from "react"
import { Alert, Button, Checkbox, DatePicker, Empty, Result, Skeleton, Table, Tabs, Tag } from "antd"
import type { ColumnsType } from "antd/es/table"
import {
  CodeOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  FileTextOutlined,
  MailOutlined,
  SendOutlined,
} from "@ant-design/icons"
import dayjs from "dayjs"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import { Container } from "@/components/container"
import DataTable from "@/components/dataTable/DataTable"
import PageHeader from "@/components/dataTable/PageHeader"
import { RowActions } from "@/components/dataTable/cells"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import InputNumber from "@/components/inputNumber"
import SelectAutocomplete from "@/components/select"
import {
  fetchInvoicePdf,
  fetchInvoiceRips,
  fetchInvoiceXml,
  sendInvoiceEmail,
  useCreateInvoice,
  useDentalCatalogs,
  useDentalInvoices,
  usePendingCharges,
} from "@/core/hooks/dentistry/useDentistry"
import type {
  DentalCharge,
  DentalInvoice,
  PendingChargeGroup,
  RipsResponse,
} from "@/core/interfaces/dentistry/types"
import { Money, Panel, PopupLayer, Stat, personName } from "../shared/components"
import { addDays, downloadBase64, downloadBlob, fmtDate, fmtDateTime, fmtMoney, openBase64, todayIso } from "../shared/format"
import { REQUIRED, dentalResolver, zEmail, zOptionalText, zRequiredId, zRequiredText } from "../shared/form"
import { contractOptions, operationTypeOptions } from "../shared/pickers"
import styles from "../shared/dentistry.module.scss"

const zValue = z.number({ invalid_type_error: REQUIRED }).min(0, "No puede ser negativo").nullish().transform((v) => v ?? 0)

const invoiceSchema = z
  .object({
    contractId: zRequiredId,
    operationType: zRequiredText(20),
    periodStart: zRequiredText(10),
    periodEnd: zRequiredText(10),
    copayValue: zValue,
    moderatorFeeValue: zValue,
    policyNumber: zOptionalText(50),
  })
  .superRefine((v, ctx) => {
    const today = todayIso()
    if (v.periodEnd > today) ctx.addIssue({ code: "custom", path: ["periodEnd"], message: "No puede ser una fecha futura" })
    if (v.periodStart > v.periodEnd) ctx.addIssue({ code: "custom", path: ["periodStart"], message: "Debe ser anterior al fin del periodo" })
  })
type InvoiceForm = z.input<typeof invoiceSchema>

const emailSchema = z.object({ email: zEmail })

const groupKey = (g: PendingChargeGroup) => `${g.patientId}-${g.payerType}-${g.contractId ?? 0}`

function InvoiceModal({
  group,
  chargeIds,
  onClose,
}: {
  group: PendingChargeGroup
  chargeIds: number[]
  onClose: () => void
}) {
  const create = useCreateInvoice()
  const charges = group.charges.filter((c) => chargeIds.includes(c.id))
  const total = charges.reduce((s, c) => s + c.total, 0)
  const dates = charges.map((c) => c.createdAt.slice(0, 10)).sort()
  const { data: catalogs } = useDentalCatalogs()
  const [result, setResult] = useState<DentalInvoice | null>(null)
  const { control, handleSubmit } = useForm<InvoiceForm, unknown, z.output<typeof invoiceSchema>>({
    resolver: dentalResolver(invoiceSchema),
    defaultValues: {
      contractId: (group.contractId ?? null) as number,
      operationType: group.payerType === "Particular" ? "SS-SinAporte" : "SS-CUFE",
      periodStart: dayjs(dates[0]).format("YYYY-MM-DD"),
      periodEnd: dayjs(dates[dates.length - 1]).isAfter(dayjs()) ? todayIso() : dayjs(dates[dates.length - 1]).format("YYYY-MM-DD"),
      copayValue: 0,
      moderatorFeeValue: 0,
      policyNumber: "",
    },
  })
  const withoutContribution = useWatch({ control, name: "operationType" }) === "SS-SinAporte"

  const submit = handleSubmit((data) =>
    create.mutate(
      {
        ...data,
        patientId: group.patientId,
        chargeIds,
        ...(data.operationType === "SS-SinAporte" ? { copayValue: 0, moderatorFeeValue: 0, policyNumber: null } : {}),
      },
      {
        onSuccess: (invoice) => {
          setResult(invoice)
          if (invoice.success) toast.success(`Factura ${invoice.invoiceNum} aceptada por la DIAN`)
          else toast.error("La DIAN no aceptó la factura")
        },
        onError: (e: Error) => toast.error(e.message),
      },
    ),
  )

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`Facturar · ${personName(group.patientName)}`}
      footer={
        result ? (
          <Button type="primary" onClick={onClose}>
            Cerrar
          </Button>
        ) : (
          <>
            <Button onClick={onClose} disabled={create.isPending}>
              Cancelar
            </Button>
            <Button type="primary" icon={<SendOutlined />} onClick={() => void submit()} loading={create.isPending}>
              Emitir factura electrónica
            </Button>
          </>
        )
      }
    >
      <PopupLayer>
        {result ? (
          result.success ? (
            <Result
              status="success"
              title={`Factura ${result.invoiceNum}`}
              subTitle={`Aceptada por la DIAN · ${fmtMoney(result.total)}`}
              extra={
                result.hasPdf && (
                  <Button
                    icon={<FilePdfOutlined />}
                    onClick={() => fetchInvoicePdf(result.id).then((f) => openBase64(f.base64, f.contentType))}
                  >
                    Ver PDF
                  </Button>
                )
              }
            />
          ) : (
            <Result status="error" title="Factura no aceptada" subTitle={result.errorMessage ?? result.stateDian ?? ""} />
          )
        ) : (
          <div className={styles.stack}>
            <Alert
              type="info"
              showIcon
              message={`${charges.length} cargos por ${fmtMoney(total)}. Se emite con la resolución y el consecutivo activos de la institución.`}
            />
            <div>
              <GridContainer columns="col-12" gap="g-3" container={false}>
                <SelectAutocomplete
                  name="contractId"
                  control={control}
                  label="Convenio de la factura *"
                  disabled={!!group.contractId}
                  placeholder={group.payerType === "Particular" ? "Convenio particular de la institución" : "Convenio"}
                  options={contractOptions(catalogs)}
                />
              </GridContainer>
              <GridContainer columns="col-4" gap="g-3" container={false}>
                <SelectAutocomplete name="operationType" control={control} label="Tipo de factura *" placeholder="Seleccione" options={operationTypeOptions(catalogs)} />
                <Input name="periodStart" control={control} type="date" label="Inicio del periodo *" max={todayIso()} />
                <Input name="periodEnd" control={control} type="date" label="Fin del periodo *" max={todayIso()} />
                {!withoutContribution && <InputNumber name="copayValue" control={control} label="Copago" placeholder="Copago" min={0} />}
                {!withoutContribution && <InputNumber name="moderatorFeeValue" control={control} label="Cuota moderadora" placeholder="Cuota moderadora" min={0} />}
                {!withoutContribution && <Input name="policyNumber" control={control} label="N.º de póliza" placeholder="N.º de póliza" maxLength={50} />}
              </GridContainer>
            </div>
          </div>
        )}
      </PopupLayer>
    </Modal>
  )
}

function PendingTab() {
  const { data: groups = [], isLoading } = usePendingCharges()
  const [selected, setSelected] = useState<Record<string, number[]>>({})
  const [invoicing, setInvoicing] = useState<{ group: PendingChargeGroup; ids: number[] } | null>(null)
  const total = groups.reduce((s, g) => s + g.total, 0)

  if (isLoading) return <Skeleton active />
  if (!groups.length) return <Empty description="No hay cargos de atenciones cerradas pendientes por facturar" />

  return (
    <div className={styles.stack}>
      <div className={styles.stats}>
        <Stat label="Por facturar" value={fmtMoney(total)} hint={`${groups.length} pacientes / pagadores`} />
      </div>
      {groups.map((g) => {
        const key = groupKey(g)
        const ids = selected[key] ?? g.charges.map((c) => c.id)
        const columns: ColumnsType<DentalCharge> = [
          {
            title: "",
            key: "sel",
            width: 40,
            render: (_, c) => (
              <Checkbox
                checked={ids.includes(c.id)}
                onChange={(e) =>
                  setSelected((s) => ({ ...s, [key]: e.target.checked ? [...ids, c.id] : ids.filter((x) => x !== c.id) }))
                }
              />
            ),
          },
          { title: "Fecha", key: "date", render: (_, c) => fmtDate(c.createdAt) },
          {
            title: "Servicio",
            key: "name",
            render: (_, c) => (
              <span>
                <span className={styles.mono}>{c.cupsCode}</span> · {c.name}
              </span>
            ),
          },
          { title: "Atención", key: "visit", render: (_, c) => `#${c.visitId}` },
          { title: "Total", key: "total", align: "right", render: (_, c) => <Money value={c.total} /> },
        ]
        const selectedTotal = g.charges.filter((c) => ids.includes(c.id)).reduce((s, c) => s + c.total, 0)
        return (
          <Panel
            key={key}
            title={personName(g.patientName)}
            hint={`${g.patientDocument ?? ""} · ${g.contractName ?? g.payerType} · ${fmtDate(g.firstDate)} a ${fmtDate(g.lastDate)}`}
            actions={
              <Button
                type="primary"
                icon={<FileTextOutlined />}
                disabled={!ids.length}
                onClick={() => setInvoicing({ group: g, ids })}
              >
                Facturar {fmtMoney(selectedTotal)}
              </Button>
            }
          >
            <Table size="small" rowKey="id" pagination={false} dataSource={g.charges} columns={columns} />
          </Panel>
        )
      })}
      {invoicing && <InvoiceModal group={invoicing.group} chargeIds={invoicing.ids} onClose={() => setInvoicing(null)} />}
    </div>
  )
}

function RipsModal({ invoice, onClose }: { invoice: DentalInvoice; onClose: () => void }) {
  const [data, setData] = useState<RipsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetchInvoiceRips(invoice.id)
      .then(setData)
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setLoading(false))
  }, [invoice.id])
  const errors = data?.issues.filter((i) => i.severity === "error") ?? []
  const warnings = data?.issues.filter((i) => i.severity === "warning") ?? []

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`RIPS · ${invoice.invoiceNum}`}
      footer={
        <>
          <Button onClick={onClose}>Cerrar</Button>
          <Button
            type="primary"
            icon={<CodeOutlined />}
            disabled={!data}
            onClick={() =>
              data &&
              downloadBlob(new Blob([JSON.stringify(data.rips, null, 2)], { type: "application/json" }), data.fileName)
            }
          >
            Descargar JSON
          </Button>
        </>
      }
    >
      {loading ? (
        <Skeleton active />
      ) : !data ? (
        <Empty description="No se pudo generar el RIPS" />
      ) : (
        <div className={styles.stack}>
          {errors.length === 0 ? (
            <Alert type="success" showIcon message="El RIPS no tiene errores conocidos de validación." />
          ) : (
            <Alert type="error" showIcon message={`${errors.length} errores que el MUV rechazaría: corríjalos antes de radicar.`} />
          )}
          {[...errors, ...warnings].length > 0 && (
            <Table
              size="small"
              pagination={false}
              rowKey={(i) => `${i.group}-${i.field}-${i.reason}`}
              dataSource={[...errors, ...warnings]}
              columns={[
                {
                  title: "",
                  key: "sev",
                  width: 90,
                  render: (_, i) => <Tag color={i.severity === "error" ? "red" : "gold"}>{i.severity === "error" ? "Error" : "Aviso"}</Tag>,
                },
                { title: "Grupo", dataIndex: "group", width: 120 },
                { title: "Campo", dataIndex: "field", width: 170 },
                { title: "Detalle", dataIndex: "reason" },
              ]}
            />
          )}
        </div>
      )}
    </Modal>
  )
}

function InvoicesTab() {
  const [range, setRange] = useState<[string, string]>([addDays(todayIso(), -30), todayIso()])
  const { data = [], isLoading, isError, refetch } = useDentalInvoices({ from: range[0], to: range[1] })
  const [rips, setRips] = useState<DentalInvoice | null>(null)
  const [emailing, setEmailing] = useState<DentalInvoice | null>(null)
  const [sending, setSending] = useState(false)
  const emailForm = useForm<z.input<typeof emailSchema>, unknown, z.output<typeof emailSchema>>({
    resolver: dentalResolver(emailSchema),
    defaultValues: { email: "" },
  })

  const download = (fn: Promise<{ base64: string; fileName: string; contentType: string }>, open = false) =>
    fn
      .then((f) => (open ? openBase64(f.base64, f.contentType) : downloadBase64(f.base64, f.fileName, f.contentType)))
      .catch((e: Error) => toast.error(e.message))

  const columns: ColumnsType<DentalInvoice> = [
    {
      title: "Factura",
      key: "num",
      render: (_, i) => (
        <span className={styles.cell}>
          <span className={`${styles.mono} ${styles.cellMain}`}>{i.invoiceNum}</span>
          <span className={styles.sub}>{fmtDateTime(i.createdAt)}</span>
        </span>
      ),
    },
    {
      title: "Paciente",
      key: "patient",
      render: (_, i) => (
        <span className={styles.cell}>
          <span>{personName(i.patientName)}</span>
          <span className={styles.sub}>{i.patientDocument}</span>
        </span>
      ),
    },
    { title: "Convenio", key: "contract", render: (_, i) => i.contractName ?? "—" },
    { title: "Tipo", dataIndex: "operationType" },
    { title: "Periodo", key: "period", render: (_, i) => `${fmtDate(i.periodStart)} – ${fmtDate(i.periodEnd)}` },
    { title: "Total", key: "total", align: "right", render: (_, i) => <Money value={i.total} /> },
    {
      title: "DIAN",
      key: "dian",
      render: (_, i) =>
        i.success ? (
          <Tag color="green">Aceptada</Tag>
        ) : (
          <Tag color="red" title={i.errorMessage ?? ""}>
            Rechazada
          </Tag>
        ),
    },
    {
      title: "",
      key: "actions",
      align: "right",
      render: (_, i) =>
        i.success && (
          <RowActions
            subject={i.invoiceNum}
            editLabel="Ver PDF"
            editIcon={<FilePdfOutlined />}
            onEdit={i.hasPdf ? () => download(fetchInvoicePdf(i.id), true) : undefined}
            items={[
              { key: "pdf", label: "Descargar PDF", icon: <FilePdfOutlined />, disabled: !i.hasPdf, onClick: () => download(fetchInvoicePdf(i.id)) },
              { key: "xml", label: "Descargar XML", icon: <FileExcelOutlined />, onClick: () => download(fetchInvoiceXml(i.id)) },
              { key: "rips", label: "RIPS (JSON)", icon: <CodeOutlined />, onClick: () => setRips(i) },
              {
                key: "mail",
                label: "Enviar por correo",
                icon: <MailOutlined />,
                onClick: () => {
                  emailForm.reset({ email: i.patientEmail ?? "" })
                  setEmailing(i)
                },
              },
            ]}
          />
        ),
    },
  ]

  const send = emailForm.handleSubmit(({ email }) => {
    if (!emailing) return
    setSending(true)
    sendInvoiceEmail(emailing.id, email)
      .then((r) => {
        toast.success(`Factura enviada a ${r.email}`)
        setEmailing(null)
      })
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setSending(false))
  })

  return (
    <>
      <div className={styles.toolbar}>
        <DatePicker.RangePicker
          value={[dayjs(range[0]), dayjs(range[1])]}
          format="DD/MM/YYYY"
          allowClear={false}
          onChange={(v) => v?.[0] && v[1] && setRange([v[0].format("YYYY-MM-DD"), v[1].format("YYYY-MM-DD")])}
        />
      </div>
      <DataTable<DentalInvoice>
        data={data}
        columns={columns}
        rowKey="id"
        entity={["factura", "facturas"]}
        feminine
        loading={isLoading}
        error={isError}
        onRetry={() => refetch()}
        searchPlaceholder="Buscar por número, paciente o documento…"
        searchText={(i) => `${i.invoiceNum} ${i.patientName} ${i.patientDocument ?? ""} ${i.cufe ?? ""}`}
        quickFilters={[{ key: "dian", placeholder: "Estado DIAN", getValue: (i) => (i.success ? "Aceptada" : "Rechazada") }]}
        emptyText="No hay facturas en el periodo."
      />
      {rips && <RipsModal invoice={rips} onClose={() => setRips(null)} />}
      <Modal
        open={!!emailing}
        onClose={() => setEmailing(null)}
        title={`Enviar factura ${emailing?.invoiceNum ?? ""}`}
        footer={
          <>
            <Button onClick={() => setEmailing(null)}>Cancelar</Button>
            <Button type="primary" icon={<MailOutlined />} loading={sending} onClick={() => void send()}>
              Enviar
            </Button>
          </>
        }
      >
        <Input
          name="email"
          control={emailForm.control}
          type="email"
          label="Correo"
          placeholder="paciente@correo.com"
          helperText="Si lo deja vacío se usa el correo registrado del paciente"
        />
      </Modal>
    </>
  )
}

export default function DentalBillingContainer() {
  return (
    <PopupLayer>
      <Container>
        <PageHeader
          icon={<FileTextOutlined />}
          title="Facturación de odontología"
          subtitle="Factura electrónica en salud y RIPS, independiente de las admisiones"
        />
        <Tabs
          items={[
            { key: "pending", label: "Por facturar", children: <PendingTab /> },
            { key: "invoices", label: "Facturas emitidas", children: <InvoicesTab /> },
          ]}
        />
      </Container>
    </PopupLayer>
  )
}
