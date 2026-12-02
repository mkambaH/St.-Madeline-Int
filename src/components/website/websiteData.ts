export const WEBSITE_IMAGES = {
  crest: '/assets/website/st-madeleine-crest.png',
  crestFallback: '/assets/aistudio/829003702_18178289719427729_4785137553781067230_n_ca24ebe1.jpg',
  heroClassroom: '/src/assets/images/hero_classroom_1796123572478.jpg',
  studioToddlers: '/src/assets/images/studio_toddlers_1796123572724.jpg',
  campusGarden: '/src/assets/images/campus_garden_1796123573327.jpg',
  studioNursery: '/src/assets/images/studio_nursery_1796123574690.jpg',
  studioPrek: '/src/assets/images/studio_prek_1796123573480.jpg',
} as const;

export type AgeGroupKey = 'toddlers' | 'nursery' | 'prek';

export interface StudioProfile {
  key: AgeGroupKey;
  tabLabel: string;
  shortLabel: string;
  ageRange: string;
  img: string;
  imgAlt: string;
  ratio: string;
  hours: string;
  title: string;
  shortName: string;
  desc: string;
  teacher: string;
  focus: string;
}

export const STUDIOS: Record<AgeGroupKey, StudioProfile> = {
  toddlers: {
    key: 'toddlers',
    tabLabel: 'Toddlers (18m–2.5y)',
    shortLabel: 'Toddlers',
    ageRange: '18m – 2.5y · 1:4',
    img: WEBSITE_IMAGES.studioToddlers,
    imgAlt: 'Little Explorers Toddler Sensory Studio',
    ratio: '1:4 Teacher Ratio',
    hours: '8:00 AM – 12:30 PM / 3:00 PM',
    title: 'Little Explorers Sensory Studio',
    shortName: 'Little Explorers',
    desc: 'A gentle, sunlit haven for first-time learners. Days flow through tactile Montessori trays, acoustic music circles, and shaded courtyard play.',
    teacher: 'Ms. Camille Laurent',
    focus: 'Sensory Language & Motor Play',
  },
  nursery: {
    key: 'nursery',
    tabLabel: 'Nursery (2.5y–3.5y)',
    shortLabel: 'Nursery',
    ageRange: '2.5y – 3.5y · 1:6',
    img: WEBSITE_IMAGES.studioNursery,
    imgAlt: 'Nursery Art and Music Atelier',
    ratio: '1:6 Teacher Ratio',
    hours: '8:00 AM – 2:30 PM',
    title: 'Nursery Art & Music Atelier',
    shortName: 'Nursery Atelier',
    desc: 'Curious three-year-olds explore expressive watercolor painting, rhythm instruments, and collaborative dramatic play in bilingual small groups.',
    teacher: 'Mr. Mateo Reyes',
    focus: 'Creative Atelier & Social Confidence',
  },
  prek: {
    key: 'prek',
    tabLabel: 'Pre-K (3.5y–5y)',
    shortLabel: 'Pre-K',
    ageRange: '3.5y – 5y · 1:7',
    img: WEBSITE_IMAGES.studioPrek,
    imgAlt: 'Pre-K Discovery and Inquiry Room',
    ratio: '1:7 Teacher Ratio',
    hours: '8:00 AM – 3:00 PM',
    title: 'Pre-K Discovery & Inquiry Room',
    shortName: 'Pre-K Discovery',
    desc: 'Hands-on early literacy, global storytelling, botanical science journals, and joyful readiness for international primary school.',
    teacher: 'Ms. Camille Laurent & Mr. Mateo',
    focus: 'Early Literacy & Global Inquiry',
  },
};

export interface RhythmSlot {
  time: string;
  title: string;
  icon: 'sun' | 'brush' | 'yard' | 'music';
  parentCopy: string;
  teacherCopy: string;
}

