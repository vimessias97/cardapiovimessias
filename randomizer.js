const randomPage = document.querySelector('#sorteador');
const homePage = document.querySelector('#inicio');
const randomizeButton = document.querySelector('#randomizeButton');
const randomFeedback = document.querySelector('#randomizerFeedback');
const randomResult = document.querySelector('#randomResult');
const suggestionsPage = document.querySelector('#sugestoes');
const promotionsPage = document.querySelector('#promocoes');
const shopPage = document.querySelector('#lojinha');
const profileFavoritesPage = document.querySelector('#favoritos');
const profileRedemptionsPage = document.querySelector('#resgatados');
const adminPage = document.querySelector('#admin');
const communityRankingPage = document.querySelector('#ranking');
const communityRatedPage = document.querySelector('#avaliacoes');
const allRecentRedemptionsPage = document.querySelector('#resgates-recentes');
const randomTypeButtons = [...document.querySelectorAll('.random-type')];
const genreOptions = document.querySelector('#genreOptions');
const pageButtons = [...document.querySelectorAll('[data-page]')];
const randomApiBases = location.protocol === 'file:' ? ['http://localhost:3002','http://localhost:3000'] : [''];
let selectedType = 'movie';
let selectedGenre = 'all';
let genreRequestId = 0;
let genresLoaded = false;

