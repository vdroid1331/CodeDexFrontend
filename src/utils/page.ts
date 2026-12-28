/** The ?page= of an address, or the first page if it makes no sense. */
export function readPage(searchParams: URLSearchParams) {
  const page = searchParams.get("page") ?? "";
  return /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1;
}
