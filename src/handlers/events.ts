import { PutCommand, GetCommand, DeleteCommand, UpdateCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { randomUUID } from 'crypto';
import { ddb, T }    from '../db';
import { ok, badRequest, unauthorized, notFound, body } from '../types';
import type { AppEvent } from '../types';

export async function list(event: AppEvent) {
  const { type, city } = event.queryStringParameters ?? {};
  const res = await ddb.send(new ScanCommand({
    TableName: T.table,
    FilterExpression: 'begins_with(pk, :p)',
    ExpressionAttributeValues: { ':p': 'event#' },
  }));

  let items = res.Items ?? [];
  if (type) items = items.filter(e => e.type === type);
  if (city) items = items.filter(e => String(e.city ?? '').toLowerCase().includes(city.toLowerCase()));
  items.sort((a, b) => new Date(a.date as string).getTime() - new Date(b.date as string).getTime());
  return ok({ events: items });
}

export async function get(_event: AppEvent, id: string) {
  const res = await ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `event#${id}` } }));
  if (!res.Item) return notFound('Event not found');
  return ok(res.Item);
}

export async function create(event: AppEvent, me: string | null) {
  if (!me) return unauthorized();

  const { title, description, type, city, date, route, meetPoint } = body<{
    title?: string; description?: string; type?: string; city?: string;
    date?: string; route?: string; meetPoint?: string;
  }>(event);

  if (!title?.trim() || !city?.trim() || !date?.trim() || !type) return badRequest('title, city, date, type required');

  const id = randomUUID();
  const ev = {
    pk:          `event#${id}`,
    id,
    title:       title.trim(),
    description: description?.trim(),
    type,
    city:        city.trim(),
    date:        date.trim(),
    route:       route?.trim(),
    meetPoint:   meetPoint?.trim(),
    createdBy:   me,
    attendees:   0,
    createdAt:   new Date().toISOString(),
  };

  await ddb.send(new PutCommand({ TableName: T.table, Item: ev }));
  return ok(ev);
}

export async function attend(_event: AppEvent, eventId: string, me: string | null) {
  if (!me) return unauthorized();

  const res = await ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `event#${eventId}` } }));
  if (!res.Item) return notFound('Event not found');

  await Promise.all([
    ddb.send(new PutCommand({ TableName: T.table, Item: { pk: `attendee#${eventId}#${me}`, eventId, username: me } })),
    ddb.send(new UpdateCommand({
      TableName: T.table,
      Key: { pk: `event#${eventId}` },
      UpdateExpression: 'SET attendees = attendees + :one',
      ExpressionAttributeValues: { ':one': 1 },
    })),
  ]);
  return ok({});
}

export async function unattend(_event: AppEvent, eventId: string, me: string | null) {
  if (!me) return unauthorized();

  await Promise.all([
    ddb.send(new DeleteCommand({ TableName: T.table, Key: { pk: `attendee#${eventId}#${me}` } })),
    ddb.send(new UpdateCommand({
      TableName: T.table,
      Key: { pk: `event#${eventId}` },
      UpdateExpression: 'SET attendees = if_not_exists(attendees, :zero) - :one',
      ConditionExpression: 'attendees > :zero',
      ExpressionAttributeValues: { ':one': 1, ':zero': 0 },
    })).catch(() => {}),
  ]);
  return ok({});
}
