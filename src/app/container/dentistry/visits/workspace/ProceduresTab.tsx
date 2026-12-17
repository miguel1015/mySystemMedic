"use client"

import { useMemo, useState } from "react"
import { Button, Checkbox, Empty, Table, Tag } from "antd"
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import ModalConfirm from "@/components/modalConfirmation.tsx"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import InputNumber from "@/components/inputNumber"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import {
  useCreateCharge,
  useCreateProcedure,
  useDeleteCharge,
  useDeleteProcedure,
  useDentalCatalogs,
  usePlan,
  usePlans,
  useVisitCharges,
  useVisitProcedures,
} from "@/core/hooks/dentistry/useDentistry"
import type { DentalCharge, DentalProcedure, DentalVisit, Surface } from "@/core/interfaces/dentistry/types"
import { Money, Panel, PopupLayer, personName } from "../../shared/components"
import { FormField, REQUIRED, dentalResolver, zOptionalId, zOptionalText, zRequiredId } from "../../shared/form"
import { fmtDateTime, fmtMoney } from "../../shared/format"
import { ALL_TEETH } from "../../shared/Odontogram"
import { PROFESSIONALS_EMPTY, professionalOptions, serviceOptions } from "../../shared/pickers"
import styles from "../../shared/dentistry.module.scss"

const SURFACES: Surface[] = ["V", "L", "M", "D", "O"]
const TEETH = ALL_TEETH.slice()
  .sort((a, b) => a - b)
  .map((t) => ({ value: t, label: String(t) }))

const zQuantity = z
  .number({ required_error: REQUIRED, invalid_type_error: REQUIRED })
  .int("Debe ser un número entero")
  .min(1, "Mínimo 1")
  .max(100, "Máximo 100")
const zUnitValue = z.number().min(0, "No puede ser negativo").nullish().transform((v) => v ?? null)

