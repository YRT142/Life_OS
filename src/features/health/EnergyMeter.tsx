import { Bolt } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { soundEffects } from '../audio/engine';

export function EnergyMeter(){
  const {state, dispatch}=useLifeOS();
  const energy=state.today.energyPct ?? 75;
  return <label className="bio-energy"><Bolt size={14}/>Energy
    <input type="range" aria-label="Energy" min="0" max="100" value={energy} aria-valuetext={energy+'%'}
      onChange={e=>dispatch({type:'SET_ENERGY_PCT',energyPct:e.target.valueAsNumber})}
      onPointerUp={()=>soundEffects.playSoftClick()}/><b>{energy}%</b>
  </label>;
}
