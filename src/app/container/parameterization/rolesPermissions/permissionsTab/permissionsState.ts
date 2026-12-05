import {
  TAccessMenuNode,
  TAccessModuleNode,
  TAccessSubMenuNode,
  TRolePermissions,
  TUpdateRolePermissions,
} from "@/core/interfaces/parameterization/accessControl"

// Una "vista" es lo que realmente se permite: un submenú, o un menú que no tiene submenús.
// Se identifica con una clave "s:<id>" o "m:<id>" para manejar ambas en un mismo Set.
// Las acciones de una vista (p. ej. Acciones del paciente de EVOLUCIONAR HC) usan "a:<id>"
// y solo cuentan si su vista también está marcada.
export type ViewKey = `m:${number}` | `s:${number}`
export type ActionKey = `a:${number}`
export type SelectionKey = ViewKey | ActionKey
export type Selection = ReadonlySet<SelectionKey>

export const menuViewKeys = (menu: TAccessMenuNode): ViewKey[] =>
  menu.subMenus.length > 0
    ? menu.subMenus.map((sm) => `s:${sm.id}` as const)
    : [`m:${menu.id}` as const]

export const moduleViewKeys = (module: TAccessModuleNode): ViewKey[] =>
  module.menus.flatMap(menuViewKeys)

export const treeViewKeys = (tree: TAccessModuleNode[]): ViewKey[] => tree.flatMap(moduleViewKeys)

export const subMenuActionKeys = (subMenu: TAccessSubMenuNode): ActionKey[] =>
  (subMenu.actions ?? []).map((a) => `a:${a.id}` as const)

export const menuActionKeys = (menu: TAccessMenuNode): ActionKey[] =>
  menu.subMenus.flatMap(subMenuActionKeys)

export const moduleActionKeys = (module: TAccessModuleNode): ActionKey[] =>
  module.menus.flatMap(menuActionKeys)

export const treeActionKeys = (tree: TAccessModuleNode[]): ActionKey[] =>
  tree.flatMap(moduleActionKeys)

// Claves que se marcan o desmarcan juntas al usar la casilla de un menú o módulo.
export const menuAllKeys = (menu: TAccessMenuNode): SelectionKey[] => [
  ...menuViewKeys(menu),
  ...menuActionKeys(menu),
]

export const moduleAllKeys = (module: TAccessModuleNode): SelectionKey[] =>
  module.menus.flatMap(menuAllKeys)

export const treeAllKeys = (tree: TAccessModuleNode[]): SelectionKey[] => tree.flatMap(moduleAllKeys)

export function selectionFromPermissions(permissions: TRolePermissions): Selection {
  return new Set<SelectionKey>([
    ...permissions.menuIds.map((id) => `m:${id}` as const),
    ...permissions.subMenuIds.map((id) => `s:${id}` as const),
    ...(permissions.actionIds ?? []).map((id) => `a:${id}` as const),
  ])
}

export function selectionToRequest(
  selection: Selection,
  tree: TAccessModuleNode[],
): TUpdateRolePermissions {
  const menuIds: number[] = []
  const subMenuIds: number[] = []
  const actionIds: number[] = []

  // Una acción sin su vista no se envía: el backend tampoco la tendría en cuenta.
  const actionSubMenu = new Map<number, number>()
  tree.forEach((module) =>
    module.menus.forEach((menu) =>
      menu.subMenus.forEach((sm) => (sm.actions ?? []).forEach((a) => actionSubMenu.set(a.id, sm.id))),
    ),
  )

  selection.forEach((key) => {
    const id = Number(key.slice(2))
    if (key.startsWith("m:")) menuIds.push(id)
    else if (key.startsWith("s:")) subMenuIds.push(id)
    else {
      const subMenuId = actionSubMenu.get(id)
      if (subMenuId !== undefined && selection.has(`s:${subMenuId}`)) actionIds.push(id)
    }
  })

  return { menuIds, subMenuIds, actionIds }
}

// Estado de un grupo de claves (módulo, menú o acciones) para su casilla: marcada, parcial o vacía.
export function groupState(keys: SelectionKey[], selection: Selection) {
  const selected = keys.filter((key) => selection.has(key)).length
  return {
    selected,
    total: keys.length,
    checked: keys.length > 0 && selected === keys.length,
    indeterminate: selected > 0 && selected < keys.length,
  }
}

export function toggleKeys(
  selection: Selection,
  keys: SelectionKey[],
  checked: boolean,
): Selection {
  const next = new Set(selection)
  keys.forEach((key) => (checked ? next.add(key) : next.delete(key)))
  return next
}

export function sameSelection(a: Selection, b: Selection) {
  if (a.size !== b.size) return false
  for (const key of a) if (!b.has(key)) return false
  return true
}

// Filtra el árbol por texto: un menú queda si coincide él o alguno de sus submenús; un
// submenú queda si coincide él o alguna de sus acciones (entonces se muestran todas).
export function filterTree(tree: TAccessModuleNode[], search: string): TAccessModuleNode[] {
  const term = normalizeText(search)
  if (!term) return tree

  const subMenuMatches = (sm: TAccessSubMenuNode) =>
    normalizeText(sm.name).includes(term) ||
    (sm.actions ?? []).some((a) => normalizeText(a.name).includes(term))

  return tree
    .map((module) => {
      if (normalizeText(module.name).includes(term)) return module

      const menus = module.menus
        .map((menu) => {
          if (normalizeText(menu.name).includes(term)) return menu
          const subMenus = menu.subMenus.filter(subMenuMatches)
          return subMenus.length > 0 ? { ...menu, subMenus } : null
        })
        .filter((menu): menu is TAccessMenuNode => menu !== null)

      return menus.length > 0 ? { ...module, menus } : null
    })
    .filter((module): module is TAccessModuleNode => module !== null)
}

export const normalizeText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
