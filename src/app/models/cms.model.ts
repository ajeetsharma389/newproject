export type CmsCategory = 'Guide' | 'Checklist' | 'INR Cost' | 'AI Q&A';

export type PatientStage =
  | 'Just starting out'
  | 'Choosing an IVF centre'
  | 'Preparing & coping';

export type CmsStatus = 'Published' | 'Draft';

export interface CmsEntry {
  id: number;
  title: string;
  category: CmsCategory;
  stage: PatientStage;
  meta: string;
  status: CmsStatus;
  body: string;
  updatedAt: string;
}

export type CategoryFilter = 'all' | CmsCategory;

export interface ToastMessage {
  text: string;
  tone: 'info' | 'error';
  undoEntry?: CmsEntry;
}

export interface CostEstimateItem {
  id: string;
  label: string;
  detail: string;
  minInr: number;
  maxInr: number;
  required?: boolean;
  defaultSelected: boolean;
}

export interface SitePagesConfig {
  brandName: string;
  brandTagline: string;
  portalKicker: string;
  portalHeadline: string;
  portalDescription: string;
  portalPrimaryCta: string;
  portalSecondaryCta: string;
  diagnosisHeading: string;
  diagnosisDescription: string;
  clinicsHeading: string;
  clinicsDescription: string;
  emotionsHeading: string;
  emotionsDescription: string;
  checklistKicker: string;
  checklistHeading: string;
  checklistDescription: string;
  costsKicker: string;
  costsHeading: string;
  costsDescription: string;
  costsNote: string;
}

export const DEFAULT_SITE_PAGES: SitePagesConfig = {
  brandName: 'Aarav',
  brandTagline: "Men's Fertility & IVF Companion",
  portalKicker: 'Patient Companion · Live from Content Manager',
  portalHeadline: 'Clear, unhurried guidance for men navigating fertility & IVF',
  portalDescription:
    'Plain-language explanations, ART Act 2021 clinic verification steps, and transparent INR cost ranges—without medical jargon or judgement.',
  portalPrimaryCta: 'Open Clinic Checklist',
  portalSecondaryCta: 'Estimate INR Costs',
  diagnosisHeading: 'Just starting out',
  diagnosisDescription:
    'First baseline tests, which specialist to consult, and honest answers to common worries.',
  clinicsHeading: 'Choosing an IVF centre',
  clinicsDescription:
    'Verify clinic compliance under the ART Act 2021 and compare transparent INR package ranges.',
  emotionsHeading: 'Preparing & coping',
  emotionsDescription:
    'Support for handling stress, partner conversations, and family expectations with dignity.',
  checklistKicker: 'ART Act 2021 · Verification Companion',
  checklistHeading: 'Clinic comparison checklist',
  checklistDescription:
    'Bring these checks to your first consultation. Every item below is synced directly with published Checklist entries from the Content Manager.',
  costsKicker: 'Transparent Planning · India',
  costsHeading: 'INR cost estimator & package notes',
  costsDescription:
    'Select the components your doctor advises to see a realistic Indian rupee range before signing any clinic package.',
  costsNote:
    'Ask every clinic for an itemized written estimate covering hormonal injections, anesthesia, embryo freezing, and follow-up blood work so there are no surprise bills.',
};

export interface CmsBackupPayload {
  version: 1;
  exportedAt: string;
  entries: CmsEntry[];
  sitePages: SitePagesConfig;
  costItems: CostEstimateItem[];
}

export const CMS_CATEGORIES: readonly CmsCategory[] = [
  'Guide',
  'Checklist',
  'INR Cost',
  'AI Q&A',
] as const;

export const PATIENT_STAGES: readonly PatientStage[] = [
  'Just starting out',
  'Choosing an IVF centre',
  'Preparing & coping',
] as const;

