"use client"

import { SearchOutlined } from "@ant-design/icons"
import { Button, DatePicker, Form, Select } from "antd"
import dayjs, { type Dayjs } from "dayjs"
import {
  useRadicacionAseguradoras,
  useRadicacionContratos,
} from "@/core/hooks/care/billing/useRadicacion"
import type { RadicacionFiltro } from "@/core/interfaces/care/radicacion"
import { formatInstitutionName } from "@/core/utils/displayText"
import styles from "./flatFiles.module.scss"

interface FiltersValues {
  insurerId?: number
  contractId?: number
  desde?: Dayjs
  hasta?: Dayjs
}

interface Props {
  loading: boolean
  onSearch: (filtro: RadicacionFiltro) => void
}

// Por defecto, el mes en curso hasta hoy: la radicación suele hacerse por periodos mensuales.
const INITIAL_VALUES: FiltersValues = {
  desde: dayjs().startOf("month"),
  hasta: dayjs(),
}

const toDateOnly = (value: Dayjs) => value.format("YYYY-MM-DD")

export default function FiltersForm({ loading, onSearch }: Props) {
  const [form] = Form.useForm<FiltersValues>()
  const insurerId = Form.useWatch("insurerId", form)
  const aseguradoras = useRadicacionAseguradoras()
  const contratos = useRadicacionContratos(insurerId)

  const handleFinish = (values: FiltersValues) =>
    onSearch({
      insurerId: values.insurerId!,
      contractId: values.contractId!,
      desde: toDateOnly(values.desde!),
      hasta: toDateOnly(values.hasta!),
    })

  return (
    <Form<FiltersValues>
      form={form}
      layout="vertical"
      initialValues={INITIAL_VALUES}
      onFinish={handleFinish}
      className={styles.filters}
      requiredMark={false}
    >
      <Form.Item
        name="insurerId"
        label="Aseguradora"
        tooltip="Entidad contratante a la que se radican las facturas"
        rules={[{ required: true, message: "Seleccione la aseguradora" }]}
        className={styles.filterWide}
      >
        <Select
          showSearch
          optionFilterProp="label"
          placeholder="Seleccione la aseguradora"
          loading={aseguradoras.isLoading}
          notFoundContent={aseguradoras.isError ? "No se pudieron cargar las aseguradoras" : undefined}
          options={aseguradoras.data?.map((a) => ({
            value: a.id,
            label: formatInstitutionName(a.nombre),
          }))}
          // Los contratos dependen de la aseguradora: al cambiarla se descarta el elegido.
          onChange={() => form.setFieldValue("contractId", undefined)}
        />
      </Form.Item>

      <Form.Item
        name="contractId"
        label="Contrato (convenio)"
        rules={[{ required: true, message: "Seleccione el contrato" }]}
        className={styles.filterWide}
      >
        <Select
          showSearch
          optionFilterProp="label"
          disabled={!insurerId}
          placeholder={insurerId ? "Seleccione el contrato" : "Primero elija la aseguradora"}
          loading={contratos.isFetching}
          notFoundContent={
            contratos.isError
              ? "No se pudieron cargar los contratos"
              : "La aseguradora no tiene contratos activos"
          }
          options={contratos.data?.map((c) => ({
            value: c.id,
            label: `${c.numero} — ${c.nombre}`,
          }))}
        />
      </Form.Item>

      <Form.Item
        name="desde"
        label="Fecha inicial"
        rules={[{ required: true, message: "Indique la fecha inicial" }]}
      >
        <DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} />
      </Form.Item>

      <Form.Item
        name="hasta"
        label="Fecha final"
        dependencies={["desde"]}
        rules={[
          { required: true, message: "Indique la fecha final" },
          ({ getFieldValue }) => ({
            validator(_, value?: Dayjs) {
              const desde: Dayjs | undefined = getFieldValue("desde")
              return value && desde && value.isBefore(desde, "day")
                ? Promise.reject(new Error("Es anterior a la fecha inicial"))
                : Promise.resolve()
            },
          }),
        ]}
      >
        <DatePicker format="DD/MM/YYYY" style={{ width: "100%" }} />
      </Form.Item>

      <Form.Item label=" " className={styles.filterAction}>
        <Button type="primary" htmlType="submit" icon={<SearchOutlined />} loading={loading} block>
          Consultar facturas
        </Button>
      </Form.Item>
    </Form>
  )
}
