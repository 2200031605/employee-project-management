export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface CurrentUser {
  id: number;
  email: string;
  role: string;
  permissions: unknown[]; // shape checked in hasPermission()
}