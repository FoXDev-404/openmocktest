import { describe, expect, it } from 'vitest';
import { getSscGdHubCopy, sscGdHubCopy } from '@/lib/ssc-gd-copy';

describe('sscGdHubCopy', () => {
  it('provides balanced EN and HI structures with matching tab, highlight, FAQ, and step counts', () => {
    const en = sscGdHubCopy.en;
    const hi = sscGdHubCopy.hi;

    expect(getSscGdHubCopy('en')).toBe(en);
    expect(getSscGdHubCopy('hi')).toBe(hi);
    expect(hi.chips).toHaveLength(en.chips.length);
    expect(hi.highlights).toHaveLength(en.highlights.length);
    expect(hi.navTabs.map((t) => t.id)).toEqual(en.navTabs.map((t) => t.id));
    expect(hi.aboutRows).toHaveLength(en.aboutRows.length);
    expect(hi.patternRows).toHaveLength(en.patternRows.length);
    expect(hi.selectionSteps).toHaveLength(en.selectionSteps.length);
    expect(hi.strategyPoints).toHaveLength(en.strategyPoints.length);
    expect(hi.faqs).toHaveLength(en.faqs.length);
  });

  it('documents verified 2026 SSC GD facts and avoids unrelated exam copy', () => {
    const enText = JSON.stringify(sscGdHubCopy.en);
    const hiText = JSON.stringify(sscGdHubCopy.hi);

    for (const fact of ['59', '118', '8,360', '68', '186', '0.25', '60', '80', '45', '9 official']) {
      expect(enText).toContain(fact);
    }
    for (const fact of ['59', '118', '8,360', '68', '186', '0.25', '60', '80', '45', '9 आधिकारिक']) {
      expect(hiText).toContain(fact);
    }

    for (const forbidden of ['RRB NTPC', 'SSC CGL', 'Coming Soon', '/ssc-gd/chapter/']) {
      expect(enText).not.toContain(forbidden);
      expect(hiText).not.toContain(forbidden);
    }
  });
});
