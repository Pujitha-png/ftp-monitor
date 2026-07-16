import { FtpFile, FileSnapshot, SnapshotDiff } from '@/types';

export function diffSnapshots(
  previous: FileSnapshot,
  current: FileSnapshot
): SnapshotDiff {
  const prevMap = new Map<string, FtpFile>();
  for (const file of previous) {
    prevMap.set(file.path, file);
  }

  const currMap = new Map<string, FtpFile>();
  for (const file of current) {
    currMap.set(file.path, file);
  }

  const added: FtpFile[] = [];
  const modified: FtpFile[] = [];
  const deleted: FtpFile[] = [];

  // Check for added and modified
  for (const [path, currFile] of currMap) {
    const prevFile = prevMap.get(path);
    if (!prevFile) {
      added.push(currFile);
    } else {
      // Modified if size changed OR modifiedAt changed
      const sizeChanged = prevFile.size !== currFile.size;
      const timeChanged = prevFile.modifiedAt !== currFile.modifiedAt;
      if (sizeChanged || timeChanged) {
        modified.push(currFile);
      }
    }
  }

  // Check for deleted
  for (const [path, prevFile] of prevMap) {
    if (!currMap.has(path)) {
      deleted.push(prevFile);
    }
  }

  return { added, modified, deleted };
}