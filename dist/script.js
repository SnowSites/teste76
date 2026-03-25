/* build: 2026-03-25T23:14:54.905885Z | sha1:c600933def */
// ===== 00_prelude.js =====
/* Você pode salvar este conteúdo em um arquivo chamado, por exemplo, script.js */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, sendPasswordResetEmail, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
// IMPORTADO 'update'
import { getDatabase, ref, set, push, onValue, remove, get, query, orderByChild, equalTo, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  
  apiKey: "AIzaSyDjKWhZpPwOz1nI548I8wL6Fk5IH8HdUZg", 
  authDomain: "testesite-4f796.firebaseapp.com",
  databaseURL: "https://testesite-4f796-default-rtdb.firebaseio.com",
  projectId: "testesite-4f796",
  storageBucket: "testesite-4f796.firebasestorage.app",
  messagingSenderId: "1037607207129",
  appId: "1:1037607207129:web:8da88751d63e426c517ec8",
  measurementId: "G-GQ95GG323R"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

let vendas = [];
let vendaEmEdicaoId = null;
let vendaOriginalRegistradoPor = null;
let vendaOriginalRegistradoPorId = null;
let vendaOriginalTimestamp = null;
let vendaOriginalDataHora = null;
let vendaOriginalDossierOrg = null; 

// NOVAS VARIÁVEIS GLOBAIS PARA SINCRONIZAÇÃO
let vendaOriginalCliente = null;
let vendaOriginalOrganizacao = null;

let currentUser = null;
let currentUserData = null; 

// NOVO: Variável global para armazenar o status online de todos os usuários
let globalOnlineStatus = {}; 

let globalAllOrgs = []; 
let globalCurrentPeople = [];
let currentNotifications = [];
let notificationsUnsubscribe = null;
let sortableInstance = null; 
let orgSortableInstance = null; 

// --- NOVO (Gerenciador de Veículos) ---
// Armazena temporariamente os veículos ao editar/adicionar um modal
let tempVeiculos = {};
// Armazena a chave do veículo sendo editado no modal
let veiculoEmEdicaoKey = null; 
// --- FIM ---

// --- CATÁLOGO (configurável pelo Admin via Firebase) ---
// Catálogo inicial vazio.
// Assim, se o admin apagar tudo ou resetar o catálogo, nenhum produto antigo volta sozinho.
const defaultPerUnit = {};
const defaultValores = {};
const defaultLabels = {};

// Runtime (o app usa estes objetos)
let perUnit = structuredClone(defaultPerUnit);
let valores = structuredClone(defaultValores);
let productLabels = structuredClone(defaultLabels);



const normalizeUserTag = (tag) => {
  const raw = String(tag || '').trim().toLowerCase();
  if (raw === 'admin' || raw === 'adm') return 'admin';
  if (raw === 'aguias' || raw === 'aguia' || raw === 'águias' || raw === 'águia' || raw === 'hells' || raw === "hell's") return 'aguias';
  return 'visitante';
};

const displayUserTag = (tag) => {
  const normalized = normalizeUserTag(tag);
  if (normalized === 'admin') return 'admin';
  if (normalized === 'aguias') return 'aguias';
  return 'visitante';
};

const permissionLabelMap = {
  viewDashboard: 'Ver dashboard',
  manageUsers: 'Gerenciar usuários',
  manageCatalog: 'Editar calculadora',
  manageDossies: 'Gerenciar dossiês',
  exportData: 'Acessar histórico completo',
  manageLayout: 'Alterar layout global',
  sendNotifications: 'Enviar notificações',
  viewAuditLogs: 'Ver logs administrativos'
};

const adminActionLabelMap = {
  delete_user: 'Exclusão de usuário',
  update_permission: 'Alteração de permissão',
  update_tag: 'Alteração de tag',
  update_layout: 'Alteração de layout',
  approve_password_reset: 'Aprovação de redefinição',
  deny_password_reset: 'Recusa de redefinição',
  request_password_reset: 'Pedido de redefinição',
  mark_notifications_read: 'Leitura de notificações',
  save_profile: 'Atualização de perfil',
  create_meta: 'Criação de meta',
  delete_meta: 'Exclusão de meta'
};

const adminDetailLabelMap = {
  targetUid: 'UID destino',
  targetName: 'Usuário',
  permission: 'Permissão',
  enabled: 'Ativada',
  tag: 'Tag',
  role: 'Perfil',
  key: 'Chave',
  value: 'Valor',
  username: 'Usuário',
  email: 'Email',
  requestId: 'Pedido',
  status: 'Status',
  title: 'Título',
  deadlineDays: 'Prazo (dias)',
  itemCount: 'Quantidade de itens',
  metaId: 'Meta'
};

const normalizeUserRole = (role, tag = null) => {
  const rawRole = String(role || '').trim().toLowerCase();
  if (rawRole === 'admin') return 'admin';
  return normalizeUserTag(tag) === 'admin' ? 'admin' : 'user';
};

const isAdminUser = (userData) => normalizeUserRole(userData?.role, userData?.tag) === 'admin';
const isGroupUser = (userData) => normalizeUserTag(userData?.tag) === 'aguias';
const canAccessInternalArea = (userData) => isAdminUser(userData) || isGroupUser(userData);

const getUserPermissions = (userData) => ({
  viewDashboard: isAdminUser(userData),
  manageUsers: isAdminUser(userData),
  manageCatalog: isAdminUser(userData),
  manageDossies: canAccessInternalArea(userData),
  exportData: canAccessInternalArea(userData),
  manageLayout: isAdminUser(userData),
  sendNotifications: isAdminUser(userData),
  viewAuditLogs: isAdminUser(userData),
  ...(userData?.permissoes || {})
});
const userCan = (permissionKey, userData = currentUserData) => !!getUserPermissions(userData)[permissionKey];


const setButtonLoading = (button, isLoading, customLabel = null) => {
  if (!button) return;
  if (isLoading) {
    if (!button.dataset.originalLabel) button.dataset.originalLabel = button.innerHTML;
    button.disabled = true;
    button.classList.add('is-loading');
    button.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span>${customLabel || button.dataset.loadingLabel || 'Carregando...'}`;
  } else {
    button.disabled = false;
    button.classList.remove('is-loading');
    if (button.dataset.originalLabel) button.innerHTML = button.dataset.originalLabel;
  }
};

const setContainerLoading = (container, message = 'Carregando...') => {
  if (!container) return;
  container.innerHTML = `<div class="section-loading"><span class="btn-spinner" aria-hidden="true"></span><span>${message}</span></div>`;
};

const adminLogAction = async (action, details = {}) => {
  if (!currentUser) return;
  const actorTag = displayUserTag(currentUserData?.tag);
  if (!(actorTag === 'admin' || userCan('viewAuditLogs'))) return;
  try {
    await push(ref(db, 'adminLogs'), {
      action,
      actorUid: currentUser.uid,
      actorName: currentUser.displayName || currentUserData?.displayName || 'Administrador',
      actorTag,
      details,
      createdAt: Date.now()
    });
  } catch (error) {
    console.warn('Falha ao gravar log admin:', error.message);
  }
};

const sanitizeNumber = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const deepMergeCatalog = (base, patch) => {
  const out = structuredClone(base);
  if (!patch || typeof patch !== 'object') return out;

  Object.keys(patch).forEach(k => {
    const pv = patch[k];
    if (pv && typeof pv === 'object' && !Array.isArray(pv)) {
      out[k] = out[k] && typeof out[k] === 'object' ? deepMergeCatalog(out[k], pv) : structuredClone(pv);
    } else {
      out[k] = pv;
    }
  });
  return out;
};

const normalizeCatalogConfig = (raw) => {
  // Se não houver configuração salva, usa o catálogo padrão completo.
  if (!raw || typeof raw !== 'object' || (!raw.perUnit && !raw.valores && !raw.labels && !raw.nomes && !raw.labelsMap)) {
    return {
      perUnit: structuredClone(defaultPerUnit),
      valores: structuredClone(defaultValores),
      labels: structuredClone(defaultLabels),
    };
  }

  const toNumbers = (obj) => {
    const out = {};
    Object.entries(obj || {}).forEach(([k, v]) => {
      if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = toNumbers(v);
      else out[k] = sanitizeNumber(v, 0);
    });
    return out;
  };

  const safePerUnit = toNumbers(raw.perUnit || {});
  const safeValores = toNumbers(raw.valores || {});

  // Mantém somente produtos realmente existentes no catálogo salvo.
  const productKeys = Array.from(new Set([
    ...Object.keys(safePerUnit || {}),
    ...Object.keys(safeValores || {}),
  ])).filter(Boolean);

  const labelsSource = (raw.labels || raw.nomes || raw.labelsMap || {});
  const labels = {};
  productKeys.forEach((key) => {
    const fallback = capitalizeText(String(key).replace(/_/g, ' '));
    labels[key] = String(labelsSource[key] ?? fallback).trim();
    if (!safePerUnit[key]) safePerUnit[key] = {};
    if (!safeValores[key]) safeValores[key] = {};
  });

  return {
    perUnit: safePerUnit,
    valores: safeValores,
    labels,
  };
};

const applyCatalogConfig = (raw) => {
  const cfg = normalizeCatalogConfig(raw);
  perUnit = cfg.perUnit;
  valores = cfg.valores;
  productLabels = cfg.labels || {};
  // Notifica outras partes do app que o catálogo mudou
  document.dispatchEvent(new CustomEvent('catalogUpdated'));
};

// Notifica outras partes do app que o catálogo mudou (ex.: renderização dinâmica de produtos)
document.dispatchEvent(new CustomEvent('catalogUpdated'));


const listenCatalogConfig = () => {
  // Atualiza em tempo real para todos os usuários
  const cfgRef = ref(db, 'config/catalog');
  onValue(cfgRef, (snap) => {
    applyCatalogConfig(snap.exists() ? snap.val() : null);
  });
};
// --- FIM CATÁLOGO ---

const valorDescricao = {
    'limpo': 'Dinheiro Limpo',
    'sujo': 'Dinheiro Sujo',
    'limpo_alianca': 'Limpo (Aliança)',
    'sujo_alianca': 'Sujo (Aliança)'
};

const logoLightModeSrc = "assets/img/logo-aguias-mc.png?v=7";
const logoDarkModeSrc = "assets/img/logo-aguias-mc.png?v=7";
const historyBackgroundSrc = "assets/img/logo-aguias-mc.png?v=7";
const welcomeLogoSrc = "assets/img/logo-aguias-mc.png?v=7";

const els = {
  qtyTickets: document.getElementById('qtyTickets'),
  qtyTablets: document.getElementById('qtyTablets'),
  qtyNitro: document.getElementById('qtyNitro'),
  productsContainer: document.getElementById('productsContainer'),
  tipoValor: document.getElementById('tipoValor'),
  nomeCliente: document.getElementById('nomeCliente'),
  organizacao: document.getElementById('organizacao'),
  organizacaoTipo: document.getElementById('organizacaoTipo'),
  telefone: document.getElementById('telefone'),
  carroVeiculo: document.getElementById('carroVeiculo'), 
  placaVeiculo: document.getElementById('placaVeiculo'),
  negociadoras: document.getElementById('negociadoras'),
  vendaValorObs: document.getElementById('vendaValorObs'),
  dataVenda: document.getElementById('dataVenda'),
  filtroHistorico: document.getElementById('filtroHistorico'),
  historyTableWrapper: document.getElementById('historyTableWrapper'),
  historyScrollTop: document.getElementById('historyScrollTop'),
  historyScrollTopInner: document.getElementById('historyScrollTopInner'),
  resultsBody: document.getElementById('resultsBody'),
  valuesBody: document.getElementById('valuesBody'),
  valorTotalGeral: document.getElementById('valorTotalGeral'),
  results: document.getElementById('results'),
  mainCard: document.getElementById('mainCard'),
  historyCard: document.getElementById('historyCard'),
  salesHistory: document.getElementById('salesHistory'),
  calcBtn: document.getElementById('calcBtn'),
  resetBtn: document.getElementById('resetBtn'),
  registerBtn: document.getElementById('registerBtn'),
  toggleHistoryBtn: document.getElementById('toggleHistoryBtn'),
  toggleCalcBtn: document.getElementById('toggleCalcBtn'),
  clearHistoryBtn: document.getElementById('clearHistoryBtn'),
  csvBtn: document.getElementById('csvBtn'),
  discordBtnCalc: document.getElementById('discordBtnCalc'),
  themeBtn: document.getElementById('themeBtn'),
  accentColorInput: document.getElementById('accentColorInput'),
  backgroundColorInput: document.getElementById('backgroundColorInput'),
  textColorInput: document.getElementById('textColorInput'),
  colorStudioOverlay: document.getElementById('colorStudioOverlay'),
  colorStudioModal: document.getElementById('colorStudioModal'),
  saveColorStudioBtn: document.getElementById('saveColorStudioBtn'),
  resetColorStudioBtn: document.getElementById('resetColorStudioBtn'),
  closeColorStudioBtn: document.getElementById('closeColorStudioBtn'),
  tutorialBtn: document.getElementById('tutorialBtn'),
  logoLink: document.getElementById('logoLink'),
  appLogo: document.getElementById('appLogo'),
  historyImg: document.getElementById('historyImg'),
  welcomeScreen: document.getElementById('welcomeScreen'),
  enterBtn: document.getElementById('enterBtn'),
  welcomeLogo: document.getElementById('welcomeLogo'),
  authScreen: document.getElementById('authScreen'),
  username: document.getElementById('username'),
  password: document.getElementById('password'),
  loginBtn: document.getElementById('loginBtn'),
  registerUserBtn: document.getElementById('registerUserBtn'),
  authMessage: document.getElementById('authMessage'),
  logoutBtn: document.getElementById('logoutBtn'),
  profileBtn: document.getElementById('profileBtn'),
  notificationsBtn: document.getElementById('notificationsBtn'),
  notificationsBadge: document.getElementById('notificationsBadge'),
  mainTitle: document.getElementById('mainTitle'),
  forgotPasswordLink: document.getElementById('forgotPasswordLink'),
  togglePasswordBtn: document.getElementById('togglePasswordBtn'),
  
  adminPanelBtn: document.getElementById('adminPanelBtn'),
  adminPanel: document.getElementById('adminPanel'),
  adminUserListBody: document.getElementById('adminUserListBody'),
  adminUserSearch: document.getElementById('adminUserSearch'),
  adminRefreshBtn: document.getElementById('adminRefreshBtn'),
  adminLogsList: document.getElementById('adminLogsList'),
  passwordResetRequestsList: document.getElementById('passwordResetRequestsList'),
  passwordResetRefreshBtn: document.getElementById('passwordResetRefreshBtn'),
  adminLogsRefreshBtn: document.getElementById('adminLogsRefreshBtn'),
  statTotalUsers: document.getElementById('statTotalUsers'),
  statAdmins: document.getElementById('statAdmins'),
  statÁguias: document.getElementById('statÁguias'),
  statVisitantes: document.getElementById('statVisitantes'),
  statOnlineUsers: document.getElementById('statOnlineUsers'),
  statVendas: document.getElementById('statVendas'),
  statDossies: document.getElementById('statDossies'),
  statOrganizacoes: document.getElementById('statOrganizacoes'),
  toggleCalcBtnAdmin: document.getElementById('toggleCalcBtnAdmin'), 
  
  // --- Novos Elementos Admin
  onlineUsersCount: document.getElementById('onlineUsersCount'),
  layoutToggleNightMode: document.getElementById('layoutToggleNightMode'),
  layoutToggleBottomPanel: document.getElementById('layoutToggleBottomPanel'),
  bottomPanelText: document.getElementById('bottomPanelText'),
  saveBottomPanelTextBtn: document.getElementById('saveBottomPanelTextBtn'),
  bottomPanelDisplay: document.getElementById('bottomPanelDisplay'), // O <span> no rodapé
  // --- Fim Novos Elementos Admin
  
  bottomPanel: document.getElementById('bottomPanel'),
  notificationsDrawer: document.getElementById('notificationsDrawer'),
  notificationsList: document.getElementById('notificationsList'),
  markNotificationsReadBtn: document.getElementById('markNotificationsReadBtn'),
  closeNotificationsBtn: document.getElementById('closeNotificationsBtn'),
  profileOverlay: document.getElementById('profileOverlay'),
  profileModal: document.getElementById('profileModal'),
  profilePhotoPreview: document.getElementById('profilePhotoPreview'),
  profileDisplayName: document.getElementById('profileDisplayName'),
  profilePhotoURL: document.getElementById('profilePhotoURL'),
  profileEmail: document.getElementById('profileEmail'),
  profileTag: document.getElementById('profileTag'),
  saveProfileBtn: document.getElementById('saveProfileBtn'),
  closeProfileBtn: document.getElementById('closeProfileBtn'),
  deployCard: document.getElementById('deployCard'),
  closeDeployCardBtn: document.getElementById('closeDeployCardBtn'),
  userStatus: document.getElementById('userStatus'),
  
  investigacaoBtn: document.getElementById('investigacaoBtn'),

  metaBtn: document.getElementById('metaBtn'),
  metaCard: document.getElementById('metaCard'),
  metaOpenCreateBtn: document.getElementById('metaOpenCreateBtn'),
  metaRefreshBtn: document.getElementById('metaRefreshBtn'),
  toggleCalcBtnMeta: document.getElementById('toggleCalcBtnMeta'),
  metaSummary: document.getElementById('metaSummary'),
  metaList: document.getElementById('metaList'),
  metaCreateOverlay: document.getElementById('metaCreateOverlay'),
  metaCreateModal: document.getElementById('metaCreateModal'),
  metaTituloInput: document.getElementById('metaTituloInput'),
  metaDescricaoInput: document.getElementById('metaDescricaoInput'),
  metaPrazoInput: document.getElementById('metaPrazoInput'),
  metaItemNomeInput: document.getElementById('metaItemNomeInput'),
  metaItemQtdInput: document.getElementById('metaItemQtdInput'),
  metaAddItemBtn: document.getElementById('metaAddItemBtn'),
  metaCreateItemsList: document.getElementById('metaCreateItemsList'),
  metaSaveBtn: document.getElementById('metaSaveBtn'),
  metaCancelCreateBtn: document.getElementById('metaCancelCreateBtn'),
  metaProgressOverlay: document.getElementById('metaProgressOverlay'),
  metaProgressModal: document.getElementById('metaProgressModal'),
  metaProgressTitle: document.getElementById('metaProgressTitle'),
  metaProgressInfo: document.getElementById('metaProgressInfo'),
  metaProgressItems: document.getElementById('metaProgressItems'),
  metaProgressNotes: document.getElementById('metaProgressNotes'),
  metaProgressImages: document.getElementById('metaProgressImages'),
  metaProgressExistingImages: document.getElementById('metaProgressExistingImages'),
  metaSaveProgressBtn: document.getElementById('metaSaveProgressBtn'),
  metaCompleteBtn: document.getElementById('metaCompleteBtn'),
  metaCloseProgressBtn: document.getElementById('metaCloseProgressBtn'),
  metaAdminOverlay: document.getElementById('metaAdminOverlay'),
  metaAdminModal: document.getElementById('metaAdminModal'),
  metaAdminTitle: document.getElementById('metaAdminTitle'),
  metaAdminBody: document.getElementById('metaAdminBody'),
  metaDeleteBtn: document.getElementById('metaDeleteBtn'),
  metaCloseAdminBtn: document.getElementById('metaCloseAdminBtn'),
  dossierCard: document.getElementById('dossierCard'),
  toggleCalcBtnDossier: document.getElementById('toggleCalcBtnDossier'),
  
  dossierOrgContainer: document.getElementById('dossierOrgContainer'),
  filtroDossierOrgs: document.getElementById('filtroDossierOrgs'),
  addOrgBtn: document.getElementById('addOrgBtn'),
  dossierOrgGrid: document.getElementById('dossierOrgGrid'),
  
  dossierPeopleContainer: document.getElementById('dossierPeopleContainer'),
  dossierPeopleTitle: document.getElementById('dossierPeopleTitle'),
  dossierVoltarBtn: document.getElementById('dossierVoltarBtn'),
  filtroDossierPeople: document.getElementById('filtroDossierPeople'),
  addPessoaBtn: document.getElementById('addPessoaBtn'),
  dossierPeopleGrid: document.getElementById('dossierPeopleGrid'),
  
  migrateDossierBtn: document.getElementById('migrateDossierBtn'),
  migrateVeiculosBtn: document.getElementById('migrateVeiculosBtn'), 
  
  editDossierOverlay: document.getElementById('editDossierOverlay'),
  editDossierModal: document.getElementById('editDossierModal'),
  editDossierOrg: document.getElementById('editDossierOrg'),
  editDossierId: document.getElementById('editDossierId'),
  editDossierNome: document.getElementById('editDossierNome'),
  editDossierNumero: document.getElementById('editDossierNumero'),
  editDossierCargo: document.getElementById('editDossierCargo'),
  editDossierFotoUrl: document.getElementById('editDossierFotoUrl'),
  editDossierInstagram: document.getElementById('editDossierInstagram'), 
  saveDossierBtn: document.getElementById('saveDossierBtn'),
  cancelDossierBtn: document.getElementById('cancelDossierBtn'),
  
  // -- Novos elementos (Modal Editar)
  editModalCarroNome: document.getElementById('editModalCarroNome'),
  editModalCarroPlaca: document.getElementById('editModalCarroPlaca'),
  editModalCarroFoto: document.getElementById('editModalCarroFoto'), 
  editModalAddVeiculoBtn: document.getElementById('editModalAddVeiculoBtn'),
  editModalCancelVeiculoBtn: document.getElementById('editModalCancelVeiculoBtn'), 
  editModalListaVeiculos: document.getElementById('editModalListaVeiculos'),
  
  addDossierOverlay: document.getElementById('addDossierOverlay'),
  addDossierModal: document.getElementById('addDossierModal'),
  addDossierOrganizacao: document.getElementById('addDossierOrganizacao'),
  addDossierNome: document.getElementById('addDossierNome'),
  addDossierNumero: document.getElementById('addDossierNumero'),
  addDossierCargo: document.getElementById('addDossierCargo'),
  addDossierFotoUrl: document.getElementById('addDossierFotoUrl'),
  saveNewDossierBtn: document.getElementById('saveNewDossierBtn'),
  cancelNewDossierBtn: document.getElementById('cancelNewDossierBtn'),

  // -- Novos elementos (Modal Adicionar)
  addModalCarroNome: document.getElementById('addModalCarroNome'),
  addModalCarroPlaca: document.getElementById('addModalCarroPlaca'),
  addModalCarroFoto: document.getElementById('addModalCarroFoto'), 
  addModalAddVeiculoBtn: document.getElementById('addModalAddVeiculoBtn'),
  addModalCancelVeiculoBtn: document.getElementById('addModalCancelVeiculoBtn'), 
  addModalListaVeiculos: document.getElementById('addModalListaVeiculos'),
  
  orgModalOverlay: document.getElementById('orgModalOverlay'),
  orgModal: document.getElementById('orgModal'),
  orgModalTitle: document.getElementById('orgModalTitle'),
  editOrgId: document.getElementById('editOrgId'),
  orgNome: document.getElementById('orgNome'),
  orgFotoUrl: document.getElementById('orgFotoUrl'),
  orgInfo: document.getElementById('orgInfo'),
  saveOrgBtn: document.getElementById('saveOrgBtn'),
  cancelOrgBtn: document.getElementById('cancelOrgBtn'),
  deleteOrgBtn: document.getElementById('deleteOrgBtn'),
  
  // --- NOVOS ELEMENTOS DO LIGHTBOX ---
  imageLightboxOverlay: document.getElementById('imageLightboxOverlay'),
  imageLightboxModal: document.getElementById('imageLightboxModal'),
  lightboxImg: document.getElementById('lightboxImg'),

  // --- CATÁLOGO (Admin) ---
  catalogConfigTextarea: document.getElementById('catalogConfigTextarea'),
  catalogLoadBtn: document.getElementById('catalogLoadBtn'),
  catalogSaveBtn: document.getElementById('catalogSaveBtn'),
  catalogResetBtn: document.getElementById('catalogResetBtn'),
  catalogOpenEditorBtn: document.getElementById('catalogOpenEditorBtn')

};



;
// ---- build separator ----

// ===== 01_layout_online.js =====
// =================================================================
// INÍCIO: NOVAS FUNÇÕES DE CONFIGURAÇÃO GLOBAL E STATUS ONLINE
// =================================================================

const globalLayoutRef = ref(db, 'configuracoesGlobais/layout');

// Listener que atualiza o layout para todos os usuários
onValue(globalLayoutRef, (snapshot) => {
    if (!snapshot.exists()) {
        console.warn("Nó /configuracoesGlobais/layout não encontrado. Criando...");
        if (isAdminUser(currentUserData)) {
             set(globalLayoutRef, { enableNightMode: true, enableBottomPanel: false, bottomPanelText: 'Este é o painel inferior.' });
        }
        return;
    }
    const settings = snapshot.val();
    
    if (els.themeBtn) {
        els.themeBtn.style.display = settings.enableNightMode ? 'block' : 'none';
        themeBtn.textContent = '🎨 Modo RGB';
        if (!settings.enableNightMode && document.body.classList.contains('dark')) {
            document.body.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
    }
    
    if (els.bottomPanel) {
        els.bottomPanel.style.display = settings.enableBottomPanel ? 'flex' : 'none';
        // Atualiza a mensagem no rodapé para todos
        els.bottomPanelDisplay.textContent = settings.bottomPanelText || 'Este é o painel inferior.'; 
    }
    
    // Atualiza o input de texto no Painel Admin (se estiver visível)
    if (els.adminPanel.style.display !== 'none' && els.bottomPanelText) {
         els.bottomPanelText.value = settings.bottomPanelText || '';
    }

}, (error) => {
    if(error.code !== "PERMISSION_DENIED") {
        showToast(`Erro ao carregar configurações de layout: ${error.message}`, 'error');
    }
});

/**
 * Atualiza a última atividade do usuário logado a cada 30 segundos.
 * Usado para rastrear usuários "online".
 */
const updateUserActivity = async () => {
    if (currentUser) {
        const activityRef = ref(db, `onlineStatus/${currentUser.uid}`);
        const resolvedTag = displayUserTag(currentUserData?.tag);
        const resolvedName = currentUserData?.displayName || currentUser.displayName || 'Sem nome';

        update(activityRef, {
            lastActive: Date.now(),
            displayName: resolvedName,
            tag: resolvedTag
        }).catch(e => {
             console.warn("Erro ao registrar atividade online:", e.message);
        });

        setTimeout(updateUserActivity, 30000);
    }
};

/**
 * Formata o tempo de inatividade em minutos, horas ou segundos.
 */
const formatInactivityTime = (inactivityMs) => {
    const seconds = Math.floor(inactivityMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (seconds < 5) {
        return "Agora";
    }
    if (seconds < 60) {
        return `${seconds} Segundos`;
    }
    if (minutes < 60) {
        return `${minutes} Minuto${minutes > 1 ? 's' : ''}`;
    }
    
    const remainingMinutes = minutes % 60;
    if (hours < 2) {
         return `1 Hora e ${remainingMinutes} Minutos`;
    }
    return `${hours} Horas e ${remainingMinutes} Minutos`;
}

/**
 * Monitora e armazena o status de atividade em tempo real.
 */
const monitorOnlineStatus = () => {
    const statusRef = ref(db, 'onlineStatus');
    
    // Remove listener anterior se existir
    if (monitorOnlineStatus.listener) {
        monitorOnlineStatus.listener();
    }
    
    const listener = onValue(statusRef, (snapshot) => {
        const now = Date.now();
        let activeCount = 0;
        globalOnlineStatus = {}; 
        
        if (snapshot.exists()) {
            snapshot.forEach(child => {
                const uid = child.key;
                const userStatus = child.val();
                const inactivity = now - userStatus.lastActive;
                const isOnline = inactivity < 60000; // 60 segundos
                
                if (isOnline) {
                    activeCount++;
                }

                globalOnlineStatus[uid] = {
                    isOnline: isOnline,
                    inactivity: inactivity,
                    lastActive: userStatus.lastActive
                };
            });
        }
        
        els.onlineUsersCount.textContent = activeCount.toString();
        
        // Se o Painel Admin estiver aberto, forçamos a atualização da lista
        if (els.adminPanel.style.display !== 'none') {
            loadAdminPanel(false); // Atualiza a lista na tabela sem recarregar tudo.
        }

    }, (error) => {
        if(error.code !== "PERMISSION_DENIED") {
            console.error("Erro ao monitorar status online:", error);
        }
    });
    
    monitorOnlineStatus.listener = listener;
};

// =================================================================
// FIM: NOVAS FUNÇÕES DE CONFIGURAÇÃO GLOBAL E STATUS ONLINE
// =================================================================




;
// ---- build separator ----

// ===== 02_core_utils_calc_history.js =====
const formatCurrency = (value) => {
  if (typeof value !== 'number' || isNaN(value)) { return 'R$ 0'; }
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

// =================================================================
// INÍCIO: ALTERAÇÃO (Correção do CPF e NKT)
// =================================================================
const capitalizeText = (text) => {
    if (!text) return '';
    
    const upperText = text.toUpperCase();
    
    // Exceções para Acrônimos (CNPJ, CPF, OUTROS, NKT)
    if (upperText === 'CPF' || upperText === 'OUTROS' || upperText === 'CNPJ' || upperText === 'NKT') {
        return upperText;
    }
    if (text === 'dinheiro sujo') return 'Dinheiro Sujo';
    
    // Lógica original (Capitalização de Sentença/Palavra)
    return text.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
};
// =================================================================
// FIM: ALTERAÇÃO
// =================================================================

const showToast = (message, type = 'default', duration = 3000) => {
  const toastContainer = document.getElementById('toast-container');
  if (!toastContainer) return;
  const existingToasts = Array.from(toastContainer.children || []);
  const duplicate = existingToasts.find(t => t.textContent === message && t.classList.contains(type));
  if (duplicate) {
    duplicate.classList.add('show');
    return;
  }
  while (toastContainer.children.length >= 3) {
    toastContainer.removeChild(toastContainer.firstElementChild);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => { toast.classList.add('show'); }, 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 300);
  }, duration);
};

const getQty = (element) => Math.max(0, parseInt(element.value) || 0);

const PREFIX = "(055) ";
const phoneMask = (value) => {
    let digits = value.replace(/\D/g, ""); 
    if (digits.startsWith("055")) { digits = digits.substring(3); }
    digits = digits.substring(0, 6); 
    let formattedNumber = digits.length > 3 ? `${digits.substring(0, 3)}-${digits.substring(3)}` : digits;
    return PREFIX + formattedNumber;
}

const camposTelefone = [els.telefone, els.editDossierNumero, els.addDossierNumero];

camposTelefone.forEach(campo => {
    if (campo) {
        campo.addEventListener('input', (e) => {
            e.target.value = e.target.value.length < PREFIX.length ? PREFIX : phoneMask(e.target.value);
        });
        campo.addEventListener('focus', (e) => {
            if (!e.target.value || e.target.value.length < PREFIX.length) { e.target.value = PREFIX; }
        });
    }
});

const atualizarRelogio = () => {
    const agora = new Date();
    const dia = String(agora.getDate()).padStart(2, '0');
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    const ano = agora.getFullYear();
    const horas = String(agora.getHours()).padStart(2, '0');
    const minutos = String(agora.getMinutes()).padStart(2, '0');
    els.dataVenda.value = `${dia}/${mes}/${ano} ${horas}:${minutos}`;
};
atualizarRelogio();
setInterval(atualizarRelogio, 30000);

const camposParaCapitalizar = [ 
    els.nomeCliente, els.organizacao, els.negociadoras, els.vendaValorObs, 
    els.carroVeiculo, 
    els.addDossierNome, els.addDossierOrganizacao, els.addDossierCargo, 
    els.editDossierNome, els.editDossierCargo, 
    els.orgNome,
    els.addModalCarroNome, els.editModalCarroNome 
];
camposParaCapitalizar.forEach(campo => {
  if (campo) {
    campo.addEventListener('input', (e) => {
      const { selectionStart, selectionEnd } = e.target;
      e.target.value = capitalizeText(e.target.value);
      e.target.setSelectionRange(selectionStart, selectionEnd);
    });
  }
});

// NÃO CAPITALIZAR INSTAGRAM
if (els.editDossierInstagram) {
    els.editDossierInstagram.addEventListener('input', (e) => {
      // Deixa o usuário digitar livremente
    });
}

// ----------------------------
// Produtos dinâmicos (baseado no catálogo configurável)
// ----------------------------
const getCatalogProducts = () => {
  const fromValores = Object.keys(valores || {});
  const fromPerUnit = Object.keys(perUnit || {});
  const set = new Set([...fromValores, ...fromPerUnit]);
  return Array.from(set).filter(Boolean).sort((a,b)=>a.localeCompare(b));
};

const prettyProductName = (key) => {
  const k = String(key);
  if (typeof productLabels === 'object' && productLabels && productLabels[k]) return productLabels[k];
  return capitalizeText(k.replace(/_/g,' '));
};

const renderProductInputs = () => {
  // Se o HTML ainda tiver os inputs antigos, o app continua funcionando.
  if (!els.productsContainer) return;

  const products = getCatalogProducts();
  els.productsContainer.innerHTML = products.map((p) => `
    <div>
      <label>Quantidade de ${prettyProductName(p)}</label>
      <input class="product-qty-input" data-product="${p}" type="number" min="0" value="">
    </div>
  `).join('');

  // Recalcula ao digitar
  els.productsContainer.querySelectorAll('input.product-qty-input').forEach(inp => {
    inp.addEventListener('input', () => calculate());
  });
};

// Renderiza quando o catálogo mudar (Admin salvou / Firebase atualizou)
document.addEventListener('catalogUpdated', () => {
  renderProductInputs();
  // Se já tinha algo digitado nos campos antigos, mantém a compatibilidade.
  calculate();
});

const readQtyByProduct = () => {
  const qtyByProduct = {};
  // Preferência: inputs dinâmicos
  if (els.productsContainer) {
    els.productsContainer.querySelectorAll('input.product-qty-input').forEach(inp => {
      const key = inp.dataset.product;
      const qty = Math.max(0, parseInt(inp.value) || 0);
      if (qty > 0) qtyByProduct[key] = qty;
    });
  } else {
    // Fallback para o layout antigo
    if (els.qtyTickets) qtyByProduct.tickets = Math.max(0, parseInt(els.qtyTickets.value) || 0);
    if (els.qtyTablets) qtyByProduct.tablets = Math.max(0, parseInt(els.qtyTablets.value) || 0);
    if (els.qtyNitro) qtyByProduct.nitro = Math.max(0, parseInt(els.qtyNitro.value) || 0);
    Object.keys(qtyByProduct).forEach(k => { if (qtyByProduct[k] <= 0) delete qtyByProduct[k]; });
  }
  return qtyByProduct;
};

const calculate = () => {
  const tipoValor = els.tipoValor.value;

  const qtyByProduct = readQtyByProduct();

  const totalQuantities = {};
  let totalValue = 0;
  const productValues = [];

  Object.entries(qtyByProduct).forEach(([productKey, qty]) => {
    const recipe = perUnit?.[productKey] || {};
    Object.entries(recipe).forEach(([materialKey, perOne]) => {
      const add = qty * (Number(perOne) || 0);
      if (add <= 0) return;
      totalQuantities[materialKey] = (totalQuantities[materialKey] || 0) + add;
    });

    const pricePer = Number(valores?.[productKey]?.[tipoValor] ?? 0) || 0;
    const value = qty * pricePer;
    totalValue += value;
    productValues.push({ product: `${prettyProductName(productKey)} (${qty} und.)`, value });
  });

  const hasQuantities = Object.keys(qtyByProduct).length > 0;

  if (hasQuantities) updateResults(totalQuantities, productValues, totalValue);
  else els.results.style.display = 'none';

  // Compatibilidade (para históricos antigos / telas antigas)
  const qtyTickets = qtyByProduct.tickets || 0;
  const qtyTablets = qtyByProduct.tablets || 0;
  const qtyNitro = qtyByProduct.nitro || 0;

  return { qtyByProduct, qtyTickets, qtyTablets, qtyNitro, totalValue, tipoValor, hasQuantities };
};



const updateResults = (totals, productValues, totalValue) => {
  els.results.style.display = 'block';
  els.resultsBody.innerHTML = Object.entries(totals)
    .filter(([, value]) => value > 0)
    .map(([material, value]) => `<tr><td>${capitalizeText(material.replace(/_/g, ' '))}</td><td>${value.toLocaleString('pt-BR')}</td></tr>`)
    .join('');
  els.valuesBody.innerHTML = productValues.map(item => `<tr><td>${item.product}</td><td>${formatCurrency(item.value)}</td></tr>`).join('');
  els.valorTotalGeral.textContent = formatCurrency(totalValue);
};

const clearAllFields = () => {
  // limpa inputs dinâmicos
  if (els.productsContainer) {
    els.productsContainer.querySelectorAll('input.product-qty-input').forEach(inp => inp.value = '');
  }

  // fallback para layout antigo
  ['qtyTickets', 'qtyTablets', 'qtyNitro'].forEach(id => { if (els[id]) els[id].value = ''; });

  ['nomeCliente', 'organizacao', 'negociadoras', 'vendaValorObs', 'carroVeiculo', 'placaVeiculo'].forEach(id => { if (els[id]) els[id].value = ''; });
  els.tipoValor.value = 'limpo';
  els.organizacaoTipo.value = 'CNPJ';
  els.telefone.value = '';
  els.results.style.display = 'none';
  document.querySelectorAll('.input-invalido').forEach(input => input.classList.remove('input-invalido'));
};

const validateFields = () => {
    let isValid = true;
    const camposObrigatorios = [ els.nomeCliente, els.telefone, els.negociadoras ];
    
    camposObrigatorios.forEach(field => {
        if (!field.value.trim()) {
            field.classList.add('input-invalido');
            isValid = false;
        } else {
            field.classList.remove('input-invalido');
        }
    });
    
    const tipoOrg = els.organizacaoTipo.value;
    if (tipoOrg === 'CNPJ') {
        if (!els.organizacao.value.trim()) {
            els.organizacao.classList.add('input-invalido');
            isValid = false;
        } else {
            els.organizacao.classList.remove('input-invalido');
        }
    } else {
        els.organizacao.classList.remove('input-invalido');
    }
    
    return isValid;
};



;
// ---- build separator ----

// ===== 03_dossier_sync.js =====
// =================================================================
// INÍCIO: LÓGICA DE SINCRONIZAÇÃO DO DOSSIÊ (v12)
// =================================================================

/**
 * Procura por um nome de pessoa em TODAS as organizações do dossiê.
 * Retorna os dados, a org e o ID se encontrar.
 */
const findDossierEntryGlobal = async (nome) => {
    if (!nome) return null;
    
    try {
        const dossiesRef = ref(db, 'dossies');
        const snapshot = await get(dossiesRef);
        
        if (!snapshot.exists()) return null;
        
        const dossies = snapshot.val();
        
        for (const orgKey in dossies) {
            const orgData = dossies[orgKey];
            for (const personId in orgData) {
                if (orgData[personId].nome && orgData[personId].nome.toLowerCase() === nome.toLowerCase()) {
                    return {
                        personData: orgData[personId],
                        oldOrg: orgKey,
                        personId: personId
                    };
                }
            }
        }
    } catch (error) {
        if(error.code !== "PERMISSION_DENIED") {
            console.error("Erro na busca global:", error);
        }
        return null;
    }
    return null; 
};

/**
 * Procura por um NOME PARCIAL de pessoa em TODAS as organizações do dossiê.
 * Retorna um array de resultados.
 */
const searchAllPeopleGlobal = async (query) => {
    if (!query) return [];
    
    const results = [];
    const queryLower = query.toLowerCase();
    
    try {
        const dossiesRef = ref(db, 'dossies');
        const snapshot = await get(dossiesRef);
        
        if (!snapshot.exists()) return [];
        
        const dossies = snapshot.val();
        
        for (const orgKey in dossies) {
            const orgData = dossies[orgKey];
            for (const personId in orgData) {
                const person = orgData[personId];
                const nome = person.nome ? person.nome.toLowerCase() : '';
                
                if (nome.includes(queryLower)) {
                    results.push({
                        ...person,
                        id: personId,
                        org: orgKey 
                    });
                }
            }
        }
    } catch (error) {
        if(error.code !== "PERMISSION_DENIED") {
            console.error("Erro na busca global de pessoas:", error);
        }
    }
    return results;
};

/**
 * Mescla veículos de uma venda (formato string) com um objeto de veículos existente.
 * Usa a PLACA como chave única para evitar duplicatas.
 */
const parseAndMergeVeiculos = (vendaData, existingVeiculos = {}) => {
    const carros = (vendaData.carro || '').split(',').map(c => c.trim());
    const placas = (vendaData.placas || '').split(',').map(p => p.trim());
    const maxLen = Math.max(carros.length, placas.length);
    
    const merged = { ...existingVeiculos }; 

    for (let i = 0; i < maxLen; i++) {
        const carro = carros[i] || 'N/A';
        const placa = placas[i] || '';
        
        if (placa) {
            if (!merged[placa]) { 
                merged[placa] = { carro: carro, placa: placa, fotoUrl: '' };
            } else if (carro !== 'N/A' && merged[placa].carro === 'N/A') {
                merged[placa].carro = carro;
            }
        } else if (carro !== 'N/A') {
            const tempKey = `venda_${Date.now()}_${i}`;
            merged[tempKey] = { carro: carro, placa: '', fotoUrl: '' };
        }
    }
    return merged;
};


// Adiciona ou ATUALIZA entrada de pessoa no dossiê
const addDossierEntry = async (vendaData, dadosAntigos = null) => {
    const org = vendaData.organizacao.trim();
    const nome = vendaData.cliente.trim();
    
    if (!org || !nome) {
        console.warn("addDossierEntry: Org ou Nome faltando. Saindo.");
        return;
    }

    // Garante que a Organização exista em /organizacoes
    const orgRef = ref(db, `organizacoes/${org}`);
    get(orgRef).then(snapshot => {
        if (!snapshot.exists()) {
            set(orgRef, {
                nome: org,
                fotoUrl: '',
                info: 'Base registrada automaticamente via Venda.',
                ordemIndex: 9999 
            });
        }
    });

    // Procura por uma pessoa com o mesmo nome NESSA organização
    const dossierQuery = query(ref(db, `dossies/${org}`), orderByChild('nome'), equalTo(nome));
    
    try {
        const snapshot = await get(dossierQuery);
        
        if (snapshot.exists()) {
            // JÁ EXISTE: Atualiza a entrada existente
            let existingEntryId;
            let existingEntryData;
            snapshot.forEach(child => { 
                existingEntryId = child.key; 
                existingEntryData = child.val(); 
            });

            const updates = {};
            
            updates.numero = vendaData.telefone || existingEntryData.numero;
            updates.cargo = vendaData.vendaValorObs || existingEntryData.cargo;
            updates.data = vendaData.dataHora; 
            
            const baseVeiculos = (dadosAntigos ? dadosAntigos.veiculos : existingEntryData.veiculos) || {};
            updates.veiculos = parseAndMergeVeiculos(vendaData, baseVeiculos);

            if (dadosAntigos) {
                updates.fotoUrl = dadosAntigos.fotoUrl || existingEntryData.fotoUrl || '';
                updates.instagram = dadosAntigos.instagram || existingEntryData.instagram || '';
                updates.hierarquiaIndex = dadosAntigos.hierarquiaIndex !== undefined ? dadosAntigos.hierarquiaIndex : (existingEntryData.hierarquiaIndex !== undefined ? existingEntryData.hierarquiaIndex : 9999);
            }

            const updateRef = ref(db, `dossies/${org}/${existingEntryId}`);
            await update(updateRef, updates);

        } else {
            // NÃO EXISTE: Cria uma nova entrada
            const dossierEntry = { ...dadosAntigos };
            
            dossierEntry.nome = vendaData.cliente;
            dossierEntry.numero = vendaData.telefone;
            dossierEntry.organizacao = org;
            dossierEntry.cargo = vendaData.vendaValorObs || 'N/A';
            dossierEntry.data = vendaData.dataHora; 
            
            dossierEntry.veiculos = parseAndMergeVeiculos(vendaData, (dadosAntigos ? dadosAntigos.veiculos : {}));

            dossierEntry.fotoUrl = dossierEntry.fotoUrl || '';
            dossierEntry.instagram = dossierEntry.instagram || '';
            dossierEntry.hierarquiaIndex = dossierEntry.hierarquiaIndex !== undefined ? dossierEntry.hierarquiaIndex : 9999;
            
            await push(ref(db, `dossies/${org}`), dossierEntry);
        }
    } catch (err) {
        console.error("Erro ao adicionar/atualizar dossiê:", err);
        if(err.code !== "PERMISSION_DENIED") {
            showToast(`Erro ao sincronizar dossiê: ${err.message}`, "error");
        }
    }
};

// Atualiza o dossiê quando uma VENDA é editada
const updateDossierEntryOnEdit = async (oldNome, oldOrg, newVendaData) => {
    const newOrg = newVendaData.organizacao.trim();
    const newNome = newVendaData.cliente.trim();
    
    if (!oldOrg || !oldNome || !newOrg || !newNome) {
        console.warn("UpdateDossier: Faltando dados originais ou novos.");
        return;
    }

    const dossierQuery = query(ref(db, `dossies/${oldOrg}`), orderByChild('nome'), equalTo(oldNome));
    
    try {
        const snapshot = await get(dossierQuery);
        
        if (!snapshot.exists()) {
            const globalEntry = await findDossierEntryGlobal(newNome);
            
            let dadosAntigos = null;
            if (globalEntry && globalEntry.oldOrg !== newOrg) {
                dadosAntigos = globalEntry.personData;
                await remove(ref(db, `dossies/${globalEntry.oldOrg}/${globalEntry.personId}`));
                showToast(`"${newNome}" movido de "${globalEntry.oldOrg}" para "${newOrg}".`, "default", 4000);
            }
            
            addDossierEntry(newVendaData, dadosAntigos);
            return;
        }

        let existingEntryId;
        let existingEntryData;
        snapshot.forEach(child => { 
            existingEntryId = child.key;
            existingEntryData = child.val();
        });
        
        const newDossierData = {
            ...existingEntryData, 
            nome: newVendaData.cliente,
            numero: newVendaData.telefone,
            organizacao: newVendaData.organizacao,
            cargo: newVendaData.vendaValorObs || 'N/A',
            data: newVendaData.dataHora,
            veiculos: parseAndMergeVeiculos(newVendaData, existingEntryData.veiculos || {}),
        };

        if (oldOrg === newOrg) {
            const updateRef = ref(db, `dossies/${newOrg}/${existingEntryId}`);
            await set(updateRef, newDossierData); 
        } else {
            await remove(ref(db, `dossies/${oldOrg}/${existingEntryId}`));
            addDossierEntry(newVendaData, existingEntryData); 
        }

    } catch (err) {
        console.error("Erro ao sincronizar edição da venda com dossiê:", err);
        if(err.code !== "PERMISSION_DENIED") {
            showToast(`Erro ao sincronizar dossiê: ${err.message}`, "error");
        }
    }
};

// =================================================================
// FIM: LÓGICA DE SINCRONIZAÇÃO DO DOSSIÊ


;
// ---- build separator ----

// ===== 04_autofill.js =====
// =================================================================

// =================================================================
// INÍCIO: FUNÇÃO DE AUTO-PREENCHIMENTO (NOVA v13)
// =================================================================
const autoFillFromDossier = async () => {
    if (vendaEmEdicaoId) return; 
    
    const nome = els.nomeCliente.value.trim();
    
    if (!nome) return; 

    try {
        const foundEntry = await findDossierEntryGlobal(nome);
        
        if (foundEntry && foundEntry.personData) {
            const data = foundEntry.personData;
            const orgBase = foundEntry.oldOrg;

            els.telefone.value = data.numero || '';
            els.vendaValorObs.value = data.cargo || ''; 
            
            if (orgBase.toUpperCase() === 'CPF') {
                els.organizacaoTipo.value = 'CPF';
                els.organizacao.value = ''; 
            } else if (orgBase.toUpperCase() === 'OUTROS') {
                els.organizacaoTipo.value = 'OUTROS';
                els.organizacao.value = ''; 
            } else {
                els.organizacaoTipo.value = 'CNPJ';
                els.organizacao.value = orgBase; 
            }
            
            showToast(`Dados de "${nome}" preenchidos do dossiê.`, "success");
        }
        
    } catch (error) {
        if(error.code !== "PERMISSION_DENIED") {
            console.error("Erro ao tentar auto-preencher:", error);
            showToast("Erro ao buscar dados do dossiê.", "error");
        }
    }
};
// =================================================================
// FIM: FUNÇÃO DE AUTO-PREENCHIMENTO


;
// ---- build separator ----

// ===== 05_app_core_views_history.js =====

const buildProductSummary = (saleLike) => {
    const source = saleLike?.qtyByProduct && Object.keys(saleLike.qtyByProduct).length
        ? saleLike.qtyByProduct
        : {
            tickets: saleLike?.qtyTickets || 0,
            tablets: saleLike?.qtyTablets || 0,
            nitro: saleLike?.qtyNitro || 0,
        };

    return Object.entries(source)
        .filter(([, qty]) => Number(qty) > 0)
        .map(([productKey, qty]) => `${prettyProductName(productKey)} (${Number(qty)})`);
};

// =================================================================

const registerVenda = async () => {
  const { qtyByProduct, qtyTickets, qtyTablets, qtyNitro, totalValue, tipoValor, hasQuantities } = calculate();
  if (!hasQuantities) {
    showToast("É necessário calcular a venda antes de registrar.", "error");
    return;
  }
  if (!validateFields()) {
      showToast("Preencha os campos obrigatórios (marcados em vermelho).", "error");
      return;
  }
  if (!currentUser || !currentUser.displayName) {
      showToast("Erro: Usuário não autenticado.", "error");
      return;
  }
  
  const carro = els.carroVeiculo.value.trim();
  const placas = els.placaVeiculo.value.trim().toUpperCase();
  
  const newVenda = {
    timestamp: vendaEmEdicaoId ? vendaOriginalTimestamp : Date.now(), 
    dataHora: vendaEmEdicaoId ? vendaOriginalDataHora : new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
    cliente: els.nomeCliente.value.trim(),
    organizacao: els.organizacao.value.trim(),
    organizacaoTipo: els.organizacaoTipo.value,
    telefone: els.telefone.value.trim(),
    negociadoras: els.negociadoras.value.trim(),
    vendaValorObs: els.vendaValorObs.value.trim(),
    carro: carro, 
    placas: placas,
    qtyByProduct: qtyByProduct || {},
    qtyTickets, qtyTablets, qtyNitro,
    valorTotal: totalValue,
    tipoValor,
    registradoPor: vendaEmEdicaoId ? vendaOriginalRegistradoPor : currentUser.displayName,
    registradoPorId: vendaEmEdicaoId ? vendaOriginalRegistradoPorId : currentUser.uid 
  };
  
  
  let dossierOrgDestino = '';
  if (newVenda.organizacaoTipo === 'CPF') {
      dossierOrgDestino = 'CPF';
  } else if (newVenda.organizacaoTipo === 'OUTROS') {
      dossierOrgDestino = 'Outros';
  } else { 
      dossierOrgDestino = newVenda.organizacao.trim();
  }
  
  let dadosAntigosParaMover = null;
  
  if (!vendaEmEdicaoId && dossierOrgDestino !== '' && newVenda.cliente !== '') {
      try {
          const existingEntry = await findDossierEntryGlobal(newVenda.cliente);
          
          if (existingEntry && existingEntry.oldOrg !== dossierOrgDestino) {
              
              dadosAntigosParaMover = { ...existingEntry.personData };
              
              await remove(ref(db, `dossies/${existingEntry.oldOrg}/${existingEntry.personId}`));
              
              showToast(`"${newVenda.cliente}" movido de "${existingEntry.oldOrg}" para "${dossierOrgDestino}".`, "default", 4000);
          }
      } catch (e) {
          if (e.code !== "PERMISSION_DENIED") {
              showToast(`Erro ao verificar dossiê global: ${e.message}`, "error");
          }
      }
  }
  

  const operation = vendaEmEdicaoId ? set(ref(db, `vendas/${vendaEmEdicaoId}`), newVenda) : push(ref(db, 'vendas'), newVenda);
  
  operation
      .then(() => {
          showToast(`Venda ${vendaEmEdicaoId ? 'atualizada' : 'registrada'} com sucesso!`, "success");
          
          const dossierVendaData = { ...newVenda }; 
          dossierVendaData.organizacao = dossierOrgDestino;

          if (dossierOrgDestino !== '') {
              if (vendaEmEdicaoId) {
                  updateDossierEntryOnEdit(vendaOriginalCliente, vendaOriginalDossierOrg, dossierVendaData);
              } else {
                  addDossierEntry(dossierVendaData, dadosAntigosParaMover);
              }
          }
          
          clearAllFields();
      })
      .catch((error) => {
          showToast(`Erro ao registrar venda: ${error.message}`, "error");
      });
};

const editVenda = (id) => {
    const venda = vendas.find(v => v.id === id);
    if (!venda) return;
    
    els.nomeCliente.value = venda.cliente || '';
    els.organizacao.value = venda.organizacao || '';
    els.organizacaoTipo.value = venda.organizacaoTipo || 'CNPJ';
    els.telefone.value = venda.telefone || '';
    els.negociadoras.value = venda.negociadoras || '';
    els.vendaValorObs.value = venda.vendaValorObs || '';
    els.tipoValor.value = venda.tipoValor || 'limpo';
    
    els.carroVeiculo.value = venda.carro || ''; 
    els.placaVeiculo.value = venda.placas || ''; 
    
    // Quantidades (novo: dinâmico via qtyByProduct)
    if (els.productsContainer) {
        // zera todos
        els.productsContainer.querySelectorAll('input.product-qty-input').forEach(inp => inp.value = '');
        const q = venda.qtyByProduct || {};
        Object.entries(q).forEach(([k, v]) => {
            const inp = els.productsContainer.querySelector(`input.product-qty-input[data-product="${k}"]`);
            if (inp) inp.value = v;
        });
    } else {
        // fallback antigo
        els.qtyTickets.value = venda.qtyTickets || 0;
        els.qtyTablets.value = venda.qtyTablets || 0;
        els.qtyNitro.value = venda.qtyNitro || 0;
    }
    
    calculate(); 
    
    vendaEmEdicaoId = id;
    vendaOriginalRegistradoPor = venda.registradoPor;
    vendaOriginalRegistradoPorId = venda.registradoPorId;
    vendaOriginalTimestamp = venda.timestamp;
    vendaOriginalDataHora = venda.dataHora;
    
    vendaOriginalCliente = venda.cliente;
    vendaOriginalOrganizacao = venda.organizacao; 
    
    if (venda.organizacaoTipo === 'CPF') {
        vendaOriginalDossierOrg = 'CPF';
    } else if (venda.organizacaoTipo === 'OUTROS') {
        vendaOriginalDossierOrg = 'Outros';
    } else {
        vendaOriginalDossierOrg = venda.organizacao;
    }
    
    els.registerBtn.textContent = 'Atualizar Venda';
    toggleView('main'); 
    showToast(`Editando venda de ${venda.cliente}`, "default");
};

const removeVenda = (id) => {
    if (confirm("Tem certeza que deseja remover esta venda?")) {
        remove(ref(db, `vendas/${id}`))
            .then(() => {
                showToast("Venda removida.", "success");
            })
            .catch((error) => {
                showToast(`Erro ao remover: ${error.message}`, "error");
            });
    }
};

const copyToClipboard = async (text) => {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('Clipboard API indisponível');
      }
      showToast("Mensagem copiada para o Discord!", "success");
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) showToast("Mensagem copiada para o Discord!", "success");
      else showToast("Não foi possível copiar automaticamente.", "error");
    }
};

const buildDiscordMessage = (vendaData) => {
    const { cliente, data, orgTipo, org, tel, produtos, valor, obs, negociadoras, cargo } = vendaData;
    const linhas = [
      `Nome: ${cliente || '-'}`,
      `Data: ${data || '-'}`,
      `Organização: ${orgTipo || '-'} - ${org || '-'}`,
      `Telefone: ${tel || '-'}`,
      cargo ? `Cargo: ${cargo}` : null,
      `Produto (Unidade): ${produtos || 'Nenhum produto'}`,
      `Venda Valor: ${valor || '-'}${obs ? ` (${obs})` : ''}`,
      `Negociadoras: ${negociadoras || '-'}`
    ].filter(Boolean);
    return `\`\`\`\n${linhas.join('\n')}\n\`\`\``;
};


const getProdutosList = (vendaOrQtyByProduct) => {
    // Aceita um objeto venda (com qtyByProduct) ou um objeto qtyByProduct direto
    const qtyByProduct = vendaOrQtyByProduct?.qtyByProduct ?? vendaOrQtyByProduct ?? {};
    const entries = Object.entries(qtyByProduct || {}).filter(([,q]) => (Number(q) || 0) > 0);
    if (entries.length) {
        return entries.map(([k,q]) => `${capitalizeText(String(k).replace(/_/g, ' '))} (${q})`).join(', ');
    }
    // fallback legado
    const v = vendaOrQtyByProduct || {};
    return buildProductSummary(v).join(', ');
};

const copyDiscordMessage = (isFromHistory = false, venda = null) => {
    let messageData;
    if (isFromHistory) {
        messageData = {
            cliente: venda.cliente,
            data: String(venda.dataHora || '').split(', ')[0],
            orgTipo: venda.organizacaoTipo,
            org: venda.organizacao,
            tel: venda.telefone,
            cargo: venda.vendaValorObs || '',
            produtos: getProdutosList(venda),
            valor: formatCurrency(venda.valorTotal || 0),
            obs: valorDescricao[venda.tipoValor] || '',
            negociadoras: venda.negociadoras
        };
    } else {
        const { qtyByProduct, totalValue, tipoValor, hasQuantities } = calculate();
        if (!hasQuantities) { showToast("Calcule uma venda antes de copiar.", "error"); return; }
        if (!validateFields()) { showToast("Preencha os dados da venda antes de copiar.", "error"); return; }
        const dataAtual = new Date().toLocaleDateString('pt-BR');

        messageData = {
            cliente: els.nomeCliente.value.trim(),
            data: dataAtual,
            orgTipo: els.organizacaoTipo.value,
            org: els.organizacao.value.trim(),
            tel: els.telefone.value.trim(),
            cargo: els.vendaValorObs.value.trim() || '',
            produtos: getProdutosList(qtyByProduct),
            valor: formatCurrency(totalValue),
            obs: valorDescricao[tipoValor] || '',
            negociadoras: els.negociadoras.value.trim()
        };
    }
    copyToClipboard(buildDiscordMessage(messageData));
};

const toggleView = (viewName) => {
    els.mainCard.style.display = 'none';
    els.historyCard.style.display = 'none';
    els.adminPanel.style.display = 'none';
    els.dossierCard.style.display = 'none';
    if (els.metaCard) els.metaCard.style.display = 'none';
    
    document.body.classList.remove('history-view-active', 'dossier-view-active');

    if (viewName === 'history') {
        document.body.classList.add('history-view-active');
        els.historyCard.style.display = 'block';
        els.historyImg.src = historyBackgroundSrc;
        els.filtroHistorico.value = ''; 
        displaySalesHistory(vendas); 
    } else if (viewName === 'admin') {
        els.adminPanel.style.display = 'block';
        monitorOnlineStatus(); // Inicia o monitoramento de status
        loadAdminPanel(true); // Garante que a lista de usuários seja carregada
    } else if (viewName === 'dossier') {
        document.body.classList.add('dossier-view-active');
        els.dossierCard.style.display = 'block';
        showDossierOrgs(); 
    } else if (viewName === 'meta') {
        if (els.metaCard) els.metaCard.style.display = 'block';
        if (typeof loadMetasView === 'function') loadMetasView();
    } else {
        els.mainCard.style.display = 'block';
        if (typeof clearAllFields === 'function') clearAllFields();
        if (els.filtroHistorico) els.filtroHistorico.value = '';
        if (els.filtroDossierOrgs) els.filtroDossierOrgs.value = '';
        if (els.filtroDossierPeople) els.filtroDossierPeople.value = '';
        if (els.dossierOrgGrid) els.dossierOrgGrid.innerHTML = '';
        if (els.dossierPeopleGrid) els.dossierPeopleGrid.innerHTML = '';
    }
};

const displaySalesHistory = (history) => {
    els.salesHistory.innerHTML = '';
    if (!currentUserData) { 
         return;
    }

    let vendasFiltradas = history;
    const userTagUpper = displayUserTag(currentUserData?.tag).toUpperCase();
    
    if (userTagUpper === 'VISITANTE') {
        vendasFiltradas = history.filter(v => v.registradoPorId === currentUser.uid);
    }

    if (vendasFiltradas.length === 0) {
        const row = els.salesHistory.insertRow();
        row.insertCell().colSpan = 9; 
        row.cells[0].textContent = "Nenhuma venda para exibir.";
        row.cells[0].style.textAlign = 'center';
        row.cells[0].style.padding = '20px';
        return;
    }

    vendasFiltradas.sort((a, b) => b.timestamp - a.timestamp);

    vendasFiltradas.forEach(venda => {
        const row = els.salesHistory.insertRow();
        
        const [data, hora] = venda.dataHora.split(', ');
        row.insertCell().innerHTML = `<span class="history-datetime-line">${data}</span><span class="history-datetime-line">${hora}</span>`;
        row.insertCell().textContent = capitalizeText(venda.cliente);
        row.insertCell().textContent = `${capitalizeText(venda.organizacao)} (${venda.organizacaoTipo})`;
        row.insertCell().textContent = venda.telefone;

        row.insertCell().textContent = capitalizeText(buildProductSummary(venda).join(', '));
        
        const valorCell = row.insertCell();
        valorCell.className = 'valor-total-cell';
        valorCell.innerHTML = `<span>${formatCurrency(venda.valorTotal || 0)}</span><span class="valor-obs-text">(${valorDescricao[venda.tipoValor] || 'N/A'})`;

        row.insertCell().textContent = capitalizeText(venda.negociadoras);
        
        const registradoPorCell = row.insertCell();
        if (venda.registradoPor && venda.registradoPor.toLowerCase() === 'snow') {
            registradoPorCell.textContent = '???';
            registradoPorCell.style.fontStyle = 'italic';
            registradoPorCell.style.color = '#aaa';
        } else {
            registradoPorCell.textContent = venda.registradoPor || 'Desconhecido';
        }
        
        const actionsCell = row.insertCell();
        actionsCell.className = 'history-actions-cell';

        const podeModificar = 
            (userTagUpper === 'ADMIN') ||
            (userTagUpper === 'AGUIAS' && venda.registradoPorId === currentUser.uid) ||
            (userTagUpper === 'VISITANTE' && venda.registradoPorId === currentUser.uid);

        actionsCell.innerHTML = `
            <button class="action-btn muted edit-btn" ${!podeModificar ? 'disabled' : ''}>Editar</button>
            <button class="action-btn danger delete-btn" ${!podeModificar ? 'disabled' : ''}>Deletar</button>
            <button class="action-btn muted discord-btn">Discord</button>
        `;
        if(podeModificar){
            actionsCell.querySelector('.edit-btn').onclick = () => editVenda(venda.id);
            actionsCell.querySelector('.delete-btn').onclick = () => removeVenda(venda.id);
        }
        actionsCell.querySelector('.discord-btn').onclick = () => copyDiscordMessage(true, venda);
    });
    syncHistoryHorizontalScroll();
};


const syncHistoryHorizontalScroll = () => {
    if (!els.historyTableWrapper || !els.historyScrollTop || !els.historyScrollTopInner) return;
    const table = document.getElementById('historicoVendas');
    const width = table ? table.scrollWidth : 0;
    els.historyScrollTopInner.style.width = `${width}px`;
    els.historyScrollTop.style.display = width > els.historyTableWrapper.clientWidth ? 'block' : 'none';
};

const filterHistory = () => {
    const query = els.filtroHistorico.value.toLowerCase().trim();
    const filteredVendas = vendas.filter(v => 
        Object.values(v).some(val => String(val).toLowerCase().includes(query)) ||
        (v.qtyTickets > 0 && `tickets`.includes(query)) ||
        (v.qtyTablets > 0 && `tablets`.includes(query)) ||
        (v.qtyNitro > 0 && `nitro`.includes(query))
    );
    displaySalesHistory(query ? filteredVendas : vendas);
};

const exportToCsv = () => {
    showToast('Exportação CSV removida desta versão.', 'default');
    return;

    if (vendas.length === 0) {
        showToast("Nenhum dado para exportar.", "error");
        return;
    }
    const headers = ["Data/Hora", "Cliente", "Organização", "Tipo", "Telefone", "Negociadoras", "Cargo", "Carro", "Placas", "Qtde Tickets", "Qtde Tablets", "Qtde Nitro", "Valor Total", "Tipo Valor", "Registrado Por"];
    const csvRows = vendas.map(v => [`"${v.dataHora}"`, `"${v.cliente}"`, `"${v.organizacao}"`, `"${v.organizacaoTipo}"`, `"${v.telefone}"`, `"${v.negociadoras}"`, `"${v.vendaValorObs}"`, `"${v.carro || ''}"`, `"${v.placas || ''}"`, v.qtyTickets, v.qtyTablets, v.qtyNitro, v.valorTotal, `"${valorDescricao[v.tipoValor]}"`, `"${v.registradoPor}"`].join(','));
    const csvContent = [headers.join(','), ...csvRows].join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }));
    link.download = `historico_vendas_HA_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    showToast("Histórico exportado para CSV!", "success");
};

const clearHistory = () => {
    if (displayUserTag(currentUserData?.tag).toUpperCase() !== 'ADMIN') {
        showToast("Apenas administradores podem limpar o histórico.", "error");
        return;
    }
    if (confirm("ATENÇÃO: Deseja APAGAR TODO o histórico de vendas? Esta ação é irreversível.")) {
        remove(ref(db, 'vendas'))
            .then(() => showToast("Histórico limpado.", "success"))
            .catch(e => showToast(`Erro: ${e.message}`, "error"));
    }
};



;
// ---- build separator ----

// ===== 06_dossier_functions.js =====
// **** INÍCIO DAS FUNÇÕES DO DOSSIÊ (v12) ****

// =============================================
// NOVAS FUNÇÕES DO LIGHTBOX
// =============================================
const showImageLightbox = (url) => {
    if (!url) return;
    els.lightboxImg.src = url;
    els.imageLightboxOverlay.style.display = 'block';
    els.imageLightboxModal.style.display = 'block';
};

const closeImageLightbox = () => {
    els.imageLightboxOverlay.style.display = 'none';
    els.imageLightboxModal.style.display = 'none';
    els.lightboxImg.src = ''; 
};
// =============================================

// =============================================
// INÍCIO: FUNÇÕES DE HIERARQUIA DE PESSOAS (SortableJS)
// =============================================

const saveHierarchyOrder = (orgName) => {
    const grid = els.dossierPeopleGrid;
    const children = Array.from(grid.children);
    
    if (children.length === 0 || !children[0].classList.contains('dossier-entry-card')) {
        return; 
    }
    
    const updates = {};
    children.forEach((card, index) => {
        const personId = card.dataset.id;
        if (personId) {
            updates[`dossies/${orgName}/${personId}/hierarquiaIndex`] = index;
        }
    });
    
    if (Object.keys(updates).length > 0) {
        update(ref(db), updates)
            .then(() => {
                showToast("Hierarquia atualizada!", "success");
                globalCurrentPeople = children.map((card, index) => {
                    const person = globalCurrentPeople.find(p => p.id === card.dataset.id);
                    if (person) {
                        person.hierarquiaIndex = index;
                    }
                    return person;
                }).filter(Boolean);
            })
            .catch((err) => {
                showToast(`Erro ao salvar hierarquia: ${err.message}`, "error");
            });
    }
};

const initSortable = (orgName) => {
    if (sortableInstance) {
        sortableInstance.destroy(); 
    }
    
    const grid = els.dossierPeopleGrid;
    
    const userTagUpper = currentUserData ? displayUserTag(currentUserData?.tag).toUpperCase() : 'VISITANTE';
    const canDrag = (userTagUpper === 'ADMIN' || userTagUpper === 'AGUIAS');
    
    sortableInstance = new Sortable(grid, {
        animation: 150,
        handle: '.dossier-entry-card', 
        disabled: !canDrag, 
        ghostClass: 'sortable-ghost', 
        onEnd: (evt) => {
            saveHierarchyOrder(orgName);
        }
    });
};

// =============================================
// FIM: FUNÇÕES DE HIERARQUIA DE PESSOAS
// =============================================

// =============================================
// INÍCIO: FUNÇÕES DE ORDENAÇÃO DE BASES (SortableJS para Orgs)
// =============================================

const saveOrgOrder = (showToastOnSuccess = true) => {
    const grid = els.dossierOrgGrid;
    const children = Array.from(grid.children).filter(el => el.classList.contains('dossier-org-card'));
    
    if (children.length === 0) {
        return;
    }
    
    const updates = {};
    children.forEach((card, index) => {
        const orgId = card.dataset.orgName;
        if (orgId) {
            updates[`organizacoes/${orgId}/ordemIndex`] = index;
        }
    });
    
    if (Object.keys(updates).length > 0) {
        update(ref(db), updates)
            .then(() => {
                if(showToastOnSuccess) showToast("Ordem das Bases atualizada!", "success");
                globalAllOrgs = children.map((card, index) => {
                    const org = globalAllOrgs.find(o => o.id === card.dataset.orgName);
                    if (org) {
                        org.ordemIndex = index;
                    }
                    return org;
                }).filter(Boolean);
            })
            .catch((err) => {
                showToast(`Erro ao salvar ordem das Bases: ${err.message}`, "error");
            });
    }
};

const initOrgSortable = () => {
    if (orgSortableInstance) {
        orgSortableInstance.destroy();
    }
    
    const grid = els.dossierOrgGrid;
    
    const userTagUpper = currentUserData ? displayUserTag(currentUserData?.tag).toUpperCase() : 'VISITANTE';
    const canDrag = (userTagUpper === 'ADMIN' || userTagUpper === 'AGUIAS');
    
    orgSortableInstance = new Sortable(grid, {
        animation: 150,
        handle: '.dossier-org-card', 
        group: 'orgs', 
        disabled: !canDrag, 
        ghostClass: 'sortable-ghost',
        filter: 'h3.dossier-org-title', 
        onEnd: (evt) => {
            saveOrgOrder();
        }
    });
};
// =============================================
// FIM: FUNÇÕES DE ORDENAÇÃO DE BASES
// =============================================


// Nível 1: Mostra as Organizações (Bases)
const showDossierOrgs = async () => {
    els.dossierOrgContainer.style.display = 'block';
    els.dossierPeopleContainer.style.display = 'none';
    els.dossierOrgGrid.innerHTML = '<p>Carregando organizações...</p>';
    globalAllOrgs = [];
    
    try {
        const orgsInfoRef = ref(db, 'organizacoes');
        const orgsInfoSnap = await get(orgsInfoRef);
        const orgsInfo = orgsInfoSnap.exists() ? orgsInfoSnap.val() : {};
        
        const orgsPessoasRef = ref(db, 'dossies');
        const orgsPessoasSnap = await get(orgsPessoasRef);
        const orgsPessoas = orgsPessoasSnap.exists() ? orgsPessoasSnap.val() : {};

        const allOrgNames = new Set([...Object.keys(orgsInfo), ...Object.keys(orgsPessoas)]);
        
        if (allOrgNames.size === 0) {
            els.dossierOrgGrid.innerHTML = '<p>Nenhuma organização encontrada. Clique em "+ Adicionar Base" para começar.</p>';
            initOrgSortable(); 
            return;
        }
        
        globalAllOrgs = Array.from(allOrgNames).map(orgName => {
            const info = orgsInfo[orgName] || {};
            return {
                id: orgName,
                nome: orgName,
                ordemIndex: info.ordemIndex !== undefined ? info.ordemIndex : 9999,
                ...info
            };
        }).sort((a, b) => {
             const indexA = a.ordemIndex !== undefined ? a.ordemIndex : Infinity;
             const indexB = b.ordemIndex !== undefined ? b.ordemIndex : Infinity;
             if (indexA !== indexB) {
                return indexA - indexB; 
             }
             return a.nome.localeCompare(b.nome); 
        });
        
        displayOrgs(globalAllOrgs);
        initOrgSortable(); 
        
    } catch (error) {
        els.dossierOrgGrid.innerHTML = `<p style="color: var(--cor-erro);">Erro ao carregar organizações: ${error.message}</p>`;
    }
};

// Renderiza os cards das Organizações (Bases)
const displayOrgs = (orgs) => {
    els.dossierOrgGrid.innerHTML = '';
    if (orgs.length === 0) {
        els.dossierOrgGrid.innerHTML = '<p>Nenhuma organização encontrada para este filtro.</p>';
        return;
    }
    
    orgs.forEach(org => {
        const card = document.createElement('div');
        card.className = 'dossier-org-card';
        card.dataset.orgName = org.nome;
        
        const fotoDiv = document.createElement('div');
        fotoDiv.className = 'dossier-org-foto';
        if (org.fotoUrl) {
            const img = document.createElement('img');
            img.src = org.fotoUrl;
            img.alt = `Base de ${org.nome}`;
            // NOVO: Adiciona o listener para o Lightbox
            img.addEventListener('click', (e) => {
                e.stopPropagation();
                showImageLightbox(org.fotoUrl);
            });
            fotoDiv.appendChild(img);
        } else {
            fotoDiv.textContent = 'Sem Foto da Base';
        }
        
        const nomeH4 = document.createElement('h4');
        nomeH4.textContent = org.nome;
        
        const infoP = document.createElement('p');
        infoP.textContent = org.info || '(Sem informações da base)';
        
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'dossier-org-actions';
        actionsDiv.innerHTML = `<button class="action-btn muted edit-org-btn" data-org-id="${org.id}">✏️ Editar Base</button>`;
        
        card.appendChild(fotoDiv);
        card.appendChild(nomeH4);
        card.appendChild(infoP);
        card.appendChild(actionsDiv);
        
        actionsDiv.querySelector('.edit-org-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            openEditOrgModal(org.id);
        });
        
        card.addEventListener('click', () => {
            showDossierPeople(org.nome);
        });
        
        els.dossierOrgGrid.appendChild(card);
    });
};

// Exibição da Busca Global
const displayGlobalSearchResults = (orgs, people) => {
    els.dossierOrgGrid.innerHTML = ''; 
    
    if (orgs.length === 0 && people.length === 0) {
        els.dossierOrgGrid.innerHTML = '<p>Nenhuma organização ou pessoa encontrada para este filtro.</p>';
        return;
    }

    // 1. Renderiza as Organizações (Bases) encontradas
    if (orgs.length > 0) {
        const orgsHeader = document.createElement('h3');
        orgsHeader.className = 'dossier-org-title';
        orgsHeader.textContent = 'Bases Encontradas';
        els.dossierOrgGrid.appendChild(orgsHeader);
        
        orgs.forEach(org => {
            const card = document.createElement('div');
            card.className = 'dossier-org-card';
            card.dataset.orgName = org.nome;
            
            card.style.cursor = 'pointer'; 
            
            const fotoDiv = document.createElement('div');
            fotoDiv.className = 'dossier-org-foto';
            if (org.fotoUrl) {
                const img = document.createElement('img');
                img.src = org.fotoUrl;
                img.alt = `Base de ${org.nome}`;
                // NOVO: Adiciona o listener para o Lightbox
                img.addEventListener('click', (e) => {
                    e.stopPropagation();
                    showImageLightbox(org.fotoUrl);
                });
                fotoDiv.appendChild(img);
            } else {
                fotoDiv.textContent = 'Sem Foto da Base';
            }
            
            const nomeH4 = document.createElement('h4');
            nomeH4.textContent = org.nome;
            
            const infoP = document.createElement('p');
            infoP.textContent = org.info || '(Sem informações da base)';
            
            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'dossier-org-actions';
            actionsDiv.innerHTML = `<button class="action-btn muted edit-org-btn" data-org-id="${org.id}">✏️ Editar Base</button>`;
            
            card.appendChild(fotoDiv);
            card.appendChild(nomeH4);
            card.appendChild(infoP);
            card.appendChild(actionsDiv);
            
            actionsDiv.querySelector('.edit-org-btn').addEventListener('click', (e) => {
                e.stopPropagation();
                openEditOrgModal(org.id);
            });
            card.addEventListener('click', () => {
                showDossierPeople(org.nome);
            });
            
            els.dossierOrgGrid.appendChild(card);
        });
    }

    // 2. Renderiza as Pessoas encontradas
    if (people.length > 0) {
        const peopleHeader = document.createElement('h3');
        peopleHeader.className = 'dossier-org-title';
        peopleHeader.textContent = 'Pessoas Encontradas';
        els.dossierOrgGrid.appendChild(peopleHeader);
        
        people.forEach(entry => {
            
            const card = document.createElement('div');
            card.className = 'dossier-entry-card';
            card.dataset.id = entry.id; 
            card.style.cursor = 'default'; 
            
            // --- INÍCIO: BASE CLICÁVEL ---
            const baseLink = document.createElement('a'); 
            baseLink.href = '#';
            baseLink.textContent = `Base: ${entry.org}`;
            baseLink.style.color = 'var(--cor-principal)'; 
            baseLink.style.fontSize = '14px';          
            baseLink.style.textAlign = 'left';       
            baseLink.style.margin = '0 0 8px 0';       
            baseLink.style.fontWeight = '600';
            baseLink.style.borderBottom = '1px solid var(--cor-borda)'; 
            baseLink.style.paddingBottom = '5px';
            baseLink.style.display = 'block'; 
            baseLink.style.textDecoration = 'none'; 
            baseLink.style.cursor = 'pointer'; 
            
            baseLink.addEventListener('click', (e) => {
                e.preventDefault(); 
                e.stopPropagation(); 
                showDossierPeople(entry.org);
            });
            
            card.appendChild(baseLink); 
            // --- FIM: BASE CLICÁVEL ---

            const fotoDiv = document.createElement('div');
            fotoDiv.className = 'dossier-foto';
            if (entry.fotoUrl) {
                const img = document.createElement('img');
                img.src = entry.fotoUrl;
                img.alt = `Foto de ${entry.nome}`;
                // NOVO: Adiciona o listener para o Lightbox
                img.addEventListener('click', (e) => {
                    e.stopPropagation();
                    showImageLightbox(entry.fotoUrl);
                });
                fotoDiv.appendChild(img);
            } else {
                fotoDiv.textContent = 'Sem Foto';
            }
            
            const nomeH4 = document.createElement('h4');
            nomeH4.textContent = entry.nome || '(Sem Nome)';
            
            const numeroP = document.createElement('p');
            numeroP.textContent = entry.numero || '(Sem Número)';

            const cargoP = document.createElement('p');
            cargoP.innerHTML = `<strong>Cargo:</strong> ${entry.cargo || 'N/A'}`;
            
            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'dossier-actions';
            actionsDiv.innerHTML = `
                <button class="action-btn muted edit-dossier-btn" data-org="${entry.org}" data-id="${entry.id}">✏️ Editar</button>
                <button class="action-btn danger delete-dossier-btn" data-org="${entry.org}" data-id="${entry.id}">❌ Apagar</button>
            `;
            
            card.appendChild(fotoDiv);
            card.appendChild(nomeH4);
            card.appendChild(numeroP);
            card.appendChild(cargoP);
            
            if (entry.instagram) {
                const instagramP = document.createElement('p');
                let instaHandle = entry.instagram.startsWith('@') ? entry.instagram.substring(1) : entry.instagram;
                instaHandle = instaHandle.split('/')[0]; 
                instagramP.innerHTML = `<strong>Instagram:</strong> <span style="color: var(--cor-principal); font-weight: 500;">@${instaHandle}</span>`;
                instagramP.style.fontSize = '13px';
                card.appendChild(instagramP);
            }
            
            const veiculos = entry.veiculos || {};
            const veiculosCount = Object.keys(veiculos).length;

            if (veiculosCount > 0) {
                const details = document.createElement('details');
                details.style.marginTop = '5px';
                const summary = document.createElement('summary');
                summary.innerHTML = `<strong>Veículos (${veiculosCount})</strong> (Clique para ver)`;
                summary.style.cursor = 'pointer';
                summary.style.fontWeight = '600';
                summary.style.color = 'var(--cor-principal)';
                summary.style.fontSize = '13px';
                details.appendChild(summary);
                for (const id in veiculos) {
                    const veiculo = veiculos[id];
                    const p = document.createElement('p');
                    let fotoLink = '';
                    if (veiculo.fotoUrl) {
                        fotoLink = ` <a href="#" class="veiculo-foto-link" data-url="${veiculo.fotoUrl}" style="font-size: 11px; color: var(--cor-principal); text-decoration: none; font-weight: 600;">[Ver Foto]</a>`;
                    } else {
                        fotoLink = ` <span style="font-size: 11px; color: #888; font-weight: normal;">[Sem Foto]</span>`;
                    }
                    p.innerHTML = `<strong>${veiculo.carro || 'N/A'}:</strong> ${veiculo.placa || 'N/A'}${fotoLink}`;
                    p.style.fontWeight = 'normal';
                    p.style.color = 'var(--cor-texto)';
                    p.style.marginTop = '5px';
                    p.style.textAlign = 'left';
                    details.appendChild(p);
                }
                card.appendChild(details);
            } else {
                const p = document.createElement('p');
                p.innerHTML = '<strong>Veículos:</strong> N/A';
                p.style.fontWeight = 'normal';
                p.style.color = 'var(--cor-texto)';
                card.appendChild(p);
            }
            
            card.appendChild(actionsDiv);
            els.dossierOrgGrid.appendChild(card);
        });
    }
};

const filterOrgs = async () => {
    const query = els.filtroDossierOrgs.value.toLowerCase().trim();
    
    if (!query) {
        displayOrgs(globalAllOrgs); 
        initOrgSortable(); 
        return;
    }
    
    els.dossierOrgGrid.innerHTML = '<p>Buscando...</p>'; 
    
    const filteredOrgs = globalAllOrgs.filter(org => 
        org.nome.toLowerCase().includes(query)
    );
    
    const filteredPeople = await searchAllPeopleGlobal(query);
    
    displayGlobalSearchResults(filteredOrgs, filteredPeople);
    
    if (orgSortableInstance) {
        orgSortableInstance.destroy();
        orgSortableInstance = null;
    }
};

// Nível 2: Mostra as Pessoas (Membros) de uma Org
const showDossierPeople = async (orgName) => {
    els.dossierOrgContainer.style.display = 'none';
    els.dossierPeopleContainer.style.display = 'block';
    els.dossierPeopleTitle.textContent = `Membros: ${orgName}`;
    els.dossierPeopleGrid.innerHTML = '<p>Carregando membros...</p>';
    
    els.addPessoaBtn.dataset.orgName = orgName;
    
    globalCurrentPeople = [];
    
    if (orgSortableInstance) {
        orgSortableInstance.destroy();
        orgSortableInstance = null;
    }
    
    try {
        const peopleRef = ref(db, `dossies/${orgName}`);
        const snapshot = await get(peopleRef);
        
        if (!snapshot.exists()) {
            els.dossierPeopleGrid.innerHTML = '<p>Nenhum membro registrado para esta organização.</p>';
            initSortable(orgName); 
            return;
        }
        
        const peopleData = snapshot.val();
        for (const personId in peopleData) {
            globalCurrentPeople.push({
                id: personId,
                org: orgName,
                ...peopleData[personId]
            });
        }
        
        globalCurrentPeople.sort((a, b) => {
            const indexA = a.hierarquiaIndex !== undefined ? a.hierarquiaIndex : Infinity;
            const indexB = b.hierarquiaIndex !== undefined ? b.hierarquiaIndex : Infinity;
            if (indexA !== indexB) {
                return indexA - indexB; 
            }
            return (a.nome || '').localeCompare(b.nome || ''); 
        });
        
        displayPeople(globalCurrentPeople);
        
        initSortable(orgName); 
        
    } catch (error) {
        els.dossierPeopleGrid.innerHTML = `<p style="color: var(--cor-erro);">Erro ao carregar membros: ${error.message}</p>`;
    }
};

// Renderiza os cards das Pessoas (Membros)
const displayPeople = (people) => {
    els.dossierPeopleGrid.innerHTML = '';
    if (people.length === 0) {
        els.dossierPeopleGrid.innerHTML = '<p>Nenhum membro encontrado para este filtro.</p>';
        return;
    }

    people.forEach(entry => {
        const card = document.createElement('div');
        card.className = 'dossier-entry-card';
        card.dataset.id = entry.id; 
        
        const fotoDiv = document.createElement('div');
        fotoDiv.className = 'dossier-foto';
        if (entry.fotoUrl) {
            const img = document.createElement('img');
            img.src = entry.fotoUrl;
            img.alt = `Foto de ${entry.nome}`;
            // NOVO: Adiciona o listener para o Lightbox
            img.addEventListener('click', (e) => {
                e.stopPropagation();
                showImageLightbox(entry.fotoUrl);
            });
            fotoDiv.appendChild(img);
        } else {
            fotoDiv.textContent = 'Sem Foto';
        }
        
        const nomeH4 = document.createElement('h4');
        nomeH4.textContent = entry.nome || '(Sem Nome)';
        
        const numeroP = document.createElement('p');
        numeroP.textContent = entry.numero || '(Sem Número)';

        const cargoP = document.createElement('p');
        cargoP.innerHTML = `<strong>Cargo:</strong> ${entry.cargo || 'N/A'}`;
        
        
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'dossier-actions';
        actionsDiv.innerHTML = `
            <button class="action-btn muted edit-dossier-btn" data-org="${entry.org}" data-id="${entry.id}">✏️ Editar</button>
            <button class="action-btn danger delete-dossier-btn" data-org="${entry.org}" data-id="${entry.id}">❌ Apagar</button>
        `;
        
        card.appendChild(fotoDiv);
        card.appendChild(nomeH4);
        card.appendChild(numeroP);
        card.appendChild(cargoP);
        
        if (entry.instagram) {
            const instagramP = document.createElement('p');
            let instaHandle = entry.instagram.startsWith('@') ? entry.instagram.substring(1) : entry.instagram;
            instaHandle = instaHandle.split('/')[0]; 
            
            instagramP.innerHTML = `<strong>Instagram:</strong> <span style="color: var(--cor-principal); font-weight: 500;">@${instaHandle}</span>`;
            
            instagramP.style.fontSize = '13px';
            card.appendChild(instagramP);
        }
        
        const veiculos = entry.veiculos || {};
        const veiculosCount = Object.keys(veiculos).length;

        if (veiculosCount > 0) {
            const details = document.createElement('details');
            details.style.marginTop = '5px';
            
            const summary = document.createElement('summary');
            summary.innerHTML = `<strong>Veículos (${veiculosCount})</strong> (Clique para ver)`;
            summary.style.cursor = 'pointer';
            summary.style.fontWeight = '600';
            summary.style.color = 'var(--cor-principal)';
            summary.style.fontSize = '13px';
            
            details.appendChild(summary);
            
            for (const id in veiculos) {
                const veiculo = veiculos[id];
                const p = document.createElement('p');
                
                let fotoLink = '';
                if (veiculo.fotoUrl) {
                    fotoLink = ` <a href="#" class="veiculo-foto-link" data-url="${veiculo.fotoUrl}" style="font-size: 11px; color: var(--cor-principal); text-decoration: none; font-weight: 600;">[Ver Foto]</a>`;
                } else {
                    fotoLink = ` <span style="font-size: 11px; color: #888; font-weight: normal;">[Sem Foto]</span>`;
                }
                
                p.innerHTML = `<strong>${veiculo.carro || 'N/A'}:</strong> ${veiculo.placa || 'N/A'}${fotoLink}`;
                p.style.fontWeight = 'normal';
                p.style.color = 'var(--cor-texto)';
                p.style.marginTop = '5px';
                p.style.textAlign = 'left';
                details.appendChild(p);
            }
            card.appendChild(details);
        } else {
            const p = document.createElement('p');
            p.innerHTML = '<strong>Veículos:</strong> N/A';
            p.style.fontWeight = 'normal';
            p.style.color = 'var(--cor-texto)';
            card.appendChild(p);
        }
        
        card.appendChild(actionsDiv); 
        
        els.dossierPeopleGrid.appendChild(card);
    });
};

// Filtra a lista de Pessoas (Membros)
const filterPeople = () => {
    const query = els.filtroDossierPeople.value.toLowerCase().trim();
    if (!query) {
        displayPeople(globalCurrentPeople);
        return;
    }
    
    const filteredPeople = globalCurrentPeople.filter(entry => {
        const nome = entry.nome ? entry.nome.toLowerCase() : '';
        const cargo = entry.cargo ? entry.cargo.toLowerCase() : '';
        const instagram = entry.instagram ? entry.instagram.toLowerCase() : ''; 
        
        let veiculoMatch = false;
        if (entry.veiculos) {
            for (const id in entry.veiculos) {
                const v = entry.veiculos[id];
                if ((v.carro && v.carro.toLowerCase().includes(query)) || (v.placa && v.placa.toLowerCase().includes(query))) {
                    veiculoMatch = true;
                    break;
                }
            }
        }
        
        return nome.includes(query) || cargo.includes(query) || instagram.includes(query) || veiculoMatch; 
    });
    
    displayPeople(filteredPeople);
};

// --- Funções dos Modais de Organização (Base) ---

const openAddOrgModal = () => {
    els.orgModalTitle.textContent = "Adicionar Nova Base";
    els.editOrgId.value = '';
    els.orgNome.value = '';
    els.orgNome.disabled = false;
    els.orgFotoUrl.value = '';
    els.orgInfo.value = '';
    els.deleteOrgBtn.style.display = 'none';
    
    document.querySelectorAll('.input-invalido').forEach(el => el.classList.remove('input-invalido'));
    
    els.orgModalOverlay.style.display = 'block';
    els.orgModal.style.display = 'block';
    els.orgNome.focus();
};

const openEditOrgModal = (orgId) => {
    const org = globalAllOrgs.find(o => o.id === orgId);
    if (!org) {
        showToast("Erro: Organização não encontrada.", "error");
        return;
    }
    
    els.orgModalTitle.textContent = "Editar Base";
    els.editOrgId.value = org.id;
    els.orgNome.value = org.nome;
    els.orgNome.disabled = true;
    els.orgFotoUrl.value = org.fotoUrl || '';
    els.orgInfo.value = org.info || '';
    els.deleteOrgBtn.style.display = 'inline-block';
    
    document.querySelectorAll('.input-invalido').forEach(el => el.classList.remove('input-invalido'));

    els.orgModalOverlay.style.display = 'block';
    els.orgModal.style.display = 'block';
    els.orgFotoUrl.focus();
};

const closeOrgModal = () => {
    els.orgModalOverlay.style.display = 'none';
    els.orgModal.style.display = 'none';
};

// =================================================================
// INÍCIO: ALTERAÇÃO (saveOrg para adicionar ordemIndex)
// =================================================================
const saveOrg = async () => {
    const orgNome = capitalizeText(els.orgNome.value.trim());
    const orgId = els.editOrgId.value || orgNome;
    
    if (!orgId) {
        showToast("O Nome da Organização é obrigatório.", "error");
        els.orgNome.classList.add('input-invalido');
        return;
    }
    els.orgNome.classList.remove('input-invalido');
    
    const orgRef = ref(db, `organizacoes/${orgId}`);
    
    let existingIndex = 9999;
    if (els.editOrgId.value) {
        try {
            const snapshot = await get(orgRef);
            if (snapshot.exists()) {
                existingIndex = snapshot.val().ordemIndex !== undefined ? snapshot.val().ordemIndex : 9999;
            }
        } catch (e) {
            console.error("Erro ao buscar ordemIndex:", e);
        }
    } 

    const orgData = {
        nome: orgNome,
        fotoUrl: els.orgFotoUrl.value.trim(),
        info: els.orgInfo.value.trim(),
        ordemIndex: existingIndex 
    };
    
    set(orgRef, orgData)
        .then(() => {
            showToast("Base salva com sucesso!", "success");
            closeOrgModal();
            showDossierOrgs();
        })
        .catch(err => showToast(`Erro ao salvar: ${err.message}`, "error"));
};
// =================================================================
// FIM: ALTERAÇÃO
// =================================================================

const deleteOrg = () => {
    const orgId = els.editOrgId.value;
    if (!orgId) return;
    
    if (confirm(`ATENÇÃO:\n\nIsso apagará as INFORMAÇÕES DA BASE "${orgId}".\n\NIsso NÃO apagará os membros (pessoas) que estão dentro dela.\n\nDeseja continuar?`)) {
        remove(ref(db, `organizacoes/${orgId}`))
            .then(() => {
                showToast("Informações da base removidas.", "success");
                closeOrgModal();
                showDossierOrgs();
            })
            .catch(err => showToast(`Erro: ${err.message}`, "error"));
    }
};

// --- Funções dos Modais de Pessoa (Membros) ---

// --- INÍCIO: NOVAS FUNÇÕES DO GERENCIADOR DE VEÍCULOS (Com Edição) ---

const renderModalVeiculos = (listaElement) => {
    listaElement.innerHTML = ''; 
    if (Object.keys(tempVeiculos).length === 0) {
        listaElement.innerHTML = '<p style="font-size: 13px; text-align: center; margin: 0; padding: 5px;">Nenhum veículo adicionado.</p>';
        return;
    }
    
    for (const key in tempVeiculos) {
        const veiculo = tempVeiculos[key];
        const itemDiv = document.createElement('div');
        itemDiv.className = 'veiculo-item-modal';
        itemDiv.innerHTML = `
            <span style="flex-grow: 1;"><strong>${veiculo.carro || 'N/A'}:</strong> ${veiculo.placa || 'N/A'}</span>
            <button class="muted action-btn edit-veiculo-btn" data-key="${key}">Editar</button>
            <button class="danger action-btn remove-veiculo-btn" data-key="${key}">Remover</button>
        `;
        listaElement.appendChild(itemDiv);
    }
};

const iniciarEdicaoVeiculo = (key, modalPrefix) => {
    if (!tempVeiculos[key]) return;
    
    const veiculo = tempVeiculos[key];
    veiculoEmEdicaoKey = key; 
    
    els[modalPrefix + 'CarroNome'].value = veiculo.carro;
    els[modalPrefix + 'CarroPlaca'].value = veiculo.placa;
    els[modalPrefix + 'CarroFoto'].value = veiculo.fotoUrl;
    
    els[modalPrefix + 'AddVeiculoBtn'].textContent = 'Atualizar Veículo';
    els[modalPrefix + 'CancelVeiculoBtn'].style.display = 'inline-block';
    
    els[modalPrefix + 'CarroNome'].focus();
};

const cancelarEdicaoVeiculo = (modalPrefix) => {
    veiculoEmEdicaoKey = null; 
    
    els[modalPrefix + 'CarroNome'].value = '';
    els[modalPrefix + 'CarroPlaca'].value = '';
    els[modalPrefix + 'CarroFoto'].value = '';
    
    els[modalPrefix + 'AddVeiculoBtn'].textContent = '+ Adicionar Veículo';
    els[modalPrefix + 'CancelVeiculoBtn'].style.display = 'none';
};

const adicionarOuAtualizarVeiculoTemp = (modalPrefix) => {
    const carroEl = els[modalPrefix + 'CarroNome'];
    const placaEl = els[modalPrefix + 'CarroPlaca'];
    const fotoEl = els[modalPrefix + 'CarroFoto'];
    const listaEl = els[modalPrefix + 'ListaVeiculos'];

    const carro = carroEl.value.trim();
    const placa = placaEl.value.trim().toUpperCase();
    const fotoUrl = fotoEl.value.trim();
    
    if (!carro || !placa) {
        showToast("Preencha o nome do carro e a placa.", "error");
        return;
    }
    
    if (veiculoEmEdicaoKey) {
        if (tempVeiculos[veiculoEmEdicaoKey]) {
            tempVeiculos[veiculoEmEdicaoKey] = { carro, placa, fotoUrl };
        }
    } else {
        const tempKey = `temp_${Date.now()}`;
        tempVeiculos[tempKey] = { carro, placa, fotoUrl };
    }
    
    renderModalVeiculos(listaEl); 
    cancelarEdicaoVeiculo(modalPrefix); 
};

const removerVeiculoTemp = (key, listaEl) => {
    if (tempVeiculos[key]) {
        delete tempVeiculos[key];
        renderModalVeiculos(listaEl);
    }
};
// --- FIM: Funções do Gerenciador de Veículos ---


const openAddDossierModal = (orgName) => {
    els.addDossierOrganizacao.value = orgName;
    els.addDossierNome.value = '';
    els.addDossierNumero.value = '';
    els.addDossierCargo.value = '';
    els.addDossierFotoUrl.value = '';
    
    tempVeiculos = {}; 
    cancelarEdicaoVeiculo('addModal'); 
    renderModalVeiculos(els.addModalListaVeiculos); 
    
    document.querySelectorAll('.input-invalido').forEach(el => el.classList.remove('input-invalido'));
    
    els.addDossierOverlay.style.display = 'block';
    els.addDossierModal.style.display = 'block';
    els.addDossierNome.focus();
};

const closeAddDossierModal = () => {
    els.addDossierOverlay.style.display = 'none';
    els.addDossierModal.style.display = 'none';
    cancelarEdicaoVeiculo('addModal'); 
};

const saveNewDossierEntry = () => {
    const org = els.addDossierOrganizacao.value.trim();
    if (!org) {
        showToast("Erro: Organização não definida.", "error");
        return;
    }
    
    const nome = els.addDossierNome.value.trim();
    if (!nome) {
        showToast("O Nome da pessoa é obrigatório.", "error");
        els.addDossierNome.classList.add('input-invalido');
        return;
    }
    els.addDossierNome.classList.remove('input-invalido');

    const agora = new Date();
    const dia = String(agora.getDate()).padStart(2, '0');
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    const ano = agora.getFullYear();
    const horas = String(agora.getHours()).padStart(2, '0');
    const minutos = String(agora.getMinutes()).padStart(2, '0');

    const newEntry = {
        organizacao: org,
        nome: nome,
        numero: els.addDossierNumero.value.trim(),
        cargo: els.addDossierCargo.value.trim(),
        fotoUrl: els.addDossierFotoUrl.value.trim(),
        instagram: "", 
        veiculos: tempVeiculos, 
        hierarquiaIndex: 9999, 
        data: `${dia}/${mes}/${ano} ${horas}:${minutos}`
    };
    
    push(ref(db, `dossies/${org}`), newEntry)
        .then(() => {
             showToast("Nova pessoa salva no dossiê!", "success");
             closeAddDossierModal();
             showDossierPeople(org);
        })
        .catch(err => showToast(`Erro ao salvar: ${err.message}`, "error"));
};

const openEditDossierModal = async (org, id) => {
    let entry = globalCurrentPeople.find(e => e.id === id && e.org === org);
    
    if (!entry) {
        try {
            const entryRef = ref(db, `dossies/${org}/${id}`);
            const snapshot = await get(entryRef);
            if (snapshot.exists()) {
                entry = { id: snapshot.key, org: org, ...snapshot.val() };
                globalCurrentPeople = [entry];
            } else {
                showToast("Erro: Entrada não encontrada no Banco de Dados.", "error");
                return;
            }
        } catch (e) {
            showToast(`Erro ao buscar dados da pessoa: ${e.message}`, "error");
            return;
        }
    }
    
    els.editDossierOrg.value = entry.org;
    els.editDossierId.value = entry.id;
    els.editDossierNome.value = entry.nome || '';
    els.editDossierNumero.value = entry.numero || '';
    els.editDossierCargo.value = entry.cargo || '';
    els.editDossierFotoUrl.value = entry.fotoUrl || '';
    els.editDossierInstagram.value = entry.instagram || ''; 
    
    tempVeiculos = { ...(entry.veiculos || {}) };
    cancelarEdicaoVeiculo('editModal'); 
    renderModalVeiculos(els.editModalListaVeiculos);
    
    els.editDossierOverlay.style.display = 'block';
    els.editDossierModal.style.display = 'block';
};

const closeEditDossierModal = () => {
    els.editDossierOverlay.style.display = 'none';
    els.editDossierModal.style.display = 'none';
    cancelarEdicaoVeiculo('editModal'); 
};

const saveDossierChanges = () => {
    const org = els.editDossierOrg.value;
    const id = els.editDossierId.value;
    
    if (!org || !id) {
        showToast("Erro: ID da entrada perdido.", "error");
        return;
    }
    
    const originalEntry = globalCurrentPeople.find(e => e.id === id && e.org === org);
    if (!originalEntry) {
        showToast("Erro: Entrada original não encontrada.", "error");
        return;
    }
    
    const updatedEntry = {
        ...originalEntry,
        nome: els.editDossierNome.value.trim(),
        numero: els.editDossierNumero.value.trim(),
        cargo: els.editDossierCargo.value.trim(),
        fotoUrl: els.editDossierFotoUrl.value.trim(),
        instagram: els.editDossierInstagram.value.trim(), 
        veiculos: tempVeiculos 
    };
    
    delete updatedEntry.id;
    delete updatedEntry.org;

    const entryRef = ref(db, `dossies/${org}/${id}`);
    set(entryRef, updatedEntry)
        .then(() => {
            showToast("Dossiê atualizado com sucesso!", "success");
            closeEditDossierModal();
            showDossierPeople(org);
        })
        .catch((error) => {
            showToast(`Erro ao salvar: ${error.message}`, "error");
        });
};

const removeDossierEntry = (orgName, entryId) => {
    const userTagUpper = displayUserTag(currentUserData?.tag).toUpperCase();
    if (!currentUserData || (userTagUpper !== 'ADMIN' && userTagUpper !== 'AGUIAS')) {
        showToast("Apenas Admin/Águias podem remover entradas.", "error");
        return;
    }
    
    if (confirm("Tem certeza que deseja remover esta PESSOA do dossiê?")) {
        const entryRef = ref(db, `dossies/${orgName}/${entryId}`);
        remove(entryRef)
            .then(() => {
                showToast("Pessoa removida do dossiê.", "success");
                showDossierPeople(orgName);
            })
            .catch((error) => {
                showToast(`Erro ao remover: ${error.message}`, "error");
            });
    }
};

// ===========================================
// INÍCIO DA ALTERAÇÃO (Botão de Migração 1)
// ===========================================
const migrateVendasToDossier = async () => {
    if (!confirm("Isso irá copiar *todas* as vendas com organização para o Dossiê de Pessoas. (Já faz verificação de duplicados). Deseja continuar?")) {
        return;
    }
    
    showToast("Iniciando migração... Isso pode demorar.", "default", 5000);
    
    // --- INÍCIO DA MUDANÇA ---
    let isSuccess = false; // Flag para rastrear o sucesso
    // --- FIM DA MUDANÇA ---
    
    els.migrateDossierBtn.disabled = true;
    els.migrateDossierBtn.textContent = "Migrando...";
    
    try {
        const vendasRef = ref(db, 'vendas');
        const snapshot = await get(vendasRef);
        
        if (!snapshot.exists()) {
            showToast("Nenhuma venda encontrada para migrar.", "error");
            // --- MUDANÇA: Mesmo sem vendas, consideramos "sucesso"
            isSuccess = true; 
            return;
        }
        
        const vendas = snapshot.val();
        let count = 0;
        
        for (const vendaId in vendas) {
            const venda = vendas[vendaId];
            
            const vendaData = {
                cliente: venda.cliente,
                organizacao: venda.organizacao,
                telefone: venda.telefone,
                vendaValorObs: venda.vendaValorObs || 'N/A (Migrado)',
                dataHora: venda.dataHora,
                carro: venda.carro,
                placas: venda.placas
            };

            await addDossierEntry(vendaData, null);
            count++;
        }
        
        showToast(`Migração concluída! ${count} registros verificados/migrados.`, "success");
        // --- INÍCIO DA MUDANÇA ---
        isSuccess = true; // Marca como sucesso
        // --- FIM DA MUDANÇA ---
        
    } catch (error) {
        showToast(`Erro na migração: ${error.message}`, "error");
        // --- INÍCIO DA MUDANÇA ---
        isSuccess = false; // Marca como falha
        // --- FIM DA MUDANÇA ---
    } finally {
        // --- INÍCIO DA MUDANÇA ---
        if (isSuccess) {
            // Se deu certo, mantém desabilitado e muda o texto
            els.migrateDossierBtn.textContent = "Migração Concluída";
            // Se preferir OCULTAR o botão, descomente a linha abaixo:
            // els.migrateDossierBtn.style.display = 'none';
        } else {
            // Se deu erro, reabilita para tentar de novo
            els.migrateDossierBtn.disabled = false;
            els.migrateDossierBtn.textContent = "Migrar Vendas Antigas para Dossiê";
        }
        // --- FIM DA MUDANÇA ---
    }
};
// ===========================================
// FIM DA ALTERAÇÃO (Botão de Migração 1)
// ===========================================

// ===========================================
// INÍCIO DA ALTERAÇÃO (Botão de Migração 2)
// ===========================================
const migrateVeiculosData = async () => {
    if (!confirm("ATENÇÃO: Isso irá converter TODOS os campos 'carro' e 'placas' (com vírgulas) para o novo sistema de veículos. Faça isso APENAS UMA VEZ.\n\nDeseja continuar?")) {
        return;
    }
    
    showToast("Iniciando migração de veículos... Isso pode demorar.", "default", 5000);
    
    // --- INÍCIO DA MUDANÇA ---
    let isSuccess = false; // Flag para rastrear o sucesso
    // --- FIM DA MUDANÇA ---
    
    els.migrateVeiculosBtn.disabled = true;
    els.migrateVeiculosBtn.textContent = "Migrando...";
    
    try {
        const dossiesRef = ref(db, 'dossies');
        const snapshot = await get(dossiesRef);
        
        if (!snapshot.exists()) {
            showToast("Nenhum dossiê encontrado.", "error");
            // --- MUDANÇA: Mesmo sem dossiê, consideramos "sucesso"
            isSuccess = true;
            return;
        }
        
        const dossies = snapshot.val();
        let count = 0;
        const updates = {};
        
        for (const org in dossies) {
            for (const personId in dossies[org]) {
                const person = dossies[org][personId];
                
                if ((person.carro || person.placas) && !person.veiculos) {
                    const newVeiculos = {};
                    const carros = person.carro ? person.carro.split(',').map(c => c.trim()) : [];
                    const placas = person.placas ? person.placas.split(',').map(p => p.trim()) : [];
                    
                    const maxLen = Math.max(carros.length, placas.length);
                    
                    for (let i = 0; i < maxLen; i++) {
                        const newKey = `mig_${i}`;
                        newVeiculos[newKey] = {
                            carro: carros[i] || 'N/A',
                            placa: placas[i] || 'N/A',
                            fotoUrl: '' 
                        };
                    }
                    
                    const path = `dossies/${org}/${personId}`;
                    updates[`${path}/veiculos`] = newVeiculos;
                    updates[`${path}/carro`] = null; 
                    updates[`${path}/placas`] = null; 
                    count++;
                }
            }
        }
        
        if (count > 0) {
            await update(ref(db), updates);
            showToast(`Migração de veículos concluída! ${count} registros atualizados.`, "success");
        } else {
            showToast("Nenhum registro antigo para migrar.", "default");
        }
        
        // --- INÍCIO DA MUDANÇA ---
        isSuccess = true; // Marca como sucesso (mesmo se não houver o que migrar)
        // --- FIM DA MUDANÇA ---
        
    } catch (error) {
        showToast(`Erro na migração de veículos: ${error.message}`, "error");
        // --- INÍCIO DA MUDANÇA ---
        isSuccess = false; // Marca como falha
        // --- FIM DA MUDANÇA ---
    } finally {
        // --- INÍCIO DA MUDANÇA ---
        if (isSuccess) {
            // Se deu certo, mantém desabilitado e muda o texto
            els.migrateVeiculosBtn.textContent = "Migração Concluída";
            // Se preferir OCULTAR o botão, descomente a linha abaixo:
            // els.migrateVeiculosBtn.style.display = 'none';
        } else {
            // Se deu erro, reabilita para tentar de novo
            els.migrateVeiculosBtn.disabled = false;
            els.migrateVeiculosBtn.textContent = "Migrar Veículos Antigos (Dossiê)";
        }
        // --- FIM DA MUDANÇA ---
    }
};
// ===========================================
// FIM DA ALTERAÇÃO (Botão de Migração 2)
// ===========================================

// **** FIM DAS FUNÇÕES DO DOSSIÊ (v12) ****


;
// ---- build separator ----

// ===== 07_ui_theme_tour_events.js =====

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


;
// ---- build separator ----

// ===== 08_admin_panel.js =====
const deleteUser = (uid, displayName) => {
    if (confirm(`ATENÇÃO:\n\nTem certeza que deseja apagar o usuário "${displayName}"?\n\nIsso removerá o registro dele do banco de dados (e suas permissões).\n\nIMPORTANTE: Para apagar o LOGIN dele permanentemente, você ainda precisará ir ao painel "Authentication" do Firebase.`)) {
        
        const userRef = ref(db, `usuarios/${uid}`);
        remove(userRef)
            .then(async () => {
                await adminLogAction('delete_user', { targetUid: uid, targetName: displayName });
                showToast(`Usuário "${displayName}" apagado do banco de dados.`, 'success');
                loadAdminPanel();
            })
            .catch((error) => {
                showToast(`Erro ao apagar usuário: ${error.message}`, 'error');
            });
    }
};

/**
 * Carrega a lista de usuários e incorpora o status online.
 * @param {boolean} fetchStatus - Indica se deve buscar o status online se ainda não tiver.
 */
const computeAdminStats = async (usersList = null) => {
    try {
        const [vendasSnap, dossiesSnap, orgsSnap] = await Promise.all([
            get(ref(db, "vendas")),
            get(ref(db, "dossies")),
            get(ref(db, "organizacoes"))
        ]);
        const users = usersList || [];
        const totalUsers = users.length;
        const admins = users.filter(u => displayUserTag(u.tag) === "admin").length;
        const aguias = users.filter(u => displayUserTag(u.tag) === "aguias").length;
        const visitantes = users.filter(u => displayUserTag(u.tag) === "visitante").length;
        const onlineUsers = Object.values(globalOnlineStatus || {}).filter(s => s.isOnline).length;
        let totalDossies = 0;
        if (dossiesSnap.exists()) dossiesSnap.forEach(org => { org.forEach(() => totalDossies++); });
        let totalOrgs = 0;
        if (orgsSnap.exists()) orgsSnap.forEach(() => totalOrgs++);
        let totalVendas = 0;
        if (vendasSnap.exists()) vendasSnap.forEach(() => totalVendas++);

        if (els.statTotalUsers) els.statTotalUsers.textContent = totalUsers;
        if (els.statAdmins) els.statAdmins.textContent = admins;
        if (els.statÁguias) els.statÁguias.textContent = aguias;
        if (els.statVisitantes) els.statVisitantes.textContent = visitantes;
        if (els.statOnlineUsers) els.statOnlineUsers.textContent = onlineUsers;
        if (els.statVendas) els.statVendas.textContent = totalVendas;
        if (els.statDossies) els.statDossies.textContent = totalDossies;
        if (els.statOrganizacoes) els.statOrganizacoes.textContent = totalOrgs;
    } catch (err) {
        console.warn("Falha ao montar dashboard admin:", err.message);
    }
};

const renderAdminLogs = (items = []) => {
    if (!els.adminLogsList) return;
    if (!items.length) {
        els.adminLogsList.innerHTML = '<p class="small">Nenhum log administrativo encontrado.</p>';
        return;
    }
    els.adminLogsList.innerHTML = items.map(item => {
        const actionLabel = adminActionLabelMap[item.action] || capitalizeText(String(item.action || 'ação').replace(/_/g, ' '));
        const detailPairs = Object.entries(item.details || {}).slice(0, 6).map(([k,v]) => {
            const keyLabel = adminDetailLabelMap[k] || capitalizeText(String(k).replace(/_/g, ' '));
            const value = typeof v === 'boolean' ? (v ? 'Sim' : 'Não') : String(v);
            return `<span><strong>${keyLabel}:</strong> ${value}</span>`;
        }).join('');
        return `
            <article class="admin-log-item">
                <div class="admin-log-top">
                    <strong>${actionLabel}</strong>
                    <span>${new Date(item.createdAt || Date.now()).toLocaleString('pt-BR')}</span>
                </div>
                <div class="admin-log-meta">${item.actorName || 'Administrador'} • ${displayUserTag(item.actorTag || 'admin')}</div>
                <div class="admin-log-details">${detailPairs || '<span>Sem detalhes adicionais.</span>'}</div>
            </article>
        `;
    }).join('');
};

const loadAdminLogs = async () => {
    if (!els.adminLogsList || !userCan('viewAuditLogs')) return;
    setContainerLoading(els.adminLogsList, 'Carregando logs...');
    try {
        const snap = await get(ref(db, 'adminLogs'));
        const items = [];
        if (snap.exists()) {
            snap.forEach(child => items.push({ id: child.key, ...child.val() }));
        }
        items.sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0));
        renderAdminLogs(items.slice(0, 30));
    } catch (error) {
        els.adminLogsList.innerHTML = `<p class="small">Erro ao carregar logs: ${error.message}</p>`;
    }
};

const loadAdminPanel = async (fetchStatus = true) => {
    setButtonLoading(els.adminRefreshBtn, true);
    
    // 1. Garante que os dados de status online estejam disponíveis
    if (fetchStatus) {
        const statusSnapshot = await get(ref(db, 'onlineStatus'));
        const now = Date.now();
        globalOnlineStatus = {}; 
        
        if (statusSnapshot.exists()) {
            statusSnapshot.forEach(child => {
                const userStatus = child.val();
                const inactivity = now - userStatus.lastActive;
                const isOnline = inactivity < 60000; 
                
                globalOnlineStatus[child.key] = {
                    isOnline: isOnline,
                    inactivity: inactivity
                };
            });
        }
    }
    
    // CORREÇÃO: Colspan de 4 para 2
    els.adminUserListBody.innerHTML = '<tr><td colspan="2" style="text-align: center;">Carregando...</td></tr>';
    if (els.adminLogsRefreshBtn) els.adminLogsRefreshBtn.disabled = true;
    
    try {
        const usersSnapshot = await get(ref(db, 'usuarios'));
        if (!usersSnapshot.exists()) {
            // CORREÇÃO: Colspan de 4 para 2
            els.adminUserListBody.innerHTML = '<tr><td colspan="2" style="text-align: center;">Nenhum usuário encontrado.</td></tr>';
            return;
        }
        
        const usersList = [];
        usersSnapshot.forEach(userSnap => {
            const userData = userSnap.val() || {};
            const normalizedTag = displayUserTag(userData.tag);
            const normalizedRole = normalizeUserRole(userData.role, normalizedTag);
            if (userData.displayName && userData.displayName.toLowerCase() === 'snow') {
                return;
            }
            usersList.push({ uid: userSnap.key, ...userData, tag: normalizedTag, role: normalizedRole });
        });

        // Re-ordena: Online (Águias/Admin) > Offline (Águias/Admin) > Visitante
        const tagOrder = { 'ADMIN': 1, 'AGUIAS': 2, 'VISITANTE': 3 };
        
        usersList.sort((a, b) => {
            const statusA = globalOnlineStatus[a.uid] || { isOnline: false, inactivity: Infinity };
            const statusB = globalOnlineStatus[b.uid] || { isOnline: false, inactivity: Infinity };
            
            // 1. Ordem por Online vs Offline
            if (statusA.isOnline !== statusB.isOnline) {
                return statusA.isOnline ? -1 : 1; 
            }
            
            // 2. Ordem por Tag (Admin/Águias/Visitante)
            const tagA = (tagOrder[displayUserTag(a.tag).toUpperCase()] || 4);
            const tagB = (tagOrder[displayUserTag(b.tag).toUpperCase()] || 4);
            if (tagA !== tagB) {
                return tagA - tagB;
            }
            
            // 3. Ordem por Inatividade (Menos inativo primeiro)
            if (statusA.inactivity !== statusB.inactivity) {
                return statusA.inactivity - statusB.inactivity;
            }

            // 4. Ordem alfabética (fallback)
            return (a.displayName || '').localeCompare(b.displayName || '');
        });

        els.adminUserListBody.innerHTML = '';
        
        const queryText = (els.adminUserSearch?.value || "").trim().toLowerCase();
        const filteredUsers = usersList.filter(user => {
            if (!queryText) return true;
            const hay = `${user.displayName || ""} ${user.email || ""} ${displayUserTag(user.tag)}`.toLowerCase();
            return hay.includes(queryText);
        });

        await computeAdminStats(usersList);

        if (!filteredUsers.length) {
            els.adminUserListBody.innerHTML = '<tr><td colspan="2" style="text-align:center;">Nenhum usuário encontrado para o filtro atual.</td></tr>';
            return;
        }

        filteredUsers.forEach(user => {
            const uid = user.uid;
            const userData = user;
            const status = globalOnlineStatus[uid] || { isOnline: false, inactivity: Infinity };
            
            const row = els.adminUserListBody.insertRow();
            row.dataset.uid = uid;
            
            // --- INÍCIO DA MODIFICAÇÃO (AGRUPAMENTO) ---
            // CÉLULA PRINCIPAL (Nome, Atividade, Tag)
            const mainCell = row.insertCell();
            mainCell.style.verticalAlign = 'top'; // Alinha no topo para a pilha
            mainCell.style.padding = '8px 6px'; // Espaçamento padrão

            // 1. Nome (com status dot)
            const nameDiv = document.createElement('div');
            nameDiv.style.display = 'flex';
            nameDiv.style.alignItems = 'center';
            nameDiv.style.fontWeight = '700';
            nameDiv.style.fontSize = '16px'; // Destaque para o nome
            nameDiv.style.marginBottom = '4px'; // Espaço abaixo do nome
            
            const statusDotClass = status.isOnline ? 'status-online' : 'status-offline';
            const displayNameText = userData.displayName || '(Sem nome)';
            
            const avatar = document.createElement('img');
            avatar.className = 'user-avatar';
            avatar.alt = displayNameText;
            avatar.src = userData.photoURL || 'assets/img/logo-aguias-mc.png?v=4';
            avatar.onerror = () => { avatar.src = 'assets/img/logo-aguias-mc.png?v=4'; };

            const dot = document.createElement('span');
            dot.className = `status-dot ${statusDotClass}`;
            dot.title = status.isOnline ? 'Online' : 'Inativo';
            dot.style.flexShrink = '0';

            const titleWrap = document.createElement('div');
            titleWrap.className = 'user-row-block';
            const titleSpan = document.createElement('span');
            titleSpan.textContent = displayNameText;
            titleWrap.appendChild(titleSpan);
            const metaSpan = document.createElement('span');
            metaSpan.className = 'user-meta';
            metaSpan.textContent = userData.email || 'Sem email';
            titleWrap.appendChild(metaSpan);

            nameDiv.appendChild(avatar);
            nameDiv.appendChild(dot);
            nameDiv.appendChild(titleWrap);
            mainCell.appendChild(nameDiv);

            // 2. Atividade
            const activitySpan = document.createElement('span');
            activitySpan.style.fontSize = '13px';
            activitySpan.style.display = 'block'; // Empilha abaixo do nome
            activitySpan.style.marginLeft = '20px'; // Indenta (abaixo do nome, alinhado com o texto)
            activitySpan.style.marginBottom = '8px'; // Espaço abaixo da atividade
            
            const statusText = status.isOnline 
                                ? `Ativo (agora)` 
                                : `Inativo há ${formatInactivityTime(status.inactivity)}`;
            activitySpan.textContent = statusText;

            if (status.isOnline) {
                activitySpan.style.color = '#00b33c';
            } else {
                activitySpan.style.color = 'var(--cor-erro)';
            }
            
            if (!status.isOnline && status.inactivity > 60000 * 60 * 24) { // Mais de 24h
                 activitySpan.textContent = 'Inativo há muito tempo';
                 activitySpan.style.color = '#888';
            }
            mainCell.appendChild(activitySpan);
            
            // 3. Permissão (Tag)
            const tagContainer = document.createElement('div');
            tagContainer.style.marginLeft = '20px'; // Indenta
            
            if (uid === currentUser.uid) {
                tagContainer.textContent = `👑 ${displayUserTag(userData.tag)} (Você)`;
                tagContainer.style.fontWeight = '600';
            } else {
                const select = document.createElement('select');
                select.style.width = 'auto'; // Ajusta ao conteúdo
                select.style.maxWidth = '200px';
                select.dataset.uid = uid; 
                
                const optVisitante = document.createElement('option');
                optVisitante.value = 'Visitante';
                optVisitante.textContent = 'Visitante';
                select.appendChild(optVisitante);
                
                const optAguias = document.createElement('option');
                optAguias.value = 'AGUIAS';
                optAguias.textContent = 'Águias';
                select.appendChild(optAguias);
                
                const optAdmin = document.createElement('option');
                optAdmin.value = 'ADMIN';
                optAdmin.textContent = '👑 Administrador';
                select.appendChild(optAdmin);
                
                const currentTag = displayUserTag(userData.tag).toUpperCase();
                select.value = currentTag === 'AGUIAS' ? 'AGUIAS' : (currentTag === 'ADMIN' ? 'ADMIN' : 'Visitante');
                select.onchange = (e) => updateUserTag(e.target.dataset.uid, e.target.value);
                tagContainer.appendChild(select);
            }
            mainCell.appendChild(tagContainer);

            const permissions = getUserPermissions(userData);
            const permissionsWrap = document.createElement('div');
            permissionsWrap.className = 'user-inline-actions';
            [
                ['viewDashboard', permissionLabelMap.viewDashboard],
                ['manageUsers', permissionLabelMap.manageUsers],
                ['manageCatalog', permissionLabelMap.manageCatalog],
                ['manageDossies', permissionLabelMap.manageDossies],
                ['exportData', permissionLabelMap.exportData],
                ['manageLayout', permissionLabelMap.manageLayout],
                ['sendNotifications', permissionLabelMap.sendNotifications],
                ['viewAuditLogs', permissionLabelMap.viewAuditLogs]
            ].forEach(([key, label]) => {
                const lbl = document.createElement('label');
                const chk = document.createElement('input');
                chk.type = 'checkbox';
                chk.checked = !!permissions[key];
                chk.disabled = uid === currentUser.uid;
                chk.onchange = () => update(ref(db, `usuarios/${uid}/permissoes`), { [key]: chk.checked })
                    .then(async () => {
                        await adminLogAction('update_permission', { targetUid: uid, targetName: userData.displayName || '', permission: key, enabled: chk.checked });
                        showToast('Permissão avançada atualizada.', 'success');
                    })
                    .catch((error) => showToast(`Erro ao atualizar permissão: ${error.message}`, 'error'));
                lbl.appendChild(chk);
                lbl.appendChild(document.createTextNode(label));
                permissionsWrap.appendChild(lbl);
            });
            mainCell.appendChild(permissionsWrap);
            // --- FIM DA MODIFICAÇÃO (AGRUPAMENTO) ---

            
            // CÉLULA DE AÇÕES (Agora é a segunda célula)
            const actionsCell = row.insertCell();
            actionsCell.style.textAlign = 'center';
            actionsCell.style.verticalAlign = 'middle';
            
            if (uid === currentUser.uid) {
                actionsCell.textContent = '---';
            } else {
                const deleteBtn = document.createElement('button');
                deleteBtn.textContent = '❌';
                deleteBtn.className = 'danger action-btn'; 
                deleteBtn.style.padding = '5px 8px';
                deleteBtn.style.fontSize = '14px';
                deleteBtn.style.lineHeight = '1';
                
                deleteBtn.addEventListener('click', () => {
                    deleteUser(uid, userData.displayName);
                });
                
                actionsCell.appendChild(deleteBtn);
            }
        });
        
    } catch (error) {
        showToast(`Erro ao carregar usuários: ${error.message}`, 'error');
        // CORREÇÃO: Colspan de 4 para 2
        els.adminUserListBody.innerHTML = `<tr><td colspan="2" style="text-align: center;">Erro ao carregar. ${error.message}</td></tr>`;
    }
    
    try {
        const layoutSnapshot = await get(ref(db, 'configuracoesGlobais/layout'));
        if (layoutSnapshot.exists()) {
            const settings = layoutSnapshot.val();
            els.layoutToggleNightMode.checked = settings.enableNightMode;
            els.layoutToggleBottomPanel.checked = settings.enableBottomPanel;
            els.bottomPanelText.value = settings.bottomPanelText || '';
        }
    } catch (error) {
        if(error.code !== "PERMISSION_DENIED") {
            showToast(`Erro ao carregar configurações de layout: ${error.message}`, 'error');
        }
    }

    await loadPasswordResetRequests();
    await loadAdminLogs();
    setButtonLoading(els.adminRefreshBtn, false);
    if (els.adminLogsRefreshBtn) els.adminLogsRefreshBtn.disabled = false;
};

const updateUserTag = (uid, newTag) => {
    const normalizedTag = normalizeUserTag(newTag);
    const nextRole = normalizeUserRole(null, normalizedTag);
    const userRef = ref(db, `usuarios/${uid}`);

    const finalTag = displayUserTag(normalizedTag);
    update(userRef, {
        tag: finalTag,
        role: nextRole
    })
        .then(async () => {
            await adminLogAction('update_tag', { targetUid: uid, tag: finalTag, role: nextRole });
            await push(ref(db, `notifications/${uid}`), {
                title: 'Permissão atualizada',
                message: `Sua permissão foi alterada para ${finalTag}.`,
                createdAt: Date.now(),
                read: false,
                type: 'permission'
            }).catch(() => null);
            showToast("Permissão do usuário atualizada!", 'success');
        })
        .catch((error) => {
            showToast(`Erro ao atualizar tag: ${error.message}`, 'error');
        });
};

const updateGlobalLayout = (key, value) => {
    const layoutRef = ref(db, `configuracoesGlobais/layout/${key}`);
    return set(layoutRef, value)
        .then(() => adminLogAction('update_layout', { key, value }))
        .catch((error) => {
            showToast(`Erro ao salvar configuração: ${error.message}`, 'error');
            throw error;
        });
};


const requestPasswordResetForUser = async (requestId, requestData, approve = true) => {
    if (!requestId || !requestData) return;
    try {
        if (approve) {
            await sendPasswordResetEmail(auth, requestData.email);
            await update(ref(db, `passwordResetRequests/${requestId}`), {
                status: 'aprovado',
                resolvedAt: Date.now(),
                resolvedBy: currentUser?.uid || '',
                resolvedByName: currentUser?.displayName || currentUserData?.displayName || 'Admin'
            });
            await push(ref(db, `notifications/${requestData.uid}`), {
                title: 'Redefinição aprovada',
                message: 'Seu pedido foi aprovado. Abra o email cadastrado para redefinir a senha.',
                createdAt: Date.now(),
                read: false,
                type: 'senha'
            }).catch(() => null);
            await adminLogAction('approve_password_reset', { targetUid: requestData.uid, targetName: requestData.displayName || requestData.username || '', email: requestData.email, requestId });
            showToast('Pedido aprovado e e-mail de redefinição enviado.', 'success');
        } else {
            await update(ref(db, `passwordResetRequests/${requestId}`), {
                status: 'recusado',
                resolvedAt: Date.now(),
                resolvedBy: currentUser?.uid || '',
                resolvedByName: currentUser?.displayName || currentUserData?.displayName || 'Admin'
            });
            await push(ref(db, `notifications/${requestData.uid}`), {
                title: 'Redefinição recusada',
                message: 'Seu pedido de redefinição foi recusado. Fale com um administrador.',
                createdAt: Date.now(),
                read: false,
                type: 'senha'
            }).catch(() => null);
            await adminLogAction('deny_password_reset', { targetUid: requestData.uid, targetName: requestData.displayName || requestData.username || '', requestId });
            showToast('Pedido recusado.', 'default');
        }
        loadPasswordResetRequests();
    } catch (error) {
        const msg = error.code === 'auth/too-many-requests'
          ? 'Muitas solicitações para esse email. Aguarde um pouco e tente aprovar novamente.'
          : `Erro ao processar pedido: ${error.message}`;
        showToast(msg, 'error');
    }
};

const renderPasswordResetRequests = (items = []) => {
    if (!els.passwordResetRequestsList) return;
    if (!items.length) {
        els.passwordResetRequestsList.innerHTML = '<p class="small">Nenhum pedido de redefinição pendente.</p>';
        return;
    }
    els.passwordResetRequestsList.innerHTML = items.map(item => `
      <article class="admin-log-item">
        <div class="admin-log-top">
          <strong>${item.displayName || item.username || 'Usuário sem nome'}</strong>
          <span>${new Date(item.createdAt || Date.now()).toLocaleString('pt-BR')}</span>
        </div>
        <div class="admin-log-meta">${item.email || '-'} • status: ${item.status || 'pendente'}</div>
        <div class="admin-log-details">
          <span><strong>Usuário:</strong> ${item.username || '-'}</span>
          <span><strong>UID:</strong> ${item.uid || '-'}</span>
        </div>
        <div class="actions" style="margin-top:10px; padding-top:0; border-top:none;">
          <button class="success action-btn approve-reset-btn" data-id="${item.id}">Aprovar e enviar email</button>
          <button class="danger action-btn deny-reset-btn" data-id="${item.id}">Recusar</button>
        </div>
      </article>
    `).join('');
    items.forEach(item => {
      els.passwordResetRequestsList.querySelector(`.approve-reset-btn[data-id="${item.id}"]`)?.addEventListener('click', () => requestPasswordResetForUser(item.id, item, true));
      els.passwordResetRequestsList.querySelector(`.deny-reset-btn[data-id="${item.id}"]`)?.addEventListener('click', () => requestPasswordResetForUser(item.id, item, false));
    });
};

const loadPasswordResetRequests = async () => {
    if (!els.passwordResetRequestsList || !userCan('manageUsers')) return;
    setContainerLoading(els.passwordResetRequestsList, 'Carregando pedidos...');
    try {
      const snap = await get(ref(db, 'passwordResetRequests'));
      const items = [];
      if (snap.exists()) snap.forEach(child => items.push({ id: child.key, ...child.val() }));
      const filtered = items.filter(item => !item.status || item.status === 'pendente').sort((a,b) => (b.createdAt||0)-(a.createdAt||0));
      renderPasswordResetRequests(filtered);
    } catch (error) {
      els.passwordResetRequestsList.innerHTML = `<p class="small">Erro ao carregar pedidos: ${error.message}</p>`;
    }
};

els.adminPanelBtn.onclick = () => { toggleView('admin'); renderCatalogTextarea(); loadCatalogFromDB(); };
els.layoutToggleNightMode.onchange = (e) => updateGlobalLayout('enableNightMode', e.target.checked);
els.layoutToggleBottomPanel.onchange = (e) => updateGlobalLayout('enableBottomPanel', e.target.checked);




// ----------------------------
// CATÁLOGO (Produtos e Materiais) - Admin
// ----------------------------
// ================================
// CATÁLOGO: Editor visual (sem JSON)
// ================================
const cloneObj = (o) => structuredClone(o || {});
const buildCatalogDraft = () => ({
    labels: cloneObj(productLabels),
    perUnit: cloneObj(perUnit),
    valores: cloneObj(valores),
});

const ensurePriceShape = (obj) => ({
    limpo: Number(obj?.limpo ?? 0) || 0,
    sujo: Number(obj?.sujo ?? 0) || 0,
    limpo_alianca: Number(obj?.limpo_alianca ?? 0) || 0,
    sujo_alianca: Number(obj?.sujo_alianca ?? 0) || 0,
});

const catalogKeySanitize = (raw) => String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');

const openCatalogEditor = async () => {
    // Carrega do banco antes de abrir (garante que o admin edita a versão atual)
    try {
        const snap = await get(ref(db, 'config/catalog'));
        applyCatalogConfig(snap.exists() ? snap.val() : null);
    } catch (e) {
        // se falhar, abre com o que já está em memória
    }

    const existing = document.getElementById('catalogEditorModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'catalogEditorModal';
    modal.style.position = 'fixed';
    modal.style.inset = '0';
    modal.style.zIndex = '99999';
    modal.style.background = 'var(--cor-overlay)';
    modal.style.display = 'flex';
    modal.style.alignItems = 'center';
    modal.style.justifyContent = 'center';
    modal.innerHTML = `
      <div style="width:min(1100px, 95vw); height:min(720px, 92vh); background: var(--cor-card); border:1px solid var(--cor-borda); color: var(--cor-texto); border-radius: 18px; overflow:hidden; box-shadow: 0 20px 60px rgba(0,0,0,.5); display:flex; flex-direction:column;">
        <div style="padding:14px 16px; display:flex; gap:10px; align-items:center; justify-content:space-between; border-bottom:1px solid var(--cor-borda);">
          <div>
            <div style="font-weight:800; letter-spacing:.2px;">Alterar Calculadora</div>
            <div style="opacity:.75; font-size:12px;">Edite nomes, materiais e preços. Sem JSON.</div>
          </div>
          <div style="display:flex; gap:8px; align-items:center;">
            <button id="catCloseBtn" class="muted">Fechar</button>
          </div>
        </div>

        <div style="flex:1; display:flex; min-height:0;">
          <div style="width: 340px; border-right:1px solid var(--cor-borda); padding:12px; display:flex; flex-direction:column; gap:10px; min-height:0;">
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <input id="catNewKey" placeholder="chave (ex: c4)" style="flex:1; min-width: 140px; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
              <input id="catNewLabel" placeholder="nome (ex: C4)" style="flex:1; min-width: 140px; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
              <button id="catAddBtn" class="muted" style="width:100%;">Adicionar produto</button>
            </div>

            <div style="display:flex; gap:8px;">
              <input id="catSearch" placeholder="buscar..." style="flex:1; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            </div>

            <div id="catList" style="flex:1; overflow:auto; padding-right:4px;"></div>
          </div>

          <div style="flex:1; padding:14px; overflow:auto;" id="catEditorPane"></div>
        </div>

        <div style="padding:12px 16px; display:flex; gap:10px; justify-content:flex-end; border-top:1px solid rgba(255,255,255,.10); flex-wrap:wrap;">
          <button id="catReloadBtn" class="muted">Recarregar do Banco</button>
          <button id="catResetBtn" class="muted">Resetar sem produtos</button>
          <button id="catSaveBtn" class="success">Salvar no Banco</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    let draft = buildCatalogDraft();
    let selectedKey = null;

    const listEl = modal.querySelector('#catList');
    const paneEl = modal.querySelector('#catEditorPane');
    const searchEl = modal.querySelector('#catSearch');

    const getAllKeys = () => {
        const setKeys = new Set([
            ...Object.keys(draft.perUnit || {}),
            ...Object.keys(draft.valores || {}),
            ...Object.keys(draft.labels || {})
        ]);
        return Array.from(setKeys).filter(Boolean).sort((a,b)=>a.localeCompare(b));
    };

    const labelOf = (k) => (draft.labels && draft.labels[k]) ? String(draft.labels[k]) : capitalizeText(String(k).replace(/_/g,' '));

    const renderList = () => {
        const q = String(searchEl.value || '').trim().toLowerCase();
        const keys = getAllKeys().filter(k => {
            if (!q) return true;
            return k.includes(q) || labelOf(k).toLowerCase().includes(q);
        });

        if (!keys.length) {
            listEl.innerHTML = `<div style="opacity:.7; font-size:13px; padding:10px;">Nenhum produto.</div>`;
            return;
        }

        listEl.innerHTML = keys.map(k => {
            const active = k === selectedKey;
            return `
              <button data-key="${k}" style="width:100%; text-align:left; padding:10px 12px; border-radius:12px; border:1px solid var(--cor-borda); background:${active ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.12)'}; color:inherit; margin-bottom:8px;">
                <div style="font-weight:700;">${labelOf(k)}</div>
                <div style="opacity:.7; font-size:12px;">${k}</div>
              </button>
            `;
        }).join('');

        listEl.querySelectorAll('button[data-key]').forEach(b => {
            b.onclick = () => {
                selectedKey = b.dataset.key;
                renderList();
                renderEditor();
            };
        });
    };

    const renderMaterialsTable = (k) => {
        const mats = draft.perUnit?.[k] || {};
        const rows = Object.entries(mats).sort((a,b)=>a[0].localeCompare(b[0])).map(([mk, mv]) => `
          <tr>
            <td style="padding:8px 6px;">
              <input class="catMatKey" data-old="${mk}" value="${mk}" style="width:100%; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            </td>
            <td style="padding:8px 6px; width:140px;">
              <input class="catMatVal" data-key="${mk}" type="number" min="0" value="${Number(mv)||0}" style="width:100%; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            </td>
            <td style="padding:8px 6px; width:90px; text-align:right;">
              <button class="muted catMatRemove" data-key="${mk}">Remover</button>
            </td>
          </tr>
        `).join('');

        return `
          <table style="width:100%; border-collapse:collapse;">
            <thead>
              <tr>
                <th style="text-align:left; padding:6px; opacity:.8; font-size:12px;">Material</th>
                <th style="text-align:left; padding:6px; opacity:.8; font-size:12px;">Qtd</th>
                <th style="padding:6px;"></th>
              </tr>
            </thead>
            <tbody>
              ${rows || `<tr><td colspan="3" style="padding:10px; opacity:.7;">Sem materiais ainda.</td></tr>`}
            </tbody>
          </table>
          <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
            <input id="catNewMatKey" placeholder="novo_material (ex: cobre)" style="flex:1; min-width:200px; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            <input id="catNewMatVal" placeholder="qtd" type="number" min="0" value="0" style="width:140px; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            <button id="catAddMatBtn" class="muted">Adicionar material</button>
          </div>
        `;
    };

    const renderEditor = () => {
        if (!selectedKey) {
            paneEl.innerHTML = `
              <div style="opacity:.8; padding:14px; border:1px dashed rgba(255,255,255,.18); border-radius:16px;">
                Selecione um produto à esquerda para editar.
              </div>
            `;
            return;
        }

        draft.perUnit = draft.perUnit || {};
        draft.valores = draft.valores || {};
        draft.labels = draft.labels || {};
        if (!draft.perUnit[selectedKey]) draft.perUnit[selectedKey] = {};
        if (!draft.valores[selectedKey]) draft.valores[selectedKey] = ensurePriceShape({});
        else draft.valores[selectedKey] = ensurePriceShape(draft.valores[selectedKey]);
        if (!draft.labels[selectedKey]) draft.labels[selectedKey] = labelOf(selectedKey);

        const v = draft.valores[selectedKey];

        paneEl.innerHTML = `
          <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px; flex-wrap:wrap;">
            <div>
              <div style="font-weight:800; font-size:18px;">${labelOf(selectedKey)}</div>
              <div style="opacity:.7; font-size:12px;">Chave: <span style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;">${selectedKey}</span></div>
            </div>
            <div>
              <button id="catRemoveProductBtn" class="muted">Remover produto</button>
            </div>
          </div>

          <div style="margin-top:14px; display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
            <div style="grid-column: 1 / -1;">
              <label style="opacity:.8; font-size:12px;">Nome do produto</label>
              <input id="catLabelInp" value="${String(draft.labels[selectedKey]||'')}" style="width:100%; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            </div>

            <div>
              <label style="opacity:.8; font-size:12px;">Preço (Limpo)</label>
              <input id="catP_limbo" type="number" min="0" value="${v.limpo}" style="width:100%; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            </div>
            <div>
              <label style="opacity:.8; font-size:12px;">Preço (Sujo)</label>
              <input id="catP_sujo" type="number" min="0" value="${v.sujo}" style="width:100%; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            </div>
            <div>
              <label style="opacity:.8; font-size:12px;">Preço (Limpo - Aliança)</label>
              <input id="catP_la" type="number" min="0" value="${v.limpo_alianca}" style="width:100%; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            </div>
            <div>
              <label style="opacity:.8; font-size:12px;">Preço (Sujo - Aliança)</label>
              <input id="catP_sa" type="number" min="0" value="${v.sujo_alianca}" style="width:100%; padding:10px; border-radius:12px; border:1px solid var(--cor-borda); background:var(--cor-input-fundo); color: var(--cor-texto);">
            </div>
          </div>

          <div style="margin-top:16px; padding-top:12px; border-top:1px solid rgba(255,255,255,.10);">
            <div style="font-weight:800; margin-bottom:8px;">Materiais por unidade</div>
            ${renderMaterialsTable(selectedKey)}
          </div>
        `;

        // Bind
        paneEl.querySelector('#catLabelInp').oninput = (e) => {
            draft.labels[selectedKey] = String(e.target.value || '').trim();
            renderList();
        };

        const readPrice = (id) => Number(paneEl.querySelector(id).value) || 0;
        const syncPrices = () => {
            draft.valores[selectedKey] = ensurePriceShape({
                limpo: readPrice('#catP_limbo'),
                sujo: readPrice('#catP_sujo'),
                limpo_alianca: readPrice('#catP_la'),
                sujo_alianca: readPrice('#catP_sa'),
            });
        };
        ['#catP_limbo','#catP_sujo','#catP_la','#catP_sa'].forEach(sel => {
            paneEl.querySelector(sel).addEventListener('input', syncPrices);
        });

        // Materials edits
        paneEl.querySelectorAll('input.catMatVal').forEach(inp => {
            inp.oninput = () => {
                const k = inp.dataset.key;
                draft.perUnit[selectedKey][k] = Number(inp.value) || 0;
            };
        });
        paneEl.querySelectorAll('button.catMatRemove').forEach(btn => {
            btn.onclick = () => {
                const mk = btn.dataset.key;
                delete draft.perUnit[selectedKey][mk];
                renderEditor();
            };
        });
        paneEl.querySelectorAll('input.catMatKey').forEach(inp => {
            inp.onchange = () => {
                const oldK = inp.dataset.old;
                const newK = catalogKeySanitize(inp.value);
                if (!newK) { inp.value = oldK; return; }
                if (newK !== oldK) {
                    const val = draft.perUnit[selectedKey][oldK];
                    delete draft.perUnit[selectedKey][oldK];
                    draft.perUnit[selectedKey][newK] = Number(val) || 0;
                    renderEditor();
                }
            };
        });

        const addMatBtn = paneEl.querySelector('#catAddMatBtn');
        addMatBtn.onclick = () => {
            const mk = catalogKeySanitize(paneEl.querySelector('#catNewMatKey').value);
            const mv = Number(paneEl.querySelector('#catNewMatVal').value) || 0;
            if (!mk) { showToast('Digite o nome do material.', 'error'); return; }
            draft.perUnit[selectedKey][mk] = mv;
            renderEditor();
        };

        paneEl.querySelector('#catRemoveProductBtn').onclick = () => {
            if (!confirm(`Remover "${labelOf(selectedKey)}" (${selectedKey})?`)) return;
            delete draft.perUnit[selectedKey];
            delete draft.valores[selectedKey];
            delete draft.labels[selectedKey];
            selectedKey = null;
            renderList();
            renderEditor();
        };
    };

    const saveDraftToDB = async () => {
        // Normaliza e salva no formato compatível
        const payload = normalizeCatalogConfig({
            perUnit: draft.perUnit,
            valores: draft.valores,
            labels: draft.labels,
        });

        try {
            await set(ref(db, 'config/catalog'), payload);
            applyCatalogConfig(payload);
            showToast('Calculadora atualizada e salva no banco!', 'success');
            // Mantém aberto
        } catch (e) {
            showToast(`Erro ao salvar: ${e.message}`, 'error');
        }
    };

    modal.querySelector('#catCloseBtn').onclick = () => modal.remove();
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });

    modal.querySelector('#catAddBtn').onclick = () => {
        const key = catalogKeySanitize(modal.querySelector('#catNewKey').value);
        const label = String(modal.querySelector('#catNewLabel').value || '').trim();

        if (!key) { showToast('Digite a chave do produto (ex: c4).', 'error'); return; }
        if (draft.perUnit?.[key] || draft.valores?.[key] || draft.labels?.[key]) {
            showToast('Esse produto já existe.', 'error'); return;
        }

        draft.perUnit[key] = {};
        draft.valores[key] = ensurePriceShape({});
        draft.labels[key] = label || capitalizeText(key.replace(/_/g,' '));

        modal.querySelector('#catNewKey').value = '';
        modal.querySelector('#catNewLabel').value = '';

        selectedKey = key;
        renderList();
        renderEditor();
        showToast(`Produto "${draft.labels[key]}" adicionado.`, 'success');
    };

    modal.querySelector('#catSaveBtn').onclick = saveDraftToDB;

    modal.querySelector('#catReloadBtn').onclick = async () => {
        try {
            const snap = await get(ref(db, 'config/catalog'));
            applyCatalogConfig(snap.exists() ? snap.val() : null);
            draft = buildCatalogDraft();
            selectedKey = null;
            renderList();
            renderEditor();
            showToast('Recarregado do banco.', 'success');
        } catch (e) {
            showToast(`Erro ao recarregar: ${e.message}`, 'error');
        }
    };

    modal.querySelector('#catResetBtn').onclick = () => {
        if (!confirm('Resetar a calculadora para sem produtos? (Você ainda precisa clicar em "Salvar no Banco" para aplicar)')) return;
        draft = {
            labels: {},
            perUnit: {},
            valores: {},
        };
        selectedKey = null;
        renderList();
        renderEditor();
        showToast('Editor limpo. Nenhum produto ficará salvo após clicar em "Salvar no Banco".', 'success');
    };

    searchEl.oninput = renderList;

    // Primeiro render
    renderList();
    renderEditor();
};

