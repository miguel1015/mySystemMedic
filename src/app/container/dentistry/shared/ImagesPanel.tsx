"use client"

import { useRef, useState } from "react"
import { Button, Empty, Spin } from "antd"
import { DeleteOutlined, DownloadOutlined, FileImageOutlined, UploadOutlined } from "@ant-design/icons"
import { useForm } from "react-hook-form"
import { z } from "zod"
import toast from "react-hot-toast"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import ModalConfirm from "@/components/modalConfirmation.tsx"
import {
  useDeleteImage,
  useDentalCatalogs,
  useImageContent,
  usePatientImages,
  useUploadImage,
} from "@/core/hooks/dentistry/useDentistry"
import type { DentalImage } from "@/core/interfaces/dentistry/types"
import { Panel, PopupLayer } from "./components"
import { dentalResolver, zOptionalId, zOptionalText, zRequiredText } from "./form"
import { downloadBase64, fmtDate, readAsDataUrl, todayIso } from "./format"
import { ALL_TEETH } from "./Odontogram"
import styles from "./dentistry.module.scss"

const MAX_BYTES = 3 * 1024 * 1024
const ACCEPT = ["image/jpeg", "image/png", "image/webp"]
const TEETH = ALL_TEETH.slice()
  .sort((a, b) => a - b)
  .map((t) => ({ value: t, label: String(t) }))

const schema = z
  .object({
    kind: zRequiredText(50),
    tooth: zOptionalId,
    takenOn: zOptionalText(10),
    interpretation: zOptionalText(4000),
  })
  .refine((v) => !v.takenOn || v.takenOn <= todayIso(), { path: ["takenOn"], message: "No puede ser una fecha futura" })

type PickedFile = { fileName: string; contentType: string; base64: string }

function Viewer({ image, onClose }: { image: DentalImage; onClose: () => void }) {
  const { data, isLoading } = useImageContent(image.id)
  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={`${image.kind}${image.tooth ? ` · diente ${image.tooth}` : ""} · ${fmtDate(image.takenOn)}`}
      footer={
        <>
          <Button onClick={onClose}>Cerrar</Button>
          <Button
            icon={<DownloadOutlined />}
            disabled={!data}
            onClick={() => data && downloadBase64(data.base64, data.fileName, data.contentType)}
          >
            Descargar
          </Button>
        </>
      }
    >
      {isLoading || !data ? (
        <div className="d-flex justify-content-center py-5">
          <Spin size="large" />
        </div>
      ) : (
        <img className={styles.viewer} src={`data:${data.contentType};base64,${data.base64}`} alt={image.fileName} />
      )}
      {image.interpretation && (
        <p className="mt-3" style={{ whiteSpace: "pre-wrap" }}>
          <strong>Interpretación:</strong> {image.interpretation}
        </p>
      )}
    </Modal>
  )
}

