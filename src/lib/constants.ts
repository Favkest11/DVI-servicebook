export const SEVERITIES = ['GREEN', 'YELLOW', 'RED'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const ROLES = ['ADMIN', 'MECHANIC'] as const;
export type Role = (typeof ROLES)[number];

export const INSPECTION_STATUSES = ['DRAFT', 'COMPLETED'] as const;
export type InspectionStatus = (typeof INSPECTION_STATUSES)[number];

export const REMINDER_TYPES = ['NEXT_SERVICE', 'DEFERRED_REPAIR'] as const;
export type ReminderType = (typeof REMINDER_TYPES)[number];

export const REMINDER_STATUSES = ['PENDING', 'SENT'] as const;
export type ReminderStatus = (typeof REMINDER_STATUSES)[number];

export const CHANNELS = ['EMAIL', 'SMS'] as const;
export type Channel = (typeof CHANNELS)[number];

export const PLANS = ['FREE', 'PRO'] as const;
export type Plan = (typeof PLANS)[number];

/** Locale settings: change these to switch currency / distance units app-wide. */
export const CURRENCY_SYMBOL = '$';
export const DISTANCE_UNIT = 'mi';

export const CATEGORIES = {
  ENGINE: 'Engine',
  BRAKES: 'Brakes',
  SUSPENSION: 'Suspension & Steering',
  FLUIDS: 'Fluids',
  ELECTRICAL: 'Electrical',
  TIRES: 'Tires',
} as const;
export type CategoryKey = keyof typeof CATEGORIES;
export const CATEGORY_ORDER: CategoryKey[] = ['ENGINE', 'BRAKES', 'SUSPENSION', 'FLUIDS', 'ELECTRICAL', 'TIRES'];

export function categoryLabel(key: string): string {
  return (CATEGORIES as Record<string, string>)[key] ?? key;
}

/** Preset inspection template: the technician only taps a color. */
export const INSPECTION_TEMPLATE: ReadonlyArray<{ category: CategoryKey; title: string }> = [
  { category: 'ENGINE', title: 'Engine oil (level & condition)' },
  { category: 'ENGINE', title: 'Engine air filter' },
  { category: 'ENGINE', title: 'Serpentine / timing belt' },
  { category: 'ENGINE', title: 'Oil & coolant leaks' },
  { category: 'ENGINE', title: 'Engine mounts' },

  { category: 'BRAKES', title: 'Front brake pads' },
  { category: 'BRAKES', title: 'Rear brake pads' },
  { category: 'BRAKES', title: 'Front rotors' },
  { category: 'BRAKES', title: 'Rear rotors' },
  { category: 'BRAKES', title: 'Brake hoses & lines' },

  { category: 'SUSPENSION', title: 'Front shocks / struts' },
  { category: 'SUSPENSION', title: 'Rear shocks / struts' },
  { category: 'SUSPENSION', title: 'Ball joints' },
  { category: 'SUSPENSION', title: 'Tie rods & tie rod ends' },
  { category: 'SUSPENSION', title: 'Control arm bushings' },
  { category: 'SUSPENSION', title: 'CV boots' },

  { category: 'FLUIDS', title: 'Brake fluid' },
  { category: 'FLUIDS', title: 'Coolant' },
  { category: 'FLUIDS', title: 'Power steering / transmission fluid' },
  { category: 'FLUIDS', title: 'Washer fluid' },

  { category: 'ELECTRICAL', title: 'Battery' },
  { category: 'ELECTRICAL', title: 'Headlights & parking lights' },
  { category: 'ELECTRICAL', title: 'Brake lights & turn signals' },
  { category: 'ELECTRICAL', title: 'Wiper blades' },

  { category: 'TIRES', title: 'Front tire tread' },
  { category: 'TIRES', title: 'Rear tire tread' },
  { category: 'TIRES', title: 'Tire pressure' },
];

export const SEVERITY_META: Record<
  Severity,
  { label: string; short: string; dot: string; badge: string; activeButton: string; card: string; text: string }
> = {
  RED: {
    label: 'Urgent',
    short: 'Red',
    dot: 'bg-red-500',
    badge: 'bg-red-100 text-red-800 ring-red-200',
    activeButton: 'bg-red-600 text-white ring-red-600 shadow-md shadow-red-200',
    card: 'border-red-200 bg-red-50/60',
    text: 'text-red-700',
  },
  YELLOW: {
    label: 'Recommended',
    short: 'Yellow',
    dot: 'bg-amber-400',
    badge: 'bg-amber-100 text-amber-900 ring-amber-200',
    activeButton: 'bg-amber-400 text-amber-950 ring-amber-400 shadow-md shadow-amber-200',
    card: 'border-amber-200 bg-amber-50/60',
    text: 'text-amber-700',
  },
  GREEN: {
    label: 'OK',
    short: 'Green',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    activeButton: 'bg-emerald-600 text-white ring-emerald-600 shadow-md shadow-emerald-200',
    card: 'border-slate-200 bg-white',
    text: 'text-emerald-700',
  },
};

/** Service reminder is sent N days before the due date */
export const NEXT_SERVICE_LEAD_DAYS = 14;
/** Deferred repair reminder is sent N days after the inspection */
export const DEFERRED_REPAIR_DELAY_DAYS = 30;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
