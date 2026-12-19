// Node-only test transport. Never import this module into a client component.
import type {Ask} from './bridge'
export const prompt='你在玩无限注德州扑克，目标是提高虚拟筹码期望。根据自己的牌和公开信息，从 options 选择一项。To 表示本街投入总额。仅返回 {"choice":"选项"}。'
export const provider:Ask=async (v,signal)=>{
  const {LLM_API_ENDPOINT:url,LLM_API_KEY:key,LLM_MODEL:model}=process.env
  if(!url||!model||!key||new URL(url).protocol!=='https:') throw Error('missing server config')
  const response=await fetch(url,{method:'POST',signal,redirect:'error',
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({model,messages:[{role:'system',content:prompt},{role:'user',content:JSON.stringify(v)}],
      response_format:{type:'json_schema',json_schema:{name:'move',strict:true,schema:{
        type:'object',required:['choice'],additionalProperties:false,
        properties:{choice:{type:'string',enum:v.options}}}}}})})
  if(!response.ok) throw Error('HTTP '+response.status)
  const body=await response.json()
  if(body.error||typeof body.choices?.[0]?.message?.content!=='string') throw Error('bad response')
  return JSON.parse(body.choices[0].message.content)
}
