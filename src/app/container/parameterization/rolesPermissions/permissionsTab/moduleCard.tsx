"use client"

import { Checkbox, Tag } from "antd"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { getNavIcon } from "@/components/Layout/Dashboard/Sidebar/navIcons"
import {
  TAccessModuleNode,
  TAccessSubMenuNode,
} from "@/core/interfaces/parameterization/accessControl"
import {
  ActionKey,
  groupState,
  menuAllKeys,
  menuViewKeys,
  moduleAllKeys,
  moduleViewKeys,
  Selection,
  SelectionKey,
  subMenuActionKeys,
  ViewKey,
} from "./permissionsState"

interface ModuleCardProps {
  module: TAccessModuleNode
  selection: Selection
  readOnly: boolean
  onToggle: (keys: SelectionKey[], checked: boolean) => void
}

function ViewLabel({ name, icon }: { name: string; icon?: string | null }) {
  const definition = getNavIcon(icon)
  return (
    <span className="rp-view-label">
      {definition && <FontAwesomeIcon icon={definition} className="rp-view-icon" />}
      {name}
    </span>
  )
}

// Acciones de una vista (p. ej. Acciones del paciente de EVOLUCIONAR HC). Solo se pueden
// marcar si la vista está permitida: sin la vista, el usuario no llega a las acciones.
function SubMenuActions({
  subMenu,
  selection,
  readOnly,
  onToggle,
}: {
  subMenu: TAccessSubMenuNode
  selection: Selection
  readOnly: boolean
  onToggle: (keys: SelectionKey[], checked: boolean) => void
}) {
  const actions = subMenu.actions ?? []
  if (actions.length === 0) return null

  const viewSelected = selection.has(`s:${subMenu.id}`)
  const state = groupState(subMenuActionKeys(subMenu), selection)

  return (
    <div className="rp-actions">
      <div className="rp-actions-header">
        <span>Acciones</span>
        <Tag color={viewSelected && state.selected > 0 ? "green" : "default"}>
          {viewSelected ? state.selected : 0}/{state.total}
        </Tag>
      </div>
      {!viewSelected && !readOnly && (
        <span className="rp-actions-hint">Marca la vista para asignar sus acciones.</span>
      )}
      <div className="rp-actions-list">
        {actions.map((action) => {
          const key: ActionKey = `a:${action.id}`
          return (
            <Checkbox
              key={action.id}
              checked={viewSelected && selection.has(key)}
              disabled={readOnly || !viewSelected}
              onChange={(e) => onToggle([key], e.target.checked)}
            >
              {action.name}
            </Checkbox>
          )
        })}
      </div>
    </div>
  )
}

export default function ModuleCard({ module, selection, readOnly, onToggle }: ModuleCardProps) {
  const moduleState = groupState(moduleViewKeys(module), selection)

  return (
    <div className="rp-module-card">
      <div className="rp-module-header">
        <Checkbox
          checked={moduleState.checked}
          indeterminate={moduleState.indeterminate}
          disabled={readOnly}
          onChange={(e) => onToggle(moduleAllKeys(module), e.target.checked)}
        >
          {module.name}
        </Checkbox>
        <Tag color={moduleState.selected > 0 ? "green" : "default"}>
          {moduleState.selected}/{moduleState.total}
        </Tag>
      </div>

      <div className="rp-module-body">
        {module.menus.map((menu) => {
          const menuState = groupState(menuViewKeys(menu), selection)

          return (
            <div key={menu.id} className="rp-menu">
              <Checkbox
                checked={menuState.checked}
                indeterminate={menuState.indeterminate}
                disabled={readOnly}
                onChange={(e) => onToggle(menuAllKeys(menu), e.target.checked)}
              >
                <ViewLabel name={menu.name} icon={menu.icon} />
              </Checkbox>

              {menu.subMenus.length === 0 && menu.route && (
                <span className="rp-view-route">{menu.route}</span>
              )}

              {menu.subMenus.length > 0 && (
                <div className="rp-submenus">
                  {menu.subMenus.map((subMenu) => {
                    const key: ViewKey = `s:${subMenu.id}`
                    return (
                      <div key={subMenu.id} className="rp-submenu">
                        {/* Al marcar o desmarcar la vista se marcan o desmarcan todas sus acciones. */}
                        <Checkbox
                          checked={selection.has(key)}
                          disabled={readOnly}
                          onChange={(e) =>
                            onToggle([key, ...subMenuActionKeys(subMenu)], e.target.checked)
                          }
                        >
                          <ViewLabel name={subMenu.name} icon={subMenu.icon} />
                        </Checkbox>
                        <SubMenuActions
                          subMenu={subMenu}
                          selection={selection}
                          readOnly={readOnly}
                          onToggle={onToggle}
                        />
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
