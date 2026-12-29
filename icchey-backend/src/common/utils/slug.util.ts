import type { Prisma, PrismaClient } from "@prisma/client";

type StoreSlugClient = Pick<PrismaClient | Prisma.TransactionClient, "store">;

export function slugifyStoreName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "store"
  );
}

export async function generateUniqueStoreSlug(
  prisma: StoreSlugClient,
  name: string
): Promise<string> {
  const base = slugifyStoreName(name);
  let candidate = base;
  let suffix = 2;

  while (await prisma.store.findUnique({ where: { slug: candidate } })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}
