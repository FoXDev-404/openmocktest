'use client';

import './study.css';
import { PageSections } from '@/components/PageSections';
import { initialLayout, type Layout } from '@/lib/page-builder';
import { useEffect, useState } from 'react';
import { BentoGrid } from '@/components/home/BentoGrid';
import { CommandPalette } from '@/components/home/CommandPalette';
import { CommunitySection } from '@/components/home/CommunitySection';
import { ExamExplorer, type CategoryFilter } from '@/components/home/ExamExplorer';
import { FaqSection } from '@/components/home/FaqSection';
import { Hero } from '@/components/home/Hero';
import { HomeAdSlot } from '@/components/home/HomeAdSlot';
import { HomeHeader } from '@/components/home/HomeHeader';
import { PracticeTools } from '@/components/home/PracticeTools';
import { SiteFooter } from '@/components/home/SiteFooter';
import { WeeklyBanner } from '@/components/home/WeeklyBanner';
import type { HomeFaq } from '@/config/home';

export function HomePage({ faqs, releaseId, layout = initialLayout('home') }: { layout?: Layout; faqs: readonly HomeFaq[]; releaseId?: number }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const initialQuery = new URLSearchParams(window.location.search).get('q');
    if (initialQuery) setQuery(initialQuery);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  function scrollToExams() {
    document.getElementById('exams')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleChipSearch(value: string) {
    setCategory('all');
    setQuery(value);
    scrollToExams();
  }

  return (
    <>
      <HomeHeader onOpenPalette={() => setPaletteOpen(true)} />

      <main id="top" className="study-home">
        <Hero
          copy={layout.hero}
          query={query}
          onQueryChange={setQuery}
          onSearchGo={() => handleChipSearch(query)}
          onChipSearch={handleChipSearch}
        />

        <WeeklyBanner />

        <PageSections value={layout} sections={{
          exams: <>
            <ExamExplorer query={query} onQueryChange={setQuery} category={category} onCategoryChange={setCategory} />
            <HomeAdSlot slot="home-top" paddingClass="pb-8" />
          </>,
          benefits: <BentoGrid />,
          tools: <PracticeTools />,
          community: <>
            <CommunitySection />
            <HomeAdSlot slot="home-bottom" paddingClass="pb-6" />
          </>,
        }} />

        <FaqSection faqs={faqs} releaseId={releaseId} />
      </main>

      <SiteFooter />

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