// Radiografías y fotografías clínicas del paciente. Se guardan en la base de datos (máx. 3 MB).
export default function ImagesPanel({
  patientId,
  visitId,
  readOnly,
}: {
  patientId: number
  visitId?: number
  readOnly?: boolean
}) {
  const { data: catalogs } = useDentalCatalogs()
  const { data: images = [], isLoading } = usePatientImages(patientId)
  const upload = useUploadImage()
  const remove = useDeleteImage()
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<PickedFile | null>(null)
  const { control, handleSubmit, reset } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: dentalResolver(schema),
    defaultValues: { kind: "Periapical", takenOn: todayIso() },
  })
  const [viewing, setViewing] = useState<DentalImage | null>(null)
  const [toDelete, setToDelete] = useState<DentalImage | null>(null)

  const pick = async (file?: File | null) => {
    if (!file) return
    if (!ACCEPT.includes(file.type)) return toast.error("La imagen debe ser JPG, PNG o WEBP")
    if (file.size > MAX_BYTES) return toast.error("La imagen supera el máximo de 3 MB")
    const dataUrl = await readAsDataUrl(file)
    reset({ kind: "Periapical", tooth: null, takenOn: todayIso(), interpretation: "" })
    setDraft({ fileName: file.name, contentType: file.type, base64: dataUrl })
  }

  const submit = handleSubmit((data) => {
    if (!draft) return
    upload.mutate(
      { patientId, data: { ...draft, ...data, visitId: visitId ?? null } },
      {
        onSuccess: () => {
          toast.success("Imagen guardada")
          setDraft(null)
        },
        onError: (e: Error) => toast.error(e.message),
      },
    )
  })

  return (
    <Panel
      title="Imágenes diagnósticas"
      hint="Radiografías y fotografías clínicas"
      actions={
        !readOnly && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT.join(",")}
              hidden
              onChange={(e) => {
                pick(e.target.files?.[0])
                e.target.value = ""
              }}
            />
            <Button type="primary" icon={<UploadOutlined />} onClick={() => inputRef.current?.click()}>
              Subir imagen
            </Button>
          </>
        )
      }
    >
      {isLoading ? (
        <Spin />
      ) : images.length === 0 ? (
        <Empty description="Sin imágenes" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      ) : (
        <div className={styles.gallery}>
          {images.map((img) => (
            <div key={img.id} style={{ position: "relative" }}>
              <button type="button" className={styles.thumb} onClick={() => setViewing(img)}>
                <FileImageOutlined style={{ fontSize: 28, color: "var(--theme-primary, #0f6f5c)" }} />
                <span className={styles.cellMain}>
                  {img.kind}
                  {img.tooth ? ` · ${img.tooth}` : ""}
                </span>
                <span className={styles.sub}>
                  {fmtDate(img.takenOn)} · {(img.sizeBytes / 1024).toFixed(0)} KB
                </span>
                {img.interpretation && (
                  <span className={styles.sub} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {img.interpretation}
                  </span>
                )}
              </button>
              {!readOnly && (
                <Button
                  size="small"
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  style={{ position: "absolute", top: 6, right: 6 }}
                  onClick={() => setToDelete(img)}
                  aria-label="Eliminar imagen"
                />
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        size="lg"
        title="Nueva imagen"
        footer={
          <>
            <Button onClick={() => setDraft(null)}>Cancelar</Button>
            <Button type="primary" onClick={() => void submit()} loading={upload.isPending}>
              Guardar
            </Button>
          </>
        }
      >
        {draft && (
          <PopupLayer>
            <img src={draft.base64} alt={draft.fileName} className={styles.viewer} style={{ maxHeight: 280, marginBottom: 16 }} />
            <GridContainer columns="col-4" gap="g-3" container={false}>
              <SelectAutocomplete
                name="kind"
                control={control}
                label="Tipo *" placeholder="Seleccione"
                options={(catalogs?.imageKinds ?? []).map((k) => ({ value: k, label: k }))}
              />
              <SelectAutocomplete name="tooth" control={control} label="Diente" placeholder="No aplica" options={TEETH} />
              <Input name="takenOn" control={control} type="date" label="Fecha de toma" max={todayIso()} />
            </GridContainer>
            <GridContainer columns="col-12" gap="g-3" container={false}>
              <TextArea name="interpretation" control={control} label="Interpretación" placeholder="Interpretación" rows={3} />
            </GridContainer>
          </PopupLayer>
        )}
      </Modal>

      {viewing && <Viewer image={viewing} onClose={() => setViewing(null)} />}

      <ModalConfirm
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Eliminar imagen"
        subtitle={`¿Eliminar ${toDelete?.kind ?? ""} del ${fmtDate(toDelete?.takenOn)}?`}
        loading={remove.isPending}
        onConfirm={() =>
          toDelete &&
          remove.mutate(toDelete.id, {
            onSuccess: () => {
              toast.success("Imagen eliminada")
              setToDelete(null)
            },
            onError: (e: Error) => {
              toast.error(e.message)
              setToDelete(null)
            },
          })
        }
      />
    </Panel>
  )
}
