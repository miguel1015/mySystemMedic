"use client"

import { useState } from "react"
import { Button, Skeleton, Table, Tag } from "antd"
import { CheckOutlined, EditOutlined, PrinterOutlined, SignatureOutlined, StopOutlined } from "@ant-design/icons"
import { useForm } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import Input from "@/components/input"
import ModalConfirm from "@/components/modalConfirmation.tsx"
import { useApprovePlan, usePlan, usePlanAction } from "@/core/hooks/dentistry/useDentistry"
import type { DentalPlan, DentalPlanItem } from "@/core/interfaces/dentistry/types"
import { Money, PlanStatusTag, PopupLayer, PrintModal, SignaturePad, Stat, personName } from "../shared/components"
import { PLAN_ITEM_STATUS_COLOR, fmtDate, fmtDateTime, fmtMoney } from "../shared/format"
import { FormField, dentalResolver, zRequiredText } from "../shared/form"
import PlanEditor from "./PlanEditor"
import styles from "../shared/dentistry.module.scss"

export function PlanPrint({ plan }: { plan: DentalPlan }) {
  const items = plan.items.filter((i) => i.status !== "Cancelado")
  const phases = Array.from(new Set(items.map((i) => i.phase))).sort((a, b) => a - b)
  return (
    <>
      <div className="dental-print-grid">
        <span>
          <strong>Paciente:</strong> {personName(plan.patient?.fullName)}
        </span>
        <span>
          <strong>Documento:</strong> {plan.patient ? `${plan.patient.documentTypeCode ?? ""} ${plan.patient.documentNumber}` : "—"}
        </span>
        <span>
          <strong>Plan:</strong> {plan.title}
        </span>
        <span>
          <strong>Fecha:</strong> {fmtDate(plan.createdAt)}
        </span>
        <span>
          <strong>Profesional:</strong> {personName(plan.professionalName)}
        </span>
        <span>
          <strong>Pagador:</strong> {plan.contractName ?? plan.payerType}
        </span>
      </div>
      <table className="dental-print-table">
        <thead>
          <tr>
            <th>Fase</th>
            <th>Diente</th>
            <th>Tratamiento</th>
            <th className="num">Cant.</th>
            <th className="num">Valor unitario</th>
            <th className="num">Total</th>
          </tr>
        </thead>
        <tbody>
          {phases.flatMap((phase) =>
            items
              .filter((i) => i.phase === phase)
              .map((i) => (
                <tr key={i.id}>
                  <td>{i.phase}</td>
                  <td>{i.tooth ? `${i.tooth}${i.surfaces ? ` ${i.surfaces}` : ""}` : "—"}</td>
                  <td>
                    {i.cupsCode} · {i.name}
                    {i.status === "Realizado" ? " (realizado)" : ""}
                  </td>
                  <td className="num">{i.quantity}</td>
                  <td className="num">{fmtMoney(i.unitValue)}</td>
                  <td className="num">{fmtMoney(i.total)}</td>
                </tr>
              )),
          )}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={5} className="num">
              Subtotal
            </td>
            <td className="num">{fmtMoney(plan.total)}</td>
          </tr>
          {plan.discountValue > 0 && (
            <tr>
              <td colSpan={5} className="num">
                Descuento
              </td>
              <td className="num">-{fmtMoney(plan.discountValue)}</td>
            </tr>
          )}
          <tr>
            <td colSpan={5} className="num">
              <strong>Total</strong>
            </td>
            <td className="num">
              <strong>{fmtMoney(plan.netTotal)}</strong>
            </td>
          </tr>
        </tfoot>
      </table>
      {plan.notes && <div className="dental-print-body">{plan.notes}</div>}
      <div className="dental-print-body">
        Declaro que se me explicó el diagnóstico, los tratamientos propuestos, sus alternativas, riesgos y costos, y que
        acepto el presente plan de tratamiento y presupuesto. Los valores pueden variar si cambia el diagnóstico durante el
        tratamiento.
      </div>
      <div className="dental-print-signatures">
        <div className="dental-print-signature">
          {plan.approvalSignature && <img src={plan.approvalSignature} alt="Firma del paciente" />}
          <span>
            {plan.approvedByName ?? "Paciente o acudiente"}
            {plan.approvedAt ? ` · ${fmtDateTime(plan.approvedAt)}` : ""}
          </span>
        </div>
        <div className="dental-print-signature">
          <span>{personName(plan.professionalName)} · Profesional tratante</span>
        </div>
      </div>
    </>
  )
}

