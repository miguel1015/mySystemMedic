import { Suspense } from "react"
import PatientFile from "@/app/container/dentistry/patients/PatientFile"

export default function Page({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={null}>
      <PatientFile patientId={Number(params.id)} />
    </Suspense>
  )
}
