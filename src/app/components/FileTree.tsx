'use client';

import { useMemo, useState } from 'react';
import { FtpFile } from '@/types';

interface FileTreeProps {
  files: FtpFile[];
  selectedFile: FtpFile | null;
  onSelectFile: (file: FtpFile) => void;
}

interface TreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  file: FtpFile;
  children: TreeNode[];
}

function buildTree(files: FtpFile[]): TreeNode[] {
  const root: TreeNode[] = [];
  const nodeMap = new Map<string, TreeNode>();

  // Sort: directories first, then files
  const sorted = [...files].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.path.localeCompare(b.path);
  });

  for (const file of sorted) {
    const node: TreeNode = {
      name: file.name,
      path: file.path,
      type: file.type,
      file,
      children: [],
    };
    nodeMap.set(file.path, node);

    const parts = file.path.split('/').filter(Boolean);
    if (parts.length === 1) {
      root.push(node);
    } else {
      const parentPath = '/' + parts.slice(0, -1).join('/');
      const parent = nodeMap.get(parentPath);
      if (parent) {
        parent.children.push(node);
      } else {
        root.push(node);
      }
    }
  }

  return root;
}

function toBase64(str: string): string {
  if (typeof window !== 'undefined') {
    return btoa(unescape(encodeURIComponent(str)));
  }
  return Buffer.from(str).toString('base64');
}

interface TreeNodeProps {
  node: TreeNode;
  depth: number;
  selectedFile: FtpFile | null;
  onSelectFile: (file: FtpFile) => void;
}

function TreeNodeItem({ node, depth, selectedFile, onSelectFile }: TreeNodeProps) {
  const [expanded, setExpanded] = useState(true);
  const isSelected = selectedFile?.path === node.path;
  const base64Path = toBase64(node.path);

  const handleClick = () => {
    if (node.type === 'directory') {
      setExpanded((e) => !e);
    } else {
      onSelectFile(node.file);
    }
  };

  return (
    <div>
      <div
        data-test-id={`file-tree-item-${base64Path}`}
        className={`flex items-center gap-2 px-2 py-1.5 cursor-pointer rounded mx-1 text-sm
          ${isSelected ? 'bg-blue-700 text-white' : 'text-slate-300 hover:bg-slate-700'}
        `}
        style={{ paddingLeft: `${(depth + 1) * 12}px` }}
        onClick={handleClick}
      >
        <span className="text-base leading-none">
          {node.type === 'directory' ? (expanded ? '📂' : '📁') : '📄'}
        </span>
        <span className="truncate">{node.name}</span>
      </div>
      {node.type === 'directory' && expanded && node.children.length > 0 && (
        <div>
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedFile={selectedFile}
              onSelectFile={onSelectFile}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function FileTree({ files, selectedFile, onSelectFile }: FileTreeProps) {
  const tree = useMemo(() => buildTree(files), [files]);

  if (files.length === 0) {
    return (
      <div className="p-4 text-slate-500 text-sm text-center">
        No files found. Waiting for snapshot…
      </div>
    );
  }

  return (
    <div className="py-2">
      {tree.map((node) => (
        <TreeNodeItem
          key={node.path}
          node={node}
          depth={0}
          selectedFile={selectedFile}
          onSelectFile={onSelectFile}
        />
      ))}
    </div>
  );
}