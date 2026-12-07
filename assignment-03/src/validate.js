const MAX_SKILLS = 50;
const MAX_SKILL_LENGTH = 60;
const MAX_TEXT = {
  targetRole: 120,
  experienceLevel: 60,
  location: 120,
};

function trimmed(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateCareerRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: ['Request body must be a JSON object.'] };
  }

  const errors = [];
  const value = {};

  for (const [field, max] of Object.entries(MAX_TEXT)) {
    const text = trimmed(body[field]);
    if (!text) {
      errors.push(`${field} is required and must be a non-empty string.`);
    } else if (text.length > max) {
      errors.push(`${field} must be at most ${max} characters.`);
    } else {
      value[field] = text;
    }
  }

  if (!Array.isArray(body.currentSkills)) {
    errors.push('currentSkills is required and must be an array of strings.');
  } else if (body.currentSkills.length > MAX_SKILLS) {
    errors.push(`currentSkills must contain at most ${MAX_SKILLS} entries.`);
  } else {
    const skills = [];
    for (const [index, skill] of body.currentSkills.entries()) {
      if (typeof skill !== 'string' || !skill.trim()) {
        errors.push(`currentSkills[${index}] must be a non-empty string.`);
      } else if (skill.trim().length > MAX_SKILL_LENGTH) {
        errors.push(`currentSkills[${index}] must be at most ${MAX_SKILL_LENGTH} characters.`);
      } else {
        skills.push(skill.trim());
      }
    }
    value.currentSkills = [...new Set(skills)];
  }

  if (body.weeksAvailable !== undefined && body.weeksAvailable !== null) {
    if (!Number.isInteger(body.weeksAvailable) || body.weeksAvailable < 1 || body.weeksAvailable > 12) {
      errors.push('weeksAvailable must be an integer from 1 to 12 when provided.');
    } else {
      value.weeksAvailable = body.weeksAvailable;
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  value.experienceLevel = value.experienceLevel.toLowerCase();
  return { ok: true, value };
}
