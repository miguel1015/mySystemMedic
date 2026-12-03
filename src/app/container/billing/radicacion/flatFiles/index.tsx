"use client"

import { formatCOP } from "@/components/dataTable/cells"
import { INSTITUTION_PROVIDER_ID } from "@/core/constants/institution"
import { downloadBase64File } from "@/core/hooks/care/billing/useElectronicInvoiceDocuments"
import { useGenerarFurips, useRadicacionFacturas } from "@/core/hooks/care/billing/useRadicacion"
import type {
  RadicacionArchivo,
  RadicacionFiltro,
  RadicacionGenerarResponse,
} from "@/core/interfaces/care/radicacion"
import { formatDate } from "@/core/utils/date"
import { FileZipOutlined } from "@ant-design/icons"
import { Alert, Button, Empty } from "antd"
import { useMemo, useState } from "react"
import toast from "react-hot-toast"
import FiltersForm from "./FiltersForm"
import InvoicesTable from "./InvoicesTable"
import ValidationPanel from "./ValidationPanel"
import styles from "./flatFiles.module.scss"

const download = (archivo: RadicacionArchivo) =>
  downloadBase64File(archivo.base64, archivo.nombreArchivo, archivo.tipoContenido)

// Archivos planos FURIPS: se consultan las facturas de un contrato en un periodo, se eligen
// las que se radican y se descargan el Excel y el JSON generados con esas mismas facturas.
export default function FlatFiles() {
  // El filtro de la última consulta: la generación usa este, no lo que esté escrito en el
  // formulario, para que lo generado sea exactamente lo que se ve en la tabla.
  const [filtro, setFiltro] = useState<RadicacionFiltro | null>(null)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [validation, setValidation] = useState<RadicacionGenerarResponse | null>(null)
  const facturasQuery = useRadicacionFacturas(filtro)
  const generar = useGenerarFurips()
  const facturas = useMemo(() => facturasQuery.data ?? [], [facturasQuery.data])

  const seleccionadas = useMemo(() => {
    const ids = new Set(selectedIds)
    return facturas.filter((f) => ids.has(f.id))
  }, [facturas, selectedIds])
  const valorSeleccionado = seleccionadas.reduce((total, f) => total + (f.valor ?? 0), 0)
  const sinValor = seleccionadas.filter((f) => f.valor === null).length

  const conErrores = useMemo(
    () => new Set(validation?.erroresFacturas.map((f) => f.facturaId) ?? []),
    [validation],
  )

  const handleSearch = (nuevo: RadicacionFiltro) => {
    setFiltro(nuevo)
    setSelectedIds([])
    setValidation(null)
    // La misma consulta otra vez (p. ej. después de corregir un FURIPS) debe ir al servidor.
    if (JSON.stringify(nuevo) === JSON.stringify(filtro)) facturasQuery.refetch()
  }

  const handleGenerate = () => {
    if (!filtro || seleccionadas.length === 0) return
    generar.mutate(
      {
        ...filtro,
        facturaIds: seleccionadas.map((f) => f.id),
        providerId: INSTITUTION_PROVIDER_ID,
      },
      {
        onSuccess: (result) => {
          if (!result.valido || !result.excel || !result.json) {
            setValidation(result)
            toast.error("Hay datos por corregir antes de generar los archivos")
            return
          }
          setValidation(null)
          download(result.excel)
          download(result.json)
          toast.success(
            `Se generaron los archivos con ${result.cantidadFacturas} ${
              result.cantidadFacturas === 1 ? "factura" : "facturas"
            }`,
          )
        },
        onError: (error) => toast.error(error.message || "No se pudieron generar los archivos"),
      },
    )
  }

  return (
    <div className={styles.layout}>
      <FiltersForm loading={facturasQuery.isFetching} onSearch={handleSearch} />

      {!filtro ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Elija la aseguradora, el contrato y el periodo, y consulte las facturas."
          className={styles.placeholder}
        />
      ) : facturasQuery.isError ? (
        <Alert
          type="error"
          showIcon
          title="No se pudieron consultar las facturas"
          description={facturasQuery.error.message}
          action={
            <Button size="small" onClick={() => facturasQuery.refetch()}>
              Reintentar
            </Button>
          }
        />
      ) : !facturasQuery.isFetching && facturas.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={`No hay facturas de este contrato emitidas entre el ${formatDate(filtro.desde)} y el ${formatDate(filtro.hasta)}. Pruebe con un rango de fechas más amplio.`}
          className={styles.placeholder}
        />
      ) : (
        <>
          <div className={styles.selectionBar} aria-live="polite">
            <div className={styles.selectionSummary}>
              <span>
                <strong className={styles.tabular}>{seleccionadas.length}</strong> de{" "}
                <span className={styles.tabular}>{facturas.length}</span>{" "}
                {facturas.length === 1 ? "factura seleccionada" : "facturas seleccionadas"}
              </span>
              <span className={styles.selectionTotal}>
                Total <strong className={styles.tabular}>{formatCOP(valorSeleccionado, "$ 0")}</strong>
                {sinValor > 0 && (
                  <span className={styles.selectionNote}>
                    {" "}
                    ({sinValor} sin valor disponible)
                  </span>
                )}
              </span>
            </div>
            <div className={styles.selectionActions}>
              <Button
                onClick={() => setSelectedIds(facturas.map((f) => f.id))}
                disabled={seleccionadas.length === facturas.length}
              >
                Seleccionar todas
              </Button>
              <Button onClick={() => setSelectedIds([])} disabled={seleccionadas.length === 0}>
                Quitar selección
              </Button>
              <Button
                type="primary"
                icon={<FileZipOutlined />}
                onClick={handleGenerate}
                loading={generar.isPending}
                disabled={seleccionadas.length === 0}
              >
                Generar archivo plano
              </Button>
            </div>
          </div>

          {validation && (
            <ValidationPanel result={validation} facturas={facturas} onClose={() => setValidation(null)} />
          )}

          <InvoicesTable
            facturas={facturas}
            loading={facturasQuery.isFetching}
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
            conErrores={conErrores}
          />
        </>
      )}
    </div>
  )
}
