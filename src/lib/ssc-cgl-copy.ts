import type { SscCglHubLocaleCopy } from '@/lib/ssc-cgl-hub';
import type { Lang } from '@/types/domain';

/**
 * English and Hindi copy for the SSC CGL Tier 1 2025 hub.
 *
 * Every statement here is limited to facts that can be checked against the
 * reviewed dataset or the exam pattern: 46 shifts / 92 papers (English + Hindi),
 * 4 sections x 25 questions = 100 questions / 200 marks in 60 minutes, +2 per
 * correct answer, -0.5 per wrong answer, 63 chapters, and 0 published full mocks
 * or chapter drills. No exam dates, vacancies, cut-offs or Tier 2 marks are
 * claimed anywhere; Tier 2 details defer to the official SSC notice.
 */
export const sscCglHubCopy: Record<Lang, SscCglHubLocaleCopy> = {
  en: {
    bcHome: 'Home',
    bcMockTests: 'Mock Tests',
    bcSscCgl: 'SSC CGL Tier 1 2025',
    authority: 'Staff Selection Commission · Tier 1 2025',
    heroTitle: 'SSC CGL Tier 1 2025',
    heroSubtitle: 'Combined Graduate Level Examination · Tier 1 2025',
    heroDesc:
      'Practise the 46 reviewed SSC CGL Tier 1 2025 shifts — 92 papers in English and Hindi — in the real CBT interface with instant scoring, then study the exam pattern and section-wise syllabus before exam day.',
    chips: ['100% Free', 'Real Exam Interface', 'Shift-wise PYQs', 'Hindi & English'],
    highlightsTitle: 'Exam Highlights',
    highlights: [
      ['Mode of Exam', 'Computer Based Test (CBT)'],
      ['Total Sections', '4 Sections × 25 Questions'],
      ['Questions (Tier 1)', '100 Questions (200 Marks)'],
      ['Duration', '60 Minutes'],
      ['Negative Marking', '0.5 marks per wrong answer (−0.5)'],
    ],
    navTabs: [
      { id: 'practice-papers', label: 'Practice Papers' },
      { id: 'exam-overview', label: 'Exam Overview' },
      { id: 'exam-pattern', label: 'Exam Pattern' },
      { id: 'syllabus', label: 'Syllabus' },
      { id: 'selection-process', label: 'Selection Process' },
      { id: 'preparation-strategy', label: 'Preparation Strategy' },
      { id: 'faqs', label: 'FAQs' },
    ],
    practiceHeading: 'Practice for SSC CGL Tier 1 2025',
    practiceSub:
      'Pick English or Hindi beside any shift paper to start the 60-minute CBT timer immediately, or click the paper title to inspect the blueprint and questions first.',
    pyqTitle: 'Previous Year Question Papers',
    pyqSub: 'Reviewed SSC CGL Tier 1 2025 shift papers in English and Hindi, organised by date and shift.',
    pyqTabAll: 'All Shifts',
    pyqTabFull: '100 Questions',
    pyqTabShort: 'Below 100 Qs',
    pyqDateLabel: 'Select date',
    allDates: 'All Dates',
    yearGroupSuffix: 'Previous Year Papers',
    shiftWord: 'Shifts',
    attemptBtn: 'Attempt',
    resumeBtn: 'Resume',
    langEn: 'English',
    langHi: 'हिन्दी',
    viewAllPyqs: 'View All Previous Year Papers',
    viewAllMocks: 'View All Mock Tests',
    pyqEmpty: 'No SSC CGL Tier 1 2025 shift papers match these filters.',
    resetFilters: 'Reset Filters',
    mockTitle: 'Mock Test Series',
    mockSub: 'Full-length Tier 1 mocks aligned to the 4-section, 100-question pattern.',
    mockEmptyTitle: 'Full-length SSC CGL Tier 1 mock series is being prepared',
    mockEmptyDesc:
      'No placeholder mocks or chapter drills are listed here. Until full-length mock sets are published, practise every reviewed Tier 1 2025 shift paper in the real 60-minute CBT interface.',
    mockFallbackLink: 'Browse Tier 1 PYQ shift papers',
    aboutTitle: 'About SSC CGL Tier 1',
    aboutDesc:
      'The Staff Selection Commission (SSC) conducts the Combined Graduate Level Examination (CGL). Tier 1 is a computer-based objective test with four sections of 25 questions each.',
    aboutRows: [
      ['Conducting Authority', 'Staff Selection Commission (SSC)'],
      ['Examination', 'Combined Graduate Level Examination (CGL)'],
      ['Stage Covered Here', 'Tier 1 (2025 shift papers)'],
      ['Qualification', 'Graduation (post-wise eligibility applies)'],
      ['Exam Mode', 'Computer Based Test (CBT)'],
      ['Question Type', 'Objective MCQs (100 Qs · 200 Marks)'],
      ['Official Website', 'ssc.gov.in'],
    ],
    patternTitle: 'Exam Pattern',
    patternSub: 'Tier 1 section-wise distribution — 25 questions and 50 marks per section.',
    patternCols: ['Subject', 'Questions', 'Marks'],
    patternRows: [
      ['General Intelligence & Reasoning', '25', '50'],
      ['General Awareness', '25', '50'],
      ['Quantitative Aptitude', '25', '50'],
      ['English Comprehension', '25', '50'],
      ['Total', '100', '200'],
    ],
    patternTotalLabel: 'Total',
    patternNote: '60 minutes · +2 for correct · −0.5 for wrong · 0 for unattempted',
    syllabusTitle: 'Syllabus',
    syllabusSub:
      'Tier 1 2025 syllabus chapters grouped by section. Chapter-wise drills are not published yet — practise full shift papers.',
    syllabusTopicBadge: 'Tier 1',
    selectionTitle: 'Selection Process',
    selectionSub:
      'SSC CGL selection runs through the stages below; Tier 2 papers and skill requirements depend on the post you apply for.',
    selectionSteps: [
      { label: 'Tier 1', sub: 'Screening CBT · 100 Qs · 60 min' },
      { label: 'Tier 2', sub: 'Main CBT · post-wise papers' },
      { label: 'Skill / Typing Test', sub: 'Post-wise, where applicable' },
      { label: 'Document Verification', sub: 'Original certificates' },
      { label: 'Final Merit', sub: 'Post allocation' },
    ],
    selectionNote:
      'Tier 2 papers, skill tests and post preferences vary by post. Always check the official SSC notice for the post you are applying for.',
    strategyTitle: 'Preparation Strategy',
    strategySub:
      'A focused routine to protect accuracy under −0.5 negative marking inside the 60-minute Tier 1 clock:',
    strategyPoints: [
      'Split every 60-minute attempt across the four 25-question sections instead of sinking time into one.',
      'Solve actual SSC CGL Tier 1 2025 shift papers under a strict 60-minute CBT clock so pacing becomes automatic.',
      'Bank the easy General Awareness and English Comprehension questions first, then return to the calculation-heavy sets.',
      'Avoid blind guesses — two wrong answers erase one correct answer, so mark a stalling question and move on.',
      'Re-attempt every mistake and marked question from the Revision Notebook before your next shift paper.',
    ],
    strategyLinks: {
      revision: 'Open Revision Notebook',
      typing: 'Practice Typing Test',
    },
    faqTitle: 'Frequently Asked Questions',
    faqs: [
      [
        'Are SSC CGL Tier 1 2025 PYQs and CBT practice free?',
        'Yes. All 46 shifts (92 English and Hindi papers) and every CBT practice run are free with zero login or OTP.',
      ],
      [
        'How many questions and marks are in SSC CGL Tier 1?',
        'Tier 1 has 100 questions across four sections of 25, for 200 marks in 60 minutes. Each correct answer gives +2, each wrong answer costs −0.5, and unattempted questions score zero.',
      ],
      [
        'Can I switch between English and Hindi?',
        'Yes. Use the English / हिन्दी toggle beside any paper card, and the language control inside the CBT toolbar.',
      ],
      [
        'Why do some shifts have fewer than 100 questions?',
        'A few source shift papers are incomplete. Each card shows the actual question count and the paper is preserved exactly as published — no questions are invented.',
      ],
      [
        'Are full-length mock tests available for SSC CGL?',
        'Not yet. Zero placeholder mocks are listed. Every reviewed Tier 1 shift paper runs in the real CBT interface, and the Mock Tests page lists exactly what is live.',
      ],
      [
        'Does a paper preview reveal answers?',
        'No. Public blueprint pages show the questions and pattern without answer keys. Instant scoring and explanations appear after you submit.',
      ],
    ],
    questionsWord: 'Questions',
    minWord: 'Min',
    marksWord: 'Marks',
    partialBadge: 'Partial',
  },
  hi: {
    bcHome: 'होम',
    bcMockTests: 'मॉक टेस्ट',
    bcSscCgl: 'SSC CGL टियर 1 2025',
    authority: 'कर्मचारी चयन आयोग · टियर 1 2025',
    heroTitle: 'SSC CGL Tier 1 2025',
    heroSubtitle: 'संयुक्त स्नातक स्तरीय परीक्षा · टियर 1 2025',
    heroDesc:
      '46 समीक्षित SSC CGL टियर 1 2025 शिफ्ट (अंग्रेज़ी व हिंदी में 92 पेपर) असली CBT इंटरफ़ेस में तुरंत स्कोरिंग के साथ हल करें, और परीक्षा से पहले परीक्षा पैटर्न व अनुभाग-वार पाठ्यक्रम पढ़ें।',
    chips: ['100% मुफ्त', 'असली CBT इंटरफ़ेस', 'शिफ्ट-वार PYQs', 'हिंदी एवं अंग्रेज़ी'],
    highlightsTitle: 'मुख्य परीक्षा विवरण',
    highlights: [
      ['परीक्षा का माध्यम', 'कंप्यूटर आधारित टेस्ट (CBT)'],
      ['कुल अनुभाग', '4 अनुभाग × 25 प्रश्न'],
      ['प्रश्न (टियर 1)', '100 प्रश्न (200 अंक)'],
      ['कुल समय', '60 मिनट'],
      ['नकारात्मक अंकन', 'प्रत्येक गलत उत्तर पर 0.5 अंक (−0.5)'],
    ],
    navTabs: [
      { id: 'practice-papers', label: 'अभ्यास पेपर' },
      { id: 'exam-overview', label: 'परीक्षा विवरण' },
      { id: 'exam-pattern', label: 'परीक्षा पैटर्न' },
      { id: 'syllabus', label: 'पाठ्यक्रम' },
      { id: 'selection-process', label: 'चयन प्रक्रिया' },
      { id: 'preparation-strategy', label: 'तैयारी रणनीति' },
      { id: 'faqs', label: 'सामान्य प्रश्न' },
    ],
    practiceHeading: 'SSC CGL टियर 1 2025 के लिए अभ्यास करें',
    practiceSub:
      'किसी भी शिफ्ट पेपर के साथ अंग्रेज़ी या हिंदी चुनकर तुरंत 60 मिनट का CBT टाइमर शुरू करें, या पहले ब्लूप्रिंट व प्रश्न देखने के लिए पेपर शीर्षक पर क्लिक करें।',
    pyqTitle: 'पिछले वर्ष के प्रश्न पत्र',
    pyqSub: 'अंग्रेज़ी और हिंदी में समीक्षित SSC CGL टियर 1 2025 शिफ्ट पेपर, तिथि और शिफ्ट के अनुसार।',
    pyqTabAll: 'सभी शिफ्ट',
    pyqTabFull: '100 प्रश्न',
    pyqTabShort: '100 से कम प्रश्न',
    pyqDateLabel: 'तिथि चुनें',
    allDates: 'सभी तिथियाँ',
    yearGroupSuffix: 'पिछले वर्ष के प्रश्न पत्र',
    shiftWord: 'शिफ्ट',
    attemptBtn: 'शुरू करें',
    resumeBtn: 'जारी रखें',
    langEn: 'English',
    langHi: 'हिन्दी',
    viewAllPyqs: 'सभी पिछले वर्ष के पेपर देखें',
    viewAllMocks: 'सभी मॉक टेस्ट देखें',
    pyqEmpty: 'इन फ़िल्टरों से मेल खाता कोई SSC CGL टियर 1 2025 शिफ्ट पेपर नहीं मिला।',
    resetFilters: 'फ़िल्टर रीसेट',
    mockTitle: 'मॉक टेस्ट सीरीज़',
    mockSub: '4 अनुभागों और 100 प्रश्नों वाले पैटर्न पर आधारित फुल-लेंथ टियर 1 मॉक टेस्ट।',
    mockEmptyTitle: 'SSC CGL टियर 1 की फुल-लेंथ मॉक सीरीज़ तैयार की जा रही है',
    mockEmptyDesc:
      'यहाँ कोई नकली मॉक या अध्याय अभ्यास नहीं दिखाया जाता। फुल-लेंथ मॉक सेट प्रकाशित होने तक, हर समीक्षित टियर 1 2025 शिफ्ट पेपर असली 60 मिनट के CBT इंटरफ़ेस में हल करें।',
    mockFallbackLink: 'टियर 1 PYQ शिफ्ट पेपर देखें',
    aboutTitle: 'SSC CGL टियर 1 परिचय',
    aboutDesc:
      'कर्मचारी चयन आयोग (SSC) संयुक्त स्नातक स्तरीय परीक्षा (CGL) आयोजित करता है। टियर 1 एक कंप्यूटर आधारित वस्तुनिष्ठ परीक्षा है जिसमें 25 प्रश्नों के चार अनुभाग होते हैं।',
    aboutRows: [
      ['आयोजक संस्था', 'कर्मचारी चयन आयोग (SSC)'],
      ['परीक्षा', 'संयुक्त स्नातक स्तरीय परीक्षा (CGL)'],
      ['यहाँ कवर किया चरण', 'टियर 1 (2025 शिफ्ट पेपर)'],
      ['न्यूनतम योग्यता', 'स्नातक (पद-वार पात्रता लागू)'],
      ['परीक्षा माध्यम', 'कंप्यूटर आधारित टेस्ट (CBT)'],
      ['प्रश्न प्रकार', 'वस्तुनिष्ठ बहुविकल्पीय प्रश्न (100 प्रश्न · 200 अंक)'],
      ['आधिकारिक वेबसाइट', 'ssc.gov.in'],
    ],
    patternTitle: 'परीक्षा पैटर्न',
    patternSub: 'टियर 1 में अनुभाग-वार प्रश्न व अंकों का विवरण — प्रत्येक अनुभाग में 25 प्रश्न और 50 अंक।',
    patternCols: ['विषय', 'प्रश्न', 'अंक'],
    patternRows: [
      ['सामान्य बुद्धिमत्ता एवं तर्कशक्ति', '25', '50'],
      ['सामान्य जागरूकता', '25', '50'],
      ['मात्रात्मक योग्यता', '25', '50'],
      ['अंग्रेज़ी समझ', '25', '50'],
      ['कुल', '100', '200'],
    ],
    patternTotalLabel: 'कुल',
    patternNote: '60 मिनट · सही उत्तर पर +2 · गलत उत्तर पर −0.5 · अनुत्तरित पर 0',
    syllabusTitle: 'पाठ्यक्रम',
    syllabusSub:
      'टियर 1 2025 का पाठ्यक्रम अनुभाग-वार अध्यायों में। अध्याय-वार अभ्यास अभी प्रकाशित नहीं हैं — पूरे शिफ्ट पेपर हल करें।',
    syllabusTopicBadge: 'टियर 1',
    selectionTitle: 'चयन प्रक्रिया',
    selectionSub:
      'SSC CGL का चयन नीचे दिए चरणों से होता है; टियर 2 के पेपर और स्किल आवश्यकताएँ आपके पद पर निर्भर करती हैं।',
    selectionSteps: [
      { label: 'टियर 1', sub: 'स्क्रीनिंग CBT · 100 प्रश्न · 60 मिनट' },
      { label: 'टियर 2', sub: 'मुख्य CBT · पद-वार पेपर' },
      { label: 'स्किल / टाइपिंग टेस्ट', sub: 'पद-वार, जहाँ लागू हो' },
      { label: 'दस्तावेज़ सत्यापन', sub: 'मूल प्रमाण पत्र' },
      { label: 'अंतिम मेरिट', sub: 'पद आवंटन' },
    ],
    selectionNote:
      'टियर 2 के पेपर, स्किल टेस्ट और पद-वरीयता हर पद के लिए अलग होते हैं। जिस पद के लिए आवेदन कर रहे हैं, उसके लिए आधिकारिक SSC नोटिस अवश्य देखें।',
    strategyTitle: 'तैयारी की रणनीति',
    strategySub:
      '60 मिनट के टियर 1 टाइमर में −0.5 नकारात्मक अंकन के बीच सटीकता बचाने का केंद्रित क्रम:',
    strategyPoints: [
      'हर 60 मिनट का प्रयास चारों 25-प्रश्न अनुभागों में बाँटें, किसी एक अनुभाग में समय न गँवाएँ।',
      'असली SSC CGL टियर 1 2025 शिफ्ट पेपर सख्त 60 मिनट के CBT टाइमर में हल करें ताकि गति स्वाभाविक हो जाए।',
      'सामान्य जागरूकता और अंग्रेज़ी समझ के आसान प्रश्न पहले बटोरें, फिर गणना वाले प्रश्नों पर लौटें।',
      'अंदाज़े से उत्तर देने से बचें — दो गलत उत्तर एक सही अंक काट लेते हैं, इसलिए अटके प्रश्न को चिन्हित करके आगे बढ़ें।',
      'अगले शिफ्ट पेपर से पहले रिवीज़न नोटबुक से हर गलती और चिन्हित प्रश्न दोबारा हल करें।',
    ],
    strategyLinks: {
      revision: 'रिवीज़न नोटबुक खोलें',
      typing: 'टाइपिंग टेस्ट का अभ्यास करें',
    },
    faqTitle: 'अक्सर पूछे जाने वाले प्रश्न',
    faqs: [
      [
        'क्या SSC CGL टियर 1 2025 के PYQ और CBT अभ्यास मुफ्त हैं?',
        'हाँ। सभी 46 शिफ्ट (अंग्रेज़ी और हिंदी में 92 पेपर) और हर CBT अभ्यास 100% मुफ्त है — बिना किसी लॉगिन या OTP के।',
      ],
      [
        'SSC CGL टियर 1 में कितने प्रश्न और अंक होते हैं?',
        'टियर 1 में 25 प्रश्नों के चार अनुभागों में कुल 100 प्रश्न होते हैं, जो 60 मिनट में 200 अंकों के लिए हल करने होते हैं। सही उत्तर पर +2, गलत उत्तर पर −0.5 और अनुत्तरित प्रश्न पर 0 अंक मिलते हैं।',
      ],
      [
        'क्या मैं अंग्रेज़ी और हिंदी के बीच भाषा बदल सकता हूँ?',
        'हाँ। किसी भी पेपर कार्ड के पास बने English / हिन्दी टॉगल से, और CBT टूलबार के भाषा नियंत्रण से भाषा बदल सकते हैं।',
      ],
      [
        'कुछ शिफ्ट में 100 से कम प्रश्न क्यों हैं?',
        'कुछ स्रोत शिफ्ट पेपर अधूरे हैं। हर कार्ड पर वास्तविक प्रश्न संख्या दिखाई जाती है और पेपर जैसा प्रकाशित है वैसा ही रखा जाता है — कोई प्रश्न बनाकर नहीं जोड़ा जाता।',
      ],
      [
        'क्या SSC CGL के लिए फुल-लेंथ मॉक टेस्ट उपलब्ध हैं?',
        'अभी नहीं। यहाँ कोई नकली मॉक नहीं दिखाया जाता। हर समीक्षित टियर 1 शिफ्ट पेपर असली CBT इंटरफ़ेस में चलता है, और मॉक टेस्ट पेज पर वही दिखता है जो लाइव है।',
      ],
      [
        'क्या पेपर पूर्वावलोकन में उत्तर दिख जाते हैं?',
        'नहीं। सार्वजनिक ब्लूप्रिंट पेज केवल प्रश्न और पैटर्न दिखाते हैं, उत्तर कुंजी नहीं। सटीक स्कोर और व्याख्या सबमिट करने के बाद तुरंत मिलती है।',
      ],
    ],
    questionsWord: 'प्रश्न',
    minWord: 'मिनट',
    marksWord: 'अंक',
    partialBadge: 'अपूर्ण',
  },
};

export function getSscCglHubCopy(lang: Lang): SscCglHubLocaleCopy {
  return sscCglHubCopy[lang];
}
