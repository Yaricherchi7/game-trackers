import { redis, settings } from '@devvit/web/server';
import type {
  RiotLatestMatch,
  RiotMatchLookupRequest,
  RiotMatchResponse,
  RiotPlatform,
  RiotPlayerProfile,
} from '../../shared/api';

type RegionalRouting = 'europe' | 'americas' | 'asia';

type PlatformConfig = {
  label: string;
  routing: RegionalRouting;
};

type RiotRank = {
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
};

type RiotAccount = {
  puuid: string;
  gameName: string;
  tagLine: string;
};

const platformConfig: Record<RiotPlatform, PlatformConfig> = {
  euw1: { label: 'EUW', routing: 'europe' },
  eun1: { label: 'EUNE', routing: 'europe' },
  na1: { label: 'NA', routing: 'americas' },
  kr: { label: 'KR', routing: 'asia' },
};

const queueNames: Record<number, string> = {
  400: 'Draft Pick',
  420: 'Ranked Solo/Duo',
  430: 'Blind Pick',
  440: 'Ranked Flex',
  450: 'ARAM',
  490: 'Quickplay',
  700: 'Clash',
  1700: 'Arena',
  1710: 'Arena',
};

const demoResponse: RiotMatchResponse = {
  type: 'riot-match',
  source: 'demo',
  profile: {
    gameName: 'Faker',
    tagLine: 'KR1',
    platform: 'kr',
    rank: 'CHALLENGER 912 LP',
    wins: 112,
    losses: 74,
  },
  match: {
    matchId: 'DEMO-RIOT-MATCH',
    championName: 'Azir',
    queueName: 'Ranked Solo/Duo',
    gameMode: 'CLASSIC',
    startedAt: '2026-05-15T18:00:00.000Z',
    durationSeconds: 1838,
    win: true,
    kills: 9,
    deaths: 2,
    assists: 11,
    creepScore: 274,
    goldEarned: 15420,
    visionScore: 31,
    teamPosition: 'MID',
  },
  shareText:
    'Faker#KR1 just froze a Ranked Solo/Duo win on Azir: 9/2/11, 274 CS, 31 vision score.',
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const getRecord = (
  record: Record<string, unknown>,
  key: string
): Record<string, unknown> | undefined => {
  const value = record[key];
  return isRecord(value) ? value : undefined;
};

const getString = (
  record: Record<string, unknown>,
  key: string
): string | undefined => {
  const value = record[key];
  return typeof value === 'string' ? value : undefined;
};

const getNumber = (
  record: Record<string, unknown>,
  key: string
): number | undefined => {
  const value = record[key];
  return typeof value === 'number' ? value : undefined;
};

const getBoolean = (
  record: Record<string, unknown>,
  key: string
): boolean | undefined => {
  const value = record[key];
  return typeof value === 'boolean' ? value : undefined;
};

const getRecords = (
  record: Record<string, unknown>,
  key: string
): Record<string, unknown>[] => {
  const value = record[key];
  return Array.isArray(value) ? value.filter(isRecord) : [];
};

const normalizeRiotIdPart = (value: string): string => value.trim();

export const isRiotPlatform = (value: unknown): value is RiotPlatform =>
  value === 'euw1' || value === 'na1' || value === 'eun1' || value === 'kr';

const buildShareText = (
  profile: RiotPlayerProfile,
  match: RiotLatestMatch
): string => {
  const result = match.win ? 'win' : 'loss';
  return `${profile.gameName}#${profile.tagLine} froze a ${match.queueName} ${result} on ${match.championName}: ${match.kills}/${match.deaths}/${match.assists}, ${match.creepScore} CS, ${match.visionScore} vision score.`;
};

const getApiKey = async (): Promise<string | undefined> => {
  const configured = await settings.get<string>('riot-api-key');
  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }

  const envKey = process.env.RIOT_API_KEY;
  return envKey && envKey.trim().length > 0 ? envKey.trim() : undefined;
};

const getJson = async (url: string, apiKey: string): Promise<unknown> => {
  const response = await fetch(url, {
    headers: {
      'X-Riot-Token': apiKey,
    },
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Riot ID non trovato per questa regione.');
    }

    if (response.status === 403) {
      throw new Error('La Riot API key non e valida o non e autorizzata.');
    }

    if (response.status === 429) {
      throw new Error('Rate limit Riot raggiunto. Riprova tra poco.');
    }

    throw new Error(`Riot API ha risposto con HTTP ${response.status}.`);
  }

  return response.json();
};

