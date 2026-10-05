export type LoginStatus =
  | 'GO_TO_HOME'
  | 'REQUIRE_CHANGE_PASSWORD'
  | 'REQUIRE_PASSWORD_SETUP'
  | 'REQUIRE_UPDATE_PROFILE';

export interface LoginRequest {
  phoneNumber: string;
  password: string;
  loginSource?: string;
  rememberMe?: boolean;
}

export interface LoginPasswordResult {
  userId: string;
  phoneNumber: string;
  isProfileCompleted: boolean;
  loginStatus: LoginStatus;
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenExpiresAt: string | null;
  refreshTokenExpiresAt: string | null;
  passwordSetupToken: string | null;
  passwordSetupTokenExpiresAt: string | null;
  roleCode: string | null;
  roleId: string | null;
  roleName: string | null;
  policies: string[];
}

export interface CompleteInitialPasswordRequest {
  passwordSetupToken: string;
  newPassword: string;
  confirmNewPassword: string;
}

export interface CompleteInitialPasswordResult {
  isProfileCompleted: boolean;
  message: string;
}

export interface ApiErrorResponse {
  success: boolean;
  data: null;
  message: string | null;
  errorCode: string | null;
  validationErrors: Record<string, string[]> | null;
  details: string | null;
  timestamp: string;
}
