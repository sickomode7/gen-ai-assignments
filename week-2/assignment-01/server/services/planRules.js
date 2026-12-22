export const MAX_PLAN_DAYS = 30;
export const MAX_PLAN_LENGTH = 50000;

export function getPlanDays(deadline, now = new Date()) {
  const end = new Date(deadline);
  if (Number.isNaN(end.getTime())) throw new Error("Invalid deadline");
  const startDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const endDay = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  const days = Math.floor((endDay - startDay) / 86400000) + 1;
  if (days < 1) throw new Error("The deadline cannot be in the past");
  if (days > MAX_PLAN_DAYS) throw new Error("Plans can cover at most 30 days");
  return days;
}

export function validGoalId(value, mongoose) {
  return typeof value === "string" && mongoose.isValidObjectId(value);
}