export const INITIAL_CMS_ENTRIES: readonly CmsEntry[] = [
  {
    id: 1,
    title: 'Semen analysis, explained gently',
    category: 'Guide',
    stage: 'Just starting out',
    meta: 'First baseline test',
    status: 'Published',
    body: 'Checks sperm count, motility (movement), and morphology (shape). Two samples taken 4–6 weeks apart after 2–3 days of abstinence give your doctor a clear, reliable picture.',
    updatedAt: '2026-12-20T09:00:00.000Z',
  },
  {
    id: 2,
    title: 'Which doctor to contact first',
    category: 'Guide',
    stage: 'Just starting out',
    meta: 'Andrologist / Urologist',
    status: 'Published',
    body: 'Start with an Andrologist or Urologist who focuses on male reproductive health before committing to an IVF cycle. Many male-factor issues respond to 4–6 months of targeted medicine.',
    updatedAt: '2026-12-21T11:30:00.000Z',
  },
  {
    id: 3,
    title: 'Verify National ART Registry & Level-2 ID',
    category: 'Checklist',
    stage: 'Choosing an IVF centre',
    meta: 'ART Act 2021 required',
    status: 'Published',
    body: 'Every IVF centre in India must be registered on the National ART & Surrogacy Registry and display its active registration number openly at reception.',
    updatedAt: '2026-12-22T14:15:00.000Z',
  },
  {
    id: 4,
    title: 'IVF with ICSI Package Range (India)',
    category: 'INR Cost',
    stage: 'Choosing an IVF centre',
    meta: '₹1,30,000 – ₹2,10,000',
    status: 'Published',
    body: 'Covers standard IVF plus single-sperm ICSI micromanipulation for male factor infertility. Always confirm whether hormonal injections (₹40,000–₹80,000) are billed separately.',
    updatedAt: '2026-12-23T16:45:00.000Z',
  },
  {
    id: 5,
    title: 'Managing stress, guilt & family pressure',
    category: 'Guide',
    stage: 'Preparing & coping',
    meta: 'Emotional care',
    status: 'Published',
    body: 'Male infertility is a medical condition, not a personal failing. Share only what feels safe with relatives, take quiet daily walks with your partner, and ask your clinic for a confidential counsellor.',
    updatedAt: '2026-12-24T10:20:00.000Z',
  },
  {
    id: 6,
    title: 'AI Q&A: Is semen analysis or TESA painful?',
    category: 'AI Q&A',
    stage: 'Just starting out',
    meta: 'AI Guide response',
    status: 'Draft',
    body: 'A standard semen analysis is completely painless and done privately. If surgical sperm retrieval (TESA) is ever needed, it is performed under local or short anesthesia with mild soreness for 1–2 days.',
    updatedAt: '2026-12-25T08:10:00.000Z',
  },
];

export const COST_ESTIMATE_ITEMS: readonly CostEstimateItem[] = [
  {
    id: 'baseline-workup',
    label: 'Semen analysis & baseline male workup',
    detail: 'Two semen tests, hormone panel (FSH, LH, Testosterone), and scrotal Doppler if advised.',
    minInr: 4500,
    maxInr: 12000,
    required: true,
    defaultSelected: true,
  },
  {
    id: 'ivf-base',
    label: 'Standard IVF cycle (retrieval, lab & transfer)',
    detail: 'Oocyte pick-up, embryology lab handling, and fresh embryo transfer.',
    minInr: 95000,
    maxInr: 145000,
    required: true,
    defaultSelected: true,
  },
  {
    id: 'icsi',
    label: 'ICSI micromanipulation add-on',
    detail: 'Single-sperm injection recommended for low count, low motility, or morphology concerns.',
    minInr: 25000,
    maxInr: 45000,
    defaultSelected: true,
  },
  {
    id: 'injections',
    label: 'Hormonal stimulation injections',
    detail: 'Often billed separately from base IVF packages depending on dosage and brand.',
    minInr: 40000,
    maxInr: 80000,
    defaultSelected: true,
  },
  {
    id: 'tesa',
    label: 'TESA / surgical sperm retrieval',
    detail: 'Short day-care procedure performed under local or brief general anesthesia if needed.',
    minInr: 25000,
    maxInr: 55000,
    defaultSelected: false,
  },
  {
    id: 'cryo',
    label: 'Embryo freezing & first-year storage',
    detail: 'Vitrification and cryostorage for future frozen embryo transfer (FET) attempts.',
    minInr: 18000,
    maxInr: 35000,
    defaultSelected: false,
  },
];
