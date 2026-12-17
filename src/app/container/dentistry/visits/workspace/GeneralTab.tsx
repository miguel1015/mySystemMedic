"use client"

import { useEffect } from "react"
import { Button } from "antd"
import { SaveOutlined } from "@ant-design/icons"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import GridContainer from "@/components/componentLayout"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import { useDentalCatalogs, useUpdateVisit } from "@/core/hooks/dentistry/useDentistry"
import type { DentalVisit, VisitUpdateRequest } from "@/core/interfaces/dentistry/types"
import { Panel } from "../../shared/components"
import { FormField, dentalResolver, zOptionalId, zOptionalText } from "../../shared/form"
import { Cie10MultiSelect, Cie10Select, CHAIRS_EMPTY, chairOptions, PROFESSIONALS_EMPTY, professionalOptions } from "../../shared/pickers"
import { PayerFields, RipsFields, payerRipsFromVisit, payerRipsShape, refinePayer } from "../visitFormParts"
import styles from "../../shared/dentistry.module.scss"

const DIAGNOSIS_TYPES = [
  { value: "01", label: "01 · Impresión diagnóstica" },
  { value: "02", label: "02 · Confirmado nuevo" },
  { value: "03", label: "03 · Confirmado repetido" },
]

const schema = z
  .object({
    professionalUserId: zOptionalId,
    chairId: zOptionalId,
    reasonForVisit: zOptionalText(1000),
    currentIllness: zOptionalText(4000),
    principalDiagnosisCode: zOptionalText(10),
    principalDiagnosisName: zOptionalText(300),
    diagnosisType: z.enum(["01", "02", "03"]),
    relatedDiagnoses: z.array(z.object({ code: z.string(), name: z.string() })).max(3, "Máximo 3 diagnósticos relacionados"),
    evolutionNote: zOptionalText(8000),
    ...payerRipsShape,
  })
  .superRefine(refinePayer)

type FormInput = z.input<typeof schema>

const fromVisit = (v: DentalVisit): FormInput => ({
  professionalUserId: v.professionalUserId,
  chairId: v.chairId,
  reasonForVisit: v.reasonForVisit ?? "",
  currentIllness: v.currentIllness ?? "",
  principalDiagnosisCode: v.principalDiagnosisCode,
  principalDiagnosisName: v.principalDiagnosisName,
  diagnosisType: (["01", "02", "03"].includes(v.diagnosisType) ? v.diagnosisType : "01") as "01" | "02" | "03",
  relatedDiagnoses: v.relatedDiagnoses ?? [],
  evolutionNote: v.evolutionNote ?? "",
  ...payerRipsFromVisit(v),
})

// Datos de la atención: motivo, enfermedad actual, pagador y datos RIPS, diagnósticos y
// nota de evolución. Para cerrar la atención se exigen motivo, diagnóstico principal y
// evolución.
export default function GeneralTab({ visit, readOnly }: { visit: DentalVisit; readOnly: boolean }) {
  const { data: catalogs } = useDentalCatalogs()
  const update = useUpdateVisit()
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { isDirty },
  } = useForm<FormInput, unknown, z.output<typeof schema>>({
    resolver: dentalResolver(schema),
    defaultValues: fromVisit(visit),
  })

  const principalName = useWatch({ control, name: "principalDiagnosisName" })

  useEffect(() => {
    reset(fromVisit(visit))
  }, [visit, reset])

  const save = handleSubmit((data) => {
    const request: VisitUpdateRequest = data
    update.mutate(
      { id: visit.id, data: request },
      {
        onSuccess: () => toast.success("Atención guardada"),
        onError: (e: Error) => toast.error(e.message),
      },
    )
  })

  const saveButton = !readOnly && (
    <Button type="primary" icon={<SaveOutlined />} onClick={() => void save()} loading={update.isPending} disabled={!isDirty}>
      Guardar
    </Button>
  )

  return (
    <div className={styles.stack}>
      <Panel title="Motivo y enfermedad actual" actions={saveButton}>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <TextArea name="reasonForVisit" control={control} label="Motivo de consulta *" placeholder="En palabras del paciente" rows={2} disabled={readOnly} />
          <TextArea
            name="currentIllness"
            control={control}
            label="Enfermedad actual"
            placeholder="Inicio, evolución, intensidad del dolor, factores que lo modifican…"
            rows={3}
            disabled={readOnly}
          />
        </GridContainer>
      </Panel>

      <Panel title="Diagnósticos (CIE-10)">
        <GridContainer columns="col-6" gap="g-3" container={false}>
          <FormField name="principalDiagnosisCode" control={control} label="Diagnóstico principal *">
            {(field) => (
              <Cie10Select
                disabled={readOnly}
                value={field.value ? { code: field.value, name: principalName ?? "" } : null}
                onChange={(d) => {
                  field.onChange(d?.code ?? null)
                  setValue("principalDiagnosisName", d?.name ?? null, { shouldDirty: true })
                }}
              />
            )}
          </FormField>
          <SelectAutocomplete name="diagnosisType" control={control} label="Tipo de diagnóstico" placeholder="Seleccione" disabled={readOnly} options={DIAGNOSIS_TYPES} />
        </GridContainer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <FormField name="relatedDiagnoses" control={control} label="Relacionados" helperText="Hasta 3 diagnósticos">
            {(field) => <Cie10MultiSelect disabled={readOnly} value={field.value} onChange={field.onChange} />}
          </FormField>
        </GridContainer>
      </Panel>

      <Panel title="Evolución" hint="Lo que se hizo, hallazgos, indicaciones y próximo control">
        <TextArea name="evolutionNote" control={control} placeholder="Qué se hizo en la cita, hallazgos y conducta" rows={6} disabled={readOnly} />
      </Panel>

      <Panel title="Profesional, pagador y datos RIPS">
        <GridContainer columns="col-6" gap="g-3" container={false}>
          <SelectAutocomplete name="professionalUserId" control={control} label="Profesional" placeholder="Seleccione" disabled={readOnly} options={professionalOptions(catalogs)} notFoundContent={PROFESSIONALS_EMPTY} />
          <SelectAutocomplete name="chairId" control={control} label="Unidad / sillón" placeholder="Sin asignar" disabled={readOnly} options={chairOptions(catalogs)} notFoundContent={CHAIRS_EMPTY} />
        </GridContainer>
        <PayerFields control={control} disabled={readOnly} onPayerChange={() => setValue("contractId", null, { shouldDirty: true })} />
        <RipsFields control={control} disabled={readOnly} />
        {!readOnly && <div className="d-flex justify-content-end">{saveButton}</div>}
      </Panel>
    </div>
  )
}
