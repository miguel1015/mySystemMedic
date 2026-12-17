"use client"

import { useState } from "react"
import { DatePicker, Result, Skeleton } from "antd"
import dayjs from "dayjs"
import { Container } from "@/components/container"
import PageHeader from "@/components/dataTable/PageHeader"
import { useDentalReport } from "@/core/hooks/dentistry/useDentistry"
import { Bars, Panel, PopupLayer, Stat } from "../shared/components"
import { fmtMoney, startOfMonthIso, todayIso } from "../shared/format"
import styles from "../shared/dentistry.module.scss"

const pct = (part: number, total: number) => (total > 0 ? `${Math.round((part / total) * 100)} %` : "—")

export default function DentalReportsContainer() {
  const [range, setRange] = useState<[string, string]>([startOfMonthIso(), todayIso()])
  const { data, isLoading, isError } = useDentalReport(range[0], range[1])

  return (
    <PopupLayer>
      <Container>
        <PageHeader
          title="Reportes de odontología"
          subtitle="Producción, recaudo, agenda y planes del periodo"
          actions={
            <DatePicker.RangePicker
              allowClear={false}
              format="DD/MM/YYYY"
              value={[dayjs(range[0]), dayjs(range[1])]}
              onChange={(v) => {
                if (v?.[0] && v[1]) setRange([v[0].format("YYYY-MM-DD"), v[1].format("YYYY-MM-DD")])
              }}
            />
          }
        />

        {isError ? (
          <Result status="warning" title="No se pudo generar el reporte" subTitle="El periodo no puede superar un año." />
        ) : isLoading || !data ? (
          <Skeleton active paragraph={{ rows: 10 }} />
        ) : (
          <>
            <div className={styles.stats}>
              <Stat label="Producción" value={fmtMoney(data.production)} hint={`${data.procedures} procedimientos`} />
              <Stat label="Recaudado" value={fmtMoney(data.collected)} />
              <Stat label="Facturado (DIAN)" value={fmtMoney(data.invoiced)} />
              <Stat label="Atenciones" value={data.visits} hint={`${data.newPatients} pacientes nuevos`} />
            </div>
            <div className={styles.stats}>
              <Stat
                label="Citas"
                value={data.appointmentsTotal}
                hint={`Atendidas ${pct(data.appointmentsAttended, data.appointmentsTotal)}`}
              />
              <Stat
                label="Inasistencias"
                value={data.appointmentsNoShow}
                hint={`${pct(data.appointmentsNoShow, data.appointmentsTotal)} · ${data.appointmentsCancelled} canceladas`}
              />
              <Stat
                label="Planes aprobados"
                value={`${data.plansApproved} de ${data.plansCreated}`}
                hint={`Aceptación ${pct(data.plansApproved, data.plansCreated)} · ${fmtMoney(data.plansApprovedValue)}`}
              />
              <Stat label="Tratamiento pendiente" value={fmtMoney(data.pendingTreatmentValue)} hint="De planes aprobados" />
            </div>

            <div className={styles.grid}>
              <Panel title="Producción por día">
                <Bars items={data.productionByDay} />
              </Panel>
              <Panel title="Producción por profesional">
                <Bars items={data.productionByProfessional} />
              </Panel>
              <Panel title="Servicios más realizados">
                <Bars items={data.topServices} money={false} />
              </Panel>
              <Panel title="Recaudo por medio de pago">
                <Bars items={data.paymentsByMethod} />
              </Panel>
              <Panel title="Diagnósticos más frecuentes">
                <Bars items={data.topDiagnoses} money={false} />
              </Panel>
            </div>
          </>
        )}
      </Container>
    </PopupLayer>
  )
}
