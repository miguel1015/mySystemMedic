// Tipos del módulo de Odontología (MediNexus /api/dentistry). Las fechas con hora llegan en
// ISO UTC; las fechas sin hora (DateOnly) como "yyyy-MM-dd".

export type PayerType = "Particular" | "Convenio"
export type VisitStatus = "Abierta" | "Cerrada" | "Anulada"
export type AppointmentStatus = "Programada" | "Confirmada" | "Atendida" | "Cancelada" | "Inasistencia"
export type PlanStatus = "Borrador" | "Aprobado" | "En curso" | "Finalizado" | "Cancelado"
export type PlanItemStatus = "Pendiente" | "Realizado" | "Cancelado"
export type RipsGroup = "consultas" | "procedimientos"
export type Surface = "V" | "L" | "M" | "D" | "O"
export type EntryStatus = "Diagnosticado" | "Realizado"
export type Dentition = "Permanente" | "Temporal" | "Mixta"

// ───────────────────────── Catálogos ─────────────────────────

export interface DentalOption {
  id: number
  name: string
  code: string | null
}

export interface DentalContractOption {
  id: number
  name: string
  contractNumber: string
  insurerId: number
  insurerName: string
  paymentModalityCode: string | null
  coverageCode: string | null
  isActive: boolean
}

export interface DentalFinding {
  id: number
  code: string
  name: string
  category: string
  scope: "Superficie" | "Diente"
  color: string
  symbol: string
  copComponent: string | null
  suggestedCupsCode: string | null
  sortOrder: number
  isActive: boolean
}

export interface DentalService {
  id: number
  cupsCode: string
  name: string
  category: string
  ripsGroup: RipsGroup
  price: number
  resultFindingCode: string | null
  isActive: boolean
}

export interface DentalChair {
  id: number
  name: string
  location: string | null
  isActive: boolean
}

export interface DentalConsentTemplate {
  id: number
  name: string
  body: string
  isActive: boolean
}

export interface DentalProfessional {
  id: number
  name: string
  profileName: string | null
  documentTypeCode: string | null
  documentNumber: string | null
  licenseCard: string | null
}

export interface DentalRipsDefaults {
  careModalityId: number | null
  serviceClassificationId: number | null
  serviceGroupId: number | null
  admissionTypeId: number | null
  carePurposeId: number | null
  careReasonId: number | null
}

export interface DentalCatalogs {
  findings: DentalFinding[]
  services: DentalService[]
  chairs: DentalChair[]
  consentTemplates: DentalConsentTemplate[]
  professionals: DentalProfessional[]
  contracts: DentalContractOption[]
  careModalities: DentalOption[]
  serviceClassifications: DentalOption[]
  serviceGroups: DentalOption[]
  carePurposes: DentalOption[]
  careReasons: DentalOption[]
  admissionTypes: DentalOption[]
  ripsDefaults: DentalRipsDefaults
  paymentMethods: string[]
  imageKinds: string[]
  invoiceOperationTypes: string[]
}

export interface DentalCodeOption {
  code: string
  name: string
}

export interface FindingRequest {
  code: string
  name: string
  category: string
  scope: string
  color: string
  symbol?: string | null
  copComponent?: string | null
  suggestedCupsCode?: string | null
  sortOrder: number
  isActive: boolean
}

export interface ServiceRequest {
  cupsCode: string
  name: string
  category: string
  ripsGroup: RipsGroup
  price: number
  resultFindingCode?: string | null
  isActive: boolean
}

export interface ChairRequest {
  name: string
  location?: string | null
  isActive: boolean
}

export interface ConsentTemplateRequest {
  name: string
  body: string
  isActive: boolean
}

// ───────────────────────── Pacientes ─────────────────────────

export interface DentalPatientInfo {
  id: number
  fullName: string
  documentTypeCode: string | null
  documentNumber: string
  birthDate: string
  age: number
  sex: string | null
  phone: string | null
  email: string | null
  address: string | null
  insurerId: number | null
  insurerName: string | null
  hasPhoto: boolean
  guardianName: string | null
  guardianRelationship: string | null
  guardianPhone: string | null
}

