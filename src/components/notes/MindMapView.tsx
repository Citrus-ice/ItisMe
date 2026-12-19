import { useState, useMemo } from 'react';
import { Plus, Trash2, RefreshCw, ZoomIn, ZoomOut } from 'lucide-react';
import type { MindMapNode } from '../../types';
import { genId } from '../../utils/date';

interface MindMapViewProps {
  root: MindMapNode;
  onChange: (next: MindMapNode) => void;
  onSyncFromNote: () => void;
}

interface LayoutNode {
  id: string;
  label: string;
  depth: number;
  x: number;
  y: number;
  width: number;
  height: number;
  parentId?: string;
}

function estimateWidth(label: string, depth: number): number {
  let len = 0;
  for (const ch of label) {
    len += ch.charCodeAt(0) > 127 ? 12.5 : 7.5;
  }
  const pad = depth === 0 ? 26 : 20;
  return Math.max(depth === 0 ? 116 : 86, Math.min(200, len + pad));
}

function layoutTree(root: MindMapNode): { nodes: LayoutNode[]; edges: { from: LayoutNode; to: LayoutNode }[]; width: number; height: number } {
  const NODE_H = 36;
  const V_GAP = 14;
  const H_GAP = 34;

  // Compute subtree vertical span
  const spanMap = new Map<string, number>();
  function measure(node: MindMapNode): number {
    if (!node.children || node.children.length === 0) {
      spanMap.set(node.id, NODE_H);
      return NODE_H;
    }
    const total = node.children.reduce((acc, c, idx) => acc + measure(c) + (idx > 0 ? V_GAP : 0), 0);
    const val = Math.max(NODE_H, total);
    spanMap.set(node.id, val);
    return val;
  }
  measure(root);

  const nodes: LayoutNode[] = [];
  const edges: { from: LayoutNode; to: LayoutNode }[] = [];
  let maxX = 0;
  let maxY = 0;

  function place(node: MindMapNode, depth: number, x: number, topY: number, parent?: LayoutNode) {
    const span = spanMap.get(node.id) || NODE_H;
    const width = estimateWidth(node.label, depth);
    const y = topY + span / 2 - NODE_H / 2;
    const ln: LayoutNode = {
      id: node.id,
      label: node.label,
      depth,
      x,
      y,
      width,
      height: NODE_H,
      parentId: parent?.id,
    };
    nodes.push(ln);
    if (parent) edges.push({ from: parent, to: ln });
    maxX = Math.max(maxX, x + width);
    maxY = Math.max(maxY, topY + span);

    if (node.children && node.children.length > 0) {
      let curY = topY;
      for (const child of node.children) {
        const cSpan = spanMap.get(child.id) || NODE_H;
        place(child, depth + 1, x + width + H_GAP, curY, ln);
        curY += cSpan + V_GAP;
      }
    }
  }

  place(root, 0, 20, 24);
  return { nodes, edges, width: Math.max(580, maxX + 24), height: Math.max(360, maxY + 32) };
}

function updateNodeLabel(node: MindMapNode, targetId: string, label: string): MindMapNode {
  if (node.id === targetId) return { ...node, label };
  return { ...node, children: node.children.map((c) => updateNodeLabel(c, targetId, label)) };
}

function addChildNode(node: MindMapNode, parentId: string, label: string): MindMapNode {
  if (node.id === parentId) {
    return {
      ...node,
      children: [...node.children, { id: genId('mm'), label, children: [] }],
    };
  }
  return { ...node, children: node.children.map((c) => addChildNode(c, parentId, label)) };
}

function deleteNode(node: MindMapNode, targetId: string): MindMapNode {
  return {
    ...node,
    children: node.children
      .filter((c) => c.id !== targetId)
      .map((c) => deleteNode(c, targetId)),
  };
}

function findNode(node: MindMapNode, targetId: string): MindMapNode | null {
  if (node.id === targetId) return node;
  for (const c of node.children) {
    const found = findNode(c, targetId);
    if (found) return found;
  }
  return null;
}

