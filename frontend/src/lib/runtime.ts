// 注入到预览 iframe 的运行时：页面切换、点选修改、字幕叠加

export const PREVIEW_RUNTIME = String.raw`
(function(){
  var conf = window.__KM__ || {};
  var pages = document.querySelectorAll('.km-page');
  var narrations = conf.narrations || [];
  var editMode = !!conf.editMode;
  var subStyle = conf.subtitleStyle || {};
  var current = conf.currentPage || 1;

  var sub = document.createElement('div');
  sub.id = 'km-sub';
  document.body.appendChild(sub);
  document.body.style.margin = '0';

  function applySubStyle(){
    sub.style.fontFamily = subStyle.font || 'sans-serif';
    sub.style.color = subStyle.color || '#fff';
    sub.style.fontSize = (subStyle.size || 28) + 'px';
    sub.style.background = subStyle.enabled === false ? 'transparent' : (subStyle.background || 'rgba(0,0,0,0.45)');
    sub.style.padding = '8px 18px';
    sub.style.borderRadius = '10px';
    sub.style.position = 'absolute';
    sub.style.left = '50%';
    sub.style.maxWidth = '78%';
    sub.style.textAlign = 'center';
    sub.style.zIndex = '50';
    sub.style.pointerEvents = 'none';
    sub.style.lineHeight = '1.4';
    sub.style.transition = 'opacity .2s';
    var pos = subStyle.position || 'bottom';
    if (pos === 'top') { sub.style.top = '40px'; sub.style.bottom = ''; sub.style.transform = 'translateX(-50%)'; }
    else if (pos === 'center') { sub.style.top = '50%'; sub.style.bottom = ''; sub.style.transform = 'translate(-50%,-50%)'; }
    else { sub.style.top = ''; sub.style.bottom = '40px'; sub.style.transform = 'translateX(-50%)'; }
    sub.style.display = (subStyle.enabled === false) ? 'none' : 'block';
  }
  applySubStyle();

  function show(n){
    current = n;
    pages.forEach(function(p){ p.classList.toggle('km-active', parseInt(p.getAttribute('data-index'),10)===n); });
    var active = document.querySelector('.km-page.km-active');
    if (active) { void active.offsetWidth; }
    sub.textContent = narrations[n-1] || '';
  }
  show(current);

  function buildSelector(el){
    var parts = []; var node = el;
    while (node && node !== document.body) {
      if (node.classList && node.classList.contains('km-page')) {
        parts.unshift('section.km-page[data-index="' + node.getAttribute('data-index') + '"]');
        break;
      }
      var tag = node.tagName.toLowerCase();
      var parent = node.parentNode;
      if (parent) {
        var sibs = Array.prototype.filter.call(parent.children, function(c){ return c.tagName === node.tagName; });
        if (sibs.length > 1) { tag += ':nth-of-type(' + (sibs.indexOf(node)+1) + ')'; }
      }
      if (node.id) { tag = '#' + node.id; parts.unshift(tag); break; }
      parts.unshift(tag);
      node = parent;
    }
    return parts.join(' > ');
  }

  document.addEventListener('click', function(e){
    if (!editMode) return;
    e.preventDefault(); e.stopPropagation();
    var el = e.target;
    var page = el.closest ? el.closest('.km-page') : null;
    var idx = page ? parseInt(page.getAttribute('data-index'),10) : current;
    parent.postMessage({ source:'km', type:'elementClicked', selector: buildSelector(el), text: (el.innerText||'').trim().slice(0,200), index: idx }, '*');
  }, true);

  window.addEventListener('message', function(e){
    var d = e.data || {};
    if (d.source !== 'km-parent') return;
    if (d.type === 'goto') { show(d.index); }
    else if (d.type === 'setEditMode') { editMode = !!d.on; document.body.style.cursor = editMode ? 'pointer' : ''; }
    else if (d.type === 'setSubtitle') { subStyle = d.style || subStyle; applySubStyle(); }
    else if (d.type === 'setNarrations') { narrations = d.narrations || narrations; sub.textContent = narrations[current-1] || ''; }
  });
})();
`

export function composePreviewHtml(rawHtml: string, config: unknown): string {
  const inject = `<script>window.__KM__=${JSON.stringify(config)}</script><script>${PREVIEW_RUNTIME}</script>`
  if (/<\/body>/i.test(rawHtml)) {
    return rawHtml.replace(/<\/body>/i, `${inject}</body>`)
  }
  return rawHtml + inject
}
