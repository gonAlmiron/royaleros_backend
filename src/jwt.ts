import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET!;

export function sign(username: string): string {
  return jwt.sign({ sub: username }, SECRET, { expiresIn: '30d' });
}

export function verify(token: string): string | null {
  try {
    const p = jwt.verify(token, SECRET) as { sub: string };
    return p.sub;
  } catch { return null; }
}

export function fromHeader(authHeader?: string): string | null {
  if (!authHeader?.startsWith('Bearer ')) return null;
  return verify(authHeader.slice(7));
}
