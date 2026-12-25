/** File-manager ticking. A header's "select all" state is derived, so it can never fall out of step. */
export const allSelected = (selected: ReadonlySet<string>, group: string[]) => group.length > 0 && group.every((p) => selected.has(p));

export function toggleFile(selected: ReadonlySet<string>, path: string): Set<string> {
  const next = new Set(selected);
  if (!next.delete(path)) next.add(path);
  return next;
}

export function toggleGroup(selected: ReadonlySet<string>, group: string[]): Set<string> {
  const next = new Set(selected);
  const clear = allSelected(selected, group);
  group.forEach((p) => (clear ? next.delete(p) : next.add(p)));
  return next;
}
