export const MIN_SUBJECTS = 3;
export const MAX_SUBJECTS = 4;
export const SUBJECT_COUNT_MESSAGE = 'Select three or four distinct subjects';
export const SUBJECTS = ['Mathematics','Chemistry','Physics','Biology','Agricultural Science','Geography','Business Studies','Economics','Accounting','Government','Christian Religious Studies','French','History','Islamic Studies','Literature-in-English','Music','Visual Arts','Igbo','Yoruba'];
export const normalizeSubject = value => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
export function validSubjectCount(subjects) {
  return Array.isArray(subjects) && subjects.length >= MIN_SUBJECTS && subjects.length <= MAX_SUBJECTS && subjects.every(s=>typeof s==='string'&&normalizeSubject(s)) && new Set(subjects.map(normalizeSubject)).size === subjects.length;
}