// Botões (podem não existir para não-admins)
if (els.catalogOpenEditorBtn) els.catalogOpenEditorBtn.onclick = openCatalogEditor;



if (els.adminUserSearch) els.adminUserSearch.addEventListener('input', () => { if (els.adminPanel.style.display !== 'none') loadAdminPanel(false); });
if (els.adminRefreshBtn) els.adminRefreshBtn.onclick = () => loadAdminPanel(true);

if (els.adminLogsRefreshBtn) els.adminLogsRefreshBtn.onclick = () => loadAdminLogs();

if (els.passwordResetRefreshBtn) els.passwordResetRefreshBtn.onclick = () => loadPasswordResetRequests();


;
// ---- build separator ----

// ===== 10_enhancements.js =====
const notificationSort = (items) => items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

const renderNotifications = () => {
    if (!els.notificationsList) return;
    const items = notificationSort([...(currentNotifications || [])]);
    const unread = items.filter(item => !item.read).length;

    if (els.notificationsBadge) {
        els.notificationsBadge.style.display = unread ? 'inline-flex' : 'none';
        els.notificationsBadge.textContent = String(unread);
    }

    if (!items.length) {
        els.notificationsList.innerHTML = '<p>Nenhuma notificação.</p>';
        return;
    }

    els.notificationsList.innerHTML = items.map(item => `
        <article class="notification-item ${item.read ? '' : 'unread'}">
            <strong>${item.title || 'Atualização do sistema'}</strong>
            <p>${item.message || ''}</p>
            <div class="notification-meta">${new Date(item.createdAt || Date.now()).toLocaleString('pt-BR')} • ${item.type || 'geral'}</div>
        </article>
    `).join('');
};

