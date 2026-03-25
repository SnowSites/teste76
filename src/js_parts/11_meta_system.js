let metaDraftItems = [];
let metaViewCache = { metas: {}, progress: {} };
let currentMetaProgressContext = null;
let currentMetaAdminContext = null;

const metaStatusLabel = (meta, progress = null) => {
  const deadline = (meta?.createdAt || 0) + ((Number(meta?.prazoDias || 0) || 0) * 86400000);
  const now = Date.now();
  if (progress?.completedAt) return 'Concluída';
  if (deadline && now > deadline) return 'Atrasada';
  return 'Em andamento';
};

const formatDateBr = (ts) => {
  if (!ts) return '—';
  try { return new Date(ts).toLocaleString('pt-BR'); } catch { return '—'; }
};

const deadlineText = (meta) => {
  const deadline = (meta?.createdAt || 0) + ((Number(meta?.prazoDias || 0) || 0) * 86400000);
  if (!deadline) return 'Sem prazo';
  const diff = deadline - Date.now();
  const days = Math.ceil(diff / 86400000);
  if (days < 0) return `${Math.abs(days)} dia(s) de atraso`;
  if (days === 0) return 'Prazo termina hoje';
  return `${days} dia(s) restantes`;
};

const ensureMetaItemsArray = (meta) => {
  const raw = meta?.items || {};
  if (Array.isArray(raw)) return raw.filter(Boolean);
  return Object.entries(raw).map(([id, value]) => ({ id, ...(value || {}) }));
};

const ensureMetaImagesArray = (images) => {
  if (!images) return [];
  if (Array.isArray(images)) return images.filter(Boolean);
  return Object.values(images).filter(Boolean);
};

const metaImagesToObject = (images) => {
  const list = ensureMetaImagesArray(images);
  const result = {};
  list.forEach((src, index) => {
    result[`img_${index + 1}`] = src;
  });
  return result;
};

const getWeekRangeFromDate = (timestamp) => {
  const base = new Date(timestamp || Date.now());
  const currentDay = base.getDay();
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const start = new Date(base);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() + diffToMonday);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    startTs: start.getTime(),
    endTs: end.getTime(),
    key: `${start.getFullYear()}-W${pad(Math.ceil((((start - new Date(start.getFullYear(),0,1)) / 86400000) + new Date(start.getFullYear(),0,1).getDay()+1)/7))}`,
    label: `Semana ${pad(start.getDate())}/${pad(start.getMonth()+1)} até ${pad(end.getDate())}/${pad(end.getMonth()+1)}`
  };
};

const metaProgressPercent = (meta, progress) => {
  const items = ensureMetaItemsArray(meta);
  if (!items.length) return 0;
  let total = 0;
  items.forEach(item => {
    const target = Number(item.quantidade || 0) || 0;
    const actual = Number(progress?.items?.[item.id]?.atual || 0) || 0;
    total += target > 0 ? Math.min(actual / target, 1) : 0;
  });
  return Math.round((total / items.length) * 100);
};

const closeMetaCreateModal = () => {
  if (els.metaCreateOverlay) els.metaCreateOverlay.style.display = 'none';
  if (els.metaCreateModal) els.metaCreateModal.style.display = 'none';
};
const closeMetaProgressModal = () => {
  if (els.metaProgressOverlay) els.metaProgressOverlay.style.display = 'none';
  if (els.metaProgressModal) els.metaProgressModal.style.display = 'none';
  currentMetaProgressContext = null;
  if (els.metaProgressImages) els.metaProgressImages.value = '';
};
const closeMetaAdminModal = () => {
  if (els.metaAdminOverlay) els.metaAdminOverlay.style.display = 'none';
  if (els.metaAdminModal) els.metaAdminModal.style.display = 'none';
  currentMetaAdminContext = null;
};

const renderMetaDraftItems = () => {
  if (!els.metaCreateItemsList) return;
  if (!metaDraftItems.length) {
    els.metaCreateItemsList.innerHTML = '<p class="small">Nenhum item adicionado ainda.</p>';
    return;
  }
  els.metaCreateItemsList.innerHTML = metaDraftItems.map((item, idx) => `
    <div class="meta-item-row">
      <div>
        <strong>${item.nome}</strong>
        <div class="small">Meta: ${item.quantidade}</div>
      </div>
      <button class="danger action-btn" data-meta-draft-remove="${idx}">Remover</button>
    </div>
  `).join('');
  els.metaCreateItemsList.querySelectorAll('[data-meta-draft-remove]').forEach(btn => {
    btn.onclick = () => {
      metaDraftItems.splice(Number(btn.dataset.metaDraftRemove), 1);
      renderMetaDraftItems();
    };
  });
};

