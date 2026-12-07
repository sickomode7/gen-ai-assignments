import { ALLOWED_TONES } from './prompt.js';

const MAX_NAME_LENGTH = 100;
const MAX_COMPLAINT_LENGTH = 2000;

function asTrimmedString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateSupportRequest(body) {
  const errors = [];

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: ['Request body must be a JSON object.'] };
  }

  const customerName = asTrimmedString(body.customerName);
  const complaint = asTrimmedString(body.complaint);
  const tone = asTrimmedString(body.tone).toLowerCase();

  if (!customerName) {
    errors.push('customerName is required and must be a non-empty string.');
  } else if (customerName.length > MAX_NAME_LENGTH) {
    errors.push(`customerName must be at most ${MAX_NAME_LENGTH} characters.`);
  }

  if (!complaint) {
    errors.push('complaint is required and must be a non-empty string.');
  } else if (complaint.length > MAX_COMPLAINT_LENGTH) {
    errors.push(`complaint must be at most ${MAX_COMPLAINT_LENGTH} characters.`);
  }

  if (!ALLOWED_TONES.includes(tone)) {
    errors.push(`tone must be one of: ${ALLOWED_TONES.join(', ')}.`);
  }

  if (errors.length > 0) return { ok: false, errors };

  return { ok: true, value: { customerName, complaint, tone } };
}