const readAccount = (payload: unknown): RiotAccount => {
  if (!isRecord(payload)) {
    throw new Error('Risposta account Riot non valida.');
  }

  const puuid = getString(payload, 'puuid');
  const gameName = getString(payload, 'gameName');
  const tagLine = getString(payload, 'tagLine');

  if (!puuid || !gameName || !tagLine) {
    throw new Error('Account Riot incompleto.');
  }

  return { puuid, gameName, tagLine };
};

const readMatchIds = (payload: unknown): string[] => {
  if (!Array.isArray(payload)) {
    return [];
  }

  return payload.filter((value) => typeof value === 'string');
};

const readRanks = (payload: unknown): RiotRank | undefined => {
  if (!Array.isArray(payload)) {
    return undefined;
  }

  const entries = payload.filter(isRecord);
  const soloQueue =
    entries.find((entry) => getString(entry, 'queueType') === 'RANKED_SOLO_5x5') ??
    entries[0];

  if (!soloQueue) {
    return undefined;
  }

  const tier = getString(soloQueue, 'tier');
  const rank = getString(soloQueue, 'rank');
  const leaguePoints = getNumber(soloQueue, 'leaguePoints');
  const wins = getNumber(soloQueue, 'wins');
  const losses = getNumber(soloQueue, 'losses');

  if (!tier || !rank || leaguePoints === undefined) {
    return undefined;
  }

  return {
    tier,
    rank,
    leaguePoints,
    wins: wins ?? 0,
    losses: losses ?? 0,
  };
};

const readCachedProfile = (
  payload: Record<string, unknown>
): RiotPlayerProfile | undefined => {
  const platform = getString(payload, 'platform');
  const gameName = getString(payload, 'gameName');
  const tagLine = getString(payload, 'tagLine');
  const rank = getString(payload, 'rank');
  const wins = getNumber(payload, 'wins');
  const losses = getNumber(payload, 'losses');

  if (
    !gameName ||
    !tagLine ||
    !rank ||
    wins === undefined ||
    losses === undefined ||
    !isRiotPlatform(platform)
  ) {
    return undefined;
  }

  return {
    gameName,
    tagLine,
    platform,
    rank,
    wins,
    losses,
  };
};

const readCachedMatch = (
  payload: Record<string, unknown>
): RiotLatestMatch | undefined => {
  const matchId = getString(payload, 'matchId');
  const championName = getString(payload, 'championName');
  const queueName = getString(payload, 'queueName');
  const gameMode = getString(payload, 'gameMode');
  const startedAt = getString(payload, 'startedAt');
  const durationSeconds = getNumber(payload, 'durationSeconds');
  const win = getBoolean(payload, 'win');
  const kills = getNumber(payload, 'kills');
  const deaths = getNumber(payload, 'deaths');
  const assists = getNumber(payload, 'assists');
  const creepScore = getNumber(payload, 'creepScore');
  const goldEarned = getNumber(payload, 'goldEarned');
  const visionScore = getNumber(payload, 'visionScore');
  const teamPosition = getString(payload, 'teamPosition');

  if (
    !matchId ||
    !championName ||
    !queueName ||
    !gameMode ||
    !startedAt ||
    durationSeconds === undefined ||
    win === undefined ||
    kills === undefined ||
    deaths === undefined ||
    assists === undefined ||
    creepScore === undefined ||
    goldEarned === undefined ||
    visionScore === undefined ||
    !teamPosition
  ) {
    return undefined;
  }

  return {
    matchId,
    championName,
    queueName,
    gameMode,
    startedAt,
    durationSeconds,
    win,
    kills,
    deaths,
    assists,
    creepScore,
    goldEarned,
    visionScore,
    teamPosition,
  };
};

const readCachedResponse = (payload: unknown): RiotMatchResponse | undefined => {
  if (!isRecord(payload) || payload.type !== 'riot-match') {
    return undefined;
  }

  const profilePayload = getRecord(payload, 'profile');
  const matchPayload = getRecord(payload, 'match');
  const shareText = getString(payload, 'shareText');

  if (!profilePayload || !matchPayload || !shareText) {
    return undefined;
  }

  const profile = readCachedProfile(profilePayload);
  const match = readCachedMatch(matchPayload);

  if (!profile || !match) {
    return undefined;
  }

  return {
    type: 'riot-match',
    source: 'cache',
    profile,
    match,
    shareText,
  };
};

