import { ENDPOINTS } from "@/core/api/endpoints"
import type {
  RadicacionAseguradora,
  RadicacionContrato,
  RadicacionFactura,
  RadicacionFiltro,
  RadicacionGenerarRequest,
  RadicacionGenerarResponse,
} from "@/core/interfaces/care/radicacion"
import { useMutation, useQuery } from "@tanstack/react-query"
import { request } from "./useElectronicInvoiceDocuments"

// Aseguradoras activas con al menos un contrato activo.
export function useRadicacionAseguradoras() {
  return useQuery({
    queryKey: ["radicacion", "aseguradoras"],
    queryFn: () => request<RadicacionAseguradora[]>(ENDPOINTS.RADICACION.ASEGURADORAS),
    staleTime: 5 * 60 * 1000,
  })
}

// Contratos (convenios) activos de la aseguradora.
export function useRadicacionContratos(insurerId?: number | null) {
  return useQuery({
    queryKey: ["radicacion", "contratos", insurerId],
    queryFn: () => request<RadicacionContrato[]>(ENDPOINTS.RADICACION.CONTRATOS(insurerId!)),
    enabled: !!insurerId,
    staleTime: 5 * 60 * 1000,
  })
}

// Facturas que cumplen el filtro. Sin filtro (aún no se consulta) no pide nada.
export function useRadicacionFacturas(filtro: RadicacionFiltro | null) {
  return useQuery({
    queryKey: ["radicacion", "facturas", filtro],
    queryFn: () =>
      request<RadicacionFactura[]>(
        ENDPOINTS.RADICACION.FACTURAS(
          new URLSearchParams(
            Object.entries(filtro!).map(([key, value]) => [key, String(value)]),
          ).toString(),
        ),
      ),
    enabled: !!filtro,
    retry: false,
  })
}

// Valida y genera los planos FURIPS. Los errores de validación llegan con 200 en la
// respuesta (`valido: false`); un error HTTP es un problema de la petición.
export function useGenerarFurips() {
  return useMutation({
    mutationFn: (data: RadicacionGenerarRequest) =>
      request<RadicacionGenerarResponse>(ENDPOINTS.RADICACION.GENERAR_FURIPS, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }),
  })
}
