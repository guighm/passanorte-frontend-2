// Quarantined adapters for P2-P6: legacy modules cannot send requests.
import { ContractViolationError } from "@/features/auth/api/errors";
export async function bffFetch(path: string, init?: RequestInit): Promise<Response> {
  void path; void init;
  throw new ContractViolationError("Este módulo aguarda integração ao contrato atual.");
}
export async function bffJson<T>(path: string, init?: RequestInit): Promise<{status: number; data: T}> {
  await bffFetch(path, init);
  throw new ContractViolationError("Módulo indisponível.");
}