const readLatestMatch = (payload: unknown, puuid: string): RiotLatestMatch => {
  if (!isRecord(payload)) {
    throw new Error('Risposta match Riot non valida.');
  }

  const metadata = getRecord(payload, 'metadata');
  const info = getRecord(payload, 'info');
  if (!metadata || !info) {
    throw new Error('Match Riot incompleto.');
  }

  const matchId = getString(metadata, 'matchId') ?? 'RIOT-MATCH';
  const participant = getRecords(info, 'participants').find(
    (entry) => getString(entry, 'puuid') === puuid
  );

  if (!participant) {
    throw new Error('Giocatore non trovato dentro il match recente.');
  }

  const startedAt = new Date(getNumber(info, 'gameStartTimestamp') ?? Date.now());
  const queueId = getNumber(info, 'queueId') ?? 0;
  const creepScore =
    (getNumber(participant, 'totalMinionsKilled') ?? 0) +
    (getNumber(participant, 'neutralMinionsKilled') ?? 0);

  return {
    matchId,
    championName: getString(participant, 'championName') ?? 'Unknown',
    queueName: queueNames[queueId] ?? `Queue ${queueId}`,
    gameMode: getString(info, 'gameMode') ?? 'UNKNOWN',
    startedAt: startedAt.toISOString(),
    durationSeconds: getNumber(info, 'gameDuration') ?? 0,
    win: getBoolean(participant, 'win') ?? false,
    kills: getNumber(participant, 'kills') ?? 0,
    deaths: getNumber(participant, 'deaths') ?? 0,
    assists: getNumber(participant, 'assists') ?? 0,
    creepScore,
    goldEarned: getNumber(participant, 'goldEarned') ?? 0,
    visionScore: getNumber(participant, 'visionScore') ?? 0,
    teamPosition:
      getString(participant, 'teamPosition') ??
      getString(participant, 'individualPosition') ??
      'FILL',
  };
};

export const lookupLatestRiotMatch = async (
  request: RiotMatchLookupRequest
): Promise<RiotMatchResponse> => {
  const config = platformConfig[request.platform];
  const gameName = normalizeRiotIdPart(request.gameName);
  const tagLine = normalizeRiotIdPart(request.tagLine);

  if (!gameName || !tagLine) {
    throw new Error('Inserisci un Riot ID nel formato Nome#TAG.');
  }

  const cacheKey = `riot:last-match:${request.platform}:${gameName.toLowerCase()}:${tagLine.toLowerCase()}`;
  const cached = await redis.get(cacheKey);
  if (cached) {
    const parsed: unknown = JSON.parse(cached);
    const cachedResponse = readCachedResponse(parsed);
    if (cachedResponse) {
      return cachedResponse;
    }
  }

  const apiKey = await getApiKey();
  if (!apiKey) {
    return {
      ...demoResponse,
      profile: {
        ...demoResponse.profile,
        gameName,
        tagLine,
        platform: request.platform,
      },
      shareText: buildShareText(
        {
          ...demoResponse.profile,
          gameName,
          tagLine,
          platform: request.platform,
        },
        demoResponse.match
      ),
    };
  }

  const accountUrl = `https://${config.routing}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
  const account = readAccount(await getJson(accountUrl, apiKey));

  const matchIdsUrl = `https://${config.routing}.api.riotgames.com/lol/match/v5/matches/by-puuid/${encodeURIComponent(account.puuid)}/ids?start=0&count=1`;
  const matchIds = readMatchIds(await getJson(matchIdsUrl, apiKey));
  const matchId = matchIds[0];
  if (!matchId) {
    throw new Error('Nessuna partita recente trovata per questo Riot ID.');
  }

  const [matchPayload, ranksPayload] = await Promise.all([
    getJson(
      `https://${config.routing}.api.riotgames.com/lol/match/v5/matches/${encodeURIComponent(matchId)}`,
      apiKey
    ),
    getJson(
      `https://${request.platform}.api.riotgames.com/lol/league/v4/entries/by-puuid/${encodeURIComponent(account.puuid)}`,
      apiKey
    ),
  ]);

  const latestMatch = readLatestMatch(matchPayload, account.puuid);
  const rank = readRanks(ranksPayload);
  const profile: RiotPlayerProfile = {
    gameName: account.gameName,
    tagLine: account.tagLine,
    platform: request.platform,
    rank: rank ? `${rank.tier} ${rank.rank} ${rank.leaguePoints} LP` : 'Unranked',
    wins: rank?.wins ?? 0,
    losses: rank?.losses ?? 0,
  };
  const response: RiotMatchResponse = {
    type: 'riot-match',
    source: 'riot',
    profile,
    match: latestMatch,
    shareText: buildShareText(profile, latestMatch),
  };

  await redis.set(cacheKey, JSON.stringify(response), {
    expiration: new Date(Date.now() + 120_000),
  });

  return response;
};

export const getRiotPlatformLabel = (platform: RiotPlatform): string =>
  platformConfig[platform].label;
