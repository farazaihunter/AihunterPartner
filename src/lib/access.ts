// Role- and group-based access rules. Pure functions so they are unit-tested directly;
// every page and API route goes through these.

export type AccessUser = {
  id: string;
  role: "MEMBER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  groupId: number | null;
};

export const isAdmin = (u: AccessUser | null | undefined): boolean => !!u && u.role === "ADMIN" && u.status === "ACTIVE";

export const isActive = (u: AccessUser | null | undefined): u is AccessUser => !!u && u.status === "ACTIVE";

/** Approved, active members (and admins) can use the community: feed, discovery, groups. */
export function canAccessCommunity(u: AccessUser | null | undefined): boolean {
  if (!isActive(u)) return false;
  return isAdmin(u) || u.verificationStatus === "APPROVED";
}

/** Members see only their own group's private community; admins see every group. */
export function canViewGroup(u: AccessUser | null | undefined, groupId: number): boolean {
  if (!canAccessCommunity(u)) return false;
  if (isAdmin(u)) return true;
  return u!.groupId === groupId;
}

/** Posting in a group requires membership of that group (admins may post anywhere to moderate). */
export const canPostInGroup = canViewGroup;

export function canAccessAdmin(u: AccessUser | null | undefined): boolean {
  return isAdmin(u);
}

/** Authors can delete their own content; admins can remove anyone's. */
export function canRemoveContent(u: AccessUser | null | undefined, authorId: string): boolean {
  if (!isActive(u)) return false;
  return isAdmin(u) || u.id === authorId;
}

/** A member may see another member's profile only if both are in the community and the target is listed. */
export function canViewProfile(viewer: AccessUser | null | undefined, target: AccessUser & { showInDirectory: boolean }): boolean {
  if (!canAccessCommunity(viewer)) return false;
  if (isAdmin(viewer) || viewer!.id === target.id) return true;
  return target.status === "ACTIVE" && target.verificationStatus === "APPROVED" && target.showInDirectory;
}