const openMetaCreateModal = () => {
  metaDraftItems = [];
  if (els.metaTituloInput) els.metaTituloInput.value = '';
  if (els.metaDescricaoInput) els.metaDescricaoInput.value = '';
  if (els.metaPrazoInput) els.metaPrazoInput.value = 7;
  if (els.metaItemNomeInput) els.metaItemNomeInput.value = '';
  if (els.metaItemQtdInput) els.metaItemQtdInput.value = '';
  renderMetaDraftItems();
  if (els.metaCreateOverlay) els.metaCreateOverlay.style.display = 'block';
  if (els.metaCreateModal) els.metaCreateModal.style.display = 'block';
};

const saveMetaDefinition = async () => {
  const titulo = els.metaTituloInput?.value?.trim();
  const descricao = els.metaDescricaoInput?.value?.trim() || '';
  const prazoDias = Number(els.metaPrazoInput?.value || 7);
  if (!titulo) return showToast('Informe um título para a meta.', 'error');
  if (!metaDraftItems.length) return showToast('Adicione pelo menos um item/objetivo.', 'error');
  if (!prazoDias || prazoDias < 1) return showToast('Informe um prazo válido em dias.', 'error');
  try {
    setButtonLoading(els.metaSaveBtn, true, 'Salvando meta...');
    const metaRef = push(ref(db, 'metas'));
    const createdAt = Date.now();
    const weekRange = getWeekRangeFromDate(createdAt);
    const payload = {
      titulo,
      descricao,
      prazoDias,
      createdAt,
      weekKey: weekRange.key,
      weekLabel: weekRange.label,
      weekStartsAt: weekRange.startTs,
      weekEndsAt: weekRange.endTs,
      createdByUid: currentUser.uid,
      createdByName: currentUser.displayName || currentUserData?.displayName || 'Administrador',
      status: 'ativa',
      items: metaDraftItems.reduce((acc, item, index) => {
        const itemId = item.id || `item_${index + 1}`;
        acc[itemId] = { id: itemId, nome: item.nome, quantidade: item.quantidade };
        return acc;
      }, {})
    };
    await set(metaRef, payload);
    await adminLogAction('create_meta', { title: titulo, deadlineDays: prazoDias, itemCount: metaDraftItems.length });
    showToast('Meta criada com sucesso.', 'success');
    closeMetaCreateModal();
    loadMetasView();
  } catch (error) {
    showToast(`Erro ao criar meta: ${error.message}`, 'error');
  } finally {
    setButtonLoading(els.metaSaveBtn, false);
  }
};

const compressImageFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxSide = 1280;
      let { width, height } = img;
      if (width > height && width > maxSide) {
        height = Math.round(height * (maxSide / width));
        width = maxSide;
      } else if (height >= width && height > maxSide) {
        width = Math.round(width * (maxSide / height));
        height = maxSide;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = reject;
    img.src = reader.result;
  };
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const renderMetaProgressImages = (images = []) => {
  if (!els.metaProgressExistingImages) return;
  if (!images.length) {
    els.metaProgressExistingImages.innerHTML = '<p class="small">Nenhuma imagem enviada ainda.</p>';
    return;
  }
  els.metaProgressExistingImages.innerHTML = images.map((src, idx) => `
    <div class="meta-image-card">
      <img src="${src}" alt="Prova da meta ${idx + 1}">
      <button class="danger action-btn" data-remove-meta-image="${idx}">Remover</button>
    </div>
  `).join('');
  els.metaProgressExistingImages.querySelectorAll('[data-remove-meta-image]').forEach(btn => {
    btn.onclick = () => {
      if (!currentMetaProgressContext) return;
      currentMetaProgressContext.images.splice(Number(btn.dataset.removeMetaImage), 1);
      renderMetaProgressImages(currentMetaProgressContext.images);
    };
  });
};

