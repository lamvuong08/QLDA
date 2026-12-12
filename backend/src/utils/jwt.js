import jwt from 'jsonwebtoken';
export function createTokens(config) {
  return {
    sign(user) {
      return jwt.sign({ role: user.role }, config.jwtSecret, {
        algorithm: 'HS256', subject: String(user.user_id), expiresIn: config.jwtExpiresIn,
        issuer: 'moc-an-spa', audience: 'moc-an-spa-client',
      });
    },
    verify(token) {
      const payload = jwt.verify(token, config.jwtSecret, {
        algorithms: ['HS256'], issuer: 'moc-an-spa', audience: 'moc-an-spa-client',
      });
      if (!/^[1-9]\d*$/.test(payload.sub) || !Number.isSafeInteger(Number(payload.sub))) throw new Error('Invalid subject');
      return payload;
    },
  };
}
