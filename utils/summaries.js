// ─── NATURAL-LANGUAGE SUMMARY ENGINE ───────────────────────────────────────────
// Deliberately template-based rather than a live LLM call: an in-app API key
// would be a real security problem, a backend proxy isn't available for this
// project, and a live call would cost money per summary. This produces the
// same user-facing effect — a natural sentence — but is 100% driven by real
// numbers we already computed, so there's zero hallucination risk.

// Picks the single most-elevated real signal from the Real-Time Signal Score
// and phrases a sentence around it, matching the "X% above baseline" framing.
export function generateActivitySummary(fault, activityData) {
  if (!activityData) return null;
  const { raw } = activityData;

  const signals = [
    { ratio: raw.momentRatio, phrase: pct => `has released ${pct}% more seismic energy than its recent baseline` },
    { ratio: raw.m5Ratio,     phrase: pct => `has seen M5.0+ activity ${pct}% above its recent baseline` },
    { ratio: raw.m6Ratio,     phrase: pct => `has seen M6.0+ activity ${pct}% above its recent baseline` },
    { ratio: raw.growthRatio, phrase: pct => `is showing activity accelerating — up ${pct}% in the last week vs. the 90-day trend` },
  ];
  const top = signals.reduce((a, b) => (b.ratio > a.ratio ? b : a));

  if (top.ratio < 1.15) {
    return `${fault.label} shows no unusual activity right now — all real-time signals are near or below their historical baseline.`;
  }
  const pct = Math.round((top.ratio - 1) * 100);
  return `The ${fault.label} ${top.phrase(pct)} this week.`;
}

// Explains a real, observed change in the Historical Activity Likelihood
// after the user switches magnitude/timeframe — grounded in the actual
// before/after values and the real, well-understood direction of each effect
// (not a guess): higher magnitude = rarer events = lower probability; longer
// timeframe = more opportunity for a qualifying event = higher probability.
export function generateChangeExplanation({ prevProb, newProb, prevMagIdx, newMagIdx, prevTfIdx, newTfIdx }) {
  if (prevProb == null || prevMagIdx == null) return null;
  if (prevMagIdx === newMagIdx && prevTfIdx === newTfIdx) return null;

  const causes = [];
  if (prevMagIdx !== newMagIdx) {
    causes.push(newMagIdx > prevMagIdx
      ? 'a higher magnitude threshold (rarer, larger events)'
      : 'a lower magnitude threshold (more frequent, smaller events)');
  }
  if (prevTfIdx !== newTfIdx) {
    causes.push(newTfIdx > prevTfIdx
      ? 'a longer timeframe (more time for a qualifying event to occur)'
      : 'a shorter timeframe (less time for a qualifying event to occur)');
  }

  const deltaPts = (newProb - prevProb) * 100;
  const direction = deltaPts >= 0 ? 'raised' : 'lowered';

  return `Switching to ${causes.join(' and ')} ${direction} the likelihood by ${Math.abs(deltaPts).toFixed(1)} points: ${(prevProb * 100).toFixed(1)}% → ${(newProb * 100).toFixed(1)}%.`;
}
