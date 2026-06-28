import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import bcrypt from 'bcryptjs';
import { ddb, T }  from '../db';
import { sign }    from '../jwt';
import { ok, badRequest, unauthorized, body } from '../types';
import type { AppEvent } from '../types';

export async function signup(event: AppEvent) {
  const { username, name, password, email, dob, whatsappNumber } = body<{
    username?: string; name?: string; password?: string; email?: string; dob?: string; whatsappNumber?: string;
  }>(event);

  if (!username?.trim() || !name?.trim() || !password) return badRequest('username, name, password required');

  const existing = await ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `user#${username}` } }));
  if (existing.Item) return badRequest('Username already taken');

  const passwordHash = await bcrypt.hash(password, 10);
  await ddb.send(new PutCommand({
    TableName: T.table,
    Item: { pk: `user#${username}`, username, name, passwordHash, email, dob, whatsappNumber, createdAt: new Date().toISOString() },
  }));

  return ok({ token: sign(username), username });
}

export async function login(event: AppEvent) {
  const { username, password } = body<{ username?: string; password?: string }>(event);
  if (!username || !password) return badRequest('username and password required');

  const res = await ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `user#${username}` } }));
  if (!res.Item) return unauthorized('Invalid credentials');

  const valid = await bcrypt.compare(password, res.Item.passwordHash as string);
  if (!valid) return unauthorized('Invalid credentials');

  return ok({ token: sign(username), username });
}
