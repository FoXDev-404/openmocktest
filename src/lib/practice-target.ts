/** The paper supplies no cutoff provenance. Treat all comparisons as practice targets. */
export function practiceTarget(
  { score, totalMarks, cutoff }: {
    score: number;
    totalMarks: number;
    cutoff: Record<string, number> | null;
  },
  category = 'UR',
) {
  const configuredTarget = cutoff?.[category.toUpperCase()] ?? cutoff?.[category.toLowerCase()];
  const target = configuredTarget ?? (totalMarks * 2) / 5;
  return { target, configured: configuredTarget != null, margin: Number((score - target).toFixed(2)) };
}
