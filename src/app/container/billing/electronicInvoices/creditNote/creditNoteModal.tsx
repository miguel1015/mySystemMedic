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
  FilePdfOutlined,
  SendOutlined,
} from "@ant-design/icons"
import {
  Alert,
  Button,
  Checkbox,
  Col,
  ConfigProvider,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  message,
} from "antd"
import type { ColumnsType } from "antd/es/table"
import dayjs from "dayjs"
import { useEffect, useMemo, useState } from "react"
import { MOCK_NEXT_NUMBER, MOCK_PREFIXES, mockCreditNotes, mockInvoiceTotal } from "./creditNoteMock"
import styles from "./creditNoteModal.module.scss"
import {
  CANCELLATION_CONCEPT,
  CREDIT_NOTE_CONCEPTS,
  conceptLabel,
  type CreditNote,
  type CreditNoteDianStatus,
  type CreditNoteFormValues,
} from "./types"

// El modal del sistema está en z-index 1055 y los desplegables de antd en 1050: sin esto
// los selects, el calendario y la confirmación se abren detrás del modal.
const POPUP_Z_INDEX_BASE = 1100

const DIAN_STATUS: Record<CreditNoteDianStatus, { color: string; label: string; icon: React.ReactNode }> = {
  approved: { color: "success", label: "Aprobada", icon: <CheckCircleOutlined /> },
  rejected: { color: "error", label: "Rechazada", icon: <CloseCircleOutlined /> },
  pending: { color: "default", label: "En proceso", icon: <ClockCircleOutlined /> },
}

