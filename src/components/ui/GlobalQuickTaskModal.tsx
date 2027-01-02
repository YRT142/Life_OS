import React, { useState } from 'react';
import { InteractiveModal } from '../motion/InteractiveModal';
import { useLifeOS } from '../../store/LifeOSContext';
import { createId, getTodayKey } from '../../lib/utils';
import type { TaskCategory, TaskPriority, TimeOfDaySlot } from '../../types/lifeos';

export const GlobalQuickTaskModal: React.FC = () => {
  const { state, dispatch, quickTaskModalOpen, setQuickTaskModalOpen, showToast, triggerXpPopup } =
    useLifeOS();

  const [title, setTitle] = useState('');
  const [slot, setSlot] = useState<TimeOfDaySlot>('morning');
  const [category, setCategory] = useState<TaskCategory>('deep');
  const [priority, setPriority] = useState<TaskPriority>('medium');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const todayKey = getTodayKey();
    dispatch({
      type: 'ADD_TASK',
      task: {
        id: createId('t'),
        ...(state.activeView === 'today' ? { creationXp: 1 as const } : {}),
        text: title.trim(),
        done: false,
        status: 'todo',
        priority,
        quadrant: priority === 'urgent' || priority === 'high' ? 'q1_do' : 'q2_schedule',
        drip: 'invest',
        category,
        scheduledDate: todayKey,
        timeOfDay: slot,
        tags: [],
        subtasks: [],
        createdAt: new Date().toISOString(),
      },
    });
    if (state.activeView !== 'today') {
      triggerXpPopup('Task Added');
      showToast(`Added "${title.trim()}" to ${slot}`, 'success');
    }
    setTitle('');
    setQuickTaskModalOpen(false);
  };

  return (
    <InteractiveModal
      open={quickTaskModalOpen}
      onOpenChange={setQuickTaskModalOpen}
      title="New Task"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs text-zinc-400 mb-1">Task Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Finish product landing copy"
            className="min-h-[44px] w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/60"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Time Slot</label>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value as TimeOfDaySlot)}
              className="min-h-[44px] w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-2 py-2 text-xs text-white"
            >
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TaskCategory)}
              className="min-h-[44px] w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-2 py-2 text-xs text-white"
            >
              <option value="deep">Deep Work</option>
              <option value="health">Health</option>
              <option value="personal">Personal</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="min-h-[44px] w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-2 py-2 text-xs text-white"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>

        <button type="submit" className="obsidian-btn-primary w-full min-h-[44px] text-sm cursor-pointer">
          Add Task
        </button>
      </form>
    </InteractiveModal>
  );
};
