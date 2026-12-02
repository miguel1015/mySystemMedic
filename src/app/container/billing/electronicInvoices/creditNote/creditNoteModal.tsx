"use client"

import Modal from "@/components/modal"
import { formatCOP, formatDocument } from "@/components/dataTable/cells"
import cellStyles from "@/components/dataTable/dataTable.module.scss"
import {
  useCreateCreditNote,
  useGetCreditNotePdf,
  useGetCreditNotes,
} from "@/core/hooks/care/billing/useElectronicCreditNotes"
import type { ElectronicCreditNote, ElectronicInvoiceListItem } from "@/core/interfaces/care/billing"
import { formatDateTime } from "@/core/utils/date"
import { formatPersonName } from "@/core/utils/displayText"
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  DisconnectOutlined,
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
  Empty,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Row,
  Segmented,
  Skeleton,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  message,
} from "antd"
import type { ColumnsType } from "antd/es/table"
import dayjs from "dayjs"
import { useEffect, useState } from "react"
import styles from "./creditNoteModal.module.scss"
import type { CreditNoteMode } from "./types"

// El modal del sistema está en z-index 1055 y los desplegables de antd en 1050: sin esto
// los selects, el calendario y la confirmación se abren detrás del modal.
const POPUP_Z_INDEX_BASE = 1100

type DianStatus = "approved" | "rejected" | "notSent"

const DIAN_STATUS: Record<DianStatus, { color: string; label: string; icon: React.ReactNode }> = {
  approved: { color: "success", label: "Aprobada", icon: <CheckCircleOutlined /> },
  rejected: { color: "error", label: "Rechazada", icon: <CloseCircleOutlined /> },
  notSent: { color: "default", label: "No enviada", icon: <DisconnectOutlined /> },
}

// Sin stateDian el intento no llegó a la DIAN (falla de comunicación con Facturación Electrónica).
function dianStatus(n: ElectronicCreditNote): DianStatus {
  if (n.success) return "approved"
  return n.stateDian ? "rejected" : "notSent"
}

