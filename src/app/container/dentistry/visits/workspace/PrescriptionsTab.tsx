"use client"

import { useState } from "react"
import { Button, Empty, Tag } from "antd"
import { DeleteOutlined, MinusCircleOutlined, PlusOutlined, PrinterOutlined } from "@ant-design/icons"
import { useFieldArray, useForm } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import {
  useCreatePrescription,
  useCreateReferral,
  useDeletePrescription,
  useDeleteReferral,
  useVisitPrescriptions,
  useVisitReferrals,
} from "@/core/hooks/dentistry/useDentistry"
import type { DentalPrescription, DentalReferral, DentalVisit } from "@/core/interfaces/dentistry/types"
import { Panel, PopupLayer, PrintModal, personName } from "../../shared/components"
import { dentalResolver, zOptionalText, zRequiredText } from "../../shared/form"
import { fmtDateTime } from "../../shared/format"
import styles from "../../shared/dentistry.module.scss"

const toOptions = (values: string[]) => values.map((v) => ({ value: v, label: v }))
const ROUTES = toOptions(["Oral", "Tópica", "Sublingual", "Intramuscular", "Enjuague"])
const PRIORITIES = toOptions(["Normal", "Prioritaria", "Urgente"])
const SPECIALTIES = toOptions([
  "Endodoncia",
  "Periodoncia",
  "Ortodoncia",
  "Rehabilitación oral",
  "Cirugía oral y maxilofacial",
  "Odontopediatría",
  "Estomatología",
  "Radiología oral",
  "Medicina general",
  "Otra",
])

const rxSchema = z.object({
  items: z
    .array(
      z.object({
        medicine: zRequiredText(200),
        dose: zOptionalText(100),
        route: zOptionalText(50),
        frequency: zOptionalText(100),
        duration: zOptionalText(100),
        quantity: zOptionalText(100),
      }),
    )
    .min(1, "Agregue al menos un medicamento"),
  indications: zOptionalText(2000),
})
type RxForm = z.input<typeof rxSchema>
const emptyItem = (): RxForm["items"][number] => ({ medicine: "", dose: "", route: "Oral", frequency: "", duration: "", quantity: "" })
const blankRx = (): RxForm => ({ items: [emptyItem()], indications: "" })

const referralSchema = z.object({
  specialty: zRequiredText(100),
  priority: zRequiredText(20),
  reason: zRequiredText(2000),
  clinicalSummary: zOptionalText(4000),
})
type ReferralForm = z.input<typeof referralSchema>
const blankReferral = (): ReferralForm => ({ specialty: "", priority: "Normal", reason: "", clinicalSummary: "" })

function PatientLines({ visit, date }: { visit: DentalVisit; date: string }) {
  const p = visit.patient
  return (
    <div className="dental-print-grid">
      <span>
        <strong>Paciente:</strong> {personName(p?.fullName)}
      </span>
      <span>
        <strong>Documento:</strong> {p ? `${p.documentTypeCode ?? ""} ${p.documentNumber}` : "—"}
      </span>
      <span>
        <strong>Edad:</strong> {p?.age ?? "—"} años
      </span>
      <span>
        <strong>Fecha:</strong> {fmtDateTime(date)}
      </span>
      <span>
        <strong>Aseguradora:</strong> {p?.insurerName ?? "—"}
      </span>
      <span>
        <strong>Diagnóstico:</strong>{" "}
        {visit.principalDiagnosisCode ? `${visit.principalDiagnosisCode} ${visit.principalDiagnosisName ?? ""}` : "—"}
      </span>
    </div>
  )
}

function ProfessionalSignature({ name }: { name: string | null }) {
  return (
    <div className="dental-print-signatures">
      <div />
      <div className="dental-print-signature">
        <span>{personName(name)} · Odontólogo(a)</span>
      </div>
    </div>
  )
}

