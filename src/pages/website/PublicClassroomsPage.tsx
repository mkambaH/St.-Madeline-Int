import React, { useState } from 'react';
import { Compass } from 'lucide-react';
import {
  CLASSROOM_SCHEDULES,
  TOUR_STOPS,
  type AgeGroupKey,
} from '../../components/website/websiteData';
import { EducatorAvatar, SiteImage } from '../../components/website/WebsiteShell';

export function PublicClassroomsPage({
  onOpenTourModal,
}: {
  onOpenTourModal: () => void;
}) {
  const [activeStopIdx, setActiveStopIdx] = useState(0);
  const [activeHotspotIdx, setActiveHotspotIdx] = useState(0);
  const [scheduleKey, setScheduleKey] = useState<AgeGroupKey>('toddlers');

  const stop = TOUR_STOPS[activeStopIdx];
  const hotspot = stop.hotspots[activeHotspotIdx] || stop.hotspots[0];
  const scheduleRows = CLASSROOM_SCHEDULES[scheduleKey];

  const handleSelectStop = (idx: number) => {
    setActiveStopIdx(idx);
    setActiveHotspotIdx(0);
  };

  return (
    <>
      {/* Virtual Campus Tour Explorer */}
      <section className="max-w-7xl w-full mx-auto px-4 md:px-6 py-8 md:py-12">
        <div className="flex flex-col gap-2 mb-8">
          <h1 className="font-display text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold text-[#261817]">
            Interactive Campus Tour &amp; Studios
          </h1>
          <p className="text-sm sm:text-base text-[#59413F] max-w-prose">
            Step inside our four learning spaces. Select a studio stop, then tap any hotspot to
            inspect safety, materials, and daily learning goals.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Stop Selector */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="flex lg:flex-col gap-2.5 overflow-x-auto pb-1 lg:pb-0">
              {TOUR_STOPS.map((item, idx) => {
                const active = idx === activeStopIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectStop(idx)}
                    className={`text-left p-4 rounded-xl transition-colors duration-150 shrink-0 min-w-[210px] lg:min-w-0 lg:w-full ${
                      active
                        ? 'bg-[#7A0012] text-white shadow-sm'
                        : 'bg-white text-[#261817] border border-[#E1BFBC]/60 hover:bg-[#FFF0EF]'
                    }`}
                  >
                    <p
                      className={`font-spline text-xs ${
                        active ? 'text-[#FFEDEB]/90' : 'text-[#003F52]'
                      }`}
                    >
                      {item.stopLabel}
                    </p>
                    <p className="text-base sm:text-lg font-semibold mt-0.5">{item.title}</p>
                  </button>
                );
              })}
            </div>

            {/* Hotspot Detail Box */}
            <div className="p-5 rounded-xl bg-[#FFF0EF] border border-[#E1BFBC]/70">
              <div className="flex items-center gap-1.5 text-[#003F52] mb-1.5">
                <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold tracking-wide">Hotspot Detail</span>
              </div>
              <h2 className="text-lg font-semibold text-[#261817]">{hotspot.title}</h2>
              <p className="text-sm text-[#59413F] mt-1 leading-relaxed">{hotspot.desc}</p>
            </div>
          </div>

          {/* Interactive Tour Viewport */}
          <div className="lg:col-span-8 relative rounded-2xl overflow-hidden bg-white border border-[#E1BFBC]/60 shadow-md">
            <SiteImage
              src={stop.img}
              alt={stop.imgAlt}
              className="w-full h-64 sm:h-80 md:h-[460px] object-cover"
            />

            {/* Clickable Hotspots */}
            <button
              type="button"
              onClick={() => setActiveHotspotIdx(0)}
              className={`absolute top-1/3 left-6 sm:left-1/4 inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-full shadow-md border transition-transform duration-150 hover:scale-105 text-xs font-semibold whitespace-nowrap ${
                activeHotspotIdx === 0
                  ? 'bg-[#7A0012] text-white border-[#7A0012]'
                  : 'bg-white/95 text-[#7A0012] border-[#E1BFBC]'
              }`}
            >
              <span>{stop.hotspots[0].pin}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveHotspotIdx(1)}
              className={`absolute bottom-1/4 right-6 sm:right-1/4 inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-full shadow-md border transition-transform duration-150 hover:scale-105 text-xs font-semibold whitespace-nowrap ${
                activeHotspotIdx === 1
                  ? 'bg-[#003F52] text-white border-[#003F52]'
                  : 'bg-white/95 text-[#003F52] border-[#E1BFBC]'
              }`}
            >
              <span>{stop.hotspots[1].pin}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Classroom Schedule Explorer */}
      <section className="bg-[#FFF0EF] py-10 md:py-12 border-y border-[#E1BFBC]/50">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
            <div>
              <h2 className="font-display text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold text-[#261817]">
                Classroom Schedule Explorer
              </h2>
              <p className="text-sm sm:text-base text-[#59413F] mt-1">
                Compare daily routines across our three age groups.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Schedule by age group"
              className="grid grid-cols-3 sm:inline-flex gap-1 p-1.5 rounded-full bg-white border border-[#E1BFBC]/60 w-full md:w-auto"
            >
              {(['toddlers', 'nursery', 'prek'] as AgeGroupKey[]).map((key) => {
                const label = key === 'toddlers' ? 'Toddlers' : key === 'nursery' ? 'Nursery' : 'Pre-K';
                const active = scheduleKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setScheduleKey(key)}
                    className={`px-4 py-2 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#7A0012] text-white shadow-sm'
                        : 'text-[#59413F] hover:bg-[#FFE9E7]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#E1BFBC]/60 overflow-hidden shadow-sm">
            <div className="divide-y divide-[#E1BFBC]/40">
              {scheduleRows.map((row) => (
                <div
                  key={row.time}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 p-4 sm:p-5 items-center"
                >
                  <div className="md:col-span-3 font-spline text-xs sm:text-sm font-medium text-[#7A0012] tabular-nums">
                    {row.time}
                  </div>
                  <div className="md:col-span-4 text-sm sm:text-base font-semibold text-[#261817]">
                    {row.title}
                  </div>
                  <div className="md:col-span-5 text-sm text-[#59413F]">{row.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Meet Our Homeroom Educators */}
      <section className="max-w-7xl w-full mx-auto px-4 md:px-6 py-10 md:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <h2 className="font-display text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold text-[#261817]">
            Meet Our Homeroom Educators
          </h2>
          <button
            type="button"
            onClick={onOpenTourModal}
            className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] rounded-full bg-[#7A0012] text-white text-sm font-semibold hover:bg-[#9E1B24] transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            Meet Them on a Campus Visit
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          <article className="h-full flex flex-col sm:flex-row gap-5 p-6 rounded-2xl bg-white border border-[#E1BFBC]/60 shadow-sm items-center sm:items-start text-center sm:text-left">
            <EducatorAvatar initials="CL" tone="primary" size="lg" />
            <div className="flex flex-col gap-1.5">
              <span className="font-spline text-xs text-[#7A0012]">
                Lead Early Years Educator · 9 Years
              </span>
              <h3 className="text-lg font-semibold text-[#261817]">Ms. Camille Laurent</h3>
              <p className="text-sm text-[#59413F] leading-relaxed">
                Montessori-certified bilingual educator passionate about sensory storytelling and
                gentle emotional regulation.
              </p>
              <p className="text-xs font-semibold text-[#003F52] pt-1">
                Favorite Read-Aloud: “The Little Gardener”
              </p>
            </div>
          </article>

          <article className="h-full flex flex-col sm:flex-row gap-5 p-6 rounded-2xl bg-white border border-[#E1BFBC]/60 shadow-sm items-center sm:items-start text-center sm:text-left">
            <EducatorAvatar initials="MR" tone="tertiary" size="lg" />
            <div className="flex flex-col gap-1.5">
              <span className="font-spline text-xs text-[#7A0012]">
                Atelier &amp; Music Specialist · 6 Years
              </span>
              <h3 className="text-lg font-semibold text-[#261817]">Mr. Mateo Reyes</h3>
              <p className="text-sm text-[#59413F] leading-relaxed">
                Leads daily acoustic music circles, botanical watercolor ateliers, and outdoor
                courtyard rhythm games.
              </p>
              <p className="text-xs font-semibold text-[#003F52] pt-1">
                Favorite Read-Aloud: “Press Here”
              </p>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
