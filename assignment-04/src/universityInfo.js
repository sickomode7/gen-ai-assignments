export const universityInformation = [
  { topic: 'attendance', information: 'Students must maintain a minimum attendance of 75%.' },
  { topic: 'examination', information: 'End-term examinations begin on December 15.' },
  { topic: 'fees', information: 'The semester fee payment deadline is December 5.' },
  { topic: 'library', information: 'The library is open from 8 AM to 10 PM.' },
  { topic: 'assignments', information: 'Late submissions carry a penalty of 10% per day.' },
  { topic: 'scholarship', information: 'Students with a CGPA above 9 are eligible to apply for a merit scholarship.' },
];

export const TOPICS = universityInformation.map((entry) => entry.topic);

const ALIASES = {
  exam: 'examination',
  exams: 'examination',
  examination: 'examination',
  examdate: 'examination',
  examdates: 'examination',
  fee: 'fees',
  feepayment: 'fees',
  payment: 'fees',
  libraryhours: 'library',
  closingtime: 'library',
  assignment: 'assignments',
  submission: 'assignments',
  latesubmission: 'assignments',
  cgpa: 'scholarship',
  merit: 'scholarship',
};

function normalize(text) {
  return String(text ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ');
}

export function findUniversityInformation(input) {
  const query = normalize(input);
  if (!query) return null;

  const compact = query.replace(/\s/g, '');
  const canonical = ALIASES[query] ?? ALIASES[compact] ?? query;

  const exact = universityInformation.find((entry) => entry.topic === canonical);
  if (exact) return exact;

  return (
    universityInformation.find(
      (entry) => canonical.includes(entry.topic) || entry.topic.includes(canonical),
    ) ?? null
  );
}
