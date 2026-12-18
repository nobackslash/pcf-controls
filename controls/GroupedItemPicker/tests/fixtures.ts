import { buildCatalog } from "../GroupedItemPicker/core/catalog";
import type { Group, Item } from "../GroupedItemPicker/core/types";

export const M = {
  acme: "aaaaaaaa-0000-0000-0000-000000000001",
  globex: "aaaaaaaa-0000-0000-0000-000000000002",
  initech: "aaaaaaaa-0000-0000-0000-000000000003",
};

export const P = {
  firewall: "bbbbbbbb-0000-0000-0000-000000000001",
  switch: "bbbbbbbb-0000-0000-0000-000000000002",
  router: "bbbbbbbb-0000-0000-0000-000000000003",
  storage: "bbbbbbbb-0000-0000-0000-000000000004",
  legacy: "bbbbbbbb-0000-0000-0000-000000000005",
};

export const groups: Group[] = [
  { id: M.globex, name: "Globex", active: true },
  { id: M.acme, name: "Acme", active: true },
];

export const items: Item[] = [
  { id: P.switch, name: "Switch 10", groupId: M.acme, groupName: "", active: true },
  { id: P.firewall, name: "Firewall", groupId: M.acme, groupName: "", active: true },
  { id: P.router, name: "Switch 2", groupId: M.acme, groupName: "", active: true },
  { id: P.storage, name: "Storage", groupId: M.globex, groupName: "", active: true },
];

export function catalog(selected: Item[] = []) {
  return buildCatalog(groups, items, selected);
}