function randomSafe(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function randomMoney(minutes) {
  const value = Math.ceil(Number(minutes) / 30) * 5;
  return value.toLocaleString('pt-BR', {style:'currency',currency:'BRL'});
}

async function fetchRandomApi(path) {
  let lastError;
  for (let index = 0; index < randomApiBases.length; index++) {
    try {
      const response = await fetch(`${randomApiBases[index]}${path}`);
      if (response.status === 404 && index < randomApiBases.length - 1) continue;
      return response;
    } catch (error) { lastError = error; }
  }
  throw lastError || new Error('Não foi possível conectar ao servidor local.');
}

function showPage(view, link = null, updateHistory = true, profileId = '', listId = '', rankingCategory = '') {
  if (!['home','sorteador','sugestoes','promocoes','lojinha','favoritos','resgatados','admin','ranking','avaliacoes','redemptions-all'].includes(view)) return;
  homePage.classList.toggle('hidden', view !== 'home');
  randomPage.classList.toggle('hidden', view !== 'sorteador');
  suggestionsPage.classList.toggle('hidden', view !== 'sugestoes');
  promotionsPage.classList.toggle('hidden', view !== 'promocoes');
  shopPage.classList.toggle('hidden', view !== 'lojinha');
  profileFavoritesPage.classList.toggle('hidden', view !== 'favoritos');
  profileRedemptionsPage.classList.toggle('hidden', view !== 'resgatados');
  adminPage.classList.toggle('hidden', view !== 'admin');
  communityRankingPage.classList.toggle('hidden', view !== 'ranking');
  communityRatedPage?.classList.toggle('hidden', view !== 'avaliacoes');
  allRecentRedemptionsPage?.classList.toggle('hidden',view !== 'redemptions-all');
  pageButtons.forEach(item => item.classList.toggle('selected', item === link || (!link && item.dataset.page === view)));
  if (updateHistory) {
    const target = view === 'home' ? 'inicio' : view === 'ranking' ? `ranking/${encodeURIComponent(rankingCategory || 'vicoins')}` : view === 'redemptions-all' ? 'resgates-recentes' : view;
    history.replaceState(null, '', `#${target}`);
  }
  if (view === 'sugestoes') window.CardapioFavorites?.refresh();
  if (view === 'favoritos') window.CardapioUserProfile?.loadFavorites();
  if (view === 'resgatados') window.CardapioUserProfile?.loadRedemptions();
  if (view === 'admin') window.CardapioAdminRedemptions?.load();
  if (view === 'admin') window.CardapioAdminVicoins?.load();
  if (view === 'admin') window.CardapioAdminGameKeys?.load();
  if (view === 'lojinha') window.CardapioVicoinsShop?.load();
  if (view === 'sorteador' && !genresLoaded) { genresLoaded = true; loadGenres(); }
  if (view === 'ranking') window.CardapioCommunityRankings?.show(rankingCategory || 'vicoins');
  if (view === 'avaliacoes') window.CardapioRatings?.showAll();
  if (view === 'redemptions-all') window.CardapioRecentRedemptions?.loadAll();
  window.scrollTo({top:0,behavior:'smooth'});
}
window.CardapioNavigation = {showPage};

pageButtons.forEach(link => link.addEventListener('click', event => {
  const view = link.dataset.page;
  if (!['home','sorteador','sugestoes','promocoes','lojinha','favoritos','resgatados','admin'].includes(view)) return;
  event.preventDefault();
  if (['favoritos','resgatados'].includes(view) && !window.CardapioAuth?.requireLogin()) return;
  if (view === 'admin' && !window.CardapioAuth?.isAdmin()) {
    window.CardapioAuth?.requireLogin('O painel administrativo é exclusivo da conta administradora.');
    return;
  }
  showPage(view,link);
}));

document.addEventListener('click',event => {
  if (event.target.closest('[data-all-recent-redemptions]')) { event.preventDefault(); showPage('redemptions-all'); return; }
  if (event.target.closest('[data-all-ratings]')) {
    event.preventDefault();
    showPage('avaliacoes');
    return;
  }
  if (event.target.closest('[data-rated-back]')) { showPage('home'); return; }
  const categoryLink = event.target.closest('[data-ranking-category]');
  if (categoryLink) {
    event.preventDefault();
    showPage('ranking',null,true,'','',categoryLink.dataset.rankingCategory);
    return;
  }
  if (event.target.closest('[data-ranking-back]')) { showPage('home'); }
});

randomTypeButtons.forEach(button => button.addEventListener('click', () => {
  selectedType = button.dataset.type;
  selectedGenre = 'all';
  randomTypeButtons.forEach(item => {
    const active = item === button;
    item.classList.toggle('active', active);
    item.setAttribute('aria-pressed', String(active));
  });
  loadGenres();
}));

async function loadGenres() {
  const thisRequest = ++genreRequestId;
  genreOptions.innerHTML = '<span class="genre-loading">Carregando gêneros…</span>';
  try {
    const response = await fetchRandomApi(`/api/catalog/genres?type=${selectedType}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Não foi possível carregar os gêneros.');
    if (thisRequest === genreRequestId) renderGenres(data.genres || []);
  } catch {
    if (thisRequest === genreRequestId) renderGenres([], 'Gêneros indisponíveis; você ainda pode sortear em Geral.');
  }
}

function renderGenres(genres, message = '') {
  const options = [{id:'all',name:'Geral (todos os gêneros)'}, ...genres];
  genreOptions.innerHTML = `${message ? `<span class="genre-loading">${randomSafe(message)}</span>` : ''}${options.map(genre => `<button type="button" class="genre-chip${String(genre.id) === selectedGenre ? ' active' : ''}" data-genre="${randomSafe(genre.id)}" aria-pressed="${String(genre.id) === selectedGenre}">${randomSafe(genre.name)}</button>`).join('')}`;
  genreOptions.querySelectorAll('[data-genre]').forEach(button => button.addEventListener('click', () => {
    selectedGenre = button.dataset.genre;
    genreOptions.querySelectorAll('[data-genre]').forEach(item => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
  }));
}

randomizeButton.addEventListener('click', async () => {
  randomizeButton.disabled = true;
  randomFeedback.textContent = 'Sorteando um título…';
  randomResult.classList.add('hidden');
  randomResult.innerHTML = '';
  try {
    const response = await fetchRandomApi(`/api/catalog/random?type=${selectedType}&genre=${encodeURIComponent(selectedGenre)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Não foi possível sortear um título.');
    renderRandomTitle(data.result);
    randomFeedback.textContent = 'Sugestão aleatória do TMDB';
  } catch (error) {
    randomFeedback.textContent = error.message || 'Não foi possível sortear agora. Tente novamente.';
  } finally { randomizeButton.disabled = false; }
});

function randomRedemptionMarkup(item) {
  if (item.reactUrl) return '';
  return `<form class="redemption-request-form random-redemption-form" data-redemption-form><div class="redemption-form-heading"><strong>Agende o resgate</strong><span>Informe a data e o horário desejados.</span></div><div class="redemption-schedule-fields"><label>Dia / mês / ano<input type="date" name="date" required></label><label>Horário<input type="text" name="time" inputmode="numeric" autocomplete="off" maxlength="5" pattern="(?:[01][0-9]|2[0-3]):[0-5][0-9]" placeholder="HH:MM" title="Digite a hora no formato 24 horas, como 20:30" required></label></div><p class="redemption-request-feedback" aria-live="polite">O pedido ficará pendente de aprovação. O pagamento é concluído no LivePix.</p><button class="redemption-link" type="submit">Resgate pelo LivePix <span aria-hidden="true">↗</span></button></form>`;
}

function renderRandomTitle(item) {
  if (!item) throw new Error('O sorteio não retornou um título. Tente novamente.');
  const minutes = Number(item.durationMinutes);
  const hasDuration = Number.isFinite(minutes) && minutes > 0;
  const duration = hasDuration ? (item.durationLabel || `${minutes} min`) : 'Não informada';
  const estimate = item.reactUrl
    ? `<a class="random-react-link" href="${randomSafe(item.reactUrl)}" target="_blank" rel="noopener noreferrer">Conteúdo já assistido, veja no Patreon ↗</a>`
    : `<div class="random-estimate"><span>Estimativa informativa</span><strong>${hasDuration ? randomMoney(minutes) : 'Duração indisponível'}</strong><small>${hasDuration ? `R$ 5 por bloco iniciado de 30 minutos${item.mediaType === 'tv' ? ' · total aproximado da série' : ''}. Sem pagamento pelo site.` : 'Não foi possível calcular sem duração cadastrada.'}</small></div>`;
  const genres = Array.isArray(item.genres) && item.genres.length ? `${item.genres.map(randomSafe).join(' · ')} · ` : '';
  randomResult.innerHTML = `${item.posterUrl ? `<img class="random-poster" src="${randomSafe(item.posterUrl)}" alt="Pôster de ${randomSafe(item.title)}">` : '<div class="random-poster random-no-poster" aria-hidden="true">✦</div>'}<div class="random-result-copy"><span class="random-kind">${randomSafe(item.kind)}</span><h2>${randomSafe(item.title)}</h2><p class="random-meta">${item.year || 'Ano não informado'} · ${genres}Duração: ${randomSafe(duration)}</p><p class="random-synopsis">${randomSafe(item.overview || 'Sinopse não informada.')}</p>${estimate}${randomRedemptionMarkup(item)}<a class="random-source-link" href="${randomSafe(item.sourceUrl)}" target="_blank" rel="noreferrer">Ver no TMDB ↗</a></div>`;
  randomResult.classList.remove('hidden');
  window.CardapioCalculator?.bindRedemptionForm(randomResult,item);
}

const initialHash = location.hash.slice(1);
if (initialHash.startsWith('ranking/')) {
  let category = '';
  try { category = decodeURIComponent(initialHash.slice('ranking/'.length)); } catch {}
  showPage('ranking',null,false,'','',category);
} else if (initialHash === 'avaliacoes') {
  showPage('avaliacoes',null,false);
} else if (initialHash === 'resgates-recentes') {
  showPage('redemptions-all',null,false);
} else if (['favoritos','resgatados','admin','lojinha','promocoes','sugestoes','sorteador'].includes(initialHash)) {
  showPage(initialHash,null,false);
} else if (['calendario','listas','jogos','forum'].includes(initialHash) || initialHash.startsWith('listas/') || initialHash.startsWith('perfil/')) {
  history.replaceState(null,'',`${location.pathname}${location.search}#inicio`);
  showPage('home',null,false);
} else if (initialHash === 'favoritos') {
  showPage('favoritos',null,false);
}
