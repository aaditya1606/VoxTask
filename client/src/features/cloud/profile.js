export const DISPLAY_NAME_LIMIT = 60;

function normalizeName(value) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name.length <= DISPLAY_NAME_LIMIT && !/[\r\n\u2028\u2029]/u.test(name) ? name : null;
}

export function displayNameFor(user) {
  return normalizeName(user.user_metadata?.display_name) ?? "";
}

export async function saveDisplayName(auth, userId, value) {
  const name = normalizeName(value);
  if (name === null) throw new Error(`Enter a display name of up to ${DISPLAY_NAME_LIMIT} characters on one line.`);

  const { data, error } = await auth.getSession();
  if (error || data.session?.user.id !== userId) {
    throw new Error("Your session expired. Sign in again to edit your profile.");
  }
  const result = await auth.updateUser({ data: { display_name: name || null } });
  if (result.error) throw new Error("Couldn’t save your profile. Try again.");
}
