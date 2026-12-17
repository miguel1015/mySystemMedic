"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Alert, Button, Skeleton } from "antd"
import { CameraOutlined, DeleteOutlined } from "@ant-design/icons"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"
import dayjs from "dayjs"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import {
  findPatientByDocument,
  useCities,
  useDeletePatientPhoto,
  usePatientFormCatalogs,
  usePatientPhoto,
  usePatientRecord,
  useSavePatient,
  useSetPatientPhoto,
} from "@/core/hooks/dentistry/useDentistry"
import type { DentalOption, DentalPatientDetail, DentalPatientInfo, DentalPatientRequest } from "@/core/interfaces/dentistry/types"
import { PopupLayer, personName, useDebounced } from "./components"
import { FormSection, REQUIRED, dentalResolver, SwitchField, zEmail, zOptionalId, zOptionalText, zRequiredId, zRequiredText } from "./form"
import { readAsDataUrl } from "./format"
import styles from "./dentistry.module.scss"

const MAX_PHOTO_BYTES = 2 * 1024 * 1024
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"]

const toOptions = (list: DentalOption[] = []) => list.map((o) => ({ value: o.id, label: o.name }))
const ageOf = (birthDate?: string | null) => (birthDate ? dayjs().diff(dayjs(birthDate), "year") : null)

const schema = z
  .object({
    documentTypeId: zRequiredId,
    documentNumber: zRequiredText(20).regex(/^\S+$/, "Sin espacios"),
    firstName: zRequiredText(60),
    middleName: zOptionalText(60),
    lastName: zRequiredText(60),
    secondLastName: zOptionalText(60),
    birthDate: z
      .string({ required_error: REQUIRED })
      .min(1, REQUIRED)
      .refine((v) => !dayjs(v).isAfter(dayjs(), "day"), "No puede ser una fecha futura")
      .refine((v) => dayjs(v).year() >= 1900, "Fecha no válida"),
    sexId: zOptionalId,
    birthCountryId: zRequiredId,
    residenceCountryId: zRequiredId,
    stateId: zRequiredId,
    cityId: zRequiredId,
    zoneId: zOptionalId,
    address: zOptionalText(200),
    phone: zOptionalText(30),
    email: zEmail,
    insurerId: zOptionalId,
    occupation: zOptionalText(100),
    notes: zOptionalText(2000),
    guardianName: zOptionalText(150),
    guardianDocumentTypeId: zOptionalId,
    guardianDocumentNumber: zOptionalText(20),
    guardianRelationship: zOptionalText(40),
    guardianPhone: zOptionalText(30),
    guardianEmail: zEmail,
    isActive: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const age = ageOf(v.birthDate)
    if (age === null || age >= 18) return
    // Menor de edad: el acudiente es obligatorio.
    const required = ["guardianName", "guardianRelationship", "guardianPhone"] as const
    required.forEach((key) => {
      if (!v[key]) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: "Obligatorio: el paciente es menor de edad" })
    })
  })

type FormInput = z.input<typeof schema>
type FormOutput = z.output<typeof schema>

const EMPTY: FormInput = {
  documentTypeId: null as unknown as number,
  documentNumber: "",
  firstName: "",
  middleName: "",
  lastName: "",
  secondLastName: "",
  birthDate: "",
  sexId: null,
  birthCountryId: null as unknown as number,
  residenceCountryId: null as unknown as number,
  stateId: null as unknown as number,
  cityId: null as unknown as number,
  zoneId: null,
  address: "",
  phone: "",
  email: "",
  insurerId: null,
  occupation: "",
  notes: "",
  guardianName: "",
  guardianDocumentTypeId: null,
  guardianDocumentNumber: "",
  guardianRelationship: null,
  guardianPhone: "",
  guardianEmail: "",
  isActive: true,
}

