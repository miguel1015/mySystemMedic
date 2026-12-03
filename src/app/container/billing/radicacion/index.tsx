"use client"

import { Container } from "@/components/container"
import PageHeader from "@/components/dataTable/PageHeader"
import { InboxOutlined } from "@ant-design/icons"
import { Tabs } from "antd"
import FlatFiles from "./flatFiles"

// Facturación → Radicación. Cada forma de radicar es una pestaña; por ahora, los archivos
// planos FURIPS.
export default function RadicacionContainer() {
  return (
    <Container>
      <PageHeader
        icon={<InboxOutlined />}
        title="Radicación"
        subtitle="Facturas que se presentan ante la entidad contratante"
      />
      <Tabs
        items={[
          {
            key: "archivos-planos",
            label: "Archivos planos",
            children: <FlatFiles />,
          },
        ]}
      />
    </Container>
  )
}