export const DAILY_RHYTHM: RhythmSlot[] = [
  {
    time: '8:00 AM',
    title: 'Warm Welcome & Tea',
    icon: 'sun',
    parentCopy: 'Gentle drop-off with homeroom greetings, morning song, and cozy reading corners.',
    teacherCopy: 'Greet families at the courtyard gate, log wellness notes, and open sensory trays.',
  },
  {
    time: '9:15 AM',
    title: 'Atelier & Discovery',
    icon: 'brush',
    parentCopy: 'Small-group art, clay sculpting, early numeracy, and bilingual storytelling.',
    teacherCopy: 'Facilitate 4-child inquiry stations and capture 2 photo moments per studio.',
  },
  {
    time: '11:00 AM',
    title: 'Garden & Family Lunch',
    icon: 'yard',
    parentCopy: 'Herb watering in the shaded courtyard followed by warm, nutritious family-style lunch.',
    teacherCopy: 'Guide botanical watering rotation, verify allergy placemats, and lead grace song.',
  },
  {
    time: '1:30 PM',
    title: 'Rest, Music & Reflection',
    icon: 'music',
    parentCopy: 'Quiet rest time, afternoon acoustic sing-along, and daily teacher notes sent home.',
    teacherCopy: 'Publish daily classroom highlights to the Parent Hub before 3:00 PM dismissal.',
  },
];

export interface GalleryMoment {
  id: string;
  img: string;
  alt: string;
  shortTitle: string;
  location: string;
  modalTitle: string;
  modalMeta: string;
  caption: string;
}

export const GALLERY_MOMENTS: GalleryMoment[] = [
  {
    id: 'garden',
    img: WEBSITE_IMAGES.campusGarden,
    alt: 'Courtyard garden',
    shortTitle: 'Garden Herbs',
    location: 'Courtyard',
    modalTitle: 'Morning Herb Watering',
    modalMeta: 'Ms. Camille · Courtyard Garden',
    caption: 'Our Nursery learners harvested fresh basil and counted ladybugs along the cedar planter beds.',
  },
  {
    id: 'atelier',
    img: WEBSITE_IMAGES.studioNursery,
    alt: 'Nursery art atelier',
    shortTitle: 'Hibiscus Paint',
    location: 'Art Atelier',
    modalTitle: 'Hibiscus Watercolors',
    modalMeta: 'Mr. Mateo · Art Atelier',
    caption: 'Exploring warm crimson and terracotta pigments using natural pressed flower brushes.',
  },
  {
    id: 'library',
    img: WEBSITE_IMAGES.studioPrek,
    alt: 'Pre-K discovery library',
    shortTitle: 'World Map',
    location: 'Pre-K Library',
    modalTitle: 'World Map Discovery',
    modalMeta: 'Ms. Camille · Pre-K Library',
    caption: 'Pre-K students matched postcards from grandparents around the globe on our wooden map.',
  },
  {
    id: 'sensory',
    img: WEBSITE_IMAGES.studioToddlers,
    alt: 'Toddler sensory room',
    shortTitle: 'Sensory Blocks',
    location: 'Toddler Studio',
    modalTitle: 'Quiet Sensory Blocks',
    modalMeta: 'Ms. Camille · Toddler Studio',
    caption: 'Building tall cedar towers and practicing gentle sharing during morning free play.',
  },
];

export interface CommunityEvent {
  id: string;
  dateTime: string;
  title: string;
  description: string;
  baseCount: number;
}

export const COMMUNITY_EVENTS: CommunityEvent[] = [
  {
    id: 'picnic',
    dateTime: 'Sat, Dec 12 · 9:30 AM',
    title: 'Autumn Family Picnic',
    description:
      'Courtyard lawn gathering with acoustic guitar, leaf printing, and warm pastries for parents and little ones.',
    baseCount: 24,
  },
  {
    id: 'story',
    dateTime: 'Wed, Dec 16 · 10:00 AM',
    title: 'Bilingual Story Morning',
    description:
      'Parents are invited to read favorite picture books aloud with Ms. Camille in the Pre-K Discovery Library.',
    baseCount: 11,
  },
  {
    id: 'showcase',
    dateTime: 'Fri, Dec 18 · 9:00 AM',
    title: 'Winter Atelier Showcase',
    description:
      'Walk through our gallery of student clay sculptures, watercolor journals, and holiday songs.',
    baseCount: 32,
  },
];

