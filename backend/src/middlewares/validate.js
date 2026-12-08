import { AppError } from '../utils/AppError.js';

/**
 * Kiem tra params/query/body bang schema zod, ket qua sach luu o req.validated.
 * Dung: validate({ params: idSchema, body: createSchema }).
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const validated = {};
    const errors = [];

    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      // Express 5: req.body la undefined khi client khong gui body
      const result = schemas[part].safeParse(req[part] ?? {});
      if (result.success) {
        validated[part] = result.data;
      } else {
        errors.push(
          ...result.error.issues.map((issue) => ({
            field: [part, ...issue.path].join('.'),
            message: issue.message,
          })),
        );
      }
    }

    if (errors.length > 0) {
      throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    }
    req.validated = validated;
    next();
  };
}
