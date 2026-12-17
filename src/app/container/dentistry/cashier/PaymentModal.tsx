"use client"

import { useEffect, useState } from "react"
import { Alert, Button } from "antd"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import InputNumber from "@/components/inputNumber"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import {
  useCreatePayment,
  useDentalCatalogs,
  usePatientAccount,
  usePlans,
} from "@/core/hooks/dentistry/useDentistry"
import type { DentalPayment } from "@/core/interfaces/dentistry/types"
import { PatientSelect, PopupLayer, PrintModal, personName } from "../shared/components"
import { fmtDateTime, fmtMoney, receiptNumber } from "../shared/format"
import { FormField, REQUIRED, dentalResolver, zOptionalId, zOptionalText, zRequiredId, zRequiredText } from "../shared/form"
import styles from "../shared/dentistry.module.scss"

const schema = z.object({
  patientId: zRequiredId,
  visitId: zOptionalId,
  planId: zOptionalId,
  amount: z.number({ required_error: REQUIRED, invalid_type_error: REQUIRED }).positive("El valor debe ser mayor a cero"),
  method: zRequiredText(30),
  reference: zOptionalText(100),
  notes: zOptionalText(500),
})
type PaymentForm = z.input<typeof schema>

export function ReceiptPrint({ payment }: { payment: DentalPayment }) {
  return (
    <>
      <div className="dental-print-grid">
        <span>
          <strong>Recibo de caja:</strong> {receiptNumber(payment.receiptNumber)}
        </span>
        <span>
          <strong>Fecha:</strong> {fmtDateTime(payment.createdAt)}
        </span>
        <span>
          <strong>Recibido de:</strong> {personName(payment.patientName)}
        </span>
        <span>
          <strong>Documento:</strong> {payment.patientDocument ?? "—"}
        </span>
        <span>
          <strong>Medio de pago:</strong> {payment.method}
          {payment.reference ? ` · Ref. ${payment.reference}` : ""}
        </span>
        <span>
          <strong>Concepto:</strong>{" "}
          {payment.planTitle ? `Abono al plan "${payment.planTitle}"` : payment.visitId ? `Atención #${payment.visitId}` : "Servicios odontológicos"}
        </span>
      </div>
      <table className="dental-print-table">
        <tbody>
          <tr>
            <th>Valor recibido</th>
            <td className="num" style={{ fontSize: 14 }}>
              <strong>{fmtMoney(payment.amount)}</strong>
            </td>
          </tr>
        </tbody>
      </table>
      {payment.notes && <div className="dental-print-body">{payment.notes}</div>}
      {payment.isVoided && (
        <p>
          <strong>ANULADO</strong> el {fmtDateTime(payment.voidedAt)}: {payment.voidReason}
        </p>
      )}
      <p className={styles.sub}>Este recibo no reemplaza la factura electrónica.</p>
      <div className="dental-print-signatures">
        <div className="dental-print-signature">
          <span>Recibió: {personName(payment.cashierName)}</span>
        </div>
        <div className="dental-print-signature">
          <span>Firma del paciente</span>
        </div>
      </div>
    </>
  )
}

