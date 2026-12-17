import { Suspense } from "react"
import TreatmentPlansContainer from "@/app/container/dentistry/treatmentPlans"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TreatmentPlansContainer />
    </Suspense>
  )
}
