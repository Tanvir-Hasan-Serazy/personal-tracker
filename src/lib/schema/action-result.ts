export type ActionResult =
  | { success: true }
  | { error: string; fieldErrors?: Record<string, string[]> };

export function validationErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};

  for (const issue of issues) {
    const field = issue.path[0]?.toString() ?? "_form";
    (errors[field] ??= []).push(issue.message);
  }

  return errors;
}