export default function PrescriptionsTab({ visit, readOnly }: { visit: DentalVisit; readOnly: boolean }) {
  const { data: prescriptions = [] } = useVisitPrescriptions(visit.id)
  const { data: referrals = [] } = useVisitReferrals(visit.id)
  const createPrescription = useCreatePrescription(visit.id)
  const createReferral = useCreateReferral(visit.id)
  const deletePrescription = useDeletePrescription()
  const deleteReferral = useDeleteReferral()

  const [rxOpen, setRxOpen] = useState(false)
  const [refOpen, setRefOpen] = useState(false)
  const [printRx, setPrintRx] = useState<DentalPrescription | null>(null)
  const [printRef, setPrintRef] = useState<DentalReferral | null>(null)

  const rxForm = useForm<RxForm, unknown, z.output<typeof rxSchema>>({
    resolver: dentalResolver(rxSchema),
    defaultValues: blankRx(),
  })
  const items = useFieldArray({ control: rxForm.control, name: "items" })
  const referralForm = useForm<ReferralForm, unknown, z.output<typeof referralSchema>>({
    resolver: dentalResolver(referralSchema),
    defaultValues: blankReferral(),
  })

  const openRx = () => {
    rxForm.reset(blankRx())
    setRxOpen(true)
  }
  const openReferral = () => {
    referralForm.reset(blankReferral())
    setRefOpen(true)
  }

  const submitRx = rxForm.handleSubmit((data) =>
    createPrescription.mutate(data, {
      onSuccess: (rx) => {
        toast.success("Fórmula creada")
        setRxOpen(false)
        setPrintRx(rx)
      },
      onError: (e: Error) => toast.error(e.message),
    }),
  )

  const submitReferral = referralForm.handleSubmit((data) =>
    createReferral.mutate(data, {
      onSuccess: (r) => {
        toast.success("Remisión creada")
        setRefOpen(false)
        setPrintRef(r)
      },
      onError: (e: Error) => toast.error(e.message),
    }),
  )

  return (
    <div className={styles.stack}>
      <Panel
        title="Fórmulas médicas"
        actions={
          !readOnly && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openRx}>
              Nueva fórmula
            </Button>
          )
        }
      >
        {prescriptions.length === 0 ? (
          <Empty description="Sin fórmulas" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <div className={styles.list}>
            {prescriptions.map((rx) => (
              <div key={rx.id} className={styles.listItem}>
                <div className={styles.listItemHead}>
                  <span className={styles.cell}>
                    <span className={styles.cellMain}>{rx.items.map((i) => i.medicine).join(", ")}</span>
                    <span className={styles.sub}>
                      {fmtDateTime(rx.createdAt)} · {personName(rx.professionalName)}
                    </span>
                  </span>
                  <div className="d-flex gap-2">
                    <Button size="small" icon={<PrinterOutlined />} onClick={() => setPrintRx(rx)}>
                      Imprimir
                    </Button>
                    {!readOnly && (
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        loading={deletePrescription.isPending}
                        onClick={() =>
                          deletePrescription.mutate(rx.id, {
                            onSuccess: () => toast.success("Fórmula eliminada"),
                            onError: (e: Error) => toast.error(e.message),
                          })
                        }
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel
        title="Remisiones e interconsultas"
        actions={
          !readOnly && (
            <Button icon={<PlusOutlined />} onClick={openReferral}>
              Nueva remisión
            </Button>
          )
        }
      >
        {referrals.length === 0 ? (
          <Empty description="Sin remisiones" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <div className={styles.list}>
            {referrals.map((r) => (
              <div key={r.id} className={styles.listItem}>
                <div className={styles.listItemHead}>
                  <span className={styles.cell}>
                    <span className={styles.cellMain}>
                      {r.specialty} {r.priority !== "Normal" && <Tag color="red">{r.priority}</Tag>}
                    </span>
                    <span className={styles.sub}>{r.reason}</span>
                  </span>
                  <div className="d-flex gap-2">
                    <Button size="small" icon={<PrinterOutlined />} onClick={() => setPrintRef(r)}>
                      Imprimir
                    </Button>
                    {!readOnly && (
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() =>
                          deleteReferral.mutate(r.id, {
                            onSuccess: () => toast.success("Remisión eliminada"),
                            onError: (e: Error) => toast.error(e.message),
                          })
                        }
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Modal
        open={rxOpen}
        onClose={() => setRxOpen(false)}
        size="xl"
        title="Nueva fórmula médica"
        footer={
          <>
            <Button onClick={() => setRxOpen(false)}>Cancelar</Button>
            <Button type="primary" onClick={() => void submitRx()} loading={createPrescription.isPending}>
              Guardar
            </Button>
          </>
        }
      >
        <PopupLayer>
          <div className={styles.stack}>
            {items.fields.map((item, k) => (
              <div key={item.id} className={styles.lineRow}>
                <Input
                  name={`items.${k}.medicine`}
                  control={rxForm.control}
                  label="Medicamento y presentación *"
                  placeholder="Ibuprofeno 400 mg tableta"
                  maxLength={200}
                />
                <Input name={`items.${k}.dose`} control={rxForm.control} label="Dosis" placeholder="1 tableta" maxLength={100} />
                <SelectAutocomplete name={`items.${k}.route`} control={rxForm.control} label="Vía" placeholder="Seleccione" options={ROUTES} />
                <Input name={`items.${k}.frequency`} control={rxForm.control} label="Frecuencia" placeholder="Cada 8 horas" maxLength={100} />
                <Input name={`items.${k}.duration`} control={rxForm.control} label="Duración" placeholder="3 días" maxLength={100} />
                <Input name={`items.${k}.quantity`} control={rxForm.control} label="Cantidad" placeholder="9 (nueve)" maxLength={100} />
                <Button
                  type="text"
                  danger
                  style={{ marginBottom: 16 }}
                  icon={<MinusCircleOutlined />}
                  disabled={items.fields.length === 1}
                  onClick={() => items.remove(k)}
                  aria-label="Quitar medicamento"
                />
              </div>
            ))}
            <div>
              <Button icon={<PlusOutlined />} onClick={() => items.append(emptyItem())}>
                Agregar medicamento
              </Button>
            </div>
            <TextArea name="indications" control={rxForm.control} label="Indicaciones" placeholder="Indicaciones" rows={3} />
          </div>
        </PopupLayer>
      </Modal>

      <Modal
        open={refOpen}
        onClose={() => setRefOpen(false)}
        size="lg"
        title="Nueva remisión"
        footer={
          <>
            <Button onClick={() => setRefOpen(false)}>Cancelar</Button>
            <Button type="primary" onClick={() => void submitReferral()} loading={createReferral.isPending}>
              Guardar
            </Button>
          </>
        }
      >
        <PopupLayer>
          <GridContainer columns="col-6" gap="g-3" container={false}>
            <SelectAutocomplete
              name="specialty"
              control={referralForm.control}
              label="Especialidad *"
              placeholder="Especialidad"
              options={SPECIALTIES}
            />
            <SelectAutocomplete name="priority" control={referralForm.control} label="Prioridad *" placeholder="Seleccione" options={PRIORITIES} />
          </GridContainer>
          <GridContainer columns="col-12" gap="g-3" container={false}>
            <TextArea name="reason" control={referralForm.control} label="Motivo de la remisión *" placeholder="Motivo de la remisión" rows={3} />
            <TextArea name="clinicalSummary" control={referralForm.control} label="Resumen clínico" placeholder="Resumen clínico" rows={4} />
          </GridContainer>
        </PopupLayer>
      </Modal>

      <PrintModal open={!!printRx} onClose={() => setPrintRx(null)} title="Fórmula médica">
        {printRx && (
          <>
            <PatientLines visit={visit} date={printRx.createdAt} />
            <table className="dental-print-table">
              <thead>
                <tr>
                  <th>Medicamento</th>
                  <th>Dosis</th>
                  <th>Vía</th>
                  <th>Frecuencia</th>
                  <th>Duración</th>
                  <th>Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {printRx.items.map((i, k) => (
                  <tr key={k}>
                    <td>{i.medicine}</td>
                    <td>{i.dose}</td>
                    <td>{i.route}</td>
                    <td>{i.frequency}</td>
                    <td>{i.duration}</td>
                    <td>{i.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {printRx.indications && (
              <div className="dental-print-body">
                <strong>Indicaciones:</strong> {printRx.indications}
              </div>
            )}
            <ProfessionalSignature name={printRx.professionalName} />
          </>
        )}
      </PrintModal>

      <PrintModal open={!!printRef} onClose={() => setPrintRef(null)} title="Remisión / interconsulta">
        {printRef && (
          <>
            <PatientLines visit={visit} date={printRef.createdAt} />
            <div className="dental-print-body">
              <strong>Remitido a:</strong> {printRef.specialty} · <strong>Prioridad:</strong> {printRef.priority}
              {"\n\n"}
              <strong>Motivo:</strong> {printRef.reason}
              {printRef.clinicalSummary && (
                <>
                  {"\n\n"}
                  <strong>Resumen clínico:</strong> {printRef.clinicalSummary}
                </>
              )}
            </div>
            <ProfessionalSignature name={printRef.professionalName} />
          </>
        )}
      </PrintModal>
    </div>
  )
}