export interface TourStop {
  id: number;
  stopLabel: string;
  title: string;
  img: string;
  imgAlt: string;
  hotspots: Array<{
    pin: string;
    title: string;
    desc: string;
  }>;
}

export const TOUR_STOPS: TourStop[] = [
  {
    id: 0,
    stopLabel: 'Stop 01 · Ages 18m – 2.5y',
    title: 'Little Explorers Room',
    img: WEBSITE_IMAGES.studioToddlers,
    imgAlt: 'Little Explorers Room',
    hotspots: [
      {
        pin: 'Sensory Trays',
        title: 'Birch Sensory Trays',
        desc: 'Rounded-edge wooden trays rotated weekly with natural linen cloths, cedar blocks, and safe botanical textures.',
      },
      {
        pin: 'Reading Alcove',
        title: 'Cozy Reading Alcove',
        desc: 'Low floor cushions and board books placed at toddler eye-level to invite independent storytime.',
      },
    ],
  },
  {
    id: 1,
    stopLabel: 'Stop 02 · Ages 2.5y – 3.5y',
    title: 'Atelier & Music Studio',
    img: WEBSITE_IMAGES.studioNursery,
    imgAlt: 'Atelier and Music Studio',
    hotspots: [
      {
        pin: 'Watercolor Easels',
        title: 'Natural Pigment Easels',
        desc: 'Washable, non-toxic botanical paints and thick bamboo brushes sized for developing fine motor grip.',
      },
      {
        pin: 'Music Corner',
        title: 'Acoustic Music Corner',
        desc: 'Wooden xylophones, shakers, and rhythm sticks for Mr. Mateo’s daily bilingual song circle.',
      },
    ],
  },
  {
    id: 2,
    stopLabel: 'Stop 03 · Ages 3.5y – 5y',
    title: 'Pre-K Discovery Library',
    img: WEBSITE_IMAGES.studioPrek,
    imgAlt: 'Pre-K Discovery Library',
    hotspots: [
      {
        pin: 'Global Postcard Map',
        title: 'Global Postcard Map',
        desc: 'Wooden world map where families pin heritage stories, flags, and cultural celebrations.',
      },
      {
        pin: 'Science Table',
        title: 'Botanical Science Table',
        desc: 'Magnifying glasses, seed germination jars, and nature journals for budding Pre-K scientists.',
      },
    ],
  },
  {
    id: 3,
    stopLabel: 'Stop 04 · All Ages',
    title: 'Shaded Courtyard Garden',
    img: WEBSITE_IMAGES.campusGarden,
    imgAlt: 'Shaded Courtyard Garden',
    hotspots: [
      {
        pin: 'Herb Planter Beds',
        title: 'Raised Herb Planter Beds',
        desc: 'Child-height cedar beds where learners water basil, mint, and marigolds every morning.',
      },
      {
        pin: 'Wooden Playhouse',
        title: 'Shaded Cedar Playhouse',
        desc: 'UV-shaded outdoor stage for dramatic play, mud kitchen baking, and gross-motor balance.',
      },
    ],
  },
];

export const CLASSROOM_SCHEDULES: Record<
  AgeGroupKey,
  Array<{ time: string; title: string; detail: string }>
