/** Why a turn ended: `stop`, `length`, etc. The words are fixed. */
export const FinishReason = { Stop: 'stop', Length: 'length' } as const;
/** One of the words. */
export type FinishReason = (typeof FinishReason)[keyof typeof FinishReason];

/**
 * Renames a {@link FinishReason}, i.e. maps it to a label. Second sentence.
 * @param reason - The reason.
 * @returns The label.
 */
export function renamed(reason: FinishReason): string {
  return reason;
}
