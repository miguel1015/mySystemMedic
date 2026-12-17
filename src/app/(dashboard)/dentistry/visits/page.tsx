import { Suspense } from "react"
import DentalVisitsContainer from "@/app/container/dentistry/visits"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DentalVisitsContainer />
    </Suspense>
  )
}
