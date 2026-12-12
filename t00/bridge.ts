import {legalActions, potSize, presetRaiseTo, type HandState, type Action} from './upstream/lib/poker/engine'

export function menu(h: HandState) {
  const l = legalActions(h)
  if (!l || h.variant !== 'holdem' || h.mystery) throw Error('unsupported')
  const options = new Map<string, Action>()
  if (l.canFold) options.set('fold',{type:'fold'})
  if (l.canCheck) options.set('check',{type:'check'})
  if (l.canCall) options.set('call',{type:'call'})
  if (l.canBet || l.canRaise) {
    const type = l.canBet ? 'bet' : 'raise'
    for (const amount of [l.minRaiseTo,presetRaiseTo(h,l,.5),presetRaiseTo(h,l,1),l.maxRaiseTo])
      options.set(type+'To'+amount,{type,amount})
  }
  return options
}

export function view(h: HandState) {
  const actor = h.players[h.toActIndex]
  const seat = (id:string) => h.players.findIndex(p=>p.id===id)
  return {street:h.street, actor:h.toActIndex, button:h.buttonIndex, bigBlind:h.bigBlind,
    hole:actor.hole, board:h.community, pot:potSize(h), callCost:legalActions(h)!.callAmount,
    players:h.players.map(({stack,status,committedThisStreet})=>({stack,status,committedThisStreet})),
    history:(h.actions??[]).slice(-16).map(({playerId,street,type,to})=>({seat:seat(playerId),street,type,to})),
    options:[...menu(h).keys()]}
}

export type Ask = (v:ReturnType<typeof view>, signal:AbortSignal)=>Promise<unknown>
export async function decide(h:HandState, ask:Ask, current:()=>HandState|null,
  fallback:()=>Action, ms=5000, cancel?:AbortSignal) {
  const controller=new AbortController()
  const signal=cancel ? AbortSignal.any([cancel,controller.signal]) : controller.signal
  const timer=setTimeout(()=>controller.abort(),ms)
  const valid=()=>!cancel?.aborted && current()===h
  try {
    if(!valid()) return null
    const reply=await Promise.race([ask(view(h),signal),new Promise<never>((_,reject)=>{
      signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true})
    })])
    if(!valid()) return null
    if(!reply || typeof reply!=='object' || Object.keys(reply).length!==1 ||
      !('choice' in reply) || typeof reply.choice!=='string') throw Error('invalid')
    const action=menu(h).get(reply.choice)
    if(!action) throw Error('illegal')
    return {source:'model',action}
  } catch {
    return valid()?{source:'fallback',action:fallback()}:null
  } finally {clearTimeout(timer);controller.abort()}
}
