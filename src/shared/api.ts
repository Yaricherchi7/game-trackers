export type InitResponse = {
  type: 'init';
  postId: string;
  count: number;
  username: string;
};

export type IncrementResponse = {
  type: 'increment';
  postId: string;
  count: number;
};

export type DecrementResponse = {
  type: 'decrement';
  postId: string;
  count: number;
};

export type RiotPlatform = 'euw1' | 'na1' | 'eun1' | 'kr';

export type RiotMatchLookupRequest = {
  gameName: string;
  tagLine: string;
  platform: RiotPlatform;
};

export type RiotPlayerProfile = {
  gameName: string;
  tagLine: string;
  platform: RiotPlatform;
  rank: string;
  wins: number;
  losses: number;
};

export type RiotLatestMatch = {
  matchId: string;
  championName: string;
  queueName: string;
  gameMode: string;
  startedAt: string;
  durationSeconds: number;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  creepScore: number;
  goldEarned: number;
  visionScore: number;
  teamPosition: string;
};

export type RiotMatchResponse = {
  type: 'riot-match';
  source: 'riot' | 'cache' | 'demo';
  profile: RiotPlayerProfile;
  match: RiotLatestMatch;
  shareText: string;
};
