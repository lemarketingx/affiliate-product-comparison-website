/** Current time for server components (kept out of render bodies so purity lint stays meaningful). */
export const nowMs = () => Date.now();
