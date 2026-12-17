import { Suspense } from "react"
import DentalBillingContainer from "@/app/container/dentistry/billing"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DentalBillingContainer />
    </Suspense>
  )
}