const listenUserNotifications = (uid) => {
    if (!uid) return;
    if (notificationsUnsubscribe) notificationsUnsubscribe();
    notificationsUnsubscribe = onValue(ref(db, `notifications/${uid}`), (snapshot) => {
        currentNotifications = [];
        if (snapshot.exists()) {
            snapshot.forEach(child => currentNotifications.push({ id: child.key, ...child.val() }));
        }
        renderNotifications();
    }, () => {
        currentNotifications = [];
        renderNotifications();
    });
};

const toggleNotificationsDrawer = (force = null) => {
    if (!els.notificationsDrawer) return;
    const shouldOpen = force === null ? els.notificationsDrawer.style.display === 'none' : !!force;
    els.notificationsDrawer.style.display = shouldOpen ? 'block' : 'none';
};

const markNotificationsRead = async () => {
    if (!currentUser || !currentNotifications.length) return;
    const updates = {};
    currentNotifications.forEach(item => {
        if (!item.read) updates[`notifications/${currentUser.uid}/${item.id}/read`] = true;
    });
    if (!Object.keys(updates).length) return;
    await update(ref(db), updates).catch((error) => showToast(`Erro ao marcar notificações: ${error.message}`, 'error'));
    adminLogAction('mark_notifications_read', { status: 'ok' }).catch(() => null);
};

