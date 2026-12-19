import type { SubjectKey } from '@/types/domain';

export type SscGdChapter = {
  slug: string;
  subjectKey: SubjectKey;
  nameEn: string;
  nameHi: string;
  sortOrder: number;
};

/**
 * The 68 canonical chapter slugs used by the SSC GD Constable 2026 dataset.
 *
 * Chapters are global rows shared with other exams. The importer only inserts
 * missing slugs; existing rows (and their localised labels) are left untouched.
 */
export const SSC_GD_CHAPTERS: readonly SscGdChapter[] = [
  { slug: 'alphabetical-order-and-word-formation', subjectKey: 'reasoning', nameEn: 'Alphabetical Order & Word Formation', nameHi: 'वर्णमाला क्रम और शब्द निर्माण', sortOrder: 0 },
  { slug: 'alphanumeric-series', subjectKey: 'reasoning', nameEn: 'Alphanumeric Series', nameHi: 'अक्षरांकीय श्रृंखला', sortOrder: 1 },
  { slug: 'analogy', subjectKey: 'reasoning', nameEn: 'Analogy', nameHi: 'सादृश्यता', sortOrder: 2 },
  { slug: 'blood-relations', subjectKey: 'reasoning', nameEn: 'Blood Relations', nameHi: 'रक्त संबंध', sortOrder: 3 },
  { slug: 'calendar-and-clock', subjectKey: 'reasoning', nameEn: 'Calendar & Clock', nameHi: 'कैलेंडर और घड़ी', sortOrder: 4 },
  { slug: 'coding-decoding', subjectKey: 'reasoning', nameEn: 'Coding-Decoding', nameHi: 'कोडिंग-डिकोडिंग', sortOrder: 5 },
  { slug: 'figure-analogy', subjectKey: 'reasoning', nameEn: 'Figure Analogy', nameHi: 'आकृति सादृश्यता', sortOrder: 6 },
  { slug: 'figure-series', subjectKey: 'reasoning', nameEn: 'Figure Series', nameHi: 'आकृति श्रृंखला', sortOrder: 7 },
  { slug: 'letter-series', subjectKey: 'reasoning', nameEn: 'Letter Series', nameHi: 'अक्षर श्रृंखला', sortOrder: 8 },
  { slug: 'mathematical-operations', subjectKey: 'reasoning', nameEn: 'Mathematical Operations', nameHi: 'गणितीय संक्रियाएँ', sortOrder: 9 },
  { slug: 'mirror-and-water-image', subjectKey: 'reasoning', nameEn: 'Mirror & Water Image', nameHi: 'दर्पण और जल प्रतिबिंब', sortOrder: 10 },
  { slug: 'number-series', subjectKey: 'reasoning', nameEn: 'Number Series', nameHi: 'संख्या श्रृंखला', sortOrder: 11 },
  { slug: 'order-and-ranking', subjectKey: 'reasoning', nameEn: 'Order & Ranking', nameHi: 'क्रम और रैंकिंग', sortOrder: 12 },
  { slug: 'seating-arrangement', subjectKey: 'reasoning', nameEn: 'Seating Arrangement', nameHi: 'बैठक व्यवस्था', sortOrder: 13 },
  { slug: 'syllogism', subjectKey: 'reasoning', nameEn: 'Syllogism', nameHi: 'न्याय निगमन', sortOrder: 14 },

  { slug: 'ancient-indian-history', subjectKey: 'gk', nameEn: 'Ancient Indian History', nameHi: 'प्राचीन भारतीय इतिहास', sortOrder: 15 },
  { slug: 'art-culture-and-festivals', subjectKey: 'gk', nameEn: 'Art, Culture & Festivals', nameHi: 'कला, संस्कृति और त्योहार', sortOrder: 16 },
  { slug: 'biology', subjectKey: 'gk', nameEn: 'Biology', nameHi: 'जीव विज्ञान', sortOrder: 17 },
  { slug: 'chemistry', subjectKey: 'gk', nameEn: 'Chemistry', nameHi: 'रसायन विज्ञान', sortOrder: 18 },
  { slug: 'current-affairs-and-awards', subjectKey: 'gk', nameEn: 'Current Affairs & Awards', nameHi: 'समसामयिकी और पुरस्कार', sortOrder: 19 },
  { slug: 'environment-and-ecology', subjectKey: 'gk', nameEn: 'Environment & Ecology', nameHi: 'पर्यावरण और पारिस्थितिकी', sortOrder: 20 },
  { slug: 'government-schemes-and-census', subjectKey: 'gk', nameEn: 'Government Schemes & Census', nameHi: 'सरकारी योजनाएँ और जनगणना', sortOrder: 21 },
  { slug: 'indian-economy', subjectKey: 'gk', nameEn: 'Indian Economy', nameHi: 'भारतीय अर्थव्यवस्था', sortOrder: 22 },
  { slug: 'indian-geography', subjectKey: 'gk', nameEn: 'Indian Geography', nameHi: 'भारतीय भूगोल', sortOrder: 23 },
  { slug: 'indian-polity-and-constitution', subjectKey: 'gk', nameEn: 'Indian Polity & Constitution', nameHi: 'भारतीय राजव्यवस्था और संविधान', sortOrder: 24 },
  { slug: 'medieval-indian-history', subjectKey: 'gk', nameEn: 'Medieval Indian History', nameHi: 'मध्यकालीन भारतीय इतिहास', sortOrder: 25 },
  { slug: 'modern-indian-history', subjectKey: 'gk', nameEn: 'Modern Indian History', nameHi: 'आधुनिक भारतीय इतिहास', sortOrder: 26 },
  { slug: 'physics', subjectKey: 'gk', nameEn: 'Physics', nameHi: 'भौतिक विज्ञान', sortOrder: 27 },
  { slug: 'science-and-technology', subjectKey: 'gk', nameEn: 'Science & Technology', nameHi: 'विज्ञान और प्रौद्योगिकी', sortOrder: 28 },
  { slug: 'sports', subjectKey: 'gk', nameEn: 'Sports', nameHi: 'खेलकूद', sortOrder: 29 },
  { slug: 'static-gk-and-books', subjectKey: 'gk', nameEn: 'Static GK & Books', nameHi: 'स्टैटिक जीके और पुस्तकें', sortOrder: 30 },
  { slug: 'world-and-physical-geography', subjectKey: 'gk', nameEn: 'World & Physical Geography', nameHi: 'विश्व और भौतिक भूगोल', sortOrder: 31 },

  { slug: 'algebra', subjectKey: 'maths', nameEn: 'Algebra', nameHi: 'बीजगणित', sortOrder: 32 },
  { slug: 'discount', subjectKey: 'maths', nameEn: 'Discount', nameHi: 'बट्टा (छूट)', sortOrder: 33 },
  { slug: 'lcm-and-hcf', subjectKey: 'maths', nameEn: 'LCM & HCF', nameHi: 'लघुत्तम और महत्तम समापवर्त्य', sortOrder: 34 },
  { slug: 'mensuration', subjectKey: 'maths', nameEn: 'Mensuration', nameHi: 'क्षेत्रमिति', sortOrder: 35 },
  { slug: 'mixture-and-alligation', subjectKey: 'maths', nameEn: 'Mixture & Alligation', nameHi: 'मिश्रण और पृथ्थीकरण', sortOrder: 36 },
  { slug: 'number-system', subjectKey: 'maths', nameEn: 'Number System', nameHi: 'संख्या पद्धति', sortOrder: 37 },
  { slug: 'percentage', subjectKey: 'maths', nameEn: 'Percentage', nameHi: 'प्रतिशतता', sortOrder: 38 },
  { slug: 'pipes-and-cisterns', subjectKey: 'maths', nameEn: 'Pipes & Cisterns', nameHi: 'नल और टंकी', sortOrder: 39 },
  { slug: 'profit-and-loss', subjectKey: 'maths', nameEn: 'Profit & Loss', nameHi: 'लाभ और हानि', sortOrder: 40 },
  { slug: 'ratio-and-proportion', subjectKey: 'maths', nameEn: 'Ratio & Proportion', nameHi: 'अनुपात और समानुपात', sortOrder: 41 },
  { slug: 'simplification', subjectKey: 'maths', nameEn: 'Simplification', nameHi: 'सरलीकरण', sortOrder: 42 },
  { slug: 'time-and-work', subjectKey: 'maths', nameEn: 'Time & Work', nameHi: 'समय और कार्य', sortOrder: 43 },
  { slug: 'time-speed-and-distance', subjectKey: 'maths', nameEn: 'Time, Speed & Distance', nameHi: 'समय, चाल और दूरी', sortOrder: 44 },

  { slug: 'active-and-passive-voice', subjectKey: 'english', nameEn: 'Active & Passive Voice', nameHi: 'कर्तृवाच्य और कर्मवाच्य (Active/Passive)', sortOrder: 45 },
  { slug: 'antonyms', subjectKey: 'english', nameEn: 'Antonyms', nameHi: 'विलोम शब्द (Antonyms)', sortOrder: 46 },
  { slug: 'cloze-test', subjectKey: 'english', nameEn: 'Cloze Test', nameHi: 'क्लोज़ टेस्ट (Cloze Test)', sortOrder: 47 },
  { slug: 'error-spotting', subjectKey: 'english', nameEn: 'Error Spotting', nameHi: 'त्रुटि पहचान (Error Spotting)', sortOrder: 48 },
  { slug: 'fill-in-the-blanks', subjectKey: 'english', nameEn: 'Fill in the Blanks', nameHi: 'रिक्त स्थान पूर्ति (Fill in the Blanks)', sortOrder: 49 },
  { slug: 'idioms-and-phrases', subjectKey: 'english', nameEn: 'Idioms & Phrases', nameHi: 'मुहावरे और वाक्यांश (Idioms & Phrases)', sortOrder: 50 },
  { slug: 'one-word-substitution', subjectKey: 'english', nameEn: 'One Word Substitution', nameHi: 'अनेक शब्दों के लिए एक शब्द (English)', sortOrder: 51 },
  { slug: 'para-jumbles', subjectKey: 'english', nameEn: 'Para Jumbles', nameHi: 'वाक्य पुनर्व्यवस्था (Para Jumbles)', sortOrder: 52 },
  { slug: 'reading-comprehension', subjectKey: 'english', nameEn: 'Reading Comprehension', nameHi: 'अपठित गद्यांश (Reading Comprehension)', sortOrder: 53 },
  { slug: 'sentence-improvement', subjectKey: 'english', nameEn: 'Sentence Improvement', nameHi: 'वाक्य सुधार (Sentence Improvement)', sortOrder: 54 },
  { slug: 'spelling-check', subjectKey: 'english', nameEn: 'Spelling Check', nameHi: 'वर्तनी जाँच (Spelling Check)', sortOrder: 55 },
  { slug: 'synonyms', subjectKey: 'english', nameEn: 'Synonyms', nameHi: 'समानार्थी शब्द (Synonyms)', sortOrder: 56 },

  { slug: 'gadyansh-aur-rikt-sthan', subjectKey: 'hindi', nameEn: 'Hindi Comprehension & Cloze', nameHi: 'गद्यांश और रिक्त स्थान', sortOrder: 57 },
  { slug: 'hindi-vyakaran-aur-viram-chinh', subjectKey: 'hindi', nameEn: 'Hindi Grammar & Punctuation', nameHi: 'हिंदी व्याकरण और विराम चिह्न', sortOrder: 58 },
  { slug: 'paribhashik-aur-prashasanik-shabdavali', subjectKey: 'hindi', nameEn: 'Technical & Administrative Vocabulary', nameHi: 'पारिभाषिक और प्रशासनिक शब्दावली', sortOrder: 59 },
  { slug: 'paryayvachi-shabd', subjectKey: 'hindi', nameEn: 'Hindi Synonyms (Paryayvachi)', nameHi: 'पर्यायवाची शब्द', sortOrder: 60 },
  { slug: 'sandhi-upsarg-pratyay', subjectKey: 'hindi', nameEn: 'Sandhi, Upsarg & Pratyay', nameHi: 'संधि, उपसर्ग और प्रत्यय', sortOrder: 61 },
  { slug: 'shabd-arth-aur-bhandar', subjectKey: 'hindi', nameEn: 'Hindi Vocabulary & Word Meaning', nameHi: 'शब्द अर्थ और शब्द भंडार', sortOrder: 62 },
  { slug: 'tatsam-tadbhav-aur-shabd-bhed', subjectKey: 'hindi', nameEn: 'Tatsam, Tadbhav & Word Types', nameHi: 'तत्सम, तद्भव और शब्द भेद', sortOrder: 63 },
  { slug: 'vakya-shuddhi-aur-pratisthapan', subjectKey: 'hindi', nameEn: 'Hindi Sentence Correction', nameHi: 'वाक्य शुद्धि और प्रतिस्थापन', sortOrder: 64 },
  { slug: 'vakyansh-ke-liye-ek-shabd', subjectKey: 'hindi', nameEn: 'Hindi One Word Substitution', nameHi: 'वाक्यांश के लिए एक शब्द', sortOrder: 65 },
  { slug: 'vartani-shuddhi', subjectKey: 'hindi', nameEn: 'Hindi Spelling Correction', nameHi: 'वर्तनी शुद्धि', sortOrder: 66 },
  { slug: 'vilom-shabd', subjectKey: 'hindi', nameEn: 'Hindi Antonyms (Vilom)', nameHi: 'विलोम शब्द', sortOrder: 67 },
];

export const SSC_GD_CHAPTER_BY_SLUG = new Map(
  SSC_GD_CHAPTERS.map((chapter) => [chapter.slug, chapter] as const),
);
