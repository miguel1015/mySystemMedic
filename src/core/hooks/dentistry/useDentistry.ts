"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { dentistryApi } from "@/core/api/dentistryApi"
import type {
  AppointmentRequest,
  AppointmentStatus,
  CashierSummary,
  ChairRequest,
  ChargeRequest,
  ConsentRequest,
  ConsentTemplateRequest,
  DentalAccount,
  DentalAppointment,
  DentalCatalogs,
  DentalCharge,
  DentalCodeOption,
  DentalConsent,
  DentalDashboard,
  DentalDocument,
  DentalFile,
  DentalImage,
  DentalInvoice,
  DentalOdontogram,
  DentalOption,
  DentalPatientDetail,
  DentalPatientDocument,
  DentalPatientFormCatalogs,
  DentalPatientInfo,
  DentalPatientRequest,
  DentalPhoto,
  PatientDocumentRequest,
  DentalPatientListItem,
  DentalPatientSummary,
  DentalPayment,
  DentalPlan,
  DentalPlanListItem,
  DentalPrescription,
  DentalProcedure,
  DentalReferral,
  DentalReport,
  DentalVisit,
  DentalVisitListItem,
  FindingRequest,
  ImageRequest,
  InvoiceRequest,
  OdontogramHistoryItem,
  OdontogramRequest,
  PaymentRequest,
  PendingChargeGroup,
  PlanRequest,
  PrescriptionRequest,
  ProcedureRequest,
  ReferralRequest,
  RipsResponse,
  ServiceRequest,
  VisitCreateRequest,
  VisitUpdateRequest,
} from "@/core/interfaces/dentistry/types"

// Todas las consultas de Odontología cuelgan de esta clave. Las operaciones clínicas tocan
// varias vistas a la vez (un procedimiento crea un cargo, marca el plan y cambia el
// odontograma), así que cada mutación invalida el módulo completo.
const ROOT = "dentistry"

function useInvalidate() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: [ROOT] })
}

function useDentalMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: fn, onSuccess: invalidate })
}

// ───────────────────────── Catálogos ─────────────────────────

export function useDentalCatalogs() {
  return useQuery({
    queryKey: [ROOT, "catalogs"],
    queryFn: () => dentistryApi.get<DentalCatalogs>("/catalogs"),
    staleTime: 5 * 60_000,
  })
}

export function useCie10Search(search: string) {
  return useQuery({
    queryKey: [ROOT, "cie10", search],
    queryFn: () => dentistryApi.get<DentalCodeOption[]>("/cie10", { search }),
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  })
}

export function useCupsSearch(search: string, enabled = true) {
  return useQuery({
    queryKey: [ROOT, "cups", search],
    queryFn: () => dentistryApi.get<DentalCodeOption[]>("/cups", { search }),
    enabled: enabled && search.trim().length >= 2,
    staleTime: 10 * 60_000,
    placeholderData: keepPreviousData,
  })
}

export const useSaveFinding = () =>
  useDentalMutation(({ id, data }: { id?: number; data: FindingRequest }) =>
    id ? dentistryApi.put(`/findings/${id}`, data) : dentistryApi.post("/findings", data),
  )

export const useSaveService = () =>
  useDentalMutation(({ id, data }: { id?: number; data: ServiceRequest }) =>
    id ? dentistryApi.put(`/services/${id}`, data) : dentistryApi.post("/services", data),
  )

export const useSaveChair = () =>
  useDentalMutation(({ id, data }: { id?: number; data: ChairRequest }) =>
    id ? dentistryApi.put(`/chairs/${id}`, data) : dentistryApi.post("/chairs", data),
  )

export const useSaveConsentTemplate = () =>
  useDentalMutation(({ id, data }: { id?: number; data: ConsentTemplateRequest }) =>
    id ? dentistryApi.put(`/consent-templates/${id}`, data) : dentistryApi.post("/consent-templates", data),
  )