const copInput = {
  formatter: (value?: string | number) =>
    value === undefined || value === "" ? "" : `$ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, "."),
  parser: (value?: string) => Number((value ?? "").replace(/[^\d]/g, "")) || 0,
}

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

  const [notes, setNotes] = useState<CreditNote[]>([])
  const [nextNumber, setNextNumber] = useState(MOCK_NEXT_NUMBER)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [emitting, setEmitting] = useState(false)

  const invoiceTotal = current ? mockInvoiceTotal(current.id) : 0
  const credited = notes.filter((n) => n.dianStatus === "approved").reduce((sum, n) => sum + n.amount, 0)
  const balance = Math.max(invoiceTotal - credited, 0)
  const fullyCredited = balance === 0
  // La anulación solo aplica sobre la factura completa, sin notas aprobadas antes.
  const canCancel = credited === 0

  const conceptCode = Form.useWatch("conceptCode", form)
  const isCancellation = conceptCode === CANCELLATION_CONCEPT

  useEffect(() => {
    if (!invoice) return
    setNotes(mockCreditNotes(invoice.id, invoice.invoiceNum))
    setNextNumber(MOCK_NEXT_NUMBER)
    setConfirmOpen(false)
    form.resetFields()
    // Se reinicia solo al abrir otra factura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice?.id])

  // Anulación: el valor es el total de la factura y no se edita.
  useEffect(() => {
    if (isCancellation) form.setFieldValue("amount", invoiceTotal)
  }, [isCancellation, invoiceTotal, form])

  const prefix = Form.useWatch("prefix", form) ?? MOCK_PREFIXES[0]
  const amount = Form.useWatch("amount", form)

  const requestEmit = async () => {
    try {
      await form.validateFields()
      setConfirmOpen(true)
    } catch {
      // Los errores quedan marcados en el formulario.
    }
  }

  // VISTA PREVIA: simula la emisión y agrega la nota solo en pantalla.
  const emit = () => {
    const values = form.getFieldsValue()
    setConfirmOpen(false)
    setEmitting(true)
    window.setTimeout(() => {
      setNotes((prev) => [
        {
          id: Date.now(),
          prefix: values.prefix,
          number: nextNumber,
          issuedAt: values.issueDate.format("YYYY-MM-DDTHH:mm:ss"),
          conceptCode: values.conceptCode,
          amount: values.amount ?? 0,
          note: values.note?.trim() || null,
          dianStatus: "approved",
        },
        ...prev,
      ])
      setNextNumber((n) => n + 1)
      setEmitting(false)
      form.resetFields()
      messageApi.success(`Nota crédito ${values.prefix}${nextNumber} emitida (vista previa, no se envió a la DIAN)`)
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

  return (
    <ConfigProvider theme={{ token: { zIndexPopupBase: POPUP_Z_INDEX_BASE } }}>
      {contextHolder}
      <Modal
        open={!!invoice}
        onClose={onClose}
        size="lg"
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
                    {nextNumber} por {formatCOP(amount ?? 0)}. Una vez aprobada no se puede deshacer.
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
              <h3 id="credit-note-form-title" className={styles.sectionTitle}>
                Nueva nota crédito
              </h3>

              {fullyCredited ? (
                <Alert
                  type="info"
                  showIcon
                  title="La factura ya fue acreditada en su totalidad"
                  description="No queda saldo para emitir otra nota crédito."
                />
              ) : (
                <Form<CreditNoteFormValues>
                  form={form}
                  layout="vertical"
                  requiredMark
                  initialValues={{
                    prefix: MOCK_PREFIXES[0],
                    issueDate: dayjs(),
                    amount: null,
                    singleValue: false,
                  }}
                  className={styles.form}
                >
                  <Row gutter={16}>
                    <Col xs={12} sm={6}>
                      <Form.Item name="prefix" label="Prefijo" rules={[{ required: true, message: "Seleccione el prefijo" }]}>
                        <Select options={MOCK_PREFIXES.map((p) => ({ value: p, label: p }))} />
                      </Form.Item>
                    </Col>
                    <Col xs={12} sm={6}>
                      <Form.Item label="Número">
                        <Input value={`${prefix}${nextNumber}`} readOnly tabIndex={-1} className={styles.readonly} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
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

                    <Col span={24}>
                      <Form.Item
                        name="conceptCode"
                        label="Motivo de la nota"
                        rules={[{ required: true, message: "Seleccione el motivo" }]}
                      >
                        <Select placeholder="Seleccione el motivo DIAN" options={conceptOptions} />
                      </Form.Item>
                    </Col>

                    <Col xs={24} sm={12}>
                      <Form.Item
                        name="amount"
                        label="Valor a acreditar"
                        extra={
                          isCancellation
                            ? "La anulación acredita el valor total de la factura."
                            : `Máximo ${formatCOP(balance)}`
                        }
                        rules={[
                          { required: true, message: "Ingrese el valor" },
                          {
                            validator: (_, v: number | null) =>
                              v === null || v === undefined || (v > 0 && v <= balance)
                                ? Promise.resolve()
                                : Promise.reject(
                                    new Error(
                                      v <= 0 ? "El valor debe ser mayor a cero" : `No puede superar el saldo de ${formatCOP(balance)}`,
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
                          disabled={isCancellation}
                          className={cellStyles.tabular}
                          {...copInput}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                      <Form.Item name="singleValue" valuePropName="checked" label=" " className={styles.checkItem}>
                        <Checkbox>
                          <span className={styles.checkLabel}>Valor único, sin desglosar por servicio</span>
                          <span className={styles.checkHelp}>Omite el tope por valor de cada línea de la factura.</span>
                        </Checkbox>
                      </Form.Item>
                    </Col>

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
                scroll={{ x: 600 }}
                locale={{ emptyText: <span className={styles.empty}>Esta factura aún no tiene notas crédito.</span> }}
                summary={() =>
                  notes.length > 0 ? (
                    <Table.Summary.Row className={styles.totalRow}>
                      <Table.Summary.Cell index={0} colSpan={3} align="right">
                        Total acreditado
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={3} align="right">
                        <span className={cellStyles.tabular}>{formatCOP(credited)}</span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={4} />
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