const openMetaProgressModal = async (metaId) => {
  const meta = metaViewCache.metas?.[metaId];
  if (!meta || !currentUser) return;
  const snap = await get(ref(db, `metaProgress/${metaId}/${currentUser.uid}`));
  const progress = snap.exists() ? (snap.val() || {}) : {};
  currentMetaProgressContext = {
    metaId,
    meta,
    progress,
    images: ensureMetaImagesArray(progress.images)
  };
  if (els.metaProgressTitle) els.metaProgressTitle.textContent = `Atualizar meta: ${meta.titulo}`;
  if (els.metaProgressInfo) els.metaProgressInfo.textContent = `Prazo: ${meta.prazoDias} dia(s) • ${deadlineText(meta)}`;
  const items = ensureMetaItemsArray(meta);
  els.metaProgressItems.innerHTML = items.map(item => `
    <div class="meta-progress-row">
      <div>
        <strong>${item.nome}</strong>
        <div class="small">Meta: ${item.quantidade}</div>
      </div>
      <input type="number" min="0" data-meta-progress-item="${item.id}" value="${Number(progress?.items?.[item.id]?.atual || 0)}">
    </div>
  `).join('');
  els.metaProgressNotes.value = progress.notes || '';
  renderMetaProgressImages(currentMetaProgressContext.images);
  els.metaProgressOverlay.style.display = 'block';
  els.metaProgressModal.style.display = 'block';
};

const saveMetaProgress = async (markComplete = false) => {
  if (!currentMetaProgressContext || !currentUser) return;
  try {
    setButtonLoading(els.metaSaveProgressBtn, true, 'Salvando...');
    if (markComplete) setButtonLoading(els.metaCompleteBtn, true, 'Concluindo...');
    const itemInputs = [...els.metaProgressItems.querySelectorAll('[data-meta-progress-item]')];
    const itemsPayload = {};
    itemInputs.forEach(input => {
      itemsPayload[input.dataset.metaProgressItem] = { atual: Number(input.value || 0) || 0 };
    });
    const files = [...(els.metaProgressImages?.files || [])];
    if (files.length) {
      const encoded = await Promise.all(files.map(compressImageFile));
      currentMetaProgressContext.images.push(...encoded);
    }
    const payload = {
      uid: currentUser.uid,
      displayName: currentUser.displayName || currentUserData?.displayName || 'Usuário',
      tag: displayUserTag(currentUserData?.tag),
      notes: els.metaProgressNotes.value.trim(),
      updatedAt: Date.now(),
      startedAt: currentMetaProgressContext.progress?.startedAt || Date.now(),
      items: itemsPayload,
      images: metaImagesToObject(currentMetaProgressContext.images),
      completedAt: markComplete ? Date.now() : (currentMetaProgressContext.progress?.completedAt || null),
      status: markComplete ? 'concluida' : 'em_andamento'
    };
    await update(ref(db, `metaProgress/${currentMetaProgressContext.metaId}/${currentUser.uid}`), payload);
    showToast(markComplete ? 'Meta concluída com sucesso.' : 'Progresso salvo com sucesso.', 'success');
    closeMetaProgressModal();
    loadMetasView();
  } catch (error) {
    showToast(`Erro ao salvar progresso: ${error.message}`, 'error');
  } finally {
    setButtonLoading(els.metaSaveProgressBtn, false);
    setButtonLoading(els.metaCompleteBtn, false);
  }
};

const openMetaAdminModal = async (metaId) => {
  const meta = metaViewCache.metas?.[metaId];
  if (!meta) return;
  currentMetaAdminContext = { metaId, meta };
  const snap = await get(ref(db, `metaProgress/${metaId}`));
  const progressMap = snap.exists() ? (snap.val() || {}) : {};
  const rows = Object.entries(progressMap).sort((a,b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0));
  els.metaAdminTitle.textContent = `Progresso geral • ${meta.titulo}`;
  const completedCount = rows.filter(([, progress]) => !!progress?.completedAt).length;
  const pendingCount = Math.max(rows.length - completedCount, 0);
  if (!rows.length) {
    els.metaAdminBody.innerHTML = '<p>Nenhum usuário enviou progresso ainda.</p>';
  } else {
    const summaryHtml = `
      <div class="meta-summary" style="margin-bottom:16px;">
        <div class="meta-summary-card"><span>Total com envio</span><strong>${rows.length}</strong></div>
        <div class="meta-summary-card"><span>Concluídas</span><strong>${completedCount}</strong></div>
        <div class="meta-summary-card"><span>Não concluídas</span><strong>${pendingCount}</strong></div>
      </div>`;
    els.metaAdminBody.innerHTML = summaryHtml + rows.map(([uid, progress]) => {
      const status = metaStatusLabel(meta, progress);
      const pct = metaProgressPercent(meta, progress);
      const items = ensureMetaItemsArray(meta).map(item => {
        const atual = Number(progress?.items?.[item.id]?.atual || 0) || 0;
        return `<li>${item.nome}: <strong>${atual}</strong> / ${item.quantidade}</li>`;
      }).join('');
      const images = ensureMetaImagesArray(progress.images).map(src => `<a class="meta-proof-link" href="${src}" target="_blank">Abrir print</a>`).join(' ');
      return `
        <div class="meta-admin-user-card status-${status.toLowerCase().normalize('NFD').replace(/[^a-z]/g,'')}">
          <div class="meta-admin-user-top">
            <div>
              <strong>${progress.displayName || uid}</strong>
              <div class="small">${progress.tag || 'visitante'} • Atualizado em ${formatDateBr(progress.updatedAt)}</div>
            </div>
            <span class="meta-status-pill ${status.toLowerCase().normalize('NFD').replace(/[^a-z]/g,'')}">${status}</span>
          </div>
          <div class="meta-progress-bar"><span style="width:${pct}%"></span></div>
          <div class="small" style="margin: 8px 0 10px;">${pct}% concluído • ${progress.completedAt ? `Concluiu em ${formatDateBr(progress.completedAt)}` : deadlineText(meta)}</div>
          <div class="small">${meta.weekLabel || 'Meta semanal'}</div>
          <ul>${items}</ul>
          ${progress.notes ? `<p><strong>Observações:</strong> ${progress.notes}</p>` : ''}
          ${images ? `<div class="meta-proof-links">${images}</div>` : '<p class="small">Sem prints anexados.</p>'}
        </div>
      `;
    }).join('');
  }
  els.metaAdminOverlay.style.display = 'block';
  els.metaAdminModal.style.display = 'block';
};

