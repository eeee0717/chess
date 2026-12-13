import { families } from "./openings.generated";

export const openings = new Map<string, string>();
for (const [title, encoded] of Object.entries(families)) {
  const bytes = Uint8Array.from(atob(encoded), byte => byte.charCodeAt(0));
  const hashes = new DataView(bytes.buffer);
  for (let offset = 0; offset < bytes.length; offset += 8) {
    openings.set(hashes.getBigUint64(offset).toString(16), title);
  }
}
