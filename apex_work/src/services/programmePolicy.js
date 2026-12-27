export const DEFAULT_PROGRAMME = "oau_jupeb";

export const PROGRAMMES = Object.freeze({
  // Bare "JUPEB" belongs to the original OAU records. Keep that alias intact.
  general_jupeb: {
    label: "JUPEB",
    storedNames: /^\s*general_jupeb\s*$/i,
    requiresLectureCoverage: false,
  },
  oau_jupeb: {
    label: "OAU JUPEB",
    storedNames: /(?:\bjupeb\b|^\s*oau_jupeb\s*$)/i,
    requiresLectureCoverage: true,
  },
  jamb_waec: {
    label: "JAMB / WAEC",
    storedNames: /^\s*jamb(?:\s*[/_]\s*|\s+)waec\s*$/i,
    requiresLectureCoverage: false,
  },
});

// Profiles and attempts are separate. Both JUPEB tracks use the same topic
// IDs and moderated bank, including questions saved before the split.
export function curriculumKey(programme) {
  return programme === "general_jupeb" ? "oau_jupeb" : programme;
}

export function programmeKey(value) {
  return Object.keys(PROGRAMMES).find(key => PROGRAMMES[key].storedNames.test(value ?? ""));
}

export function profileProgramme(profile) {
  return programmeKey(profile?.programme ?? DEFAULT_PROGRAMME);
}

export function programmeLabel(programme) {
  return PROGRAMMES[programmeKey(programme)]?.label ?? "the selected programme";
}

export function sameAcademicSelection(first, second) {
  if (!first || !second) return false;
  const programme = profileProgramme(first);
  if (!programme || programme !== profileProgramme(second)) return false;
  const firstSubjects = [...(first.subjects ?? [])].sort();
  const secondSubjects = [...(second.subjects ?? [])].sort();
  return firstSubjects.length === secondSubjects.length &&
    firstSubjects.every((subject, index) => subject === secondSubjects[index]);
}

export function programmeRecords(profile) {
  const programme = profileProgramme(profile);
  if (!profile || !programme) return { programme: { $in: [] } };
  const matchingProgramme = { programme: PROGRAMMES[programme].storedNames };
  return programme === DEFAULT_PROGRAMME
    ? { $or: [matchingProgramme, { programme: null }] }
    : matchingProgramme;
}