const deleteMetaDefinition = async () => {
  if (!currentMetaAdminContext) return;
  if (!confirm(`Excluir a meta "${currentMetaAdminContext.meta.titulo}"? O progresso de todos os usuários também será apagado.`)) return;
  try {
    await remove(ref(db, `metas/${currentMetaAdminContext.metaId}`));
    await remove(ref(db, `metaProgress/${currentMetaAdminContext.metaId}`));
    await adminLogAction('delete_meta', { title: currentMetaAdminContext.meta.titulo, metaId: currentMetaAdminContext.metaId });
    showToast('Meta excluída.', 'success');
    closeMetaAdminModal();
    loadMetasView();
  } catch (error) {
    showToast(`Erro ao excluir meta: ${error.message}`, 'error');
  }
};

const renderMetaSummary = (metas, progressMap) => {
  if (!els.metaSummary) return;
  const list = Object.entries(metas || {});
  const total = list.length;
  let concluidas = 0;
  let atrasadas = 0;
  let naoConcluidas = 0;
  list.forEach(([metaId, meta]) => {
    const progress = progressMap?.[metaId]?.[currentUser?.uid] || null;
    const status = metaStatusLabel(meta, progress);
    if (status === 'Concluída') concluidas += 1;
    if (status === 'Atrasada') atrasadas += 1;
    if (status !== 'Concluída') naoConcluidas += 1;
  });
  els.metaSummary.innerHTML = `
    <div class="meta-summary-card"><span>Total de metas</span><strong>${total}</strong></div>
    <div class="meta-summary-card"><span>Concluídas</span><strong>${concluidas}</strong></div>
    <div class="meta-summary-card"><span>Não concluídas</span><strong>${naoConcluidas}</strong></div>
    <div class="meta-summary-card"><span>Atrasadas</span><strong>${atrasadas}</strong></div>
  `;
};

