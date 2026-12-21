/**
 * Returns an Express middleware that validates req.body against a Zod schema.
 * If valid, replaces req.body with the parsed/trimmed data.
 * If invalid, forwards the ZodError to errorHandler.
 */
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(result.error);
    }
    req.body = result.data;
    return next();
  };
}

module.exports = validate;