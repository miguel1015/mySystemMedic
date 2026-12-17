"use client"

import { useState } from "react"
import { Button, Empty, Tag } from "antd"
import { FileProtectOutlined, PlusOutlined, PrinterOutlined, StopOutlined } from "@ant-design/icons"
import { useForm } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import {
  useCreateConsent,
  useDentalCatalogs,
  useRevokeConsent,
  useVisitConsents,
} from "@/core/hooks/dentistry/useDentistry"
import type { DentalConsent, DentalVisit } from "@/core/interfaces/dentistry/types"
import { Panel, PopupLayer, PrintModal, SignaturePad, personName } from "../../shared/components"
import { FormField, dentalResolver, zOptionalId, zOptionalText, zRequiredText } from "../../shared/form"
import { fmtDate, fmtDateTime } from "../../shared/format"
import styles from "../../shared/dentistry.module.scss"

// Reemplaza los marcadores de la plantilla con los datos de la atención.
function fillTemplate(body: string, visit: DentalVisit) {
  const p = visit.patient
  return body
    .replaceAll("{paciente}", p ? personName(p.fullName) : "")
    .replaceAll("{documento}", p ? `${p.documentTypeCode ?? ""} ${p.documentNumber}`.trim() : "")
    .replaceAll("{profesional}", personName(visit.professionalName))
    .replaceAll("{fecha}", fmtDate(new Date().toISOString()))
}

export function ConsentDocument({ consent, visit }: { consent: DentalConsent; visit: DentalVisit }) {
  const p = visit.patient
  return (
    <>
      <div className="dental-print-grid">
        <span>
          <strong>Paciente:</strong> {personName(p?.fullName)}
        </span>
        <span>
          <strong>Documento:</strong> {p ? `${p.documentTypeCode ?? ""} ${p.documentNumber}` : "—"}
        </span>
        <span>
          <strong>Fecha:</strong> {fmtDateTime(consent.signedAt)}
        </span>
        <span>
          <strong>Profesional:</strong> {personName(consent.professionalName)}
        </span>
      </div>
      <h3 className="dental-print-title" style={{ fontSize: 12 }}>
        {consent.title}
      </h3>
      <div className="dental-print-body">{consent.body}</div>
      {consent.isRevoked && (
        <p>
          <strong>REVOCADO</strong> el {fmtDateTime(consent.revokedAt)}: {consent.revokedReason}
        </p>
      )}
      <div className="dental-print-signatures">
        <div className="dental-print-signature">
          <img src={consent.signature} alt="Firma" />
          <span>
            {consent.signerName}
            {consent.signerDocument ? ` · ${consent.signerDocument}` : ""}
            {consent.signerRelationship ? ` (${consent.signerRelationship})` : " (paciente)"}
          </span>
        </div>
        <div className="dental-print-signature">
          <span>{personName(consent.professionalName)} · Profesional tratante</span>
        </div>
      </div>
    </>
  )
}

const RELATIONSHIPS = ["Madre", "Padre", "Tutor legal", "Cónyuge", "Hijo(a)", "Otro"].map((r) => ({ value: r, label: r }))

const consentSchema = (isMinor: boolean) =>
  z
    .object({
      templateId: zOptionalId,
      title: zRequiredText(200),
      body: zRequiredText(20000),
      signerName: zRequiredText(200),
      signerDocument: zOptionalText(30),
      signerRelationship: zOptionalText(50),
      signature: z.string({ required_error: "Falta la firma" }).min(1, "Falta la firma"),
    })
    .superRefine((v, ctx) => {
      if (isMinor && !v.signerRelationship)
        ctx.addIssue({ code: "custom", path: ["signerRelationship"], message: "Paciente menor de edad: indique el parentesco" })
    })

const revokeSchema = z.object({ reason: zRequiredText(500) })

