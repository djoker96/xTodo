export const QA_API_URL = process.env.E2E_API_URL ?? "http://localhost:6002";
export const QA_WEB_URL = process.env.E2E_WEB_URL ?? "http://localhost:6001";

export function requiredQaEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required to run QA specs`);
  return value;
}

export function qaAccount(
  prefix: "ADMIN" | "USER" | "USER2" | "SUPERADMIN" | "LEGACY",
) {
  return {
    email: requiredQaEnv(`E2E_${prefix}_EMAIL`),
    password: requiredQaEnv(`E2E_${prefix}_PASSWORD`),
  };
}
