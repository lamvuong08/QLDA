import bcrypt from 'bcryptjs';
export const hashPassword = (value, rounds = 12) => bcrypt.hash(value, rounds);
export const comparePassword = (value, hash) => bcrypt.compare(value, hash);
