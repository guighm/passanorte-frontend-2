export type Role = "admin" | "supplier";
export interface Operator {
  id: string; role: Role; name: string; surname: string; email: string;
  country_of_origin: string; partner_id: string | null;
}
export interface TokenResponse {
  access_token: string; refresh_token: string; expires_in: number; token_type: "bearer";
}
export interface PanelSession { operator: Operator; tokens: TokenResponse; expiresAt: number; }