const openProfileModal = () => {
    if (!currentUser) return;
    const profile = currentUserData || {};
    els.profileDisplayName.value = profile.displayName || currentUser.displayName || '';
    els.profilePhotoURL.value = profile.photoURL || '';
    els.profileEmail.value = profile.email || currentUser.email || '';
    els.profileTag.value = displayUserTag(profile.tag);
    els.profilePhotoPreview.src = profile.photoURL || 'assets/img/logo-aguias-mc.png?v=4';
    els.profileOverlay.style.display = 'block';
    els.profileModal.style.display = 'block';
};

const closeProfileModal = () => {
    els.profileOverlay.style.display = 'none';
    els.profileModal.style.display = 'none';
};

const saveProfileModal = async () => {
    if (!currentUser) return;
    const displayName = els.profileDisplayName.value.trim() || currentUser.displayName || 'Sem nome';
    const photoURL = els.profilePhotoURL.value.trim();
    const patch = { displayName, photoURL, email: currentUser.email || currentUserData?.email || '' };
    setButtonLoading(els.saveProfileBtn, true);
    try {
        await update(ref(db, `usuarios/${currentUser.uid}`), patch);
        await update(ref(db, `onlineStatus/${currentUser.uid}`), {
            displayName,
            tag: displayUserTag(currentUserData?.tag),
            lastActive: Date.now()
        });
        if (currentUser.displayName !== displayName || (photoURL && currentUser.photoURL !== photoURL)) {
            await updateProfile(currentUser, { displayName, photoURL }).catch(() => null);
        }
        currentUserData = { ...(currentUserData || {}), ...patch };
        if (els.userStatus && currentUser && currentUser.displayName?.toLowerCase() !== 'snow') {
            els.userStatus.textContent = `${displayName} (${displayUserTag(currentUserData.tag)})`;
        }
        await adminLogAction('save_profile', { targetUid: currentUser.uid, targetName: displayName });
        showToast('Perfil salvo com sucesso.', 'success');
        closeProfileModal();
    } catch (error) {
        showToast(`Erro ao salvar perfil: ${error.message}`, 'error');
    } finally {
        setButtonLoading(els.saveProfileBtn, false);
    }
};