// ───────────────────────── Tablero y reportes ─────────────────────────

export function useDentalDashboard(professionalId?: number | null) {
  return useQuery({
    queryKey: [ROOT, "dashboard", professionalId ?? null],
    queryFn: () => dentistryApi.get<DentalDashboard>("/dashboard", { professionalId }),
    refetchInterval: 60_000,
  })
}

export function useDentalReport(from: string, to: string) {
  return useQuery({
    queryKey: [ROOT, "report", from, to],
    queryFn: () => dentistryApi.get<DentalReport>("/reports/summary", { from, to }),
    placeholderData: keepPreviousData,
  })
}

// ───────────────────────── Pacientes ─────────────────────────

export function useDentalPatients(search: string) {
  return useQuery({
    queryKey: [ROOT, "patients", search],
    queryFn: () => dentistryApi.get<DentalPatientListItem[]>("/patients", { search }),
    placeholderData: keepPreviousData,
  })
}

export function useDentalPatient(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "patient", id],
    queryFn: () => dentistryApi.get<DentalPatientSummary>(`/patients/${id}`),
    enabled: !!id,
  })
}

export function usePatientAccount(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "account", id],
    queryFn: () => dentistryApi.get<DentalAccount>(`/patients/${id}/account`),
    enabled: !!id,
  })
}

export function usePatientOdontograms(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "odontograms", id],
    queryFn: () => dentistryApi.get<OdontogramHistoryItem[]>(`/patients/${id}/odontograms`),
    enabled: !!id,
  })
}

export function useOdontogramById(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "odontogram-by-id", id],
    queryFn: () => dentistryApi.get<DentalOdontogram>(`/odontograms/${id}`),
    enabled: !!id,
  })
}

export function usePatientProcedures(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "patient-procedures", id],
    queryFn: () => dentistryApi.get<DentalProcedure[]>(`/patients/${id}/procedures`),
    enabled: !!id,
  })
}

export function usePatientConsents(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "patient-consents", id],
    queryFn: () => dentistryApi.get<DentalConsent[]>(`/patients/${id}/consents`),
    enabled: !!id,
  })
}

export function usePatientImages(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "images", id],
    queryFn: () => dentistryApi.get<DentalImage[]>(`/patients/${id}/images`),
    enabled: !!id,
  })
}

export function useImageContent(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "image-content", id],
    queryFn: () => dentistryApi.get<DentalFile>(`/images/${id}/content`),
    enabled: !!id,
    staleTime: Infinity,
  })
}

export const useUploadImage = () =>
  useDentalMutation(({ patientId, data }: { patientId: number; data: ImageRequest }) =>
    dentistryApi.post<DentalImage>(`/patients/${patientId}/images`, data),
  )

export const useDeleteImage = () => useDentalMutation((id: number) => dentistryApi.del(`/images/${id}`))

// ───────────────────────── Registro del paciente dental ─────────────────────────

export function usePatientFormCatalogs() {
  return useQuery({
    queryKey: [ROOT, "patient-form"],
    queryFn: () => dentistryApi.get<DentalPatientFormCatalogs>("/patient-form"),
    staleTime: 30 * 60_000,
  })
}

export function useCities(stateId: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "cities", stateId],
    queryFn: () => dentistryApi.get<DentalOption[]>("/patient-form/cities", { stateId }),
    enabled: !!stateId,
    staleTime: 30 * 60_000,
  })
}

export function usePatientRecord(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "patient-record", id],
    queryFn: () => dentistryApi.get<DentalPatientDetail>(`/patients/${id}/record`),
    enabled: !!id,
  })
}

// Busca si el documento ya está registrado en Odontología (null si no existe).
export const findPatientByDocument = (documentTypeId: number, number: string) =>
  dentistryApi.get<DentalPatientInfo>("/patients/by-document", { documentTypeId, number }).catch(() => null)

