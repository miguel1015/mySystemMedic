import { createBackendProxy } from "../../backendProxy"

// Proxy del módulo de Odontología hacia MediNexus (/api/dentistry/...): agenda, atenciones,
// odontograma, planes de tratamiento, caja, facturación y reportes.
const proxy = createBackendProxy("/api/dentistry", {
  forbiddenMessage: "No tiene permiso para realizar esta operación de odontología.",
})

export const GET = proxy.GET
export const POST = proxy.POST
export const PUT = proxy.PUT
export const DELETE = proxy.DELETE
