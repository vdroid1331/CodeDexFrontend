const STORAGE_KEY = "codedex-guest-id";

// There is no login yet, so each browser gets its own id
export default function getGuestUserId(): string {
  let id = localStorage.getItem(STORAGE_KEY);
  if (!id) {
    id = `guest-${crypto.randomUUID()}`;
    localStorage.setItem(STORAGE_KEY, id);
  }
  return id;
}
