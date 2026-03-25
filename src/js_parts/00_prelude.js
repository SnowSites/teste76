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

