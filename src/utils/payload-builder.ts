import { readJsonFile } from "./json-data";

type PayloadCollection = Record<string, Record<string, unknown>>;

export async function buildPayload(
  fileName: string,
  payloadName: string
): Promise<Record<string, unknown>> {
  const collection = await readJsonFile<PayloadCollection>(pathFor(fileName));
  const payload = collection[payloadName];
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`Payload "${payloadName}" was not found in test-data/${fileName}.`);
  }
  return structuredClone(payload);
}

function pathFor(fileName: string): string {
  if (!/^[\w.-]+\.json$/.test(fileName)) {
    throw new Error(`Invalid JSON data file name "${fileName}".`);
  }
  return `api/${fileName}`;
}
