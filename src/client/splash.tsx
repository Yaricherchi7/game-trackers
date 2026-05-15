import './index.css';

import { context, requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export const Splash = () => {
  return (
    <main className="min-h-screen bg-[#080b0f] text-white">
      <button
        className="flex min-h-screen w-full cursor-pointer items-stretch text-left"
        onClick={(event) => requestExpandedMode(event.nativeEvent, 'game')}
        type="button"
      >
        <section className="flex w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#10151d] px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                className="h-9 w-9 rounded-lg border border-white/12 bg-white object-contain p-1"
                src="/snoo.png"
                alt="Game Trackers"
              />
              <div>
                <p className="text-[0.68rem] font-black uppercase tracking-wide text-[#ff5d42]">
                  Game Trackers
                </p>
                <p className="text-xs text-white/54">
                  Hi {context.username ?? 'player'}
                </p>
              </div>
            </div>
            <span className="rounded-md border border-[#f4b44c]/35 bg-[#f4b44c]/12 px-2 py-1 text-xs font-black uppercase text-[#f4b44c]">
              Riot
            </span>
          </div>

          <div className="py-5">
            <p className="text-xs font-bold uppercase tracking-wide text-white/44">
              Latest match card
            </p>
            <h1 className="mt-2 max-w-[22rem] text-3xl font-black leading-none text-white">
              Freeze your LoL stats for Reddit.
            </h1>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-white/10 bg-white/8 p-3">
                <p className="text-[0.65rem] font-bold uppercase text-white/45">
                  KDA
                </p>
                <p className="mt-1 text-lg font-black text-white">6.33</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/8 p-3">
                <p className="text-[0.65rem] font-bold uppercase text-white/45">
                  CS
                </p>
                <p className="mt-1 text-lg font-black text-white">261</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-white/8 p-3">
                <p className="text-[0.65rem] font-bold uppercase text-white/45">
                  WR
                </p>
                <p className="mt-1 text-lg font-black text-white">62%</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <p className="text-xs font-semibold text-white/52">
              Tap to search a Riot ID
            </p>
            <span className="rounded-lg bg-[#ff5d42] px-3 py-2 text-xs font-black uppercase tracking-wide text-white">
              Open
            </span>
          </div>
        </section>
      </button>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