> = {
  toddlers: [
    {
      time: '8:00 AM – 8:45 AM',
      title: 'Warm Welcome & Sensory Free Play',
      detail: 'Individual greetings, soft music, and tactile wooden trays.',
    },
    {
      time: '9:00 AM – 10:00 AM',
      title: 'Morning Circle & Courtyard Walk',
      detail: 'Action rhymes, bubble play, and gentle garden exploration.',
    },
    {
      time: '10:30 AM – 11:30 AM',
      title: 'Art Exploration & Family Lunch',
      detail: 'Finger painting with natural pigments followed by warm lunch.',
    },
    {
      time: '12:00 PM – 2:30 PM',
      title: 'Cozy Rest & Afternoon Story',
      detail: 'Quiet nap mats, soft lullabies, and parent pickup notes.',
    },
  ],
  nursery: [
    {
      time: '8:00 AM – 9:00 AM',
      title: 'Morning Gathering & Bilingual Song',
      detail: 'Greeting friends, weather chart, and rhythm instruments.',
    },
    {
      time: '9:15 AM – 10:30 AM',
      title: 'Atelier & Dramatic Play',
      detail: 'Watercolor painting, clay sculpting, and cooperative pretend play.',
    },
    {
      time: '10:45 AM – 12:00 PM',
      title: 'Garden Discovery & Lunch',
      detail: 'Watering herb beds and shared family-style lunch.',
    },
    {
      time: '12:30 PM – 2:30 PM',
      title: 'Rest, Music & Dismissal',
      detail: 'Quiet rest followed by acoustic guitar sing-along.',
    },
  ],
  prek: [
    {
      time: '8:00 AM – 9:00 AM',
      title: 'Morning Meeting & Journal Time',
      detail: 'Calendar math, emotion check-in, and morning drawing.',
    },
    {
      time: '9:15 AM – 10:45 AM',
      title: 'Literacy & Science Inquiry',
      detail: 'Phonics games, globe discovery, and seed observation.',
    },
    {
      time: '11:00 AM – 12:30 PM',
      title: 'Outdoor Games & Lunch',
      detail: 'Obstacle courses, courtyard gardening, and warm lunch.',
    },
    {
      time: '1:00 PM – 3:00 PM',
      title: 'Atelier Project & Reflection',
      detail: 'Collaborative building, read-alouds, and daily reflection.',
    },
  ],
};

export interface HubFeedPost {
  id: string;
  author: string;
  initials: string;
  tone: 'primary' | 'tertiary';
  meta: string;
  category: string;
  img?: string;
  imgAlt?: string;
  body: string;
  audience: string;
  thanks: number;
  thanked?: boolean;
}

export const INITIAL_HUB_POSTS: HubFeedPost[] = [
  {
    id: 'post-1',
    author: 'Ms. Camille Laurent',
    initials: 'CL',
    tone: 'primary',
    meta: 'Nursery Atelier · 10:45 AM',
    category: 'Art & Nature',
    img: WEBSITE_IMAGES.studioNursery,
    imgAlt: 'Watercolor easels',
    body: 'Today our Nursery friends mixed warm crimson and marigold watercolors using pressed hibiscus petals. Everyone proudly signed their artwork for the Winter Showcase!',
    audience: 'Shared with Nursery Parents',
    thanks: 12,
    thanked: false,
  },
  {
    id: 'post-2',
    author: 'Mr. Mateo Reyes',
    initials: 'MR',
    tone: 'tertiary',
    meta: 'Courtyard Garden · 11:20 AM',
    category: 'Outdoor Play',
    body: 'Watered the basil and mint beds before family-style lunch. Reminder: cozy rain boots are helpful for Friday’s garden walk!',
    audience: 'All Studios',
    thanks: 8,
    thanked: false,
  },
];

export interface IncomingParentNote {
  id: string;
  childAndStudio: string;
  tag: string;
  tone: 'primary' | 'tertiary';
  message: string;
  acknowledged: boolean;
}

export const INITIAL_PARENT_NOTES: IncomingParentNote[] = [
  {
    id: 'note-1',
    childAndStudio: 'Leo Santos · Nursery Atelier',
    tag: 'Early Pickup',
    tone: 'primary',
    message: '“Grandma Elena will pick up Leo at 2:15 PM today after music circle.”',
    acknowledged: false,
  },
  {
    id: 'note-2',
    childAndStudio: 'Maya Cruz · Little Explorers',
    tag: 'Garden Gear',
    tone: 'tertiary',
    message: '“Left Maya’s yellow rain boots in cubby #4 for tomorrow’s courtyard walk!”',
    acknowledged: false,
  },
];
