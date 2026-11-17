/**
 * The Booking Window settings persistence seam — a single settings document
 * holding the Booking Window length and the Same-day Booking switch, each read
 * and saved on its own. `get` returns the default (30 days) and
 * `getSameDayBooking` returns false until the Professional first saves. Two
 * adapters satisfy it: Mongo in production, in-memory in tests/dev.
 */
export interface BookingWindowLengthRepository {
  get(): Promise<number>;
  save(days: number): Promise<void>;
  getSameDayBooking(): Promise<boolean>;
  saveSameDayBooking(on: boolean): Promise<void>;
}
