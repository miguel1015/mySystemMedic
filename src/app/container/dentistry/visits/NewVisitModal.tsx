"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button, Collapse } from "antd"
import { useForm } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import { useCreateVisit, useDentalCatalogs } from "@/core/hooks/dentistry/useDentistry"
import { useMe } from "@/core/hooks/users/useMeUser"
import type { VisitCreateRequest } from "@/core/interfaces/dentistry/types"
import { PatientSelect, PopupLayer } from "../shared/components"
import { FormField, dentalResolver, zOptionalId, zOptionalText, zRequiredId } from "../shared/form"
import { CHAIRS_EMPTY, chairOptions, PROFESSIONALS_EMPTY, professionalOptions, serviceOptions } from "../shared/pickers"
import { PayerFields, RipsFields, payerRipsShape, refinePayer } from "./visitFormParts"

export interface NewVisitDefaults {
  patientId?: number
  patientLabel?: string
  professionalUserId?: number
  chairId?: number | null
  appointmentId?: number
  reason?: string | null
}

const schema = z
  .object({
    patientId: zRequiredId,
    professionalUserId: zRequiredId,
    appointmentId: zOptionalId,
    chairId: zOptionalId,
    consultationServiceId: zOptionalId,
    reasonForVisit: zOptionalText(1000),
    ...payerRipsShape,
  })
  .superRefine(refinePayer)

type FormInput = z.input<typeof schema>

// Abre una atención odontológica: no exige admisión ni triage. Por defecto es particular y
// carga la consulta de primera vez; los datos RIPS se precargan con los valores de
// Odontología (consulta externa, grupo 334, enfermedad general).
export default function NewVisitModal({
  open,
  onClose,
  defaults,
}: {
  open: boolean
  onClose: () => void
  defaults?: NewVisitDefaults
}) {
  const router = useRouter()
  const { data: catalogs } = useDentalCatalogs()
  const { data: me } = useMe()
  const create = useCreateVisit()
  const [patientLabel, setPatientLabel] = useState<string | undefined>()
  const { control, handleSubmit, reset, setValue } = useForm<FormInput, unknown, z.output<typeof schema>>({
    resolver: dentalResolver(schema),
    defaultValues: { payerType: "Particular" },
  })

  useEffect(() => {
    if (!open || !catalogs) return
    const isProfessional = catalogs.professionals.some((p) => p.id === me?.id)
    const consultation = catalogs.services.find((s) => s.isActive && s.cupsCode === "890203")
    reset({
      patientId: (defaults?.patientId ?? null) as number,
      professionalUserId: (defaults?.professionalUserId ?? (isProfessional ? me?.id : null)) as number,
      chairId: defaults?.chairId ?? null,
      appointmentId: defaults?.appointmentId ?? null,
      reasonForVisit: defaults?.reason ?? "",
      payerType: "Particular",
      contractId: null,
      authorizationNumber: "",
      invoiceOperationType: "SS-SinAporte",
      consultationServiceId: consultation?.id ?? null,
      ...catalogs.ripsDefaults,
    })
    setPatientLabel(defaults?.patientLabel)
  }, [open, catalogs, defaults, me?.id, reset])

  const submit = handleSubmit((data) => {
    const request: VisitCreateRequest = data
    create.mutate(request, {
      onSuccess: (visit) => {
        toast.success("Atención abierta")
        onClose()
        router.push(`/dentistry/visits/${visit.id}`)
      },
      onError: (e: Error) => toast.error(e.message),
    })
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Nueva atención odontológica"
      footer={
        <>
          <Button onClick={onClose} disabled={create.isPending}>
            Cancelar
          </Button>
          <Button type="primary" onClick={() => void submit()} loading={create.isPending}>
            Abrir atención
          </Button>
        </>
      }
    >
      <PopupLayer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <FormField name="patientId" control={control} label="Paciente *">
            {(field) => (
              <PatientSelect
                value={field.value}
                initialLabel={patientLabel}
                disabled={!!defaults?.patientId}
                onChange={(id, label) => {
                  field.onChange(id)
                  setPatientLabel(label)
                }}
              />
            )}
          </FormField>
        </GridContainer>
        <GridContainer columns="col-6" gap="g-3" container={false}>
          <SelectAutocomplete name="professionalUserId" control={control} label="Profesional *" placeholder="Seleccione" options={professionalOptions(catalogs)} notFoundContent={PROFESSIONALS_EMPTY} />
          <SelectAutocomplete name="chairId" control={control} label="Unidad / sillón" placeholder="Sin asignar" options={chairOptions(catalogs)} notFoundContent={CHAIRS_EMPTY} />
        </GridContainer>
        <PayerFields control={control} onPayerChange={() => setValue("contractId", null)} />
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <SelectAutocomplete
            name="consultationServiceId"
            control={control}
            label="Consulta a cargar"
            placeholder="No cargar consulta"
            options={serviceOptions(catalogs, "consultas")}
          />
          <TextArea name="reasonForVisit" control={control} label="Motivo de consulta" placeholder="Lo que refiere el paciente" rows={2} />
        </GridContainer>

        <Collapse
          size="small"
          items={[
            {
              key: "rips",
              label: "Datos RIPS y de facturación (precargados)",
              forceRender: true,
              children: <RipsFields control={control} />,
            },
          ]}
        />
      </PopupLayer>
    </Modal>
  )
}
