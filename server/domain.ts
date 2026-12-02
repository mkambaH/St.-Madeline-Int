export const LEARNING_AREAS = [
  'Numeracy',
  'Literacy',
  'Creative Arts',
  'Social Skills',
] as const;

export type LearningArea = (typeof LEARNING_AREAS)[number];

export type Role =
  | 'owner'
  | 'admin'
  | 'class_teacher'
  | 'teacher'
  | 'employee'
  | 'driver'
  | 'parent';

export type Permission =
  | 'dashboard'
  | 'students.read'
  | 'students.write'
  | 'attendance'
  | 'assessments'
  | 'homework'
  | 'reports'
  | 'fees'
  | 'notifications'
  | 'users'
  | 'transport'
  | 'teacher_hub'
  | 'parent_hub';

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  class_teacher: 'Class Teacher',
  teacher: 'Teacher',
  employee: 'School Employee',
  driver: 'Bus Driver',
  parent: 'Parent',
};

/**
 * Source of truth for capabilities across both server route enforcement
 * and sidebar navigation rendering.
 *
 * Design note: Finance ('fees') is exclusive to 'owner'. To add a Bursar role
 * in v2, add `bursar: ['dashboard', 'students.read', 'fees', 'notifications']`
 * here and in the Role union.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [
    'dashboard',
    'students.read',
    'students.write',
    'attendance',
    'assessments',
    'homework',
    'reports',
    'fees',
    'notifications',
    'users',
    'transport',
    'teacher_hub',
  ],
  admin: [
    'dashboard',
    'students.read',
    'students.write',
    'attendance',
    'assessments',
    'homework',
    'reports',
    'notifications',
    'users',
    'transport',
    'teacher_hub',
  ],
  class_teacher: [
    'dashboard',
    'students.read',
    'attendance',
    'assessments',
    'homework',
    'reports',
    'notifications',
    'teacher_hub',
  ],
  teacher: [
    'dashboard',
    'students.read',
    'assessments',
    'homework',
    'reports',
    'notifications',
    'teacher_hub',
  ],
  employee: ['dashboard', 'students.read'],
  driver: ['dashboard', 'transport'],
  parent: ['parent_hub'],
};

export interface BandInfo {
  code: 'EE' | 'ME' | 'AE' | 'BE';
  label: 'Exceeding' | 'Meeting' | 'Approaching' | 'Beginning';
  tone: 'green' | 'amber' | 'red';
}

export function getBand(pct: number | null | undefined): BandInfo {
  if (pct === null || pct === undefined || Number.isNaN(pct)) {
    return { code: 'BE', label: 'Beginning', tone: 'red' };
  }
  if (pct >= 80) {
    return { code: 'EE', label: 'Exceeding', tone: 'green' };
  }
  if (pct >= 65) {
    return { code: 'ME', label: 'Meeting', tone: 'green' };
  }
  if (pct >= 50) {
    return { code: 'AE', label: 'Approaching', tone: 'amber' };
  }
  return { code: 'BE', label: 'Beginning', tone: 'red' };
}

export type TrendValue = 'improving' | 'steady' | 'needs attention';

export function computeTrend(currentAvg: number | null, prevAvg: number | null): TrendValue {
  if (currentAvg === null || prevAvg === null) {
    return 'steady';
  }
  const delta = currentAvg - prevAvg;
  if (delta >= 3) return 'improving';
  if (delta <= -3) return 'needs attention';
  return 'steady';
}

export function generateTeacherComment(
  firstName: string,
  bandCode: 'EE' | 'ME' | 'AE' | 'BE',
  trend: TrendValue
): string {
  const name = firstName.trim() || 'This child';
  const openingByBand: Record<'EE' | 'ME' | 'AE' | 'BE', string> = {
    EE: `${name} demonstrates confident mastery across learning activities, participates enthusiastically in group routines, and consistently completes tasks with care.`,
    ME: `${name} is meeting developmental milestones comfortably, engages well during guided classroom sessions, and shows steady curiosity across learning areas.`,
    AE: `${name} is developing foundational skills steadily and benefits from regular guided practice during small-group activities and home reading routines.`,
    BE: `${name} is still settling into core classroom concepts and needs patient, one-on-one encouragement both at school and through daily practice at home.`,
  };

  const trendClauseByTrend: Record<TrendValue, string> = {
    improving: `Progress over this month is clearly improving compared with last month, and continued encouragement will help sustain this momentum.`,
    steady: `Overall progress remains steady compared with the previous month, with consistent effort across daily classroom work.`,
    'needs attention': `Recent scores show a slight dip from last month and need closer attention; we recommend reviewing homework together and checking in with the class teacher.`,
  };

  return `${openingByBand[bandCode]} ${trendClauseByTrend[trend]}`;
}

export function computeChildAgeLabel(dob: string | null | undefined, year?: number, month?: number): string {
  if (!dob || !/^\d{4}-\d{2}-\d{2}/.test(dob)) return '';
  const [y, m, d] = dob.slice(0, 10).split('-').map(Number);
  const ref = year && month ? new Date(year, month - 1, 28) : new Date();
  let age = ref.getFullYear() - y;
  if (ref.getMonth() + 1 < m || (ref.getMonth() + 1 === m && ref.getDate() < d)) {
    age -= 1;
  }
  if (age < 1) return 'Under 1 YEAR';
  return age === 1 ? '1 YEAR' : `${age} YEARS`;
}

export interface ReportTemplateDefaults {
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
  return_by_note: string;
}

export function buildDefaultTemplateFields(
  firstName: string,
  className: string,
  monthNameUpper: string,
  bandCode: 'EE' | 'ME' | 'AE' | 'BE'
): ReportTemplateDefaults {
  const n = firstName.trim() || 'The child';
  const isAdvanced = bandCode === 'EE' || bandCode === 'ME';
  return {
    area_numbers: [
      `${n} ${isAdvanced ? 'confidently identifies and counts numbers 1–20' : 'is practicing counting numbers 1–15 with guided support'}.`,
      `${n} enjoys sorting, matching, and comparing quantities using hands-on classroom manipulatives.`,
    ].join('\n'),
    area_language: [
      `${n} participates warmly during phonics circle and practices letter sounds and word recognition daily.`,
      `${n} enjoys picture storybooks and expresses ideas clearly when describing illustrations.`,
    ].join('\n'),
    area_theme_science: [
      `${n} shows curiosity exploring nature topics, plants, animals, and classroom discovery trays.`,
      `${n} names familiar objects and asks thoughtful questions during observation walks.`,
    ].join('\n'),
    area_social_emotional: [
      `${n} greets teachers and classmates cheerfully and is building positive sharing and turn-taking habits.`,
      `${n} responds well to gentle reminders and enjoys group playtime with peers.`,
    ].join('\n'),
    area_physical_education: [
      `${n} is eager to participate in outdoor games, balance activities, and movement routines.`,
      `${n} follows game instructions attentively during morning physical play.`,
    ].join('\n'),
    area_healthcare: [
      `${n} practices independent hygiene habits including handwashing before meals and tidying play materials.`,
      `${n} appears neat and comfortable throughout the school day.`,
    ].join('\n'),
    area_arts_craft: [
      `${n} enjoys working creatively with paints, brushes, crayons, and child-safe scissors.`,
      `${n} takes pride in completing art projects in ${className}.`,
    ].join('\n'),
    area_music: [
      `${n} participates joyfully in morning songs, rhythm clapping, and movement circles.`,
    ].join('\n'),
    class_target_expectations: [
      `To strengthen confident number formation and counting accuracy independently.`,
      `To practice daily letter sounds and recognize written first name effortlessly.`,
      `To continue building cooperative play, sharing, and self-expression with peers.`,
      `To complete guided classroom exercises with growing independence.`,
    ].join('\n'),
    end_of_month_performance: [
      `${n} has made encouraging progress across ${className} routines throughout ${monthNameUpper}.`,
      `${n} recognizes key letter sounds and participates actively in storytelling and circle time.`,
      `${n} mixes comfortably with classmates during outdoor play and group discovery.`,
    ].join('\n'),
    extraordinary_achievement: `${n} demonstrates strong curiosity and attention during hands-on discovery activities, often recalling key lesson details and sharing them enthusiastically with classmates.`,
    return_by_note: 'Kindly review this progress report and submit your Parent Feedback Report below.',
  };
}

export function formatTZS(amount: number, withPrefix = false): string {
  const rounded = Math.round(amount || 0);
  const formatted = rounded.toLocaleString('en-US', { maximumFractionDigits: 0 });
  return withPrefix ? `TZS ${formatted}` : formatted;
}

export function numberToWordsTZS(amount: number): string {
  const n = Math.round(amount || 0);
  if (n === 0) return 'Zero Tanzanian Shillings only';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function belowThousand(num: number): string {
    const parts: string[] = [];
    if (num >= 100) {
      parts.push(`${ones[Math.floor(num / 100)]} Hundred`);
      num %= 100;
    }
    if (num >= 20) {
      const t = tens[Math.floor(num / 10)];
      const o = ones[num % 10];
      parts.push(o ? `${t} ${o}` : t);
    } else if (num > 0) {
      parts.push(ones[num]);
    }
    return parts.join(' ');
  }

  const scales = [
    { val: 1_000_000_000, label: 'Billion' },
    { val: 1_000_000, label: 'Million' },
    { val: 1_000, label: 'Thousand' },
  ];

  let rem = n;
  const words: string[] = [];
  for (const s of scales) {
    if (rem >= s.val) {
      const chunk = Math.floor(rem / s.val);
      words.push(`${belowThousand(chunk)} ${s.label}`);
      rem %= s.val;
    }
  }
  if (rem > 0) {
    words.push(belowThousand(rem));
  }
  return `${words.join(' ')} Tanzanian Shillings only`;
}

export interface NotificationRecord {
  id: number;
  channel: string;
  recipient: string;
  subject: string;
  body: string;
}

export interface GatewaySendResult {
  success: boolean;
  providerMessageId: string;
  error?: string;
}

/**
 * Single SMS Gateway Integration Point (Stubbed for v1).
 *
 * Nothing auto-sends in v1: all notifications are queued in `notifications`
 * and only released when staff explicitly click Send / Send All Queued.
 *
 * To wire a real Tanzanian SMS aggregator (e.g. Africa's Talking, Beem Africa,
 * NextSMS, or Twilio), this single function requires:
 *  1. Registered Sender ID (e.g. `MSASANI-PRE` approved by TCRA / aggregator)
 *  2. Server-side API Key & Secret from `process.env.SMS_API_KEY` / `SMS_API_SECRET`
 *  3. Recipient phone normalization to E.164 (`+255...`)
 *  4. Delivery status webhook endpoint (`POST /api/webhooks/sms-delivery`) to
 *     update `notifications.status` from `sent` to `failed` if carrier rejects.
 */
export async function sendNotification(
  notification: NotificationRecord
): Promise<GatewaySendResult> {
  if (!notification.recipient || notification.recipient.trim().length < 7) {
    return {
      success: false,
      providerMessageId: '',
      error: 'Missing or invalid recipient phone number',
    };
  }
  return {
    success: true,
    providerMessageId: `stub-sms-${notification.id}-${Date.now()}`,
  };
}
