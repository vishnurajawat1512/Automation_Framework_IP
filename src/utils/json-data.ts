import { readFile } from "node:fs/promises";
import path from "node:path";

export async function readJsonFile<T>(relativePath: string): Promise<T> {
  const filePath = path.resolve(process.cwd(), "test-data", relativePath);
  const contents = await readFile(filePath, "utf8");
  return JSON.parse(contents) as T;
}
