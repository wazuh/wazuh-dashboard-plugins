/** A failure the SBOM route answers with its own status. */
export class SbomError extends Error {
  constructor(readonly statusCode: number, message: string) {
    super(message);
  }
}
