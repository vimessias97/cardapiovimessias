const form=document.querySelector('#search-form');
const input=document.querySelector('#query');
const feedback=document.querySelector('#feedback');
const results=document.querySelector('#results');
const moreButton=document.querySelector('#more');
let debounceTimer;
let requestNumber=0;
let cursor=null;
let activeQuery='';

function escapeHtml(value=''){
  return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}

function render(items,append=false){
  if(!append) results.innerHTML='';
  results.insertAdjacentHTML('beforeend',items.map(item=>{
    const meta=[item.year,item.durationLabel].filter(Boolean).map(escapeHtml).join(' · ')||'Ano não informado';
    const image=item.posterUrl?`<img class="poster" src="${escapeHtml(item.posterUrl)}" alt="Pôster de ${escapeHtml(item.title)}" loading="lazy">`:'<div class="poster poster-placeholder" aria-hidden="true">✦</div>';
    const link=item.patreonUrl?`<a class="action" href="${escapeHtml(item.patreonUrl)}" target="_blank" rel="noopener noreferrer">React disponível no Patreon ↗</a>`:'<span class="not-on-patreon">React ainda não encontrado no Patreon</span>';
    return `<article class="result">${image}<div class="result-copy"><span class="type">${escapeHtml(item.kind)}</span><h2>${escapeHtml(item.title)}</h2><p class="meta">${meta}</p><p class="synopsis">${escapeHtml(item.overview||'Sinopse não informada.')}</p></div>${link}</article>`;
  }).join(''));
}

async function search(query,{append=false}={}){
  const id=++requestNumber;
  activeQuery=query;
  if(!append){cursor=null;results.innerHTML='';moreButton.hidden=true;}
  feedback.textContent=append?'Buscando mais títulos…':'Buscando no catálogo…';
  const params=new URLSearchParams({q:query});
  if(append&&cursor){params.set('page',String(cursor.page));params.set('offset',String(cursor.offset));}
  try{
    const response=await fetch(`/api/catalog?${params}`);
    const data=await response.json();
    if(!response.ok) throw new Error(data.error||'Não foi possível consultar o catálogo.');
    if(id!==requestNumber)return;
    render(data.results||[],append);
    cursor=data.nextCursor||null;
    moreButton.hidden=!cursor;
    feedback.textContent=data.results?.length?'Selecione o react disponível para abrir o Patreon.':'Nenhum título encontrado. Tente outro nome.';
  }catch(error){
    if(id!==requestNumber)return;
    feedback.textContent=error.message||'Falha ao consultar. Tente novamente.';
    moreButton.hidden=true;
  }
}

form.addEventListener('submit',event=>{
  event.preventDefault();
  const query=input.value.trim();
  if(query.length<2){feedback.textContent='Digite pelo menos 2 letras para pesquisar.';return;}
  clearTimeout(debounceTimer);
  search(query);
});

input.addEventListener('input',()=>{
  clearTimeout(debounceTimer);
  const query=input.value.trim();
  if(query.length<2){requestNumber++;results.innerHTML='';moreButton.hidden=true;feedback.textContent='Digite pelo menos 2 letras para pesquisar.';return;}
  debounceTimer=setTimeout(()=>search(query),450);
});

moreButton.addEventListener('click',()=>{
  if(cursor&&activeQuery) search(activeQuery,{append:true});
});
