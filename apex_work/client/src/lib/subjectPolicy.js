// Mirrored UI limits; the API is authoritative. A regression test checks parity.
export const MIN_SUBJECTS = 3;
export const MAX_SUBJECTS = 4;
export const validSubjectCount = subjects => Array.isArray(subjects) && subjects.length >= MIN_SUBJECTS && subjects.length <= MAX_SUBJECTS && new Set(subjects).size === subjects.length;
