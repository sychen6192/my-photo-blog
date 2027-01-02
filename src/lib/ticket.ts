/**
 * How the importer knows that an editor of this gallery is asking.
 *
 * The Studio makes up a secret, stores an empty document in Sanity whose ID is the
 * hash of it, and sends the secret to the importer. Only signed-in editors can
 * store documents, and the ID, which anyone can read, does not give the secret
 * away. The importer looks for the document, answers, and the Studio deletes it.
 *
 * So there is no password to set up, and no Sanity login leaves the Studio.
 */

/** A ticket that was left behind stops working after an hour, long enough to upload an album. */
export const TICKET_LIFETIME = 60 * 60 * 1000;

/** ID of the document that vouches for a secret. */
export async function ticketId(secret: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  const hex = [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0'));
  return `importTicket-${hex.join('')}`;
}
