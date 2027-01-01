import { useState } from 'react';
import { useLifeOS } from '../../store/LifeOSContext';
import { HabitGarden } from '../../features/rhythm/HabitGarden';
import { SleepPanel } from '../../features/health/SleepPanel';
import { WaterPanel } from '../../features/health/WaterPanel';
import { getWeekdayIndex } from '../../utils/dailyRollover';
import { RevealSection } from '../motion/RevealSection';

export function WorkspaceRhythm({ health = false }: { health?: boolean }) {
  const { state, dispatch } = useLifeOS();
  const { today, profile, dailyLogs } = state;
  const { targets } = profile;
  const [selected, setSelected] = useState<string>();
  const date = selected && dailyLogs[selected] ? selected : today.dateKey;
  const archived = Object.keys(dailyLogs).filter(key => key < today.dateKey).sort().reverse();
  const slot = today.sleep.days[getWeekdayIndex(today.dateKey)];
  const hours = date === today.dateKey
    ? today.dailySleepHrs ?? (slot > 0 ? slot : null)
    : dailyLogs[date].sleepHrs;

  return <>
    {!health && <RevealSection className="min-w-0 xl:col-span-6">
      <HabitGarden mode="app" plants={today.habits} today={today.dateKey}
        atmosphere={{ theme: profile.theme ?? 'obsidian', skyMode: today.skyMode ?? 'auto' }}
        onAtmosphereChange={next => dispatch({ type: 'SET_ATMOSPHERE', ...next })}
        onCheck={check => dispatch({ type: 'CHECK_HABIT', ...check })}/>
    </RevealSection>}
    <RevealSection className={health ? 'min-w-0 lg:col-span-4' : 'min-w-0 xl:col-span-3'}>
      <WaterPanel mode="app" water={today.water} waterHistory={today.waterHistory}
        goal={targets.water} waterMlPerGlass={targets.waterMlPerGlass} dispatch={dispatch}/>
    </RevealSection>
    <RevealSection className={health ? 'min-w-0 lg:col-span-4' : 'min-w-0 xl:col-span-3'}>
      <SleepPanel mode="app" date={date} hours={hours} goal={targets.sleep}
        onChange={(key, value) => dispatch({ type: 'LOG_SLEEP', date: key, hours: value })}/>
      {archived.length > 0 && <select className="sleep-date" aria-label="Sleep log date"
        value={date} onChange={event => setSelected(event.target.value === today.dateKey ? undefined : event.target.value)}>
        <option value={today.dateKey}>Today</option>
        {archived.map(key => <option key={key} value={key}>{key}</option>)}
      </select>}
    </RevealSection>
  </>;
}
