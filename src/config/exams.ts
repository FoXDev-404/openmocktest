// The 16 exam hubs from design/home.html. Footers and the command palette read this file.
import type { ExamHub } from '@/types/domain';

export const EXAM_HUBS: readonly ExamHub[] = [
  {
    "id": "ssc-gd",
    "name": "SSC GD Constable",
    "url": "/ssc-gd/",
    "category": "ssc",
    "categoryLabel": "SSC",
    "featured": true,
    "subtitle": "45+ Full Mocks & Shift PYQs",
    "keywords": "ssc gd constable 2027 crpf bsf cisf rifleman",
    "monogram": "GD",
    "badgeBg": "from-blue-600 to-indigo-600"
  },
  {
    "id": "ssc-cgl",
    "name": "SSC CGL",
    "url": "/ssc-cgl/",
    "category": "ssc",
    "categoryLabel": "SSC",
    "featured": true,
    "subtitle": "Tier 1 & 2 Full Mocks",
    "keywords": "ssc cgl combined graduate level tier 1 tier 2 2027",
    "monogram": "CG",
    "badgeBg": "from-indigo-600 to-violet-600"
  },
  {
    "id": "ssc-chsl",
    "name": "SSC CHSL",
    "url": "/ssc-chsl/",
    "category": "ssc",
    "categoryLabel": "SSC",
    "featured": true,
    "subtitle": "10+2 Mocks & PYQ Shifts",
    "keywords": "ssc chsl 10+2 ldc deo typing",
    "monogram": "CH",
    "badgeBg": "from-sky-500 to-blue-600"
  },
  {
    "id": "ssc-mts",
    "name": "SSC MTS",
    "url": "/ssc-mts/",
    "category": "ssc",
    "categoryLabel": "SSC",
    "featured": true,
    "subtitle": "Session I & II Practice Sets",
    "keywords": "ssc mts havaldar session 1 session 2",
    "monogram": "MT",
    "badgeBg": "from-cyan-500 to-blue-600"
  },
  {
    "id": "rrb-ntpc",
    "name": "RRB NTPC",
    "url": "/rrb-ntpc/",
    "category": "railways",
    "categoryLabel": "Railways",
    "featured": true,
    "subtitle": "CBT 1 & CBT 2 Mock Series",
    "keywords": "rrb ntpc railway graduate undergraduate station master",
    "monogram": "NT",
    "badgeBg": "from-emerald-500 to-teal-600"
  },
  {
    "id": "rrb-group-d",
    "name": "RRB Group D",
    "url": "/rrb-group-d/",
    "category": "railways",
    "categoryLabel": "Railways",
    "featured": true,
    "subtitle": "100-Q Science & Math Mocks",
    "keywords": "rrb group d level 1 railway science math",
    "monogram": "GD",
    "badgeBg": "from-teal-500 to-emerald-600"
  },
  {
    "id": "up-police",
    "name": "UP Police Constable",
    "url": "/up-police/",
    "category": "police",
    "categoryLabel": "Police & State",
    "featured": true,
    "subtitle": "150-Q Full Exam Pattern",
    "keywords": "up police constable si upprpb uttar pradesh",
    "monogram": "UP",
    "badgeBg": "from-amber-500 to-orange-600"
  },
  {
    "id": "ibps-po",
    "name": "IBPS PO & Clerk",
    "url": "/ibps-po/",
    "category": "banking",
    "categoryLabel": "Banking",
    "featured": true,
    "subtitle": "Prelims & Mains Sectional Tests",
    "keywords": "ibps po clerk banking prelims mains rrb",
    "monogram": "IB",
    "badgeBg": "from-rose-500 to-pink-600"
  },
  {
    "id": "ssc-cpo",
    "name": "SSC CPO",
    "url": "/ssc-cpo/",
    "category": "ssc",
    "categoryLabel": "SSC",
    "featured": false,
    "subtitle": "SI Delhi Police & CAPF",
    "keywords": "ssc cpo sub inspector capf delhi police",
    "monogram": "CP",
    "badgeBg": "from-blue-600 to-indigo-600"
  },
  {
    "id": "ssc-je",
    "name": "SSC JE",
    "url": "/ssc-je/",
    "category": "ssc",
    "categoryLabel": "SSC",
    "featured": false,
    "subtitle": "Junior Engineer Paper 1",
    "keywords": "ssc je junior engineer civil mechanical electrical 2027",
    "monogram": "JE",
    "badgeBg": "from-indigo-600 to-blue-600"
  },
  {
    "id": "rrb-alp",
    "name": "RRB ALP",
    "url": "/rrb-alp/",
    "category": "railways",
    "categoryLabel": "Railways",
    "featured": false,
    "subtitle": "Assistant Loco Pilot CBT",
    "keywords": "rrb alp assistant loco pilot technician railway",
    "monogram": "AL",
    "badgeBg": "from-emerald-500 to-teal-600"
  },
  {
    "id": "bihar-police",
    "name": "Bihar Police",
    "url": "/bihar-police/",
    "category": "police",
    "categoryLabel": "Police & State",
    "featured": false,
    "subtitle": "CSBC Constable & SI Mocks",
    "keywords": "bihar police csbc constable daroga si",
    "monogram": "BP",
    "badgeBg": "from-amber-500 to-orange-600"
  },
  {
    "id": "upsssc-pet",
    "name": "UPSSSC PET",
    "url": "/upsssc-pet/",
    "category": "police",
    "categoryLabel": "Police & State",
    "featured": false,
    "subtitle": "100-Q Preliminary Test",
    "keywords": "upsssc pet uttar pradesh lekhpal vdo",
    "monogram": "PE",
    "badgeBg": "from-orange-500 to-amber-600"
  },
  {
    "id": "delhi-police",
    "name": "Delhi Police",
    "url": "/delhi-police/",
    "category": "police",
    "categoryLabel": "Police & State",
    "featured": false,
    "subtitle": "Constable Executive & Computer",
    "keywords": "delhi police constable executive head constable",
    "monogram": "DP",
    "badgeBg": "from-slate-700 to-slate-900"
  },
  {
    "id": "sbi-clerk",
    "name": "SBI PO & Clerk",
    "url": "/sbi-clerk/",
    "category": "banking",
    "categoryLabel": "Banking",
    "featured": false,
    "subtitle": "Prelims & Mains Full Series",
    "keywords": "sbi po clerk junior associate banking",
    "monogram": "SB",
    "badgeBg": "from-rose-500 to-red-600"
  },
  {
    "id": "rajasthan-cet",
    "name": "Rajasthan CET",
    "url": "/rajasthan-cet/",
    "category": "police",
    "categoryLabel": "Police & State",
    "featured": false,
    "subtitle": "Graduation & 12th Level",
    "keywords": "rajasthan cet rssb rsmssb state exam",
    "monogram": "RC",
    "badgeBg": "from-amber-600 to-yellow-600"
  }
];

export const FEATURED_EXAM_HUBS = EXAM_HUBS.filter((exam) => exam.featured);
export const OTHER_EXAM_HUBS = EXAM_HUBS.filter((exam) => !exam.featured);

export const EXAM_CATEGORIES = [
  { id: 'ssc', label: 'SSC' },
  { id: 'railways', label: 'Railways' },
  { id: 'police', label: 'Police & State' },
  { id: 'banking', label: 'Banking' },
] as const;

export function examHubBySlug(slug: string): ExamHub | undefined {
  return EXAM_HUBS.find((exam) => exam.id === slug);
}

export function examHubsByCategory(category: ExamHub['category']): readonly ExamHub[] {
  return EXAM_HUBS.filter((exam) => exam.category === category);
}