function fromDetail(d: DentalPatientDetail): FormInput {
  return {
    documentTypeId: d.documentTypeId,
    documentNumber: d.documentNumber,
    firstName: d.firstName,
    middleName: d.middleName ?? "",
    lastName: d.lastName,
    secondLastName: d.secondLastName ?? "",
    birthDate: d.birthDate.slice(0, 10),
    sexId: d.sexId,
    birthCountryId: d.birthCountryId,
    residenceCountryId: d.residenceCountryId,
    stateId: d.stateId,
    cityId: d.cityId,
    zoneId: d.zoneId,
    address: d.address ?? "",
    phone: d.phone ?? "",
    email: d.email ?? "",
    insurerId: d.insurerId,
    occupation: d.occupation ?? "",
    notes: d.notes ?? "",
    guardianName: d.guardianName ?? "",
    guardianDocumentTypeId: d.guardianDocumentTypeId,
    guardianDocumentNumber: d.guardianDocumentNumber ?? "",
    guardianRelationship: d.guardianRelationship,
    guardianPhone: d.guardianPhone ?? "",
    guardianEmail: d.guardianEmail ?? "",
    isActive: d.isActive,
  }
}

type PhotoState = { kind: "keep" } | { kind: "set"; contentType: string; dataUrl: string } | { kind: "remove" }

