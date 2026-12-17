"use client"

import { useEffect, useMemo, useState } from "react"
import { Alert, Button, Empty, Input, Radio, Segmented, Skeleton, Table, Tag } from "antd"
import { DeleteOutlined, SaveOutlined } from "@ant-design/icons"
import toast from "react-hot-toast"
import { useDentalCatalogs, useSaveOdontogram, useVisitOdontogram } from "@/core/hooks/dentistry/useDentistry"
import type { Dentition, EntryStatus, OdontogramEntry, Surface } from "@/core/interfaces/dentistry/types"
import { Panel, Stat } from "../../shared/components"
import { fmtDateTime } from "../../shared/format"
import { OdontogramChart, OdontogramLegend, STATUS_COLOR, SURFACE_NAMES, copIndex } from "../../shared/Odontogram"
import styles from "../../shared/dentistry.module.scss"

// Editor del odontograma de la atención. Se elige un hallazgo y su estado y se hace clic en
// la superficie (o en el diente, si el hallazgo es de diente completo). Un segundo clic con
// el mismo hallazgo lo quita.
export default function OdontogramTab({ visitId, readOnly }: { visitId: number; readOnly: boolean }) {
  const { data: catalogs } = useDentalCatalogs()
  const query = useVisitOdontogram(visitId)
  const save = useSaveOdontogram(visitId)

  const [entries, setEntries] = useState<OdontogramEntry[]>([])
  const [dentition, setDentition] = useState<Dentition>("Permanente")
  const [notes, setNotes] = useState("")
  const [findingCode, setFindingCode] = useState<string | null>(null)
  const [status, setStatus] = useState<EntryStatus>("Diagnosticado")
  const [selectedTooth, setSelectedTooth] = useState<number | null>(null)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!query.data) return
    setEntries(query.data.entries)
    setDentition(query.data.dentition)
    setNotes(query.data.notes ?? "")
    setDirty(false)
  }, [query.data])

  const findings = useMemo(() => (catalogs?.findings ?? []).filter((f) => f.isActive), [catalogs])
  const findingsByCode = useMemo(() => new Map((catalogs?.findings ?? []).map((f) => [f.code, f])), [catalogs])
  const categories = Array.from(new Set(findings.map((f) => f.category)))
  const index = useMemo(() => copIndex(entries, catalogs?.findings ?? []), [entries, catalogs])

  if (query.isLoading || !catalogs) return <Skeleton active />

  const onClick = (tooth: number, surface: Surface | null) => {
    setSelectedTooth(tooth)
    if (readOnly || !findingCode) return
    const finding = findingsByCode.get(findingCode)
    if (!finding) return
    const target: Surface | null = finding.scope === "Diente" ? null : surface
    if (finding.scope === "Superficie" && !target) {
      toast("Haga clic sobre la superficie del diente", { icon: "👆" })
      return
    }
    setDirty(true)
    setEntries((list) => {
      const same = list.find((e) => e.tooth === tooth && e.surface === target && e.findingCode === findingCode)
      if (same) return list.filter((e) => e !== same)
      // Una superficie tiene un solo hallazgo: el nuevo reemplaza al anterior.
      const rest =
        target === null
          ? list.filter((e) => !(e.tooth === tooth && e.surface === null && e.findingCode === findingCode))
          : list.filter((e) => !(e.tooth === tooth && e.surface === target))
      return [...rest, { tooth, surface: target, findingCode, status, notes: null }]
    })
  }

  const remove = (entry: OdontogramEntry) => {
    setEntries((list) => list.filter((e) => e !== entry))
    setDirty(true)
  }

  const submit = () =>
    save.mutate(
      { dentition, notes: notes || null, entries },
      {
        onSuccess: () => {
          toast.success("Odontograma guardado")
          setDirty(false)
        },
        onError: (e: Error) => toast.error(e.message),
      },
    )

  const toothEntries = selectedTooth ? entries.filter((e) => e.tooth === selectedTooth) : entries
  const previous = query.data && !query.data.isCurrentVisit && query.data.id !== null

  return (
    <div className={styles.stack}>
      {previous && (
        <Alert
          type="info"
          showIcon
          message={`Se cargó el último odontograma del paciente (${fmtDateTime(query.data?.updatedAt)}). Actualícelo y guárdelo como evolución de esta atención.`}
        />
      )}
      <Panel
        title={query.data?.kind === "Evolución" || previous ? "Odontograma de evolución" : "Odontograma inicial"}
        actions={
          <>
            <Segmented
              value={dentition}
              onChange={(v) => {
                setDentition(v as Dentition)
                setDirty(true)
              }}
              disabled={readOnly}
              options={["Permanente", "Mixta", "Temporal"]}
            />
            {!readOnly && (
              <Button
                type="primary"
                icon={<SaveOutlined />}
                onClick={submit}
                loading={save.isPending}
                disabled={!dirty && !previous}
              >
                Guardar
              </Button>
            )}
          </>
        }
      >
        {!readOnly && (
          <div className={styles.stack} style={{ marginBottom: 14 }}>
            <div className="d-flex align-items-center gap-3 flex-wrap">
              <Radio.Group
                optionType="button"
                buttonStyle="solid"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                options={[
                  { value: "Diagnosticado", label: "Por tratar" },
                  { value: "Realizado", label: "Existente / realizado" },
                ]}
              />
              <span className={styles.sub}>
                {findingCode
                  ? `Marcando: ${findingsByCode.get(findingCode)?.name} (${findingsByCode.get(findingCode)?.scope === "Diente" ? "clic en el diente" : "clic en la superficie"})`
                  : "Elija un hallazgo para marcar, o haga clic en un diente para ver su detalle"}
              </span>
            </div>
            {categories.map((cat) => (
              <div key={cat} className="d-flex gap-2 align-items-center flex-wrap">
                <span className={styles.sub} style={{ width: 100 }}>
                  {cat}
                </span>
                <div className={styles.findingPalette}>
                  {findings
                    .filter((f) => f.category === cat)
                    .map((f) => (
                      <button
                        key={f.code}
                        type="button"
                        className={`${styles.findingChip} ${findingCode === f.code ? styles.findingChipActive : ""}`}
                        onClick={() => setFindingCode(findingCode === f.code ? null : f.code)}
                        title={f.scope === "Diente" ? "Diente completo" : "Por superficie"}
                      >
                        <span className={styles.swatch} style={{ background: f.color }} />
                        {f.name}
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <OdontogramChart
          dentition={dentition}
          entries={entries}
          findings={catalogs.findings}
          selectedTooth={selectedTooth}
          onSurfaceClick={onClick}
        />
        <div className="mt-2">
          <OdontogramLegend />
        </div>
      </Panel>

      <div className={styles.stats}>
        <Stat label="COP (permanentes)" value={index.cop.total} hint={`C ${index.cop.c} · O ${index.cop.o} · P ${index.cop.p}`} />
        <Stat label="ceo (temporales)" value={index.ceo.total} hint={`c ${index.ceo.c} · e ${index.ceo.e} · o ${index.ceo.o}`} />
        <Stat
          label="Hallazgos por tratar"
          value={entries.filter((e) => e.status === "Diagnosticado").length}
          hint={`${entries.filter((e) => e.status === "Realizado").length} existentes / realizados`}
        />
      </div>

      <Panel
        title={selectedTooth ? `Diente ${selectedTooth}` : "Hallazgos registrados"}
        actions={
          selectedTooth && (
            <Button size="small" onClick={() => setSelectedTooth(null)}>
              Ver todos
            </Button>
          )
        }
      >
        {toothEntries.length === 0 ? (
          <Empty description="Sin hallazgos" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <Table
            size="small"
            pagination={false}
            rowKey={(e) => `${e.tooth}-${e.surface ?? "T"}-${e.findingCode}`}
            dataSource={[...toothEntries].sort((a, b) => a.tooth - b.tooth)}
            columns={[
              { title: "Diente", dataIndex: "tooth", width: 70 },
              {
                title: "Superficie",
                key: "surface",
                render: (_, e) => (e.surface ? SURFACE_NAMES[e.surface] : "Diente completo"),
              },
              {
                title: "Hallazgo",
                key: "finding",
                render: (_, e) => findingsByCode.get(e.findingCode)?.name ?? e.findingCode,
              },
              {
                title: "Estado",
                key: "status",
                render: (_, e) => <Tag color={STATUS_COLOR[e.status]}>{e.status}</Tag>,
              },
              ...(readOnly
                ? []
                : [
                    {
                      title: "",
                      key: "x",
                      width: 50,
                      render: (_: unknown, e: OdontogramEntry) => (
                        <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => remove(e)} />
                      ),
                    },
                  ]),
            ]}
          />
        )}
        <Input.TextArea
          className="mt-3"
          rows={2}
          maxLength={4000}
          disabled={readOnly}
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value)
            setDirty(true)
          }}
          placeholder="Observaciones del odontograma"
        />
      </Panel>
    </div>
  )
}
