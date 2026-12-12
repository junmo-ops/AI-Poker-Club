import assert from 'node:assert/strict'
import {createInterface} from 'node:readline/promises'
import {startHand,applyAction,potSize} from './upstream/lib/poker/engine'
import {mulberry32} from './upstream/lib/poker/cards'
import {decideAction} from './upstream/lib/poker/ai/policy'
import {tableAi} from './upstream/lib/poker/ai/tableAi'
import {decide,menu,view,type Ask} from './bridge'
import {provider,prompt} from './provider'
const deal=(stack=1000)=>startHand({seats:['bot','human','bot2'].map((id,i)=>({id,name:id,stack:i?1000:stack})),
  smallBlind:5,bigBlind:10,buttonIndex:0,rng:mulberry32(71)})
const h=deal()
assert.equal(h.players[h.toActIndex].id,'bot')
const ai={tightness:.35,aggression:.5,bluff:.08,iterations:200,skill:.5}
const classic=()=>decideAction(h,tableAi(ai,{ai}),mulberry32(9))
const mode=process.argv[2]??'test'
const run=async(ask:Ask,ms=5000)=>decide(h,ask,()=>h,classic,ms)
async function main(){
 if(mode==='test'){
  const v=view(h)
  assert(!('deck' in v) && !v.players.some(p=>'hole' in p||'name' in p))
  for(const choice of v.options){
    const r=await run(async()=>({choice}))
    assert.equal(r?.source,'model')
    assert.equal(applyAction(h,r!.action).actions.length,1)
  }
  for(const bad of [{choice:'check'},{choice:'betTo20'},{choice:'raiseTo11'},{choice:'call',amount:5},null]){
    const r=await run(async()=>bad)
    assert.equal(r?.source,'fallback')
    applyAction(h,r!.action)
  }
  assert.equal((await run(async()=>{throw Error('offline')}))?.source,'fallback')
  assert.equal((await run(()=>new Promise(()=>{}),20))?.source,'fallback')
  let live=h
  assert.equal(await decide(h,async()=>{live=deal();return {choice:'call'}},()=>live,classic),null)
  const abort=new AbortController()
  const pending=decide(h,()=>new Promise(()=>{}),()=>h,classic,5000,abort.signal)
  abort.abort()
  assert.equal(await pending,null)
  assert.deepEqual([...menu(deal(7)).keys()],['fold','call'])
  assert.equal(applyAction(deal(7),{type:'call'}).players[0].stack,0)
  const bb=applyAction(applyAction(h,{type:'call'}),{type:'call'})
  assert(menu(bb).has('check')&&!menu(bb).has('call'))
  const flop=applyAction(bb,{type:'check'})
  assert(menu(flop).has('betTo10')&&!menu(flop).has('raiseTo10'))
  // No network. Exercise the provider envelope with a synthetic endpoint.
  const original=globalThis.fetch
  Object.assign(process.env,{LLM_API_ENDPOINT:'https://example.invalid/chat',LLM_API_KEY:'fixture',LLM_MODEL:'test'})
  let schemaChecked=false
  try {
    globalThis.fetch=async (_,init)=>{
      const body=JSON.parse(String(init?.body))
      assert.deepEqual(body.response_format.json_schema.schema.properties.choice.enum,v.options)
      assert.deepEqual(JSON.parse(body.messages[1].content),v)
      schemaChecked=true
      return Response.json({choices:[{message:{content:'{"choice":"call"}'}}]})
    }
    assert.deepEqual(await run(provider),{source:'model',action:{type:'call'}})
    assert(schemaChecked)
    for(const response of [Response.json({error:{}}),new Response('busy',{status:429}),
      Response.json({choices:[{message:{content:'invalid'}}]})]){
      globalThis.fetch=async()=>response
      assert.equal((await run(provider))?.source,'fallback')
    }
    globalThis.fetch=async()=>new Response(new ReadableStream({start(){}}))
    assert.equal((await run(provider,25))?.source,'fallback')
  } finally {globalThis.fetch=original}
  console.log('PASS provider schema, 200 error, HTTP 429, bad JSON, stalled body')
  console.log('PASS',v.options,'privacy, menu, fallback, timeout, stale, abort, short stack, check, flop')
  return
 }
 assert(['live','stdin'].includes(mode))
 const reader=mode==='stdin'?createInterface({input:process.stdin,output:process.stdout}):null
 const ask:Ask=reader?async v=>JSON.parse(await reader.question(prompt+'\n'+JSON.stringify(v)+'\n')):provider
 const start=Date.now()
 const r=await run(ask,reader?120000:5000).finally(()=>reader?.close())
 assert(r)
 const next=applyAction(h,r.action)
 assert.equal(next.actions.length,1)
 console.log(JSON.stringify({mode,source:r.source,elapsedMs:Date.now()-start,action:r.action,record:next.actions[0],
   pot:[potSize(h),potSize(next)],stack:[h.players[0].stack,next.players[0].stack],nextSeat:next.toActIndex}))
 if(r.source!=='model') process.exitCode=1
}
main().catch(e=>{console.error(e);process.exitCode=1})
