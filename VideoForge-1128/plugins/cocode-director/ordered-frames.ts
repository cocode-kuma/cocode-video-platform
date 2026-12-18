/** Bound buffered PNGs to one per worker, including out-of-order completion. */
export async function orderedFrames(count:number,workers:number,signal:AbortSignal,
  capture:(frame:number,worker:number)=>Promise<Buffer>,write:(frame:number,png:Buffer)=>Promise<void>){
  if(!Number.isSafeInteger(workers)||workers<1)throw new RangeError('Invalid worker count')
  if(!Number.isSafeInteger(count)||count<0)throw new RangeError('Invalid frame count')
  signal.throwIfAborted()
  const start=async(frame:number)=>{
    try{return {ok:true as const,png:await capture(frame,frame%workers)}}
    catch(error){return {ok:false as const,error}}
  }
  const pending=Array.from({length:Math.min(count,workers)},(_,i)=>start(i))
  try{
    for(let i=0;i<count;i++){
      const slot=i%workers
      const result=await pending[slot]
      signal.throwIfAborted()
      if(!result.ok)throw result.error
      await write(i,result.png)
      signal.throwIfAborted()
      if(i+workers<count)pending[slot]=start(i+workers)
    }
  }finally{
    await Promise.all(pending)
  }
}
