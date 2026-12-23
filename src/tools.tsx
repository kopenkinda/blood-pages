import { useId } from "react"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import type { ToolInfo } from "@/lib/api"

/** What a tool does with the pages. */
const mode = (t: ToolInfo) =>
  t.destructive ? ({ label: "Delete", variant: "destructive" } as const) : t.readOnly ? ({ label: "Read", variant: "secondary" } as const) : ({ label: "Write", variant: "outline" } as const)

/** The tools an agent may use: switches that act at once, or checkboxes in a form. */
export function ToolPicker({ tools, value, onChange, control }: { tools: readonly ToolInfo[]; value: readonly string[]; onChange: (tools: string[]) => void; control: "switch" | "checkbox" }) {
  const id = useId()
  return (
    <FieldSet>
      <FieldLegend variant="label">Tools</FieldLegend>
      <FieldGroup className="gap-3">
        {tools.map((t) => {
          const { label, variant } = mode(t)
          const props = {
            id: `${id}-${t.name}`,
            checked: value.includes(t.name),
            onCheckedChange: (on: boolean) => onChange(on ? [...value, t.name] : value.filter((n) => n !== t.name)),
          }
          return (
            <Field key={t.name} orientation="horizontal">
              {control === "checkbox" && <Checkbox {...props} />}
              <FieldLabel htmlFor={props.id} className="flex-1 font-normal">
                {t.title}
              </FieldLabel>
              <Badge variant={variant}>{label}</Badge>
              {control === "switch" && <Switch {...props} />}
            </Field>
          )
        })}
      </FieldGroup>
    </FieldSet>
  )
}