// Paciente propio de Odontología (independiente de los pacientes de admisiones).
export interface DentalPatientRequest {
  documentTypeId: number
  documentNumber: string
  firstName: string
  middleName?: string | null
  lastName: string
  secondLastName?: string | null
  birthDate: string
  sexId?: number | null
  birthCountryId: number
  residenceCountryId: number
  stateId: number
  cityId: number
  zoneId?: number | null
  address?: string | null
  phone?: string | null
  email?: string | null
  insurerId?: number | null
  occupation?: string | null
  notes?: string | null
  guardianName?: string | null
  guardianDocumentTypeId?: number | null
  guardianDocumentNumber?: string | null
  guardianRelationship?: string | null
  guardianPhone?: string | null
  guardianEmail?: string | null
  isActive: boolean
}

export interface DentalPatientDetail extends Required<Omit<DentalPatientRequest, "isActive">> {
  id: number
  documentTypeCode: string | null
  hasPhoto: boolean
  isActive: boolean
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export interface DentalPatientFormCatalogs {
  documentTypes: DentalOption[]
  sexes: DentalOption[]
  countries: DentalOption[]
  states: DentalOption[]
  zones: DentalOption[]
  insurers: DentalOption[]
  defaultCountryId: number | null
  documentKinds: string[]
  guardianRelationships: string[]
}

export interface DentalPhoto {
  contentType: string
  base64: string
}

export interface DentalPatientDocument {
  id: number
  patientId: number
  kind: string
  description: string | null
  fileName: string
  contentType: string
  sizeBytes: number
  createdByName: string | null
  createdAt: string
}

export interface PatientDocumentRequest {
  kind: string
  description?: string | null
  fileName: string
  contentType: string
  base64: string
}

export interface DentalPatientListItem {
  id: number
  fullName: string
  documentTypeCode: string | null
  documentNumber: string
  age: number
  phone: string | null
  insurerName: string | null
  lastVisitAt: string | null
  visitsCount: number
  activePlans: number
  balance: number
  hasPhoto: boolean
}

export interface DentalAccountMovement {
  date: string
  kind: "Cargo" | "Pago"
  description: string
  charge: number
  payment: number
  visitId: number | null
  paymentId: number | null
}

export interface DentalAccount {
  totalCharges: number
  totalPayments: number
  balance: number
  approvedPlansPending: number
  movements: DentalAccountMovement[]
}

export interface DentalPatientSummary {
  patient: DentalPatientInfo
  alerts: string[]
  currentOdontogram: DentalOdontogram | null
  lastPlaqueIndex: number | null
  visits: DentalVisitListItem[]
  plans: DentalPlanListItem[]
  upcomingAppointments: DentalAppointment[]
  account: DentalAccount
  openVisitId: number | null
}

// ───────────────────────── Agenda ─────────────────────────

export interface DentalAppointment {
  id: number
  patientId: number
  patientName: string
  patientDocument: string | null
  patientPhone: string | null
  professionalUserId: number
  professionalName: string | null
  chairId: number | null
  chairName: string | null
  startAt: string
  endAt: string
  reason: string | null
  notes: string | null
  status: AppointmentStatus
  visitId: number | null
}

export interface AppointmentRequest {
  patientId: number
  professionalUserId: number
  chairId?: number | null
  startAt: string
  endAt: string
  reason?: string | null
  notes?: string | null
}

// ───────────────────────── Atenciones ─────────────────────────

export interface DentalDiagnosis {
  code: string
  name: string
}

export interface DentalVisitListItem {
  id: number
  patientId: number
  patientName: string
  patientDocument: string | null
  professionalUserId: number
  professionalName: string | null
  startedAt: string
  closedAt: string | null
  status: VisitStatus
  payerType: PayerType
  contractName: string | null
  reasonForVisit: string | null
  principalDiagnosisCode: string | null
  principalDiagnosisName: string | null
  chargesTotal: number
  proceduresCount: number
}

export interface DentalVisit {
  id: number
  patientId: number
  patient: DentalPatientInfo | null
  professionalUserId: number
  professionalName: string | null
  appointmentId: number | null
  chairId: number | null
  chairName: string | null
  startedAt: string
  closedAt: string | null
  status: VisitStatus
  payerType: PayerType
  insurerId: number | null
  contractId: number | null
  contractName: string | null
  invoiceOperationType: string | null
  authorizationNumber: string | null
  careModalityId: number | null
  serviceClassificationId: number | null
  serviceGroupId: number | null
  carePurposeId: number | null
  careReasonId: number | null
  admissionTypeId: number | null
  reasonForVisit: string | null
  currentIllness: string | null
  principalDiagnosisCode: string | null
  principalDiagnosisName: string | null
  diagnosisType: string
  relatedDiagnoses: DentalDiagnosis[]
  evolutionNote: string | null
  alerts: string[]
}

export interface VisitRipsFields {
  payerType: PayerType
  contractId?: number | null
  invoiceOperationType?: string | null
  authorizationNumber?: string | null
  careModalityId?: number | null
  serviceClassificationId?: number | null
  serviceGroupId?: number | null
  carePurposeId?: number | null
  careReasonId?: number | null
  admissionTypeId?: number | null
}

export interface VisitCreateRequest extends VisitRipsFields {
  patientId: number
  professionalUserId?: number | null
  appointmentId?: number | null
  chairId?: number | null
  reasonForVisit?: string | null
  consultationServiceId?: number | null
}

export interface VisitUpdateRequest extends VisitRipsFields {
  professionalUserId?: number | null
  chairId?: number | null
  reasonForVisit?: string | null
  currentIllness?: string | null
  principalDiagnosisCode?: string | null
  principalDiagnosisName?: string | null
  diagnosisType: string
  relatedDiagnoses: DentalDiagnosis[]
  evolutionNote?: string | null
}

// Documentos JSON de la atención (anamnesis, examen, periodontograma, índice de placa).
export interface DentalDocument<T> {
  id: number | null
  visitId: number
  isCurrentVisit: boolean
  data: T
  notes: string | null
  updatedAt: string | null
  updatedByName: string | null
}

export interface AnamnesisData {
  allergies?: string
  anesthesiaReaction?: boolean
  anticoagulants?: boolean
  pregnant?: boolean
  conditions?: string[]
  medications?: string
  surgeries?: string
  habits?: string[]
  hygiene?: {
    brushingPerDay?: number
    floss?: boolean
    mouthwash?: boolean
  }
  lastDentalVisit?: string
  familyHistory?: string
  observations?: string
}

export interface ExamData {
  bloodPressure?: string
  heartRate?: string
  temperature?: string
  extraoral?: Record<string, string>
  intraoral?: Record<string, string>
  occlusion?: string
  tmj?: string
  observations?: string
}

export interface PlaqueData {
  // Dientes presentes y sus superficies teñidas: { "11": ["V","M"], "12": [] }
  teeth: Record<string, Surface[]>
}

export interface PerioToothData {
  missing?: boolean
  mobility?: number
  furcation?: number
  // Seis sitios por diente: vestibular (MV, V, DV) y lingual/palatino (ML, L, DL).
  depth?: (number | null)[]
  recession?: (number | null)[]
  bleeding?: boolean[]
  plaque?: boolean[]
}

export interface PeriodontogramData {
  teeth: Record<string, PerioToothData>
}

export interface OdontogramEntry {
  tooth: number
  surface: Surface | null
  findingCode: string
  status: EntryStatus
  notes: string | null
}

export interface DentalOdontogram {
  id: number | null
  visitId: number | null
  kind: string
  dentition: Dentition
  notes: string | null
  isCurrentVisit: boolean
  updatedAt: string | null
  updatedByName: string | null
  entries: OdontogramEntry[]
}

export interface OdontogramHistoryItem {
  id: number
  visitId: number
  kind: string
  dentition: Dentition
  createdAt: string
  updatedAt: string
  updatedByName: string | null
  diagnosed: number
  done: number
}

export interface OdontogramRequest {
  dentition: Dentition
  notes?: string | null
  entries: OdontogramEntry[]
}

export interface DentalProcedure {
  id: number
  visitId: number
  planItemId: number | null
  serviceId: number | null
  tooth: number | null
  surfaces: string | null
  cupsCode: string
  name: string
  quantity: number
  unitValue: number
  total: number
  diagnosisCode: string | null
  anesthesia: string | null
  materials: string | null
  description: string
  resultFindingCode: string | null
  professionalUserId: number
  professionalName: string | null
  isActive: boolean
  isInvoiced: boolean
  createdAt: string
}

export interface ProcedureRequest {
  planItemId?: number | null
  serviceId?: number | null
  tooth?: number | null
  surfaces?: string | null
  cupsCode?: string | null
  name?: string | null
  quantity: number
  unitValue?: number | null
  diagnosisCode?: string | null
  anesthesia?: string | null
  materials?: string | null
  description?: string | null
  resultFindingCode?: string | null
  professionalUserId?: number | null
}

export interface DentalCharge {
  id: number
  visitId: number
  procedureId: number | null
  ripsGroup: RipsGroup
  cupsCode: string
  name: string
  quantity: number
  unitValue: number
  total: number
  professionalUserId: number
  professionalName: string | null
  diagnosisCode: string | null
  invoiceId: number | null
  invoiceNum: string | null
  isActive: boolean
  createdAt: string
}

export interface ChargeRequest {
  serviceId?: number | null
  cupsCode?: string | null
  name?: string | null
  ripsGroup?: RipsGroup | null
  quantity: number
  unitValue?: number | null
  professionalUserId?: number | null
}

export interface DentalConsent {
  id: number
  visitId: number
  templateId: number | null
  title: string
  body: string
  signerName: string
  signerDocument: string | null
  signerRelationship: string | null
  signature: string
  professionalUserId: number
  professionalName: string | null
  signedAt: string
  isRevoked: boolean
  revokedAt: string | null
  revokedReason: string | null
}

export interface ConsentRequest {
  templateId?: number | null
  title: string
  body: string
  signerName: string
  signerDocument?: string | null
  signerRelationship?: string | null
  signature: string
}

export interface PrescriptionItem {
  medicine: string
  dose?: string | null
  route?: string | null
  frequency?: string | null
  duration?: string | null
  quantity?: string | null
}

export interface DentalPrescription {
  id: number
  visitId: number
  professionalUserId: number
  professionalName: string | null
  items: PrescriptionItem[]
  indications: string | null
  createdAt: string
}

export interface PrescriptionRequest {
  items: PrescriptionItem[]
  indications?: string | null
}

export interface DentalReferral {
  id: number
  visitId: number
  professionalUserId: number
  professionalName: string | null
  specialty: string
  priority: string
  reason: string
  clinicalSummary: string | null
  createdAt: string
}

export interface ReferralRequest {
  specialty: string
  priority: string
  reason: string
  clinicalSummary?: string | null
}

export interface DentalImage {
  id: number
  patientId: number
  visitId: number | null
  kind: string
  tooth: number | null
  takenOn: string
  interpretation: string | null
  fileName: string
  contentType: string
  sizeBytes: number
  createdByName: string | null
  createdAt: string
}

export interface ImageRequest {
  visitId?: number | null
  kind: string
  tooth?: number | null
  takenOn?: string | null
  interpretation?: string | null
  fileName: string
  contentType: string
  base64: string
}

export interface DentalFile {
  id: number
  fileName: string
  contentType: string
  base64: string
}

// ───────────────────────── Planes ─────────────────────────

export interface DentalPlanListItem {
  id: number
  patientId: number
  patientName: string
  patientDocument: string | null
  title: string
  status: PlanStatus
  payerType: PayerType
  contractName: string | null
  professionalName: string | null
  total: number
  discountValue: number
  netTotal: number
  doneValue: number
  paid: number
  itemsCount: number
  itemsDone: number
  createdAt: string
  approvedAt: string | null
}

export interface DentalPlanItem {
  id: number
  phase: number
  tooth: number | null
  surfaces: string | null
  serviceId: number | null
  cupsCode: string
  name: string
  quantity: number
  unitValue: number
  total: number
  status: PlanItemStatus
  procedureId: number | null
  doneAt: string | null
}

export interface DentalPlan {
  id: number
  patientId: number
  patient: DentalPatientInfo | null
  visitId: number | null
  professionalUserId: number
  professionalName: string | null
  title: string
  status: PlanStatus
  payerType: PayerType
  contractId: number | null
  contractName: string | null
  notes: string | null
  total: number
  discountValue: number
  netTotal: number
  doneValue: number
  paid: number
  approvedAt: string | null
  approvalSignature: string | null
  approvedByName: string | null
  createdAt: string
  updatedAt: string
  items: DentalPlanItem[]
}

export interface PlanItemRequest {
  id?: number | null
  phase: number
  tooth?: number | null
  surfaces?: string | null
  serviceId?: number | null
  cupsCode?: string | null
  name?: string | null
  quantity: number
  unitValue: number
  cancelled?: boolean
}

export interface PlanRequest {
  patientId: number
  visitId?: number | null
  professionalUserId?: number | null
  title: string
  payerType: PayerType
  contractId?: number | null
  notes?: string | null
  discountValue: number
  items: PlanItemRequest[]
}

// ───────────────────────── Caja ─────────────────────────

export interface DentalPayment {
  id: number
  receiptNumber: number
  patientId: number
  patientName: string
  patientDocument: string | null
  planId: number | null
  planTitle: string | null
  visitId: number | null
  amount: number
  method: string
  reference: string | null
  notes: string | null
  cashierUserId: number
  cashierName: string | null
  createdAt: string
  isVoided: boolean
  voidedAt: string | null
  voidReason: string | null
}

export interface PaymentRequest {
  patientId: number
  planId?: number | null
  visitId?: number | null
  amount: number
  method: string
  reference?: string | null
  notes?: string | null
}

export interface CashierTotal {
  method: string
  total: number
  count: number
}

export interface CashierSummary {
  from: string
  to: string
  total: number
  count: number
  voidedCount: number
  voidedTotal: number
  byMethod: CashierTotal[]
  byCashier: CashierTotal[]
}

// ───────────────────────── Facturación ─────────────────────────

export interface PendingChargeGroup {
  patientId: number
  patientName: string
  patientDocument: string | null
  payerType: PayerType
  contractId: number | null
  contractName: string | null
  firstDate: string
  lastDate: string
  total: number
  charges: DentalCharge[]
}

export interface InvoiceRequest {
  patientId: number
  chargeIds: number[]
  contractId: number
  operationType: string
  periodStart: string
  periodEnd: string
  copayValue: number
  moderatorFeeValue: number
  policyNumber?: string | null
}

export interface DentalInvoice {
  id: number
  patientId: number
  patientName: string
  patientDocument: string | null
  patientEmail: string | null
  contractId: number | null
  contractName: string | null
  operationType: string
  periodStart: string
  periodEnd: string
  total: number
  invoiceNum: string
  success: boolean
  cufe: string | null
  stateDian: string | null
  errorMessage: string | null
  hasPdf: boolean
  chargesCount: number
  createdByName: string | null
  createdAt: string
}

export interface RipsIssue {
  group: string
  field: string
  reason: string
  severity: "error" | "warning"
}

export interface RipsResponse {
  rips: unknown
  issues: RipsIssue[]
  fileName: string
}

// ───────────────────────── Reportes ─────────────────────────

export interface NamedTotal {
  name: string
  total: number
  count: number
}

export interface DentalReport {
  from: string
  to: string
  visits: number
  newPatients: number
  procedures: number
  production: number
  collected: number
  invoiced: number
  appointmentsTotal: number
  appointmentsAttended: number
  appointmentsNoShow: number
  appointmentsCancelled: number
  plansCreated: number
  plansApproved: number
  plansApprovedValue: number
  pendingTreatmentValue: number
  productionByProfessional: NamedTotal[]
  topServices: NamedTotal[]
  paymentsByMethod: NamedTotal[]
  productionByDay: NamedTotal[]
  topDiagnoses: NamedTotal[]
}

export interface DentalDashboard {
  date: string
  appointments: DentalAppointment[]
  openVisits: DentalVisitListItem[]
  collectedToday: number
  paymentsToday: number
  pendingToInvoice: number
  plansPendingApproval: number
  noShowsToday: number
}
