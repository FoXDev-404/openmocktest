import { describe, expect, it } from 'vitest';
import { dashboardCopy } from '@/lib/i18n';

const newKeys = [
  'reports',
  'progressTitle',
  'progressIntro',
  'progressTabs',
  'overview',
  'subjectWise',
  'testHistory',
  'timeAnalysis',
  'avgAccuracy',
  'improvement',
  'vsFirstFive',
  'scoreTrendTitle',
  'overall',
  'preparationProgress',
  'ofTestsCompleted',
  'chapter',
  'correct',
  'correctOfAttempted',
  'subject',
  'totalTime',
  'avgPerTest',
  'avgPerQuestion',
  'timePerTest',
  'questionPace',
  'questions',
  'questionsCount',
  'avgSecondsPerQuestion',
  'under30',
  'thirtyToSixty',
  'sixtyToNinety',
  'overNinety',
  'noPaceData',
  'bookmarksIntro',
  'searchBookmarks',
  'subjectFilter',
  'allSubjects',
  'testFilter',
  'allTests',
  'qNo',
  'questionPreview',
  'fromTest',
  'action',
  'view',
  'showingBookmarks',
  'pagination',
  'previousPage',
  'nextPage',
  'pageNumber',
  'selectAllPage',
  'selectBookmark',
  'selectedCount',
  'removeSelected',
  'removeSelectedConfirm',
  'removeBookmark',
  'close',
  'noMatchingBookmarks',
  'clearFilters',
  'bookmarkPreview',
  'profileSettingsTitle',
  'profileSettingsIntro',
  'profile',
  'profileTabs',
  'examPreferences',
  'notifications',
  'appearance',
  'editProfile',
  'fullName',
  'emailAddress',
  'emailNote',
  'saveChanges',
  'savingChanges',
  'memberSince',
  'profileRoleStudent',
  'profileRoleAdmin',
  'notificationsEmpty',
  'appearanceTheme',
  'appearanceIntro',
  'themeSystem',
  'themeLight',
  'themeDark',
  'appearanceLanguageNote',
  'reportCompleted',
  'reportAttemptedOn',
  'reportTestType',
  'reportTabs',
  'reportTabResult',
  'reportTabReview',
  'reportTabSolutions',
  'reportYourScore',
  'reportPercentile',
  'reportBandHigh',
  'reportBandMid',
  'reportBandLow',
  'reportPerformanceTitle',
  'reportColCorrectTotal',
  'reportTimeTitle',
  'reportMinUnit',
  'reportReviewQuestions',
  'reportDownloadPdf',
  'reportSolutionsIntro',
  'reportKindMock',
  'reportKindSubject',
  'reportKindPyqShift',
  'reportKindPyqSubject',
  'reportKindPyqChapter',
] as const;

describe('dashboard copy', () => {
  it('has matching English and Hindi key sets', () => {
    expect(Object.keys(dashboardCopy.hi).sort()).toEqual(Object.keys(dashboardCopy.en).sort());
  });

  it.each(newKeys)('%s is present and translated in both languages', (key) => {
    expect(dashboardCopy.en[key].trim().length).toBeGreaterThan(0);
    expect(dashboardCopy.hi[key].trim().length).toBeGreaterThan(0);
    expect(dashboardCopy.hi[key]).not.toBe(dashboardCopy.en[key]);
  });

  it('uses the showcase board title case for updated English labels', () => {
    expect(dashboardCopy.en.myTests).toBe('My Tests');
    expect(dashboardCopy.en.testsAttempted).toBe('Tests Attempted');
    expect(dashboardCopy.en.bestAccuracy).toBe('Best Accuracy');
    expect(dashboardCopy.en.subjectAccuracy).toBe('Subject-wise Accuracy');
    expect(dashboardCopy.en.target_exam_slug).toBe('Target Exam');
    expect(dashboardCopy.en.preferred_lang).toBe('Preferred Language');
    expect(dashboardCopy.en.profileSettingsTitle).toBe('Profile & Settings');
  });
});
