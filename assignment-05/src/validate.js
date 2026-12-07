export function validateChatRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, errors: ['Request body must be a JSON object.'] };
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    return { ok: false, errors: ['prompt is required and must be a non-empty string.'] };
  }
  if (prompt.length > 2000) {
    return { ok: false, errors: ['prompt must be at most 2000 characters.'] };
  }

  if (body.authorizeExpenseChanges !== undefined && typeof body.authorizeExpenseChanges !== 'boolean') {
    return { ok: false, errors: ['authorizeExpenseChanges must be a boolean when provided.'] };
  }

  return {
    ok: true,
    value: {
      prompt,
      authorizeExpenseChanges: body.authorizeExpenseChanges === true,
    },
  };
}
