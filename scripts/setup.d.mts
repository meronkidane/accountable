// Types for the parts of setup.mjs that TypeScript files import.

type Env = Record<string, string | undefined>;

export const ROOT: string;
export function loadSettings(file?: string): void;
export function missingSetting(env: Env): string | null;
export function requireSettings(env?: Env): void;
export function sqliteUrl(file: string): string;
export function sqlitePath(url: string | undefined): string | null;
export const SAME_ORIGIN: string;
export function devServer(options: { wifi: boolean; apiPort: number; supabaseUrl: string | undefined }): {
  host: string;
  proxy: Record<string, string | { target: string | undefined; changeOrigin: boolean }>;
  supabaseUrl: string | undefined;
};
