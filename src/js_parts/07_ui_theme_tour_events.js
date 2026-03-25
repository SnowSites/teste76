
const getThemeStorageKey = () => `siteTheme:${currentUser?.uid || 'anon'}`;
const defaultThemeSettings = { accent: '#ffffff', background: '#0b0c0e', text: '#f2f2f0' };

const normalizeThemeSettings = (settings = {}) => {
    const isHex = (v) => /^#[0-9a-fA-F]{6}$/.test(String(v || ''));
    return {
        accent: isHex(settings.accent) ? settings.accent : defaultThemeSettings.accent,
        background: isHex(settings.background) ? settings.background : defaultThemeSettings.background,
        text: isHex(settings.text) ? settings.text : defaultThemeSettings.text,
    };
};

const applyThemeSettings = (settings = {}) => {
    const safe = normalizeThemeSettings(settings);
    document.documentElement.style.setProperty('--accent-rgb', safe.accent);
    document.documentElement.style.setProperty('--cor-principal', safe.accent);
    document.documentElement.style.setProperty('--cor-btn-primario', safe.accent);
    document.documentElement.style.setProperty('--cor-tag-admin', safe.accent);
    document.documentElement.style.setProperty('--cor-glow-pulsante', `${safe.accent}33`);
    document.documentElement.style.setProperty('--cor-fundo', safe.background);
    document.documentElement.style.setProperty('--cor-texto', safe.text);
    if (els.accentColorInput) els.accentColorInput.value = safe.accent;
    if (els.backgroundColorInput) els.backgroundColorInput.value = safe.background;
    if (els.textColorInput) els.textColorInput.value = safe.text;
};

const loadSavedAccentColor = (fallback = null) => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(getThemeStorageKey()) || 'null'); } catch (_) { saved = null; }
    applyThemeSettings(normalizeThemeSettings(saved || fallback || defaultThemeSettings));
};

const openColorStudio = () => {
    loadSavedAccentColor(currentUserData?.themeSettings || null);
    if (els.colorStudioOverlay) els.colorStudioOverlay.style.display = 'block';
    if (els.colorStudioModal) els.colorStudioModal.style.display = 'block';
};

const closeColorStudio = () => {
    if (els.colorStudioOverlay) els.colorStudioOverlay.style.display = 'none';
    if (els.colorStudioModal) els.colorStudioModal.style.display = 'none';
};

const saveColorStudio = async () => {
    const settings = normalizeThemeSettings({
        accent: els.accentColorInput?.value || defaultThemeSettings.accent,
        background: els.backgroundColorInput?.value || defaultThemeSettings.background,
        text: els.textColorInput?.value || defaultThemeSettings.text,
    });
    localStorage.setItem(getThemeStorageKey(), JSON.stringify(settings));
    applyThemeSettings(settings);
    if (currentUser) {
        try {
            await update(ref(db, `usuarios/${currentUser.uid}`), { themeSettings: settings });
        } catch (error) {
            showToast(`Cor salva só neste navegador: ${error.message}`, 'default');
        }
    }
    showToast('Modo RGB salvo com sucesso.', 'success');
    closeColorStudio();
};

const resetColorStudio = async () => {
    localStorage.removeItem(getThemeStorageKey());
    applyThemeSettings(defaultThemeSettings);
    if (currentUser) {
        try {
            await update(ref(db, `usuarios/${currentUser.uid}`), { themeSettings: defaultThemeSettings });
        } catch (_) {}
    }
    showToast('Cores padrão restauradas.', 'success');
};

const toggleTheme = () => openColorStudio();

const updateLogoAndThemeButton = (isDarkMode) => {
    if (els.themeBtn) els.themeBtn.textContent = '🎨 Modo RGB';
    els.appLogo.src = isDarkMode ? logoDarkModeSrc : logoLightModeSrc;
    els.welcomeLogo.src = welcomeLogoSrc;
    els.historyImg.src = historyBackgroundSrc;
    loadSavedAccentColor(currentUserData?.themeSettings || null);
};

const getRoleTag = () => {
    return displayUserTag(currentUserData?.tag).toUpperCase();
};

