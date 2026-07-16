import { diffSnapshots } from '../src/lib/diffSnapshots';
import { FtpFile, FileSnapshot } from '../src/types';

function makeFile(overrides: Partial<FtpFile> = {}): FtpFile {
  return {
    path: '/test.txt',
    name: 'test.txt',
    type: 'file',
    size: 100,
    modifiedAt: '2024-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('diffSnapshots', () => {
  test('initial load: comparing empty snapshot to populated one', () => {
    const previous: FileSnapshot = [];
    const current: FileSnapshot = [
      makeFile({ path: '/a.txt', name: 'a.txt' }),
      makeFile({ path: '/b.txt', name: 'b.txt' }),
    ];
    const result = diffSnapshots(previous, current);
    expect(result.added).toHaveLength(2);
    expect(result.modified).toHaveLength(0);
    expect(result.deleted).toHaveLength(0);
    expect(result.added.map((f) => f.path)).toEqual(['/a.txt', '/b.txt']);
  });

  test('identical snapshots: no changes', () => {
    const snapshot: FileSnapshot = [
      makeFile({ path: '/a.txt', name: 'a.txt' }),
      makeFile({ path: '/b.txt', name: 'b.txt' }),
    ];
    const result = diffSnapshots(snapshot, snapshot);
    expect(result.added).toHaveLength(0);
    expect(result.modified).toHaveLength(0);
    expect(result.deleted).toHaveLength(0);
  });

  test('only added files', () => {
    const previous: FileSnapshot = [makeFile({ path: '/a.txt', name: 'a.txt' })];
    const current: FileSnapshot = [
      makeFile({ path: '/a.txt', name: 'a.txt' }),
      makeFile({ path: '/b.txt', name: 'b.txt' }),
    ];
    const result = diffSnapshots(previous, current);
    expect(result.added).toHaveLength(1);
    expect(result.added[0].path).toBe('/b.txt');
    expect(result.modified).toHaveLength(0);
    expect(result.deleted).toHaveLength(0);
  });

  test('only modified files (size change)', () => {
    const previous: FileSnapshot = [makeFile({ path: '/a.txt', size: 100 })];
    const current: FileSnapshot = [makeFile({ path: '/a.txt', size: 200 })];
    const result = diffSnapshots(previous, current);
    expect(result.modified).toHaveLength(1);
    expect(result.modified[0].size).toBe(200);
    expect(result.added).toHaveLength(0);
    expect(result.deleted).toHaveLength(0);
  });

  test('only modified files (modifiedAt change)', () => {
    const previous: FileSnapshot = [
      makeFile({ path: '/a.txt', modifiedAt: '2024-01-01T00:00:00.000Z' }),
    ];
    const current: FileSnapshot = [
      makeFile({ path: '/a.txt', modifiedAt: '2024-06-01T00:00:00.000Z' }),
    ];
    const result = diffSnapshots(previous, current);
    expect(result.modified).toHaveLength(1);
    expect(result.added).toHaveLength(0);
    expect(result.deleted).toHaveLength(0);
  });

  test('only deleted files', () => {
    const previous: FileSnapshot = [
      makeFile({ path: '/a.txt', name: 'a.txt' }),
      makeFile({ path: '/b.txt', name: 'b.txt' }),
    ];
    const current: FileSnapshot = [makeFile({ path: '/a.txt', name: 'a.txt' })];
    const result = diffSnapshots(previous, current);
    expect(result.deleted).toHaveLength(1);
    expect(result.deleted[0].path).toBe('/b.txt');
    expect(result.added).toHaveLength(0);
    expect(result.modified).toHaveLength(0);
  });

  test('mixed scenario: additions, modifications, and deletions', () => {
    const previous: FileSnapshot = [
      makeFile({ path: '/keep.txt', name: 'keep.txt', size: 50, modifiedAt: '2024-01-01T00:00:00.000Z' }),
      makeFile({ path: '/change.txt', name: 'change.txt', size: 100, modifiedAt: '2024-01-01T00:00:00.000Z' }),
      makeFile({ path: '/remove.txt', name: 'remove.txt', size: 75, modifiedAt: '2024-01-01T00:00:00.000Z' }),
    ];
    const current: FileSnapshot = [
      makeFile({ path: '/keep.txt', name: 'keep.txt', size: 50, modifiedAt: '2024-01-01T00:00:00.000Z' }),
      makeFile({ path: '/change.txt', name: 'change.txt', size: 999, modifiedAt: '2024-06-01T00:00:00.000Z' }),
      makeFile({ path: '/new.txt', name: 'new.txt', size: 10, modifiedAt: '2024-06-01T00:00:00.000Z' }),
    ];
    const result = diffSnapshots(previous, current);
    expect(result.added).toHaveLength(1);
    expect(result.added[0].path).toBe('/new.txt');
    expect(result.modified).toHaveLength(1);
    expect(result.modified[0].path).toBe('/change.txt');
    expect(result.deleted).toHaveLength(1);
    expect(result.deleted[0].path).toBe('/remove.txt');
  });
});