// Registra un pago o abono de un paciente particular y ofrece imprimir el recibo.
export default function PaymentModal({
  open,
  onClose,
  patientId,
  patientLabel,
  visitId,
  planId,
}: {
  open: boolean
  onClose: () => void
  patientId?: number
  patientLabel?: string
  visitId?: number
  planId?: number
}) {
  const { data: catalogs } = useDentalCatalogs()
  const create = useCreatePayment()
  const [receipt, setReceipt] = useState<DentalPayment | null>(null)
  const { control, handleSubmit, reset, setValue } = useForm<PaymentForm, unknown, z.output<typeof schema>>({
    resolver: dentalResolver(schema),
    defaultValues: { method: "Efectivo" },
  })
  const [currentPatient, method] = useWatch({ control, name: ["patientId", "method"] })
  const { data: account } = usePatientAccount(currentPatient || null)
  const { data: plans = [] } = usePlans({ patientId: currentPatient || null }, !!currentPatient)
  const openPlans = plans.filter((p) => p.status !== "Cancelado" && p.payerType === "Particular")

  useEffect(() => {
    if (open) {
      reset({
        patientId: (patientId ?? null) as number,
        visitId: visitId ?? null,
        planId: planId ?? null,
        amount: undefined as unknown as number,
        method: "Efectivo",
        reference: "",
        notes: "",
      })
    }
  }, [open, patientId, visitId, planId, reset])

  const submit = handleSubmit((data) =>
    create.mutate(data, {
      onSuccess: (payment) => {
        toast.success(`Pago registrado · ${receiptNumber(payment.receiptNumber)}`)
        onClose()
        setReceipt(payment)
      },
      onError: (e: Error) => toast.error(e.message),
    }),
  )

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Registrar pago"
        footer={
          <>
            <Button onClick={onClose} disabled={create.isPending}>
              Cancelar
            </Button>
            <Button type="primary" onClick={() => void submit()} loading={create.isPending}>
              Registrar pago
            </Button>
          </>
        }
      >
        <PopupLayer>
          <GridContainer columns="col-12" gap="g-3" container={false}>
            <FormField name="patientId" control={control} label="Paciente *">
              {(field) => (
                <PatientSelect
                  value={field.value || null}
                  initialLabel={patientLabel}
                  disabled={!!patientId}
                  allowCreate={false}
                  onChange={(id) => {
                    field.onChange(id)
                    setValue("planId", null)
                  }}
                />
              )}
            </FormField>
            {account && (
              <Alert
                style={{ marginBottom: 16 }}
                type={account.balance > 0 ? "warning" : "success"}
                showIcon
                message={
                  account.balance > 0
                    ? `Saldo pendiente: ${fmtMoney(account.balance)}`
                    : account.balance < 0
                      ? `Saldo a favor: ${fmtMoney(-account.balance)}`
                      : "El paciente está al día"
                }
                description={
                  account.approvedPlansPending > 0 ? `Tratamientos aprobados por realizar: ${fmtMoney(account.approvedPlansPending)}` : undefined
                }
              />
            )}
            {openPlans.length > 0 && (
              <SelectAutocomplete
                name="planId"
                control={control}
                label="Abono a plan"
                placeholder="Sin plan"
                options={openPlans.map((p) => ({
                  value: p.id,
                  label: `${p.title} · ${fmtMoney(p.netTotal)} · abonado ${fmtMoney(p.paid)}`,
                }))}
              />
            )}
          </GridContainer>
          <GridContainer columns="col-6" gap="g-3" container={false}>
            <div>
              <InputNumber
                name="amount"
                control={control}
                label="Valor *" placeholder="Valor"
                min={1}
                formatter={(v) => (v ? `$ ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "")}
                parser={(v) => Number((v ?? "").replace(/[^\d]/g, ""))}
              />
              {account && account.balance > 0 && (
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, marginTop: -12 }}
                  onClick={() => setValue("amount", account.balance, { shouldValidate: true })}
                >
                  Pagar saldo ({fmtMoney(account.balance)})
                </Button>
              )}
            </div>
            <SelectAutocomplete
              name="method"
              control={control}
              label="Medio de pago *" placeholder="Seleccione"
              options={(catalogs?.paymentMethods ?? []).map((m) => ({ value: m, label: m }))}
            />
            {method !== "Efectivo" && <Input name="reference" control={control} label="Referencia / aprobación" placeholder="Referencia / aprobación" maxLength={100} />}
          </GridContainer>
          <GridContainer columns="col-12" gap="g-3" container={false}>
            <TextArea name="notes" control={control} label="Observaciones" placeholder="Observaciones" rows={2} />
          </GridContainer>
        </PopupLayer>
      </Modal>

      <PrintModal open={!!receipt} onClose={() => setReceipt(null)} title="Recibo de caja">
        {receipt && <ReceiptPrint payment={receipt} />}
      </PrintModal>
    </>
  )
}
