"use client"

import { Radio } from "antd"
import { useWatch, type Control } from "react-hook-form"
import { z } from "zod"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import SelectAutocomplete from "@/components/select"
import { useDentalCatalogs } from "@/core/hooks/dentistry/useDentistry"
import type { DentalVisit } from "@/core/interfaces/dentistry/types"
import { FormField, zOptionalId, zOptionalText } from "../shared/form"
import { catalogOptions, contractOptions, operationTypeOptions } from "../shared/pickers"

// Pagador y datos RIPS de la atención: los comparten "Nueva atención" y la pestaña General.
export const payerRipsShape = {
  payerType: z.enum(["Particular", "Convenio"]),
  contractId: zOptionalId,
  invoiceOperationType: zOptionalText(20),
  authorizationNumber: zOptionalText(30),
  careModalityId: zOptionalId,
  serviceClassificationId: zOptionalId,
  serviceGroupId: zOptionalId,
  carePurposeId: zOptionalId,
  careReasonId: zOptionalId,
  admissionTypeId: zOptionalId,
}

// Con convenio, el convenio es obligatorio.
export const refinePayer = (v: { payerType: string; contractId?: number | null }, ctx: z.RefinementCtx) => {
  if (v.payerType === "Convenio" && !v.contractId)
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["contractId"], message: "Seleccione el convenio" })
}

export const payerRipsFromVisit = (v: DentalVisit) => ({
  payerType: v.payerType,
  contractId: v.contractId,
  invoiceOperationType: v.invoiceOperationType,
  authorizationNumber: v.authorizationNumber ?? "",
  careModalityId: v.careModalityId,
  serviceClassificationId: v.serviceClassificationId,
  serviceGroupId: v.serviceGroupId,
  carePurposeId: v.carePurposeId,
  careReasonId: v.careReasonId,
  admissionTypeId: v.admissionTypeId,
})

// Los formularios que lo usan tienen estos campos más los propios; el control se recibe
// sin tipo concreto para poder compartir los campos.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyControl = Control<any>

export function PayerFields({
  control,
  disabled,
  onPayerChange,
  withAuthorization = true,
}: {
  control: AnyControl
  disabled?: boolean
  onPayerChange?: () => void
  withAuthorization?: boolean
}) {
  const { data: catalogs } = useDentalCatalogs()
  const payerType = useWatch({ control, name: "payerType" })
  return (
    <GridContainer columns="col-4" gap="g-3" container={false}>
      <FormField name="payerType" control={control} label="Pagador *">
        {(field) => (
          <Radio.Group
            optionType="button"
            buttonStyle="solid"
            block
            disabled={disabled}
            value={field.value}
            onChange={(e) => {
              field.onChange(e.target.value)
              onPayerChange?.()
            }}
            options={[
              { value: "Particular", label: "Particular" },
              { value: "Convenio", label: "Convenio / EPS" },
            ]}
          />
        )}
      </FormField>
      {payerType === "Convenio" && (
        <SelectAutocomplete name="contractId" control={control} label="Convenio *" placeholder="Seleccione" disabled={disabled} options={contractOptions(catalogs)} />
      )}
      {payerType === "Convenio" && withAuthorization && <Input name="authorizationNumber" control={control} label="N.º de autorización" placeholder="N.º de autorización" maxLength={30} disabled={disabled} />}
    </GridContainer>
  )
}

export function RipsFields({ control, disabled }: { control: AnyControl; disabled?: boolean }) {
  const { data: catalogs } = useDentalCatalogs()
  return (
    <GridContainer columns="col-4" gap="g-3" container={false}>
      <SelectAutocomplete name="invoiceOperationType" control={control} label="Tipo de factura" placeholder="Seleccione" disabled={disabled} options={operationTypeOptions(catalogs)} />
      <SelectAutocomplete name="careModalityId" control={control} label="Modalidad de atención" placeholder="Seleccione" disabled={disabled} options={catalogOptions(catalogs?.careModalities)} />
      <SelectAutocomplete
        name="serviceClassificationId"
        control={control}
        label="Grupo de servicios" placeholder="Seleccione"
        disabled={disabled}
        options={catalogOptions(catalogs?.serviceClassifications)}
      />
      <SelectAutocomplete name="serviceGroupId" control={control} label="Servicio (REPS)" placeholder="Seleccione" disabled={disabled} options={catalogOptions(catalogs?.serviceGroups)} />
      <SelectAutocomplete name="admissionTypeId" control={control} label="Vía de ingreso" placeholder="Seleccione" disabled={disabled} options={catalogOptions(catalogs?.admissionTypes)} />
      <SelectAutocomplete name="carePurposeId" control={control} label="Finalidad" placeholder="Seleccione" disabled={disabled} options={catalogOptions(catalogs?.carePurposes)} />
      <SelectAutocomplete name="careReasonId" control={control} label="Causa de la atención" placeholder="Seleccione" disabled={disabled} options={catalogOptions(catalogs?.careReasons)} />
    </GridContainer>
  )
}
