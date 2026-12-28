/** What to show when a request fails. */
export default function errorMessage(error: unknown) {
  // fetch throws a TypeError when it can't reach the service
  if (error instanceof TypeError) return "Could not reach CodeDex. Please try again.";
  return error instanceof Error ? error.message : "Something went wrong";
}
