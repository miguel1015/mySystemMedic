"use client"

import { useEffect, useMemo, useState } from "react"
import { Alert, Button, InputNumber as AntInputNumber, Input as AntInput, Select, Table, Tag, Tooltip } from "antd"
import { DeleteOutlined, ImportOutlined, PlusOutlined } from "@ant-design/icons"
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import InputNumber from "@/components/inputNumber"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import { useDentalCatalogs, useSavePlan, useVisitOdontogram } from "@/core/hooks/dentistry/useDentistry"
import type { DentalPlan, PayerType } from "@/core/interfaces/dentistry/types"
import { PatientSelect, PopupLayer } from "../shared/components"
import { FormField, REQUIRED, dentalResolver, zOptionalId, zOptionalText, zRequiredId, zRequiredText } from "../shared/form"
import { fmtMoney } from "../shared/format"
import { ALL_TEETH } from "../shared/Odontogram"
import { PROFESSIONALS_EMPTY, professionalOptions, serviceOptions } from "../shared/pickers"
import { PayerFields, refinePayer } from "../visits/visitFormParts"
import styles from "../shared/dentistry.module.scss"

const TEETH = ALL_TEETH.slice()
  .sort((a, b) => a - b)
  .map((t) => ({ value: t, label: String(t) }))

const itemSchema = z.object({
  id: z.number().nullish(),
  status: z.string(),
  phase: z.number({ invalid_type_error: REQUIRED }).int().min(1).max(20),
  tooth: zOptionalId,
  surfaces: zOptionalText(5),
  serviceId: zOptionalId,
  cupsCode: zOptionalText(20),
  name: zOptionalText(300),
  quantity: z.number({ invalid_type_error: REQUIRED }).int().min(1).max(100),
  unitValue: z.number({ invalid_type_error: REQUIRED }).min(0),
})

const schema = z
  .object({
    patientId: zRequiredId,
    visitId: zOptionalId,
    professionalUserId: zOptionalId,
    title: zRequiredText(200),
    payerType: z.enum(["Particular", "Convenio"]),
    contractId: zOptionalId,
    notes: zOptionalText(4000),
    discountValue: z.number({ invalid_type_error: REQUIRED }).min(0, "No puede ser negativo").nullish().transform((v) => v ?? 0),
    items: z.array(itemSchema).min(1, "Agregue al menos un tratamiento"),
  })
  .superRefine((v, ctx) => {
    refinePayer(v, ctx)
    v.items.forEach((item, i) => {
      if (item.status === "Pendiente" && !item.serviceId)
        ctx.addIssue({ code: "custom", path: ["items", i, "serviceId"], message: "Seleccione el servicio" })
    })
    const total = v.items.reduce((s, r) => s + r.unitValue * r.quantity, 0)
    if ((v.discountValue ?? 0) > total)
      ctx.addIssue({ code: "custom", path: ["discountValue"], message: "El descuento supera el total del plan" })
  })

type PlanForm = z.input<typeof schema>
type ItemForm = PlanForm["items"][number]

// Propuesta a partir del odontograma de la atención: cada hallazgo por tratar con CUPS
// sugerido se convierte en un ítem del plan (agrupando las superficies del mismo diente).
function ImportFromOdontogram({ visitId, onImport }: { visitId: number; onImport: (rows: ItemForm[]) => void }) {
  const { data: odontogram } = useVisitOdontogram(visitId)
  const { data: catalogs } = useDentalCatalogs()
  const proposal = useMemo(() => {
    if (!odontogram || !catalogs) return []
    const findings = new Map(catalogs.findings.map((f) => [f.code, f]))
    const services = catalogs.services.filter((s) => s.isActive)
    const groups = new Map<string, ItemForm>()
    odontogram.entries
      .filter((e) => e.status === "Diagnosticado")
      .forEach((e) => {
        const finding = findings.get(e.findingCode)
        const service = finding?.suggestedCupsCode ? services.find((s) => s.cupsCode === finding.suggestedCupsCode) : undefined
        if (!service) return
        const key = `${e.tooth}-${service.id}`
        const row = groups.get(key)
        if (row) {
          if (e.surface && !(row.surfaces ?? "").includes(e.surface)) row.surfaces = `${row.surfaces ?? ""}${e.surface}`
          return
        }
        groups.set(key, {
          phase: 1,
          tooth: e.tooth,
          surfaces: e.surface ?? null,
          serviceId: service.id,
          quantity: 1,
          unitValue: service.price,
          status: "Pendiente",
        })
      })
    return Array.from(groups.values())
  }, [odontogram, catalogs])

  return (
    <Button icon={<ImportOutlined />} disabled={!proposal.length} onClick={() => onImport(proposal)}>
      Proponer desde el odontograma ({proposal.length})
    </Button>
  )
}

