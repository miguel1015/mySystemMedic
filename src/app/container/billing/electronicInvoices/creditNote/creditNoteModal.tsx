"use client"

import Modal from "@/components/modal"
import { formatCOP, formatDocument } from "@/components/dataTable/cells"
import cellStyles from "@/components/dataTable/dataTable.module.scss"
import {
  useCreateCreditNote,
  useCreateCreditNoteItems,
  useGetCreditNoteConcepts,
  useGetCreditNotePdf,
  useGetCreditNotes,
} from "@/core/hooks/care/billing/useElectronicCreditNotes"
import type {
  ElectronicCreditNote,
  ElectronicCreditNoteKind,
  ElectronicCreditNoteLine,
  ElectronicInvoiceListItem,
} from "@/core/interfaces/care/billing"
import { formatDateTime } from "@/core/utils/date"
import { formatPersonName } from "@/core/utils/displayText"
import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DisconnectOutlined,
  ExclamationCircleOutlined,
  FilePdfOutlined,
  InfoCircleOutlined,
  QuestionCircleOutlined,
  SendOutlined,
  StopOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons"
import {
  Alert,
  Button,
  ConfigProvider,
  Empty,
  Popconfirm,
  Segmented,
  Select,
  Skeleton,
  Spin,
  Tag,
  Tooltip,
  message,
} from "antd"
import dayjs from "dayjs"
import { useEffect, useMemo, useState } from "react"
import CreditNoteItems, { lineRoom } from "./creditNoteItems"
import styles from "./creditNoteModal.module.scss"
import {
  CANCELLATION_CONCEPT,
  RETURN_CONCEPT,
  conceptLabel,
  type CreditNoteMode,
  type LineSelection,
} from "./types"

// El modal del sistema está en z-index 1055 y los desplegables de antd en 1050: sin esto
// la confirmación y los tooltips se abren detrás del modal.
const POPUP_Z_INDEX_BASE = 1100

type DianStatus = "approved" | "rejected" | "notSent"

const DIAN_STATUS: Record<DianStatus, { color: string; label: string; icon: React.ReactNode }> = {
  approved: { color: "success", label: "Aprobada", icon: <CheckCircleOutlined /> },
  rejected: { color: "error", label: "Rechazada", icon: <CloseCircleOutlined /> },
  notSent: { color: "default", label: "No enviada", icon: <DisconnectOutlined /> },
}

const KIND_LABEL: Record<ElectronicCreditNoteKind, string> = {
  Annulment: "Anulación",
  Items: "Por ítems",
  Value: "Por valor",
}

// Sin stateDian el intento no llegó a la DIAN (falla de comunicación con Facturación Electrónica).
function dianStatus(n: ElectronicCreditNote): DianStatus {
  if (n.success) return "approved"
  return n.stateDian ? "rejected" : "notSent"
}

function DianTag({ note }: { note: ElectronicCreditNote }) {
  const s = DIAN_STATUS[dianStatus(note)]
  const tag = (
    <Tag color={s.color} icon={s.icon} className={styles.tag}>
      {s.label}
    </Tag>
  )
  return note.errorMessage ? <Tooltip title={note.errorMessage}>{tag}</Tooltip> : tag
}

// En una devolución (motivo 1) las líneas con varias unidades enteras se devuelven por
// unidades; con los demás motivos (rebajas, ajustes, descuentos) todo se acredita por valor.
const quantityRule = (concept: string | undefined) => (l: { quantity: number }) =>
  concept === RETURN_CONCEPT && l.quantity > 1 && Number.isInteger(l.quantity)

const roomOf = (l: ElectronicCreditNoteLine) =>
  lineRoom(l, { amount: l.creditedAmount, quantity: l.creditedQuantity })

interface CreditNoteModalProps {
  invoice: ElectronicInvoiceListItem | null
  onClose: () => void
}

