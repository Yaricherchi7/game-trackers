import './index.css';

import { showShareSheet, showToast } from '@devvit/web/client';
import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type {
  RiotMatchResponse,
  RiotPlatform,
  RiotMatchLookupRequest,
} from '../shared/api';

type RiotPlatformOption = {
  value: RiotPlatform;
  label: string;
  region: string;
};

type LookupState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: RiotMatchResponse }
  | { status: 'error'; message: string };

const platforms: RiotPlatformOption[] = [
  { value: 'euw1', label: 'EUW', region: 'Europe West' },
  { value: 'eun1', label: 'EUNE', region: 'Europe Nordic' },
  { value: 'na1', label: 'NA', region: 'North America' },
  { value: 'kr', label: 'KR', region: 'Korea' },
];

const defaultMatch: RiotMatchResponse = {
  type: 'riot-match',
  source: 'demo',
  profile: {
    gameName: 'Caps',
    tagLine: 'EUW',
    platform: 'euw1',
    rank: 'CHALLENGER 734 LP',
    wins: 86,
    losses: 52,
  },
  match: {
    matchId: 'PREVIEW-RIOT-MATCH',
    championName: 'Syndra',
    queueName: 'Ranked Solo/Duo',
    gameMode: 'CLASSIC',
    startedAt: '2026-05-15T18:00:00.000Z',
    durationSeconds: 1684,
    win: true,
    kills: 11,
    deaths: 3,
    assists: 8,
    creepScore: 261,
    goldEarned: 14780,
    visionScore: 28,
    teamPosition: 'MID',
  },
  shareText:
    'Caps#EUW froze a Ranked Solo/Duo win on Syndra: 11/3/8, 261 CS, 28 vision score.',
};

const formatDuration = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
};

const formatDate = (value: string): string =>
  new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));

const splitRiotId = (
  riotId: string
): Pick<RiotMatchLookupRequest, 'gameName' | 'tagLine'> | undefined => {
  const parts = riotId.split('#');
  const gameName = parts[0]?.trim();
  const tagLine = parts[1]?.trim();

  if (!gameName || !tagLine || parts.length !== 2) {
    return undefined;
  }

  return { gameName, tagLine };
};

const getWinRate = (wins: number, losses: number): string => {
  const total = wins + losses;
  if (total === 0) {
    return '0%';
  }

  return `${Math.round((wins / total) * 100)}%`;
};

const getKda = (kills: number, deaths: number, assists: number): string => {
  const denominator = deaths === 0 ? 1 : deaths;
  return ((kills + assists) / denominator).toFixed(2);
};