const approveSchema = z.object({
  signerName: zRequiredText(200),
  signature: z.string({ required_error: "Falta la firma" }).min(1, "Falta la firma"),
})

export default function PlanDetail({ planId, open, onClose }: { planId: number | null; open: boolean; onClose: () => void }) {
  const { data: plan, isLoading } = usePlan(open ? planId : null)
  const approve = useApprovePlan()
  const action = usePlanAction()
  const [editing, setEditing] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [approving, setApproving] = useState(false)
  const approveForm = useForm<z.input<typeof approveSchema>, unknown, z.output<typeof approveSchema>>({
    resolver: dentalResolver(approveSchema),
    defaultValues: { signerName: "", signature: "" },
  })
  const [confirm, setConfirm] = useState<"cancel" | "finish" | null>(null)

  const closed = plan?.status === "Finalizado" || plan?.status === "Cancelado"

  const doApprove = approveForm.handleSubmit((data) => {
    if (!plan) return
    approve.mutate(
      { id: plan.id, ...data },
      {
        onSuccess: () => {
          toast.success("Plan aprobado")
          setApproving(false)
        },
        onError: (e: Error) => toast.error(e.message),
      },
    )
  })

  return (
    <>
      <Modal
        open={open && !editing && !printing}
        onClose={onClose}
        size="xl"
        title={plan ? plan.title : "Plan de tratamiento"}
        footer={
          plan && (
            <>
              {!closed && (
                <>
                  <Button danger icon={<StopOutlined />} onClick={() => setConfirm("cancel")}>
                    Cancelar plan
                  </Button>
                  {plan.items.some((i) => i.status === "Realizado") && (
                    <Button icon={<CheckOutlined />} onClick={() => setConfirm("finish")}>
                      Finalizar
                    </Button>
                  )}
                  <Button icon={<EditOutlined />} onClick={() => setEditing(true)}>
                    Editar
                  </Button>
                </>
              )}
              <Button icon={<PrinterOutlined />} onClick={() => setPrinting(true)}>
                Imprimir presupuesto
              </Button>
              {!closed && !plan.approvedAt && (
                <Button
                  type="primary"
                  icon={<SignatureOutlined />}
                  onClick={() => {
                    approveForm.reset({ signerName: plan.patient ? personName(plan.patient.fullName) : "", signature: "" })
                    setApproving(true)
                  }}
                >
                  Aprobar (firma del paciente)
                </Button>
              )}
            </>
          )
        }
      >
        {isLoading || !plan ? (
          <Skeleton active />
        ) : (
          <div className={styles.stack}>
            <div className="d-flex gap-2 align-items-center flex-wrap">
              <PlanStatusTag status={plan.status} />
              <span className={styles.sub}>
                {personName(plan.patient?.fullName)} · {plan.contractName ?? plan.payerType} · {personName(plan.professionalName)}
              </span>
              {plan.approvedAt && (
                <Tag color="blue">
                  Aprobado por {plan.approvedByName} el {fmtDateTime(plan.approvedAt)}
                </Tag>
              )}
            </div>
            <div className={styles.stats}>
              <Stat label="Valor del plan" value={fmtMoney(plan.netTotal)} hint={plan.discountValue ? `Descuento ${fmtMoney(plan.discountValue)}` : undefined} />
              <Stat label="Realizado" value={fmtMoney(plan.doneValue)} />
              <Stat label="Abonado" value={fmtMoney(plan.paid)} />
              <Stat label="Saldo del plan" value={fmtMoney(Math.max(0, plan.netTotal - plan.paid))} />
            </div>
            <Table<DentalPlanItem>
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={plan.items}
              rowClassName={(i) => (i.status === "Cancelado" ? "opacity-50" : "")}
              columns={[
                { title: "Fase", dataIndex: "phase", width: 60 },
                {
                  title: "Diente",
                  key: "tooth",
                  width: 90,
                  render: (_, i) => (i.tooth ? `${i.tooth}${i.surfaces ? ` ${i.surfaces}` : ""}` : "—"),
                },
                {
                  title: "Tratamiento",
                  key: "name",
                  render: (_, i) => (
                    <span className={styles.cell}>
                      <span className={styles.cellMain}>{i.name}</span>
                      <span className={`${styles.sub} ${styles.mono}`}>{i.cupsCode}</span>
                    </span>
                  ),
                },
                { title: "Cant.", dataIndex: "quantity", width: 60, align: "center" },
                { title: "Total", key: "total", align: "right", render: (_, i) => <Money value={i.total} /> },
                {
                  title: "Estado",
                  key: "status",
                  render: (_, i) => (
                    <Tag color={PLAN_ITEM_STATUS_COLOR[i.status]}>
                      {i.status}
                      {i.doneAt ? ` · ${fmtDate(i.doneAt)}` : ""}
                    </Tag>
                  ),
                },
              ]}
            />
            {plan.notes && <p className={styles.sub}>{plan.notes}</p>}
          </div>
        )}
      </Modal>

      <PlanEditor open={editing} onClose={() => setEditing(false)} plan={plan} />

      {plan && (
        <PrintModal open={printing} onClose={() => setPrinting(false)} title="Plan de tratamiento y presupuesto">
          <PlanPrint plan={plan} />
        </PrintModal>
      )}

      <Modal
        open={approving}
        onClose={() => setApproving(false)}
        size="lg"
        title="Aprobación del plan por el paciente"
        footer={
          <>
            <Button onClick={() => setApproving(false)}>Cancelar</Button>
            <Button type="primary" onClick={() => void doApprove()} loading={approve.isPending}>
              Aprobar plan
            </Button>
          </>
        }
      >
        <PopupLayer>
          <div className={styles.stack}>
            <p className={styles.sub}>
              El paciente (o su acudiente) acepta el plan por {fmtMoney(plan?.netTotal)}. Puede imprimir el presupuesto para
              que lo lea antes de firmar.
            </p>
            <Input name="signerName" control={approveForm.control} label="Nombre de quien firma *" placeholder="Nombre de quien firma" maxLength={200} />
            <FormField name="signature" control={approveForm.control} label="Firma *">
              {(field) => approving && <SignaturePad onChange={(sig) => field.onChange(sig ?? "")} />}
            </FormField>
          </div>
        </PopupLayer>
      </Modal>

      <ModalConfirm
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm === "cancel" ? "Cancelar plan" : "Finalizar plan"}
        subtitle={
          confirm === "cancel"
            ? "¿Cancelar el plan? Los tratamientos pendientes quedarán cancelados."
            : "¿Dar por terminado el plan? Lo que esté pendiente quedará cancelado."
        }
        loading={action.isPending}
        onConfirm={() =>
          plan &&
          confirm &&
          action.mutate(
            { id: plan.id, action: confirm },
            {
              onSuccess: () => {
                toast.success(confirm === "cancel" ? "Plan cancelado" : "Plan finalizado")
                setConfirm(null)
              },
              onError: (e: Error) => {
                toast.error(e.message)
                setConfirm(null)
              },
            },
          )
        }
      />
    </>
  )
}
