import { Suspense } from "react"
import DentalCashierContainer from "@/app/container/dentistry/cashier"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DentalCashierContainer />
    </Suspense>
  )
}
