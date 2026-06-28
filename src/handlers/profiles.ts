import { GetCommand, PutCommand, UpdateCommand, DeleteCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, T }  from '../db';
import { ok, badRequest, unauthorized, notFound, body } from '../types';
import type { AppEvent } from '../types';

function safe(user: Record<string, unknown>) {
  const { passwordHash: _, pk: __, ...rest } = user;
  return rest;
}

export async function list(event: AppEvent) {
  const { location, search } = event.queryStringParameters ?? {};
  const res = await ddb.send(new ScanCommand({
    TableName: T.table,
    FilterExpression: 'begins_with(pk, :p)',
    ExpressionAttributeValues: { ':p': 'user#' },
  }));
  let items = (res.Items ?? []).map(safe);
  if (location) items = items.filter(u => String(u.location ?? '').toLowerCase().includes(location.toLowerCase()));
  if (search)   items = items.filter(u => String(u.username).toLowerCase().includes(search.toLowerCase()) || String(u.name ?? '').toLowerCase().includes(search.toLowerCase()));
  return ok({ profiles: items });
}

export async function view(event: AppEvent, target: string, me: string | null) {
  const [userRes, followersRes, followingRes, postsRes] = await Promise.all([
    ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `user#${target}` } })),
    ddb.send(new ScanCommand({ TableName: T.table, FilterExpression: 'begins_with(pk, :p) AND following = :u', ExpressionAttributeValues: { ':p': 'follow#', ':u': target }, Select: 'COUNT' })),
    ddb.send(new ScanCommand({ TableName: T.table, FilterExpression: 'begins_with(pk, :p) AND follower = :u', ExpressionAttributeValues: { ':p': 'follow#', ':u': target }, Select: 'COUNT' })),
    ddb.send(new ScanCommand({ TableName: T.table, FilterExpression: 'begins_with(pk, :p) AND username = :u', ExpressionAttributeValues: { ':p': 'post#', ':u': target }, Select: 'COUNT' })),
  ]);

  if (!userRes.Item) return notFound('User not found');

  let isFollowing = false;
  if (me && me !== target) {
    const f = await ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `follow#${me}#${target}` } }));
    isFollowing = !!f.Item;
  }

  return ok({
    ...safe(userRes.Item),
    followerCount:  followersRes.Count ?? 0,
    followingCount: followingRes.Count ?? 0,
    postCount:      postsRes.Count ?? 0,
    isFollowing,
  });
}

export async function update(event: AppEvent, me: string | null) {
  if (!me) return unauthorized();
  const { name, bio, location, motorcycleModel, motorcycleYear, interests, pictureUrls, whatsappNumber } = body<Record<string, unknown>>(event);
  if (!name) return badRequest('name required');

  await ddb.send(new UpdateCommand({
    TableName: T.table,
    Key: { pk: `user#${me}` },
    UpdateExpression: 'SET #n = :name, bio = :bio, #loc = :loc, motorcycleModel = :mm, motorcycleYear = :my, interests = :int, pictureUrls = :pu, whatsappNumber = :wa',
    ExpressionAttributeNames: { '#n': 'name', '#loc': 'location' },
    ExpressionAttributeValues: { ':name': name, ':bio': bio ?? null, ':loc': location ?? null, ':mm': motorcycleModel ?? null, ':my': motorcycleYear ?? null, ':int': interests ?? null, ':pu': pictureUrls ?? null, ':wa': whatsappNumber ?? null },
  }));

  const res = await ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `user#${me}` } }));
  return ok(safe(res.Item!));
}

export async function follow(_event: AppEvent, target: string, me: string | null) {
  if (!me) return unauthorized();
  if (me === target) return badRequest('Cannot follow yourself');
  await ddb.send(new PutCommand({ TableName: T.table, Item: { pk: `follow#${me}#${target}`, follower: me, following: target } }));
  return ok({});
}

export async function unfollow(_event: AppEvent, target: string, me: string | null) {
  if (!me) return unauthorized();
  await ddb.send(new DeleteCommand({ TableName: T.table, Key: { pk: `follow#${me}#${target}` } }));
  return ok({});
}
