import { describe, expect, it } from 'vitest';
import { reflowQuestionProse } from '@/lib/question-prose';

describe('reflowQuestionProse', () => {
  it('reflows single <br /> breaks inside <p> blocks while keeping sentence-end and analogy breaks', () => {
    const input =
      '<p>Which of the following letter-clusters should replace #<br />and % so that the pattern and relationship followed<br />between the letter-cluster pair on the left side of :: is<br />the same as that on the right side of :: ?<br /># : NSO :: SXT : %</p>';

    expect(reflowQuestionProse(input)).toBe(
      '<p>Which of the following letter-clusters should replace # and % so that the pattern and relationship followed between the letter-cluster pair on the left side of :: is the same as that on the right side of :: ?<br /># : NSO :: SXT : %</p>',
    );
  });

  it('preserves analogy line breaks inside <p> even without preceding sentence punctuation', () => {
    const input = '<p>Find the missing cluster pair<br /># : NSO :: SXT : %</p>';
    expect(reflowQuestionProse(input)).toBe(
      '<p>Find the missing cluster pair<br /># : NSO :: SXT : %</p>',
    );
  });

  it('preserves double <br /><br /> paragraph breaks inside <p> blocks', () => {
    const input =
      '<p>First line of<br />paragraph one.<br /><br />Second paragraph<br />continues smoothly.</p>';

    expect(reflowQuestionProse(input)).toBe(
      '<p>First line of paragraph one.<br /><br />Second paragraph continues smoothly.</p>',
    );
  });

  it('preserves structured list and statement lines inside <p> blocks', () => {
    const input =
      '<p>Read the following carefully<br />1. All cats are mammals.<br />2. Some mammals are dogs.<br />Conclusions:<br />(I) Some cats are dogs.</p>';

    expect(reflowQuestionProse(input)).toBe(input);
  });

  it('reflows multiple separate <p> blocks independently', () => {
    const input =
      '<p>First block<br />wraps cleanly.</p><p>Second block<br />also wraps cleanly.</p>';

    expect(reflowQuestionProse(input)).toBe(
      '<p>First block wraps cleanly.</p><p>Second block also wraps cleanly.</p>',
    );
  });

  it('returns early without altering <table>, <pre>, <ol>, <ul>, or <li> blocks', () => {
    const tableHtml =
      '<p>Study the<br />table below</p><table><tr><td>Row 1<br />line 2</td></tr></table>';
    expect(reflowQuestionProse(tableHtml)).toBe(tableHtml);

    const listHtml = '<p>Check items<br />below</p><ul><li>First<br />item</li></ul>';
    expect(reflowQuestionProse(listHtml)).toBe(listHtml);

    const preHtml = '<pre>line 1<br />line 2</pre>';
    expect(reflowQuestionProse(preHtml)).toBe(preHtml);
  });
});
