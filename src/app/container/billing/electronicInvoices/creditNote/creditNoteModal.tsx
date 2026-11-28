"use client"

import Modal from "@/components/modal"
import { formatCOP, formatDocument } from "@/components/dataTable/cells"
import cellStyles from "@/components/dataTable/dataTable.module.scss"
import type { ElectronicInvoiceListItem } from "@/core/interfaces/care/billing"
import { formatDateTime } from "@/core/utils/date"
import { formatPersonName } from "@/core/utils/displayText"
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  CodeOutlined,
  DollarOutlined,
  FilePdfOutlined,
  SendOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons"
import {
  Alert,
  Button,
  Col,
  ConfigProvider,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  message,
} from "antd"
import type { ColumnsType } from "antd/es/table"
import dayjs from "dayjs"
import { useEffect, useMemo, useRef, useState } from "react"
import CreditNoteItems, { fullSelection, lineRoom, type LineRoom } from "./creditNoteItems"
import { MOCK_NEXT_NUMBER, MOCK_PREFIXES, mockCreditNotes, mockInvoiceLines } from "./creditNoteMock"
import styles from "./creditNoteModal.module.scss"
import {
  CANCELLATION_CONCEPT,
  CREDIT_NOTE_CONCEPTS,
  RETURN_CONCEPT,
  conceptLabel,
  type CreditNote,
  type CreditNoteDianStatus,
  type CreditNoteFormValues,
  type CreditNoteMode,
  type LineSelection,
} from "./types"

// El modal del sistema está en z-index 1055 y los desplegables de antd en 1050: sin esto
// los selects, el calendario y la confirmación se abren detrás del modal.
const POPUP_Z_INDEX_BASE = 1100

const DIAN_STATUS: Record<CreditNoteDianStatus, { color: string; label: string; icon: React.ReactNode }> = {
  approved: { color: "success", label: "Aprobada", icon: <CheckCircleOutlined /> },
  rejected: { color: "error", label: "Rechazada", icon: <CloseCircleOutlined /> },
  pending: { color: "default", label: "En proceso", icon: <ClockCircleOutlined /> },
}

const MODE_HINT: Record<CreditNoteMode, string> = {
  value: "Un solo valor sobre la factura: descuentos, rebajas o la devolución de un concepto.",
  items: "Elija las líneas de la factura y cuánto acreditar de cada una.",
}

