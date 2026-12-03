type IdParam = string | number

export const CARE_ENDPOINTS = {
  ACTIVE_ADMISSIONS: {
    GET_ALL: "/api/auth/care/getAll?type=active-admissions",
  },
  ADMISSION_CATALOGS: {
    GET_ALL: "/api/auth/care/getAll?type=admission-catalogs",
    KINSHIP_TYPES: "/api/auth/care/getAll?type=kinship-types",
  },
  ADMISSION_COMPANION: {
    GET: (admissionId: IdParam) => `/api/auth/care/admissions/${admissionId}/companion`,
    SAVE: (admissionId: IdParam) => `/api/auth/care/admissions/${admissionId}/companion`,
  },
  ADMISSION_REFERRAL: {
    GET: (admissionId: IdParam) => `/api/auth/care/admissions/${admissionId}/referral`,
    SAVE: (admissionId: IdParam) => `/api/auth/care/admissions/${admissionId}/referral`,
  },
  ADMISSIONS: {
    GET_ALL: "/api/auth/care/admissions",
    CREATE: "/api/auth/care/admissions",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/admissions/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/admissions/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/admissions/${id}`,
    SEARCH: (params: string) => `/api/auth/care/admissions/search?${params}`,
    HISTORY_PATIENTS: (params: string) =>
      `/api/auth/care/admissions/history/patients?${params}`,
    HISTORY_BY_PATIENT: (patientId: IdParam) =>
      `/api/auth/care/admissions/history/patients/${patientId}`,
    SUMMARY: (id: IdParam) => `/api/auth/care/admissions/${id}/summary`,
    RIPS_SOURCES: (id: IdParam, providerId: IdParam) =>
      `/api/auth/care/admissions/${id}/rips-sources?providerId=${providerId}`,
  },
  TRIAGE: {
    GET_ALL: "/api/auth/care/triage",
    CREATE: "/api/auth/care/triage",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/triage/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/triage/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/triage/${id}`,
  },
  PATIENTS: {
    GET_ALL: "/api/auth/care/patients",
    CREATE: "/api/auth/care/patients",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/patients/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/patients/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/patients/${id}`,
    BY_DOCUMENT: (doc: string) =>
      `/api/auth/care/patients/by-document/${encodeURIComponent(doc)}`,
  },
  PATIENT_CATALOGS: {
    SEXES: "/api/auth/care/getAll?type=sexes",
    DISABILITIES: "/api/auth/care/getAll?type=disabilities",
    ZONES: "/api/auth/care/getAll?type=zones",
    BLOOD_GROUPS: "/api/auth/care/getAll?type=blood-groups",
    RH_FACTORS: "/api/auth/care/getAll?type=rh-factors",
    MARITAL_STATUSES: "/api/auth/care/getAll?type=marital-statuses",
  },
  CIE10: {
    SEARCH: "/api/auth/care/cie10",
  },
  HCINICIAL: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/hci-inicial/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/hci-inicial",
    UPDATE: (id: IdParam) => `/api/auth/care/hci-inicial/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/hci-inicial/${id}`,
  },
  SUBJETIVO_HCINICIAL: {
    CREATE: "/api/auth/care/subjetivo-hcinicial",
    UPDATE: (id: IdParam) => `/api/auth/care/subjetivo-hcinicial/${id}`,
  },
  OBJETIVO_HCINICIAL: {
    CREATE: "/api/auth/care/objetivo-hcinicial",
    UPDATE: (id: IdParam) => `/api/auth/care/objetivo-hcinicial/${id}`,
  },
  SIGNOS_VITALES_HCINICIAL: {
    CREATE: "/api/auth/care/signos-vitales-hcinicial",
    UPDATE: (id: IdParam) => `/api/auth/care/signos-vitales-hcinicial/${id}`,
  },
  ANALISIS_DIAGNOSTICOS_PLAN_HCINICIAL: {
    CREATE: "/api/auth/care/analisis-diagnosticos-plan-hcinicial",
    UPDATE: (id: IdParam) =>
      `/api/auth/care/analisis-diagnosticos-plan-hcinicial/${id}`,
  },
  EVOLUCIONES: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/evoluciones/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/evoluciones",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/evoluciones/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/evoluciones/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/evoluciones/${id}`,
  },
  EVOLUCION_ESPECIALISTAS: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/evolucion-especialistas/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/evolucion-especialistas",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/evolucion-especialistas/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/evolucion-especialistas/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/evolucion-especialistas/${id}`,
  },
  ESPECIALIDADES: {
    GET_ALL: "/api/auth/care/especialidades",
  },
  CLINICAL_HISTORY: {
    SEARCH: (params: string) => `/api/auth/care/clinical-history/search?${params}`,
    AUDITS: (admissionId: IdParam) =>
      `/api/auth/care/clinical-history/admissions/${admissionId}/audits`,
  },
  NOTAS_MEDICAS: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/notas-medicas/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/notas-medicas",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/notas-medicas/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/notas-medicas/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/notas-medicas/${id}`,
  },
  PROCEDIMIENTOS_MENORES: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/procedimientos-menores/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/procedimientos-menores",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/procedimientos-menores/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/procedimientos-menores/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/procedimientos-menores/${id}`,
  },
  PROCEDIMIENTOS_NO_QX: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/procedimientos-no-qx/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/procedimientos-no-qx",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/procedimientos-no-qx/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/procedimientos-no-qx/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/procedimientos-no-qx/${id}`,
  },
  NOTAS_ENFERMERIA: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/notas-enfermeria/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/notas-enfermeria",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/notas-enfermeria/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/notas-enfermeria/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/notas-enfermeria/${id}`,
  },
  PROCEDIMIENTOS_DIAGNOSTICOS: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/procedimientos-diagnosticos/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/procedimientos-diagnosticos",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/procedimientos-diagnosticos/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/procedimientos-diagnosticos/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/procedimientos-diagnosticos/${id}`,
  },
  ESTUDIOS_RAYOS_X: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/estudios-rayos-x/by-admission/${admissionId}`,
    ORDENES_PENDIENTES: (admissionId: IdParam) =>
      `/api/auth/care/estudios-rayos-x/ordenes-pendientes/${admissionId}`,
    CREATE: "/api/auth/care/estudios-rayos-x",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/estudios-rayos-x/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/estudios-rayos-x/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/estudios-rayos-x/${id}`,
  },
  RESULTADOS_LABORATORIO: {
    CATALOGO: (admissionId: IdParam) =>
      `/api/auth/care/resultados-laboratorio/catalogo?admissionId=${admissionId}`,
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/resultados-laboratorio/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/resultados-laboratorio",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/resultados-laboratorio/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/resultados-laboratorio/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/resultados-laboratorio/${id}`,
    EXCEL: (id: IdParam, providerId: IdParam) =>
      `/api/auth/care/resultados-laboratorio/${id}/excel?providerId=${providerId}`,
    PLANTILLA: (admissionId: IdParam, codigo: string, providerId: IdParam) =>
      `/api/auth/care/resultados-laboratorio/plantilla?admissionId=${admissionId}&codigo=${encodeURIComponent(codigo)}&providerId=${providerId}`,
    IMPORTAR: (admissionId: IdParam) =>
      `/api/auth/care/resultados-laboratorio/importar?admissionId=${admissionId}`,
  },
  FURIPS: {
    CREATE: "/api/auth/care/furips",
    UPDATE: (id: IdParam) => `/api/auth/care/furips/${id}`,
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/furips/by-admission/${admissionId}`,
    SEARCH: (params: string) => `/api/auth/care/furips/search?${params}`,
    DATOS_SISTEMA: (admissionId: IdParam, providerId: IdParam) =>
      `/api/auth/care/furips/datos-sistema/${admissionId}?providerId=${providerId}`,
  },
  RADICACION: {
    ASEGURADORAS: "/api/auth/care/radicacion/aseguradoras",
    CONTRATOS: (insurerId: IdParam) => `/api/auth/care/radicacion/aseguradoras/${insurerId}/contratos`,
    FACTURAS: (params: string) => `/api/auth/care/radicacion/facturas?${params}`,
    GENERAR_FURIPS: "/api/auth/care/radicacion/furips",
  },
  RECORDS_ANESTESIA: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/records-anestesia/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/records-anestesia",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/records-anestesia/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/records-anestesia/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/records-anestesia/${id}`,
  },
  HOJAS_GASTOS: {
    ASISTENCIALES: "/api/auth/care/hojas-gastos/asistenciales",
    CONCEPTOS: "/api/auth/care/hojas-gastos/conceptos",
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/hojas-gastos/by-admission/${admissionId}`,
    SAVE_BATCH: "/api/auth/care/hojas-gastos/batch",
    UPDATE_CANTIDAD: (id: IdParam) => `/api/auth/care/hojas-gastos/${id}/cantidad`,
    DELETE: (id: IdParam) => `/api/auth/care/hojas-gastos/${id}`,
  },
  ORDENES_MEDICAS: {
    ASISTENCIALES: "/api/auth/care/ordenes-medicas/asistenciales",
    CONCEPTOS: "/api/auth/care/ordenes-medicas/conceptos",
    VIAS: "/api/auth/care/ordenes-medicas/vias",
    UNIDADES: "/api/auth/care/ordenes-medicas/unidades",
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/ordenes-medicas/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/ordenes-medicas",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/ordenes-medicas/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/ordenes-medicas/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/ordenes-medicas/${id}`,
    SUSPENDER_ITEM: (itemId: IdParam) => `/api/auth/care/ordenes-medicas/items/${itemId}/suspender`,
  },
  MEDICAMENTOS_POS: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/medicamentos-pos/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/medicamentos-pos",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/medicamentos-pos/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/medicamentos-pos/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/medicamentos-pos/${id}`,
  },
  APLICACIONES_ORDENES: {
    PROFESIONALES: "/api/auth/care/aplicaciones-ordenes/profesionales",
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/aplicaciones-ordenes/by-admission/${admissionId}`,
    GET_ITEM: (itemId: IdParam) => `/api/auth/care/aplicaciones-ordenes/item/${itemId}`,
    CREATE: "/api/auth/care/aplicaciones-ordenes",
    UPDATE: (id: IdParam) => `/api/auth/care/aplicaciones-ordenes/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/aplicaciones-ordenes/${id}`,
  },
  DESCRIPCIONES_QUIRURGICAS: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/descripciones-quirurgicas/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/descripciones-quirurgicas",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/descripciones-quirurgicas/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/descripciones-quirurgicas/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/descripciones-quirurgicas/${id}`,
  },
  ANESTHESIA_TYPES: {
    SEARCH: "/api/auth/care/anesthesia-types",
  },
  SURGICAL_PROCEDURES: {
    SEARCH: "/api/auth/care/surgical-procedures",
  },
  DATOS_CLINICOS_EGRESO: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/datos-clinicos-egreso/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/datos-clinicos-egreso",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/datos-clinicos-egreso/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/datos-clinicos-egreso/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/datos-clinicos-egreso/${id}`,
  },
  DIAGNOSTICOS_EGRESO: {
    CREATE: "/api/auth/care/diagnosticos-egreso",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/diagnosticos-egreso/${id}`,
    UPDATE: (id: IdParam) => `/api/auth/care/diagnosticos-egreso/${id}`,
    DELETE: (id: IdParam) => `/api/auth/care/diagnosticos-egreso/${id}`,
    GET_BY_DATOS_CLINICOS_EGRESO: (datosClinicosEgresoId: IdParam) =>
      `/api/auth/care/diagnosticos-egreso/by-datos-clinicos-egreso/${datosClinicosEgresoId}`,
  },
  CONDICIONES_SALIDA: {
    GET_ALL: "/api/auth/care/condiciones-salida",
  },
  BILLING_MOVEMENTS: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/billing-movements/by-admission/${admissionId}`,
    CREATE: "/api/auth/care/billing-movements",
    UPDATE: (id: IdParam) => `/api/auth/care/billing-movements/${id}`,
    UPDATE_BATCH: "/api/auth/care/billing-movements/batch",
    DELETE: (id: IdParam) => `/api/auth/care/billing-movements/${id}`,
  },
  ELECTRONIC_INVOICE: {
    GET_BY_ADMISSION: (admissionId: IdParam) =>
      `/api/auth/care/billing-movements/by-admission/${admissionId}/electronic-invoice`,
    CREATE: (admissionId: IdParam) =>
      `/api/auth/care/billing-movements/by-admission/${admissionId}/electronic-invoice`,
    GET_ALL: "/api/auth/care/electronic-invoices",
    NEXT_NUMBER: "/api/auth/care/electronic-invoices/next-number",
    GET_BY_ID: (id: IdParam) => `/api/auth/care/electronic-invoices/${id}`,
    ATTACHED_DOCUMENT: (id: IdParam) =>
      `/api/auth/care/electronic-invoices/${id}/attached-document`,
    SEND_EMAIL: (id: IdParam) => `/api/auth/care/electronic-invoices/${id}/send-email`,
    PDF: (id: IdParam) => `/api/auth/care/electronic-invoices/${id}/pdf`,
    CREDIT_NOTES: (id: IdParam) => `/api/auth/care/electronic-invoices/${id}/credit-notes`,
    CREDIT_NOTES_ITEMS: (id: IdParam) => `/api/auth/care/electronic-invoices/${id}/credit-notes/items`,
    CREDIT_NOTE_CONCEPTS: "/api/auth/care/electronic-invoices/credit-note-concepts",
    CREDIT_NOTE_PDF: (creditNoteId: IdParam) =>
      `/api/auth/care/electronic-invoices/credit-notes/${creditNoteId}/pdf`,
    RIPS_DATA: (id: IdParam, providerId: IdParam) =>
      `/api/auth/care/electronic-invoices/${id}/rips-data?providerId=${providerId}`,
  },
}
