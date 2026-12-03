// Radicación: facturas de una aseguradora (entidad contratante) y un contrato (convenio)
// en un rango de fechas, y los planos FURIPS (Excel y JSON) que se generan con ellas.

export interface RadicacionAseguradora {
  id: number
  nombre: string
  nit: string
}

export interface RadicacionContrato {
  id: number
  numero: string
  nombre: string
  // YYYY-MM-DD
  fechaInicio: string
  fechaFin: string
}

export interface RadicacionFiltro {
  insurerId: number
  contractId: number
  // YYYY-MM-DD, ambas incluidas
  desde: string
  hasta: string
}

export interface RadicacionFactura {
  id: number
  admissionId: number
  numeroFactura: string
  fecha: string
  // Null si no se pudo leer el total de la factura emitida.
  valor: number | null
  pacienteTipoDocumento: string | null
  pacienteDocumento: string
  pacienteNombre: string
  aseguradora: string
  contrato: string
  tieneFurips: boolean
  tieneNotaCredito: boolean
}

// Dónde se corrige el dato.
export type RadicacionOrigenError = "PACIENTE" | "FURIPS" | "IPS"

export interface RadicacionError {
  origen: RadicacionOrigenError
  // Nombre del campo en el plano FURIPS.
  campo: string
  mensaje: string
}

export interface RadicacionFacturaErrores {
  facturaId: number
  admissionId: number
  numeroFactura: string
  pacienteNombre: string
  errores: RadicacionError[]
}

export interface RadicacionArchivo {
  nombreArchivo: string
  tipoContenido: string
  base64: string
}

export interface RadicacionGenerarRequest extends RadicacionFiltro {
  facturaIds: number[]
  providerId: number
}

// Con errores no llega ningún archivo: o salen los dos o ninguno.
export interface RadicacionGenerarResponse {
  valido: boolean
  cantidadFacturas: number
  erroresGenerales: RadicacionError[]
  erroresFacturas: RadicacionFacturaErrores[]
  excel: RadicacionArchivo | null
  json: RadicacionArchivo | null
}
