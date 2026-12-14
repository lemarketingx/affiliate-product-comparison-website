/** Preview/demo environment: synthetic data, never indexed. Enabled only by DEALPILOT_DEMO_MODE=1. */
export function demoMode(): boolean {
  return process.env.DEALPILOT_DEMO_MODE === "1";
}