export default function ConsentsTab({ visit, readOnly }: { visit: DentalVisit; readOnly: boolean }) {
  const { data: catalogs } = useDentalCatalogs()
  const { data: consents = [] } = useVisitConsents(visit.id)
  const create = useCreateConsent(visit.id)
  const revoke = useRevokeConsent()
  const [open, setOpen] = useState(false)
  const [printing, setPrinting] = useState<DentalConsent | null>(null)
  const [revoking, setRevoking] = useState<DentalConsent | null>(null)
  const isMinor = (visit.patient?.age ?? 18) < 18

  const schema = consentSchema(isMinor)
  type ConsentForm = z.input<typeof schema>
  const blank = (): ConsentForm => ({
    templateId: null,
    title: "",
    body: "",
    signerName: visit.patient ? personName(visit.patient.fullName) : "",
    signerDocument: visit.patient?.documentNumber ?? "",
    signerRelationship: null,
    signature: "",
  })
  const { control, handleSubmit, reset, setValue } = useForm<ConsentForm, unknown, z.output<typeof schema>>({
    resolver: dentalResolver(schema),
    defaultValues: blank(),
  })
  const revokeForm = useForm<z.input<typeof revokeSchema>, unknown, z.output<typeof revokeSchema>>({
    resolver: dentalResolver(revokeSchema),
    defaultValues: { reason: "" },
  })

  const openNew = () => {
    reset(blank())
    setOpen(true)
  }

  const pickTemplate = (id: number | null) => {
    const t = catalogs?.consentTemplates.find((x) => x.id === id)
    setValue("title", t?.name ?? "", { shouldValidate: !!t })
    setValue("body", t ? fillTemplate(t.body, visit) : "", { shouldValidate: !!t })
  }

  const submit = handleSubmit((data) =>
    create.mutate(data, {
      onSuccess: (c) => {
        toast.success("Consentimiento firmado")
        setOpen(false)
        setPrinting(c)
      },
      onError: (e: Error) => toast.error(e.message),
    }),
  )

  const submitRevoke = revokeForm.handleSubmit(({ reason }) => {
    if (!revoking) return
    revoke.mutate(
      { id: revoking.id, reason },
      {
        onSuccess: () => {
          toast.success("Consentimiento revocado")
          setRevoking(null)
        },
        onError: (e: Error) => toast.error(e.message),
      },
    )
  })

  return (
    <div className={styles.stack}>
      <Panel
        title="Consentimientos informados"
        actions={
          !readOnly && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openNew}>
              Nuevo consentimiento
            </Button>
          )
        }
      >
        {consents.length === 0 ? (
          <Empty description="Sin consentimientos en esta atención" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <div className={styles.list}>
            {consents.map((c) => (
              <div key={c.id} className={styles.listItem}>
                <div className={styles.listItemHead}>
                  <span className={styles.cell}>
                    <span className={styles.cellMain}>
                      <FileProtectOutlined /> {c.title}
                    </span>
                    <span className={styles.sub}>
                      Firmó {c.signerName}
                      {c.signerRelationship ? ` (${c.signerRelationship})` : ""} · {fmtDateTime(c.signedAt)}
                    </span>
                  </span>
                  <div className="d-flex gap-2 align-items-center">
                    {c.isRevoked && <Tag color="red">Revocado</Tag>}
                    <Button size="small" icon={<PrinterOutlined />} onClick={() => setPrinting(c)}>
                      Imprimir
                    </Button>
                    {!c.isRevoked && (
                      <Button
                        size="small"
                        danger
                        icon={<StopOutlined />}
                        onClick={() => {
                          revokeForm.reset({ reason: "" })
                          setRevoking(c)
                        }}
                      >
                        Revocar
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="lg"
        title="Nuevo consentimiento informado"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="primary" onClick={() => void submit()} loading={create.isPending}>
              Guardar firmado
            </Button>
          </>
        }
      >
        <PopupLayer>
          <GridContainer columns="col-12" gap="g-3" container={false}>
            <SelectAutocomplete
              name="templateId"
              control={control}
              label="Plantilla"
              placeholder="Elija una plantilla"
              options={(catalogs?.consentTemplates ?? []).filter((t) => t.isActive).map((t) => ({ value: t.id, label: t.name }))}
              onChange={(v) => pickTemplate((v as number | undefined) ?? null)}
              onClear={() => pickTemplate(null)}
            />
            <Input name="title" control={control} label="Título *" placeholder="Título" maxLength={200} />
            <TextArea name="body" control={control} label="Texto del consentimiento *" placeholder="Texto del consentimiento" rows={8} />
          </GridContainer>
          <GridContainer columns="col-4" gap="g-3" container={false}>
            <Input name="signerName" control={control} label="Nombre de quien firma *" placeholder="Nombre de quien firma" maxLength={200} />
            <Input name="signerDocument" control={control} label="Documento" placeholder="Documento" maxLength={30} />
            <SelectAutocomplete
              name="signerRelationship"
              control={control}
              label={isMinor ? "Parentesco (paciente menor) *" : "Parentesco (si no firma el paciente)"}
              placeholder="Es el paciente"
              options={RELATIONSHIPS}
            />
          </GridContainer>
          <FormField name="signature" control={control} label="Firma *">
            {(field) => open && <SignaturePad onChange={(sig) => field.onChange(sig ?? "")} />}
          </FormField>
        </PopupLayer>
      </Modal>

      <PrintModal open={!!printing} onClose={() => setPrinting(null)} title="Consentimiento informado">
        {printing && <ConsentDocument consent={printing} visit={visit} />}
      </PrintModal>

      <Modal
        open={!!revoking}
        onClose={() => setRevoking(null)}
        title="Revocar consentimiento"
        footer={
          <>
            <Button onClick={() => setRevoking(null)}>Cancelar</Button>
            <Button danger type="primary" loading={revoke.isPending} onClick={() => void submitRevoke()}>
              Revocar
            </Button>
          </>
        }
      >
        <TextArea name="reason" control={revokeForm.control} label="Motivo *" placeholder="Motivo" rows={3} />
      </Modal>
    </div>
  )
}