const syncProfilePhotoPreview = () => {
    if (!els.profilePhotoPreview) return;
    const value = els.profilePhotoURL.value.trim();
    els.profilePhotoPreview.src = value || 'assets/img/logo-aguias-mc.png?v=4';
};

const maybeOpenDeployCard = () => {
    const hash = String(location.hash || '').toLowerCase();
    if (hash === '#deploy') {
        els.deployCard.style.display = 'block';
        toggleView('main');
    }
};

if (els.notificationsBtn) {
    els.notificationsBtn.onclick = () => toggleNotificationsDrawer();
}
if (els.closeNotificationsBtn) {
    els.closeNotificationsBtn.onclick = () => toggleNotificationsDrawer(false);
}
if (els.markNotificationsReadBtn) {
    els.markNotificationsReadBtn.onclick = async () => {
        await markNotificationsRead();
        showToast('Notificações marcadas como lidas.', 'success');
    };
}
if (els.profileBtn) els.profileBtn.onclick = openProfileModal;
if (els.userStatus) els.userStatus.onclick = openProfileModal;
if (els.closeProfileBtn) els.closeProfileBtn.onclick = closeProfileModal;
if (els.profileOverlay) els.profileOverlay.onclick = closeProfileModal;
if (els.saveProfileBtn) els.saveProfileBtn.onclick = saveProfileModal;
if (els.profilePhotoURL) els.profilePhotoURL.addEventListener('input', syncProfilePhotoPreview);
if (els.closeDeployCardBtn) els.closeDeployCardBtn.onclick = () => { els.deployCard.style.display = 'none'; history.replaceState(null, '', location.pathname); };