const renderMetaList = (metas, progressMap) => {
  if (!els.metaList) return;
  const entries = Object.entries(metas || {}).sort((a,b) => (b[1]?.createdAt || 0) - (a[1]?.createdAt || 0));
  if (!entries.length) {
    els.metaList.innerHTML = '<div class="empty-state">Nenhuma meta cadastrada ainda.</div>';
    return;
  }
  const isAdmin = isAdminUser(currentUserData);
  els.metaList.innerHTML = entries.map(([metaId, meta]) => {
    const progress = progressMap?.[metaId]?.[currentUser?.uid] || null;
    const status = metaStatusLabel(meta, progress);
    const pct = metaProgressPercent(meta, progress);
    const statusClass = status.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
    const itemsHtml = ensureMetaItemsArray(meta).map(item => {
      const atual = Number(progress?.items?.[item.id]?.atual || 0) || 0;
      return `<li>${item.nome}<span>${atual}/${item.quantidade}</span></li>`;
    }).join('');
    const allProgress = Object.values(progressMap?.[metaId] || {});
    const doneCount = allProgress.filter(p => p?.completedAt).length;
    return `
      <article class="meta-card-view status-${statusClass}">
        <div class="meta-card-top">
          <div>
            <h3>${meta.titulo}</h3>
            <p>${meta.descricao || 'Meta criada pela liderança para acompanhamento de desempenho.'}</p>
          </div>
          <span class="meta-status-pill ${statusClass}">${status}</span>
        </div>
        <div class="meta-progress-bar"><span style="width:${pct}%"></span></div>
        <div class="meta-meta-row">
          <span><strong>Prazo:</strong> ${meta.prazoDias} dia(s)</span>
          <span><strong>Semana:</strong> ${meta.weekLabel || 'Sem semana definida'}</span>
          <span><strong>Status:</strong> ${deadlineText(meta)}</span>
          <span><strong>Criada por:</strong> ${meta.createdByName || 'Admin'}</span>
        </div>
        <ul class="meta-item-list">${itemsHtml}</ul>
        <div class="meta-card-footer">
          <div class="small">${pct}% concluído por você</div>
          <div class="actions" style="margin:0;">
            <button class="primary" data-open-meta-progress="${metaId}">Atualizar progresso</button>
            ${isAdmin ? `<button class="muted" data-open-meta-admin="${metaId}">Ver andamento (${doneCount} concluídas / ${Math.max((allProgress.length || 0) - doneCount, 0)} não concluídas)</button>` : ''}
          </div>
        </div>
      </article>
    `;
  }).join('');

  els.metaList.querySelectorAll('[data-open-meta-progress]').forEach(btn => btn.onclick = () => openMetaProgressModal(btn.dataset.openMetaProgress));
  els.metaList.querySelectorAll('[data-open-meta-admin]').forEach(btn => btn.onclick = () => openMetaAdminModal(btn.dataset.openMetaAdmin));
};

const loadMetasView = async () => {
  if (!currentUser) return;
  try {
    setContainerLoading(els.metaList, 'Carregando metas...');
    const [metasSnap, progressSnap] = await Promise.all([
      get(ref(db, 'metas')),
      get(ref(db, 'metaProgress'))
    ]);
    const metas = metasSnap.exists() ? (metasSnap.val() || {}) : {};
    const progress = progressSnap.exists() ? (progressSnap.val() || {}) : {};
    metaViewCache = { metas, progress };
    renderMetaSummary(metas, progress);
    renderMetaList(metas, progress);
  } catch (error) {
    els.metaList.innerHTML = `<div class="empty-state">Erro ao carregar metas: ${error.message}</div>`;
  }
};

if (els.metaBtn) els.metaBtn.onclick = () => toggleView('meta');
if (els.toggleCalcBtnMeta) els.toggleCalcBtnMeta.onclick = () => toggleView('main');
if (els.metaRefreshBtn) els.metaRefreshBtn.onclick = () => loadMetasView();
if (els.metaOpenCreateBtn) els.metaOpenCreateBtn.onclick = () => openMetaCreateModal();
if (els.metaCancelCreateBtn) els.metaCancelCreateBtn.onclick = () => closeMetaCreateModal();
if (els.metaCreateOverlay) els.metaCreateOverlay.onclick = () => closeMetaCreateModal();
if (els.metaCloseProgressBtn) els.metaCloseProgressBtn.onclick = () => closeMetaProgressModal();
if (els.metaProgressOverlay) els.metaProgressOverlay.onclick = () => closeMetaProgressModal();
if (els.metaCloseAdminBtn) els.metaCloseAdminBtn.onclick = () => closeMetaAdminModal();
if (els.metaAdminOverlay) els.metaAdminOverlay.onclick = () => closeMetaAdminModal();
if (els.metaDeleteBtn) els.metaDeleteBtn.onclick = () => deleteMetaDefinition();
if (els.metaAddItemBtn) els.metaAddItemBtn.onclick = () => {
  const nome = els.metaItemNomeInput.value.trim();
  const quantidade = Number(els.metaItemQtdInput.value || 0);
  if (!nome || quantidade <= 0) return showToast('Informe nome e quantidade válidos para o item.', 'error');
  metaDraftItems.push({ id: `item_${Date.now()}`, nome, quantidade });
  els.metaItemNomeInput.value = '';
  els.metaItemQtdInput.value = '';
  renderMetaDraftItems();
};
if (els.metaSaveBtn) els.metaSaveBtn.onclick = () => saveMetaDefinition();
if (els.metaSaveProgressBtn) els.metaSaveProgressBtn.onclick = () => saveMetaProgress(false);
if (els.metaCompleteBtn) els.metaCompleteBtn.onclick = () => saveMetaProgress(true);
