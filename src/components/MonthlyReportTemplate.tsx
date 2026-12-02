import React, { useEffect, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { SchoolCrest } from './Layout';
import { apiFetch } from '../lib/api';

export interface FullMonthlyReport {
  id: number;
  student_id: number;
  year: number;
  month: number;
  monthLabel: string;
  monthUpper?: string;
  first_name: string;
  last_name: string;
  admission_no: string;
  class_name: string;
  attendance_pct: number;
  avg_score: number;
  band: string;
  bandInfo?: { code: string; label: string };
  homework_pct: number;
  trend: string;
  generated_on: string;
  child_age_label: string;
  area_numbers: string;
  area_language: string;
  area_theme_science: string;
  area_social_emotional: string;
  area_physical_education: string;
  area_healthcare: string;
  area_arts_craft: string;
  area_music: string;
  class_target_expectations: string;
  end_of_month_performance: string;
  extraordinary_achievement: string;
  teacher_comment: string;
  teacher_name: string;
  return_by_note: string;
  shared_with_parent: number;
  parent_guardian_name: string;
  parent_feedback: string;
  parent_concerns: string;
  parent_goal_1: string;
  parent_goal_2: string;
  parent_goal_3: string;
  parent_signature: string;
  parent_feedback_date: string;
  parent_feedback_submitted_at: string;
}

export function splitReportBullets(raw: string): string[] {
  return String(raw || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-\*]+/, '').trim())
    .filter(Boolean);
}

export const ASSESSMENT_AREA_FIELDS: Array<{
  key: keyof Pick<
    FullMonthlyReport,
    | 'area_numbers'
    | 'area_language'
    | 'area_theme_science'
    | 'area_social_emotional'
    | 'area_physical_education'
    | 'area_healthcare'
    | 'area_arts_craft'
    | 'area_music'
  >;
  heading: string;
  helper: string;
}> = [
  {
    key: 'area_numbers',
    heading: 'NUMBERS',
    helper: 'Counting, number identification, forming numerals, addition/missing numbers (one bullet per line).',
  },
  {
    key: 'area_language',
    heading: 'LANGUAGE',
    helper: 'Phonics sounds, reading/copying words, storytelling, expression (one bullet per line).',
  },
  {
    key: 'area_theme_science',
    heading: 'THEME AND SCIENCE',
    helper: 'Nature topics, identifying animals/plants, classroom observation skills (one bullet per line).',
  },
  {
    key: 'area_social_emotional',
    heading: 'SOCIAL AND EMOTIONAL DEVELOPMENT',
    helper: 'Mood, peer bonding, sharing, emotional regulation & encouragement (one bullet per line).',
  },
  {
    key: 'area_physical_education',
    heading: 'PHYSICAL EDUCATION',
    helper: 'Participation in games, following game instructions, swimming/outdoor play (one bullet per line).',
  },
  {
    key: 'area_healthcare',
    heading: 'HEALTHCARE',
    helper: 'Neatness, toilet independence, handwashing before meals, tidying up (one bullet per line).',
  },
  {
    key: 'area_arts_craft',
    heading: 'ARTS AND CRAFT',
    helper: 'Working with paints, brushes, glue, child-safe scissors, creative skills (one bullet per line).',
  },
  {
    key: 'area_music',
    heading: 'MUSIC',
    helper: 'Singing, rhythm clapping, attention during music circles (one bullet per line).',
  },
];

function BulletList({ text, emptyText = 'Not yet recorded by teacher.' }: { text: string; emptyText?: string }) {
  const items = splitReportBullets(text);
  if (items.length === 0) {
    return <p className="text-xs italic text-[#6B7280]">{emptyText}</p>;
  }
  return (
    <ul className="list-disc pl-5 space-y-1 text-sm text-[#1F1819] leading-relaxed">
      {items.map((item, idx) => (
        <li key={idx}>{item}</li>
      ))}
    </ul>
  );
}