window.addEventListener('hashchange', maybeOpenDeployCard, { passive: true });
maybeOpenDeployCard();


;
// ---- build separator ----

// ===== 11_meta_system.js =====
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


;
// ---- build separator ----

// ===== 09_auth_and_init.js =====
const handleAuthAction = (isLogin, creds) => {
    const email = creds.username.trim() + "@ha.com";
    const password = creds.password;
    const displayName = creds.username.trim();

    if ((isLogin && (!email || password.length < 6)) || (!isLogin && (!displayName || password.length < 6))) {
        showToast("Verifique os campos. A senha precisa ter no mínimo 6 caracteres.", "error");
        return;
    }

    const actionBtn = isLogin ? els.loginBtn : els.registerUserBtn;
    setButtonLoading(actionBtn, true);

    if (isLogin) {
        signInWithEmailAndPassword(auth, email, password)
            .catch((error) => {
                const code = error.code;
                let msg = `Erro: ${code}`;
                if (code === 'auth/invalid-credential') msg = "Usuário ou senha incorretos.";
                else if (code === 'auth/too-many-requests') msg = "Muitas tentativas de acesso. Aguarde alguns minutos e tente novamente.";
                showToast(msg, "error");
            })
            .finally(() => setButtonLoading(actionBtn, false));
    } else {
        createUserWithEmailAndPassword(auth, email, password)
            .then(userCredential => {
                const user = userCredential.user;
                return updateProfile(user, { displayName: displayName })
                    .then(() => {
                        const userRef = ref(db, `usuarios/${user.uid}`);
                        const newUserProfile = {
                            displayName: displayName,
                            email: user.email,
                            tag: 'visitante',
                            role: 'user'
                        };
                        return update(userRef, newUserProfile); 
                    });
            })
            .catch((error) => {
                const code = error.code;
                const msg = code === 'auth/email-already-in-use' ? "Nome de usuário já existe." : `Erro: ${code}`;
                showToast(msg, "error");
            })
            .finally(() => setButtonLoading(actionBtn, false));
    }
};