const copInput = {
  formatter: (value?: string | number) =>
    value === undefined || value === "" ? "" : `$ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, "."),
  parser: (value?: string) => Number((value ?? "").replace(/[^\d]/g, "")) || 0,
}

const qty = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 })

interface CreditNoteModalProps {
  invoice: ElectronicInvoiceListItem | null
  onClose: () => void
}

export default function CreditNoteModal({ invoice, onClose }: CreditNoteModalProps) {
  const [form] = Form.useForm<CreditNoteFormValues>()
  const [messageApi, contextHolder] = message.useMessage()

  // Se conserva la última factura para que el contenido no desaparezca durante la
  // animación de cierre del modal.
  const [current, setCurrent] = useState<ElectronicInvoiceListItem | null>(invoice)
  if (invoice && invoice !== current) setCurrent(invoice)

  const lines = useMemo(() => mockInvoiceLines(), [])
  const [notes, setNotes] = useState<CreditNote[]>([])
  const [nextNumber, setNextNumber] = useState(MOCK_NEXT_NUMBER)
  const [mode, setMode] = useState<CreditNoteMode>("value")
  const [selections, setSelections] = useState<Record<number, LineSelection>>({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [emitting, setEmitting] = useState(false)

  const approved = notes.filter((n) => n.dianStatus === "approved")
  const invoiceTotal = lines.reduce((sum, l) => sum + l.subtotal, 0)
  const credited = approved.reduce((sum, n) => sum + n.amount, 0)
  const balance = Math.max(invoiceTotal - credited, 0)
  const fullyCredited = balance === 0
  // La anulación solo aplica sobre la factura completa, sin notas aprobadas antes.
  const canCancel = credited === 0

  // Lo que queda por acreditar de cada línea según las notas por ítems ya aprobadas.
  const rooms = useMemo(() => {
    const creditedByLine = new Map<number, { amount: number; quantity: number }>()
    for (const n of approved) {
      for (const l of n.lines) {
        const prev = creditedByLine.get(l.lineIndex) ?? { amount: 0, quantity: 0 }
        creditedByLine.set(l.lineIndex, {
          amount: prev.amount + l.amount,
          quantity: prev.quantity + (l.quantity ?? 0),
        })
      }
    }
    return new Map<number, LineRoom>(lines.map((l) => [l.index, lineRoom(l, creditedByLine.get(l.index))]))
    // `approved` se deriva de `notes`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, notes])

  const conceptCode = Form.useWatch("conceptCode", form)
  const isCancellation = conceptCode === CANCELLATION_CONCEPT
  const byQuantity = conceptCode === RETURN_CONCEPT
  const prefix = Form.useWatch("prefix", form) ?? MOCK_PREFIXES[0]
  const valueAmount = Form.useWatch("amount", form)

  const itemsTotal = Object.values(selections).reduce((sum, s) => sum + s.amount, 0)
  const noteAmount = mode === "items" ? itemsTotal : (valueAmount ?? 0)

  useEffect(() => {
    if (!invoice) return
    setNotes(mockCreditNotes(invoice.id, invoice.invoiceNum))
    setNextNumber(MOCK_NEXT_NUMBER)
    setMode("value")
    setSelections({})
    setConfirmOpen(false)
    form.resetFields()
    // Se reinicia solo al abrir otra factura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice?.id])

  // El motivo cambia qué se edita en las líneas:
  // - Anulación: todas las líneas completas, en el modo por ítems y sin edición.
  // - Devolución: cantidades. Los demás: valores. Al cambiar, lo marcado vuelve a "todo".
  const previousConcept = useRef<string | undefined>(undefined)
  useEffect(() => {
    const previous = previousConcept.current
    previousConcept.current = conceptCode
    if (previous === conceptCode) return

    if (isCancellation) {
      setMode("items")
      setSelections(
        Object.fromEntries(lines.map((l) => [l.index, fullSelection(rooms.get(l.index)!, false, l.unitPrice)])),
      )
      return
    }
    if (previous === CANCELLATION_CONCEPT) {
      setSelections({})
      return
    }
    setSelections((prev) =>
      Object.fromEntries(
        Object.keys(prev).map((key) => {
          const line = lines[Number(key)]
          return [key, fullSelection(rooms.get(line.index)!, byQuantity, line.unitPrice)]
        }),
      ),
    )
  }, [conceptCode, isCancellation, byQuantity, lines, rooms])

  const requestEmit = async () => {
    try {
      await form.validateFields()
    } catch {
      return // Los errores quedan marcados en el formulario.
    }
    if (mode === "items") {
      const chosen = Object.values(selections)
      if (chosen.length === 0) return void messageApi.warning("Seleccione al menos un ítem de la factura")
      if (chosen.some((s) => s.amount <= 0))
        return void messageApi.warning(
          byQuantity ? "Hay ítems marcados sin unidades a devolver" : "Hay ítems marcados con valor en cero",
        )
      if (itemsTotal > balance)
        return void messageApi.warning(`El total supera el saldo de la factura (${formatCOP(balance)})`)
    }
    setConfirmOpen(true)
  }

  // VISTA PREVIA: simula la emisión y agrega la nota solo en pantalla.
  const emit = () => {
    const values = form.getFieldsValue()
    const noteLines =
      mode === "items"
        ? Object.entries(selections).map(([key, s]) => {
            const line = lines[Number(key)]
            return {
              lineIndex: line.index,
              code: line.code,
              description: line.description,
              quantity: s.quantity,
              amount: s.amount,
            }
          })
        : []
    const number = nextNumber
    setConfirmOpen(false)
    setEmitting(true)
    window.setTimeout(() => {
      setNotes((prev) => [
        {
          id: Date.now(),
          prefix: values.prefix,
          number,
          issuedAt: values.issueDate.format("YYYY-MM-DDTHH:mm:ss"),
          conceptCode: values.conceptCode,
          mode,
          amount: noteAmount,
          note: values.note?.trim() || null,
          dianStatus: "approved",
          lines: noteLines,
        },
        ...prev,
      ])
      setNextNumber((n) => n + 1)
      setEmitting(false)
      setSelections({})
      setMode("value")
      form.resetFields()
      messageApi.success(`Nota crédito ${values.prefix}${number} emitida (vista previa, no se envió a la DIAN)`)
    }, 900)
  }

  const notAvailableYet = () => messageApi.info("Disponible cuando se conecte el backend de notas crédito")

  const columns: ColumnsType<CreditNote> = [
    {
      title: "Nota",
      key: "number",
      width: 150,
      render: (_, n) => (
        <span className={cellStyles.stack}>
          <span className={`${cellStyles.personName} ${cellStyles.tabular}`}>
            {n.prefix}
            {n.number}
          </span>
          <span className={cellStyles.personDetail}>{formatDateTime(n.issuedAt)}</span>
        </span>
      ),
    },
    {
      title: "Motivo",
      key: "concept",
      render: (_, n) => (
        <span className={cellStyles.stack}>
          <span className={styles.conceptCell}>{conceptLabel(n.conceptCode)}</span>
          {n.note && (
            <Tooltip title={n.note}>
              <span className={`${cellStyles.personDetail} ${styles.noteCell}`}>{n.note}</span>
            </Tooltip>
          )}
        </span>
      ),
    },
    {
      title: "Tipo",
      key: "mode",
      width: 100,
      render: (_, n) =>
        n.mode === "items" ? (
          <span className={styles.modeCell}>
            {n.lines.length} {n.lines.length === 1 ? "ítem" : "ítems"}
          </span>
        ) : (
          <span className={cellStyles.personDetail}>Por valor</span>
        ),
    },
    {
      title: "DIAN",
      key: "dian",
      width: 120,
      render: (_, n) => {
        const s = DIAN_STATUS[n.dianStatus]
        return (
          <Tag color={s.color} icon={s.icon} style={{ marginInlineEnd: 0 }}>
            {s.label}
          </Tag>
        )
      },
    },
    {
      title: "Valor",
      key: "amount",
      width: 130,
      align: "right",
      render: (_, n) => <span className={cellStyles.tabular}>{formatCOP(n.amount)}</span>,
    },
    {
      title: <span className="visually-hidden">Documentos</span>,
      key: "docs",
      width: 84,
      align: "right",
      render: (_, n) => (
        <span className={cellStyles.actions} style={{ opacity: 1 }}>
          <Tooltip title="Ver PDF">
            <Button
              type="text"
              icon={<FilePdfOutlined />}
              aria-label={`Ver PDF de la nota ${n.prefix}${n.number}`}
              onClick={notAvailableYet}
            />
          </Tooltip>
          <Tooltip title="Descargar JSON enviado">
            <Button
              type="text"
              icon={<CodeOutlined />}
              aria-label={`Descargar JSON de la nota ${n.prefix}${n.number}`}
              onClick={notAvailableYet}
            />
          </Tooltip>
        </span>
      ),
    },
  ]

  const conceptOptions = useMemo(
    () =>
      CREDIT_NOTE_CONCEPTS.map((c) => {
        const disabled = c.code === CANCELLATION_CONCEPT && !canCancel
        return {
          value: c.code,
          disabled,
          label: (
            <span className={styles.conceptOption}>
              <span className={styles.conceptCode}>{c.code}</span>
              <span>{c.label}</span>
              {disabled && <span className={styles.conceptHint}>La factura ya tiene notas</span>}
            </span>
          ),
        }
      }),
    [canCancel],
  )

  const isItems = mode === "items"

  return (
    <ConfigProvider theme={{ token: { zIndexPopupBase: POPUP_Z_INDEX_BASE } }}>
      {contextHolder}
      <Modal
        open={!!invoice}
        onClose={onClose}
        size={isItems ? "xl" : "lg"}
        title={current ? `Nota crédito · Factura ${current.invoiceNum}` : ""}
        footer={
          <div className={styles.footer}>
            <span className={styles.previewNote}>Vista previa con datos de ejemplo</span>
            <Space>
              <Button onClick={onClose} disabled={emitting}>
                Cerrar
              </Button>
              <Popconfirm
                open={confirmOpen}
                onOpenChange={(open) => !open && setConfirmOpen(false)}
                title="¿Emitir la nota crédito?"
                description={
                  <span className={styles.confirmText}>
                    Se enviará a la DIAN la nota {prefix}
                    {nextNumber} por {formatCOP(noteAmount)}
                    {isItems && ` (${Object.keys(selections).length} ítems)`}. Una vez aprobada no se puede
                    deshacer.
                  </span>
                }
                okText="Emitir"
                cancelText="Revisar"
                onConfirm={emit}
                placement="topRight"
              >
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  onClick={requestEmit}
                  loading={emitting}
                  disabled={fullyCredited}
                >
                  Emitir nota crédito
                </Button>
              </Popconfirm>
            </Space>
          </div>
        }
      >
        {current && (
          <div className={styles.body}>
            <dl className={styles.summary}>
              <div className={styles.fact}>
                <dt>Factura</dt>
                <dd className={cellStyles.tabular}>{current.invoiceNum}</dd>
                <dd className={styles.factDetail}>{formatDateTime(current.createdAt)}</dd>
              </div>
              <div className={styles.fact}>
                <dt>Paciente</dt>
                <dd className={styles.factEllipsis} title={formatPersonName(current.patientName)}>
                  {formatPersonName(current.patientName)}
                </dd>
                <dd className={styles.factDetail}>{formatDocument(null, current.patientDocument) || "—"}</dd>
              </div>
              <div className={styles.fact}>
                <dt>Valor factura</dt>
                <dd className={cellStyles.tabular}>{formatCOP(invoiceTotal)}</dd>
                <dd className={styles.factDetail}>Acreditado {formatCOP(credited)}</dd>
              </div>
              <div className={`${styles.fact} ${styles.factBalance}`}>
                <dt>Saldo por acreditar</dt>
                <dd className={cellStyles.tabular}>{formatCOP(balance)}</dd>
              </div>
            </dl>

            <section aria-labelledby="credit-note-form-title">
              <div className={styles.sectionHead}>
                <h3 id="credit-note-form-title" className={styles.sectionTitle}>
                  Nueva nota crédito
                </h3>
                {!fullyCredited && (
                  <Tooltip title={isCancellation ? "La anulación siempre acredita todos los ítems" : undefined}>
                    <Segmented<CreditNoteMode>
                      value={mode}
                      onChange={setMode}
                      disabled={isCancellation}
                      options={[
                        { value: "value", label: "Por valor", icon: <DollarOutlined /> },
                        { value: "items", label: "Por ítems", icon: <UnorderedListOutlined /> },
                      ]}
                      aria-label="Cómo acreditar"
                    />
                  </Tooltip>
                )}
              </div>

              {fullyCredited ? (
                <Alert
                  type="info"
                  showIcon
                  title="La factura ya fue acreditada en su totalidad"
                  description="No queda saldo para emitir otra nota crédito."
                />
              ) : (
                <>
                  <p className={styles.modeHint}>
                    {isCancellation
                      ? "La anulación acredita la factura completa: se envían todas sus líneas por su valor total."
                      : MODE_HINT[mode]}
                  </p>
                  <Form<CreditNoteFormValues>
                    form={form}
                    layout="vertical"
                    requiredMark
                    initialValues={{
                      prefix: MOCK_PREFIXES[0],
                      issueDate: dayjs(),
                      amount: null,
                    }}
                    className={styles.form}
                  >
                    <Row gutter={16}>
                      <Col xs={12} sm={isItems ? 4 : 6}>
                        <Form.Item
                          name="prefix"
                          label="Prefijo"
                          rules={[{ required: true, message: "Seleccione el prefijo" }]}
                        >
                          <Select options={MOCK_PREFIXES.map((p) => ({ value: p, label: p }))} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={isItems ? 4 : 6}>
                        <Form.Item label="Número">
                          <Input
                            value={`${prefix}${nextNumber}`}
                            readOnly
                            tabIndex={-1}
                            className={styles.readonly}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={isItems ? 6 : 12}>
                        <Form.Item
                          name="issueDate"
                          label="Fecha de la nota"
                          rules={[{ required: true, message: "Seleccione la fecha" }]}
                        >
                          <DatePicker
                            format="DD/MM/YYYY"
                            style={{ width: "100%" }}
                            allowClear={false}
                            // No puede ser posterior a hoy ni anterior a la factura.
                            disabledDate={(d) =>
                              d.isAfter(dayjs(), "day") || d.isBefore(dayjs(current.createdAt), "day")
                            }
                          />
                        </Form.Item>
                      </Col>

                      <Col xs={24} sm={isItems ? 10 : 24}>
                        <Form.Item
                          name="conceptCode"
                          label="Motivo de la nota"
                          rules={[{ required: true, message: "Seleccione el motivo" }]}
                          extra={
                            isItems && byQuantity
                              ? "Devolución: indique las unidades devueltas de cada ítem."
                              : undefined
                          }
                        >
                          <Select placeholder="Seleccione el motivo DIAN" options={conceptOptions} />
                        </Form.Item>
                      </Col>

                      {isItems ? (
                        <Col span={24}>
                          <div className={styles.itemsBlock}>
                            <CreditNoteItems
                              lines={lines}
                              rooms={rooms}
                              selections={selections}
                              onChange={setSelections}
                              byQuantity={byQuantity}
                              locked={isCancellation}
                              balance={balance}
                            />
                          </div>
                        </Col>
                      ) : (
                        <Col xs={24} sm={12}>
                          <Form.Item
                            name="amount"
                            label="Valor a acreditar"
                            extra={`Máximo ${formatCOP(balance)}`}
                            rules={[
                              { required: true, message: "Ingrese el valor" },
                              {
                                validator: (_, v: number | null) =>
                                  v === null || v === undefined || (v > 0 && v <= balance)
                                    ? Promise.resolve()
                                    : Promise.reject(
                                        new Error(
                                          v <= 0
                                            ? "El valor debe ser mayor a cero"
                                            : `No puede superar el saldo de ${formatCOP(balance)}`,
                                        ),
                                      ),
                              },
                            ]}
                          >
                            <InputNumber<number>
                              style={{ width: "100%" }}
                              min={0}
                              precision={0}
                              placeholder="$ 0"
                              className={cellStyles.tabular}
                              {...copInput}
                            />
                          </Form.Item>
                        </Col>
                      )}

                      <Col span={24}>
                        <Form.Item name="note" label="Nota" style={{ marginBottom: 0 }}>
                          <Input.TextArea
                            rows={2}
                            maxLength={500}
                            showCount
                            placeholder="Detalle que verá la EPS en la nota crédito (opcional)"
                          />
                        </Form.Item>
                      </Col>
                    </Row>
                  </Form>
                </>
              )}
            </section>

            <section aria-labelledby="credit-note-history-title">
              <h3 id="credit-note-history-title" className={styles.sectionTitle}>
                Notas crédito de esta factura
                {notes.length > 0 && <span className={styles.sectionCount}>{notes.length}</span>}
              </h3>
              <Table<CreditNote>
                className={styles.history}
                size="small"
                rowKey="id"
                columns={columns}
                dataSource={notes}
                pagination={false}
                scroll={{ x: 720 }}
                expandable={{
                  rowExpandable: (n) => n.mode === "items",
                  expandedRowRender: (n) => (
                    <ul className={styles.noteLines}>
                      {n.lines.map((l) => (
                        <li key={l.lineIndex}>
                          <span className={styles.noteLineName}>
                            <span className={styles.noteLineCode}>{l.code}</span> {l.description}
                          </span>
                          <span className={styles.noteLineFigures}>
                            {l.quantity !== null && <span>{qty.format(l.quantity)} und.</span>}
                            <strong>{formatCOP(l.amount)}</strong>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ),
                }}
                locale={{
                  emptyText: <span className={styles.empty}>Esta factura aún no tiene notas crédito.</span>,
                }}
                summary={() =>
                  notes.length > 0 ? (
                    <Table.Summary.Row className={styles.totalRow}>
                      <Table.Summary.Cell index={0} colSpan={5} align="right">
                        Total acreditado
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={5} align="right">
                        <span className={cellStyles.tabular}>{formatCOP(credited)}</span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={6} />
                    </Table.Summary.Row>
                  ) : null
                }
              />
            </section>
          </div>
        )}
      </Modal>
    </ConfigProvider>
  )
}