const StatTile = ({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) => (
  <div className="min-h-20 rounded-lg border border-white/10 bg-white/8 p-3">
    <p className="text-[0.68rem] font-semibold uppercase tracking-wide text-white/55">
      {label}
    </p>
    <p className="mt-2 text-xl font-black leading-none text-white">{value}</p>
  </div>
);

const MatchCard = ({ data }: { data: RiotMatchResponse }) => {
  const { profile, match } = data;
  const platform = platforms.find((option) => option.value === profile.platform);
  const resultColor = match.win
    ? 'border-emerald-300/50 bg-emerald-300/12 text-emerald-100'
    : 'border-red-300/50 bg-red-300/12 text-red-100';

  return (
    <section className="rounded-lg border border-white/12 bg-[#121821] p-4 shadow-2xl shadow-black/30 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-cyan-300/35 bg-cyan-300/12 px-2 py-1 text-xs font-bold uppercase text-cyan-100">
              {platform?.label ?? profile.platform.toUpperCase()}
            </span>
            <span
              className={`rounded-md border px-2 py-1 text-xs font-bold uppercase ${resultColor}`}
            >
              {match.win ? 'Victory' : 'Defeat'}
            </span>
            <span className="rounded-md border border-white/10 bg-white/8 px-2 py-1 text-xs font-semibold uppercase text-white/60">
              {data.source === 'demo' ? 'Demo data' : data.source}
            </span>
          </div>
          <h1 className="mt-4 text-3xl font-black leading-tight text-white sm:text-5xl">
            {profile.gameName}
            <span className="text-[#f4b44c]">#{profile.tagLine}</span>
          </h1>
          <p className="mt-2 text-sm font-medium text-white/62">
            {profile.rank} · {profile.wins}W {profile.losses}L ·{' '}
            {getWinRate(profile.wins, profile.losses)} WR
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#1b2330] px-4 py-3 text-left sm:text-right">
          <p className="text-xs font-bold uppercase tracking-wide text-white/50">
            Last match
          </p>
          <p className="mt-1 text-sm font-semibold text-white">
            {formatDate(match.startedAt)}
          </p>
          <p className="text-xs text-white/50">
            {formatDuration(match.durationSeconds)} · {match.teamPosition}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-lg border border-[#f4b44c]/30 bg-[#2a1f16] p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-[#f4b44c]">
            Champion
          </p>
          <div className="mt-3 flex items-end justify-between gap-4">
            <div>
              <p className="text-4xl font-black leading-none text-white sm:text-6xl">
                {match.championName}
              </p>
              <p className="mt-2 text-sm font-medium text-white/62">
                {match.queueName} · {match.gameMode}
              </p>
            </div>
            <div className="grid h-20 w-20 place-items-center rounded-lg border border-[#f4b44c]/35 bg-[#f4b44c]/12 text-3xl font-black text-[#f4b44c]">
              {match.championName.slice(0, 2).toUpperCase()}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <StatTile
            label="K / D / A"
            value={`${match.kills}/${match.deaths}/${match.assists}`}
          />
          <StatTile
            label="KDA"
            value={getKda(match.kills, match.deaths, match.assists)}
          />
          <StatTile label="CS" value={match.creepScore} />
          <StatTile label="Vision" value={match.visionScore} />
        </div>
      </div>
    </section>
  );
};

export const App = () => {
  const [riotId, setRiotId] = useState('Caps#EUW');
  const [platform, setPlatform] = useState<RiotPlatform>('euw1');
  const [lookupState, setLookupState] = useState<LookupState>({
    status: 'success',
    data: defaultMatch,
  });

  const activeData = useMemo(() => {
    if (lookupState.status === 'success') {
      return lookupState.data;
    }

    return defaultMatch;
  }, [lookupState]);

  const searchLatestMatch = async () => {
    const riotIdParts = splitRiotId(riotId);

    if (!riotIdParts) {
      setLookupState({
        status: 'error',
        message: 'Usa il formato Riot ID: Nome#TAG.',
      });
      return;
    }

    setLookupState({ status: 'loading' });

    try {
      const response = await fetch('/api/riot/latest-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...riotIdParts,
          platform,
        }),
      });

      const payload: RiotMatchResponse | { status: 'error'; message: string } =
        await response.json();

      if (!response.ok) {
        const message =
          'message' in payload
            ? payload.message
            : 'Non siamo riusciti a trovare questa partita.';
        setLookupState({ status: 'error', message });
        return;
      }

      if (!('type' in payload) || payload.type !== 'riot-match') {
        setLookupState({
          status: 'error',
          message: 'Risposta Riot non valida.',
        });
        return;
      }

      setLookupState({ status: 'success', data: payload });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Errore inatteso durante la ricerca.';
      setLookupState({ status: 'error', message });
    }
  };

  const shareMatch = async () => {
    try {
      await showShareSheet({
        title: 'Latest Riot match',
        text: activeData.shareText,
        data: activeData.shareText,
      });
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : 'Condivisione non disponibile ora.'
      );
    }
  };

  return (
    <main className="min-h-screen bg-[#080b0f] text-white">
      <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 py-4 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              className="h-10 w-10 rounded-lg border border-white/12 bg-white object-contain p-1"
              src="/snoo.png"
              alt="Game Trackers"
            />
            <div>
              <p className="text-xs font-black uppercase tracking-wide text-[#ff5d42]">
                Game Trackers
              </p>
              <p className="text-sm text-white/55">Freeze your latest match</p>
            </div>
          </div>
          <button
            className="h-10 rounded-lg border border-white/12 bg-white/8 px-3 text-sm font-bold text-white transition hover:bg-white/14"
            onClick={shareMatch}
            type="button"
          >
            Share
          </button>
        </header>

        <section className="grid gap-6 lg:grid-cols-[0.92fr_1.08fr] lg:items-start">
          <div className="rounded-lg border border-white/12 bg-[#10151d] p-4 sm:p-5">
            <p className="text-xs font-black uppercase tracking-wide text-[#f4b44c]">
              Riot lookup
            </p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-white sm:text-4xl">
              Cerca un giocatore, cattura l'ultima partita, condividila su
              Reddit.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/62">
              Inserisci un Riot ID, scegli la regione e genera una card pronta
              da postare nei subreddit gaming.
            </p>

            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-white/50">
                  Riot ID
                </span>
                <input
                  className="mt-2 h-12 w-full rounded-lg border border-white/12 bg-[#080b0f] px-4 text-base font-bold text-white outline-none transition placeholder:text-white/28 focus:border-[#f4b44c]"
                  onChange={(event) => setRiotId(event.target.value)}
                  placeholder="Nome#TAG"
                  value={riotId}
                />
              </label>

              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-white/50">
                  Region
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {platforms.map((option) => (
                    <button
                      className={`h-14 rounded-lg border px-3 text-left transition ${
                        platform === option.value
                          ? 'border-[#f4b44c] bg-[#f4b44c]/16'
                          : 'border-white/10 bg-white/7 hover:bg-white/12'
                      }`}
                      key={option.value}
                      onClick={() => setPlatform(option.value)}
                      type="button"
                    >
                      <span className="block text-sm font-black text-white">
                        {option.label}
                      </span>
                      <span className="block truncate text-xs text-white/48">
                        {option.region}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                className="h-12 w-full rounded-lg bg-[#ff5d42] px-4 text-sm font-black uppercase tracking-wide text-white transition hover:bg-[#f04c2d] disabled:cursor-not-allowed disabled:bg-white/16 disabled:text-white/42"
                disabled={lookupState.status === 'loading'}
                onClick={searchLatestMatch}
                type="button"
              >
                {lookupState.status === 'loading'
                  ? 'Searching...'
                  : 'Freeze latest match'}
              </button>

              {lookupState.status === 'error' ? (
                <p className="rounded-lg border border-red-300/30 bg-red-300/10 p-3 text-sm font-semibold text-red-100">
                  {lookupState.message}
                </p>
              ) : null}
            </div>
          </div>

          <MatchCard data={activeData} />
        </section>

        <section className="grid gap-3 pb-5 sm:grid-cols-3">
          <StatTile label="Provider" value="Riot API" />
          <StatTile label="Cache" value="120s" />
          <StatTile label="Next" value="PUBG / TFT" />
        </section>
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
