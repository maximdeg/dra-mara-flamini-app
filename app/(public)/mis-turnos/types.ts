// Form state shared between the Ver mis turnos action and its client form
// (a "use server" module may only export async functions).
export interface RequestAccessState {
  /** True once the request was accepted (shown as a neutral confirmation). */
  ok?: boolean;
  error?: string;
}