export const useSavePatient = () =>
  useDentalMutation(({ id, data }: { id?: number; data: DentalPatientRequest }) =>
    id
      ? dentistryApi.put<DentalPatientDetail>(`/patients/${id}`, data)
      : dentistryApi.post<DentalPatientDetail>("/patients", data),
  )

export function usePatientPhoto(id: number | null | undefined, enabled = true) {
  return useQuery({
    queryKey: [ROOT, "patient-photo", id],
    queryFn: () => dentistryApi.get<DentalPhoto>(`/patients/${id}/photo`),
    enabled: !!id && enabled,
    staleTime: 10 * 60_000,
    retry: false,
  })
}

export const useSetPatientPhoto = () =>
  useDentalMutation(({ id, data }: { id: number; data: DentalPhoto }) => dentistryApi.put(`/patients/${id}/photo`, data))

export const useDeletePatientPhoto = () => useDentalMutation((id: number) => dentistryApi.del(`/patients/${id}/photo`))

export function usePatientDocuments(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "patient-documents", id],
    queryFn: () => dentistryApi.get<DentalPatientDocument[]>(`/patients/${id}/documents`),
    enabled: !!id,
  })
}

export const useUploadPatientDocument = () =>
  useDentalMutation(({ patientId, data }: { patientId: number; data: PatientDocumentRequest }) =>
    dentistryApi.post<DentalPatientDocument>(`/patients/${patientId}/documents`, data),
  )

export const useDeletePatientDocument = () =>
  useDentalMutation((id: number) => dentistryApi.del(`/patient-documents/${id}`))

export const fetchPatientDocument = (id: number) => dentistryApi.get<DentalFile>(`/patient-documents/${id}/content`)

// ───────────────────────── Agenda ─────────────────────────

export function useAppointments(params: {
  from: string
  to: string
  professionalId?: number | null
  chairId?: number | null
  patientId?: number | null
}) {
  return useQuery({
    queryKey: [ROOT, "appointments", params],
    queryFn: () => dentistryApi.get<DentalAppointment[]>("/appointments", params),
    placeholderData: keepPreviousData,
  })
}

export const useSaveAppointment = () =>
  useDentalMutation(({ id, data }: { id?: number; data: AppointmentRequest }) =>
    id
      ? dentistryApi.put<DentalAppointment>(`/appointments/${id}`, data)
      : dentistryApi.post<DentalAppointment>("/appointments", data),
  )

export const useAppointmentStatus = () =>
  useDentalMutation(({ id, status }: { id: number; status: AppointmentStatus }) =>
    dentistryApi.post<DentalAppointment>(`/appointments/${id}/status`, { status }),
  )

// ───────────────────────── Atenciones ─────────────────────────

export function useVisits(params: {
  from?: string
  to?: string
  status?: string | null
  professionalId?: number | null
  patientId?: number | null
}) {
  return useQuery({
    queryKey: [ROOT, "visits", params],
    queryFn: () => dentistryApi.get<DentalVisitListItem[]>("/visits", params),
    placeholderData: keepPreviousData,
  })
}

export function useVisit(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "visit", id],
    queryFn: () => dentistryApi.get<DentalVisit>(`/visits/${id}`),
    enabled: !!id,
  })
}

export const useCreateVisit = () =>
  useDentalMutation((data: VisitCreateRequest) => dentistryApi.post<DentalVisit>("/visits", data))

export const useUpdateVisit = () =>
  useDentalMutation(({ id, data }: { id: number; data: VisitUpdateRequest }) =>
    dentistryApi.put<DentalVisit>(`/visits/${id}`, data),
  )

export const useVisitAction = () =>
  useDentalMutation(({ id, action, reason }: { id: number; action: "close" | "reopen" | "cancel"; reason?: string }) =>
    dentistryApi.post<DentalVisit>(`/visits/${id}/${action}`, { reason }),
  )

