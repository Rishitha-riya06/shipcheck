// Single config object for scoring deductions and status thresholds
const SCORING_CONFIG = {
  baseScore: 100,
  minScore: 0,
  penalties: {
    High: 20,
    Medium: 10,
    Low: 4,
  },
  thresholds: {
    ready: 85,
    needsWork: 60,
  },
};

/**
 * Calculates a 0-100 ship-readiness score from an array of findings.
 */
function calculateScore(findings = []) {
  let score = SCORING_CONFIG.baseScore;

  for (const finding of findings) {
    const penalty = SCORING_CONFIG.penalties[finding.severity] || 0;
    score -= penalty;
  }

  return Math.max(SCORING_CONFIG.minScore, score);
}

/**
 * Maps a numeric readiness score to its status label.
 */
function getStatus(score) {
  if (score >= SCORING_CONFIG.thresholds.ready) {
    return 'Ready';
  }
  if (score >= SCORING_CONFIG.thresholds.needsWork) {
    return 'Needs work';
  }
  return 'Fix before shipping';
}

module.exports = { SCORING_CONFIG, calculateScore, getStatus };