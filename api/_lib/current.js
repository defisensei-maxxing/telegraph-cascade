// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { INCIDENTS } from "./records.js";
import { feed } from "./signals.js";

// Only a full, publisher-matched breakdown can replace map geography.
// Each reading belongs to the original publication date, not the poll date.
export function updatedCases(events) {
  const bulletin = events
    .filter(
      (e) =>
        e.incidentId === INCIDENTS[0].id &&
        e.source?.at > "2026-12-20" &&
        e.evaluation?.match &&
        e.evaluation.regions,
    )
    .sort((a, b) => b.source.at.localeCompare(a.source.at))[0];
  if (!bulletin) return INCIDENTS;
  const first = structuredClone(INCIDENTS[0]);
  const { source, evaluation, summary } = bulletin;
  first.affectedStates = Object.keys(evaluation.regions).filter((key) => evaluation.regions[key] === 1);
  first.regionScope = `Published stock gaps · ${source.at}`;
  first.regionalUpdate = bulletin;
  if (!first.sources.some((s) => s.url === source.url)) first.sources.push(source);
  const groups = [["BNE", "ADL"], ["MEL", "DRW", "PER", "HBA"], ["CBR"]];
  const mapping = { BNE: "QLD", ADL: "SA", MEL: "VIC", DRW: "NT", CBR: "ACT", PER: "WA", HBA: "TAS" };
  first.branches.forEach((b, i) => {
    b.hubs = groups[i].filter((h) => first.affectedStates.includes(mapping[h]));
    b.regionalSource = source;
  });
  const seen = new Set(first.replaySteps.map((s) => s.source.url));
  for (const entry of events.filter(
    (e) =>
      e.incidentId === first.id && e.source?.at > "2026-12-20" && e.evaluation?.match && e.evaluation.regions,
  )) {
    if (seen.has(entry.source.url)) continue;
    seen.add(entry.source.url);
    first.replaySteps.push({
      at: entry.source.at,
      source: entry.source,
      delta: "Regional supply update",
      known: entry.summary,
      regions: Object.keys(entry.evaluation.regions).filter((key) => entry.evaluation.regions[key] === 1),
      predicted: null,
    });
  }
  first.replaySteps.sort((a, b) => a.at.localeCompare(b.at)).forEach((s, i) => (s.step = i));
  if (source.at > first.updatedAt) {
    first.updatedAt = source.at;
    first.whatChanged = { at: source.at, deltaSummary: summary, source };
  }
  return [first, ...INCIDENTS.slice(1)];
}
export async function current() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { incidents: INCIDENTS };
  try {
    const data = await feed(0, false);
    return {
      incidents: updatedCases(data.regional),
      calibration: data.calibration,
      monitorAt: data.lastRun,
    };
  } catch {
    return { incidents: INCIDENTS, monitorUnavailable: true };
  }
}
