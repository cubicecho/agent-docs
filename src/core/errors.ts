/**
 * The docs or the package can't be read or generated as they stand.
 *
 * @remarks
 * Each entry in `problems` is one line that names the file and says what to change, so the CLI prints them as
 * they are.
 */
export class AgentDocsError extends Error {
  /** One line per problem, each naming the file and the fix. */
  readonly problems: readonly string[];

  /**
   * Collects the problems into one error.
   *
   * @param problems - One line per problem; at least one.
   */
  constructor(problems: readonly string[]) {
    super(problems.join('\n'));
    this.name = 'AgentDocsError';
    this.problems = problems;
  }
}
