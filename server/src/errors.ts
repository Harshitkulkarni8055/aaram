/** An error whose message and details are safe to send to the client. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: object
  ) {
    super(message);
  }
}
