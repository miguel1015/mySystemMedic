"use client"

import { Alert, Button, Checkbox, Skeleton } from "antd"
import { SaveOutlined } from "@ant-design/icons"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import InputNumber from "@/components/inputNumber"
import TextArea from "@/components/textArea"
import type { AnamnesisData, ExamData } from "@/core/interfaces/dentistry/types"
import { Panel } from "../../shared/components"
import { FormField, SwitchField } from "../../shared/form"
import { fmtDateTime } from "../../shared/format"
import { useVisitDocumentRhf } from "./useVisitDocumentForm"
import styles from "../../shared/dentistry.module.scss"

const CONDITIONS = [
  "Hipertensión",
  "Diabetes",
  "Cardiopatía",
  "Asma",
  "Epilepsia",
  "Coagulopatía",
  "VIH",
  "Hepatitis",
  "Enfermedad renal",
  "Enfermedad tiroidea",
  "Cáncer / radioterapia",
  "Osteoporosis (bifosfonatos)",
]

const HABITS = ["Tabaquismo", "Bruxismo", "Onicofagia", "Respiración oral", "Succión digital", "Consumo de alcohol"]

function PreviousNotice({ show, updatedAt }: { show: boolean; updatedAt?: string | null }) {
  if (!show) return null
  return (
    <Alert
      type="info"
      showIcon
      className="mb-3"
      message={`Se cargó lo registrado en la atención anterior (${fmtDateTime(updatedAt)}). Revíselo y guárdelo para esta atención.`}
    />
  )
}

function SaveButton({ onClick, loading, disabled }: { onClick: () => void; loading: boolean; disabled: boolean }) {
  return (
    <Button type="primary" icon={<SaveOutlined />} onClick={onClick} loading={loading} disabled={disabled}>
      Guardar
    </Button>
  )
}

export function AnamnesisTab({ visitId, readOnly }: { visitId: number; readOnly: boolean }) {
  const doc = useVisitDocumentRhf<AnamnesisData>(visitId, "anamnesis", { conditions: [], habits: [], hygiene: {} })
  const { control } = doc.form
  if (doc.loading) return <Skeleton active />

  return (
    <div className={styles.stack}>
      <PreviousNotice show={doc.fromPrevious} updatedAt={doc.document?.updatedAt} />
      <Panel
        title="Alertas médicas"
        hint="Aparecen como alerta en la atención y en la ficha del paciente"
        actions={!readOnly && <SaveButton onClick={() => doc.submit("Anamnesis guardada")} loading={doc.saving} disabled={!doc.dirty && !doc.fromPrevious} />}
      >
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <Input name="allergies" control={control} label="Alergias (medicamentos, látex, anestésicos…)" placeholder="Ninguna conocida" disabled={readOnly} />
        </GridContainer>
        <GridContainer columns="col-4" gap="g-3" container={false}>
          <SwitchField name="anesthesiaReaction" control={control} label="Reacción previa a la anestesia local" disabled={readOnly} />
          <SwitchField name="anticoagulants" control={control} label="Toma anticoagulantes / antiagregantes" disabled={readOnly} />
          <SwitchField name="pregnant" control={control} label="Embarazo" disabled={readOnly} />
        </GridContainer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <Input name="medications" control={control} label="Medicamentos que toma" placeholder="Medicamentos que toma" disabled={readOnly} />
        </GridContainer>
      </Panel>

      <Panel title="Antecedentes">
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <FormField name="conditions" control={control} label="Enfermedades sistémicas">
            {(field) => <Checkbox.Group disabled={readOnly} value={field.value ?? []} onChange={field.onChange} options={CONDITIONS} />}
          </FormField>
          <TextArea name="surgeries" control={control} label="Cirugías / hospitalizaciones" placeholder="Cirugías / hospitalizaciones" rows={2} disabled={readOnly} />
          <TextArea name="familyHistory" control={control} label="Antecedentes familiares" placeholder="Antecedentes familiares" rows={2} disabled={readOnly} />
          <FormField name="habits" control={control} label="Hábitos">
            {(field) => <Checkbox.Group disabled={readOnly} value={field.value ?? []} onChange={field.onChange} options={HABITS} />}
          </FormField>
        </GridContainer>
      </Panel>

      <Panel title="Higiene oral">
        <GridContainer columns="col-4" gap="g-3" container={false}>
          <InputNumber name="hygiene.brushingPerDay" control={control} label="Cepillados al día" placeholder="Cepillados al día" min={0} max={10} disabled={readOnly} />
          <SwitchField name="hygiene.floss" control={control} label="Usa seda dental" disabled={readOnly} />
          <SwitchField name="hygiene.mouthwash" control={control} label="Usa enjuague" disabled={readOnly} />
          <Input name="lastDentalVisit" control={control} label="Última visita al odontólogo" placeholder="Hace 6 meses" disabled={readOnly} />
        </GridContainer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <TextArea name="observations" control={control} label="Observaciones" placeholder="Observaciones" rows={2} disabled={readOnly} />
        </GridContainer>
      </Panel>
    </div>
  )
}

const EXTRAORAL = ["Cara y simetría", "Ganglios", "Labios", "ATM", "Músculos masticatorios"]
const INTRAORAL = ["Mucosa yugal", "Encía", "Lengua", "Piso de boca", "Paladar", "Orofaringe", "Frenillos", "Saliva"]

export function ExamTab({ visitId, readOnly }: { visitId: number; readOnly: boolean }) {
  const doc = useVisitDocumentRhf<ExamData>(visitId, "exam", { extraoral: {}, intraoral: {} })
  const { control } = doc.form
  if (doc.loading) return <Skeleton active />

  const regionFields = (group: "extraoral" | "intraoral", regions: string[]) => (
    <GridContainer columns="col-4" gap="g-3" container={false}>
      {regions.map((r) => (
        <Input key={r} name={`${group}.${r}`} control={control} label={r} placeholder="Normal" disabled={readOnly} />
      ))}
    </GridContainer>
  )

  return (
    <div className={styles.stack}>
      <Panel title="Signos vitales" actions={!readOnly && <SaveButton onClick={() => doc.submit("Examen guardado")} loading={doc.saving} disabled={!doc.dirty} />}>
        <GridContainer columns="col-4" gap="g-3" container={false}>
          <Input name="bloodPressure" control={control} label="Tensión arterial (mmHg)" placeholder="120/80" disabled={readOnly} />
          <Input name="heartRate" control={control} label="Frecuencia cardiaca (lpm)" placeholder="Frecuencia cardiaca (lpm)" disabled={readOnly} />
          <Input name="temperature" control={control} label="Temperatura (°C)" placeholder="Temperatura (°C)" disabled={readOnly} />
        </GridContainer>
      </Panel>
      <Panel title="Examen extraoral">{regionFields("extraoral", EXTRAORAL)}</Panel>
      <Panel title="Examen intraoral (tejidos blandos)">{regionFields("intraoral", INTRAORAL)}</Panel>
      <Panel title="Oclusión">
        <GridContainer columns="col-6" gap="g-3" container={false}>
          <Input name="occlusion" control={control} label="Clasificación y hallazgos" placeholder="Clase I molar y canina, sobremordida…" disabled={readOnly} />
          <Input name="tmj" control={control} label="Articulación temporomandibular" placeholder="Articulación temporomandibular" disabled={readOnly} />
        </GridContainer>
        <GridContainer columns="col-12" gap="g-3" container={false}>
          <TextArea name="observations" control={control} label="Observaciones" placeholder="Observaciones" rows={3} disabled={readOnly} />
        </GridContainer>
      </Panel>
    </div>
  )
}