const authAction = (isLogin) => handleAuthAction(isLogin, {username: els.username.value, password: els.password.value});

els.loginBtn.onclick = () => authAction(true);
els.registerUserBtn.onclick = () => authAction(false);
els.logoutBtn.onclick = () => signOut(auth);
els.password.addEventListener('keydown', (e) => { if(e.key === 'Enter') authAction(true); });

if (els.togglePasswordBtn) {
    els.togglePasswordBtn.onclick = () => {
        const isHidden = els.password.type === 'password';
        els.password.type = isHidden ? 'text' : 'password';
        els.togglePasswordBtn.textContent = isHidden ? '🙈' : '👁️';
    };
}

els.forgotPasswordLink.onclick = async () => {
    const username = prompt("Digite seu nome de usuário para enviar um pedido ao admin:");
    if (!username) return;

    const normalizedUsername = username.toLowerCase().trim();
    if (!normalizedUsername) {
        showToast("Informe um nome de usuário válido.", "error");
        return;
    }

    try {
        const usersSnap = await get(ref(db, 'usuarios'));
        let found = null;
        if (usersSnap.exists()) {
            usersSnap.forEach((child) => {
                const val = child.val() || {};
                const candidate = String(val.displayName || '').trim().toLowerCase();
                if (!found && candidate === normalizedUsername) {
                    found = { uid: child.key, ...val };
                }
            });
        }
        if (!found?.email) {
            showToast('Usuário não encontrado ou sem email cadastrado.', 'error');
            return;
        }
        await push(ref(db, 'passwordResetRequests'), {
            uid: found.uid,
            username: normalizedUsername,
            displayName: found.displayName || normalizedUsername,
            email: found.email,
            createdAt: Date.now(),
            status: 'pendente'
        });
        await adminLogAction('request_password_reset', { targetUid: found.uid, targetName: found.displayName || normalizedUsername, email: found.email, username: normalizedUsername });
        showToast('Pedido enviado ao painel admin. Assim que aprovarem, o email de redefinição será liberado.', 'success');
    } catch (error) {
        showToast(`Erro ao solicitar redefinição: ${error.message}`, 'error');
    }
};