export type VisitDocumentKind = "anamnesis" | "exam" | "periodontogram" | "plaque-index"

export function useVisitDocument<T>(visitId: number, kind: VisitDocumentKind) {
  return useQuery({
    queryKey: [ROOT, "document", kind, visitId],
    queryFn: () => dentistryApi.get<DentalDocument<T>>(`/visits/${visitId}/${kind}`),
  })
}

export const useSaveVisitDocument = <T>(visitId: number, kind: VisitDocumentKind) =>
  useDentalMutation((data: { data: T; notes?: string | null }) =>
    dentistryApi.put<DentalDocument<T>>(`/visits/${visitId}/${kind}`, data),
  )

export function useVisitOdontogram(visitId: number) {
  return useQuery({
    queryKey: [ROOT, "odontogram", visitId],
    queryFn: () => dentistryApi.get<DentalOdontogram>(`/visits/${visitId}/odontogram`),
  })
}

export const useSaveOdontogram = (visitId: number) =>
  useDentalMutation((data: OdontogramRequest) => dentistryApi.put<DentalOdontogram>(`/visits/${visitId}/odontogram`, data))

export function useVisitProcedures(visitId: number) {
  return useQuery({
    queryKey: [ROOT, "procedures", visitId],
    queryFn: () => dentistryApi.get<DentalProcedure[]>(`/visits/${visitId}/procedures`),
  })
}

export const useCreateProcedure = (visitId: number) =>
  useDentalMutation((data: ProcedureRequest) => dentistryApi.post<DentalProcedure>(`/visits/${visitId}/procedures`, data))

export const useDeleteProcedure = () => useDentalMutation((id: number) => dentistryApi.del(`/procedures/${id}`))

export function useVisitCharges(visitId: number) {
  return useQuery({
    queryKey: [ROOT, "charges", visitId],
    queryFn: () => dentistryApi.get<DentalCharge[]>(`/visits/${visitId}/charges`),
  })
}

export const useCreateCharge = (visitId: number) =>
  useDentalMutation((data: ChargeRequest) => dentistryApi.post<DentalCharge>(`/visits/${visitId}/charges`, data))

export const useDeleteCharge = () => useDentalMutation((id: number) => dentistryApi.del(`/charges/${id}`))

export function useVisitConsents(visitId: number) {
  return useQuery({
    queryKey: [ROOT, "consents", visitId],
    queryFn: () => dentistryApi.get<DentalConsent[]>(`/visits/${visitId}/consents`),
  })
}

export const useCreateConsent = (visitId: number) =>
  useDentalMutation((data: ConsentRequest) => dentistryApi.post<DentalConsent>(`/visits/${visitId}/consents`, data))

export const useRevokeConsent = () =>
  useDentalMutation(({ id, reason }: { id: number; reason: string }) =>
    dentistryApi.post<DentalConsent>(`/consents/${id}/revoke`, { reason }),
  )

export function useVisitPrescriptions(visitId: number) {
  return useQuery({
    queryKey: [ROOT, "prescriptions", visitId],
    queryFn: () => dentistryApi.get<DentalPrescription[]>(`/visits/${visitId}/prescriptions`),
  })
}

export const useCreatePrescription = (visitId: number) =>
  useDentalMutation((data: PrescriptionRequest) =>
    dentistryApi.post<DentalPrescription>(`/visits/${visitId}/prescriptions`, data),
  )

export const useDeletePrescription = () => useDentalMutation((id: number) => dentistryApi.del(`/prescriptions/${id}`))

export function useVisitReferrals(visitId: number) {
  return useQuery({
    queryKey: [ROOT, "referrals", visitId],
    queryFn: () => dentistryApi.get<DentalReferral[]>(`/visits/${visitId}/referrals`),
  })
}

export const useCreateReferral = (visitId: number) =>
  useDentalMutation((data: ReferralRequest) => dentistryApi.post<DentalReferral>(`/visits/${visitId}/referrals`, data))

