"use client"

import type {
  RadicacionError,
  RadicacionFactura,
  RadicacionGenerarResponse,
  RadicacionOrigenError,
} from "@/core/interfaces/care/radicacion"
import { formatPersonName } from "@/core/utils/displayText"
import { CloseOutlined, ExportOutlined } from "@ant-design/icons"
import { Alert, Button, Collapse } from "antd"
import styles from "./flatFiles.module.scss"

interface Props {
  result: RadicacionGenerarResponse
  facturas: RadicacionFactura[]
  onClose: () => void
}

const ORIGEN_LABEL: Record<RadicacionOrigenError, string> = {
  FURIPS: "Corregir en FURIPS",
  PACIENTE: "Corregir en Pacientes",
  IPS: "Corregir en Datos IPS",
}

// Dónde se corrige cada dato. Se abre en otra pestaña para no perder la selección.
const correctionHref = (origen: RadicacionOrigenError, admissionId: number, documento?: string) => {
  switch (origen) {
    case "FURIPS":
      return `/billing/furips?admissionId=${admissionId}`
    case "PACIENTE":
      return documento ? `/care/patients?q=${encodeURIComponent(documento)}` : "/care/patients"
    case "IPS":
      return "/parameterization/ipsData"
  }
}

// Errores que impidieron generar los archivos, agrupados por factura y por dónde se corrigen.
export default function ValidationPanel({ result, facturas, onClose }: Props) {
  const totalFacturas = result.erroresFacturas.length
  const documentoDe = (facturaId: number) => facturas.find((f) => f.id === facturaId)?.pacienteDocumento

  return (
    <section className={styles.validation} aria-labelledby="radicacion-validacion">
      <Alert
        type="error"
        showIcon
        title={
          <span id="radicacion-validacion">
            No se generaron los archivos: hay datos por corregir
          </span>
        }
        description={
          totalFacturas > 0
            ? `${totalFacturas} de ${result.cantidadFacturas} ${
                result.cantidadFacturas === 1 ? "factura tiene" : "facturas tienen"
              } errores. Corríjalos y vuelva a generar, o quite esas facturas de la selección.`
            : "Corrija los datos de la institución y vuelva a generar."
        }
        action={
          <Button size="small" type="text" icon={<CloseOutlined />} onClick={onClose} aria-label="Cerrar" />
        }
      />

      {result.erroresGenerales.length > 0 && (
        <div className={styles.validationGroup}>
          <h3 className={styles.validationTitle}>Datos de la institución</h3>
          <ErrorList errores={result.erroresGenerales} hrefFor={(e) => correctionHref(e.origen, 0)} />
        </div>
      )}

      {totalFacturas > 0 && (
        <Collapse
          size="small"
          defaultActiveKey={totalFacturas <= 3 ? result.erroresFacturas.map((f) => f.facturaId) : []}
          items={result.erroresFacturas.map((f) => ({
            key: f.facturaId,
            label: (
              <span className={styles.validationInvoice}>
                <strong>{f.numeroFactura}</strong>
                <span>{formatPersonName(f.pacienteNombre)}</span>
                <span className={styles.validationCount}>
                  {f.errores.length} {f.errores.length === 1 ? "error" : "errores"}
                </span>
              </span>
            ),
            children: (
              <ErrorList
                errores={f.errores}
                hrefFor={(e) => correctionHref(e.origen, f.admissionId, documentoDe(f.facturaId))}
              />
            ),
          }))}
        />
      )}
    </section>
  )
}

// Agrupa los errores por origen: un solo botón "Corregir" por lugar.
function ErrorList({
  errores,
  hrefFor,
}: {
  errores: RadicacionError[]
  hrefFor: (error: RadicacionError) => string
}) {
  const origenes = [...new Set(errores.map((e) => e.origen))]

  return (
    <div className={styles.validationOrigins}>
      {origenes.map((origen) => {
        const delOrigen = errores.filter((e) => e.origen === origen)
        return (
          <div key={origen} className={styles.validationOrigin}>
            <ul className={styles.validationList}>
              {delOrigen.map((e, i) => (
                <li key={`${e.campo}-${i}`}>
                  {e.mensaje} <code className={styles.validationField}>{e.campo}</code>
                </li>
              ))}
            </ul>
            <Button
              size="small"
              icon={<ExportOutlined />}
              href={hrefFor(delOrigen[0])}
              target="_blank"
              rel="noopener noreferrer"
            >
              {ORIGEN_LABEL[origen]}
            </Button>
          </div>
        )
      })}
    </div>
  )
}
