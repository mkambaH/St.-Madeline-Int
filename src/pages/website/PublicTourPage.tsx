import React, { useState } from 'react';
import { CalendarCheck, CheckCircle2 } from 'lucide-react';
import { STUDIOS, type AgeGroupKey } from '../../components/website/websiteData';
import { SiteImage } from '../../components/website/WebsiteShell';

const TOUR_DATES = ['Tue, Dec 8', 'Wed, Dec 9', 'Thu, Dec 10', 'Fri, Dec 11'] as const;

const TOUR_TIMES = [
  { id: '9:00', short: '9:00 AM · Circle', full: '9:00 AM · Morning Circle' },
  { id: '9:45', short: '9:45 AM · Atelier', full: '9:45 AM · Atelier Peek' },
  { id: '10:30', short: '10:30 AM · Garden', full: '10:30 AM · Garden Walk' },
] as const;

export function PublicTourPage() {
  const [selectedStudio, setSelectedStudio] = useState<AgeGroupKey>('toddlers');
  const [selectedDate, setSelectedDate] = useState<string>(TOUR_DATES[0]);
  const [selectedTime, setSelectedTime] = useState<string>(TOUR_TIMES[0].full);

  const [parentName, setParentName] = useState('');
  const [childName, setChildName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const studio = STUDIOS[selectedStudio];

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmed(true);
  };

  return (
    <div className="max-w-7xl w-full mx-auto px-4 md:px-6 py-8 md:py-12">
      {/* Page Intro */}
      <div className="flex flex-col gap-2 mb-8">
        <span className="font-spline text-xs font-semibold text-[#7A0012]">
          45-Minute Guided Morning Visit
        </span>
        <h1 className="font-display text-[28px] leading-[34px] md:text-[36px] md:leading-[44px] font-bold text-[#261817]">
          Book a Campus Tour
        </h1>
        <p className="text-sm sm:text-base text-[#59413F] max-w-prose">
          Experience our sunlit studios while classrooms are in full swing. Choose your child’s age
          group, pick a morning slot, and meet Ms. Camille at the courtyard gate.
        </p>
      </div>

      <form onSubmit={handleConfirm} className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left 8 Cols: Interactive Steps */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Step 1: Choose Studio */}
          <section className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/60 shadow-sm flex flex-col gap-4">
            <h2 className="font-display text-2xl font-semibold text-[#261817]">
              1. Select Your Child’s Studio
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {(['toddlers', 'nursery', 'prek'] as AgeGroupKey[]).map((key) => {
                const s = STUDIOS[key];
                const active = selectedStudio === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSelectedStudio(key);
                      setConfirmed(false);
                    }}
                    className={`text-left rounded-xl overflow-hidden transition-colors duration-150 ${
                      active
                        ? 'border-2 border-[#7A0012] bg-[#FFF0EF]'
                        : 'border border-[#E1BFBC]/70 bg-white hover:bg-[#FFF0EF]/60'
                    }`}
                  >
                    <SiteImage src={s.img} alt={s.shortName} className="w-full h-32 object-cover" />
                    <div className="p-3.5">
                      <p
                        className={`font-spline text-xs tabular-nums ${
                          active ? 'text-[#7A0012] font-semibold' : 'text-[#003F52]'
                        }`}
                      >
                        {s.ageRange}
                      </p>
                      <p className="text-sm font-semibold text-[#261817] mt-0.5">{s.shortName}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Pick Date & Time */}
          <section className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/60 shadow-sm flex flex-col gap-5">
            <h2 className="font-display text-2xl font-semibold text-[#261817]">
              2. Choose a Morning Date &amp; Time
            </h2>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[#59413F]">Available Tour Dates</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {TOUR_DATES.map((dateStr) => {
                  const active = selectedDate === dateStr;
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => {
                        setSelectedDate(dateStr);
                        setConfirmed(false);
                      }}
                      className={`px-3 py-3 min-h-[44px] rounded-xl font-spline text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? 'bg-[#7A0012] text-white shadow-sm'
                          : 'bg-[#FFF0EF] text-[#261817] hover:bg-[#FFE9E7]'
                      }`}
                    >
                      {dateStr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-[#59413F]">Preferred Morning Window</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {TOUR_TIMES.map((slot) => {
                  const active = selectedTime === slot.full;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => {
                        setSelectedTime(slot.full);
                        setConfirmed(false);
                      }}
                      className={`px-3 py-3 min-h-[44px] rounded-xl font-spline text-xs font-medium tabular-nums transition-colors ${
                        active
                          ? 'bg-[#003F52] text-white shadow-sm'
                          : 'bg-[#FFF0EF] text-[#261817] hover:bg-[#FFE9E7]'
                      }`}
                    >
                      {slot.short}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Step 3: Family Details */}
          <section className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E1BFBC]/60 shadow-sm flex flex-col gap-4">
            <h2 className="font-display text-2xl font-semibold text-[#261817]">
              3. Family Contact Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Parent / Guardian Name</span>
                <input
                  type="text"
                  required
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder="e.g., Elena Santos"
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Child’s First Name</span>
                <input
                  type="text"
                  required
                  value={childName}
                  onChange={(e) => setChildName(e.target.value)}
                  placeholder="e.g., Leo"
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Email Address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="elena@familymail.com"
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#261817]">Mobile Number</span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+255 712 345 678"
                  className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2.5 text-sm focus:outline-none focus:border-[#7A0012]"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-[#261817]">
                Questions or Notes (Optional)
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything you’d like us to prepare—allergies, bilingual interest, or sibling tour..."
                className="rounded-lg border border-[#E1BFBC] bg-[#FFF8F7] px-3 py-2 text-sm focus:outline-none focus:border-[#7A0012]"
              />
            </label>
          </section>
        </div>

        {/* Right 4 Cols: Live Summary & Confirmation */}
        <aside className="lg:col-span-4 flex flex-col gap-4 lg:sticky lg:top-24">
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FFF0EF] border border-[#E1BFBC]/80 shadow-sm flex flex-col gap-4">
            <h2 className="font-display text-2xl font-semibold text-[#261817]">
              Your Visit Summary
            </h2>

            <div className="flex flex-col gap-3 p-4 rounded-xl bg-white border border-[#E1BFBC]/50">
              <div>
                <p className="text-xs font-semibold text-[#59413F]">Selected Studio</p>
                <p className="text-sm font-semibold text-[#7A0012] mt-0.5">{studio.title}</p>
              </div>
              <div className="pt-2.5 border-t border-[#E1BFBC]/40">
                <p className="text-xs font-semibold text-[#59413F]">Date &amp; Time</p>
                <p className="font-spline text-xs text-[#003F52] tabular-nums mt-0.5">
                  {selectedDate} · {selectedTime}
                </p>
              </div>
              <div className="pt-2.5 border-t border-[#E1BFBC]/40">
                <p className="text-xs font-semibold text-[#59413F]">Host Educator</p>
                <p className="text-sm text-[#261817] mt-0.5">{studio.teacher}</p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-[#261817]">What to expect</p>
              {[
                'Observe a live morning studio',
                'Walk the shaded courtyard garden',
                'Q&A on tuition & enrollment',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 text-xs sm:text-sm text-[#59413F]">
                  <CheckCircle2 className="w-4 h-4 text-[#7A0012] shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </div>
              ))}
            </div>

            {confirmed && (
              <div className="p-4 rounded-xl bg-[#FFE9E7] border border-[#7A0012]/30 text-[#7A0012] flex flex-col gap-1">
                <p className="text-sm font-semibold">Campus Tour Confirmed!</p>
                <p className="text-xs leading-relaxed">
                  We’ve reserved {selectedDate} ({selectedTime}) for{' '}
                  <strong>{parentName || 'your family'}</strong> &amp;{' '}
                  <strong>{childName || 'your little one'}</strong> in {studio.shortName}. See you
                  at the courtyard gate!
                </p>
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-full bg-[#7A0012] text-white shadow-sm hover:bg-[#9E1B24] transition-colors text-sm font-semibold"
            >
              <CalendarCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Confirm Campus Tour</span>
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
