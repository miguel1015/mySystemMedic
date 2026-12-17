"use client"

import { useState } from "react"
import { Button, DatePicker, Tag } from "antd"
import type { ColumnsType } from "antd/es/table"
import { DollarOutlined, PlusOutlined, PrinterOutlined, StopOutlined } from "@ant-design/icons"
import dayjs from "dayjs"
import { useForm } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import { Container } from "@/components/container"
import DataTable from "@/components/dataTable/DataTable"
import PageHeader from "@/components/dataTable/PageHeader"
import { RowActions } from "@/components/dataTable/cells"
import Modal from "@/components/modal"
import TextArea from "@/components/textArea"
import { useCashierSummary, usePayments, useVoidPayment } from "@/core/hooks/dentistry/useDentistry"
import type { DentalPayment } from "@/core/interfaces/dentistry/types"
import { Money, PopupLayer, PrintModal, Stat, personName } from "../shared/components"
import { fmtDateTime, fmtMoney, receiptNumber, todayIso } from "../shared/format"
import { dentalResolver, zRequiredText } from "../shared/form"
import PaymentModal, { ReceiptPrint } from "./PaymentModal"
import styles from "../shared/dentistry.module.scss"

const voidSchema = z.object({ reason: zRequiredText(500) })

export default function DentalCashierContainer() {
  const [range, setRange] = useState<[string, string]>([todayIso(), todayIso()])
  const { data = [], isLoading, isError, refetch } = usePayments({ from: range[0], to: range[1] })
  const { data: summary } = useCashierSummary(range[0], range[1])
  const voidPayment = useVoidPayment()
  const [creating, setCreating] = useState(false)
  const [printing, setPrinting] = useState<DentalPayment | null>(null)
  const [voiding, setVoiding] = useState<DentalPayment | null>(null)
  const voidForm = useForm<z.input<typeof voidSchema>, unknown, z.output<typeof voidSchema>>({
    resolver: dentalResolver(voidSchema),
    defaultValues: { reason: "" },
  })
  const startVoid = (p: DentalPayment) => {
    voidForm.reset({ reason: "" })
    setVoiding(p)
  }
  const submitVoid = voidForm.handleSubmit(({ reason }) => {
    if (!voiding) return
    voidPayment.mutate(
      { id: voiding.id, reason },
      {
        onSuccess: () => {
          toast.success("Recibo anulado")
          setVoiding(null)
        },
        onError: (e: Error) => toast.error(e.message),
      },
    )
  })

  const columns: ColumnsType<DentalPayment> = [
    {
      title: "Recibo",
      key: "receipt",
      render: (_, p) => (
        <span className={styles.cell}>
          <span className={`${styles.mono} ${styles.cellMain}`}>{receiptNumber(p.receiptNumber)}</span>
          <span className={styles.sub}>{fmtDateTime(p.createdAt)}</span>
        </span>
      ),
    },
    {
      title: "Paciente",
      key: "patient",
      render: (_, p) => (
        <span className={styles.cell}>
          <span>{personName(p.patientName)}</span>
          <span className={styles.sub}>{p.patientDocument}</span>
        </span>
      ),
    },
    {
      title: "Concepto",
      key: "concept",
      render: (_, p) => (p.planTitle ? `Abono · ${p.planTitle}` : p.visitId ? `Atención #${p.visitId}` : "Pago"),
    },
    { title: "Medio", key: "method", render: (_, p) => `${p.method}${p.reference ? ` · ${p.reference}` : ""}` },
    { title: "Cajero", key: "cashier", render: (_, p) => personName(p.cashierName) },
    {
      title: "Valor",
      key: "amount",
      align: "right",
      render: (_, p) => (p.isVoided ? <Tag>Anulado · {fmtMoney(p.amount)}</Tag> : <Money value={p.amount} />),
    },
    {
      title: "",
      key: "actions",
      align: "right",
      render: (_, p) => (
        <RowActions
          subject={receiptNumber(p.receiptNumber)}
          items={[
            { key: "print", label: "Imprimir recibo", icon: <PrinterOutlined />, onClick: () => setPrinting(p) },
            ...(p.isVoided
              ? []
              : [{ key: "void", label: "Anular", icon: <StopOutlined />, danger: true, onClick: () => startVoid(p) }]),
          ]}
        />
      ),
    },
  ]

  return (
    <PopupLayer>
      <Container>
        <PageHeader
          icon={<DollarOutlined />}
          title="Caja"
          subtitle="Pagos y abonos de pacientes particulares"
          actions={
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Registrar pago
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
        </div>

        <div className={styles.stats}>
          <Stat label="Recaudado" value={fmtMoney(summary?.total)} hint={`${summary?.count ?? 0} pagos`} />
          {(summary?.byMethod ?? []).map((m) => (
            <Stat key={m.method} label={m.method} value={fmtMoney(m.total)} hint={`${m.count} pagos`} />
          ))}
          {!!summary?.voidedCount && (
            <Stat label="Anulados" value={fmtMoney(summary.voidedTotal)} hint={`${summary.voidedCount} recibos`} />
          )}
        </div>

        <DataTable<DentalPayment>
          data={data}
          columns={columns}
          rowKey="id"
          entity={["pago", "pagos"]}
          loading={isLoading}
          error={isError}
          onRetry={() => refetch()}
          searchPlaceholder="Buscar por paciente, documento o recibo…"
          searchText={(p) => `${p.patientName} ${p.patientDocument ?? ""} ${receiptNumber(p.receiptNumber)} ${p.reference ?? ""}`}
          quickFilters={[{ key: "method", placeholder: "Medio de pago", getValue: (p) => p.method }]}
          emptyText="No hay pagos en el periodo."
        />

        <PaymentModal open={creating} onClose={() => setCreating(false)} />

        <PrintModal open={!!printing} onClose={() => setPrinting(null)} title="Recibo de caja">
          {printing && <ReceiptPrint payment={printing} />}
        </PrintModal>

        <Modal
          open={!!voiding}
          onClose={() => setVoiding(null)}
          title={`Anular recibo ${voiding ? receiptNumber(voiding.receiptNumber) : ""}`}
          footer={
            <>
              <Button onClick={() => setVoiding(null)}>Volver</Button>
              <Button
                danger
                type="primary"
                loading={voidPayment.isPending}
                onClick={() => void submitVoid()}
              >
                Anular recibo
              </Button>
            </>
          }
        >
          <p className={styles.sub}>
            {voiding && `${personName(voiding.patientName)} · ${fmtMoney(voiding.amount)}. El pago deja de contar en el saldo.`}
          </p>
          <TextArea name="reason" control={voidForm.control} label="Motivo *" placeholder="Motivo" rows={3} />
        </Modal>
      </Container>
    </PopupLayer>
  )
}