const buildTourSteps = (roleTag) => {
    // Passo "element" aponta para uma chave do objeto els (ex: 'calcBtn')
    const base = [
        { element: 'productsContainer', title: 'Produtos', content: 'Escolha apenas os produtos que deseja calcular. Você pode digitar quantidades diferentes para cada item.' },
        { element: 'tipoValor', title: 'Tipo de valor', content: 'Aqui você define o tipo de valor da venda. Os preços e o resumo final mudam automaticamente.' },
        { element: 'calcBtn', title: 'Calcular', content: 'Depois de preencher tudo, clique aqui para gerar o valor total e os materiais necessários.' },
        { element: 'results', title: 'Materiais', content: 'Nesta área aparecem os resultados detalhados da conta, com total por produto e por material.' },
        { element: 'registerBtn', title: 'Registrar venda', content: 'Use este botão para salvar a venda no histórico. Só registre depois de conferir os dados.' },
        { element: 'toggleHistoryBtn', title: 'Histórico', content: 'No histórico você pode revisar registros, copiar para Discord, editar ou remover vendas antigas.' },
        { element: 'themeBtn', title: 'RGB', content: 'Abra o Modo RGB para personalizar destaque, fundo e letras do seu jeito.' }
    ];

    const visitante = [
        { element: 'mainCard', title: 'Visitante', content: 'Como visitante, você pode usar a calculadora, registrar vendas e acompanhar apenas os seus registros.' }
    ];

    const hells = [
        { element: 'investigacaoBtn', title: 'Dossiê', content: 'Com a tag Águias, você pode acessar a Investigação, organizar bases e consultar pessoas cadastradas.' },
        { element: 'metaBtn', title: 'Metas', content: 'Na aba Meta você acompanha objetivos da liderança, envia prints do inventário e vê se concluiu dentro do prazo.' }
    ];

    const admin = [
        { element: 'adminPanelBtn', title: 'Painel Admin', content: 'Como admin, você controla usuários, permissões, pedidos de senha, logs e ajustes gerais do sistema.' },
        { element: 'metaBtn', title: 'Metas', content: 'Crie metas semanais com itens, quantidades e prazo. Depois acompanhe quantas foram concluídas e quantas ainda não foram cumpridas.' },
        { element: 'catalogOpenEditorBtn', title: 'Alterar calculadora', content: 'Use o editor da calculadora para criar, remover e ajustar produtos sem depender do Firebase manualmente.' }
    ];

    if (roleTag === 'ADMIN') return [...base, ...admin];
    if (roleTag === 'AGUIAS') return [...base, ...hells];
    return [...base, ...visitante];
};

let tourSteps = [];

