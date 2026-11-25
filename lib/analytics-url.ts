/**
 * What analytics is allowed to see of an address: the path only, with record ids replaced.
 * Query strings can carry one-time sign-in codes and search terms; ids identify customers' data.
 */
const ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

export function publicUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname.replace(ID, "[id]")}`;
  } catch {
    return "";
  }
}
