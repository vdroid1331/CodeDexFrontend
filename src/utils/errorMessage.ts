/** What to show when loading problems fails. */
export default function errorMessage(error: unknown) {
  // fetch throws a TypeError when it can't reach the service
  if (error instanceof TypeError) return "Could not load this page. Is the problem service running?";
  return error instanceof Error ? error.message : "Something went wrong";
}
