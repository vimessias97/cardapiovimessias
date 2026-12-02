(() => {
  const vicoinsList = document.querySelector('#communityVicoinsRankList');
  const redeemersList = document.querySelector('#communityRedeemersRankList');
  const favoritesList = document.querySelector('#communityFavoritesRankList');
  const ratingsList = document.querySelector('#communityRatingsRankList');
  const fullList = document.querySelector('#communityFullRankingList');
  const fullHeading = document.querySelector('#communityFullRankingHeading');
  const fullDescription = document.querySelector('#communityFullRankingDescription');
  const categoryConfig = {
    redemptions:{key:'redemptionSpenders',type:'redemptions',title:'Valor resgatado',description:'Pessoas com maior valor acumulado em resgates aprovados.'},
    vicoins:{key:'vicoins',type:'vicoins',title:'Vicoins',description:'Pessoas com maior saldo de Vicoins.'},
    favorites:{key:'favoriteLeaders',type:'favorites',title:'Maiores favoritos',description:'Pessoas que mais favoritaram títulos.'},
    ratings:{key:'ratingLeaders',type:'ratings',title:'Maiores avaliadores',description:'Pessoas que mais avaliaram títulos.'}
  };
  let rankings = null;
  let activeCategory = 'vicoins';
  let pendingRequest = null;

  const safe = value => String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const displayName = member => window.CardapioClubVime?.name(member.displayName || 'Usuário Twitch',member.clubVime,member.clubVimeExpiresAt) || safe(member.displayName || 'Usuário Twitch');
  const initials = member => safe(String(member.displayName || '?').trim().slice(0,1).toLocaleUpperCase('pt-BR'));

  function valueMarkup(member,type) {
    if (type === 'vicoins') return `<span class="community-ranking-value is-vicoins"><img src="assets/vicoins-coin-optimized.png" alt=""><strong>${Number(member.balance || 0).toLocaleString('pt-BR')}</strong></span>`;
    if (type === 'redemptions') return `<span class="community-ranking-value"><strong>${Number(member.totalValue || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</strong><small>${Number(member.redemptionCount || 0)} ${Number(member.redemptionCount) === 1 ? 'resgate' : 'resgates'}</small></span>`;
    const count = type === 'favorites' ? member.favoriteCount : member.ratingCount;
    return `<span class="community-ranking-value"><strong>${Number(count || 0).toLocaleString('pt-BR')}</strong><small>${type === 'favorites' ? 'favoritos' : 'avaliações'}</small></span>`;
  }

  function render(target,items,type,limit = Infinity) {
    if (!target) return;
    if (!Array.isArray(items) || !items.length) {
      target.innerHTML = '<li class="community-ranking-empty">Ainda não há dados para este ranking.</li>';
      return;
    }
    target.innerHTML = items.slice(0,limit).map((member,index) => `<li class="community-ranking-row"><span class="community-ranking-position">${index + 1}</span><span class="community-ranking-profile"><span class="community-ranking-avatar-fallback" aria-hidden="true">${initials(member)}</span><span>${displayName(member)}</span></span>${valueMarkup(member,type)}</li>`).join('');
  }

  function show(category = 'vicoins') {
    const config = categoryConfig[category] || categoryConfig.vicoins;
    activeCategory = categoryConfig[category] ? category : 'vicoins';
    if (fullHeading) fullHeading.textContent = config.title;
    if (fullDescription) fullDescription.textContent = config.description;
    if (rankings) render(fullList,rankings[config.key],config.type);
    else if (fullList) fullList.innerHTML = '<li class="community-ranking-empty">Carregando ranking…</li>';
    if (!rankings) refresh();
  }

  async function refresh() {
    if (pendingRequest) return pendingRequest;
    pendingRequest = (async () => {
      try {
        const response = await fetch('/api/community/rankings',{credentials:'same-origin',cache:'no-store'});
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Não foi possível carregar os rankings.');
        rankings = data;
        render(vicoinsList,data.vicoins,'vicoins',3);
        render(redeemersList,data.redemptionSpenders,'redemptions',3);
        render(favoritesList,data.favoriteLeaders,'favorites',3);
        render(ratingsList,data.ratingLeaders,'ratings',3);
        if (fullList && !document.querySelector('#ranking')?.classList.contains('hidden')) {
          const config = categoryConfig[activeCategory];
          render(fullList,data[config.key],config.type);
        }
      } catch (error) {
        const message = safe(error.message || 'Não foi possível carregar este ranking.');
        for (const list of [vicoinsList,redeemersList,favoritesList,ratingsList]) if (list) list.innerHTML = `<li class="community-ranking-empty">${message}</li>`;
        if (fullList && !rankings) fullList.innerHTML = `<li class="community-ranking-empty">${message}</li>`;
      } finally { pendingRequest = null; }
    })();
    return pendingRequest;
  }

  async function refreshBalance(user) {
    const counters = [document.querySelector('#sidebarVicoinsCount'),document.querySelector('#shopVicoinsCount')].filter(Boolean);
    if (!user) { counters.forEach(node => { node.textContent = '0'; }); return; }
    try {
      const response = await fetch('/api/account/vicoins',{credentials:'same-origin',cache:'no-store'});
      const data = await response.json();
      if (!response.ok) throw new Error();
      const label = data.infinite || window.CardapioAuth?.isAdmin() ? '∞' : Number(data.balance || 0).toLocaleString('pt-BR');
      counters.forEach(node => { node.textContent = label; });
    } catch { counters.forEach(node => { node.textContent = '0'; }); }
  }

  document.addEventListener('click',event => {
    const back = event.target.closest('[data-community-back]');
    if (back) { event.preventDefault(); window.CardapioNavigation?.showPage('home'); }
  });
  window.addEventListener('cardapio:auth-updated',event => { refreshBalance(event.detail?.user || null); refresh(); });
  window.addEventListener('cardapio:vicoins-updated',event => {
    const detail = event.detail || {};
    const label = detail.infinite || window.CardapioAuth?.isAdmin() ? '∞' : Number(detail.balance || 0).toLocaleString('pt-BR');
    for (const node of [document.querySelector('#sidebarVicoinsCount'),document.querySelector('#shopVicoinsCount')]) if (node) node.textContent = label;
    refresh();
  });
  window.addEventListener('cardapio:redemptions-updated',refresh);
  window.addEventListener('cardapio:ratings-updated',refresh);
  window.addEventListener('cardapio:favorites-updated',refresh);
  window.CardapioCommunityRankings = {show,refresh};
  refresh();
  window.CardapioAuth?.ready.then(refreshBalance);
})();
