const appErrorBrand = Symbol.for("cocode.videoforge.AppError");
export class AppError extends Error {
  readonly [appErrorBrand] = true;
  static [Symbol.hasInstance](value: unknown): boolean {
    return (
      typeof value === "object" &&
      value !== null &&
      (value as AppError)[appErrorBrand] === true
    );
  }
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}
