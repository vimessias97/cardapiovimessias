const TMDB_API='https://api.themoviedb.org/3';
const TMDB_IMAGE='https://image.tmdb.org/t/p/w500';
const MANUAL_PATREON_LINKS=[
  {title:'Em Ritmo de Fuga',aliases:['Baby Driver'],url:'https://www.patreon.com/vimessias/posts/filme-baby-174481868'}
];

function json(data,status=200){
  return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=180'}});
}

function normalizeTitle(value){
  return String(value||'').replace(/^\s*(?:filme|série|serie|anime|reality|show|documentário|documentario)\s*:\s*/i,'').replace(/\((?:\s*\d{4}\s*|[^)]*(?:\d+\s*[ªº]?\s*(?:temp|temporada)|s\s*\d+\s*(?:e|ep)\s*\d+)[^)]*)\)/gi,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g,' ').trim();
}

function decodeHtml(value){
  return value.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
}

function safePatreonUrl(value){
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&['www.patreon.com','patreon.com'].includes(url.hostname)&&/\/posts\//.test(url.pathname)?url.href:null;
  }catch{return null;}
}

async function tmdb(path,token){
  const response=await fetch(`${TMDB_API}${path}`,{headers:{Authorization:`Bearer ${token}`,accept:'application/json'}});
  if(!response.ok) throw new Error(response.status===401?'A chave do TMDB não foi aceita. Confira o segredo configurado no Cloudflare.':'O TMDB não respondeu à consulta. Tente novamente.');
  return response.json();
}

async function getPatreonPosts(){
  try{
    const response=await fetch('https://www.patreon.com/cw/vimessias/sitemap',{headers:{accept:'text/html','user-agent':'ViMessiasPlayCatalog/1.0'}});
    if(!response.ok)return [];
    const html=await response.text();
    const posts=[];
    const pattern=/<a\b[^>]*href=["']([^"']*\/vimessias\/posts\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    for(const match of html.matchAll(pattern)){
      const url=safePatreonUrl(new URL(match[1],'https://www.patreon.com').href);
      const title=decodeHtml(match[2]);
      if(url&&title)posts.push({title,url});
    }
    return posts;
  }catch{return [];}
}

function matchPatreon(item,posts){
  const keys=[item.title,item.originalTitle].map(normalizeTitle).filter(Boolean);
  const matches=posts.filter(post=>[...(post.aliases||[]),post.title].some(title=>keys.includes(normalizeTitle(title))));
  const urls=[...new Set(matches.map(post=>post.url))];
  return urls.length===1?urls[0]:null;
}

async function onRequestGet({request,env}){
  const url=new URL(request.url);
  const query=(url.searchParams.get('q')||'').trim().slice(0,100);
  if(query.length<2)return json({error:'Digite pelo menos 2 letras para pesquisar.'},400);
  const token=env.TMDB_API_READ_ACCESS_TOKEN;
  if(!token)return json({error:'Configure o segredo TMDB_API_READ_ACCESS_TOKEN no Cloudflare Pages.'},503);
  const page=Number(url.searchParams.get('page')||1);
  const offset=Number(url.searchParams.get('offset')||0);
  if(!Number.isSafeInteger(page)||page<1||page>500||!Number.isSafeInteger(offset)||offset<0||offset>20)return json({error:'Cursor de busca inválido.'},400);
  try{
    const search=await tmdb(`/search/multi?query=${encodeURIComponent(query)}&language=pt-BR&include_adult=false&page=${page}`,token);
    const hits=(search.results||[]).filter(item=>['movie','tv'].includes(item.media_type));
    const selected=hits.slice(offset,offset+6);
    const nextCursor=offset+selected.length<hits.length?{page,offset:offset+selected.length}:page<Math.min(Number(search.total_pages)||1,500)?{page:page+1,offset:0}:null;
    const items=await Promise.all(selected.map(async hit=>{
      const type=hit.media_type;
      const detail=await tmdb(`/${type}/${hit.id}?language=pt-BR`,token);
      const isMovie=type==='movie';
      const episodeMinutes=Array.isArray(detail.episode_run_time)&&detail.episode_run_time.length?Math.round(detail.episode_run_time.reduce((sum,value)=>sum+Number(value||0),0)/detail.episode_run_time.length):0;
      const episodeCount=Number(detail.number_of_episodes)||0;
      const durationMinutes=isMovie?Number(detail.runtime)||0:episodeMinutes&&episodeCount?episodeMinutes*episodeCount:0;
      const durationLabel=isMovie?(durationMinutes?`${durationMinutes} min`:''):`${Number(detail.number_of_seasons)||'—'} temporada(s) · ${episodeCount||'—'} episódios${durationMinutes?` · aprox. ${durationMinutes} min no total`:''}`;
      return {
        id:hit.id,
        mediaType:type,
        title:detail.title||detail.name||hit.title||hit.name||'Título sem nome',
        originalTitle:detail.original_title||detail.original_name||hit.original_title||hit.original_name||'',
        kind:type==='movie'?'Filme':hit.original_language==='ja'?'Anime / Série':'Série',
        year:String(detail.release_date||detail.first_air_date||hit.release_date||hit.first_air_date||'').slice(0,4),
        durationLabel,
        overview:detail.overview||hit.overview||'',
        posterUrl:(detail.poster_path||hit.poster_path)?`${TMDB_IMAGE}${detail.poster_path||hit.poster_path}`:null
      };
    }));
    const scraped=await getPatreonPosts();
    const posts=[...MANUAL_PATREON_LINKS,...scraped].map(post=>({...post,url:safePatreonUrl(post.url)})).filter(post=>post.url);
    for(const item of items)item.patreonUrl=matchPatreon(item,posts);
    return json({results:items,nextCursor});
  }catch(error){return json({error:error.message||'Não foi possível consultar o catálogo.'},502);}
}

export async function onRequest(context){
  if(context.request.method!=='GET')return json({error:'Método não permitido.'},405);
  return onRequestGet(context);
}
