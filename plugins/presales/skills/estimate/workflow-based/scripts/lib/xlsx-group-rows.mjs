import { mainBuilder } from './rollup.mjs';
import { featureProvenance } from './requirements.mjs';
import { containerName } from './xlsx-tasks.mjs';

// With featureGroups the workbook prices what the estimate prices: one row
// per group, its members named in the SUB-FEATURE and WHAT IT COVERS columns
// and their components' tasks under it.
export function groupRows(est, req, owners) {
  const { inputs, computed } = est;
  return inputs.featureGroups.map((g) => {
    const systems = [...new Set(g.members.map((id) => computed.features[id]?.system).filter(Boolean))];
    return {
      id: g.id, system: systems.join(' / '), group: g.id, code: g.members.join(', '), name: g.name,
      does: g.members.map((id) => `${id} ${req.features[id].name}`).join('; '), scores: g.scores, scoreNote: g.scoreNote ?? '',
      scoreProvenance: g.scoreProvenance, provenance: g.members.every((id) => featureProvenance(req.features[id]) === 'stated') ? 'stated' : 'proposed',
      milestone: computed.groups[g.id].milestone ?? '', container: containerName(mainBuilder(g.members[0], inputs.components), inputs.components),
      tasks: g.members.flatMap((id) => owners[id] ?? []),
    };
  });
}