export default function CreditNoteModal({ invoice, onClose }: CreditNoteModalProps) {
  const [messageApi, contextHolder] = message.useMessage()

  // Se conserva la última factura para que el contenido no desaparezca durante la
  // animación de cierre del modal.
  const [current, setCurrent] = useState<ElectronicInvoiceListItem | null>(invoice)
  if (invoice && invoice !== current) setCurrent(invoice)

  const summaryQuery = useGetCreditNotes(invoice?.id ?? null)
  const summary = summaryQuery.data
  const createAnnulment = useCreateCreditNote()
  const createItems = useCreateCreditNoteItems()
  const emitting = createAnnulment.isPending || createItems.isPending

  const conceptsQuery = useGetCreditNoteConcepts()
  const concepts = useMemo(() => conceptsQuery.data ?? [], [conceptsQuery.data])
  // Motivos de la nota por ítems: todos menos la anulación (2), que tiene su propio modo.
  const itemConcepts = useMemo(
    () => concepts.filter((c) => c.code !== CANCELLATION_CONCEPT),
    [concepts],
  )

  const [confirmOpen, setConfirmOpen] = useState(false)
  // Nota cuyo PDF se ve en el visor, que se abre encima de este modal.
  const [pdfNote, setPdfNote] = useState<ElectronicCreditNote | null>(null)
  const pdfQuery = useGetCreditNotePdf(pdfNote?.id ?? null)

  const notes = summary?.creditNotes ?? []
  const balance = summary?.balance ?? 0
  const voided = summary?.status === "Voided"
  const partial = summary?.status === "Partial"
  const canAnnul = !!summary?.canAnnul
  // Solo se permite una nota crédito aprobada por factura (anulación o por ítems): con ella
  // emitida la factura ya no admite otra.
  const issuedNote = notes.find((n) => n.success) ?? null
  const canEmit = !!summary && !issuedNote && balance > 0
  const nextNum =
    summary?.nextPrefix && summary.nextNumber !== null ? `${summary.nextPrefix}${summary.nextNumber}` : null

  const [mode, setMode] = useState<CreditNoteMode>("value")
  const [selections, setSelections] = useState<Record<number, LineSelection>>({})
  const [concept, setConcept] = useState<string | undefined>(undefined)
  const byQuantity = useMemo(() => quantityRule(concept), [concept])
  const itemsMode = mode === "items"
  const lines = useMemo(() => summary?.lines ?? [], [summary?.lines])
  const rooms = useMemo(() => new Map(lines.map((l) => [l.index, roomOf(l)] as const)), [lines])

  const selected = Object.entries(selections).map(([index, s]) => ({ index: Number(index), ...s }))
  const itemsTotal = selected.reduce((sum, s) => sum + s.amount, 0)
  const itemsValid =
    !!concept &&
    selected.length > 0 &&
    itemsTotal > 0 &&
    itemsTotal <= balance &&
    selected.every((s) => s.amount > 0)
  // Si la nota acredita todo el saldo, la factura queda anulada.
  const itemsCloseInvoice = itemsValid && itemsTotal >= balance

  // Al abrir otra factura se empieza de cero, en "Anulación".
  useEffect(() => {
    if (!invoice) return
    setConfirmOpen(false)
    setSelections({})
    setConcept(undefined)
  }, [invoice?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pasar de devolución a otro motivo (o al revés) cambia si las líneas van por unidades o por
  // valor: la selección anterior ya no aplica.
  const changeConcept = (code: string) => {
    if ((code === RETURN_CONCEPT) !== (concept === RETURN_CONCEPT)) setSelections({})
    setConcept(code)
  }

  useEffect(() => {
    if (summary) setMode(summary.canAnnul ? "value" : "items")
  }, [summary?.electronicInvoiceId, summary?.canAnnul]) // eslint-disable-line react-hooks/exhaustive-deps

  const requestEmit = () => {
    if (!nextNum) return void messageApi.warning("No hay una resolución de facturación electrónica activa")
    setConfirmOpen(true)
  }

  const reportResult = (note: ElectronicCreditNote) => {
    if (!current) return
    if (!note.success) {
      messageApi.error({
        content: `Nota crédito ${note.creditNoteNum} no aprobada: ${note.errorMessage ?? "sin detalle"}`,
        duration: 8,
      })
      return
    }
    messageApi.success(
      note.closesInvoice
        ? `Factura ${current.invoiceNum} anulada con la nota crédito ${note.creditNoteNum}`
        : `Nota crédito ${note.creditNoteNum} aprobada por ${formatCOP(note.amount)}`,
    )
  }

  const emit = async () => {
    if (!current) return
    setConfirmOpen(false)
    try {
      if (itemsMode) {
        const note = await createItems.mutateAsync({
          invoiceId: current.id,
          conceptCode: concept!,
          lines: selected.map((s) => ({ index: s.index, quantity: s.quantity, amount: s.amount })),
        })
        if (note.success) setSelections({})
        reportResult(note)
      } else {
        reportResult(await createAnnulment.mutateAsync({ invoiceId: current.id }))
      }
    } catch (e) {
      messageApi.error((e as Error).message || "No se pudo emitir la nota crédito")
    }
  }

  // Los dos modales escuchan Escape en el documento: con el visor abierto, Escape solo
  // debe cerrar el visor. Mientras se emite tampoco se cierra, para no perder el resultado.
  const closeCreditNote = () => {
    if (!pdfNote && !emitting) onClose()
  }

  const pdfButton = (n: ElectronicCreditNote, withLabel = false) =>
    n.hasPdf ? (
      <Button
        type={withLabel ? "default" : "text"}
        size={withLabel ? "middle" : "small"}
        icon={<FilePdfOutlined />}
        aria-label={`Ver PDF de la nota ${n.creditNoteNum}`}
        onClick={() => setPdfNote(n)}
      >
        {withLabel ? "Ver PDF" : null}
      </Button>
    ) : null

  const confirmDescription = itemsMode ? (
    <span className={styles.confirmText}>
      Se enviará a la DIAN la nota {nextNum} por {formatCOP(itemsTotal)} ({selected.length}{" "}
      {selected.length === 1 ? "ítem" : "ítems"}).
      {itemsCloseInvoice ? " Acredita todo el saldo: la factura quedará anulada." : ""} Una vez aprobada no se
      puede deshacer.
    </span>
  ) : (
    <span className={styles.confirmText}>
      Se enviará a la DIAN la nota {nextNum} por {formatCOP(balance)}. Una vez aprobada no se puede deshacer.
    </span>
  )

  return (
    <ConfigProvider theme={{ token: { zIndexPopupBase: POPUP_Z_INDEX_BASE } }}>
      {contextHolder}
      <Modal
        open={!!invoice}
        onClose={closeCreditNote}
        size="lg"
        title={current ? `Nota crédito · Factura ${current.invoiceNum}` : ""}
        footer={
          <div className={styles.footer}>
            <Button onClick={onClose} disabled={emitting}>
              {canEmit ? "Cancelar" : "Cerrar"}
            </Button>
            {canEmit && (
              <Popconfirm
                open={confirmOpen}
                onOpenChange={(open) => !open && setConfirmOpen(false)}
                icon={<ExclamationCircleOutlined className={styles.confirmIcon} />}
                title={
                  itemsMode
                    ? itemsCloseInvoice
                      ? `¿Emitir la nota y anular la factura ${current?.invoiceNum}?`
                      : "¿Emitir la nota crédito por ítems?"
                    : `¿Anular la factura ${current?.invoiceNum}?`
                }
                description={confirmDescription}
                okText={itemsMode && !itemsCloseInvoice ? "Emitir" : "Sí, anular"}
                okButtonProps={{ danger: !itemsMode || itemsCloseInvoice }}
                cancelText="Revisar"
                onConfirm={emit}
                placement="topRight"
              >
                {itemsMode ? (
                  <Button
                    type="primary"
                    icon={<SendOutlined />}
                    onClick={requestEmit}
                    loading={emitting}
                    disabled={!itemsValid}
                  >
                    {emitting
                      ? "Enviando a la DIAN…"
                      : itemsValid
                        ? `Emitir nota por ${formatCOP(itemsTotal)}`
                        : "Emitir nota crédito"}
                  </Button>
                ) : (
                  <Button
                    type="primary"
                    danger
                    icon={<StopOutlined />}
                    onClick={requestEmit}
                    loading={emitting}
                  >
                    {emitting ? "Enviando a la DIAN…" : "Anular factura"}
                  </Button>
                )}
              </Popconfirm>
            )}
          </div>
        }
      >
        {current && (
          <div className={styles.body}>
            {summaryQuery.isError && (
              <Alert
                type="error"
                showIcon
                title="No se pudo cargar la información de notas crédito"
                description={(summaryQuery.error as Error).message}
              />
            )}

            <dl className={styles.invoice}>
              <div className={styles.fact}>
                <dt>Factura</dt>
                <dd className={cellStyles.tabular}>{current.invoiceNum}</dd>
                <dd className={styles.factDetail}>{formatDateTime(current.createdAt)}</dd>
              </div>
              <div className={`${styles.fact} ${styles.factWide}`}>
                <dt>Paciente</dt>
                <dd className={styles.ellipsis} title={formatPersonName(current.patientName)}>
                  {formatPersonName(current.patientName)}
                </dd>
                <dd className={styles.factDetail}>{formatDocument(null, current.patientDocument) || "—"}</dd>
              </div>
              <div className={styles.fact}>
                <dt>Valor</dt>
                <dd className={cellStyles.tabular}>{summary ? formatCOP(summary.invoiceAmount) : "—"}</dd>
                <dd className={styles.factDetail}>
                  {voided ? "Anulada" : partial ? `Saldo ${formatCOP(balance)}` : "Vigente"}
                </dd>
              </div>
            </dl>

            {summaryQuery.isLoading ? (
              <Skeleton active paragraph={{ rows: 3 }} />
            ) : issuedNote ? (
              <section
                className={`${styles.note} ${styles.noteDone}`}
                aria-label="Nota crédito de la factura"
              >
                <div className={styles.noteHead}>
                  <CheckCircleOutlined className={styles.doneIcon} aria-hidden />
                  <div className={styles.noteHeadText}>
                    <strong>{voided ? "Factura anulada" : "La factura ya tiene nota crédito"}</strong>
                    <span>
                      {issuedNote.kind === "Annulment"
                        ? `Anulada por el total el ${formatDateTime(issuedNote.createdAt)}. No admite otra nota.`
                        : `${KIND_LABEL[issuedNote.kind] ?? issuedNote.kind}, aprobada el ${formatDateTime(issuedNote.createdAt)}. Solo se permite una nota por factura.`}
                    </span>
                  </div>
                  {pdfButton(issuedNote, true)}
                </div>
                <div className={styles.noteGrid}>
                  <div className={styles.noteFact}>
                    <span className={styles.noteLabel}>Nota crédito</span>
                    <span className={`${styles.noteNumber} ${cellStyles.tabular}`}>
                      {issuedNote.creditNoteNum}
                    </span>
                  </div>
                  <div className={`${styles.noteFact} ${styles.noteAmountFact}`}>
                    <span className={styles.noteLabel}>Valor acreditado</span>
                    <span className={`${styles.noteAmount} ${cellStyles.tabular}`}>
                      {formatCOP(issuedNote.amount)}
                    </span>
                  </div>
                </div>
              </section>
            ) : !canEmit ? (
              <Alert
                type="info"
                showIcon
                title="La factura no tiene saldo"
                description="No se puede emitir una nota crédito."
              />
            ) : (
              <section className={styles.note} aria-labelledby="credit-note-title" aria-busy={emitting}>
                <div className={styles.noteHead}>
                  {itemsMode ? (
                    <UnorderedListOutlined className={styles.itemsIcon} aria-hidden />
                  ) : (
                    <StopOutlined className={styles.noteIcon} aria-hidden />
                  )}
                  <div className={styles.noteHeadText}>
                    <strong id="credit-note-title">
                      {itemsMode ? "Nota crédito por ítems" : "Nota crédito de anulación"}
                    </strong>
                    <span>
                      {itemsMode
                        ? "Acredita solo los servicios o unidades que marque."
                        : "Anula la factura ante la DIAN por su valor total."}
                    </span>
                  </div>
                  <Segmented<CreditNoteMode>
                    size="small"
                    value={mode}
                    onChange={(m) => {
                      setMode(m)
                      setConfirmOpen(false)
                    }}
                    disabled={emitting}
                    className={styles.mode}
                    options={[
                      { value: "value", label: "Anulación", icon: <StopOutlined />, disabled: !canAnnul },
                      { value: "items", label: "Por ítems", icon: <UnorderedListOutlined /> },
                    ]}
                    aria-label="Tipo de nota crédito"
                  />
                </div>

                {itemsMode ? (
                  <>
                    <p className={styles.preview}>
                      <InfoCircleOutlined aria-hidden />
                      <span>
                        Nota <strong className={cellStyles.tabular}>{nextNum ?? "—"}</strong> del{" "}
                        {dayjs().format("DD/MM/YYYY")}.{" "}
                        {concept === RETURN_CONCEPT
                          ? "Devolución: las líneas con varias unidades se devuelven por unidades; las demás, por valor."
                          : "Cada línea se acredita por valor."}
                      </span>
                    </p>
                    <div className={styles.conceptField}>
                      <label htmlFor="credit-note-concept" className={styles.noteLabel}>
                        Motivo de la nota
                      </label>
                      <Select
                        id="credit-note-concept"
                        value={concept}
                        onChange={changeConcept}
                        placeholder="Seleccione el motivo DIAN"
                        disabled={emitting}
                        loading={conceptsQuery.isLoading}
                        status={!concept && selected.length > 0 ? "warning" : undefined}
                        notFoundContent={
                          conceptsQuery.isError ? "No se pudieron cargar los motivos" : undefined
                        }
                        options={itemConcepts.map((c) => ({
                          value: c.code,
                          label: (
                            <span className={styles.conceptOption}>
                              <span className={styles.conceptCode}>{c.code}</span>
                              {c.name}
                            </span>
                          ),
                        }))}
                      />
                    </div>
                    <div className={styles.itemsBody}>
                      {lines.length > 0 ? (
                        <CreditNoteItems
                          lines={lines}
                          rooms={rooms}
                          selections={selections}
                          onChange={setSelections}
                          byQuantity={byQuantity}
                          locked={emitting}
                          balance={balance}
                        />
                      ) : (
                        <Empty description="La factura no tiene líneas para mostrar." />
                      )}
                    </div>
                  </>
                ) : (
                  <div className={styles.noteGrid}>
                    <div className={styles.noteFact}>
                      <span className={styles.noteLabel}>
                        Número{" "}
                        <Tooltip title="Consecutivo compartido con las facturas. Se asigna al emitir.">
                          <QuestionCircleOutlined className={styles.hintIcon} aria-label="Más información" />
                        </Tooltip>
                      </span>
                      <span className={`${styles.noteNumber} ${cellStyles.tabular}`}>{nextNum ?? "—"}</span>
                      <span className={styles.noteMeta}>
                        {dayjs().format("DD/MM/YYYY")}
                        <ArrowRightOutlined aria-hidden />
                        Anula {current.invoiceNum}
                      </span>
                      <span className={styles.noteMeta}>
                        Motivo: {CANCELLATION_CONCEPT} · {conceptLabel(concepts, CANCELLATION_CONCEPT)}
                      </span>
                    </div>
                    <div className={`${styles.noteFact} ${styles.noteAmountFact}`}>
                      <span className={styles.noteLabel}>Valor a acreditar</span>
                      <span className={`${styles.noteAmount} ${cellStyles.tabular}`}>
                        {formatCOP(balance)}
                      </span>
                    </div>
                  </div>
                )}

                {emitting ? (
                  <p className={styles.progress} role="status">
                    <Spin size="small" />
                    Enviando a la DIAN. Puede tardar hasta un minuto; no cierre esta ventana.
                  </p>
                ) : (
                  // Una sola nota por factura: lo que se emita aquí es definitivo.
                  <p className={styles.warning}>
                    <ExclamationCircleOutlined aria-hidden />
                    {!itemsMode
                      ? "Una vez la DIAN apruebe la nota, la anulación no se puede deshacer."
                      : itemsCloseInvoice
                        ? "Esta nota acredita todo el saldo: la factura quedará anulada."
                        : "Solo se permite una nota crédito por factura: después de esta no podrá emitir otra."}
                  </p>
                )}
              </section>
            )}

            {notes.length > (issuedNote ? 1 : 0) && (
              <section aria-labelledby="credit-note-history-title">
                <h3 id="credit-note-history-title" className={styles.sectionTitle}>
                  Notas crédito de esta factura
                  <span className={styles.sectionCount}>{notes.length}</span>
                </h3>
                <ul className={styles.attempts}>
                  {notes.map((n) => (
                    <li key={n.id} className={styles.attempt}>
                      <span className={styles.attemptMain}>
                        <span className={`${styles.attemptNum} ${cellStyles.tabular}`}>
                          {n.creditNoteNum}
                        </span>
                        <span className={styles.attemptDate}>
                          {n.conceptCode ? conceptLabel(concepts, n.conceptCode) : (KIND_LABEL[n.kind] ?? n.kind)}
                          {n.kind === "Items" && n.lines.length > 0 && (
                            <Tooltip
                              title={
                                <ul className={styles.lineTip}>
                                  {n.lines.map((l) => (
                                    <li key={l.lineIndex}>
                                      {l.description}
                                      {l.quantity ? ` · ${l.quantity} und.` : ""} · {formatCOP(l.amount)}
                                    </li>
                                  ))}
                                </ul>
                              }
                            >
                              <span className={styles.lineCount}>
                                {" · "}
                                {n.lines.length} {n.lines.length === 1 ? "ítem" : "ítems"}
                              </span>
                            </Tooltip>
                          )}
                          {" · "}
                          {formatDateTime(n.createdAt)}
                        </span>
                      </span>
                      <span className={`${styles.attemptAmount} ${cellStyles.tabular}`}>
                        {formatCOP(n.amount)}
                      </span>
                      <DianTag note={n} />
                      {pdfButton(n)}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </Modal>

      {/* Va fuera del modal de la nota y después de él: dentro quedaría recortado por el
          transform de su animación. Mismo z-index, así que el último en el DOM queda encima. */}
      <Modal
        open={!!pdfNote}
        onClose={() => setPdfNote(null)}
        title={pdfNote ? `Nota crédito ${pdfNote.creditNoteNum}` : ""}
        size="xl"
      >
        {pdfQuery.isLoading ? (
          <div className={styles.pdfState}>
            <Spin size="large" />
          </div>
        ) : pdfQuery.isError ? (
          <Empty description={(pdfQuery.error as Error).message || "No se pudo cargar el PDF"} />
        ) : (
          pdfQuery.data && (
            <iframe
              src={`data:application/pdf;base64,${pdfQuery.data.base64}`}
              title={`Nota crédito ${pdfQuery.data.invoiceNum}`}
              className={styles.pdfFrame}
            />
          )
        )}
      </Modal>
    </ConfigProvider>
  )
}
