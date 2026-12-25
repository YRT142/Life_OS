import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Maximize2, Minus, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { Modal } from '../ui/Modal';
import type { MindMapNode } from '../../types/lifeos';
import { cn } from '../../lib/utils';

export const MapsView: React.FC = () => {
  const { state, dispatch } = useLifeOS();
  const prefersReducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [hoveredChildId, setHoveredChildId] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 960, h: 560 });

  const [panState, setPanState] = useState<{ startX: number; startY: number } | null>(null);
  const [dragNode, setDragNode] = useState<{
    id: string;
    startX: number;
    startY: number;
    origOX: number;
    origOY: number;
    moved: boolean;
  } | null>(null);

  // Multi-touch pinch-to-zoom state
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [targetNodeId, setTargetNodeId] = useState<string>('root');
  const [nodeLabel, setNodeLabel] = useState('');

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth || 960, h: el.clientHeight || 560 });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const nodes = state.maps.nodes;
  const centerNode = nodes[state.maps.currentNodeId] ?? nodes.root;
  const children = (centerNode.children ?? []).map((id) => nodes[id]).filter(Boolean);

  const trail: MindMapNode[] = [];
  let ptr: MindMapNode | undefined = centerNode;
  while (ptr) {
    trail.unshift(ptr);
    ptr = ptr.parentId ? nodes[ptr.parentId] : undefined;
  }

  const cx = size.w / 2;
  const cy = size.h / 2;
  const radius = Math.min(size.w, size.h) * 0.34;

  const zoom = state.maps.zoom;
  const panX = state.maps.panX;
  const panY = state.maps.panY;

  const zoomBy = (delta: number) => {
    const next = Math.max(0.4, Math.min(2.2, Number((zoom + delta).toFixed(2))));
    dispatch({ type: 'SET_MAP_VIEW', zoom: next });
  };

  // Non-passive wheel zoom strictly scoped to the Mind Map canvas while mounted
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      const next = Math.max(0.4, Math.min(2.2, Number((zoomRef.current + delta).toFixed(2))));
      dispatch({ type: 'SET_MAP_VIEW', zoom: next });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [dispatch]);

  const handlePointerDownCanvas = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.map-node-el')) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      // Enter 2-finger pinch-to-zoom
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(1, dist), zoom };
      setPanState(null);
      return;
    }

    setPanState({ startX: e.clientX - panX, startY: e.clientY - panY });
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointersRef.current.size === 2 && pinchStartRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const ratio = dist / pinchStartRef.current.dist;
        const nextZoom = Math.max(
          0.4,
          Math.min(2.2, Number((pinchStartRef.current.zoom * ratio).toFixed(2)))
        );
        dispatch({ type: 'SET_MAP_VIEW', zoom: nextZoom });
        return;
      }

      if (panState) {
        dispatch({
          type: 'SET_MAP_VIEW',
          panX: e.clientX - panState.startX,
          panY: e.clientY - panState.startY,
        });
      } else if (dragNode) {
        const dx = (e.clientX - dragNode.startX) / zoom;
        const dy = (e.clientY - dragNode.startY) / zoom;
        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
          dragNode.moved = true;
        }
        dispatch({
          type: 'MOVE_MAP_NODE',
          nodeId: dragNode.id,
          offsetX: dragNode.origOX + dx,
          offsetY: dragNode.origOY + dy,
        });
      }
    };

    const onUp = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchStartRef.current = null;
      }
      setPanState(null);
      setDragNode(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [panState, dragNode, dispatch, zoom]);

  const openAddModal = (parentId: string) => {
    setTargetNodeId(parentId);
    setNodeLabel('');
    setModalMode('add');
  };

  const openEditModal = (node: MindMapNode) => {
    setTargetNodeId(node.id);
    setNodeLabel(node.label);
    setModalMode('edit');
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nodeLabel.trim() || !modalMode) return;
    if (modalMode === 'add') {
      dispatch({ type: 'ADD_MAP_NODE', parentId: targetNodeId, label: nodeLabel });
    } else {
      dispatch({ type: 'EDIT_MAP_NODE', nodeId: targetNodeId, label: nodeLabel });
    }
    setModalMode(null);
  };

  return (
    <section>
      <div className="bento-card overflow-hidden flex flex-col h-[calc(100dvh-148px)] md:h-[calc(100dvh-124px)] min-h-[460px] relative">
        {/* Toolbar & Breadcrumbs */}
        <div className="px-4 py-3 border-b border-white/[0.07] bg-[#0D111A]/90 backdrop-blur flex flex-wrap items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-1 text-xs sm:text-sm overflow-x-auto no-scrollbar">
            {trail.map((n, idx) => (
              <React.Fragment key={n.id}>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_MAP_CURRENT', nodeId: n.id })}
                  className={cn(
                    'px-2 py-1 rounded-md transition-colors whitespace-nowrap',
                    idx === trail.length - 1
                      ? 'bg-blue-500/20 text-blue-300 font-semibold'
                      : 'text-muted hover:text-white'
                  )}
                >
                  {n.label}
                </button>
                {idx < trail.length - 1 && <span className="text-slate-600">/</span>}
              </React.Fragment>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openAddModal(centerNode.id)}
              className="midnight-btn-primary px-3 py-1.5 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Child</span>
            </button>
            <div className="hidden sm:flex items-center bg-card border border-[var(--color-rule)] rounded-[4px] p-0.5">
              <button
                type="button"
                onClick={() => zoomBy(-0.15)}
                aria-label="Zoom out"
                className="p-1.5 hover:bg-white/[0.08] rounded text-muted hover:text-white"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_MAP_VIEW', zoom: 1, panX: 0, panY: 0 })}
                className="px-2 py-1 text-[11px] font-mono text-muted hover:text-white tabular-nums"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => zoomBy(0.15)}
                aria-label="Zoom in"
                className="p-1.5 hover:bg-white/[0.08] rounded text-muted hover:text-white"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'RESET_MAP_OFFSETS', nodeId: centerNode.id })}
              title="Auto-layout & center"
              aria-label="Auto-layout and center mind map"
              className="p-1.5 rounded-[4px] bg-card border border-[var(--color-rule)] text-muted hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Infinite Pannable / Pinch-Zoomable Canvas */}
        <div
          ref={canvasRef}
          onPointerDown={handlePointerDownCanvas}
          className="flex-1 relative dot-grid overflow-hidden cursor-grab active:cursor-grabbing select-none touch-none"
          style={{ touchAction: 'none' }}
        >
          <div
            className="absolute inset-0 origin-center"
            style={{
              transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
              transition:
                panState || dragNode || pinchStartRef.current ? 'none' : 'transform 0.16s ease-out',
            }}
          >
            {/* Bezier Connectors */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible">
              {children.map((child, i) => {
                const angle = (Math.PI * 2 * i) / Math.max(1, children.length) - Math.PI / 2;
                const nx = cx + Math.cos(angle) * radius + (child.offsetX ?? 0);
                const ny = cy + Math.sin(angle) * radius + (child.offsetY ?? 0);
                const mx = (cx + nx) / 2;
                const my = (cy + ny) / 2 - 22;
                const pathD = `M ${cx} ${cy} Q ${mx} ${my} ${nx} ${ny}`;
                const activeBranch = hoveredChildId === child.id;
                return (
                  <g key={child.id}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={child.done ? 'rgba(34,197,94,0.55)' : 'rgba(96,165,250,0.34)'}
                      strokeWidth="2"
                    />
                    {(activeBranch || child.done) && !prefersReducedMotion && (
                      <motion.path
                        d={pathD}
                        fill="none"
                        stroke="#22C55E"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeDasharray="6 10"
                        animate={{ strokeDashoffset: [0, -32] }}
                        transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Center Node */}
            <div
              className="map-node-el group absolute -translate-x-1/2 -translate-y-1/2 px-5 sm:px-6 py-3.5 sm:py-4 rounded-[6px] bg-cardHover border border-[var(--color-accent)] text-center min-w-[140px] z-10"
              style={{ left: cx, top: cy }}
            >
              <div className="text-sm sm:text-base font-bold text-white">{centerNode.label}</div>
              <div className="text-[10px] font-mono text-[var(--color-accent)] mt-0.5">
                {children.length} {children.length === 1 ? 'branch' : 'branches'}
              </div>
              <div className="opacity-80 sm:opacity-0 sm:group-hover:opacity-100 absolute -top-3 right-1 flex gap-1 transition-opacity">
                <button
                  type="button"
                  onClick={() => openEditModal(centerNode)}
                  aria-label="Edit center node"
                  className="p-1 rounded-[4px] bg-card border border-[var(--color-rule-2)] text-[var(--color-accent)] hover:text-white"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Child Nodes */}
            {children.map((child, i) => {
              const angle = (Math.PI * 2 * i) / Math.max(1, children.length) - Math.PI / 2;
              const nx = cx + Math.cos(angle) * radius + (child.offsetX ?? 0);
              const ny = cy + Math.sin(angle) * radius + (child.offsetY ?? 0);
              return (
                <motion.div
                  key={child.id}
                  initial={prefersReducedMotion ? false : { scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                  onMouseEnter={() => setHoveredChildId(child.id)}
                  onMouseLeave={() => setHoveredChildId((cur) => (cur === child.id ? null : cur))}
                  onPointerDown={(e) => {
                    if ((e.target as HTMLElement).closest('button')) return;
                    e.stopPropagation();
                    setDragNode({
                      id: child.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origOX: child.offsetX ?? 0,
                      origOY: child.offsetY ?? 0,
                      moved: false,
                    });
                  }}
                  onClick={() => {
                    if (dragNode?.moved) return;
                    dispatch({ type: 'SET_MAP_CURRENT', nodeId: child.id });
                  }}
                  style={{ left: nx, top: ny }}
                  className={cn(
                    'map-node-el group absolute -translate-x-1/2 -translate-y-1/2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-[4px] bg-card border cursor-pointer transition-colors hover:scale-105 min-w-[110px] text-center',
                    child.done
                      ? 'border-emerald-500/50 text-emerald-300'
                      : 'border-[var(--color-rule-2)] hover:border-[var(--color-accent)] text-white'
                  )}
                >
                  <div className="text-xs sm:text-sm font-semibold">{child.label}</div>
                  <div className="text-[10px] font-mono text-muted mt-0.5">
                    {child.children.length} sub-nodes
                  </div>
                  <div className="opacity-80 sm:opacity-0 sm:group-hover:opacity-100 absolute -top-3 -right-2 flex gap-1 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch({ type: 'TOGGLE_MAP_NODE_DONE', nodeId: child.id });
                      }}
                      aria-label="Toggle done"
                      className="p-1 rounded-[4px] bg-canvas border border-[var(--color-rule-2)] text-emerald-400"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(child);
                      }}
                      aria-label="Edit node"
                      className="p-1 rounded-[4px] bg-canvas border border-[var(--color-rule-2)] text-[var(--color-accent)]"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dispatch({ type: 'DELETE_MAP_NODE', nodeId: child.id });
                      }}
                      aria-label="Delete node"
                      className="p-1 rounded-[4px] bg-canvas border border-[var(--color-rule-2)] text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Floating Touch Zoom Controls (+ / - / Fit) */}
          <div className="sm:hidden absolute bottom-12 left-3 z-20 flex items-center gap-1 bg-canvas/92 border border-[var(--color-rule-2)] rounded-[4px] p-1 backdrop-blur-md">
            <button
              type="button"
              onClick={() => zoomBy(-0.15)}
              aria-label="Zoom out"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/[0.08]"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_MAP_VIEW', zoom: 1, panX: 0, panY: 0 })}
              aria-label="Fit mind map"
              className="min-w-[40px] min-h-[40px] px-2 flex items-center justify-center gap-1 rounded-lg text-[11px] font-mono text-blue-300 hover:bg-white/[0.08]"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Fit</span>
            </button>
            <button
              type="button"
              onClick={() => zoomBy(0.15)}
              aria-label="Zoom in"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-200 hover:bg-white/[0.08]"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="absolute bottom-3 left-3 right-3 sm:right-auto text-[10px] sm:text-[11px] font-mono text-muted bg-canvas/90 px-2.5 py-1 rounded-[4px] border border-[var(--color-rule)] pointer-events-none truncate">
            Pinch or wheel to zoom · Drag canvas to pan · Tap node to drill down
          </div>
        </div>
      </div>

      {/* Add/Edit Node Modal */}
      <Modal
        open={modalMode !== null}
        onClose={() => setModalMode(null)}
        title={modalMode === 'add' ? 'Add Child Node' : 'Edit Node'}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveModal} className="space-y-4">
          <div>
            <label className="block text-xs text-muted mb-1">Node Label</label>
            <input
              type="text"
              required
              value={nodeLabel}
              onChange={(e) => setNodeLabel(e.target.value)}
              placeholder="e.g. Marathon Training"
              className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-[var(--color-focus)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="midnight-btn-secondary px-3.5 py-2 text-xs text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="midnight-btn-primary px-4 py-2 text-xs"
            >
              Save
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
};
