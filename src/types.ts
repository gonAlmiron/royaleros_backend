import type { APIGatewayProxyEventV2 } from 'aws-lambda';

export type AppEvent  = APIGatewayProxyEventV2;
export type AppResult = { statusCode: number; headers: Record<string, string>; body: string };

export const CORS = {
  'Content-Type':                 'application/json',
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
};

export const ok         = (body: unknown):    AppResult => ({ statusCode: 200, headers: CORS, body: JSON.stringify(body) });
export const created    = (body: unknown):    AppResult => ({ statusCode: 201, headers: CORS, body: JSON.stringify(body) });
export const noContent  = ():                 AppResult => ({ statusCode: 204, headers: CORS, body: '' });
export const badRequest = (msg: string):      AppResult => ({ statusCode: 400, headers: CORS, body: JSON.stringify({ error: msg }) });
export const unauthorized = (msg = 'Unauthorized'): AppResult => ({ statusCode: 401, headers: CORS, body: JSON.stringify({ error: msg }) });
export const notFound   = (msg = 'Not found'): AppResult => ({ statusCode: 404, headers: CORS, body: JSON.stringify({ error: msg }) });
export const serverErr  = (msg = 'Server error'): AppResult => ({ statusCode: 500, headers: CORS, body: JSON.stringify({ error: msg }) });

export function body<T = Record<string, unknown>>(event: AppEvent): T {
  try { return JSON.parse(event.body ?? '{}') as T; }
  catch { return {} as T; }
}
