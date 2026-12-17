import { Suspense } from "react"
import DentalScheduleContainer from "@/app/container/dentistry/schedule"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DentalScheduleContainer />
    </Suspense>
  )
}
