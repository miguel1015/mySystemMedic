"use client"

import type { ReactNode } from "react"
import { Switch } from "antd"
import { useController, type Control, type ControllerRenderProps, type FieldValues, type Path, type Resolver } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"

// zodResolver tipado para useForm<Entrada, unknown, Salida>: los valores del formulario
// son la entrada del esquema y handleSubmit recibe la salida ya transformada.
export const dentalResolver = <S extends z.ZodTypeAny>(schema: S) =>
  zodResolver(schema) as unknown as Resolver<z.input<S>, unknown, z.output<S>>

// Campo controlado con la misma presentación que los componentes de formulario del sistema
// (@/components/input, select, textArea, inputNumber): etiqueta arriba, mensaje de error
// debajo. Se usa para los selectores propios de Odontología (CIE-10, CUPS, paciente,
// profesional, convenio) y para controles que el sistema no trae (interruptor, color).
export function FormField<T extends FieldValues, N extends Path<T> = Path<T>>({
  name,
  control,
  label,
  helperText,
  children,
}: {
  name: N
  control: Control<T>
  label?: ReactNode
  helperText?: ReactNode
  children: (field: ControllerRenderProps<T, N>, hasError: boolean) => ReactNode
}) {
  const { field, fieldState } = useController({ name, control })
  const error = fieldState.error
  return (
    <div style={{ marginBottom: 16 }}>
      {label && <label style={{ display: "block", marginBottom: 4, fontWeight: 500 }}>{label}</label>}
      {children(field, !!error)}
      {error?.message && <div style={{ color: "#ff4d4f", fontSize: 12, marginTop: 4 }}>{error.message}</div>}
      {!error && helperText && (
        <div style={{ color: "var(--dash-text-tertiary, #9ca3af)", fontSize: 12, marginTop: 4 }}>{helperText}</div>
      )}
    </div>
  )
}

export function SwitchField<T extends FieldValues, N extends Path<T> = Path<T>>({
  name,
  control,
  label,
  disabled,
}: {
  name: N
  control: Control<T>
  label: string
  disabled?: boolean
}) {
  return (
    <FormField name={name} control={control} label={label}>
      {(field) => <Switch checked={!!field.value} disabled={disabled} onChange={field.onChange} />}
    </FormField>
  )
}

// Título de sección dentro de un formulario.
export function FormSection({ children }: { children: ReactNode }) {
  return <h4 style={{ margin: "4px 0 12px", fontSize: 13, fontWeight: 600, letterSpacing: "0.02em" }}>{children}</h4>
}

// Reglas zod con los mensajes en español que usa el resto del sistema.
export const REQUIRED = "Campo obligatorio"
export const zText = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`)
export const zRequiredText = (max: number) => zText(max).min(1, REQUIRED)
export const zOptionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .nullish()
    .transform((v) => (v ? v : null))
export const zRequiredId = z.number({ required_error: REQUIRED, invalid_type_error: REQUIRED }).int().positive(REQUIRED)
export const zOptionalId = z.number().int().positive().nullish().transform((v) => v ?? null)
export const zMoney = z.number({ required_error: REQUIRED, invalid_type_error: REQUIRED }).min(0, "No puede ser negativo")
export const zEmail = z
  .string()
  .trim()
  .max(150, "Máximo 150 caracteres")
  .nullish()
  .refine((v) => !v || z.string().email().safeParse(v).success, "Correo no válido")
  .transform((v) => (v ? v : null))
