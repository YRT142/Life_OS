import { useEffect, useMemo, useState } from 'react';
import { CursorSpotlightCard } from '../../components/motion/CursorSpotlightCard';
import { FloatingLayer } from '../../components/motion/FloatingLayer';
import { InteractiveModal } from '../../components/motion/InteractiveModal';
import { TactileButton } from '../../components/motion/TactileButton';
import { getLocalDateKey, shiftDateKey } from '../../utils/dailyRollover';
import { computeHabitMetrics } from '../../utils/progressionEngine';
import { ThemeScope } from '../surface/ThemeScope';
import { SceneFrame } from '../surface/SceneFrame';
import { applyCheck, bloomStage, due, gardenStats, type Atmosphere, type Check, type Plant } from './garden';
import { BloomLayers } from './BloomLayers';
import { GrowthSummary } from './GrowthSummary';
import './garden.css';

type GardenProps = {
  plants: readonly Plant[];
  today: string;
  atmosphere: Atmosphere;
  onAtmosphereChange: (next: Atmosphere) => void;
  onCheck: (check: Check) => void;
  haptic?: boolean;
};
export type HabitGardenProps = ({ mode: 'app' } & GardenProps) |
  { mode: 'preview'; slots?: 3 | 4 | 5; haptic?: boolean };

export function HabitGarden(props: HabitGardenProps) {
  return props.mode === 'preview' ? <Preview {...props}/> : <Garden {...props}/>;
}

function Preview({ slots = 3, haptic }: Extract<HabitGardenProps, { mode: 'preview' }>) {
  const [today, setToday] = useState(() => getLocalDateKey());
  const [atmosphere, setAtmosphere] = useState<Atmosphere>({ theme: 'plum', skyMode: 'golden' });
  const [plants, setPlants] = useState<Plant[]>(() =>
    ['Stretch', 'Read', 'Walk', 'Journal', 'Meditate'].map(name => ({ id: name, name, completedDates: [] })));
  useEffect(() => {
    const refresh = () => setToday(getLocalDateKey());
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return <Garden mode="preview" plants={plants.slice(0, slots)} today={today} haptic={haptic}
    atmosphere={atmosphere} onAtmosphereChange={setAtmosphere}
    onCheck={check => setPlants(current => applyCheck(current, check))}/>;
}

const skies = [['daylight', 'Day'], ['golden', 'Sunset'], ['night', 'Night'],
  ['sunrise', 'Sunrise'], ['auto', 'Auto']] as const;

function Garden({ mode, plants, today, atmosphere, onAtmosphereChange, onCheck, haptic }:
  GardenProps & { mode: 'app' | 'preview' }) {
  const [draft, setDraft] = useState<Atmosphere>();
  const [tree, setTree] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [historyId, setHistoryId] = useState<string>();
  const history = plants.find(p => p.id === historyId);
  const stats = useMemo(() => gardenStats(plants, today), [plants, today]);
  const active = draft ?? atmosphere;
  const visible = expanded ? plants : plants.slice(0, 10);
  return <ThemeScope {...active}>
    <section className="garden" aria-label="Habit garden">
      <SceneFrame>
        <div className="garden-land">
          <FloatingLayer><span className="garden-orb"/></FloatingLayer>
          <div className="garden-row">
            <TactileButton aria-expanded={!!draft} onClick={() => setDraft(draft ? undefined : atmosphere)}>
              Sky &amp; palette
            </TactileButton>
            <TactileButton onClick={() => setTree(true)}>Growth tree</TactileButton>
          </div>
          {draft && <div className="lum-glass garden-picker">
            <div className="garden-row" role="group" aria-label="Sky">
              {skies.map(([skyMode, label]) => <TactileButton key={skyMode}
                aria-pressed={draft.skyMode === skyMode} onClick={() => setDraft({ ...draft, skyMode })}>{label}</TactileButton>)}
            </div>
            <div className="garden-row" role="group" aria-label="Palette">
              {(['plum','obsidian','twilight','dawn'] as const).map(theme =>
                <TactileButton key={theme} aria-pressed={draft.theme === theme}
                  onClick={() => setDraft({ ...draft, theme })}>
                  <span aria-hidden className="lum garden-dot" data-palette={theme}/>{theme}
                </TactileButton>)}
            </div>
            <div className="garden-row">
              <TactileButton onClick={() => setDraft(undefined)}>Cancel</TactileButton>
              <TactileButton onClick={() => { onAtmosphereChange(draft); setDraft(undefined); }}>Apply</TactileButton>
            </div>
          </div>}
          <div className="garden-meadow" aria-hidden>
            {visible.map((plant, index) => <BloomLayers key={plant.id} index={index}
              stage={bloomStage(plant, today)} animate={false}/>)}
          </div>
        </div>
        <CursorSpotlightCard>
          <div className="garden-body">
            <h2>{mode === 'preview' ? 'Try the garden' : 'Today’s garden'}</h2>
            <p role="status">{stats.completed} of {stats.scheduled} due today · {stats.xp} XP</p>
            {!plants.length && <p>Add a habit to plant your first seed.</p>}
            <div className="garden-grid" data-compact={mode === 'preview'}>
              {visible.map((plant, index) => <PlantTile key={plant.id + today} {...{ plant, index, today, onCheck, haptic }}
                history={mode === 'app' ? () => setHistoryId(plant.id) : undefined}/>)}
            </div>
            {plants.length > 10 && <TactileButton aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show first 10' : `Show all ${plants.length}`}
            </TactileButton>}
          </div>
        </CursorSpotlightCard>
      </SceneFrame>
      {tree && <InteractiveModal title="Growth tree" open onOpenChange={setTree}>
        <GrowthSummary stats={stats} today={today}/>
      </InteractiveModal>}
      {mode === 'app' && history && <InteractiveModal title={history.name} open
        onOpenChange={open => { if (!open) setHistoryId(undefined); }}>
        {Array.from({ length: 7 }, (_, i) => {
          const date = shiftDateKey(today, i - 6);
          const done = history.completedDates.includes(date);
          return <p key={date}>{date} · {!due(history,date) ? 'Rest day' : done ? 'Completed' : 'Open'}</p>;
        })}
      </InteractiveModal>}
    </section>
  </ThemeScope>;
}

function PlantTile({ plant, today, index, onCheck, haptic, history }: Pick<GardenProps, 'today' | 'onCheck' | 'haptic'> &
  { plant: Plant; index: number; history?: () => void }) {
  const [requested, setRequested] = useState(false);
  const stage = bloomStage(plant, today);
  const done = stage === 'flower';
  const scheduled = due(plant, today);
  const streak = useMemo(() => computeHabitMetrics({ ...plant, streak: [] }, today).currentStreak, [plant, today]);
  useEffect(() => {
    if (!requested) return;
    const timer = window.setTimeout(() => setRequested(false), done ? 1100 : 3000);
    return () => clearTimeout(timer);
  }, [requested, done]);
  return <div className="plant-tile">
    <TactileButton className="plant-check" haptic={haptic} disabled={!scheduled} aria-pressed={done}
      onClick={() => {
        setRequested(!done);
        onCheck({ id: plant.id, date: today, done: !done });
      }}>
      <BloomLayers key={stage} stage={stage} animate={requested && done} index={index}/>
      <strong>{done ? '✓ ' : ''}{plant.name}</strong>
      <small>{scheduled ? `${streak} day streak` : 'Rest day'}</small>
    </TactileButton>
    {history && <TactileButton aria-label={plant.name + ' history'} onClick={history}>History</TactileButton>}
  </div>;
}