let currentStepIndex = -1; let currentTooltip = null; let tourOverlay = null;
const clearTour = () => { if(tourOverlay) { tourOverlay.classList.remove('active'); setTimeout(() => { if (tourOverlay && tourOverlay.parentNode) tourOverlay.parentNode.removeChild(tourOverlay); tourOverlay = null; }, 300); } if (currentTooltip) { currentTooltip.classList.remove('active'); setTimeout(() => { if (currentTooltip && currentTooltip.parentNode) currentTooltip.parentNode.removeChild(currentTooltip); currentTooltip = null; }, 300); } document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight')); currentStepIndex = -1; };
const showNextTourStep = () => {
    if (!tourSteps || tourSteps.length === 0) {
        showToast("Sem passos de tutorial para mostrar.", "default");
        clearTour();
        return;
    }

    // remove highlights do passo anterior
    if (currentStepIndex >= 0) {
        document.querySelectorAll('.tour-highlight').forEach(el => el.classList.remove('tour-highlight'));
        if (currentTooltip) currentTooltip.classList.remove('active');
    }

    // encontra o próximo passo com elemento existente
    let nextIndex = currentStepIndex + 1;
    let step = null;
    while (nextIndex < tourSteps.length) {
        const candidate = tourSteps[nextIndex];
        const el = els[candidate.element];
        if (el) { step = candidate; break; }
        nextIndex++;
    }

    currentStepIndex = nextIndex;

    if (!step || currentStepIndex >= tourSteps.length) {
        showToast("Tutorial concluído!", "success");
        clearTour();
        return;
    }

    const targetElement = els[step.element];

    // cria overlay na primeira etapa
    if (currentStepIndex === 0) {
        tourOverlay = document.createElement('div');
        tourOverlay.id = 'tour-overlay';
        document.body.appendChild(tourOverlay);
        setTimeout(() => tourOverlay.classList.add('active'), 10);
    }

    targetElement.classList.add('tour-highlight');

    if (currentTooltip && currentTooltip.parentNode) document.body.removeChild(currentTooltip);
    currentTooltip = document.createElement('div');
    currentTooltip.className = 'tour-tooltip';

    const pos = currentStepIndex + 1;
    const total = tourSteps.length;
    currentTooltip.innerHTML = `
        <h4>${pos}/${total}: ${step.title}</h4>
        <p>${step.content}</p>
        <div>
            <button class="tourNextBtn">${pos === total ? 'Finalizar' : 'Próximo'}</button>
            <button class="tourSkipBtn">Pular</button>
        </div>
    `;
    document.body.appendChild(currentTooltip);

    const rect = targetElement.getBoundingClientRect();
    // força layout para medir tooltip
    const ttRect = currentTooltip.getBoundingClientRect();

    let top = rect.top < ttRect.height + 20
        ? rect.bottom + window.scrollY + 10
        : rect.top + window.scrollY - ttRect.height - 10;

    let left = Math.max(10, Math.min(rect.left + window.scrollX, window.innerWidth - ttRect.width - 20));
    currentTooltip.style.top = `${top}px`;
    currentTooltip.style.left = `${left}px`;

    setTimeout(() => currentTooltip.classList.add('active'), 10);

    currentTooltip.querySelector('.tourNextBtn').onclick = showNextTourStep;
    currentTooltip.querySelector('.tourSkipBtn').onclick = clearTour;

    targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
};



// Event Listeners (Calculadora)
els.calcBtn.onclick = calculate;
els.resetBtn.onclick = clearAllFields;
els.registerBtn.onclick = registerVenda;
els.toggleHistoryBtn.onclick = () => toggleView('history');
els.toggleCalcBtn.onclick = () => toggleView('main');
els.clearHistoryBtn.onclick = clearHistory;
if (els.csvBtn) els.csvBtn.remove();
els.themeBtn.onclick = toggleTheme;
els.tutorialBtn.onclick = () => {
    if (!currentUser) {
        showToast("Faça login para iniciar o tutorial.", "default");
        return;
    }
    // garante que estamos na calculadora
    toggleView('main');

    // reinicia sempre
    clearTour();
    tourSteps = buildTourSteps(getRoleTag());
    showNextTourStep();
};
els.discordBtnCalc.onclick = () => copyDiscordMessage(false, null);
els.filtroHistorico.addEventListener('input', filterHistory);

// --- NOVO EVENT LISTENER (v13) ---
els.nomeCliente.addEventListener('change', autoFillFromDossier);

// Event Listeners (Dossiê v8)
els.investigacaoBtn.onclick = () => toggleView('dossier');
els.toggleCalcBtnDossier.onclick = () => toggleView('main');

// Nível 1 (Orgs)
els.filtroDossierOrgs.addEventListener('input', filterOrgs);
els.addOrgBtn.onclick = openAddOrgModal;

// Nível 2 (Pessoas)
els.dossierVoltarBtn.onclick = () => showDossierOrgs();
els.filtroDossierPeople.addEventListener('input', filterPeople);
els.addPessoaBtn.onclick = () => {
    const orgName = els.addPessoaBtn.dataset.orgName;
    if(orgName) { openAddDossierModal(orgName); }
};

els.dossierPeopleGrid.addEventListener('click', (e) => {
    const editBtn = e.target.closest('.edit-dossier-btn');
    const deleteBtn = e.target.closest('.delete-dossier-btn');
    const fotoLinkBtn = e.target.closest('.veiculo-foto-link'); 
    
    if (fotoLinkBtn) {
        e.preventDefault(); 
        const url = fotoLinkBtn.dataset.url;
        showImageLightbox(url);
    }
    
    if (deleteBtn) {
        const org = deleteBtn.dataset.org;
        const id = deleteBtn.dataset.id;
        removeDossierEntry(org, id);
    }
    if (editBtn) {
        const org = editBtn.dataset.org;
        const id = editBtn.dataset.id;
        openEditDossierModal(org, id);
    }
});

// Adiciona listener no grid de Orgs (para os botões nos resultados da busca de pessoas)
els.dossierOrgGrid.addEventListener('click', (e) => {
    const editBtn = e.target.closest('.edit-dossier-btn');
    const deleteBtn = e.target.closest('.delete-dossier-btn');
    const fotoLinkBtn = e.target.closest('.veiculo-foto-link');
    
    if (fotoLinkBtn) {
        e.preventDefault();
        const url = fotoLinkBtn.dataset.url;
        showImageLightbox(url);
    }
    
    if (deleteBtn) {
        const org = deleteBtn.dataset.org;
        const id = deleteBtn.dataset.id;
        removeDossierEntry(org, id);
    }
    if (editBtn) {
        const org = editBtn.dataset.org;
        const id = editBtn.dataset.id;
        openEditDossierModal(org, id);
    }
});

// Modais de Pessoas (Salvar/Cancelar)
els.saveDossierBtn.onclick = saveDossierChanges;
els.cancelDossierBtn.onclick = closeEditDossierModal;
els.editDossierOverlay.onclick = closeEditDossierModal;

els.saveNewDossierBtn.onclick = saveNewDossierEntry;
els.cancelNewDossierBtn.onclick = closeAddDossierModal;
els.addDossierOverlay.onclick = closeAddDossierModal;

// --- NOVOS Listeners do Gerenciador de Veículos (Com Edição) ---

els.addModalAddVeiculoBtn.onclick = () => adicionarOuAtualizarVeiculoTemp('addModal');
els.editModalAddVeiculoBtn.onclick = () => adicionarOuAtualizarVeiculoTemp('editModal');

els.addModalCancelVeiculoBtn.onclick = () => cancelarEdicaoVeiculo('addModal');
els.editModalCancelVeiculoBtn.onclick = () => cancelarEdicaoVeiculo('editModal');

els.addModalListaVeiculos.onclick = (e) => {
    const removeBtn = e.target.closest('.remove-veiculo-btn');
    const editBtn = e.target.closest('.edit-veiculo-btn');
    
    if (removeBtn) {
        removerVeiculoTemp(removeBtn.dataset.key, els.addModalListaVeiculos);
    }
    if (editBtn) {
        iniciarEdicaoVeiculo(editBtn.dataset.key, 'addModal');
    }
};
els.editModalListaVeiculos.onclick = (e) => {
    const removeBtn = e.target.closest('.remove-veiculo-btn');
    const editBtn = e.target.closest('.edit-veiculo-btn');
    
    if (removeBtn) {
        removerVeiculoTemp(removeBtn.dataset.key, els.editModalListaVeiculos);
    }
    if (editBtn) {
        iniciarEdicaoVeiculo(editBtn.dataset.key, 'editModal');
    }
};
// --- FIM ---

// Modais de Orgs
els.saveOrgBtn.onclick = saveOrg;
els.deleteOrgBtn.onclick = deleteOrg;
els.cancelOrgBtn.onclick = closeOrgModal;
els.orgModalOverlay.onclick = closeOrgModal;

// NOVO (Lightbox)
els.imageLightboxOverlay.onclick = closeImageLightbox;

// Admin
els.migrateDossierBtn.onclick = migrateVendasToDossier;
els.migrateVeiculosBtn.onclick = migrateVeiculosData; 
els.toggleCalcBtnAdmin.onclick = () => toggleView('main'); 

// --- NOVO LISTENER: Salvar Texto do Painel Inferior ---
els.saveBottomPanelTextBtn.onclick = () => {
    const newText = els.bottomPanelText.value.trim();
    updateGlobalLayout('bottomPanelText', newText);
    showToast("Mensagem do rodapé salva!", "success");
};
// --- FIM NOVO LISTENER ---



if (els.closeColorStudioBtn) els.closeColorStudioBtn.onclick = closeColorStudio;
if (els.colorStudioOverlay) els.colorStudioOverlay.onclick = closeColorStudio;
if (els.saveColorStudioBtn) els.saveColorStudioBtn.onclick = saveColorStudio;
if (els.resetColorStudioBtn) els.resetColorStudioBtn.onclick = resetColorStudio;
if (els.accentColorInput) els.accentColorInput.addEventListener('input', (e) => applyAccentColor(e.target.value));
if (els.historyTableWrapper && els.historyScrollTop) {
  els.historyScrollTop.addEventListener('scroll', () => { els.historyTableWrapper.scrollLeft = els.historyScrollTop.scrollLeft; }, { passive: true });
  els.historyTableWrapper.addEventListener('scroll', () => { els.historyScrollTop.scrollLeft = els.historyTableWrapper.scrollLeft; }, { passive: true });
  window.addEventListener('resize', syncHistoryHorizontalScroll, { passive: true });
}