// Registro y edición del paciente de Odontología. Es un registro propio del módulo: no
// crea ni modifica pacientes de admisiones.
export default function DentalPatientForm({
  open,
  onClose,
  patientId,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  patientId?: number | null
  onSaved?: (patient: DentalPatientDetail) => void
}) {
  const editing = !!patientId
  const { data: catalogs } = usePatientFormCatalogs()
  const { data: record, isLoading: loadingRecord } = usePatientRecord(open ? patientId : null)
  const { data: currentPhoto } = usePatientPhoto(open ? patientId : null, !!record?.hasPhoto)
  const save = useSavePatient()
  const setPhoto = useSetPatientPhoto()
  const deletePhoto = useDeletePatientPhoto()

  const { control, handleSubmit, reset, setValue } = useForm<FormInput, unknown, FormOutput>({
    resolver: dentalResolver(schema),
    defaultValues: EMPTY,
  })
  const [photo, setPhotoState] = useState<PhotoState>({ kind: "keep" })
  const [duplicate, setDuplicate] = useState<DentalPatientInfo | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const [stateId, birthDate, documentTypeId, documentNumber] = useWatch({
    control,
    name: ["stateId", "birthDate", "documentTypeId", "documentNumber"],
  })
  const { data: cities = [], isFetching: loadingCities } = useCities(stateId || null)
  const age = ageOf(birthDate)
  const isMinor = age !== null && age < 18

  // Carga inicial: datos del paciente al editar; país por defecto al crear.
  useEffect(() => {
    if (!open) return
    setPhotoState({ kind: "keep" })
    setDuplicate(null)
    if (editing) {
      if (record) reset(fromDetail(record))
    } else {
      const country = catalogs?.defaultCountryId ?? (null as unknown as number)
      reset({ ...EMPTY, birthCountryId: country, residenceCountryId: country })
    }
  }, [open, editing, record, catalogs?.defaultCountryId, reset])

  // Aviso temprano si el documento ya está registrado en Odontología.
  const debouncedDoc = useDebounced(`${documentTypeId ?? ""}|${(documentNumber ?? "").trim()}`, 500)
  useEffect(() => {
    const [type, number] = debouncedDoc.split("|")
    if (!open || !type || !number) {
      setDuplicate(null)
      return
    }
    let cancelled = false
    void findPatientByDocument(Number(type), number).then((found) => {
      if (!cancelled) setDuplicate(found && found.id !== patientId ? found : null)
    })
    return () => {
      cancelled = true
    }
  }, [debouncedDoc, open, patientId])

  const pickPhoto = async (file?: File) => {
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) return toast.error("La foto debe ser JPG, PNG o WEBP")
    if (file.size > MAX_PHOTO_BYTES) return toast.error("La foto supera el máximo de 2 MB")
    setPhotoState({ kind: "set", contentType: file.type, dataUrl: await readAsDataUrl(file) })
  }

  const submit = handleSubmit(async (values) => {
    if (duplicate) return toast.error("Ese documento ya está registrado en Odontología")
    try {
      const data: DentalPatientRequest = values
      const saved = await save.mutateAsync({ id: patientId ?? undefined, data })
      if (photo.kind === "set") {
        await setPhoto.mutateAsync({ id: saved.id, data: { contentType: photo.contentType, base64: photo.dataUrl } })
      } else if (photo.kind === "remove" && editing) {
        await deletePhoto.mutateAsync(saved.id)
      }
      toast.success(editing ? "Paciente actualizado" : "Paciente registrado")
      onSaved?.(saved)
      onClose()
    } catch (e) {
      toast.error((e as Error).message)
    }
  })

  const photoSrc =
    photo.kind === "set"
      ? photo.dataUrl
      : photo.kind === "keep" && currentPhoto
        ? `data:${currentPhoto.contentType};base64,${currentPhoto.base64}`
        : null
  const busy = save.isPending || setPhoto.isPending || deletePhoto.isPending
  const relationships = (catalogs?.guardianRelationships ?? []).map((r) => ({ value: r, label: r }))

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={editing ? "Datos del paciente" : "Registrar paciente"}
      footer={
        <div className="d-flex justify-content-end gap-2">
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="primary" loading={busy} onClick={() => void submit()}>
            {editing ? "Guardar cambios" : "Registrar paciente"}
          </Button>
        </div>
      }
    >
      <PopupLayer>
        {!catalogs || (editing && loadingRecord) ? (
          <Skeleton active paragraph={{ rows: 10 }} />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <div className={`${styles.patientFormHead} mb-3`}>
              <div className={styles.photoBox}>
                {photoSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoSrc} alt="Foto del paciente" className={styles.photoImg} />
                ) : (
                  <span className={styles.photoEmpty}>
                    <CameraOutlined />
                    <span>Sin foto</span>
                  </span>
                )}
              </div>
              <div className="d-flex flex-column gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept={PHOTO_TYPES.join(",")}
                  hidden
                  onChange={(e) => {
                    void pickPhoto(e.target.files?.[0])
                    e.target.value = ""
                  }}
                />
                <Button icon={<CameraOutlined />} onClick={() => fileRef.current?.click()}>
                  {photoSrc ? "Cambiar foto" : "Agregar foto"}
                </Button>
                {photoSrc && (
                  <Button icon={<DeleteOutlined />} danger onClick={() => setPhotoState({ kind: "remove" })}>
                    Quitar foto
                  </Button>
                )}
                <span className={styles.sub}>JPG, PNG o WEBP · máximo 2 MB</span>
              </div>
            </div>

            <FormSection>Identificación</FormSection>
            <GridContainer columns="col-4" gap="g-3" container={false}>
              <SelectAutocomplete name="documentTypeId" control={control} label="Tipo de documento *" placeholder="Seleccione" options={toOptions(catalogs.documentTypes)} />
              <Input name="documentNumber" control={control} label="Número de documento *" placeholder="Número de documento" maxLength={20} />
              <Input name="firstName" control={control} label="Primer nombre *" placeholder="Primer nombre" maxLength={60} />
              <Input name="middleName" control={control} label="Segundo nombre" placeholder="Segundo nombre" maxLength={60} />
              <Input name="lastName" control={control} label="Primer apellido *" placeholder="Primer apellido" maxLength={60} />
              <Input name="secondLastName" control={control} label="Segundo apellido" placeholder="Segundo apellido" maxLength={60} />
              <Input
                type="date"
                name="birthDate"
                control={control}
                label={age !== null && age >= 0 ? `Fecha de nacimiento * · ${age} años` : "Fecha de nacimiento *"}
                max={dayjs().format("YYYY-MM-DD")}
              />
              <SelectAutocomplete name="sexId" control={control} label="Sexo" placeholder="Seleccione" options={toOptions(catalogs.sexes)} />
            </GridContainer>
            {duplicate && (
              <Alert
                className="mb-3"
                type="warning"
                showIcon
                message={
                  <span>
                    {personName(duplicate.fullName)} ya está registrado con ese documento.{" "}
                    <Link href={`/dentistry/patients/${duplicate.id}`} onClick={onClose}>
                      Abrir su ficha
                    </Link>
                  </span>
                }
              />
            )}

            <FormSection>Residencia y contacto</FormSection>
            <GridContainer columns="col-4" gap="g-3" container={false}>
              <SelectAutocomplete name="birthCountryId" control={control} label="País de nacimiento *" placeholder="Seleccione" options={toOptions(catalogs.countries)} />
              <SelectAutocomplete name="residenceCountryId" control={control} label="País de residencia *" placeholder="Seleccione" options={toOptions(catalogs.countries)} />
              <SelectAutocomplete
                name="stateId"
                control={control}
                label="Departamento *" placeholder="Seleccione"
                options={toOptions(catalogs.states)}
                onChange={() => setValue("cityId", null as unknown as number)}
                onClear={() => setValue("cityId", null as unknown as number)}
              />
              <SelectAutocomplete
                name="cityId"
                control={control}
                label="Municipio *"
                options={toOptions(cities)}
                disabled={!stateId}
                loading={loadingCities}
                placeholder={stateId ? undefined : "Elija primero el departamento"}
              />
              <SelectAutocomplete name="zoneId" control={control} label="Zona" placeholder="Seleccione" options={toOptions(catalogs.zones)} />
              <Input name="address" control={control} label="Dirección" placeholder="Dirección" maxLength={200} />
              <Input name="phone" control={control} label="Teléfono" placeholder="Teléfono" maxLength={30} inputMode="tel" />
              <Input name="email" control={control} label="Correo electrónico" placeholder="Correo electrónico" maxLength={150} type="email" />
              <SelectAutocomplete name="insurerId" control={control} label="EPS / aseguradora" placeholder="Particular" options={toOptions(catalogs.insurers)} />
              <Input name="occupation" control={control} label="Ocupación" placeholder="Ocupación" maxLength={100} />
            </GridContainer>

            <FormSection>
              Acudiente o responsable {isMinor ? <span className={styles.sub}>· obligatorio: el paciente es menor de edad</span> : null}
            </FormSection>
            <GridContainer columns="col-4" gap="g-3" container={false}>
              <Input name="guardianName" control={control} placeholder="Nombre completo" label={isMinor ? "Nombre completo *" : "Nombre completo"} maxLength={150} />
              <SelectAutocomplete name="guardianRelationship" control={control} placeholder="Seleccione" label={isMinor ? "Parentesco *" : "Parentesco"} options={relationships} />
              <SelectAutocomplete name="guardianDocumentTypeId" control={control} label="Tipo de documento" placeholder="Seleccione" options={toOptions(catalogs.documentTypes)} />
              <Input name="guardianDocumentNumber" control={control} label="Número de documento" placeholder="Número de documento" maxLength={20} />
              <Input name="guardianPhone" control={control} placeholder="Teléfono" label={isMinor ? "Teléfono *" : "Teléfono"} maxLength={30} inputMode="tel" />
              <Input name="guardianEmail" control={control} label="Correo electrónico" placeholder="Correo electrónico" maxLength={150} type="email" />
            </GridContainer>

            <FormSection>Observaciones</FormSection>
            <GridContainer columns="col-12" gap="g-3" container={false}>
              <TextArea name="notes" control={control} label="Notas administrativas" placeholder="Notas administrativas" rows={3} />
              {editing && <SwitchField name="isActive" control={control} label="Paciente activo" />}
            </GridContainer>
          </form>
        )}
      </PopupLayer>
    </Modal>
  )
}
