const REQUIRED_FIELDS = ['topic', 'difficulty', 'question', 'candidateAnswer'];
const MAX_LENGTHS = {
  topic: 100,
  difficulty: 50,
  question: 1000,
  candidateAnswer: 4000,
  referenceAnswer: 4000,
};

function trimmed(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateEvaluationRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: ['Request body must be a JSON object.'] };
  }

  const errors = [];
  const value = {};

  for (const field of REQUIRED_FIELDS) {
    const text = trimmed(body[field]);
    if (!text) {
      errors.push(`${field} is required and must be a non-empty string.`);
    } else if (text.length > MAX_LENGTHS[field]) {
      errors.push(`${field} must be at most ${MAX_LENGTHS[field]} characters.`);
    } else {
      value[field] = text;
    }
  }

  if (body.referenceAnswer !== undefined && body.referenceAnswer !== null) {
    const reference = trimmed(body.referenceAnswer);
    if (typeof body.referenceAnswer !== 'string') {
      errors.push('referenceAnswer must be a string when provided.');
    } else if (reference.length > MAX_LENGTHS.referenceAnswer) {
      errors.push(`referenceAnswer must be at most ${MAX_LENGTHS.referenceAnswer} characters.`);
    } else if (reference) {
      value.referenceAnswer = reference;
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  value.difficulty = value.difficulty.toLowerCase();
  return { ok: true, value };
}
