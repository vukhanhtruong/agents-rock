// Shared by the workbook's feature rows and group rows: a component's
// container name, and each task placed under the first feature it serves.
export function containerName(c, components) {
  if (!c) return '';
  return (c.parent && components.find((x) => x.id === c.parent))?.name ?? c.name;
}

function taskRow(t, done) {
  return {
    name: t.name, category: t.shape, o: done[t.id].low, m: done[t.id].e, p: done[t.id].high,
    confidence: done[t.id].confidence, assumptions: t.assumptions ?? [],
  };
}

// Feature id → its task rows, in roster order then task order.
export function taskOwners(inputs, computed) {
  const owners = {};
  for (const c of inputs.components) {
    for (const t of c.tasks ?? []) {
      const first = inputs.features.find((f) => t.features.includes(f.id));
      (owners[first.id] ??= []).push(taskRow(t, computed.components[c.id].tasks));
    }
  }
  return owners;
}
