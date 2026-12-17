import type { SubjectKey } from '@/types/domain';

export type SscCglChapter = {
  slug: string;
  subjectKey: SubjectKey;
  nameEn: string;
  nameHi: string;
};

/**
 * The 63 chapter slugs used by the reviewed SSC CGL Tier 1 2025 dataset.
 *
 * Chapters are global rows shared with other exams. The importer only inserts
 * missing slugs; existing rows (and their localised labels) are left untouched.
 */
export const SSC_CGL_CHAPTERS: readonly SscCglChapter[] = [
  { slug: 'analogy', subjectKey: 'reasoning', nameEn: 'Analogy', nameHi: 'सादृश्यता' },
  { slug: 'letter-series', subjectKey: 'reasoning', nameEn: 'Letter Series', nameHi: 'अक्षर श्रृंखला' },
  { slug: 'number-series', subjectKey: 'reasoning', nameEn: 'Number Series', nameHi: 'संख्या श्रृंखला' },
  { slug: 'inequalities-order-ranking', subjectKey: 'reasoning', nameEn: 'Inequalities & Order Ranking', nameHi: 'असमानताएँ एवं क्रम व्यवस्था' },
  { slug: 'address-verification', subjectKey: 'reasoning', nameEn: 'Address Verification', nameHi: 'पता सत्यापन' },
  { slug: 'direction-sense', subjectKey: 'reasoning', nameEn: 'Direction Sense', nameHi: 'दिशा ज्ञान' },
  { slug: 'blood-relations', subjectKey: 'reasoning', nameEn: 'Blood Relations', nameHi: 'रक्त संबंध' },
  { slug: 'classification-odd-one-out', subjectKey: 'reasoning', nameEn: 'Classification (Odd One Out)', nameHi: 'वर्गीकरण (विषम विकल्प)' },
  { slug: 'mathematical-operations', subjectKey: 'reasoning', nameEn: 'Mathematical Operations', nameHi: 'गणितीय संक्रियाएँ' },
  { slug: 'logical-order-of-words', subjectKey: 'reasoning', nameEn: 'Logical Order Of Words', nameHi: 'शब्दों का तार्किक क्रम' },
  { slug: 'statement-assumptions-conclusions', subjectKey: 'reasoning', nameEn: 'Statement, Assumptions & Conclusions', nameHi: 'कथन, पूर्वधारणाएँ एवं निष्कर्ष' },
  { slug: 'syllogism', subjectKey: 'reasoning', nameEn: 'Syllogism', nameHi: 'न्याय निगमन' },
  { slug: 'coding-decoding', subjectKey: 'reasoning', nameEn: 'Coding Decoding', nameHi: 'कूटलेखन एवं कूटवाचन' },
  { slug: 'arithmetical-reasoning', subjectKey: 'reasoning', nameEn: 'Arithmetical Reasoning', nameHi: 'अंकगणितीय तर्कशक्ति' },
  { slug: 'word-formation', subjectKey: 'reasoning', nameEn: 'Word Formation', nameHi: 'शब्द निर्माण' },
  { slug: 'seating-arrangement-puzzles', subjectKey: 'reasoning', nameEn: 'Seating Arrangement & Puzzles', nameHi: 'बैठक व्यवस्था एवं पहेलियाँ' },
  { slug: 'logical-sequence', subjectKey: 'reasoning', nameEn: 'Logical Sequence', nameHi: 'तार्किक क्रम' },
  { slug: 'odd-one-out', subjectKey: 'reasoning', nameEn: 'Odd One Out', nameHi: 'विषम विकल्प' },
  { slug: 'calendar-clock', subjectKey: 'reasoning', nameEn: 'Calendar & Clock', nameHi: 'कैलेंडर एवं घड़ी' },
  { slug: 'decision-making', subjectKey: 'reasoning', nameEn: 'Decision Making', nameHi: 'निर्णय लेना' },
  { slug: 'non-verbal-reasoning', subjectKey: 'reasoning', nameEn: 'Non-Verbal Reasoning', nameHi: 'अशाब्दिक तर्कशक्ति' },
  { slug: 'dice-cube', subjectKey: 'reasoning', nameEn: 'Dice & Cube', nameHi: 'पासा एवं घन' },

  { slug: 'geography', subjectKey: 'gk', nameEn: 'Geography', nameHi: 'भूगोल' },
  { slug: 'indian-history', subjectKey: 'gk', nameEn: 'Indian History', nameHi: 'भारतीय इतिहास' },
  { slug: 'art-and-culture', subjectKey: 'gk', nameEn: 'Art And Culture', nameHi: 'कला एवं संस्कृति' },
  { slug: 'sports', subjectKey: 'gk', nameEn: 'Sports', nameHi: 'खेल' },
  { slug: 'current-affairs-schemes', subjectKey: 'gk', nameEn: 'Current Affairs & Schemes', nameHi: 'समसामयिकी एवं योजनाएँ' },
  { slug: 'indian-economy', subjectKey: 'gk', nameEn: 'Indian Economy', nameHi: 'भारतीय अर्थव्यवस्था' },
  { slug: 'indian-polity', subjectKey: 'gk', nameEn: 'Indian Polity', nameHi: 'भारतीय राजव्यवस्था' },
  { slug: 'biology', subjectKey: 'gk', nameEn: 'Biology', nameHi: 'जीव विज्ञान' },
  { slug: 'physics', subjectKey: 'gk', nameEn: 'Physics', nameHi: 'भौतिक विज्ञान' },
  { slug: 'chemistry', subjectKey: 'gk', nameEn: 'Chemistry', nameHi: 'रसायन विज्ञान' },
  { slug: 'computer-static-gk', subjectKey: 'gk', nameEn: 'Computer Static GK', nameHi: 'कंप्यूटर सामान्य ज्ञान' },
  { slug: 'science-and-technology', subjectKey: 'gk', nameEn: 'Science And Technology', nameHi: 'विज्ञान एवं प्रौद्योगिकी' },

  { slug: 'simplification-surds', subjectKey: 'maths', nameEn: 'Simplification & Surds', nameHi: 'सरलीकरण एवं करणी' },
  { slug: 'data-interpretation', subjectKey: 'maths', nameEn: 'Data Interpretation', nameHi: 'आंकड़ा विश्लेषण' },
  { slug: 'profit-loss-discount', subjectKey: 'maths', nameEn: 'Profit Loss Discount', nameHi: 'लाभ, हानि एवं छूट' },
  { slug: 'average', subjectKey: 'maths', nameEn: 'Average', nameHi: 'औसत' },
  { slug: 'percentage', subjectKey: 'maths', nameEn: 'Percentage', nameHi: 'प्रतिशत' },
  { slug: 'simple-compound-interest', subjectKey: 'maths', nameEn: 'Simple & Compound Interest', nameHi: 'साधारण एवं चक्रवृद्धि ब्याज' },
  { slug: 'mixture-alligation', subjectKey: 'maths', nameEn: 'Mixture & Alligation', nameHi: 'मिश्रण एवं मिश्रणानुपात' },
  { slug: 'time-and-work', subjectKey: 'maths', nameEn: 'Time And Work', nameHi: 'समय एवं कार्य' },
  { slug: 'time-speed-distance', subjectKey: 'maths', nameEn: 'Time, Speed & Distance', nameHi: 'समय, चाल एवं दूरी' },
  { slug: 'mensuration', subjectKey: 'maths', nameEn: 'Mensuration', nameHi: 'क्षेत्रमिति' },
  { slug: 'geometry', subjectKey: 'maths', nameEn: 'Geometry', nameHi: 'ज्यामिति' },
  { slug: 'coordinate-geometry', subjectKey: 'maths', nameEn: 'Coordinate Geometry', nameHi: 'निर्देशांक ज्यामिति' },
  { slug: 'ratio-proportion-partnership', subjectKey: 'maths', nameEn: 'Ratio, Proportion & Partnership', nameHi: 'अनुपात, समानुपात एवं साझेदारी' },
  { slug: 'trigonometry', subjectKey: 'maths', nameEn: 'Trigonometry', nameHi: 'त्रिकोणमिति' },
  { slug: 'algebra', subjectKey: 'maths', nameEn: 'Algebra', nameHi: 'बीजगणित' },
  { slug: 'number-system', subjectKey: 'maths', nameEn: 'Number System', nameHi: 'संख्या पद्धति' },

  { slug: 'synonyms', subjectKey: 'english', nameEn: 'Synonyms', nameHi: 'पर्यायवाची' },
  { slug: 'idioms-phrases', subjectKey: 'english', nameEn: 'Idioms & Phrases', nameHi: 'मुहावरे एवं वाक्यांश' },
  { slug: 'antonyms', subjectKey: 'english', nameEn: 'Antonyms', nameHi: 'विलोम शब्द' },
  { slug: 'spelling-correction', subjectKey: 'english', nameEn: 'Spelling Correction', nameHi: 'वर्तनी सुधार' },
  { slug: 'one-word-substitution', subjectKey: 'english', nameEn: 'One Word Substitution', nameHi: 'एक शब्द प्रतिस्थापन' },
  { slug: 'fill-in-the-blanks', subjectKey: 'english', nameEn: 'Fill In The Blanks', nameHi: 'रिक्त स्थान भरें' },
  { slug: 'error-spotting', subjectKey: 'english', nameEn: 'Error Spotting', nameHi: 'त्रुटि पहचान' },
  { slug: 'active-passive-voice', subjectKey: 'english', nameEn: 'Active & Passive Voice', nameHi: 'सक्रिय एवं निष्क्रिय वाच्य' },
  { slug: 'homonyms-vocabulary', subjectKey: 'english', nameEn: 'Homonyms Vocabulary', nameHi: 'समनाम शब्दावली' },
  { slug: 'reading-comprehension', subjectKey: 'english', nameEn: 'Reading Comprehension', nameHi: 'गद्यांश बोध' },
  { slug: 'sentence-improvement', subjectKey: 'english', nameEn: 'Sentence Improvement', nameHi: 'वाक्य सुधार' },
  { slug: 'direct-indirect-speech', subjectKey: 'english', nameEn: 'Direct & Indirect Speech', nameHi: 'प्रत्यक्ष एवं अप्रत्यक्ष कथन' },
  { slug: 'para-jumbles', subjectKey: 'english', nameEn: 'Para Jumbles', nameHi: 'अनुच्छेद क्रम' },
];

export const SSC_CGL_CHAPTER_BY_SLUG = new Map(
  SSC_CGL_CHAPTERS.map((chapter) => [chapter.slug, chapter] as const),
);
