import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialLayout, type Layout, type PageName } from '@/lib/page-builder';

const { loadDashboardMock, loadDashboardReportMock, homepageSnapshotMock, publishedLayoutMock } = vi.hoisted(() => ({
  loadDashboardMock: vi.fn(),
  loadDashboardReportMock: vi.fn(),
  homepageSnapshotMock: vi.fn(),
  publishedLayoutMock: vi.fn<(page: PageName) => Promise<Layout>>(),
}));

vi.mock('@/server/dashboard-pages', () => ({ loadDashboard: loadDashboardMock }));
vi.mock('@/server/dashboard-report', () => ({ loadDashboardReport: loadDashboardReportMock }));
vi.mock('@/server/home-faq', () => ({ homepageSnapshot: homepageSnapshotMock }));
vi.mock('@/server/page-builder', () => ({ publishedLayout: publishedLayoutMock }));
vi.mock('@/components/dashboard/Dashboard', () => ({ Dashboard: () => null }));
vi.mock('@/components/home/HomePage', () => ({ HomePage: () => null }));

import DashboardPage from '@/app/dashboard/page';
import ProfilePage from '@/app/dashboard/profile/page';
import SettingsPage from '@/app/dashboard/settings/page';
import ReportPage from '@/app/dashboard/reports/[attemptId]/page';
import HomeRoute from '@/app/page';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('concurrent primary loader and publishedLayout execution', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('starts loadDashboard and publishedLayout concurrently on /dashboard', async () => {
    const primary = deferred<Record<string, unknown>>();
    const layout = deferred<Layout>();
    loadDashboardMock.mockReturnValueOnce(primary.promise);
    publishedLayoutMock.mockReturnValueOnce(layout.promise);

    const pagePromise = DashboardPage();
    await Promise.resolve();

    expect(loadDashboardMock).toHaveBeenCalledWith('dashboard');
    expect(publishedLayoutMock).toHaveBeenCalledWith('dashboard');

    const expectedLayout = initialLayout('dashboard');
    primary.resolve({ view: 'dashboard' });
    layout.resolve(expectedLayout);

    const element = await pagePromise;
    expect(element.props).toMatchObject({ data: { view: 'dashboard' }, layout: expectedLayout });
  });

  it('starts loadDashboard and publishedLayout concurrently on /dashboard/profile and preserves fallback guard', async () => {
    const primary = deferred<Record<string, unknown>>();
    loadDashboardMock.mockReturnValueOnce(primary.promise);
    publishedLayoutMock.mockRejectedValueOnce(new Error('KV and DB unavailable'));

    const pagePromise = ProfilePage({ searchParams: Promise.resolve({ tab: 'profile' }) });
    await Promise.resolve();
    await Promise.resolve();

    expect(loadDashboardMock).toHaveBeenCalledWith('profile', 'profile');
    expect(publishedLayoutMock).toHaveBeenCalledWith('profileSettings');

    primary.resolve({ view: 'profile' });
    const element = await pagePromise;
    expect(element.props).toMatchObject({ data: { view: 'profile' }, layout: undefined });
  });

  it('starts loadDashboard and publishedLayout concurrently on /dashboard/settings', async () => {
    const primary = deferred<Record<string, unknown>>();
    const layout = deferred<Layout>();
    loadDashboardMock.mockReturnValueOnce(primary.promise);
    publishedLayoutMock.mockReturnValueOnce(layout.promise);

    const pagePromise = SettingsPage({ searchParams: Promise.resolve({ tab: 'appearance' }) });
    await Promise.resolve();
    await Promise.resolve();

    expect(loadDashboardMock).toHaveBeenCalledWith('settings', 'appearance');
    expect(publishedLayoutMock).toHaveBeenCalledWith('profileSettings');

    const expectedLayout = initialLayout('profileSettings');
    primary.resolve({ view: 'settings' });
    layout.resolve(expectedLayout);

    const element = await pagePromise;
    expect(element.props).toMatchObject({ data: { view: 'settings' }, layout: expectedLayout });
  });

  it('starts loadDashboardReport and publishedLayout concurrently on /dashboard/reports/[attemptId]', async () => {
    const primary = deferred<Record<string, unknown>>();
    const layout = deferred<Layout>();
    loadDashboardReportMock.mockReturnValueOnce(primary.promise);
    publishedLayoutMock.mockReturnValueOnce(layout.promise);

    const pagePromise = ReportPage({ params: Promise.resolve({ attemptId: 'attempt-1' }) });
    await Promise.resolve();
    await Promise.resolve();

    expect(loadDashboardReportMock).toHaveBeenCalledWith('attempt-1');
    expect(publishedLayoutMock).toHaveBeenCalledWith('report');

    const expectedLayout = initialLayout('report');
    primary.resolve({ view: 'report', profile: {}, report: {} });
    layout.resolve(expectedLayout);

    const element = await pagePromise;
    expect(element.props).toMatchObject({ layout: expectedLayout });
  });

  it('starts homepageSnapshot and publishedLayout concurrently on /', async () => {
    const primary = deferred<null>();
    const layout = deferred<Layout>();
    homepageSnapshotMock.mockReturnValueOnce(primary.promise);
    publishedLayoutMock.mockReturnValueOnce(layout.promise);

    const pagePromise = HomeRoute();
    await Promise.resolve();

    expect(homepageSnapshotMock).toHaveBeenCalledTimes(1);
    expect(publishedLayoutMock).toHaveBeenCalledWith('home');

    primary.resolve(null);
    layout.resolve(initialLayout('home'));

    await expect(pagePromise).resolves.toBeDefined();
  });
});
