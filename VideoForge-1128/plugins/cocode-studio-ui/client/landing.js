const stage=document.querySelector('.stage'),dialog=document.querySelector('dialog'),player=dialog.querySelector('video')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
function pauseGallery(){for(const el of clips)el.firstChild.pause()}
const visible=new IntersectionObserver(entries=>{
  for(const entry of entries)if(!entry.isIntersecting)entry.target.pause()
})
const names=['产品 · 耳机','品牌 · 手冲咖啡','科普 · 地球','建筑 · 几何','动效 · 蓝色旋涡','动效 · 暮色流光']
const clips=[4,0,3,1,2,5].map((id,i)=>{
  const button=document.createElement('button')
  button.className='frame'
  button.setAttribute('aria-label','播放'+names[id])
  const src='/reel'+id
  button.innerHTML='<video muted loop playsinline preload="none" poster="'+src+'.jpg" src="'+src+'.mp4"></video><span>▶</span>'
  const video=button.firstChild
  visible.observe(video)
  button.onpointerenter=e=>{
    if(e.pointerType==='mouse'&&!reduce.matches)video.play().catch(()=>{})
  }
  button.onpointerleave=()=>video.pause()
  button.onclick=()=>{
    pauseGallery()
    dialog.querySelector('p').hidden=true
    player.src=video.src
    dialog.setAttribute('aria-label',names[id])
    dialog.showModal()
    player.play().catch(()=>{})
  }
  stage.append(button)
  return button
})
dialog.querySelector('button').onclick=()=>dialog.close()
dialog.onclose=()=>player.pause()
player.onerror=()=>{dialog.querySelector('p').hidden=false}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pauseGallery();player.pause()}
})
reduce.addEventListener('change',pauseGallery)
let x=0,y=0,pending=false
function paint(){
  pending=false
  const w=stage.clientWidth,h=stage.clientHeight,small=w<760
  const t=Math.min(1,Math.max(0,scrollY/Math.max(1,stage.parentElement.offsetHeight-h)))
  const progress=reduce.matches?0:t*t*(3-2*t)
  const layout=small?
    [[9,19,25,-10],[46,21,36,4],[88,18,29,10],[12,78,31,-8],[54,79,37,6],[92,76,23,-6]]:
    [[22,22,14,-10],[9,49,22,-6],[24,79,18,8],[77,22,17,8],[92,50,23,6],[76,79,15,-9]]
  const mix=(a,b)=>a+(b-a)*progress
  const unit=Math.min(w,h*1.9)
  stage.querySelector('.intro').style.opacity=1-Math.min(1,progress*2)
  stage.querySelector('.intro').inert=progress>.5
  stage.querySelector('.scroll').style.opacity=1-progress
  stage.querySelector('.scroll').inert=progress>.95
  clips.forEach((el,i)=>{
    const [a,b,size,r]=layout[i],depth=reduce.matches?0:r*1.5
    const cols=small?3:6
    const left=mix(a*w/100+x*depth,w*(.05+.9*((i%cols)+.5)/cols))
    const top=mix(b*h/100+y*depth,h*.60+(small?(i<3?-1:1)*w*.09:0))
    el.style.width=mix(unit*size/100,w*.86/cols)+'px'
    el.style.transform='translate3d('+left+'px,'+top+'px,0) translate(-50%,-50%) rotate('+mix(r,0)+'deg)'
  })
}
function schedule(){if(!pending){pending=true;requestAnimationFrame(paint)}}
window.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||reduce.matches||dialog.open)return
  x=e.clientX/innerWidth-.5;y=e.clientY/innerHeight-.5;schedule()
})
window.addEventListener('scroll',schedule)
window.addEventListener('resize',schedule)
reduce.addEventListener('change',schedule)
paint()

document.querySelector('.intro .cta').addEventListener('click',event=>{
  if(reduce.matches||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return
  event.preventDefault()
  const href=event.currentTarget.href
  const exit=clips.map(el=>el.animate([
    {transform:getComputedStyle(el).transform,opacity:1},
    {transform:'translate(50vw,50svh) translate(-50%,-50%) scale(.2)',opacity:0}
  ],{duration:320,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'}))
  window.addEventListener('pageshow',()=>exit.forEach(a=>a.cancel()),{once:true})
  Promise.allSettled(exit.map(a=>a.finished)).then(()=>location.assign(href))
})