export function MonthlyReportDocument({
  report,
  parentMode = false,
  defaultParentName = '',
  onParentFeedbackSaved,
}: {
  report: FullMonthlyReport;
  parentMode?: boolean;
  defaultParentName?: string;
  onParentFeedbackSaved?: (updated: FullMonthlyReport) => void;
}) {
  const monthUpper = (report.monthUpper || report.monthLabel || '').toUpperCase();
  const monthOnlyUpper = monthUpper.replace(/\s+\d{4}$/, '');
  const classUpper = report.class_name.toUpperCase().includes('CLASS')
    ? report.class_name.toUpperCase()
    : `${report.class_name.toUpperCase()} CLASS`;

  const todayStr = new Date().toISOString().slice(0, 10);
  const [guardianName, setGuardianName] = useState(
    report.parent_guardian_name || defaultParentName || ''
  );
  const [feedback, setFeedback] = useState(report.parent_feedback || '');
  const [concerns, setConcerns] = useState(report.parent_concerns || '');
  const [goal1, setGoal1] = useState(report.parent_goal_1 || '');
  const [goal2, setGoal2] = useState(report.parent_goal_2 || '');
  const [goal3, setGoal3] = useState(report.parent_goal_3 || '');
  const [signature, setSignature] = useState(
    report.parent_signature || report.parent_guardian_name || defaultParentName || ''
  );
  const [feedbackDate, setFeedbackDate] = useState(report.parent_feedback_date || todayStr);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [editingFeedback, setEditingFeedback] = useState(
    parentMode && !report.parent_feedback_submitted_at
  );

  useEffect(() => {
    setGuardianName(report.parent_guardian_name || defaultParentName || '');
    setFeedback(report.parent_feedback || '');
    setConcerns(report.parent_concerns || '');
    setGoal1(report.parent_goal_1 || '');
    setGoal2(report.parent_goal_2 || '');
    setGoal3(report.parent_goal_3 || '');
    setSignature(report.parent_signature || report.parent_guardian_name || defaultParentName || '');
    setFeedbackDate(report.parent_feedback_date || todayStr);
    setEditingFeedback(parentMode && !report.parent_feedback_submitted_at);
    setSubmitError('');
    setSubmitSuccess('');
  }, [report.id, report.parent_feedback_submitted_at, parentMode, defaultParentName, todayStr]);

  const handleSubmitParentFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');
    if (!feedback.trim()) {
      setSubmitError('Please write your feedback based on the monthly progress report.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ok: boolean; report: FullMonthlyReport }>(
        `/api/parent/reports/${report.id}/feedback`,
        {
          method: 'POST',
          body: JSON.stringify({
            parent_guardian_name: guardianName,
            parent_feedback: feedback,
            parent_concerns: concerns,
            parent_goal_1: goal1,
            parent_goal_2: goal2,
            parent_goal_3: goal3,
            parent_signature: signature || guardianName,
            parent_feedback_date: feedbackDate,
          }),
        }
      );
      setSubmitSuccess('Your Parent Feedback Report has been saved and shared with the teacher.');
      setEditingFeedback(false);
      onParentFeedbackSaved?.(res.report);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  const hasSubmittedFeedback = Boolean(report.parent_feedback_submitted_at);

  return (
    <div className="space-y-8">
      {/* PAGES 1-4: ST. MADELEINE MONTHLY REPORT TEMPLATE */}
      <article className="print-only-page max-w-3xl mx-auto bg-white border border-[#D4CCC6] p-6 sm:p-10 shadow-sm">
        {/* Centered Crest + School Name + Month + Class */}
        <div className="text-center space-y-1.5 pb-5">
          <div className="flex justify-center">
            <SchoolCrest size={60} className="rounded-md border-[#DDD3CC]" />
          </div>
          <h2 className="font-heading text-lg sm:text-xl font-bold text-[#1F1819] tracking-wide underline underline-offset-4">
            ST. MADELEINE INTERNATIONAL SCHOOL
          </h2>
          <div className="text-sm sm:text-base font-bold text-[#1F1819] tracking-wide pt-0.5">
            MONTHLY REPORT – {monthUpper}
          </div>
          <div className="text-xs sm:text-sm font-bold text-[#1F1819] tracking-wide">
            {classUpper}
          </div>
        </div>

        {/* 2-Column Bordered Report Table */}
        <div className="border border-[#4B5563] text-sm">
          {/* NAME OF A CHILD */}
          <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] border-b border-[#4B5563]">
            <div className="px-3.5 py-2 font-bold text-xs sm:text-sm text-[#1F1819] sm:border-r border-b sm:border-b-0 border-[#4B5563] bg-[#FAF8F6] uppercase">
              NAME OF A CHILD
            </div>
            <div className="px-3.5 py-2 font-bold text-sm text-[#1F1819] uppercase">
              {report.first_name} {report.last_name}
            </div>
          </div>

          {/* AGE */}
          <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] border-b border-[#4B5563]">
            <div className="px-3.5 py-2 font-bold text-xs sm:text-sm text-[#1F1819] sm:border-r border-b sm:border-b-0 border-[#4B5563] bg-[#FAF8F6] uppercase">
              AGE
            </div>
            <div className="px-3.5 py-2 font-bold text-sm text-[#1F1819] uppercase">
              {report.child_age_label || '—'}
            </div>
          </div>

          {/* CLASS */}
          <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] border-b border-[#4B5563]">
            <div className="px-3.5 py-2 font-bold text-xs sm:text-sm text-[#1F1819] sm:border-r border-b sm:border-b-0 border-[#4B5563] bg-[#FAF8F6] uppercase">
              CLASS
            </div>
            <div className="px-3.5 py-2 font-bold text-sm text-[#1F1819] uppercase">
              {report.class_name}
            </div>
          </div>

          {/* AREAS OF ASSESSMENT */}
          <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] border-b border-[#4B5563]">
            <div className="px-3.5 py-3 font-bold text-xs sm:text-sm text-[#1F1819] sm:border-r border-b sm:border-b-0 border-[#4B5563] bg-[#FAF8F6] uppercase">
              AREAS OF ASSESSMENT
            </div>
            <div className="px-4 py-3 space-y-4">
              {ASSESSMENT_AREA_FIELDS.map((area) => (
                <div key={area.key}>
                  <h4 className="font-bold text-xs sm:text-sm text-[#1F1819] uppercase mb-1">
                    {area.heading}:
                  </h4>
                  <BulletList text={report[area.key]} />
                </div>
              ))}
            </div>
          </div>

          {/* CLASS TARGET: EXPECTATIONS */}
          <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] border-b border-[#4B5563]">
            <div className="px-3.5 py-3 font-bold text-xs sm:text-sm text-[#1F1819] sm:border-r border-b sm:border-b-0 border-[#4B5563] bg-[#FAF8F6] uppercase">
              CLASS TARGET: EXPECTATIONS AT THE END OF {monthOnlyUpper}
            </div>
            <div className="px-4 py-3">
              <BulletList text={report.class_target_expectations} />
            </div>
          </div>

          {/* END OF MONTH PERFORMANCE REPORT */}
          <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] border-b border-[#4B5563]">
            <div className="px-3.5 py-3 font-bold text-xs sm:text-sm text-[#1F1819] sm:border-r border-b sm:border-b-0 border-[#4B5563] bg-[#FAF8F6] uppercase">
              END OF {monthOnlyUpper} PERFORMANCE REPORT
            </div>
            <div className="px-4 py-3">
              <BulletList text={report.end_of_month_performance} />
            </div>
          </div>

          {/* ANY EXTRAORDINARY ACHIEVEMENT */}
          <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] border-b border-[#4B5563]">
            <div className="px-3.5 py-3 font-bold text-xs sm:text-sm text-[#1F1819] sm:border-r border-b sm:border-b-0 border-[#4B5563] bg-[#FAF8F6] uppercase">
              ANY EXTRAORDINARY ACHIEVEMENT
            </div>
            <div className="px-4 py-3 text-sm text-[#1F1819] leading-relaxed whitespace-pre-line">
              {report.extraordinary_achievement?.trim() || (
                <span className="text-xs italic text-[#6B7280]">Not yet recorded by teacher.</span>
              )}
            </div>
          </div>

          {/* TEACHER'S COMMENT */}
          <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] border-b border-[#4B5563]">
            <div className="px-3.5 py-3 font-bold text-xs sm:text-sm text-[#1F1819] sm:border-r border-b sm:border-b-0 border-[#4B5563] bg-[#FAF8F6] uppercase">
              TEACHER’S COMMENT
            </div>
            <div className="px-4 py-3 text-sm text-[#1F1819] leading-relaxed whitespace-pre-line">
              {report.teacher_comment?.trim() || (
                <span className="text-xs italic text-[#6B7280]">Not yet recorded by teacher.</span>
              )}
            </div>
          </div>

          {/* TEACHER'S NAME + SCHOOL STAMP */}
          <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr]">
            <div className="px-3.5 py-3 font-bold text-xs sm:text-sm text-[#1F1819] sm:border-r border-b sm:border-b-0 border-[#4B5563] bg-[#FAF8F6] uppercase">
              TEACHER’S NAME
            </div>
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-4">
              <span className="text-sm font-medium text-[#1F1819]">
                {report.teacher_name || 'Class Teacher'}
              </span>
              <div className="inline-flex flex-col items-center justify-center w-20 h-20 rounded-full border-2 border-[#1E3A8A]/70 text-[8px] font-bold text-[#1E3A8A]/80 text-center leading-tight px-1">
                <span>ST. MADELEINE</span>
                <span className="font-mono text-[7px] my-0.5">{report.generated_on}</span>
                <span>DAR-ES-SALAAM</span>
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* LAST PAGE: PARENT FEEDBACK REPORT (Filled by Parent after reading shared report) */}
      <article className="print-only-page max-w-3xl mx-auto bg-white border border-[#D4CCC6] p-6 sm:p-10 shadow-sm relative overflow-hidden">
        {/* Header */}
        <div className="text-center space-y-1.5 pb-4 border-b-2 border-[#9B1621]">
          <div className="flex justify-center">
            <SchoolCrest size={54} className="rounded-md border-[#DDD3CC]" />
          </div>
          <div className="text-xs sm:text-sm font-bold text-[#1F1819] tracking-wide">
            ST. MADELEINE INTERNATIONAL SCHOOL
          </div>
        </div>

        <div className="mt-6 text-center flex flex-col items-center gap-1.5">
          <h3 className="font-heading text-lg sm:text-xl font-bold text-[#1F1819] tracking-wide">
            PARENT FEEDBACK REPORT
          </h3>
          {hasSubmittedFeedback ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D] bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Submitted on {report.parent_feedback_date || report.parent_feedback_submitted_at.slice(0, 10)}</span>
            </span>
          ) : (
            <span className="inline-flex items-center text-xs font-medium text-[#92400E] bg-[#FFFBEB] border border-[#FCD34D] px-3 py-1 rounded-full">
              {parentMode
                ? 'Please complete & submit your feedback below after reading this report'
                : 'Awaiting parent feedback'}
            </span>
          )}
        </div>

        {submitSuccess && (
          <div className="mt-4 bg-[#ECFDF5] border border-[#A7F3D0] text-[#14532D] px-4 py-3 rounded-lg text-xs font-medium">
            {submitSuccess}
          </div>
        )}
        {submitError && (
          <div className="mt-4 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] px-4 py-3 rounded-lg text-xs font-medium">
            {submitError}
          </div>
        )}

        {parentMode && editingFeedback ? (
          <form onSubmit={handleSubmitParentFeedback} className="mt-6 space-y-5 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1F1819] mb-1">Child’s name</label>
                <input
                  readOnly
                  value={`${report.first_name} ${report.last_name}`}
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F6] border border-[#DDD3CC] rounded-md text-[#1F1819] font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1F1819] mb-1">
                  Parent / Guardian name
                </label>
                <input
                  required
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="Full name of parent or guardian"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1F1819] mb-1">
                Parent feedback based on {report.monthLabel} progress report
              </label>
              <textarea
                required
                rows={4}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder={`Share your reflections on ${report.first_name}’s progress for ${report.monthLabel}…`}
                className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1F1819] mb-1">Parent Concerns</label>
              <textarea
                rows={3}
                value={concerns}
                onChange={(e) => setConcerns(e.target.value)}
                placeholder="Any areas you would like the teacher to pay special attention to (or write None)…"
                className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
              />
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-[#1F1819]">
                Parent goals to your child
              </label>
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold text-[#635758] w-4">1.</span>
                <input
                  value={goal1}
                  onChange={(e) => setGoal1(e.target.value)}
                  placeholder="Goal 1 (e.g., Practice forming numbers 1–20 at home)"
                  className="flex-1 px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                />
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold text-[#635758] w-4">2.</span>
                <input
                  value={goal2}
                  onChange={(e) => setGoal2(e.target.value)}
                  placeholder="Goal 2 (e.g., Read picture books aloud together each evening)"
                  className="flex-1 px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                />
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold text-[#635758] w-4">3.</span>
                <input
                  value={goal3}
                  onChange={(e) => setGoal3(e.target.value)}
                  placeholder="Goal 3 (e.g., Encourage sharing and calm expression with peers)"
                  className="flex-1 px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-[#1F1819] mb-1">
                  Parent Signature (type full name)
                </label>
                <input
                  required
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-serif italic bg-white border border-[#DDD3CC] rounded-md focus:outline-none focus:border-[#9B1621]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#1F1819] mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={feedbackDate}
                  onChange={(e) => setFeedbackDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DDD3CC] rounded-md font-mono focus:outline-none focus:border-[#9B1621]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {hasSubmittedFeedback && (
                <button
                  type="button"
                  onClick={() => setEditingFeedback(false)}
                  className="px-4 py-2 text-xs font-semibold border border-[#DDD3CC] rounded-full hover:bg-[#FAF8F6]"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#7A0012] text-white text-xs sm:text-sm font-semibold hover:bg-[#9E1B24] disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Submitting Feedback…'
                    : hasSubmittedFeedback
                    ? 'Update Parent Feedback'
                    : 'Submit Parent Feedback Report'}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-6 space-y-5 text-sm text-[#1F1819]">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-baseline gap-2 border-b border-dotted border-[#9CA3AF] pb-1">
                <span className="font-bold">Child’s name:</span>
                <span className="font-serif italic text-base text-[#1D3557]">
                  {report.first_name} {report.last_name}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-2 border-b border-dotted border-[#9CA3AF] pb-1">
                <span className="font-bold">Parent/Guardian name:</span>
                <span className="font-serif italic text-base text-[#1D3557]">
                  {report.parent_guardian_name || '—'}
                </span>
              </div>
            </div>

            <div>
              <div className="font-bold mb-1.5">
                Parent feedback based on {report.monthLabel} progress report:
              </div>
              <div className="min-h-[64px] border border-dashed border-[#D1D5DB] rounded-md p-3 bg-[#FAF8F6]/70 font-serif italic text-[#1D3557] whitespace-pre-line leading-relaxed">
                {report.parent_feedback?.trim() || (
                  <span className="not-italic font-sans text-xs text-[#6B7280]">
                    No parent feedback submitted yet.
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="font-bold mb-1.5">Parent Concerns:</div>
              <div className="min-h-[52px] border border-dashed border-[#D1D5DB] rounded-md p-3 bg-[#FAF8F6]/70 font-serif italic text-[#1D3557] whitespace-pre-line leading-relaxed">
                {report.parent_concerns?.trim() || (
                  <span className="not-italic font-sans text-xs text-[#6B7280]">
                    No concerns noted yet.
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="font-bold mb-2">Parent goals to your child:</div>
              <ol className="space-y-2 text-sm">
                {[report.parent_goal_1, report.parent_goal_2, report.parent_goal_3].map((g, i) => (
                  <li key={i} className="flex items-baseline gap-2 border-b border-dotted border-[#9CA3AF] pb-1">
                    <span className="font-bold text-xs text-[#4B5563]">{i + 1}.</span>
                    <span className="font-serif italic text-[#1D3557]">{g?.trim() || '—'}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="pt-6 grid grid-cols-2 gap-10 text-center">
              <div>
                <div className="min-h-[24px] font-serif italic text-base text-[#1D3557]">
                  {report.parent_signature || ''}
                </div>
                <div className="border-t border-dotted border-[#6B7280] pt-1.5 text-xs font-bold">
                  Parent Signature
                </div>
              </div>
              <div>
                <div className="min-h-[24px] font-serif italic text-sm text-[#1D3557]">
                  {report.parent_feedback_date || ''}
                </div>
                <div className="border-t border-dotted border-[#6B7280] pt-1.5 text-xs font-bold">
                  Date
                </div>
              </div>
            </div>

            {parentMode && (
              <div className="no-print flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setEditingFeedback(true)}
                  className="px-4 py-2 text-xs font-semibold border border-[#9B1621] text-[#9B1621] rounded-full hover:bg-[#FFF0EF]"
                >
                  Edit Parent Feedback
                </button>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 text-center text-xs font-bold italic text-[#1F1819]">
          NB: {report.return_by_note || 'Kindly review and submit your feedback report to the class teacher.'}
        </div>

        {/* School Footer Strip */}
        <div className="mt-6 pt-4 border-t border-[#E8E1DC] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#635758]">
          <div>
            <div>+255(0) 758 674 040</div>
            <div>+255(0) 718 262 369</div>
          </div>
          <div className="text-right">
            <div>St. Madeleine Int. School · House No. 117</div>
            <div>Mbweni Masaiti, Mbweni Rd · Dar es Salaam, Tanzania</div>
          </div>
        </div>
        <div className="mt-3 bg-[#233B5D] text-white text-[11px] font-bold tracking-wider px-4 py-1.5 text-right">
          ST. MADELEINE INTERNATIONAL SCHOOL
        </div>
      </article>
    </div>
  );
}