// Formato de pesos colombianos en el campo de valor.
const moneyFormat = {
  formatter: (v: number | string | undefined) => `$ ${v ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, "."),
  parser: (v: string | undefined) => Number((v ?? "").replace(/[^\d]/g, "")),
}

const procedureSchema = z
  .object({
    planId: zOptionalId,
    planItemId: zOptionalId,
    serviceId: zOptionalId,
    cupsCode: zOptionalText(20),
    name: zOptionalText(300),
    tooth: zOptionalId,
    surfaces: z.array(z.string()).default([]),
    quantity: zQuantity,
    unitValue: zUnitValue,
    professionalUserId: zOptionalId,
    diagnosisCode: zOptionalText(10).transform((v) => v?.toUpperCase() ?? null),
    resultFindingCode: zOptionalText(20),
    anesthesia: zOptionalText(500),
    materials: zOptionalText(1000),
    description: zOptionalText(4000),
  })
  .superRefine((v, ctx) => {
    if (!v.serviceId && !v.cupsCode) ctx.addIssue({ code: "custom", path: ["serviceId"], message: "Seleccione el servicio realizado" })
  })
type ProcedureForm = z.input<typeof procedureSchema>

function ProcedureModal({ visit, open, onClose }: { visit: DentalVisit; open: boolean; onClose: () => void }) {
  const { data: catalogs } = useDentalCatalogs()
  const create = useCreateProcedure(visit.id)
  const { data: plans = [] } = usePlans({ patientId: visit.patientId })
  const activePlans = plans.filter((p) => p.status === "Aprobado" || p.status === "En curso" || p.status === "Borrador")

  const empty = (): ProcedureForm => ({
    planId: null,
    planItemId: null,
    serviceId: null,
    cupsCode: null,
    name: null,
    tooth: null,
    surfaces: [],
    quantity: 1,
    unitValue: null,
    professionalUserId: visit.professionalUserId,
    diagnosisCode: visit.principalDiagnosisCode ?? "",
    resultFindingCode: null,
    anesthesia: "",
    materials: "",
    description: "",
  })
  const { control, handleSubmit, reset, setValue, getValues } = useForm<ProcedureForm, unknown, z.output<typeof procedureSchema>>({
    resolver: dentalResolver(procedureSchema),
    defaultValues: empty(),
  })
  const [planId, planItemId, tooth] = useWatch({ control, name: ["planId", "planItemId", "tooth"] })
  const { data: plan } = usePlan(planId ?? null)
  const pendingItems = (plan?.items ?? []).filter((i) => i.status === "Pendiente")

  const pickService = (id: number | null) => {
    const service = catalogs?.services.find((s) => s.id === id)
    setValue("unitValue", service?.price ?? getValues("unitValue"))
    setValue("resultFindingCode", service?.resultFindingCode ?? null)
    setValue("name", service?.name ?? null)
    setValue("cupsCode", service?.cupsCode ?? null)
  }

  const pickPlanItem = (itemId: number | null) => {
    const item = pendingItems.find((i) => i.id === itemId)
    if (!item) return
    const service = catalogs?.services.find((s) => s.id === item.serviceId)
    reset({
      ...getValues(),
      planItemId: item.id,
      serviceId: item.serviceId,
      cupsCode: item.cupsCode,
      name: item.name,
      tooth: item.tooth,
      surfaces: (item.surfaces ?? "").split("").filter(Boolean),
      quantity: item.quantity,
      unitValue: item.unitValue,
      resultFindingCode: service?.resultFindingCode ?? null,
    })
  }

  const close = () => {
    reset(empty())
    onClose()
  }

  const submit = handleSubmit(({ planId: _plan, surfaces, ...data }) =>
    create.mutate(
      { ...data, surfaces: surfaces.join("") || null },
      {
        onSuccess: () => {
          toast.success("Procedimiento registrado")
          close()
        },
        onError: (e: Error) => toast.error(e.message),
      },
    ),
  )

  const findingOptions = (catalogs?.findings ?? [])
    .filter((f) => f.isActive)
    .map((f) => ({ value: f.code, label: `${f.name} (${f.scope.toLowerCase()})` }))

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title="Registrar procedimiento"
      footer={
        <>
          <Button onClick={close} disabled={create.isPending}>
            Cancelar
          </Button>
          <Button type="primary" onClick={() => void submit()} loading={create.isPending}>
            Registrar
          </Button>
        </>
      }
    >
      <PopupLayer>
        {activePlans.length > 0 && (
          <GridContainer columns="col-6" gap="g-3" container={false}>
            <SelectAutocomplete
              name="planId"
              control={control}
              label="Plan de tratamiento"
              placeholder="Sin plan"
              options={activePlans.map((p) => ({ value: p.id, label: `${p.title} · ${p.status}` }))}
              onChange={() => setValue("planItemId", null)}
            />
            <SelectAutocomplete
              name="planItemId"
              control={control}
              label="Ítem pendiente del plan"
              disabled={!planId}
              placeholder={planId ? "Elija el ítem que se realizó" : "Elija primero el plan"}
              options={pendingItems.map((i) => ({
                value: i.id,
                label: `F${i.phase} · ${i.tooth ? `${i.tooth}${i.surfaces ? ` ${i.surfaces}` : ""} · ` : ""}${i.name}`,
              }))}
              onChange={(v) => pickPlanItem((v as number | undefined) ?? null)}
            />
          </GridContainer>
        )}
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <SelectAutocomplete
            name="serviceId"
            control={control}
            label="Servicio realizado *"
            placeholder="Seleccione el servicio"
            disabled={!!planItemId}
            options={serviceOptions(catalogs)}
            onChange={(v) => pickService((v as number | undefined) ?? null)}
            onClear={() => pickService(null)}
          />
        </GridContainer>
        <GridContainer columns="col-6" gap="g-3" container={false}>
          <SelectAutocomplete
            name="tooth"
            control={control}
            label="Diente"
            placeholder="General / boca"
            options={TEETH}
            onClear={() => setValue("surfaces", [])}
          />
          <FormField name="surfaces" control={control} label="Superficies">
            {(field) => (
              <Checkbox.Group
                disabled={!tooth}
                value={field.value ?? []}
                onChange={(v) => field.onChange(v as string[])}
                options={SURFACES}
              />
            )}
          </FormField>
          <InputNumber name="quantity" control={control} label="Cantidad" placeholder="Cantidad" min={1} max={100} />
          <InputNumber name="unitValue" control={control} label="Valor unitario" placeholder="Valor unitario" min={0} {...moneyFormat} />
          <SelectAutocomplete name="professionalUserId" control={control} label="Profesional" placeholder="Seleccione" options={professionalOptions(catalogs)} notFoundContent={PROFESSIONALS_EMPTY} />
          <Input
            name="diagnosisCode"
            control={control}
            label="Diagnóstico (CIE-10)"
            maxLength={10}
            style={{ textTransform: "uppercase" }}
            placeholder={visit.principalDiagnosisCode ?? "K021"}
          />
          <SelectAutocomplete
            name="resultFindingCode"
            control={control}
            label="Resultado en el odontograma"
            placeholder="No cambia el odontograma"
            options={findingOptions}
          />
          <Input
            name="anesthesia"
            control={control}
            label="Anestesia"
            maxLength={500}
            placeholder="Lidocaína 2 % con epinefrina, 1 cartucho, técnica infiltrativa"
          />
        </GridContainer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <Input name="materials" control={control} label="Materiales" maxLength={1000} placeholder="Resina A2, ácido grabador, adhesivo" />
          <TextArea name="description" control={control} label="Descripción del procedimiento" placeholder="Descripción del procedimiento" rows={3} />
        </GridContainer>
      </PopupLayer>
    </Modal>
  )
}

const chargeSchema = z.object({
  serviceId: zRequiredId,
  quantity: zQuantity,
  unitValue: zUnitValue,
  professionalUserId: zOptionalId,
})
type ChargeForm = z.input<typeof chargeSchema>

function ChargeModal({ visit, open, onClose }: { visit: DentalVisit; open: boolean; onClose: () => void }) {
  const { data: catalogs } = useDentalCatalogs()
  const create = useCreateCharge(visit.id)
  const empty = (): ChargeForm => ({
    serviceId: null as unknown as number,
    quantity: 1,
    unitValue: null,
    professionalUserId: visit.professionalUserId,
  })
  const { control, handleSubmit, reset, setValue } = useForm<ChargeForm, unknown, z.output<typeof chargeSchema>>({
    resolver: dentalResolver(chargeSchema),
    defaultValues: empty(),
  })

  const close = () => {
    reset(empty())
    onClose()
  }

  const submit = handleSubmit((data) =>
    create.mutate(data, {
      onSuccess: () => {
        toast.success("Cargo agregado")
        close()
      },
      onError: (e: Error) => toast.error(e.message),
    }),
  )

  return (
    <Modal
      open={open}
      onClose={close}
      title="Agregar cargo"
      footer={
        <>
          <Button onClick={close}>Cancelar</Button>
          <Button type="primary" onClick={() => void submit()} loading={create.isPending}>
            Agregar
          </Button>
        </>
      }
    >
      <PopupLayer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <SelectAutocomplete
            name="serviceId"
            control={control}
            label="Servicio *"
            placeholder="Seleccione el servicio"
            options={serviceOptions(catalogs)}
            onChange={(v) => setValue("unitValue", catalogs?.services.find((s) => s.id === v)?.price ?? null)}
          />
        </GridContainer>
        <GridContainer columns="col-6" gap="g-3" container={false}>
          <InputNumber name="quantity" control={control} label="Cantidad" placeholder="Cantidad" min={1} max={100} />
          <InputNumber name="unitValue" control={control} label="Valor unitario" placeholder="Valor unitario" min={0} {...moneyFormat} />
        </GridContainer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <SelectAutocomplete name="professionalUserId" control={control} label="Profesional" placeholder="Seleccione" options={professionalOptions(catalogs)} notFoundContent={PROFESSIONALS_EMPTY} />
        </GridContainer>
      </PopupLayer>
    </Modal>
  )
}

export default function ProceduresTab({ visit, readOnly }: { visit: DentalVisit; readOnly: boolean }) {
  const { data: procedures = [], isLoading } = useVisitProcedures(visit.id)
  const { data: charges = [], isLoading: loadingCharges } = useVisitCharges(visit.id)
  const removeProcedure = useDeleteProcedure()
  const removeCharge = useDeleteCharge()
  const [adding, setAdding] = useState(false)
  const [addingCharge, setAddingCharge] = useState(false)
  const [toVoid, setToVoid] = useState<DentalProcedure | null>(null)
  const [chargeToVoid, setChargeToVoid] = useState<DentalCharge | null>(null)

  const activeCharges = useMemo(() => charges.filter((c) => c.isActive), [charges])
  const total = activeCharges.reduce((s, c) => s + c.total, 0)

  return (
    <div className={styles.stack}>
      <Panel
        title="Procedimientos realizados"
        hint="Cada procedimiento genera su cargo y actualiza el odontograma y el plan"
        actions={
          !readOnly && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setAdding(true)}>
              Registrar procedimiento
            </Button>
          )
        }
      >
        {!isLoading && procedures.length === 0 ? (
          <Empty description="Aún no se registran procedimientos" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <Table<DentalProcedure>
            size="small"
            loading={isLoading}
            rowKey="id"
            pagination={false}
            dataSource={procedures}
            rowClassName={(p) => (p.isActive ? "" : "opacity-50")}
            columns={[
              {
                title: "Procedimiento",
                key: "name",
                render: (_, p) => (
                  <span className={styles.cell}>
                    <span className={styles.cellMain}>{p.name}</span>
                    <span className={styles.sub}>
                      <span className={styles.mono}>{p.cupsCode}</span>
                      {p.tooth ? ` · Diente ${p.tooth}${p.surfaces ? ` ${p.surfaces}` : ""}` : ""}
                      {p.planItemId ? " · Del plan" : ""}
                    </span>
                  </span>
                ),
              },
              { title: "Profesional", key: "prof", render: (_, p) => personName(p.professionalName) },
              { title: "Fecha", key: "date", render: (_, p) => fmtDateTime(p.createdAt) },
              { title: "Valor", key: "total", align: "right", render: (_, p) => <Money value={p.total} /> },
              {
                title: "",
                key: "status",
                render: (_, p) =>
                  !p.isActive ? (
                    <Tag>Anulado</Tag>
                  ) : p.isInvoiced ? (
                    <Tag color="green">Facturado</Tag>
                  ) : readOnly ? null : (
                    <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => setToVoid(p)}>
                      Anular
                    </Button>
                  ),
              },
            ]}
            expandable={{
              rowExpandable: (p) => !!(p.description || p.anesthesia || p.materials),
              expandedRowRender: (p) => (
                <div className={styles.sub}>
                  {p.anesthesia && <div>Anestesia: {p.anesthesia}</div>}
                  {p.materials && <div>Materiales: {p.materials}</div>}
                  {p.description && <div style={{ whiteSpace: "pre-wrap" }}>{p.description}</div>}
                </div>
              ),
            }}
          />
        )}
      </Panel>

      <Panel
        title="Cargos de la atención"
        hint={`Total ${fmtMoney(total)} · ${visit.payerType === "Particular" ? "a cargo del paciente" : visit.contractName ?? "convenio"}`}
        actions={
          !readOnly && (
            <Button icon={<PlusOutlined />} onClick={() => setAddingCharge(true)}>
              Agregar cargo
            </Button>
          )
        }
      >
        <Table<DentalCharge>
          size="small"
          loading={loadingCharges}
          rowKey="id"
          pagination={false}
          dataSource={charges}
          locale={{ emptyText: "Sin cargos" }}
          rowClassName={(c) => (c.isActive ? "" : "opacity-50")}
          columns={[
            {
              title: "Servicio",
              key: "name",
              render: (_, c) => (
                <span className={styles.cell}>
                  <span className={styles.cellMain}>{c.name}</span>
                  <span className={`${styles.sub} ${styles.mono}`}>
                    {c.cupsCode} · {c.ripsGroup}
                  </span>
                </span>
              ),
            },
            { title: "Cant.", dataIndex: "quantity", align: "center" },
            { title: "Unitario", key: "unit", align: "right", render: (_, c) => <Money value={c.unitValue} /> },
            { title: "Total", key: "total", align: "right", render: (_, c) => <Money value={c.total} /> },
            {
              title: "",
              key: "status",
              render: (_, c) =>
                !c.isActive ? (
                  <Tag>Anulado</Tag>
                ) : c.invoiceNum ? (
                  <Tag color="green">{c.invoiceNum}</Tag>
                ) : c.procedureId ? (
                  <span className={styles.sub}>Del procedimiento</span>
                ) : readOnly ? null : (
                  <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => setChargeToVoid(c)}>
                    Anular
                  </Button>
                ),
            },
          ]}
        />
      </Panel>

      <ProcedureModal visit={visit} open={adding} onClose={() => setAdding(false)} />
      <ChargeModal visit={visit} open={addingCharge} onClose={() => setAddingCharge(false)} />

      <ModalConfirm
        open={!!toVoid}
        onClose={() => setToVoid(null)}
        title="Anular procedimiento"
        subtitle={`¿Anular "${toVoid?.name ?? ""}"? Se anula también su cargo y el ítem del plan vuelve a quedar pendiente.`}
        loading={removeProcedure.isPending}
        onConfirm={() =>
          toVoid &&
          removeProcedure.mutate(toVoid.id, {
            onSuccess: () => {
              toast.success("Procedimiento anulado")
              setToVoid(null)
            },
            onError: (e: Error) => {
              toast.error(e.message)
              setToVoid(null)
            },
          })
        }
      />
      <ModalConfirm
        open={!!chargeToVoid}
        onClose={() => setChargeToVoid(null)}
        title="Anular cargo"
        subtitle={`¿Anular el cargo "${chargeToVoid?.name ?? ""}"?`}
        loading={removeCharge.isPending}
        onConfirm={() =>
          chargeToVoid &&
          removeCharge.mutate(chargeToVoid.id, {
            onSuccess: () => {
              toast.success("Cargo anulado")
              setChargeToVoid(null)
            },
            onError: (e: Error) => {
              toast.error(e.message)
              setChargeToVoid(null)
            },
          })
        }
      />
    </div>
  )
}