export const useDeleteReferral = () => useDentalMutation((id: number) => dentistryApi.del(`/referrals/${id}`))

// ───────────────────────── Planes ─────────────────────────

export function usePlans(params: { status?: string | null; patientId?: number | null }, enabled = true) {
  return useQuery({
    queryKey: [ROOT, "plans", params],
    queryFn: () => dentistryApi.get<DentalPlanListItem[]>("/plans", params),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function usePlan(id: number | null | undefined) {
  return useQuery({
    queryKey: [ROOT, "plan", id],
    queryFn: () => dentistryApi.get<DentalPlan>(`/plans/${id}`),
    enabled: !!id,
  })
}

export const useSavePlan = () =>
  useDentalMutation(({ id, data }: { id?: number; data: PlanRequest }) =>
    id ? dentistryApi.put<DentalPlan>(`/plans/${id}`, data) : dentistryApi.post<DentalPlan>("/plans", data),
  )

export const useApprovePlan = () =>
  useDentalMutation(({ id, signerName, signature }: { id: number; signerName: string; signature: string }) =>
    dentistryApi.post<DentalPlan>(`/plans/${id}/approve`, { signerName, signature }),
  )

export const usePlanAction = () =>
  useDentalMutation(({ id, action, reason }: { id: number; action: "cancel" | "finish"; reason?: string }) =>
    dentistryApi.post<DentalPlan>(`/plans/${id}/${action}`, { reason }),
  )

// ───────────────────────── Caja ─────────────────────────

export function usePayments(params: { from?: string; to?: string; patientId?: number | null; planId?: number | null }) {
  return useQuery({
    queryKey: [ROOT, "payments", params],
    queryFn: () => dentistryApi.get<DentalPayment[]>("/payments", params),
    placeholderData: keepPreviousData,
  })
}

export function useCashierSummary(from: string, to: string) {
  return useQuery({
    queryKey: [ROOT, "cashier-summary", from, to],
    queryFn: () => dentistryApi.get<CashierSummary>("/cashier/summary", { from, to }),
    placeholderData: keepPreviousData,
  })
}

export const useCreatePayment = () =>
  useDentalMutation((data: PaymentRequest) => dentistryApi.post<DentalPayment>("/payments", data))

export const useVoidPayment = () =>
  useDentalMutation(({ id, reason }: { id: number; reason: string }) =>
    dentistryApi.post<DentalPayment>(`/payments/${id}/void`, { reason }),
  )

// ───────────────────────── Facturación ─────────────────────────

export function usePendingCharges(patientId?: number | null) {
  return useQuery({
    queryKey: [ROOT, "billing-pending", patientId ?? null],
    queryFn: () => dentistryApi.get<PendingChargeGroup[]>("/billing/pending", { patientId }),
  })
}

export function useDentalInvoices(params: { from?: string; to?: string; patientId?: number | null; success?: boolean | null }) {
  return useQuery({
    queryKey: [ROOT, "invoices", params],
    queryFn: () => dentistryApi.get<DentalInvoice[]>("/billing/invoices", params),
    placeholderData: keepPreviousData,
  })
}

export const useCreateInvoice = () =>
  useDentalMutation((data: InvoiceRequest) => dentistryApi.post<DentalInvoice>("/billing/invoices", data))

export const fetchInvoicePdf = (id: number) => dentistryApi.get<DentalFile>(`/billing/invoices/${id}/pdf`)
export const fetchInvoiceXml = (id: number) => dentistryApi.get<DentalFile>(`/billing/invoices/${id}/xml`)
export const fetchInvoiceRips = (id: number) => dentistryApi.get<RipsResponse>(`/billing/invoices/${id}/rips`)
export const sendInvoiceEmail = (id: number, email?: string | null) =>
  dentistryApi.post<{ email: string; message: string }>(`/billing/invoices/${id}/send-email`, { email: email || null })
