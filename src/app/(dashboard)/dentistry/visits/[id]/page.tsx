import { Suspense } from "react"
import VisitWorkspace from "@/app/container/dentistry/visits/workspace"

export default function Page({ params }: { params: { id: string } }) {
  return (
    <Suspense fallback={null}>
      <VisitWorkspace visitId={Number(params.id)} />
    </Suspense>
  )
}
