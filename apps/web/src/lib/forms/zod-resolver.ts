import { toNestErrors } from "@hookform/resolvers"
import type { FieldError, FieldValues, ResolverOptions, ResolverResult } from "react-hook-form"
import type { ZodType } from "zod"

/**
 * react-hook-form's zod resolver, for zod 4.
 *
 * `@hookform/resolvers` 3.9 recognises a validation failure by `error.errors`,
 * which zod 4 removed. It rethrows instead, so submitting an invalid form was an
 * unhandled rejection and the person saw no message at all. Version 5 of the
 * package reads zod 4, but it also changes the types of every form that uses it;
 * this can go when that upgrade is made.
 *
 * One message per field, the first one, like the original.
 */
export function zodResolver(schema: ZodType) {
  return async <TFieldValues extends FieldValues>(
    values: TFieldValues,
    _context: unknown,
    options: ResolverOptions<TFieldValues>,
  ): Promise<ResolverResult<TFieldValues>> => {
    const result = await schema.safeParseAsync(values)
    if (result.success) return { values: result.data as TFieldValues, errors: {} }

    const errors: Record<string, FieldError> = {}
    for (const issue of result.error.issues) {
      const path = issue.path.join(".")
      errors[path] ??= { type: issue.code, message: issue.message } as FieldError
    }
    return { values: {}, errors: toNestErrors(errors, options) }
  }
}
