import React, { useState } from 'react';
import {
  ArrowRight,
  Brush,
  Clock,
  GraduationCap,
  Music,
  Palette,
  Sprout,
  Sun,
  Users,
} from 'lucide-react';
import {
  COMMUNITY_EVENTS,
  DAILY_RHYTHM,
  GALLERY_MOMENTS,
  STUDIOS,
  WEBSITE_IMAGES,
  type AgeGroupKey,
  type GalleryMoment,
} from '../../components/website/websiteData';
import { PhotoLightboxModal, SiteImage } from '../../components/website/WebsiteShell';

interface PublicHomePageProps {
  isSignedIn?: boolean;
  isParent?: boolean;
  onNavigate: (path: string) => void;
  onOpenTourModal: () => void;
}

export function PublicHomePage({
  isSignedIn = false,
  isParent = false,
  onNavigate,
  onOpenTourModal,
}: PublicHomePageProps) {
  const [selectedAge, setSelectedAge] = useState<AgeGroupKey>('toddlers');
  const [rhythmMode, setRhythmMode] = useState<'parent' | 'teacher'>('parent');
  const [rsvpState, setRsvpState] = useState<Record<string, boolean>>({});
  const [activeMoment, setActiveMoment] = useState<GalleryMoment | null>(null);

  const activeStudio = STUDIOS[selectedAge];

  const toggleRsvp = (id: string) => {
    setRsvpState((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderRhythmIcon = (icon: 'sun' | 'brush' | 'yard' | 'music') => {
    const cls = 'w-5 h-5 text-[#7A0012] shrink-0';
    if (icon === 'sun') return <Sun className={cls} aria-hidden="true" />;
    if (icon === 'brush') return <Brush className={cls} aria-hidden="true" />;
    if (icon === 'yard') return <Sprout className={cls} aria-hidden="true" />;
    return <Music className={cls} aria-hidden="true" />;
  };

  return (
    <>
      {/* Hero Section */}
      <section className="max-w-7xl w-full mx-auto px-4 md:px-6 py-8 md:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 flex flex-col gap-5 md:gap-6">
            <p className="text-xs sm:text-sm font-semibold text-[#7A0012] tracking-wide">
              Ages 18 Months – 5 Years · Admissions Open · Dar es Salaam
            </p>

            <h1 className="font-display text-[32px] leading-[38px] sm:text-[44px] sm:leading-[52px] lg:text-[52px] lg:leading-[60px] font-bold tracking-[-0.02em] text-[#261817] text-balance">
              Where curiosity blooms in every little moment.
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-[#59413F] max-w-prose">
              Welcome to St. Madeleine International Preschool. Inspired by our vibrant school
              community, we blend bilingual discovery, sunlit ateliers, and warm parent-teacher
              partnership.
            </p>

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
              <button
                type="button"
                onClick={onOpenTourModal}
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 min-h-[44px] rounded-full bg-[#7A0012] text-white text-sm font-semibold shadow-sm hover:bg-[#9E1B24] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A0012]"
              >
                <span>Schedule a Morning Visit</span>
              </button>

              <a
                href="#daily-rhythm"
                className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 min-h-[44px] rounded-full bg-white text-[#7A0012] border border-[#E1BFBC] hover:bg-[#FFF0EF] transition-colors duration-150 text-sm font-semibold whitespace-nowrap shrink-0"
              >
                <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Explore Daily Rhythm</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 relative lg:pb-8">
            <div className="rounded-2xl overflow-hidden shadow-md border border-[#E1BFBC]/50 bg-white">
              <SiteImage
                src={WEBSITE_IMAGES.heroClassroom}
                alt="Sunlit St. Madeleine International preschool classroom"
                className="w-full h-64 sm:h-80 lg:h-[420px] object-cover"
              />
            </div>

            {/* Floating Classroom Peek Card */}
            <div className="mt-4 lg:mt-0 lg:absolute lg:-bottom-0 lg:left-6 lg:right-6 p-4 rounded-xl bg-white shadow-md border border-[#E1BFBC]/70 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#FFE9E7] flex items-center justify-center text-[#7A0012] shrink-0">
                  <Palette className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-spline text-xs text-[#003F52] truncate">
                    Today in Nursery Atelier
                  </p>
                  <p className="text-sm font-semibold text-[#261817] truncate">
                    Botanical Watercolor &amp; Story Circle
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(isSignedIn ? (isParent ? '/' : '/hub') : '/login')}
                className="px-3.5 py-2 min-h-[40px] rounded-full bg-[#FFF0EF] text-[#7A0012] hover:bg-[#FFE9E7] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
              >
                {isSignedIn ? 'Open Hub' : 'Parent Login'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Age-Group Finder */}
      <section className="bg-[#FFF0EF] py-10 md:py-12 border-y border-[#E1BFBC]/50">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
            <div className="flex flex-col gap-1.5">
              <h2 className="font-display text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold text-[#261817]">
                Find Your Child’s Studio
              </h2>
              <p className="text-sm sm:text-base text-[#59413F] max-w-prose">
                Select an age group to preview classroom ratios, daily focus, and lead educators.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Age group studios"
              className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1.5 rounded-full bg-white border border-[#E1BFBC]/60 w-full lg:w-auto"
            >
              {(['toddlers', 'nursery', 'prek'] as AgeGroupKey[]).map((key) => {
                const studio = STUDIOS[key];
                const active = selectedAge === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedAge(key)}
                    className={`px-3 sm:px-5 py-2 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-colors duration-150 whitespace-nowrap text-center ${
                      active
                        ? 'bg-[#7A0012] text-white shadow-sm'
                        : 'text-[#59413F] hover:text-[#261817] hover:bg-[#FFE9E7]'
                    }`}
                  >
                    <span className="sm:hidden">{studio.shortLabel}</span>
                    <span className="hidden sm:inline">{studio.tabLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Studio Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center p-5 sm:p-8 rounded-2xl bg-white shadow-sm border border-[#E1BFBC]/60">
            <div className="lg:col-span-5">
              <SiteImage
                src={activeStudio.img}
                alt={activeStudio.imgAlt}
                className="w-full h-56 sm:h-64 md:h-72 object-cover rounded-xl"
              />
            </div>

            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-spline tabular-nums text-[#59413F]">
                <span className="font-semibold text-[#7A0012]">{activeStudio.ratio}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#003F52]">{activeStudio.hours}</span>
              </div>

              <h3 className="font-display text-2xl sm:text-[28px] sm:leading-[36px] font-semibold text-[#261817]">
                {activeStudio.title}
              </h3>

              <p className="text-sm sm:text-base text-[#59413F] leading-relaxed max-w-prose">
                {activeStudio.desc}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-3.5 rounded-lg bg-[#FFF0EF]">
                  <p className="text-xs font-semibold text-[#7A0012] mb-0.5">Lead Educator</p>
                  <p className="text-sm font-semibold text-[#261817]">{activeStudio.teacher}</p>
                </div>
                <div className="p-3.5 rounded-lg bg-[#FFF0EF]">
                  <p className="text-xs font-semibold text-[#003F52] mb-0.5">Core Focus</p>
                  <p className="text-sm font-semibold text-[#261817]">{activeStudio.focus}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/tour')}
                  className="inline-flex items-center justify-center px-5 py-2.5 min-h-[42px] rounded-full bg-[#7A0012] text-white text-sm font-semibold hover:bg-[#9E1B24] transition-colors whitespace-nowrap shrink-0"
                >
                  Tour This Studio
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/classrooms')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7A0012] hover:underline whitespace-nowrap shrink-0 py-2"
                >
                  <span>See Full Curriculum</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Daily Rhythm & Parent/Teacher Peek */}
      <section id="daily-rhythm" className="max-w-7xl w-full mx-auto px-4 md:px-6 py-10 md:py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
          <div className="flex flex-col gap-1.5">
            <h2 className="font-display text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold text-[#261817]">
              A Joyful Daily Rhythm
            </h2>
            <p className="text-sm sm:text-base text-[#59413F] max-w-prose">
              Tap through our day and switch between Parent &amp; Teacher perspectives.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Perspective toggle"
            className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1.5 rounded-full bg-[#FFF0EF] border border-[#E1BFBC]/60 w-full sm:w-fit"
          >
            <button
              type="button"
              role="tab"
              aria-selected={rhythmMode === 'parent'}
              onClick={() => setRhythmMode('parent')}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                rhythmMode === 'parent'
                  ? 'bg-[#003F52] text-white shadow-sm'
                  : 'text-[#59413F] hover:bg-[#FFE9E7]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Parent Peek</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={rhythmMode === 'teacher'}
              onClick={() => setRhythmMode('teacher')}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                rhythmMode === 'teacher'
                  ? 'bg-[#003F52] text-white shadow-sm'
                  : 'text-[#59413F] hover:bg-[#FFE9E7]'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Teacher Prep</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {DAILY_RHYTHM.map((slot) => (
            <article
              key={slot.time}
              className="h-full flex flex-col gap-3 p-5 sm:p-6 rounded-xl bg-white border border-[#E1BFBC]/60 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="font-spline text-xs font-medium text-[#7A0012] tabular-nums">
                  {slot.time}
                </span>
                {renderRhythmIcon(slot.icon)}
              </div>
              <h3 className="text-lg font-semibold text-[#261817]">{slot.title}</h3>
              <p className="text-sm text-[#59413F] leading-relaxed">
                {rhythmMode === 'parent' ? slot.parentCopy : slot.teacherCopy}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Campus Moments & Upcoming Community Events */}
      <section className="bg-[#FFF0EF] py-10 md:py-12 border-t border-[#E1BFBC]/50">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-6 flex flex-col gap-10 md:gap-12">
          {/* Photo Gallery */}
          <div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
              <div>
                <h2 className="font-display text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold text-[#261817]">
                  Moments from @st.madeleineinternational
                </h2>
                <p className="text-sm sm:text-base text-[#59413F] mt-1">
                  Click any photo to read the teacher’s story behind the moment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(isSignedIn ? (isParent ? '/' : '/hub') : '/login')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7A0012] hover:underline whitespace-nowrap shrink-0 self-start md:self-auto"
              >
                <span>
                  {isSignedIn
                    ? 'Open Parent Photo Gallery'
                    : 'Sign in for Full Parent Gallery'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {GALLERY_MOMENTS.map((moment) => (
                <button
                  key={moment.id}
                  type="button"
                  onClick={() => setActiveMoment(moment)}
                  className="group text-left rounded-xl overflow-hidden bg-white border border-[#E1BFBC]/60 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A0012]"
                >
                  <div className="overflow-hidden">
                    <SiteImage
                      src={moment.img}
                      alt={moment.alt}
                      className="w-full h-36 sm:h-48 object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  </div>
                  <div className="p-3.5 sm:p-4">
                    <p className="text-sm sm:text-base font-semibold text-[#261817] truncate">
                      {moment.shortTitle}
                    </p>
                    <p className="font-spline text-xs text-[#003F52] mt-0.5 truncate">
                      {moment.location}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Upcoming Events & Interactive RSVP */}
          <div>
            <h2 className="font-display text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold text-[#261817] mb-6">
              Upcoming Community Events
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
              {COMMUNITY_EVENTS.map((ev) => {
                const going = Boolean(rsvpState[ev.id]);
                const count = ev.baseCount + (going ? 1 : 0);
                return (
                  <article
                    key={ev.id}
                    className="h-full flex flex-col justify-between gap-4 p-5 sm:p-6 rounded-xl bg-white border border-[#E1BFBC]/60 shadow-sm"
                  >
                    <header className="flex flex-col gap-1">
                      <span className="font-spline text-xs font-medium text-[#003F52] tabular-nums">
                        {ev.dateTime}
                      </span>
                      <h3 className="text-lg sm:text-xl font-semibold text-[#261817]">
                        {ev.title}
                      </h3>
                    </header>

                    <p className="text-sm text-[#59413F] leading-relaxed">{ev.description}</p>

                    <footer className="flex items-center justify-between gap-3 pt-3 border-t border-[#E1BFBC]/40">
                      <span className="font-spline text-xs text-[#59413F] tabular-nums">
                        {count} families going
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRsvp(ev.id)}
                        className={`px-4 py-2 min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          going
                            ? 'bg-[#003F52] text-white'
                            : 'bg-[#7A0012] text-white hover:bg-[#9E1B24]'
                        }`}
                      >
                        {going ? 'Going ✓' : 'RSVP Now'}
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <PhotoLightboxModal moment={activeMoment} onClose={() => setActiveMoment(null)} />
    </>
  );
}
