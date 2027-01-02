import type { MuscleGroup } from '../../types/lifeos';

// One side of the body, in a 340 × 800 coordinate system. Two cubic boundaries
// describe each fascicle bundle. Interpolating between them fans out the fibres.
type Curve = [number,number,number,number,number,number,number,number];
export interface Bundle {zone?: MuscleGroup; a:Curve; b:Curve}
const strand = (zone:MuscleGroup|undefined,a:Curve,b:Curve):Bundle=>({zone,a,b});
const tendon = (a:Curve,b:Curve)=>strand(undefined,a,b);

export function bundles(female:boolean,rear:boolean) {
  const shoulder=female?75:91;
  const waist=female?49:59;
  const hip=female?83:72;
  const neck=[
    tendon([19,76,18,112,14,120,5,140],[23,76,24,113,27,112,12,139]),
    strand(rear?'back':undefined,[23,94,31,112,55,115,shoulder,125],
      [23,94,22,127,20,121,8,140]),
  ];
  const arms=[
    strand('shoulders',[shoulder-22,126,shoulder+13,116,shoulder+28,148,shoulder+19,200],
      [shoulder-22,126,shoulder-6,140,shoulder-20,169,shoulder+19,200]),
    strand('shoulders',[shoulder-13,128,shoulder+15,127,shoulder+17,145,shoulder+17,194],
      [shoulder-13,128,shoulder+13,137,shoulder+3,165,shoulder+17,194]),
    strand(rear?'biceps':'triceps',[shoulder+18,186,shoulder+29,204,shoulder+28,238,115,270],
      [shoulder+15,181,shoulder+2,212,shoulder+10,235,110,270]),
    strand(rear?'triceps':'biceps',[shoulder-9,166,shoulder+16,188,shoulder+23,225,105,270],
      [shoulder-9,166,shoulder-22,219,shoulder-1,244,105,270]),
    strand(rear?'triceps':'biceps',[shoulder-10,180,shoulder+9,207,shoulder+1,231,102,258],
      [shoulder-10,180,shoulder-18,222,shoulder-4,241,102,258]),
    tendon([shoulder-12,206,shoulder+1,247,93,243,102,277],
      [shoulder-14,202,shoulder-10,245,88,259,96,282]),
    strand('forearms',[113,245,139,279,124,296,144,362],
      [106,254,100,295,118,314,140,366]),
    strand('forearms',[117,268,122,294,132,321,137,368],
      [96,264,86,302,119,331,128,371]),
    tendon([98,272,100,320,125,337,127,373],[92,273,88,308,118,351,123,375]),
    tendon([104,277,125,308,121,344,134,372],[103,280,116,309,123,356,131,372]),
  ];
  const legs=[
    strand(rear?'hamstrings':'quads',[hip-5,361,hip+13,436,77,508,60,567],
      [hip-8,358,hip-16,429,44,530,58,567]),
    strand(rear?'hamstrings':'quads',[10,384,42,440,22,493,32,551],
      [4,401,0,458,15,505,25,551]),
    strand(rear?'hamstrings':'quads',[hip-11,372,85,439,55,503,53,552],
      [hip-18,370,30,432,32,518,40,551]),
    strand(rear?'hamstrings':'quads',[hip-26,381,49,443,37,489,36,547],
      [14,392,4,445,25,500,31,548]),
    strand(rear?'hamstrings':'quads',[hip-29,385,63,435,48,492,43,537],
      [hip-32,385,30,428,40,504,43,537]),
    tendon([hip-16,361,43,422,29,515,25,542],[hip-21,363,29,444,25,497,24,542]),
    tendon([55,541,72,572,48,595,45,620],[53,561,54,579,42,590,42,615]),
    tendon([29,541,22,580,39,590,40,616],[26,549,14,583,34,594,40,616]),
    strand('calves',[60,573,87,631,54,658,54,731],
      [54,584,31,617,53,670,50,731]),
    strand('calves',[32,579,55,607,40,651,43,701],
      [25,577,0,635,34,652,36,702]),
    tendon([26,637,35,658,39,685,43,742],[25,639,36,692,31,711,36,741]),
    tendon([55,579,48,627,52,687,50,737],[53,589,36,637,50,685,46,737]),
  ];
  if(rear) legs.push(
    strand('calves',[43,582,69,598,72,644,48,667],[42,589,37,612,47,647,48,667]),
    strand('calves',[40,585,47,611,40,646,35,668],[31,583,7,612,25,651,35,668]),
    tendon([47,651,44,703,48,709,46,750],[39,651,36,698,40,713,40,750]),
  );
  else legs.push(
    tendon([29,554,39,547,60,547,57,564],[29,554,23,579,49,592,57,564]),
    tendon([39,585,47,634,46,685,42,731],[37,586,33,638,39,673,42,731]),
  );

  const torso=rear?[
    strand('back',[2,113,21,115,46,123,shoulder-12,129],[2,247,25,199,29,166,shoulder-12,129]),
    strand('back',[shoulder-19,139,74,161,82,195,69,214],[shoulder-19,139,40,159,30,195,8,236]),
    strand('back',[6,245,29,208,58,207,shoulder-13,175],[14,313,38,269,68,262,shoulder-13,175]),
    strand('back',[1,242,24,258,22,308,4,342],[1,220,1,245,6,312,4,342]),
    strand('back',[waist,254,waist-4,311,waist+9,301,hip-6,349],
      [waist,254,37,292,13,311,4,356]),
    strand('glutes',[hip-16,316,hip+7,356,hip+2,383,hip-23,418],
      [hip-16,316,25,321,8,353,3,403]),
    strand('glutes',[hip-8,337,43,333,4,353,3,406],
      [hip-8,337,hip+15,409,52,435,3,406]),
  ]:[
    strand('chest',[3,143,19,136,58,131,shoulder-9,146],
      [4,164,32,147,54,148,shoulder-9,146]),
    strand('chest',[4,154,37,139,63,140,shoulder-8,154],
      female?[6,193,34,225,71,203,shoulder-8,154]:[5,203,40,219,67,197,shoulder-8,154]),
    strand('chest',[4,179,29,166,60,167,shoulder-10,163],
      [7,203,46,221,68,195,shoulder-10,163]),
    strand('core',[waist+10,205,waist,240,waist,266,waist-2,300],
      [waist+6,208,29,252,33,287,waist-2,300]),
    strand('core',[waist-2,286,waist+1,304,57,324,9,375],
      [waist-6,262,26,288,31,339,9,375]),
    tendon([hip-14,313,65,344,40,345,9,387],[hip-14,313,hip+6,359,55,395,9,405]),
    strand('quads',[hip-8,328,hip+6,370,hip+8,389,hip-18,451],
      [hip-8,328,hip-9,373,hip-51,399,hip-18,451]),
  ];
  if(!rear) {
    for(let i=0;i<4;i++) {
      const y=211+i*31, x=(female?27:32)-i*1.4;
      torso.push(strand('core',[3,y,x-9,y-11,x+5,y-6,x,y+14],
        [2,y+24,x-9,y+21,x-2,y+32,x,y+14]));
      const sy=187+i*16;
      torso.push(strand('core',[waist+15-i*3,sy,waist+12,sy+16,45,sy+25,35,sy+26],
        [waist+15-i*3,sy+7,waist+4,sy+33,45,sy+30,35,sy+34]));
    }
    torso.push(strand('core',[2,332,8,324,17,333,26,330],[2,376,7,370,17,349,26,330]));
  }
  return [...neck,...legs,...torso,...arms];
}

function curve([x,y,a,b,c,d,u,v]:Curve) {
  return 'M'+x+' '+y+'C'+[a,b,c,d,u,v].join(' ');
}

export function paths({a,b}:Bundle) {
  const outline=curve(a)+'L'+b[6]+' '+b[7]+'C'+[b[4],b[5],b[2],b[3],b[0],b[1]].join(' ')+'Z';
  const fibers=Array.from({length:12},(_,i)=>{
    const t=(i+1)/13;
    return curve(a.map((v,k)=>Math.round((v*(1-t)+b[k]*t)*10)/10) as Curve);
  }).join('');
  return {outline,fibers};
}
