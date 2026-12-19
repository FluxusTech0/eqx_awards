export function seed(
  db: unknown,
  files: Map<string, unknown>,
  options: { adminId: string; adminEmail: string; voterCode: string },
): Promise<void>;
