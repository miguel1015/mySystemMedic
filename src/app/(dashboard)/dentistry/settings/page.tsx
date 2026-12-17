import { Suspense } from "react"
import DentalSettingsContainer from "@/app/container/dentistry/settings"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DentalSettingsContainer />
    </Suspense>
  )
}
