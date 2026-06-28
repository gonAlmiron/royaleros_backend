import { PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { randomUUID } from 'crypto';
import { ddb, T }    from '../db';
import { ok, unauthorized, body } from '../types';
import type { AppEvent } from '../types';

export async function getFeed(_event: AppEvent) {
  const res = await ddb.send(new ScanCommand({
    TableName: T.table,
    FilterExpression: 'begins_with(pk, :p)',
    ExpressionAttributeValues: { ':p': 'post#' },
  }));
  const posts = (res.Items ?? []).sort((a, b) =>
    new Date(b.createdAt as string).getTime() - new Date(a.createdAt as string).getTime()
  );
  return ok({ posts });
}

export async function getUserPosts(_event: AppEvent, username: string) {
  const res = await ddb.send(new ScanCommand({
    TableName: T.table,
    FilterExpression: 'begins_with(pk, :p) AND username = :u',
    ExpressionAttributeValues: { ':p': 'post#', ':u': username },
  }));
  const posts = (res.Items ?? []).sort((a, b) =>
    new Date(b.createdAt as string).getTime() - new Date(a.createdAt as string).getTime()
  );
  return ok({ posts });
}

export async function createPost(event: AppEvent, me: string | null) {
  if (!me) return unauthorized();
  const { caption, imageUrl } = body<{ caption?: string; imageUrl?: string }>(event);

  const id = randomUUID();
  const post = {
    pk:        `post#${id}`,
    id,
    username:  me,
    caption:   caption?.trim() || undefined,
    imageUrl:  imageUrl || undefined,
    createdAt: new Date().toISOString(),
  };

  await ddb.send(new PutCommand({ TableName: T.table, Item: post }));
  return ok(post);
}
