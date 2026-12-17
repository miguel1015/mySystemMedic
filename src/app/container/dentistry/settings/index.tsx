"use client"

import { useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { AutoComplete, Button, ColorPicker, Select, Tabs, Tag } from "antd"
import type { ColumnsType } from "antd/es/table"
import { PlusOutlined } from "@ant-design/icons"
import toast from "react-hot-toast"
import { Container } from "@/components/container"
import DataTable from "@/components/dataTable/DataTable"
import PageHeader from "@/components/dataTable/PageHeader"
import { RowActions } from "@/components/dataTable/cells"
import Modal from "@/components/modal"
import GridContainer from "@/components/componentLayout"
import Input from "@/components/input"
import InputNumber from "@/components/inputNumber"
import SelectAutocomplete from "@/components/select"
import TextArea from "@/components/textArea"
import { useForm } from "react-hook-form"
import { z } from "zod"
import {
  useCupsSearch,
  useDentalCatalogs,
  useSaveChair,
  useSaveConsentTemplate,
  useSaveFinding,
  useSaveService,
} from "@/core/hooks/dentistry/useDentistry"
import type {
  ChairRequest,
  ConsentTemplateRequest,
  DentalChair,
  DentalConsentTemplate,
  DentalFinding,
  DentalService,
  FindingRequest,
  ServiceRequest,
} from "@/core/interfaces/dentistry/types"
import { Money, PopupLayer, useDebounced } from "../shared/components"
import { FormField, REQUIRED, SwitchField, dentalResolver, zMoney, zOptionalText, zRequiredText } from "../shared/form"
import styles from "../shared/dentistry.module.scss"

const ActiveTag = ({ active }: { active: boolean }) => (active ? <Tag color="green">Activo</Tag> : <Tag>Inactivo</Tag>)

function ModalFooter({ onClose, onSave, loading }: { onClose: () => void; onSave: () => void; loading: boolean }) {
  return (
    <div className="d-flex justify-content-end gap-2">
      <Button onClick={onClose}>Cancelar</Button>
      <Button type="primary" loading={loading} onClick={onSave}>
        Guardar
      </Button>
    </div>
  )
}

const onError = (e: Error) => toast.error(e.message)

// ───────────────────────── Servicios y tarifas ─────────────────────────

const serviceSchema = z.object({
  cupsCode: zRequiredText(20),
  name: zRequiredText(300),
  category: zRequiredText(60),
  ripsGroup: z.enum(["consultas", "procedimientos"]),
  price: zMoney,
  resultFindingCode: zOptionalText(20),
  isActive: z.boolean(),
})

function ServiceForm({ service, onClose }: { service: DentalService | null; onClose: () => void }) {
  const { data: catalogs } = useDentalCatalogs()
  const save = useSaveService()
  const { control, handleSubmit, setValue, getValues } = useForm<z.input<typeof serviceSchema>, unknown, z.output<typeof serviceSchema>>({
    resolver: dentalResolver(serviceSchema),
    defaultValues: service
      ? {
          cupsCode: service.cupsCode,
          name: service.name,
          category: service.category,
          ripsGroup: service.ripsGroup,
          price: service.price,
          resultFindingCode: service.resultFindingCode,
          isActive: service.isActive,
        }
      : { cupsCode: "", name: "", category: "", ripsGroup: "procedimientos", price: 0, resultFindingCode: null, isActive: true },
  })
  const [cupsSearch, setCupsSearch] = useState("")
  const debounced = useDebounced(cupsSearch)
  const { data: cups = [], isFetching } = useCupsSearch(debounced, !service)
  const categories = [...new Set(catalogs?.services.map((s) => s.category) ?? [])].map((c) => ({ value: c }))

  const submit = handleSubmit((data) =>
    save.mutate(
      { id: service?.id, data: data as ServiceRequest },
      {
        onSuccess: () => {
          toast.success("Servicio guardado")
          onClose()
        },
        onError,
      },
    ),
  )

  return (
    <Modal open onClose={onClose} size="md" title={service ? "Editar servicio" : "Nuevo servicio"} footer={<ModalFooter onClose={onClose} onSave={() => void submit()} loading={save.isPending} />}>
      <PopupLayer>
        <GridContainer columns="col-6" gap="g-3" container={false}>
          {service ? (
            <Input name="cupsCode" control={control} label="Código CUPS" placeholder="Código CUPS" disabled />
          ) : (
            <FormField name="cupsCode" control={control} label="Procedimiento CUPS *">
              {(field, hasError) => (
                <Select
                  style={{ width: "100%" }}
                  status={hasError ? "error" : undefined}
                  showSearch={{ filterOption: false, onSearch: setCupsSearch }}
                  placeholder="Buscar por código o nombre"
                  loading={isFetching}
                  value={field.value || undefined}
                  onChange={(code: string) => {
                    field.onChange(code)
                    const c = cups.find((x) => x.code === code)
                    if (c && !getValues("name")) setValue("name", c.name, { shouldValidate: true })
                  }}
                  options={cups.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))}
                  notFoundContent={debounced.length < 2 ? "Escriba al menos 2 caracteres" : "Sin resultados"}
                />
              )}
            </FormField>
          )}
          <Input name="name" control={control} label="Nombre *" placeholder="Nombre" maxLength={300} />
          <FormField name="category" control={control} label="Categoría *" helperText="Elija una existente o escriba una nueva">
            {(field, hasError) => (
              <AutoComplete
                style={{ width: "100%" }}
                status={hasError ? "error" : undefined}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                options={categories}
                filterOption={(input, option) => (option?.value ?? "").toLowerCase().includes(input.toLowerCase())}
              />
            )}
          </FormField>
          <SelectAutocomplete
            name="ripsGroup"
            control={control}
            label="Archivo RIPS *" placeholder="Seleccione"
            options={[
              { value: "consultas", label: "Consultas" },
              { value: "procedimientos", label: "Procedimientos" },
            ]}
          />
          <InputNumber
            name="price"
            control={control}
            label="Tarifa particular *" placeholder="Tarifa particular"
            min={0}
            step={1000}
            formatter={(v) => `$ ${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}
            parser={(v) => Number((v ?? "").replace(/[^\d]/g, ""))}
          />
          <SelectAutocomplete
            name="resultFindingCode"
            control={control}
            label="Al realizarlo marca en el odontograma"
            placeholder="Ninguno"
            options={(catalogs?.findings ?? []).filter((f) => f.isActive).map((f) => ({ value: f.code, label: `${f.code} · ${f.name}` }))}
          />
          <SwitchField name="isActive" control={control} label="Activo" />
        </GridContainer>
      </PopupLayer>
    </Modal>
  )
}

function ServicesTab({ services, loading }: { services: DentalService[]; loading: boolean }) {
  const [editing, setEditing] = useState<DentalService | null | "new">(null)
  const columns: ColumnsType<DentalService> = [
    { title: "CUPS", dataIndex: "cupsCode", render: (v: string) => <span className={styles.mono}>{v}</span> },
    { title: "Servicio", dataIndex: "name" },
    { title: "Categoría", dataIndex: "category" },
    { title: "RIPS", dataIndex: "ripsGroup", render: (v: string) => (v === "consultas" ? "Consulta" : "Procedimiento") },
    {
      title: "Tarifa",
      key: "price",
      align: "right",
      render: (_, s) => (s.price > 0 ? <Money value={s.price} /> : <Tag color="orange">Sin tarifa</Tag>),
    },
    { title: "Estado", key: "a", render: (_, s) => <ActiveTag active={s.isActive} /> },
    { title: "", key: "x", width: 60, render: (_, s) => <RowActions onEdit={() => setEditing(s)} subject={s.name} /> },
  ]
  return (
    <>
      <div className="d-flex justify-content-end mb-2">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
          Nuevo servicio
        </Button>
      </div>
      <DataTable
        data={services}
        columns={columns}
        rowKey="id"
        entity={["servicio", "servicios"]}
        loading={loading}
        searchPlaceholder="Buscar por código o nombre"
        searchText={(s) => `${s.cupsCode} ${s.name} ${s.category}`}
        quickFilters={[{ key: "category", placeholder: "Categoría", getValue: (s) => s.category }]}
        onRowClick={setEditing}
      />
      {editing && <ServiceForm service={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

// ───────────────────────── Hallazgos del odontograma ─────────────────────────

const findingSchema = z.object({
  code: zRequiredText(10).regex(/^[A-Za-z0-9_-]+$/, "Solo letras, números, guion y guion bajo"),
  name: zRequiredText(150),
  category: zRequiredText(60),
  scope: z.enum(["Superficie", "Diente"]),
  color: zRequiredText(20),
  symbol: zOptionalText(6),
  copComponent: z.enum(["C", "O", "P"]).nullish().transform((v) => v ?? null),
  suggestedCupsCode: zOptionalText(10),
  sortOrder: z.number({ invalid_type_error: REQUIRED, required_error: REQUIRED }).int().min(0),
  isActive: z.boolean(),
})

function FindingForm({ finding, onClose }: { finding: DentalFinding | null; onClose: () => void }) {
  const save = useSaveFinding()
  const { control, handleSubmit } = useForm<z.input<typeof findingSchema>, unknown, z.output<typeof findingSchema>>({
    resolver: dentalResolver(findingSchema),
    defaultValues: finding
      ? {
          code: finding.code,
          name: finding.name,
          category: finding.category,
          scope: finding.scope,
          color: finding.color,
          symbol: finding.symbol,
          copComponent: (finding.copComponent as "C" | "O" | "P" | null) ?? null,
          suggestedCupsCode: finding.suggestedCupsCode,
          sortOrder: finding.sortOrder,
          isActive: finding.isActive,
        }
      : { code: "", name: "", category: "Diagnóstico", scope: "Superficie", color: "#d32f2f", symbol: "", copComponent: null, suggestedCupsCode: "", sortOrder: 100, isActive: true },
  })

  const submit = handleSubmit((data) =>
    save.mutate(
      { id: finding?.id, data: { ...data, code: data.code.toUpperCase() } as FindingRequest },
      {
        onSuccess: () => {
          toast.success("Hallazgo guardado")
          onClose()
        },
        onError,
      },
    ),
  )

  return (
    <Modal open onClose={onClose} size="md" title={finding ? "Editar hallazgo" : "Nuevo hallazgo"} footer={<ModalFooter onClose={onClose} onSave={() => void submit()} loading={save.isPending} />}>
      <PopupLayer>
        <GridContainer columns="col-6" gap="g-3" container={false}>
          <Input name="code" control={control} label="Código *" placeholder="Código" maxLength={10} disabled={!!finding} />
          <Input name="name" control={control} label="Nombre *" placeholder="Nombre" maxLength={150} />
          <Input name="category" control={control} label="Categoría *" placeholder="Categoría" maxLength={60} />
          <SelectAutocomplete
            name="scope"
            control={control}
            label="Se marca en *" placeholder="Seleccione"
            options={[
              { value: "Superficie", label: "Superficies del diente" },
              { value: "Diente", label: "Diente completo" },
            ]}
          />
          <FormField name="color" control={control} label="Color *">
            {(field) => <ColorPicker value={field.value} showText onChange={(c) => field.onChange(c.toHexString())} />}
          </FormField>
          <Input name="symbol" control={control} label="Símbolo (diente completo)" placeholder="Símbolo (diente completo)" maxLength={6} />
          <SelectAutocomplete
            name="copComponent"
            control={control}
            label="Cuenta en el índice COP como"
            placeholder="No cuenta"
            options={[
              { value: "C", label: "Cariado" },
              { value: "O", label: "Obturado" },
              { value: "P", label: "Perdido" },
            ]}
          />
          <Input name="suggestedCupsCode" control={control} label="CUPS sugerido para el plan" placeholder="CUPS sugerido para el plan" maxLength={10} />
          <InputNumber name="sortOrder" control={control} label="Orden" placeholder="Orden" min={0} />
          <SwitchField name="isActive" control={control} label="Activo" />
        </GridContainer>
      </PopupLayer>
    </Modal>
  )
}

function FindingsTab({ findings, loading }: { findings: DentalFinding[]; loading: boolean }) {
  const [editing, setEditing] = useState<DentalFinding | null | "new">(null)
  const columns: ColumnsType<DentalFinding> = [
    {
      title: "Código",
      key: "code",
      render: (_, f) => (
        <span className="d-flex align-items-center gap-2">
          <span className={styles.swatch} style={{ background: f.color }} />
          <span className={styles.mono}>{f.code}</span>
        </span>
      ),
    },
    { title: "Hallazgo", dataIndex: "name" },
    { title: "Categoría", dataIndex: "category" },
    { title: "Se marca en", dataIndex: "scope" },
    { title: "COP", dataIndex: "copComponent", render: (v: string | null) => v ?? "—" },
    { title: "CUPS sugerido", dataIndex: "suggestedCupsCode", render: (v: string | null) => v ?? "—" },
    { title: "Estado", key: "a", render: (_, f) => <ActiveTag active={f.isActive} /> },
    { title: "", key: "x", width: 60, render: (_, f) => <RowActions onEdit={() => setEditing(f)} subject={f.name} /> },
  ]
  return (
    <>
      <div className="d-flex justify-content-end mb-2">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
          Nuevo hallazgo
        </Button>
      </div>
      <DataTable
        data={findings}
        columns={columns}
        rowKey="id"
        entity={["hallazgo", "hallazgos"]}
        loading={loading}
        searchText={(f) => `${f.code} ${f.name} ${f.category}`}
        onRowClick={setEditing}
      />
      {editing && <FindingForm finding={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

// ───────────────────────── Sillones ─────────────────────────

const chairSchema = z.object({ name: zRequiredText(100), location: zOptionalText(200), isActive: z.boolean() })

function ChairForm({ chair, onClose }: { chair: DentalChair | null; onClose: () => void }) {
  const save = useSaveChair()
  const { control, handleSubmit } = useForm<z.input<typeof chairSchema>, unknown, z.output<typeof chairSchema>>({
    resolver: dentalResolver(chairSchema),
    defaultValues: chair ? { name: chair.name, location: chair.location ?? "", isActive: chair.isActive } : { name: "", location: "", isActive: true },
  })
  const submit = handleSubmit((data) =>
    save.mutate(
      { id: chair?.id, data: data as ChairRequest },
      {
        onSuccess: () => {
          toast.success("Sillón guardado")
          onClose()
        },
        onError,
      },
    ),
  )
  return (
    <Modal open onClose={onClose} size="sm" title={chair ? "Editar sillón" : "Nuevo sillón"} footer={<ModalFooter onClose={onClose} onSave={() => void submit()} loading={save.isPending} />}>
      <GridContainer columns="col-12" gap="g-3" container={false}>
        <Input name="name" control={control} label="Nombre *" placeholder="Nombre" maxLength={100} />
        <Input name="location" control={control} label="Ubicación" placeholder="Ubicación" maxLength={200} />
        <SwitchField name="isActive" control={control} label="Activo" />
      </GridContainer>
    </Modal>
  )
}

function ChairsTab({ chairs, loading }: { chairs: DentalChair[]; loading: boolean }) {
  const [editing, setEditing] = useState<DentalChair | null | "new">(null)
  const columns: ColumnsType<DentalChair> = [
    { title: "Sillón", dataIndex: "name" },
    { title: "Ubicación", dataIndex: "location", render: (v: string | null) => v || "—" },
    { title: "Estado", key: "a", render: (_, c) => <ActiveTag active={c.isActive} /> },
    { title: "", key: "x", width: 60, render: (_, c) => <RowActions onEdit={() => setEditing(c)} subject={c.name} /> },
  ]
  return (
    <>
      <div className="d-flex justify-content-end mb-2">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
          Nuevo sillón
        </Button>
      </div>
      <DataTable
        data={chairs}
        columns={columns}
        rowKey="id"
        entity={["sillón", "sillones"]}
        loading={loading}
        searchText={(c) => `${c.name} ${c.location ?? ""}`}
        onRowClick={setEditing}
        emptyAction={{ label: "Registrar sillón", onClick: () => setEditing("new") }}
      />
      {editing && <ChairForm chair={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

// ───────────────────────── Plantillas de consentimiento ─────────────────────────

const templateSchema = z.object({ name: zRequiredText(150), body: zRequiredText(20000), isActive: z.boolean() })

function TemplateForm({ template, onClose }: { template: DentalConsentTemplate | null; onClose: () => void }) {
  const save = useSaveConsentTemplate()
  const { control, handleSubmit } = useForm<z.input<typeof templateSchema>, unknown, z.output<typeof templateSchema>>({
    resolver: dentalResolver(templateSchema),
    defaultValues: template ? { name: template.name, body: template.body, isActive: template.isActive } : { name: "", body: "", isActive: true },
  })
  const submit = handleSubmit((data) =>
    save.mutate(
      { id: template?.id, data: data as ConsentTemplateRequest },
      {
        onSuccess: () => {
          toast.success("Plantilla guardada")
          onClose()
        },
        onError,
      },
    ),
  )
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={template ? "Editar plantilla" : "Nueva plantilla"}
      footer={<ModalFooter onClose={onClose} onSave={() => void submit()} loading={save.isPending} />}
    >
      <GridContainer columns="col-12" gap="g-3" container={false}>
        <Input name="name" control={control} label="Nombre *" placeholder="Nombre" maxLength={150} />
        <TextArea
          name="body"
          control={control}
          label="Texto del consentimiento *" placeholder="Texto del consentimiento"
          rows={14}
          helperText="Al firmar, el consentimiento guarda una copia de este texto: cambiar la plantilla no altera los ya firmados."
        />
        <SwitchField name="isActive" control={control} label="Activa" />
      </GridContainer>
    </Modal>
  )
}

function TemplatesTab({ templates, loading }: { templates: DentalConsentTemplate[]; loading: boolean }) {
  const [editing, setEditing] = useState<DentalConsentTemplate | null | "new">(null)
  const columns: ColumnsType<DentalConsentTemplate> = [
    { title: "Plantilla", dataIndex: "name" },
    {
      title: "Texto",
      dataIndex: "body",
      render: (v: string) => <span className={styles.sub}>{v.length > 120 ? `${v.slice(0, 120)}…` : v}</span>,
    },
    { title: "Estado", key: "a", render: (_, t) => <ActiveTag active={t.isActive} /> },
    { title: "", key: "x", width: 60, render: (_, t) => <RowActions onEdit={() => setEditing(t)} subject={t.name} /> },
  ]
  return (
    <>
      <div className="d-flex justify-content-end mb-2">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
          Nueva plantilla
        </Button>
      </div>
      <DataTable
        data={templates}
        columns={columns}
        rowKey="id"
        entity={["plantilla", "plantillas"]}
        feminine
        loading={loading}
        searchText={(t) => t.name}
        onRowClick={setEditing}
      />
      {editing && <TemplateForm template={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  )
}

const TABS = ["services", "findings", "chairs", "consents"] as const

export default function DentalSettingsContainer() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = TABS.find((t) => t === searchParams.get("tab")) ?? "services"
  const { data, isLoading } = useDentalCatalogs()
  const unpriced = data?.services.filter((s) => s.isActive && s.price <= 0).length ?? 0

  return (
    <PopupLayer>
      <Container>
        <PageHeader
          title="Configuración de odontología"
          subtitle={unpriced > 0 ? `${unpriced} servicios activos sin tarifa particular` : "Servicios, hallazgos, sillones y consentimientos"}
        />
        <Tabs
          activeKey={tab}
          onChange={(key) => router.replace(`?tab=${key}`, { scroll: false })}
          items={[
            { key: "services", label: "Servicios y tarifas", children: <ServicesTab services={data?.services ?? []} loading={isLoading} /> },
            { key: "findings", label: "Hallazgos del odontograma", children: <FindingsTab findings={data?.findings ?? []} loading={isLoading} /> },
            { key: "chairs", label: "Sillones", children: <ChairsTab chairs={data?.chairs ?? []} loading={isLoading} /> },
            {
              key: "consents",
              label: "Consentimientos",
              children: <TemplatesTab templates={data?.consentTemplates ?? []} loading={isLoading} />,
            },
          ]}
        />
      </Container>
    </PopupLayer>
  )
}
