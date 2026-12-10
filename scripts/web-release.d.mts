export function release(dist: string): { version: string; nativeHash: string; built: string; apk: { version: string; nativeHash: string } | null; files: { file_name: string; file_hash: string }[] };
