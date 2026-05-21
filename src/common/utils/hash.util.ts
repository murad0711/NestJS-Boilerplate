import * as bcrypt from 'bcrypt';

export async function hashPassword(password: string): Promise<string> {
  const saltOrRounds = 10;
  return await bcrypt.hash(password, saltOrRounds);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

export async function hashToken(token: string): Promise<string> {
  const saltOrRounds = 10;
  return await bcrypt.hash(token, saltOrRounds);
}

export async function compareToken(token: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(token, hash);
}
