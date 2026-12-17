"use client"

import { useRef, useState } from "react"
import { Button, Empty, Spin } from "antd"
import { DeleteOutlined, EyeOutlined, FileImageOutlined, FilePdfOutlined, UploadOutlined } from "@ant-design/icons"
import { useForm } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import SelectAutocomplete from "@/components/select"
import ModalConfirm from "@/components/modalConfirmation.tsx"
import {
  fetchPatientDocument,
  useDeletePatientDocument,
  usePatientDocuments,
  usePatientFormCatalogs,
  useUploadPatientDocument,
} from "@/core/hooks/dentistry/useDentistry"
import type { DentalPatientDocument } from "@/core/interfaces/dentistry/types"
import { Panel, PopupLayer, personName } from "../shared/components"
import { fmtDateTime, openBase64, readAsDataUrl } from "../shared/format"
import { dentalResolver, zOptionalText, zRequiredText } from "../shared/form"
import styles from "../shared/dentistry.module.scss"

const schema = z.object({ kind: zRequiredText(50), description: zOptionalText(500) })

const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED = ["application/pdf", "image/jpeg", "image/png", "image/webp"]

const sizeLabel = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

// Documentos de la persona: copia del documento de identidad, carné de la EPS,
// autorizaciones, órdenes. Las radiografías y fotos clínicas van en "Imágenes".
export default function DocumentsPanel({ patientId }: { patientId: number }) {
  const { data: docs = [], isLoading } = usePatientDocuments(patientId)
  const { data: catalogs } = usePatientFormCatalogs()
  const upload = useUploadPatientDocument()
  const remove = useDeletePatientDocument()
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const { control, handleSubmit, reset } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: dentalResolver(schema),
    defaultValues: { kind: "", description: "" },
  })
  const [opening, setOpening] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<DentalPatientDocument | null>(null)

  const choose = (f?: File) => {
    if (!f) return
    if (!ACCEPTED.includes(f.type)) return toast.error("El archivo debe ser PDF, JPG, PNG o WEBP")
    if (f.size > MAX_BYTES) return toast.error("El archivo supera el máximo de 5 MB")
    setFile(f)
    reset({ kind: "", description: "" })
  }

  const submit = handleSubmit(async ({ kind, description }) => {
    if (!file) return
    try {
      await upload.mutateAsync({
        patientId,
        data: { kind, description, fileName: file.name, contentType: file.type, base64: await readAsDataUrl(file) },
      })
      toast.success("Documento adjuntado")
      setFile(null)
    } catch (e) {
      toast.error((e as Error).message)
    }
  })

  const open = async (doc: DentalPatientDocument) => {
    setOpening(doc.id)
    try {
      const content = await fetchPatientDocument(doc.id)
      openBase64(content.base64, content.contentType)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setOpening(null)
    }
  }

  return (
    <Panel
      title="Documentos del paciente"
      hint="Documento de identidad, carné de la EPS, autorizaciones u órdenes. PDF o imagen, máximo 5 MB."
      actions={
        <>
          <input
            ref={fileRef}
            type="file"
            hidden
            accept={ACCEPTED.join(",")}
            onChange={(e) => {
              choose(e.target.files?.[0])
              e.target.value = ""
            }}
          />
          <Button icon={<UploadOutlined />} onClick={() => fileRef.current?.click()}>
            Adjuntar documento
          </Button>
        </>
      }
    >
      {isLoading ? (
        <Spin />
      ) : docs.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Sin documentos adjuntos" />
      ) : (
        <div>
          {docs.map((d) => (
            <div key={d.id} className={styles.documentRow}>
              {d.contentType === "application/pdf" ? <FilePdfOutlined style={{ fontSize: 22 }} /> : <FileImageOutlined style={{ fontSize: 22 }} />}
              <span className={styles.cell} style={{ flex: 1, minWidth: 0 }}>
                <span className={styles.cellMain}>
                  {d.kind}
                  {d.description ? ` · ${d.description}` : ""}
                </span>
                <span className={styles.sub}>
                  {d.fileName} · {sizeLabel(d.sizeBytes)} · {fmtDateTime(d.createdAt)}
                  {d.createdByName ? ` · ${personName(d.createdByName)}` : ""}
                </span>
              </span>
              <Button icon={<EyeOutlined />} loading={opening === d.id} onClick={() => void open(d)}>
                Ver
              </Button>
              <Button icon={<DeleteOutlined />} danger aria-label={`Quitar ${d.kind}`} onClick={() => setDeleting(d)} />
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!file}
        onClose={() => setFile(null)}
        size="sm"
        title="Adjuntar documento"
        footer={
          <div className="d-flex justify-content-end gap-2">
            <Button onClick={() => setFile(null)}>Cancelar</Button>
            <Button type="primary" loading={upload.isPending} onClick={() => void submit()}>
              Adjuntar
            </Button>
          </div>
        }
      >
        <PopupLayer>
          <p className={styles.sub} style={{ marginBottom: 12 }}>
            {file?.name} · {file ? sizeLabel(file.size) : ""}
          </p>
          <GridContainer columns="col-12" gap="g-3" container={false}>
            <SelectAutocomplete
              name="kind"
              control={control}
              label="Tipo de documento *" placeholder="Seleccione"
              options={(catalogs?.documentKinds ?? []).map((k) => ({ value: k, label: k }))}
            />
            <Input name="description" control={control} label="Descripción" maxLength={500} placeholder="Ej.: autorización 12345 de la EPS" />
          </GridContainer>
        </PopupLayer>
      </Modal>

      <ModalConfirm
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="¿Quitar este documento?"
        subtitle={deleting ? `${deleting.kind} · ${deleting.fileName}` : ""}
        loading={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success("Documento quitado")
              setDeleting(null)
            },
            onError: (e: Error) => toast.error(e.message),
          })
        }
      />
    </Panel>
  )
}
