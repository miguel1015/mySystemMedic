import { Suspense } from "react"
import DentalPatientsContainer from "@/app/container/dentistry/patients"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DentalPatientsContainer />
    </Suspense>
  )
}
