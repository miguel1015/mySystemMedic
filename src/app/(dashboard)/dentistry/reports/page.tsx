import { Suspense } from "react"
import DentalReportsContainer from "@/app/container/dentistry/reports"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DentalReportsContainer />
    </Suspense>
  )
}
