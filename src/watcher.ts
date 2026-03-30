import * as fs from 'fs';
import * as path from 'path';

export type ChangeCallback = () => void;

/**
 * Watch a file for changes and invoke callback on modification.
 * Uses fs.watch with a debounce to avoid duplicate events.
 */
export function watchFile(filePath: string, callback: ChangeCallback): fs.FSWatcher {
  const resolved = path.resolve(filePath);
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const watcher = fs.watch(resolved, (eventType) => {
    if (eventType !== 'change') return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      callback();
    }, 200);
  });

  return watcher;
}
