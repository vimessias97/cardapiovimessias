(() => {
  const rewardsRoot = document.querySelector('#shopRewards');
  const feedback = document.querySelector('#shopFeedback');
  const requestedTitleInput = document.querySelector('#shopRequestedTitle');
  const dailyClaimButton = document.querySelector('#claimDailyVicoins');
  const dailyTimer = document.querySelector('#dailyVicoinsTimer');
  const dailyClaimAmountLabel = document.querySelector('#dailyClaimAmount');
  const gameKeysRoot = document.querySelector('#shopGameKeysList');
  const gameKeysFeedback = document.querySelector('#shopGameKeysFeedback');
  const clubFeedback = document.querySelector('#clubVimeFeedback');
  const clubRequestButton = document.querySelector('#clubVimeRequest');
  const apiBases = location.protocol === 'file:' ? ['http://localhost:3002','http://localhost:3000'] : [''];
  let rewards = [
    {id:'content-duration-30',contentLimit:30,durationLabel:'30 min',coinCost:500},
    {id:'content-duration-60',contentLimit:60,durationLabel:'1h',coinCost:600},
    {id:'content-duration-90',contentLimit:90,durationLabel:'1h30',coinCost:700},
    {id:'content-duration-120',contentLimit:120,durationLabel:'2h',coinCost:800},
    {id:'content-duration-150',contentLimit:150,durationLabel:'2h30',coinCost:900},
    {id:'content-duration-180',contentLimit:180,durationLabel:'3h',coinCost:1000}
  ];
  let balance = 0;
  let infiniteBalance = false;
  let dailyAvailableAt = null;
  let dailyEligible = false;
  let dailyClaimAmount = 20;
  let dailyTimerInterval = null;
  let gameKeys = [];
  let clubMembership = {active:false,pending:false,expiresAt:null,order:null};
  const rewardCostDrafts = new Map();

  function safe(value = '') {
    return String(value).replace(/[&<>"']/g,character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  }

  async function api(path,options = {}) {
    let lastError;
    for (const base of apiBases) {
      try {
        const response = await fetch(`${base}${path}`,{credentials:'same-origin',cache:'no-store',...options});
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Não foi possível carregar a lojinha.');
        return data;
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        lastError = error;
      }
    }
    throw lastError || new Error('Não foi possível conectar ao servidor.');
  }

  function updateBalance(value,broadcast = true,infinite = infiniteBalance) {
    balance = Number.isSafeInteger(Number(value)) && Number(value) >= 0 ? Number(value) : 0;
    infiniteBalance = Boolean(infinite || window.CardapioAuth?.isAdmin());
    document.querySelector('#shopVicoinsCount').textContent = infiniteBalance ? '∞' : balance.toLocaleString('pt-BR');
    if (broadcast) window.dispatchEvent(new CustomEvent('cardapio:vicoins-updated',{detail:{balance,infinite:infiniteBalance}}));
    renderRewards();
    renderGameKeys();
  }

  function renderDailyStatus() {
    if (dailyClaimAmountLabel) dailyClaimAmountLabel.textContent = `+${dailyClaimAmount} Vicoins`;
    if (!window.CardapioAuth?.isAuthenticated()) {
      dailyTimer.textContent = 'Entre com a Twitch para liberar';
      dailyClaimButton.textContent = 'Entrar';
      dailyClaimButton.disabled = false;
      return;
    }
    if (dailyEligible) {
      dailyTimer.textContent = 'Disponível agora';
      dailyClaimButton.textContent = 'Resgatar';
      dailyClaimButton.disabled = false;
      return;
    }
    if (!dailyAvailableAt) {
      dailyTimer.textContent = 'Carregando disponibilidade…';
      dailyClaimButton.textContent = 'Aguarde';
      dailyClaimButton.disabled = true;
      return;
    }
    const remaining = Math.max(0,Date.parse(dailyAvailableAt) - Date.now());
    if (!remaining) {
      dailyEligible = true;
      renderDailyStatus();
      return;
    }
    const hours = Math.floor(remaining / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    dailyTimer.textContent = `Próximo resgate em ${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
    dailyClaimButton.textContent = 'Já resgatado';
    dailyClaimButton.disabled = true;
  }

  async function loadDailyStatus() {
    if (!window.CardapioAuth?.isAuthenticated()) {
      dailyAvailableAt = null;
      dailyEligible = false;
      dailyClaimAmount = 20;
      renderDailyStatus();
      return;
    }
    try {
      const data = await api('/api/account/vicoins/daily');
      dailyAvailableAt = data.availableAt || null;
      dailyEligible = Boolean(data.eligible);
      dailyClaimAmount = Number.isSafeInteger(Number(data.claimAmount)) ? Number(data.claimAmount) : 20;
      if (Number.isSafeInteger(Number(data.balance))) updateBalance(data.balance);
      renderDailyStatus();
    } catch (error) {
      dailyTimer.textContent = error.message || 'Não foi possível consultar o bônus.';
      dailyClaimButton.disabled = true;
    }
  }

  function renderRewards({force = false} = {}) {
    const activeCostInput = rewardsRoot.contains(document.activeElement) && document.activeElement.matches('[data-reward-cost]');
    if (activeCostInput && !force) return;
    const authenticated = window.CardapioAuth?.isAuthenticated();
    const isAdmin = Boolean(window.CardapioAuth?.isAdmin());
    rewardsRoot.innerHTML = rewards.map(reward => {
      const cost = Number(rewardCostDrafts.get(reward.id) ?? reward.coinCost);
      return `<article class="shop-reward-card"><span class="shop-reward-kicker">VALE DE CONTEÚDO</span><h2>Resgate até <strong>${safe(reward.durationLabel || `${reward.contentLimit} min`)}</strong></h2><div class="shop-reward-cost"><img src="assets/vicoins-coin-optimized.png" alt=""><strong>${Number(reward.coinCost).toLocaleString('pt-BR')}</strong><span>Vicoins</span></div>${isAdmin ? `<label class="shop-reward-admin-cost">Alterar custo <input type="number" min="1" max="1000000" step="1" value="${Number.isFinite(cost) ? cost : ''}" data-reward-cost="${safe(reward.id)}"><span>Vicoins</span><button type="button" data-save-reward="${safe(reward.id)}">Salvar</button></label>` : ''}<button type="button" data-reward-id="${safe(reward.id)}" ${authenticated && balance < reward.coinCost ? 'disabled' : ''}>${!authenticated ? 'Entrar para resgatar' : balance < reward.coinCost ? 'Saldo insuficiente' : 'Resgatar'}</button></article>`;
    }).join('');
    rewardsRoot.querySelectorAll('[data-reward-id]').forEach(button => button.addEventListener('click',() => submitOrder(button)));
    rewardsRoot.querySelectorAll('[data-save-reward]').forEach(button => button.addEventListener('click',async () => {
      if (!window.CardapioAuth?.isAdmin()) return;
      const input = rewardsRoot.querySelector(`[data-reward-cost="${button.dataset.saveReward}"]`);
      const coinCost = Number(input?.value);
      if (!Number.isSafeInteger(coinCost) || coinCost < 1 || coinCost > 1000000) { feedback.textContent = 'Informe um valor entre 1 e 1.000.000 Vicoins.'; return; }
      button.disabled = true; feedback.textContent = 'Salvando custo do vale…';
      try { const data = await api('/api/admin/vicoins-rewards',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:button.dataset.saveReward,coinCost})}); rewards = data.rewards || rewards; rewardCostDrafts.delete(button.dataset.saveReward); renderRewards({force:true}); feedback.textContent = 'Novo custo salvo. Ele será usado nos próximos pedidos.'; }
      catch (error) { feedback.textContent = error.message || 'Não foi possível salvar o custo.'; button.disabled = false; }
    }));
  }
  rewardsRoot.addEventListener('input',event => {
    const input = event.target.closest('[data-reward-cost]');
    if (input) rewardCostDrafts.set(input.dataset.rewardCost,input.value);
  });

  function renderGameKeys() {
    if (!gameKeysRoot) return;
    if (!gameKeys.length) {
      gameKeysRoot.innerHTML = '<p class="shop-empty">Nenhuma key está disponível no momento. Volte em breve.</p>';
      return;
    }
    const authenticated = window.CardapioAuth?.isAuthenticated();
    gameKeysRoot.innerHTML = gameKeys.map(game => {
      const cost = Number(game.coinCost) || 0;
      const insufficient = authenticated && !infiniteBalance && balance < cost;
      const stock = Number(game.stock ?? 1);
      return `<article class="shop-game-key-card"><span class="shop-game-key-kicker">KEY DE JOGO</span><h3>${safe(game.title)}</h3><p class="shop-game-key-stock">Restam ${stock} ${stock === 1 ? 'unidade' : 'unidades'} no estoque</p><a href="${safe(game.steamUrl)}" target="_blank" rel="noopener noreferrer">Ver na Steam ↗</a><div class="shop-reward-cost"><img src="assets/vicoins-coin-optimized.png" alt=""><strong>${cost.toLocaleString('pt-BR')}</strong><span>Vicoins</span></div><button type="button" data-game-key-redeem="${safe(game.id)}" ${insufficient ? 'disabled' : ''}>${!authenticated ? 'Entrar para resgatar' : insufficient ? 'Saldo insuficiente' : 'Resgatar key'}</button></article>`;
    }).join('');
  }

  async function redeemGameKey(button) {
    if (!window.CardapioAuth?.requireLogin('Entre com a Twitch para resgatar uma key de jogo.')) return;
    const game = gameKeys.find(item => item.id === button.dataset.gameKeyRedeem);
    if (!game) return;
    if (!infiniteBalance && balance < Number(game.coinCost)) { gameKeysFeedback.textContent = 'Você não tem Vicoins suficientes para este jogo.'; return; }
    if (!window.confirm(`Solicitar a key de “${game.title}” por ${Number(game.coinCost).toLocaleString('pt-BR')} Vicoins? O saldo será descontado agora e o administrador fará a entrega.`)) return;
    button.disabled = true;
    gameKeysFeedback.textContent = 'Registrando o pedido da key…';
    try {
      const data = await api('/api/shop/game-key-orders',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({gameKeyId:game.id})});
      updateBalance(data.balance);
      await load();
      gameKeysFeedback.textContent = `Pedido de “${game.title}” enviado ao painel administrativo. Foram descontados ${Number(game.coinCost).toLocaleString('pt-BR')} Vicoins.`;
      window.dispatchEvent(new CustomEvent('cardapio:vicoins-orders-updated'));
    } catch (error) {
      gameKeysFeedback.textContent = error.message || 'Não foi possível solicitar esta key.';
      button.disabled = false;
    }
  }

  function renderClubVime() {
    if (!clubFeedback || !clubRequestButton) return;
    const authenticated = window.CardapioAuth?.isAuthenticated();
    const active = clubMembership.active && Date.parse(clubMembership.expiresAt || '') > Date.now();
    clubRequestButton.disabled = !authenticated || active || clubMembership.pending;
    if (!authenticated) clubFeedback.textContent = 'Entre com a Twitch para solicitar o Clube Vime.';
    else if (active) clubFeedback.textContent = `Renovação disponível em ${formatClubCountdown(Date.parse(clubMembership.expiresAt))}.`;
    else if (clubMembership.pending) clubFeedback.innerHTML = 'Pedido enviado. <a href="https://livepix.gg/vimessias" target="_blank" rel="noopener noreferrer">Pague R$ 10 no LivePix ↗</a> e aguarde a conferência no painel administrativo.';
    else clubFeedback.textContent = 'Após pagar R$ 10 pelo LivePix, aguarde a aprovação do administrador.';
    clubRequestButton.textContent = active ? 'Clube Vime ativo' : clubMembership.pending ? 'Pedido aguardando aprovação' : 'Solicitar ou renovar Clube Vime · R$ 10';
  }

  function formatClubCountdown(expiresAt) {
    const ms = Math.max(0,expiresAt - Date.now());
    const days = Math.floor(ms / 86400000);
    const hours = Math.floor(ms % 86400000 / 3600000);
    const minutes = Math.floor(ms % 3600000 / 60000);
    const seconds = Math.floor(ms % 60000 / 1000);
    return `${days}d ${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`;
  }

  async function load() {
    feedback.textContent = '';
    if (!window.CardapioAuth?.isAuthenticated()) {
      updateBalance(0,true,false);
      clubMembership = {active:false,pending:false,expiresAt:null,order:null};
      try {
        const [offerData,gameData] = await Promise.all([api('/api/shop/rewards'),api('/api/shop/game-keys')]);
        gameKeys = Array.isArray(gameData.games) ? gameData.games : [];
        rewards = Array.isArray(offerData.rewards) ? offerData.rewards : rewards; renderRewards();
      } catch (error) { feedback.textContent = error.message || 'Não foi possível carregar a lojinha.'; }
      renderGameKeys();
      loadDailyStatus();
      if (!feedback.textContent.includes('carregar a lojinha')) feedback.textContent = '';
      return;
    }
    try {
      const [wallet,clubData,offerData,gameData] = await Promise.all([api('/api/account/vicoins'),api('/api/account/club-vime'),api('/api/shop/rewards'),api('/api/shop/game-keys')]);
      updateBalance(wallet.balance,true,wallet.infinite);
      clubMembership = clubData.clubVime || {active:false,pending:false,expiresAt:null};
      gameKeys = Array.isArray(gameData.games) ? gameData.games : [];
      rewards = Array.isArray(offerData.rewards) ? offerData.rewards : rewards;
      renderRewards();
      renderGameKeys();
      await loadDailyStatus();
      feedback.textContent = '';
    } catch (error) {
      feedback.textContent = error.message || 'Não foi possível carregar sua carteira.';
    }
  }

  async function submitOrder(button) {
    if (!window.CardapioAuth?.requireLogin('Entre com a Twitch para resgatar Vicoins.')) return;
    const reward = rewards.find(item => item.id === button.dataset.rewardId);
    if (!reward) return;
    if (balance < reward.coinCost) {
      feedback.textContent = 'Você não tem Vicoins suficientes para este vale.';
      return;
    }
    const amount = reward.durationLabel || `${reward.contentLimit} min`;
    if (!window.confirm(`Solicitar um resgate de conteúdo de até ${amount} por ${reward.coinCost} Vicoins? As moedas serão descontadas agora. Se o pedido for cancelado pelo administrador, elas serão devolvidas.`)) return;
    button.dataset.requestKey = button.dataset.requestKey || crypto.randomUUID();
    button.disabled = true;
    feedback.textContent = 'Registrando seu pedido…';
    try {
      const data = await api('/api/shop/vicoins-orders',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({rewardId:reward.id,requestKey:button.dataset.requestKey,title:requestedTitleInput.value.trim()})});
      delete button.dataset.requestKey;
      updateBalance(data.balance);
      feedback.textContent = `Pedido enviado ao painel administrativo. Foram descontados ${reward.coinCost} Vicoins.`;
    } catch (error) {
      feedback.textContent = error.message || 'Não foi possível registrar o pedido.';
      button.disabled = false;
    }
  }

  dailyClaimButton.addEventListener('click',async () => {
    if (!window.CardapioAuth?.requireLogin('Entre com a Twitch para resgatar seu bônus diário de Vicoins.')) return;
    if (!dailyEligible) return;
    dailyClaimButton.disabled = true;
    dailyTimer.textContent = 'Registrando seu bônus…';
    try {
      const data = await api('/api/account/vicoins/daily',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
      dailyAvailableAt = data.availableAt;
      dailyEligible = false;
      const received = Number(data.claimAmount) || dailyClaimAmount;
      dailyClaimAmount = Math.min(50,20 + (Number(data.streak) || 1) * 10);
      updateBalance(data.balance);
      feedback.textContent = `Você recebeu ${received} Vicoins. O próximo bônus poderá ser resgatado em 24 horas.`;
      renderDailyStatus();
    } catch (error) {
      feedback.textContent = error.message || 'Não foi possível resgatar o bônus diário.';
      await loadDailyStatus();
    }
  });

  clubRequestButton?.addEventListener('click',async () => {
    if (!window.CardapioAuth?.requireLogin('Entre com a Twitch para solicitar o Clube Vime.')) return;
    if ((clubMembership.active && Date.parse(clubMembership.expiresAt || '') > Date.now()) || clubMembership.pending) return;
    if (!window.confirm('Solicitar ou renovar o Clube Vime por R$ 10? Depois do pagamento pelo LivePix, o administrador aprovará o pedido e ativará 30 dias de nome dourado com coroa e 500 Vicoins.')) return;
    clubRequestButton.disabled = true;
    clubFeedback.textContent = 'Registrando o pedido do Clube Vime…';
    try {
      const data = await api('/api/shop/club-vime-orders',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
      clubMembership = {active:false,pending:true,expiresAt:null,order:data.order};
      renderClubVime();
      clubFeedback.innerHTML = 'Pedido registrado. <a href="https://livepix.gg/vimessias" target="_blank" rel="noopener noreferrer">Pague R$ 10 no LivePix ↗</a> e aguarde a aprovação.';
      window.dispatchEvent(new CustomEvent('cardapio:vicoins-orders-updated'));
    } catch (error) { clubFeedback.textContent = error.message || 'Não foi possível solicitar o Clube Vime.'; renderClubVime(); }
  });

  gameKeysRoot?.addEventListener('click',event => {
    const button = event.target.closest('[data-game-key-redeem]');
    if (button) redeemGameKey(button);
  });

  window.CardapioVicoinsShop = {load};
  const shopPage = document.querySelector('#lojinha');
  const loadWhenShopIsOpen = () => { if (shopPage && !shopPage.classList.contains('hidden')) load(); };
  window.addEventListener('cardapio:auth-updated',loadWhenShopIsOpen);
  window.addEventListener('cardapio:vicoins-updated',event => updateBalance(event.detail?.balance,false,event.detail?.infinite));
  window.addEventListener('cardapio:vicoins-orders-updated',loadWhenShopIsOpen);
  window.CardapioAuth?.ready.then(loadWhenShopIsOpen);
  if (dailyTimerInterval) clearInterval(dailyTimerInterval);
  dailyTimerInterval = setInterval(() => { renderDailyStatus(); if (clubMembership.active) renderClubVime(); },1000);
  renderDailyStatus();
  renderRewards();
  renderGameKeys();
})();