export function MindMapView({ root, onChange, onSyncFromNote }: MindMapViewProps) {
  const [selectedId, setSelectedId] = useState<string>(root.id);
  const [newChildText, setNewChildText] = useState('');
  const [zoom, setZoom] = useState(1);

  const selectedNode = useMemo(() => findNode(root, selectedId) || root, [root, selectedId]);
  const layout = useMemo(() => layoutTree(root), [root]);

  const handleAddChild = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newChildText.trim() || '新分支';
    onChange(addChildNode(root, selectedNode.id, label));
    setNewChildText('');
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <span className="text-[11.5px] font-medium text-zinc-500">当前节点：</span>
          <input
            value={selectedNode.label}
            onChange={(e) => onChange(updateNodeLabel(root, selectedNode.id, e.target.value))}
            className="h-8 w-[180px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[12.5px] font-medium text-zinc-900 outline-none focus:border-zinc-900"
          />
          <form onSubmit={handleAddChild} className="flex items-center gap-1.5">
            <input
              value={newChildText}
              onChange={(e) => setNewChildText(e.target.value)}
              placeholder="输入子节点文字…"
              className="h-8 w-[150px] rounded-lg border border-zinc-200 bg-white px-2.5 text-[12px] outline-none focus:border-zinc-900"
            />
            <button
              type="submit"
              className="iu-pressable inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-2.5 text-[11.5px] font-semibold text-white hover:bg-zinc-700"
            >
              <Plus className="h-3.5 w-3.5" />
              加分支
            </button>
          </form>
          {selectedNode.id !== root.id && (
            <button
              type="button"
              onClick={() => {
                onChange(deleteNode(root, selectedNode.id));
                setSelectedId(root.id);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 text-[11.5px] text-rose-600 hover:border-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              删节点
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSyncFromNote}
            className="iu-pressable inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11.5px] font-medium text-zinc-700 hover:border-zinc-900"
            title="根据当前笔记标题与四段正文重新生成导图骨架"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            从文档同步
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-900"
            aria-label="缩小"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="num w-10 text-center text-[11px] font-medium text-zinc-500">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-900"
            aria-label="放大"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* SVG Mind Map Canvas */}
      <div className="overflow-auto rounded-xl border border-zinc-200 bg-[#fafafa] p-2" style={{ minHeight: 380 }}>
        <svg
          width={layout.width * zoom}
          height={layout.height * zoom}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="block select-none"
        >
          {/* Curved Bezier Edges */}
          {layout.edges.map((e) => {
            const x1 = e.from.x + e.from.width;
            const y1 = e.from.y + e.from.height / 2;
            const x2 = e.to.x;
            const y2 = e.to.y + e.to.height / 2;
            const mx = (x1 + x2) / 2;
            return (
              <path
                key={`${e.from.id}-${e.to.id}`}
                d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke="#d4d4d8"
                strokeWidth="1.5"
              />
            );
          })}

          {/* Nodes */}
          {layout.nodes.map((n) => {
            const isSelected = n.id === selectedNode.id;
            const isRoot = n.depth === 0;
            const fill = isRoot ? '#111111' : isSelected ? '#18181b' : '#ffffff';
            const textFill = isRoot || isSelected ? '#ffffff' : '#18181b';
            const stroke = isRoot || isSelected ? '#111111' : n.depth === 1 ? '#a1a1aa' : '#e4e4e7';
            const label = n.label.length > 18 ? `${n.label.slice(0, 17)}…` : n.label;
            return (
              <g
                key={n.id}
                transform={`translate(${n.x}, ${n.y})`}
                onClick={() => setSelectedId(n.id)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  width={n.width}
                  height={n.height}
                  rx={isRoot ? 10 : 8}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected && !isRoot ? 2 : 1}
                />
                <text
                  x={n.width / 2}
                  y={n.height / 2 + 4.5}
                  textAnchor="middle"
                  fill={textFill}
                  fontSize={isRoot ? 13 : 12}
                  fontWeight={isRoot || n.depth === 1 ? 600 : 500}
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="text-[11.5px] text-zinc-400">
        提示：点击任意节点即可在上方直接改名、添加子分支或删除；点击「从文档同步」可自动将四段思考内容提炼成导图结构。
      </div>
    </div>
  );
}
