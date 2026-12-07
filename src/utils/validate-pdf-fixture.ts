import { open, stat } from "node:fs/promises";
import path from "node:path";

export async function validatePdfFixture(
  filePath: string | undefined,
  environmentVariable: string
): Promise<string> {
  if (!filePath?.trim()) {
    throw new Error(
      `Set ${environmentVariable} to a local PDF fixture before running this scenario.`
    );
  }

  const resolvedPath = path.resolve(filePath);
  const metadata = await stat(resolvedPath);
  if (!metadata.isFile() || metadata.size < 5) {
    throw new Error(`${environmentVariable} must point to a non-empty PDF file.`);
  }

  const file = await open(resolvedPath, "r");
  const signature = Buffer.alloc(5);
  let bytesRead: number;
  try {
    ({ bytesRead } = await file.read(signature, 0, signature.length, 0));
  } finally {
    await file.close();
  }

  if (bytesRead !== signature.length || signature.toString("ascii") !== "%PDF-") {
    throw new Error(`${environmentVariable} must point to a valid PDF file.`);
  }

  return resolvedPath;
}
