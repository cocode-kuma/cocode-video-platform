import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ShotTimeline from './ShotTimeline'
import type { DirectorDocument } from '../director/types'

const doc = {
  version: 2,
  meta: { title:'x',topic:'x',aspect:'16:9',fps:30,width:1920,height:1080,durationSec:5,language:'zh-CN' },
  visualIdentity: { name:'x',stylePrompt:'x',colors:{background:'#000000',surface:'#111111',foreground:'#FFFFFF',muted:'#BBBBBB',accent:'#FF6600'},typography:{display:'A',body:'B',data:'C'},compositionRules:[],motionLanguage:[],avoid:[] },
  story: [],
  scenes: [{ id:'s1',order:1,title:'Hook',purpose:'',visualObjective:'',startSec:0,durationSec:5,targets:[],narration:[],captions:[],shots:[
    {id:'sh1',order:1,type:'establishing',startSec:0,durationSec:2,framing:'wide',primaryFocusId:'t1',camera:{kind:'static',intensity:0,moveDurationSec:0,easing:'none'},emphasis:'contrast',pace:'measured',holdSec:1,narrationCueIds:[],transitionToNext:'continuous_move'},
    {id:'sh2',order:2,type:'push_in',startSec:2,durationSec:3,framing:'close',primaryFocusId:'t2',camera:{kind:'push',intensity:.3,moveDurationSec:.7,easing:'power3.inOut'},emphasis:'contrast',pace:'measured',holdSec:2,narrationCueIds:[],transitionToNext:'continuous_move'},
  ],transitionOut:{type:'color_dip',durationSec:.5,direction:'out',easing:'sine.inOut'}}],
  audioPlan:{voice:'x',speed:1,narrationGain:1,music:{enabled:false,volume:.1,duckUnderNarration:true},captionStyle:{enabled:true,font:'identity',color:'#FFFFFF',size:38,position:'bottom',background:'rgba(0,0,0,0.72)',dual:false},watermark:true},
} as unknown as DirectorDocument

describe('ShotTimeline',()=>{it('renders semantic shots and selects one',()=>{const pick=vi.fn();render(<ShotTimeline document={doc} sceneId="s1" shotId="sh1" onSelect={pick}/>);screen.getByText('推近重点').click();expect(pick).toHaveBeenCalledWith('s1','sh2')})})
