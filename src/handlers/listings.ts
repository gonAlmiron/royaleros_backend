import { PutCommand, GetCommand, DeleteCommand, UpdateCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { randomUUID } from 'crypto';
import { ddb, T }    from '../db';
import { ok, created, badRequest, unauthorized, notFound, body } from '../types';
import type { AppEvent } from '../types';

const VALID_CATEGORIES = ['moto', 'repuesto', 'accesorio', 'indumentaria', 'otro'] as const;

export async function list(event: AppEvent) {
  const { category, city, province, seller } = event.queryStringParameters ?? {};
  const res = await ddb.send(new ScanCommand({
    TableName: T.table,
    FilterExpression: 'begins_with(pk, :p)',
    ExpressionAttributeValues: { ':p': 'listing#' },
  }));

  let items = res.Items ?? [];
  if (seller) {
    items = items.filter(i => i.seller === seller);
  } else {
    items = items.filter(i => i.status === 'active');
  }
  if (category) items = items.filter(i => i.category === category);
  if (city)     items = items.filter(i => String(i.city ?? '').toLowerCase().includes(city.toLowerCase()));
  if (province) items = items.filter(i => String(i.province ?? '').toLowerCase().includes(province.toLowerCase()));

  items.sort((a, b) => new Date(b.createdAt as string).getTime() - new Date(a.createdAt as string).getTime());
  return ok({ listings: items });
}

export async function create(event: AppEvent, me: string | null) {
  if (!me) return unauthorized();

  const { title, description, price, category, city, province, images, contactPhone } = body<{
    title?: string; description?: string; price?: unknown; category?: string;
    city?: string; province?: string; images?: string[]; contactPhone?: string;
  }>(event);

  if (!title?.trim())                                         return badRequest('title required');
  const parsedPrice = Number(price);
  if (!price || isNaN(parsedPrice) || parsedPrice <= 0)      return badRequest('price must be a positive number');
  if (!category || !VALID_CATEGORIES.includes(category as typeof VALID_CATEGORIES[number])) return badRequest('category must be one of: moto, repuesto, accesorio, indumentaria, otro');
  if (!city?.trim())                                          return badRequest('city required');
  if (!province?.trim())                                      return badRequest('province required');

  const id = randomUUID();
  const item = {
    pk:           `listing#${id}`,
    id,
    seller:       me,
    title:        title.trim(),
    description:  description?.trim(),
    price:        parsedPrice,
    category,
    city:         city.trim(),
    province:     province.trim(),
    images:       images ?? [],
    status:       'active',
    contactPhone: contactPhone?.trim(),
    createdAt:    new Date().toISOString(),
  };

  await ddb.send(new PutCommand({ TableName: T.table, Item: item }));
  return created(item);
}

export async function getOne(_event: AppEvent, id: string) {
  const res = await ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `listing#${id}` } }));
  if (!res.Item) return notFound('Listing not found');
  return ok(res.Item);
}

export async function markSold(_event: AppEvent, id: string, me: string | null) {
  if (!me) return unauthorized();

  const res = await ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `listing#${id}` } }));
  if (!res.Item) return notFound('Listing not found');
  if (res.Item.seller !== me) return unauthorized('Not your listing');

  await ddb.send(new UpdateCommand({
    TableName: T.table,
    Key: { pk: `listing#${id}` },
    UpdateExpression: 'SET #s = :sold',
    ExpressionAttributeNames: { '#s': 'status' },
    ExpressionAttributeValues: { ':sold': 'sold' },
  }));
  return ok({ id, status: 'sold' });
}

export async function remove(_event: AppEvent, id: string, me: string | null) {
  if (!me) return unauthorized();

  const res = await ddb.send(new GetCommand({ TableName: T.table, Key: { pk: `listing#${id}` } }));
  if (!res.Item) return notFound('Listing not found');
  if (res.Item.seller !== me) return unauthorized('Not your listing');

  await ddb.send(new DeleteCommand({ TableName: T.table, Key: { pk: `listing#${id}` } }));
  return ok({});
}
