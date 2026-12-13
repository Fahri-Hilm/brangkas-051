type LogLevel = "info" | "warn" | "error";

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  event: string;
  message?: string;
  errorName?: string;
  [key: string]: unknown;
}

export function formatLogEntry(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
  timestamp = new Date()
): string {
  const entry: LogEntry = {
    timestamp: timestamp.toISOString(),
    level,
    event,
    ...fields,
  };
  return JSON.stringify(entry);
}

export function logError(event: string, error: unknown): void {
  console.error(
    formatLogEntry("error", event, {
      message: error instanceof Error ? error.message : String(error),
      errorName: error instanceof Error ? error.name : typeof error,
    })
  );
}
