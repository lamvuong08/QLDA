export function errorResponses(codesByStatus) {
  return Object.fromEntries(Object.entries(codesByStatus).map(([status, codes]) => [status, {
    description: codes.join(', '),
    ...(status === '429' ? { headers: { 'Retry-After': {
      description: 'Số giây cần chờ trước khi gửi lại.',
      schema: { type: 'integer', minimum: 0 },
    } } } : {}),
    content: { 'application/json': { schema: {
      allOf: [{ $ref: '#/components/schemas/Error' }, {
        type: 'object',
        properties: { code: { type: 'string', enum: codes } },
      }],
    } } },
  }]));
}

export const authModeErrors = ['INVALID_AUTH_COOKIES', 'INVALID_AUTH_MODE', 'AMBIGUOUS_AUTH'];
