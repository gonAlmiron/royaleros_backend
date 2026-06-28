import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2, Handler } from 'aws-lambda';
import { CORS }          from './types';
import { fromHeader }    from './jwt';
import * as auth         from './handlers/auth';
import * as profiles     from './handlers/profiles';
import * as posts        from './handlers/posts';
import * as events       from './handlers/events';
import * as listings     from './handlers/listings';
import * as upload       from './handlers/upload';

export const handler: Handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const method = event.requestContext.http.method;
  const path   = event.rawPath;

  if (method === 'OPTIONS') return { statusCode: 200, headers: CORS, body: '' };

  const username = fromHeader(event.headers?.authorization ?? event.headers?.Authorization);

  try {
    // Health
    if (method === 'GET'  && path === '/health') return { statusCode: 200, headers: CORS, body: JSON.stringify({ status: 'ok' }) };

    // Auth
    if (method === 'POST' && path === '/auth/signup') return auth.signup(event);
    if (method === 'POST' && path === '/auth/login')  return auth.login(event);

    // Upload — match before /posts/:username
    if (method === 'POST' && path === '/posts/upload') return upload.requestUpload(event, username);

    // Posts
    if (method === 'GET'  && path === '/posts')  return posts.getFeed(event);
    if (method === 'POST' && path === '/posts')  return posts.createPost(event, username);
    const postUser = path.match(/^\/posts\/([^/]+)$/);
    if (method === 'GET'  && postUser)           return posts.getUserPosts(event, postUser[1]);

    // Profiles
    if (method === 'GET'  && path === '/profiles') return profiles.list(event);
    if (method === 'POST' && path === '/profiles') return profiles.update(event, username);
    const profView   = path.match(/^\/profiles\/([^/]+)\/view$/);
    const profFollow = path.match(/^\/profiles\/([^/]+)\/follow$/);
    if (profView)                                       return profiles.view(event, profView[1], username);
    if (method === 'POST'   && profFollow)              return profiles.follow(event, profFollow[1], username);
    if (method === 'DELETE' && profFollow)              return profiles.unfollow(event, profFollow[1], username);

    // Events
    if (method === 'GET'  && path === '/events') return events.list(event);
    if (method === 'POST' && path === '/events') return events.create(event, username);
    const evAttend = path.match(/^\/events\/([^/]+)\/attend$/);
    const evSingle = path.match(/^\/events\/([^/]+)$/);
    if (method === 'POST'   && evAttend)         return events.attend(event, evAttend[1], username);
    if (method === 'DELETE' && evAttend)         return events.unattend(event, evAttend[1], username);
    if (method === 'GET'    && evSingle)         return events.get(event, evSingle[1]);

    // Listings
    if (method === 'GET'   && path === '/listings')            return listings.list(event);
    if (method === 'POST'  && path === '/listings')            return listings.create(event, username);
    const listSold   = path.match(/^\/listings\/([^/]+)\/sold$/);
    const listSingle = path.match(/^\/listings\/([^/]+)$/);
    if (method === 'PATCH'  && listSold)   return listings.markSold(event, listSold[1], username);
    if (method === 'DELETE' && listSingle) return listings.remove(event, listSingle[1], username);
    if (method === 'GET'    && listSingle) return listings.getOne(event, listSingle[1]);

    return { statusCode: 404, headers: CORS, body: JSON.stringify({ error: 'Not found' }) };
  } catch (e) {
    console.error('Unhandled error', e);
    return { statusCode: 500, headers: CORS, body: JSON.stringify({ error: 'Internal server error' }) };
  }
};
