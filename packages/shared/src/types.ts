export interface UserData {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
  avatarUrl?: string;
  readReceiptsEnabled?: boolean;
  dateOfBirth?: string;
  organizationId?: string | null;
  isSuperAdmin?: boolean;
  mustChangePassword?: boolean;
  organization?: { name: string; logoUrl: string | null } | null;
}