const configurarInterfacePorTag = (tag, role = 'user') => {
  const normalizedTag = displayUserTag(tag);
  const normalizedRole = normalizeUserRole(role, normalizedTag);
  const tagUpper = normalizedRole === 'admin' ? 'ADMIN' : normalizedTag.toUpperCase();
  
  const userStatusEl = els.userStatus;
  if (currentUser && userStatusEl) {
      
      if (currentUser.displayName.toLowerCase() === 'snow') {
          userStatusEl.style.display = 'none';
      } else {
          userStatusEl.textContent = `${currentUser.displayName} (${normalizedTag})`;
          userStatusEl.className = 'user-status-display';
          if (tagUpper === 'ADMIN') {
              userStatusEl.classList.add('tag-admin');
          } else if (tagUpper === 'AGUIAS') {
              userStatusEl.classList.add('tag-aguias');
          } else {
              userStatusEl.classList.add('tag-visitante');
          }
          userStatusEl.style.display = 'block';
      }
  }

  if (tagUpper === 'ADMIN' || userCan('manageUsers')) {
    els.clearHistoryBtn.style.display = 'inline-block';
    els.adminPanelBtn.style.display = 'inline-block';
  } else {
    els.clearHistoryBtn.style.display = 'none';
    els.adminPanelBtn.style.display = 'none';
  }
  
  if (tagUpper === 'ADMIN' || tagUpper === 'AGUIAS' || userCan('manageDossies')) {
      els.investigacaoBtn.style.display = 'block';
      if (els.metaBtn) els.metaBtn.style.display = 'inline-block';
  } else {
      els.investigacaoBtn.style.display = 'none';
      if (els.metaBtn) els.metaBtn.style.display = 'none';
  }

  if (els.metaOpenCreateBtn) els.metaOpenCreateBtn.style.display = (tagUpper === 'ADMIN' || userCan('manageUsers')) ? 'inline-block' : 'none';

  if (els.profileBtn) els.profileBtn.style.display = currentUser ? 'inline-block' : 'none';
  if (els.notificationsBtn) els.notificationsBtn.style.display = currentUser ? 'inline-block' : 'none';
  
  if (tagUpper !== 'ADMIN' && !userCan('manageUsers')) {
      els.adminPanel.style.display = 'none';
  }
};


let vendasListener = null; 

onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user; 
        const userRef = ref(db, `usuarios/${user.uid}`);
        
        // Inicia os listeners globais
        monitorOnlineStatus();
        listenCatalogConfig();
        
        loadSavedAccentColor(currentUserData?.themeSettings || null);
        listenUserNotifications(user.uid);

        onValue(userRef, (snapshot) => {
            if (snapshot.exists()) {
                currentUserData = snapshot.val() || {};
                const normalizedTag = displayUserTag(currentUserData.tag);
                const normalizedRole = normalizeUserRole(currentUserData.role, normalizedTag);
                const profilePatch = {};

                if (currentUser.displayName && currentUser.displayName !== currentUserData.displayName) {
                    profilePatch.displayName = currentUser.displayName;
                }
                if (currentUser.email && currentUser.email !== currentUserData.email) {
                    profilePatch.email = currentUser.email;
                }
                if (displayUserTag(currentUserData.tag) !== normalizedTag) {
                    profilePatch.tag = normalizedTag;
                }
                if (normalizeUserRole(currentUserData.role, currentUserData.tag) !== normalizedRole) {
                    profilePatch.role = normalizedRole;
                }

                if (Object.keys(profilePatch).length) {
                    update(userRef, profilePatch).catch((e) => console.warn('Falha ao normalizar perfil do usuário:', e.message));
                }

                currentUserData = { ...currentUserData, ...profilePatch, tag: normalizedTag, role: normalizedRole };
                loadSavedAccentColor(currentUserData?.themeSettings || null);
                updateUserActivity();
            } else {
                const newUserProfile = {
                    displayName: user.displayName,
                    email: user.email,
                    tag: 'visitante',
                    role: 'user',
                    themeSettings: defaultThemeSettings
                };
                update(userRef, newUserProfile);
                currentUserData = newUserProfile;
                updateUserActivity(); 
            }
            
            configurarInterfacePorTag(currentUserData.tag, currentUserData.role);
             
            if(vendasListener) vendasListener(); 
            
            let vendasRef;
            const userTagUpper = displayUserTag(currentUserData.tag).toUpperCase();

            if (userTagUpper === 'ADMIN' || userTagUpper === 'AGUIAS') {
                vendasRef = ref(db, 'vendas');
            } else {
                vendasRef = query(ref(db, 'vendas'), orderByChild('registradoPorId'), equalTo(currentUser.uid));
            }

            vendasListener = onValue(vendasRef, (vendasSnapshot) => {
                vendas = [];
                vendasSnapshot.forEach((child) => {
                    vendas.push({ id: child.key, ...child.val() });
                });
                if (els.historyCard.style.display !== 'none') {
                    displaySalesHistory(vendas);
                }
            }, (error) => {
                console.error("Erro ao carregar vendas: ", error);
                if(error.code !== "PERMISSION_DENIED") {
                    showToast("Erro de permissão ao carregar histórico.", "error");
                }
            });
        }, (error) => {
            console.error("Erro ao ler dados do usuário:", error);
            showToast("Erro fatal ao ler permissões do usuário.", "error");
            configurarInterfacePorTag('visitante', 'user'); 
        });

        els.authScreen.style.display = 'none';
        toggleView('main');

    } else {
        currentUser = null;
        currentUserData = null;
        vendaOriginalCliente = null; 
        vendaOriginalOrganizacao = null; 
        if (vendasListener) vendasListener(); 
        vendas = []; 
        
        els.authScreen.style.display = 'block';
        els.mainCard.style.display = 'none';
        els.historyCard.style.display = 'none';
        els.adminPanel.style.display = 'none'; 
        els.dossierCard.style.display = 'none';
        if (els.metaCard) els.metaCard.style.display = 'none';
        if(els.userStatus) els.userStatus.style.display = 'none';
        if(els.investigacaoBtn) els.investigacaoBtn.style.display = 'none';
        if(els.metaBtn) els.metaBtn.style.display = 'none';
        if(els.profileBtn) els.profileBtn.style.display = 'none';
        if(els.notificationsBtn) els.notificationsBtn.style.display = 'none';
        if (els.notificationsDrawer) els.notificationsDrawer.style.display = 'none';
        if (notificationsUnsubscribe) { notificationsUnsubscribe(); notificationsUnsubscribe = null; }
        currentNotifications = [];
        renderNotifications();
        loadSavedAccentColor(defaultThemeSettings);
    }
});

// --- Inicialização da UI ---
const savedTheme = localStorage.getItem('theme') || 'light';
if(savedTheme === 'dark') {
    document.body.classList.add('dark');
}
updateLogoAndThemeButton(savedTheme === 'dark');

if (localStorage.getItem('hasVisited')) {
    els.welcomeScreen.style.display = 'none';
} else {
    els.welcomeScreen.classList.add('show');
    els.authScreen.style.display = 'none';
    els.mainCard.style.display = 'none';
}

els.enterBtn.onclick = () => {
    localStorage.setItem('hasVisited', 'true');
    els.welcomeScreen.classList.add('hidden');
    setTimeout(() => {
        els.welcomeScreen.style.display = 'none';
    }, 500);
};

