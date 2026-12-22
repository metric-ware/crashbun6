// Presentation only. Estimate the next refresh from observed intervals,
// then nudge it towards the actual timestamp. Track phase instead of
// averaging speed so small timing errors never accumulate into drift.
export function presentationClock() {
  let period = 0,
    phase = 0
  return (dt) => {
    const error = dt + phase - period
    if (!period || dt <= 0 || dt >= 0.025 || Math.abs(error) > Math.min(0.004, period * 0.48)) {
      // A missed frame, restart or refresh-rate change needs the real time.
      period = dt > 0 && dt < 0.025 ? dt : 0
      phase = 0
    } else {
      period += error * 0.012
      const limit = Math.min(0.0025, period * 0.32)
      phase = Math.max(-limit, Math.min(limit, error * 0.8))
    }
    // Signed difference in seconds between the sampled and displayed time.
    return phase
  }
}