const copInput = {
  formatter: (value?: string | number) =>
    value === undefined || value === "" ? "" : `$ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, "."),
  parser: (value?: string) => Number((value ?? "").replace(/[^\d]/g, "")) || 0,
}

interface CreditNoteFormValues {
  amount: number | null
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

  const summaryQuery = useGetCreditNotes(invoice?.id ?? null)
  const summary = summaryQuery.data
  const createCreditNote = useCreateCreditNote()
  const emitting = createCreditNote.isPending

  const [confirmOpen, setConfirmOpen] = useState(false)
  // Nota cuyo PDF se ve en el visor, que se abre encima de este modal.
  const [pdfNote, setPdfNote] = useState<ElectronicCreditNote | null>(null)
  const pdfQuery = useGetCreditNotePdf(pdfNote?.id ?? null)

  const notes = summary?.creditNotes ?? []
  const balance = summary?.balance ?? 0
  const fullyCredited = !!summary && balance <= 0
  const nextNum =
    summary?.nextPrefix && summary.nextNumber !== null ? `${summary.nextPrefix}${summary.nextNumber}` : null
  const noteAmount = Form.useWatch("amount", form) ?? 0

  useEffect(() => {
    if (!invoice) return
    setConfirmOpen(false)
    form.resetFields()
    // Se reinicia solo al abrir otra factura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice?.id])

  const requestEmit = async () => {
    try {
      await form.validateFields()
    } catch {
      return // Los errores quedan marcados en el formulario.
    }
    if (!nextNum) return void messageApi.warning("No hay una resolución de facturación electrónica activa")
    setConfirmOpen(true)
  }

  const emit = async () => {
    if (!current) return
    setConfirmOpen(false)
    try {
      const note = await createCreditNote.mutateAsync({ invoiceId: current.id, amount: noteAmount })
      if (note.success) {
        form.resetFields()
        messageApi.success(`Nota crédito ${note.creditNoteNum} aprobada por la DIAN`)
      } else {
        messageApi.error({
          content: `Nota crédito ${note.creditNoteNum} no aprobada: ${note.errorMessage ?? "sin detalle"}`,
          duration: 8,
        })
      }
    } catch (e) {
      messageApi.error((e as Error).message || "No se pudo emitir la nota crédito")
    }
  }

  // Los dos modales escuchan Escape en el documento: con el visor abierto, Escape solo
  // debe cerrar el visor y no también la nota crédito.
  const closeCreditNote = () => {
    if (!pdfNote) onClose()
  }

  const columns: ColumnsType<ElectronicCreditNote> = [
    {
      title: "Nota",
      key: "number",
      width: 170,
      render: (_, n) => (
        <span className={cellStyles.stack}>
          <span className={`${cellStyles.personName} ${cellStyles.tabular}`}>{n.creditNoteNum}</span>
          <span className={cellStyles.personDetail}>{formatDateTime(n.createdAt)}</span>
        </span>
      ),
    },
    {
      title: "DIAN",
      key: "dian",
      render: (_, n) => {
        const s = DIAN_STATUS[dianStatus(n)]
        const tag = (
          <Tag color={s.color} icon={s.icon} style={{ marginInlineEnd: 0 }}>
            {s.label}
          </Tag>
        )
        return n.errorMessage ? <Tooltip title={n.errorMessage}>{tag}</Tooltip> : tag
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
      width: 56,
      align: "right",
      render: (_, n) =>
        n.hasPdf ? (
          <span className={cellStyles.actions} style={{ opacity: 1 }}>
            <Tooltip title="Ver PDF">
              <Button
                type="text"
                icon={<FilePdfOutlined />}
                aria-label={`Ver PDF de la nota ${n.creditNoteNum}`}
                onClick={() => setPdfNote(n)}
              />
            </Tooltip>
          </span>
        ) : null,
    },
  ]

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
            <span />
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
                    Se enviará a la DIAN la nota {nextNum} por {formatCOP(noteAmount)}. Una vez aprobada no se
                    puede deshacer.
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
                  disabled={!summary || fullyCredited}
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
            {summaryQuery.isError && (
              <Alert
                type="error"
                showIcon
                title="No se pudo cargar la información de notas crédito"
                description={(summaryQuery.error as Error).message}
              />
            )}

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
                <dd className={cellStyles.tabular}>{summary ? formatCOP(summary.invoiceAmount) : "—"}</dd>
                <dd className={styles.factDetail}>Acreditado {formatCOP(summary?.creditedAmount ?? 0)}</dd>
              </div>
              <div className={`${styles.fact} ${styles.factBalance}`}>
                <dt>Saldo por acreditar</dt>
                <dd className={cellStyles.tabular}>{summary ? formatCOP(balance) : "—"}</dd>
              </div>
            </dl>

            <section aria-labelledby="credit-note-form-title">
              <div className={styles.sectionHead}>
                <h3 id="credit-note-form-title" className={styles.sectionTitle}>
                  Nueva nota crédito
                </h3>
                {!fullyCredited && (
                  <Segmented<CreditNoteMode>
                    value="value"
                    options={[
                      { value: "value", label: "Por valor", icon: <DollarOutlined /> },
                      {
                        value: "items",
                        label: <Tooltip title="Próximamente">Por ítems</Tooltip>,
                        icon: <UnorderedListOutlined />,
                        disabled: true,
                      },
                    ]}
                    aria-label="Cómo acreditar"
                  />
                )}
              </div>

              {summaryQuery.isLoading ? (
                <Skeleton active paragraph={{ rows: 3 }} />
              ) : fullyCredited ? (
                <Alert
                  type="info"
                  showIcon
                  title="La factura ya fue acreditada en su totalidad"
                  description="No queda saldo para emitir otra nota crédito."
                />
              ) : (
                <>
                  <p className={styles.modeHint}>
                    Un solo valor sobre la factura: descuentos, rebajas o la devolución de un concepto.
                  </p>
                  <Form<CreditNoteFormValues>
                    form={form}
                    layout="vertical"
                    requiredMark
                    initialValues={{ amount: null }}
                    className={styles.form}
                    disabled={emitting}
                  >
                    <Row gutter={16}>
                      <Col xs={12} sm={6}>
                        <Form.Item label="Prefijo">
                          <Input
                            value={summary?.nextPrefix ?? "—"}
                            readOnly
                            tabIndex={-1}
                            className={styles.readonly}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={12} sm={6}>
                        <Form.Item
                          label="Número"
                          tooltip="Consecutivo compartido con las facturas. Se asigna al emitir."
                        >
                          <Input value={nextNum ?? "—"} readOnly tabIndex={-1} className={styles.readonly} />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item label="Fecha de la nota">
                          <Input
                            value={dayjs().format("DD/MM/YYYY")}
                            readOnly
                            tabIndex={-1}
                            className={styles.readonly}
                          />
                        </Form.Item>
                      </Col>

                      <Col xs={24} sm={12}>
                        <Form.Item
                          name="amount"
                          label="Valor a acreditar"
                          extra={`Máximo ${formatCOP(balance)}`}
                          style={{ marginBottom: 0 }}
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
              <Table<ElectronicCreditNote>
                className={styles.history}
                size="small"
                rowKey="id"
                columns={columns}
                dataSource={notes}
                loading={summaryQuery.isLoading}
                pagination={false}
                scroll={{ x: 520 }}
                locale={{
                  emptyText: <span className={styles.empty}>Esta factura aún no tiene notas crédito.</span>,
                }}
                summary={() =>
                  notes.length > 0 ? (
                    <Table.Summary.Row className={styles.totalRow}>
                      <Table.Summary.Cell index={0} colSpan={2} align="right">
                        Total acreditado
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={2} align="right">
                        <span className={cellStyles.tabular}>{formatCOP(summary?.creditedAmount ?? 0)}</span>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={3} />
                    </Table.Summary.Row>
                  ) : null
                }
              />
            </section>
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
