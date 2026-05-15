import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  DecrementResponse,
  IncrementResponse,
  InitResponse,
  RiotMatchLookupRequest,
  RiotMatchResponse,
} from '../../shared/api';
import { isRiotPlatform, lookupLatestRiotMatch } from '../core/riot';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const api = new Hono();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readRiotLookupRequest = (payload: unknown): RiotMatchLookupRequest => {
  if (!isRecord(payload)) {
    throw new Error('Richiesta non valida.');
  }

  const gameName = payload.gameName;
  const tagLine = payload.tagLine;
  const platform = payload.platform;

  if (typeof gameName !== 'string' || typeof tagLine !== 'string') {
    throw new Error('Inserisci un Riot ID nel formato Nome#TAG.');
  }

  if (!isRiotPlatform(platform)) {
    throw new Error('Seleziona una regione Riot valida.');
  }

  return {
    gameName,
    tagLine,
    platform,
  };
};

api.get('/init', async (c) => {
  const { postId } = context;

  if (!postId) {
    console.error('API Init Error: postId not found in devvit context');
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const [count, username] = await Promise.all([
      redis.get('count'),
      reddit.getCurrentUsername(),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      postId: postId,
      count: count ? parseInt(count) : 0,
      username: username ?? 'anonymous',
    });
  } catch (error) {
    console.error(`API Init Error for post ${postId}:`, error);
    let errorMessage = 'Unknown error during initialization';
    if (error instanceof Error) {
      errorMessage = `Initialization failed: ${error.message}`;
    }
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage },
      400
    );
  }
});

api.post('/increment', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', 1);
  return c.json<IncrementResponse>({
    count,
    postId,
    type: 'increment',
  });
});

api.post('/decrement', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  const count = await redis.incrBy('count', -1);
  return c.json<DecrementResponse>({
    count,
    postId,
    type: 'decrement',
  });
});

api.post('/riot/latest-match', async (c) => {
  try {
    const payload: unknown = await c.req.json();
    const request = readRiotLookupRequest(payload);
    const response = await lookupLatestRiotMatch(request);
    return c.json<RiotMatchResponse>(response);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Non siamo riusciti a leggere la partita Riot.';

    return c.json<ErrorResponse>(
      {
        status: 'error',
        message,
      },
      400
    );
  }
});