export default function PlanEditor({
  open,
  onClose,
  plan,
  patientId,
  patientLabel,
  visitId,
  payerType,
  contractId,
  professionalUserId,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  plan?: DentalPlan | null
  patientId?: number
  patientLabel?: string
  visitId?: number
  payerType?: PayerType
  contractId?: number | null
  professionalUserId?: number
  onSaved?: (plan: DentalPlan) => void
}) {
  const { data: catalogs } = useDentalCatalogs()
  const save = useSavePlan()
  const [patientName, setPatientName] = useState<string | undefined>()
  const { control, handleSubmit, reset, setValue, getValues, formState } = useForm<PlanForm, unknown, z.output<typeof schema>>({
    resolver: dentalResolver(schema),
    defaultValues: { payerType: "Particular", title: "", discountValue: 0, items: [] },
  })
  // keyName propio: los ítems ya traen "id" (el del servidor) y no debe sobrescribirse.
  const items = useFieldArray({ control, name: "items", keyName: "rowKey" })
  const rows = useWatch({ control, name: "items" }) ?? []
  const discount = useWatch({ control, name: "discountValue" }) ?? 0
  const currentVisitId = useWatch({ control, name: "visitId" })

  useEffect(() => {
    if (!open) return
    if (plan) {
      reset({
        patientId: plan.patientId,
        visitId: plan.visitId,
        professionalUserId: plan.professionalUserId,
        title: plan.title,
        payerType: plan.payerType,
        contractId: plan.contractId,
        notes: plan.notes ?? "",
        discountValue: plan.discountValue,
        items: plan.items
          .filter((i) => i.status !== "Cancelado")
          .map((i) => ({
            id: i.id,
            phase: i.phase,
            tooth: i.tooth,
            surfaces: i.surfaces,
            serviceId: i.serviceId,
            cupsCode: i.serviceId ? null : i.cupsCode,
            name: i.serviceId ? null : i.name,
            quantity: i.quantity,
            unitValue: i.unitValue,
            status: i.status,
          })),
      })
      setPatientName(plan.patient?.fullName)
    } else {
      reset({
        patientId: (patientId ?? null) as number,
        visitId: visitId ?? null,
        professionalUserId: professionalUserId ?? null,
        title: "Plan de tratamiento",
        payerType: payerType ?? "Particular",
        contractId: contractId ?? null,
        notes: "",
        discountValue: 0,
        items: [],
      })
      setPatientName(patientLabel)
    }
  }, [open, plan, patientId, patientLabel, visitId, payerType, contractId, professionalUserId, reset])

  const total = rows.reduce((s, r) => s + (r?.unitValue ?? 0) * (r?.quantity ?? 0), 0)
  const net = Math.max(0, total - (discount || 0))

  const addRow = () =>
    items.append({ phase: rows[rows.length - 1]?.phase ?? 1, quantity: 1, unitValue: 0, status: "Pendiente", serviceId: null })

  const submit = handleSubmit((data) =>
    save.mutate(
      {
        id: plan?.id,
        data: { ...data, items: data.items.map(({ status: _status, ...r }) => r) },
      },
      {
        onSuccess: (saved) => {
          toast.success(plan ? "Plan actualizado" : "Plan creado")
          onSaved?.(saved)
          onClose()
        },
        onError: (e: Error) => toast.error(e.message),
      },
    ),
  )

  const done = (i: number) => getValues(`items.${i}.status`) === "Realizado"
  const itemsError = formState.errors.items?.root?.message ?? formState.errors.items?.message

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={plan ? `Editar plan · ${plan.title}` : "Nuevo plan de tratamiento"}
      footer={
        <>
          <Button onClick={onClose} disabled={save.isPending}>
            Cancelar
          </Button>
          <Button type="primary" onClick={() => void submit()} loading={save.isPending}>
            {plan ? "Guardar cambios" : "Crear plan"}
          </Button>
        </>
      }
    >
      <PopupLayer>
        <div className={styles.stack}>
          {plan?.approvedAt && (
            <Alert
              type="warning"
              showIcon
              message="El plan ya fue aprobado por el paciente. Si cambia el valor total, deberá firmarlo de nuevo."
            />
          )}
          <div>
            <GridContainer columns="col-4" gap="g-3" container={false}>
              <FormField name="patientId" control={control} label="Paciente *">
                {(field) => (
                  <PatientSelect
                    value={field.value || null}
                    initialLabel={patientName}
                    disabled={!!plan || !!patientId}
                    onChange={(id, label) => {
                      field.onChange(id)
                      setPatientName(label)
                    }}
                  />
                )}
              </FormField>
              <Input name="title" control={control} label="Nombre del plan *" placeholder="Nombre del plan" maxLength={200} />
              <SelectAutocomplete name="professionalUserId" control={control} label="Profesional" placeholder="Seleccione" options={professionalOptions(catalogs)} notFoundContent={PROFESSIONALS_EMPTY} />
            </GridContainer>
            <PayerFields control={control} withAuthorization={false} onPayerChange={() => setValue("contractId", null)} />
          </div>

          <div className="d-flex gap-2 flex-wrap">
            <Button icon={<PlusOutlined />} onClick={addRow}>
              Agregar tratamiento
            </Button>
            {(currentVisitId ?? visitId) && (
              <ImportFromOdontogram
                visitId={(currentVisitId ?? visitId)!}
                onImport={(proposal) => {
                  items.append(proposal)
                  toast.success(`${proposal.length} tratamientos propuestos`)
                }}
              />
            )}
          </div>

          <Table
            size="small"
            rowKey="rowKey"
            pagination={false}
            dataSource={items.fields}
            scroll={{ x: 900 }}
            locale={{ emptyText: itemsError ?? "Agregue los tratamientos del plan" }}
            columns={[
              {
                title: "Fase",
                key: "phase",
                width: 70,
                render: (_, __, i) => (
                  <Controller
                    control={control}
                    name={`items.${i}.phase`}
                    render={({ field, fieldState }) => (
                      <AntInputNumber
                        min={1}
                        max={20}
                        size="small"
                        disabled={done(i)}
                        status={fieldState.error ? "error" : undefined}
                        value={field.value}
                        onChange={(v) => field.onChange(v ?? 1)}
                      />
                    )}
                  />
                ),
              },
              {
                title: "Diente",
                key: "tooth",
                width: 90,
                render: (_, __, i) => (
                  <Controller
                    control={control}
                    name={`items.${i}.tooth`}
                    render={({ field }) => (
                      <Select
                        size="small"
                        allowClear
                        showSearch
                        disabled={done(i)}
                        style={{ width: 80 }}
                        value={field.value ?? undefined}
                        onChange={(v) => {
                          field.onChange(v ?? null)
                          if (!v) setValue(`items.${i}.surfaces`, null)
                        }}
                        options={TEETH}
                      />
                    )}
                  />
                ),
              },
              {
                title: (
                  <Tooltip title="Caras del diente: V vestibular, L lingual/palatina, M mesial, D distal, O oclusal. Vacío si es el diente completo (exodoncia, endodoncia, corona).">
                    <span style={{ cursor: "help", borderBottom: "1px dotted currentColor" }}>Superficies</span>
                  </Tooltip>
                ),
                key: "surfaces",
                width: 110,
                render: (_, __, i) => (
                  <Controller
                    control={control}
                    name={`items.${i}.surfaces`}
                    render={({ field }) => (
                      <AntInput
                        size="small"
                        disabled={done(i) || !rows[i]?.tooth}
                        value={field.value ?? ""}
                        placeholder={rows[i]?.tooth ? "Ej.: MO" : "—"}
                        maxLength={5}
                        onChange={(e) => field.onChange(e.target.value.toUpperCase().replace(/[^VLMDO]/g, ""))}
                      />
                    )}
                  />
                ),
              },
              {
                title: "Tratamiento",
                key: "service",
                render: (_, __, i) =>
                  done(i) ? (
                    <span>
                      {catalogs?.services.find((s) => s.id === rows[i]?.serviceId)?.name ?? rows[i]?.name} <Tag color="green">Realizado</Tag>
                    </span>
                  ) : (
                    <Controller
                      control={control}
                      name={`items.${i}.serviceId`}
                      render={({ field, fieldState }) => (
                        <Select
                          size="small"
                          showSearch
                          optionFilterProp="label"
                          placeholder="Seleccione el servicio"
                          style={{ width: "100%" }}
                          status={fieldState.error ? "error" : undefined}
                          value={field.value ?? undefined}
                          onChange={(id: number) => {
                            field.onChange(id)
                            const price = catalogs?.services.find((s) => s.id === id)?.price
                            if (price != null) setValue(`items.${i}.unitValue`, price)
                          }}
                          options={serviceOptions(catalogs)}
                        />
                      )}
                    />
                  ),
              },
              {
                title: "Cant.",
                key: "qty",
                width: 70,
                render: (_, __, i) => (
                  <Controller
                    control={control}
                    name={`items.${i}.quantity`}
                    render={({ field }) => (
                      <AntInputNumber size="small" min={1} max={100} disabled={done(i)} value={field.value} onChange={(v) => field.onChange(v ?? 1)} />
                    )}
                  />
                ),
              },
              {
                title: "Valor unitario",
                key: "unit",
                width: 130,
                render: (_, __, i) => (
                  <Controller
                    control={control}
                    name={`items.${i}.unitValue`}
                    render={({ field }) => (
                      <AntInputNumber
                        size="small"
                        min={0}
                        style={{ width: "100%" }}
                        disabled={done(i)}
                        value={field.value}
                        onChange={(v) => field.onChange(v ?? 0)}
                      />
                    )}
                  />
                ),
              },
              {
                title: "Total",
                key: "total",
                width: 110,
                align: "right",
                render: (_, __, i) => <span className={styles.money}>{fmtMoney((rows[i]?.unitValue ?? 0) * (rows[i]?.quantity ?? 0))}</span>,
              },
              {
                title: "",
                key: "x",
                width: 44,
                render: (_, __, i) =>
                  !done(i) && (
                    <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => items.remove(i)} aria-label="Quitar" />
                  ),
              },
            ]}
          />
          {itemsError && items.fields.length > 0 && <div style={{ color: "#ff4d4f", fontSize: 12 }}>{itemsError}</div>}

          <GridContainer columns="col-4" gap="g-3" container={false}>
            <TextArea name="notes" control={control} label="Observaciones" placeholder="Observaciones" rows={2} />
            <InputNumber name="discountValue" control={control} label="Descuento" placeholder="Descuento" min={0} />
            <div className={styles.stat}>
              <span className={styles.statLabel}>Total del plan</span>
              <span className={styles.statValue}>{fmtMoney(net)}</span>
              {discount > 0 && <span className={styles.statHint}>Antes del descuento {fmtMoney(total)}</span>}
            </div>
          </GridContainer>
        </div>
      </PopupLayer>
    </Modal>
  )
}
