import { Suspense } from "react"
import DentalHomeContainer from "@/app/container/dentistry/home"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DentalHomeContainer />
    </Suspense>
  )
}
