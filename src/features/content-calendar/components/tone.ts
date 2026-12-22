/** The colour of a post status, from how it behaves. */
export const postTone = (behaviour?: string | null) => (behaviour === 'published' ? 'ok' : behaviour === 'scheduled' ? 'info' : 'neutral') as 'ok' | 'info' | 'neutral';
