import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  ArcElement,
  PointElement,
  Tooltip
} from 'chart.js';
import { Bar, Line, Pie } from 'react-chartjs-2';
import { AlertTriangle, BarChart3, BookOpen, Cable, Download, Edit, ExternalLink, FileText, Filter, Plus, RefreshCw, Search, Trash2, UsersRound, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import ErrorAlert from '../components/ErrorAlert.jsx';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal.jsx';
import { MultiSelectField, SearchableMultiSelectField, SelectField, TextField } from '../components/FormFields.jsx';
import GuideModal from '../components/GuideModal.jsx';
import api, { getBackendMessage } from '../lib/api';
import { useAuth } from '../lib/auth.jsx';
import { ORIGENS, SITUACOES, STATUS } from '../lib/constants';
import { useThemeMode } from '../lib/theme.js';

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip
);

const initialFilters = {
  dataInicial: '',
  dataFinal: '',
  cidade: [],
  equipe: [],
  origem: [],
  responsavel: [],
  modelo: [],
  fabricante: [],
  categoria: [],
  motivo: [],
  evolucaoAno: '',
  resolvido: '',
  status: [],
  situacaoFinal: []
};

const RESOLVIDO_OPTIONS = [
  { value: 'true', label: 'Sim' },
  { value: 'false', label: 'Não' }
];

const DEFAULT_CABLE_SIZES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const CABLE_STORAGE_KEY = 'rbt_lab_cabos_rede';
const TEAM_CITY_TYPES = [
  { value: 'EQUIPE', label: 'Equipe' },
  { value: 'SUPORTE', label: 'Suporte' }
];
const BAR_CHART_COLORS = ['#1f4e79', '#2f6f73', '#6b5b95', '#8a6d3b', '#9b4d4d', '#5f6f52'];
const DARK_BAR_CHART_COLORS = ['#7aa2c7', '#7eb6a1', '#b0a4cf', '#c0a678', '#c98989', '#9daf88'];
const CITY_TEAM_CHART_COLORS = ['#1f4e79', '#2f6f73', '#6b5b95', '#8a6d3b', '#9b4d4d', '#5f6f52'];
const DARK_CITY_TEAM_CHART_COLORS = ['#7898bd', '#72a996', '#a89bc6', '#b99d72', '#bf7f7f', '#94a77c'];
const initialTeamCityForm = {
  tipo: 'EQUIPE',
  equipe: '',
  cidade: '',
  supervisor: ''
};

const initialRecurringSerialFilters = {
  numeroSerie: '',
  dataInicial: '',
  dataFinal: '',
  modelo: [],
  motivo: [],
  cidade: [],
  equipe: [],
  ordenarPor: 'registros'
};

const RECURRING_SERIAL_SORT_OPTIONS = [
  { value: 'registros', label: 'Registros' },
  { value: 'ultimaModificacao', label: 'Data da última modificação' }
];

function normalizeFilterText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeChartKey(value) {
  return normalizeFilterText(value).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function DashboardPage() {
  const { isDark } = useThemeMode();
  const { user } = useAuth();
  const canEditCables = Boolean(user);
  const canManageTeamCities = ['ADMIN', 'SUPER_ADMIN'].includes(user?.perfil);
  const canManageModelAliases = ['ADMIN', 'SUPER_ADMIN'].includes(user?.perfil);
  const canManageCityAliases = ['ADMIN', 'SUPER_ADMIN'].includes(user?.perfil);
  const [filters, setFilters] = useState(initialFilters);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modelos, setModelos] = useState([]);
  const [motivos, setMotivos] = useState([]);
  const [filterOptions, setFilterOptions] = useState({ cidades: [], equipes: [], responsaveis: [], fabricantes: [], categorias: [] });
  const [teamChartType, setTeamChartType] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportStartDate, setReportStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [reportEndDate, setReportEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reportCsvLoading, setReportCsvLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const [resolutionChartOpen, setResolutionChartOpen] = useState(false);
  const [metricEvolutionModal, setMetricEvolutionModal] = useState(null);
  const [dailyEvolutionModal, setDailyEvolutionModal] = useState(null);
  const [modelProblemsModal, setModelProblemsModal] = useState(null);
  const [modelEvolutionModal, setModelEvolutionModal] = useState(null);
  const [motivoModelsModal, setMotivoModelsModal] = useState(null);
  const [discardMotivoEquipmentsModal, setDiscardMotivoEquipmentsModal] = useState(null);
  const [cityProblemsModal, setCityProblemsModal] = useState(null);
  const [teamEvolutionModal, setTeamEvolutionModal] = useState(null);
  const [cityDiscardEvolutionModal, setCityDiscardEvolutionModal] = useState(null);
  const [recurringSerialOpen, setRecurringSerialOpen] = useState(false);
  const [recurringSerialRows, setRecurringSerialRows] = useState([]);
  const [reusedSerialRows, setReusedSerialRows] = useState([]);
  const [recurringSerialFilters, setRecurringSerialFilters] = useState(initialRecurringSerialFilters);
  const [recurringSerialLoading, setRecurringSerialLoading] = useState(false);
  const [recurringSerialError, setRecurringSerialError] = useState('');
  const [reusedSerialLoading, setReusedSerialLoading] = useState(false);
  const [reusedSerialError, setReusedSerialError] = useState('');
  const [cablesOpen, setCablesOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [networkCables, setNetworkCables] = useState([]);
  const [cablesLoading, setCablesLoading] = useState(false);
  const [cablesError, setCablesError] = useState('');
  const [modelAliasesOpen, setModelAliasesOpen] = useState(false);
  const [modelChartAliases, setModelChartAliases] = useState({});
  const [modelAliasesLoading, setModelAliasesLoading] = useState(false);
  const [modelAliasesSaving, setModelAliasesSaving] = useState(false);
  const [modelAliasesError, setModelAliasesError] = useState('');
  const [cityAliasesOpen, setCityAliasesOpen] = useState(false);
  const [cityChartAliases, setCityChartAliases] = useState({});
  const [cityAliasesLoading, setCityAliasesLoading] = useState(false);
  const [cityAliasesSaving, setCityAliasesSaving] = useState(false);
  const [cityAliasesError, setCityAliasesError] = useState('');
  const [motivosModal, setMotivosModal] = useState(null);
  const [teamCitiesOpen, setTeamCitiesOpen] = useState(false);
  const [teamCities, setTeamCities] = useState([]);
  const [teamCitiesLoading, setTeamCitiesLoading] = useState(false);
  const [teamCitiesSaving, setTeamCitiesSaving] = useState(false);
  const [teamCitiesError, setTeamCitiesError] = useState('');
  const [teamCityForm, setTeamCityForm] = useState(initialTeamCityForm);
  const [teamCityMode, setTeamCityMode] = useState('create');
  const [selectedTeamCity, setSelectedTeamCity] = useState(null);
  const [teamCityParaExcluir, setTeamCityParaExcluir] = useState(null);
  const [teamCityDeletingId, setTeamCityDeletingId] = useState('');

  useEffect(() => {
    loadDashboard().finally(() => {
      loadDashboardSupportData();
    });
  }, []);

  async function loadDashboardSupportData() {
    await Promise.allSettled([
      loadModelos(),
      loadMotivos(),
      loadFilterOptions(),
      loadNetworkCables(),
      loadModelChartAliases(),
      loadCityChartAliases(),
      loadTeamCities()
    ]);
  }

  async function loadModelChartAliases() {
    setModelAliasesLoading(true);
    setModelAliasesError('');

    try {
      const { data } = await api.get('/dashboard/modelos-apelidos');
      setModelChartAliases(data || {});
    } catch (requestError) {
      setModelAliasesError(getBackendMessage(requestError));
    } finally {
      setModelAliasesLoading(false);
    }
  }

  async function saveModelChartAliases(nextAliases) {
    setModelAliasesSaving(true);
    setModelAliasesError('');

    try {
      const { data } = await api.put('/dashboard/modelos-apelidos', { aliases: nextAliases });
      setModelChartAliases(data || {});
      setModelAliasesOpen(false);
    } catch (requestError) {
      setModelAliasesError(getBackendMessage(requestError));
    } finally {
      setModelAliasesSaving(false);
    }
  }

  async function loadCityChartAliases() {
    setCityAliasesLoading(true);
    setCityAliasesError('');

    try {
      const { data } = await api.get('/dashboard/cidades-apelidos');
      setCityChartAliases(data || {});
    } catch (requestError) {
      setCityAliasesError(getBackendMessage(requestError));
    } finally {
      setCityAliasesLoading(false);
    }
  }

  async function saveCityChartAliases(nextAliases) {
    setCityAliasesSaving(true);
    setCityAliasesError('');

    try {
      const { data } = await api.put('/dashboard/cidades-apelidos', { aliases: nextAliases });
      setCityChartAliases(data || {});
      setCityAliasesOpen(false);
    } catch (requestError) {
      setCityAliasesError(getBackendMessage(requestError));
    } finally {
      setCityAliasesSaving(false);
    }
  }

  async function loadModelos() {
    try {
      const { data } = await api.get('/modelos-equipamento', {
        params: { limit: 500 }
      });
      setModelos(data);
    } catch (requestError) {
      console.error(getBackendMessage(requestError));
    }
  }

  async function loadMotivos() {
    try {
      const { data } = await api.get('/motivos-equipamento', {
        params: { limit: 500 }
      });
      setMotivos(data);
    } catch (requestError) {
      console.error(getBackendMessage(requestError));
    }
  }

  async function loadFilterOptions() {
    try {
      const { data } = await api.get('/equipamentos/filtros-opcoes');
      setFilterOptions(data);
    } catch (requestError) {
      console.error(getBackendMessage(requestError));
    }
  }

  async function loadDashboard(nextFilters = filters) {
    setLoading(true);
    setError('');

    try {
      const params = compact(nextFilters);
      const response = await api.get('/dashboard', { params });
      setData(response.data);
    } catch (requestError) {
      setError(getBackendMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  function updateFilter(field, value) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function clearFilters() {
    setFilters(initialFilters);
    loadDashboard(initialFilters);
  }

  function changeEvolutionYear(value) {
    const nextFilters = { ...filters, evolucaoAno: value };
    setFilters(nextFilters);
    loadDashboard(nextFilters);
  }

  function openDailyEvolution(index) {
    const month = data?.evolucaoPorMes?.[index]?.mes;

    if (month) {
      setDailyEvolutionModal({ month, filters: compact(filters) });
    }
  }

  function openModelProblems(index) {
    const row = modelosProblemasChartRows[index];
    const model = row?.originalLabel || row?.label;

    if (model) {
      setModelProblemsModal({ model, filters: compact(filters) });
    }
  }

  function openModelEvolution(index) {
    const row = modelosChartRows[index];
    const model = row?.originalLabel || row?.label;

    if (model) {
      setModelEvolutionModal({ model, filters: compact(filters) });
    }
  }

  function openMotivoModels(index) {
    const motivo = data?.motivosDefeito?.[index]?.label;

    if (motivo) {
      setMotivoModelsModal({ motivo, filters: compact(filters) });
    }
  }

  function openDiscardMotivoEquipments(index) {
    const motivo = data?.motivosDescarte?.[index]?.label;

    if (motivo) {
      setDiscardMotivoEquipmentsModal({ motivo, filters: compact(filters) });
    }
  }

  function openCityProblems(index) {
    const row = cidadesChartRows[index];
    const city = row?.originalLabel || row?.label;

    if (city) {
      setCityProblemsModal({ city, filters: compact(filters) });
    }
  }

  function openTeamEvolution(index) {
    const team = equipesVisiveis[index]?.label;

    if (team) {
      setTeamEvolutionModal({ team, filters: compact(filters) });
    }
  }

  function openCityDiscardEvolution(index) {
    const row = descartesPorCidadeRows[index];
    const city = row?.originalLabel || row?.label;

    if (city) {
      setCityDiscardEvolutionModal({ city, filters: compact(filters) });
    }
  }

  async function downloadReportCsv() {
    setReportCsvLoading(true);
    setReportError('');

    try {
      const response = await api.get('/dashboard/relatorio-diario/export.csv', {
        params: {
          dataInicial: reportStartDate,
          dataFinal: reportEndDate
        },
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `relatorio-equipamentos-${reportStartDate}-a-${reportEndDate}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (requestError) {
      setReportError(getBackendMessage(requestError));
    } finally {
      setReportCsvLoading(false);
    }
  }

  async function loadRecurringSerialNumbers(nextFilters = recurringSerialFilters) {
    setRecurringSerialLoading(true);
    setRecurringSerialError('');

    try {
      const { data } = await api.get('/equipamentos/sn-recorrentes', {
        params: compact(nextFilters)
      });
      setRecurringSerialRows(Array.isArray(data) ? data : []);
    } catch (requestError) {
      setRecurringSerialError(getBackendMessage(requestError));
    } finally {
      setRecurringSerialLoading(false);
    }
  }

  async function loadReusedSerialNumbers(nextFilters = recurringSerialFilters) {
    setReusedSerialLoading(true);
    setReusedSerialError('');

    try {
      const reusedFilters = { ...nextFilters };
      delete reusedFilters.motivo;
      const { data } = await api.get('/equipamentos/sn-reaproveitados', {
        params: compact(reusedFilters)
      });
      setReusedSerialRows(Array.isArray(data) ? data : []);
    } catch (requestError) {
      setReusedSerialError(getBackendMessage(requestError));
    } finally {
      setReusedSerialLoading(false);
    }
  }

  function openRecurringSerialModal() {
    setRecurringSerialOpen(true);
    loadRecurringSerialNumbers();
  }

  function updateRecurringSerialFilter(field, value) {
    setRecurringSerialFilters((current) => ({ ...current, [field]: value }));
  }

  function clearRecurringSerialFilters() {
    setRecurringSerialFilters(initialRecurringSerialFilters);
    loadRecurringSerialNumbers(initialRecurringSerialFilters);
    loadReusedSerialNumbers(initialRecurringSerialFilters);
  }

  async function loadNetworkCables() {
    setCablesLoading(true);
    setCablesError('');

    try {
      const { data } = await api.get('/cabos-rede');
      const cables = canEditCables ? await migrateLocalCablesToDatabase(data) : data;
      setNetworkCables(cables);
    } catch (requestError) {
      setCablesError(getBackendMessage(requestError));
    } finally {
      setCablesLoading(false);
    }
  }

  async function updateCableQuantity(cable, quantidade) {
    if (!canEditCables) return;

    const nextQuantidade = Math.max(0, Number(quantidade) || 0);
    setCablesError('');
    setNetworkCables((current) => current.map((item) => (
      item.id === cable.id ? { ...item, quantidade: nextQuantidade } : item
    )));

    try {
      const { data } = await api.patch(`/cabos-rede/${cable.id}`, { quantidade: nextQuantidade });
      setNetworkCables((current) => current.map((item) => (item.id === data.id ? data : item)));
    } catch (requestError) {
      setCablesError(getBackendMessage(requestError));
      await loadNetworkCables();
    }
  }

  async function addCableSize(metragem) {
    if (!canEditCables) return false;

    setCablesError('');

    try {
      const { data } = await api.post('/cabos-rede', { metragem, quantidade: 0 });
      setNetworkCables((current) => [...current, data].sort((a, b) => Number(a.metragem) - Number(b.metragem)));
      return true;
    } catch (requestError) {
      setCablesError(getBackendMessage(requestError));
      return false;
    }
  }

  async function removeCableSize(cable) {
    if (!canEditCables) return;

    setCablesError('');

    try {
      await api.delete(`/cabos-rede/${cable.id}`);
      setNetworkCables((current) => current.filter((item) => item.id !== cable.id));
    } catch (requestError) {
      setCablesError(getBackendMessage(requestError));
    }
  }

  async function loadTeamCities() {
    setTeamCitiesLoading(true);
    setTeamCitiesError('');

    try {
      const { data } = await api.get('/equipes-cidades');
      setTeamCities(data);
    } catch (requestError) {
      setTeamCitiesError(getBackendMessage(requestError));
    } finally {
      setTeamCitiesLoading(false);
    }
  }

  function openCreateTeamCity() {
    setSelectedTeamCity(null);
    setTeamCityMode('create');
    setTeamCityForm(initialTeamCityForm);
    setTeamCitiesError('');
  }

  function editTeamCity(row) {
    setSelectedTeamCity(row);
    setTeamCityMode('edit');
    setTeamCityForm(toTeamCityForm(row));
    setTeamCitiesError('');
  }

  function updateTeamCityField(field, value) {
    setTeamCityForm((current) => ({ ...current, [field]: value }));
  }

  async function saveTeamCity(event) {
    event.preventDefault();
    if (!canManageTeamCities || teamCityMode === 'view') return;

    setTeamCitiesSaving(true);
    setTeamCitiesError('');

    try {
      const payload = {
        tipo: teamCityForm.tipo,
        equipe: teamCityForm.equipe,
        cidade: teamCityForm.cidade,
        supervisor: teamCityForm.supervisor
      };

      if (teamCityMode === 'edit' && selectedTeamCity) {
        const { data } = await api.patch(`/equipes-cidades/${selectedTeamCity.id}`, payload);
        setTeamCities((current) => current.map((item) => (item.id === data.id ? data : item)));
        editTeamCity(data);
      } else {
        const { data } = await api.post('/equipes-cidades', payload);
        setTeamCities((current) => [...current, data].sort(sortTeamCities));
        setTeamCityForm(initialTeamCityForm);
      }
    } catch (requestError) {
      setTeamCitiesError(getBackendMessage(requestError));
    } finally {
      setTeamCitiesSaving(false);
    }
  }

  async function deleteTeamCity(row) {
    if (!canManageTeamCities) return;

    setTeamCityParaExcluir(row);
    setTeamCitiesError('');
  }

  async function confirmDeleteTeamCity() {
    if (!teamCityParaExcluir) return;

    setTeamCityDeletingId(teamCityParaExcluir.id);
    setTeamCitiesError('');

    try {
      await api.delete(`/equipes-cidades/${teamCityParaExcluir.id}`);
      setTeamCities((current) => current.filter((item) => item.id !== teamCityParaExcluir.id));

      if (selectedTeamCity?.id === teamCityParaExcluir.id) {
        openCreateTeamCity();
      }

      setTeamCityParaExcluir(null);
    } catch (requestError) {
      setTeamCitiesError(getBackendMessage(requestError));
    } finally {
      setTeamCityDeletingId('');
    }
  }

  async function migrateLocalCablesToDatabase(cables) {
    const raw = localStorage.getItem(CABLE_STORAGE_KEY);
    if (!raw) return cables;

    let stored = [];

    try {
      stored = JSON.parse(raw);
    } catch {
      localStorage.removeItem(CABLE_STORAGE_KEY);
      return cables;
    }

    if (!Array.isArray(stored) || stored.length === 0) {
      localStorage.removeItem(CABLE_STORAGE_KEY);
      return cables;
    }

    let nextCables = [...cables];

    for (const item of stored) {
      const metragem = Number(item.metragem);
      const quantidade = Math.max(0, Number(item.quantidade) || 0);

      if (!Number.isFinite(metragem) || metragem <= 0) continue;

      const existing = nextCables.find((cable) => Number(cable.metragem) === metragem);

      if (existing) {
        const { data } = await api.patch(`/cabos-rede/${existing.id}`, { quantidade });
        nextCables = nextCables.map((cable) => (cable.id === data.id ? data : cable));
        continue;
      }

      const { data } = await api.post('/cabos-rede', { metragem, quantidade });
      nextCables.push(data);
    }

    localStorage.removeItem(CABLE_STORAGE_KEY);
    return nextCables.sort((a, b) => Number(a.metragem) - Number(b.metragem));
  }

  const resumo = data?.resumo || {};
  const anosEvolucao = data?.anosEvolucao || [];
  const equipes = data?.atendimentosPorEquipe || [];
  const equipesSuportes = equipes.filter((equipe) => getTeamChartType(equipe.label));
  const equipesFiltradas = teamChartType
    ? equipesSuportes.filter((equipe) => getTeamChartType(equipe.label) === teamChartType)
    : equipesSuportes;
  const equipesVisiveis = equipesFiltradas.slice(0, 5);
  const cidadeColors = useMemo(
    () => makeCityColorMap(data?.equipamentosPorCidade || [], isDark),
    [data, isDark]
  );
  const equipeCidadeMap = useMemo(
    () => makeTeamCityMap(teamCities),
    [teamCities]
  );
  const modelosChartRows = useMemo(
    () => applyModelChartAliases(data?.equipamentosPorModelo || [], modelChartAliases),
    [data, modelChartAliases]
  );
  const modelosProblemasChartRows = useMemo(
    () => applyModelChartAliases(data?.modelosComMaisProblemas || [], modelChartAliases),
    [data, modelChartAliases]
  );
  const cidadesChartRows = useMemo(
    () => applyChartAliases(data?.equipamentosPorCidade || [], cityChartAliases),
    [data, cityChartAliases]
  );
  const descartesPorCidadeRows = useMemo(
    () => applyChartAliases(data?.descartesPorCidade || [], cityChartAliases),
    [data, cityChartAliases]
  );
  const modelAliasRows = useMemo(
    () => mergeModelAliasRows(data?.equipamentosPorModeloTodos || [], data?.modelosComMaisProblemasTodos || []),
    [data]
  );
  const cityAliasRows = useMemo(
    () => mergeModelAliasRows(data?.equipamentosPorCidade || [], data?.descartesPorCidade || []),
    [data]
  );
  const modeloChart = useMemo(() => makeBarChart(modelosChartRows, 'quantidade', isDark), [modelosChartRows, isDark]);
  const modelosProblemasChart = useMemo(() => makeBarChart(modelosProblemasChartRows, 'quantidade', isDark), [modelosProblemasChartRows, isDark]);
  const cidadeChart = useMemo(
    () => makePieChart(cidadesChartRows, 'quantidade', isDark, getCityTeamChartPalette(isDark)),
    [cidadesChartRows, isDark]
  );
  const descartesPorCidadeChart = useMemo(
    () => makeBarChart(descartesPorCidadeRows.slice(0, 10), 'quantidade', isDark),
    [descartesPorCidadeRows, isDark]
  );
  const equipeChart = useMemo(
    () => makeTeamBarChart(equipesVisiveis, 'registros', isDark, equipeCidadeMap, cidadeColors),
    [equipesVisiveis, isDark, equipeCidadeMap, cidadeColors]
  );
  const defeitoChart = useMemo(() => makeBarChart(data?.motivosDefeito || [], 'quantidade', isDark), [data, isDark]);
  const descarteChart = useMemo(() => makeBarChart(data?.motivosDescarte || [], 'quantidade', isDark), [data, isDark]);
  const evolucaoChart = useMemo(() => makeLineChart(data?.evolucaoPorMes || [], isDark), [data, isDark]);
  const metricEvolutionRows = useMemo(
    () => makeMetricEvolutionRows(data?.evolucaoPorMesCompleta || data?.evolucaoPorMes || []),
    [data]
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold">Dashboard</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary" type="button" onClick={() => loadDashboard()} disabled={loading}>
            <RefreshCw size={16} aria-hidden="true" />
            Atualizar
          </button>
          <button className="btn btn-secondary" type="button" onClick={() => setReportOpen(true)}>
            <FileText size={16} aria-hidden="true" />
            Gerar Relatório
          </button>
          <button className="btn btn-secondary" type="button" onClick={() => setCablesOpen(true)}>
            <Cable size={16} aria-hidden="true" />
            Cabos de Rede
          </button>
          <button className="btn btn-secondary" type="button" onClick={() => setGuideOpen(true)}>
            <BookOpen size={16} aria-hidden="true" />
            Guia
          </button>
          <button className="btn btn-secondary" type="button" onClick={openRecurringSerialModal}>
            <AlertTriangle size={16} aria-hidden="true" />
            SN Recorrentes
          </button>
          <button className="btn btn-secondary" type="button" onClick={() => setTeamCitiesOpen(true)}>
            <UsersRound size={16} aria-hidden="true" />
            Equipes/Cidades
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-line bg-white p-3">
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
          <TextField
            label="Data inicial"
            type="date"
            value={filters.dataInicial}
            onChange={(event) => updateFilter('dataInicial', event.target.value)}
          />
          <TextField
            label="Data final"
            type="date"
            value={filters.dataFinal}
            onChange={(event) => updateFilter('dataFinal', event.target.value)}
          />
          <SearchableMultiSelectField
            label="Modelo"
            value={filters.modelo}
            options={toSelectOptions(modelos)}
            placeholder="Filtrar por modelo"
            emptyText="Nenhum modelo encontrado."
            maxVisibleOptions={1000}
            onChange={(values) => updateFilter('modelo', values)}
          />
          <MultiSelectField
            label="Origem"
            value={filters.origem}
            options={ORIGENS}
            placeholder="Filtrar por origem"
            onChange={(values) => updateFilter('origem', values)}
          />
          <SearchableMultiSelectField
            label="Cidade"
            value={filters.cidade}
            options={toSelectOptions(filterOptions.cidades || [])}
            placeholder="Filtrar por cidade"
            emptyText="Nenhuma cidade encontrada."
            allowCustom
            maxVisibleOptions={1000}
            onChange={(values) => updateFilter('cidade', values)}
          />
          <SearchableMultiSelectField
            label="Equipe"
            value={filters.equipe}
            options={toSelectOptions(filterOptions.equipes || [])}
            placeholder="Filtrar por equipe"
            emptyText="Nenhuma equipe encontrada."
            allowCustom
            maxVisibleOptions={1000}
            onChange={(values) => updateFilter('equipe', values)}
          />
          <SearchableMultiSelectField
            label="Responsável"
            value={filters.responsavel}
            options={toSelectOptions(filterOptions.responsaveis || [])}
            placeholder="Filtrar por responsável"
            emptyText="Nenhum responsável encontrado."
            allowCustom
            maxVisibleOptions={1000}
            onChange={(values) => updateFilter('responsavel', values)}
          />
          <SearchableMultiSelectField
            label="Marca"
            value={filters.fabricante}
            options={toSelectOptions(filterOptions.fabricantes || [])}
            placeholder="Filtrar por marca"
            emptyText="Nenhuma marca encontrada."
            allowCustom
            maxVisibleOptions={1000}
            onChange={(values) => updateFilter('fabricante', values)}
          />
          <SearchableMultiSelectField
            label="Função"
            value={filters.categoria}
            options={toSelectOptions(filterOptions.categorias || [])}
            placeholder="Filtrar por função"
            emptyText="Nenhuma função encontrada."
            allowCustom
            maxVisibleOptions={1000}
            onChange={(values) => updateFilter('categoria', values)}
          />
          <SearchableMultiSelectField
            label="Motivo"
            value={filters.motivo}
            options={toSelectOptions(motivos)}
            placeholder="Filtrar por motivo"
            emptyText="Nenhum motivo encontrado."
            maxVisibleOptions={1000}
            onChange={(values) => updateFilter('motivo', values)}
          />
          <MultiSelectField
            label="Resolvido"
            value={filters.resolvido ? [filters.resolvido] : []}
            options={RESOLVIDO_OPTIONS}
            placeholder="Filtrar por resolvido"
            onChange={(values) => updateFilter('resolvido', values.at(-1) || '')}
          />
          <MultiSelectField
            label="Status"
            value={filters.status}
            options={STATUS}
            placeholder="Filtrar por status"
            onChange={(values) => updateFilter('status', values)}
          />
          <MultiSelectField
            label="Situação final"
            value={filters.situacaoFinal}
            options={SITUACOES}
            placeholder="Filtrar por situação final"
            onChange={(values) => updateFilter('situacaoFinal', values)}
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn btn-primary" type="button" onClick={() => loadDashboard()} disabled={loading}>
            <Filter size={16} aria-hidden="true" />
            Aplicar filtros
          </button>
          <button className="btn btn-secondary" type="button" onClick={clearFilters} disabled={loading}>
            <X size={16} aria-hidden="true" />
            Limpar
          </button>
        </div>
      </div>

      <ErrorAlert message={error} />

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Equipamentos"
          value={formatNumber(resumo.totalEquipamentos)}
          detail={`${resumo.totalRegistros || 0} registros`}
          buttonLabel="Ver desempenho mensal"
          onClick={() => setMetricEvolutionModal({
            title: 'Evolução de equipamentos',
            metricLabel: 'Equipamentos',
            valueKey: 'quantidade',
            rows: metricEvolutionRows,
            showPercent: false
          })}
        />
        <MetricCard
          label="Reaproveitados"
          value={`${formatNumber(resumo.taxaReaproveitamento)}%`}
          detail={`${formatNumber(resumo.totalReaproveitados)} voltam para uso`}
          buttonLabel="Ver desempenho mensal"
          onClick={() => setMetricEvolutionModal({
            title: 'Evolução de reaproveitados',
            metricLabel: 'Reaproveitados',
            valueKey: 'reaproveitados',
            rateKey: 'taxaReaproveitamento',
            rows: metricEvolutionRows,
            showPercent: true
          })}
        />
        <MetricCard
          label="RMA"
          value={`${formatNumber(resumo.taxaRma)}%`}
          detail={`${formatNumber(resumo.totalRma)} encaminhados`}
          buttonLabel="Ver desempenho mensal"
          onClick={() => setMetricEvolutionModal({
            title: 'Evolução de RMA',
            metricLabel: 'RMA',
            valueKey: 'rma',
            rateKey: 'taxaRma',
            rows: metricEvolutionRows,
            showPercent: true
          })}
        />
        <MetricCard
          label="Taxa de descarte"
          value={`${formatNumber(resumo.taxaDescarte)}%`}
          detail={`${resumo.totalDescartes || 0} descartes`}
          buttonLabel="Ver desempenho mensal"
          onClick={() => setMetricEvolutionModal({
            title: 'Evolução da taxa de descarte',
            metricLabel: 'Descarte',
            valueKey: 'descartes',
            rateKey: 'taxaDescarte',
            rows: metricEvolutionRows,
            showPercent: true
          })}
        />
        <MetricCard
          label="Taxa de resolução"
          value={`${formatNumber(resumo.taxaResolucao)}%`}
          detail={`${resumo.caixaOsResolvidos || 0}/${resumo.totalCaixaOs || 0} elegíveis`}
          buttonLabel="Ver desempenho mensal"
          onClick={() => setResolutionChartOpen(true)}
        />
      </div>

      {loading ? (
        <div className="rounded-lg border border-line bg-white p-6 text-sm text-slate-500">Carregando indicadores...</div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="xl:col-span-2">
            <ChartPanel
              title="Modelos mais recebidos"
              action={
                <div className="flex flex-wrap items-center gap-2">
                  {(data?.equipamentosPorModeloTodos || []).length > 0 ? (
                    <button
                      className="btn btn-secondary h-9"
                      type="button"
                      onClick={() => setMotivosModal({
                        title: 'Modelos mais recebidos',
                        label: 'Modelo',
                        rows: applyModelChartAliases(data?.equipamentosPorModeloTodos || [], modelChartAliases)
                      })}
                    >
                      Ver todos
                    </button>
                  ) : null}
                  {canManageModelAliases ? (
                    <button
                      className="btn btn-secondary h-9 w-9 px-0"
                      type="button"
                      onClick={() => setModelAliasesOpen(true)}
                      title="Editar nomes no gráfico"
                      aria-label="Editar nomes no gráfico de modelos"
                    >
                      <Edit size={16} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              }
            >
              <Bar data={modeloChart} options={barOptions('Quantidade', isDark, openModelEvolution)} />
            </ChartPanel>
          </div>

          <ChartPanel
            title="Cidades com mais problemas"
            action={
              canManageCityAliases ? (
                <button
                  className="btn btn-secondary h-9 w-9 px-0"
                  type="button"
                  onClick={() => setCityAliasesOpen(true)}
                  title="Editar nomes no gráfico"
                  aria-label="Editar nomes no gráfico de cidades"
                >
                  <Edit size={16} aria-hidden="true" />
                </button>
              ) : null
            }
          >
            <Pie data={cidadeChart} options={pieOptions(isDark, openCityProblems)} />
          </ChartPanel>

          <ChartPanel
            title="Descartes por cidade"
            action={
              <div className="flex flex-wrap items-center gap-2">
                {(data?.descartesPorCidade || []).length > 0 ? (
                  <button
                    className="btn btn-secondary h-9"
                    type="button"
                    onClick={() => setMotivosModal({
                      title: 'Descartes por cidade',
                      label: 'Cidade',
                      rows: descartesPorCidadeRows
                    })}
                  >
                    Ver todas
                  </button>
                ) : null}
                {canManageCityAliases ? (
                  <button
                    className="btn btn-secondary h-9 w-9 px-0"
                    type="button"
                    onClick={() => setCityAliasesOpen(true)}
                    title="Editar nomes no gráfico"
                    aria-label="Editar nomes no gráfico de descartes por cidade"
                  >
                    <Edit size={16} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            }
          >
            <Bar data={descartesPorCidadeChart} options={barOptions('Quantidade descartada', isDark, openCityDiscardEvolution)} />
          </ChartPanel>

          <ChartPanel
            title="Modelos com mais problemas"
            action={
              <div className="flex flex-wrap items-center gap-2">
                {(data?.modelosComMaisProblemasTodos || []).length > 0 ? (
                  <button
                    className="btn btn-secondary h-9"
                    type="button"
                    onClick={() => setMotivosModal({
                      title: 'Modelos com mais problemas',
                      label: 'Modelo',
                      rows: applyModelChartAliases(data?.modelosComMaisProblemasTodos || [], modelChartAliases)
                    })}
                  >
                    Ver todos
                  </button>
                ) : null}
                {canManageModelAliases ? (
                  <button
                    className="btn btn-secondary h-9 w-9 px-0"
                    type="button"
                    onClick={() => setModelAliasesOpen(true)}
                    title="Editar nomes no gráfico"
                    aria-label="Editar nomes no gráfico de modelos com problemas"
                  >
                    <Edit size={16} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            }
          >
            <Bar data={modelosProblemasChart} options={barOptions('Quantidade', isDark, openModelProblems)} />
          </ChartPanel>

          <ChartPanel
            title="Equipes com mais atendimentos"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="field h-9 w-36 py-1 text-sm"
                  value={teamChartType}
                  onChange={(event) => setTeamChartType(event.target.value)}
                  aria-label="Filtrar equipes ou suportes"
                >
                  <option value="">Todos</option>
                  <option value="EQUIPE">Equipe</option>
                  <option value="SUPORTE">Suporte</option>
                </select>
                {equipesFiltradas.length > 0 ? (
                  <button
                    className="btn btn-secondary h-9"
                    type="button"
                    onClick={() => setMotivosModal({
                      title: 'Equipes com mais atendimentos',
                      label: 'Equipe',
                      rows: equipesSuportes,
                      type: 'equipes'
                    })}
                  >
                    Ver todas
                  </button>
                ) : null}
              </div>
            }
          >
            <Bar data={equipeChart} options={barOptions('Atendimentos', isDark, openTeamEvolution)} />
          </ChartPanel>

          <ChartPanel
            title="Top 5 motivos de defeito"
            action={
              (data?.motivosDefeitoTodos || []).length > 0 ? (
                <button
                  className="btn btn-secondary h-9"
                  type="button"
                  onClick={() => setMotivosModal({
                    title: 'Motivos de defeito',
                    rows: data?.motivosDefeitoTodos || []
                  })}
                >
                  Ver todos
                </button>
              ) : null
            }
          >
            <Bar data={defeitoChart} options={barOptions('Quantidade', isDark, openMotivoModels)} />
          </ChartPanel>

          <ChartPanel
            title="Top 5 motivos de descarte"
            action={
              (data?.motivosDescarteTodos || []).length > 0 ? (
                <button
                  className="btn btn-secondary h-9"
                  type="button"
                  onClick={() => setMotivosModal({
                    title: 'Motivos de descarte',
                    rows: data?.motivosDescarteTodos || []
                  })}
                >
                  Ver todos
                </button>
              ) : null
            }
          >
            <Bar data={descarteChart} options={barOptions('Quantidade', isDark, openDiscardMotivoEquipments)} />
          </ChartPanel>

          <div className="xl:col-span-2">
            <ChartPanel
              title="Evolução por mês"
              action={
                <label className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
                  Ano
                  <select
                    className="field h-9 w-44"
                    value={filters.evolucaoAno}
                    onChange={(event) => changeEvolutionYear(event.target.value)}
                    aria-label="Ano da evolução"
                  >
                    <option value="">Últimos 12 meses</option>
                    {anosEvolucao.map((ano) => (
                      <option key={ano} value={ano}>
                        {ano}
                      </option>
                    ))}
                  </select>
                </label>
              }
            >
              <Line
                data={evolucaoChart}
                options={lineOptions(isDark, openDailyEvolution)}
              />
            </ChartPanel>
          </div>
        </div>
      )}

      {reportOpen && (
        <DailyReportModal
          reportStartDate={reportStartDate}
          reportEndDate={reportEndDate}
          csvLoading={reportCsvLoading}
          error={reportError}
          onStartDateChange={setReportStartDate}
          onEndDateChange={setReportEndDate}
          onDownloadCsv={downloadReportCsv}
          onClose={() => {
            setReportOpen(false);
            setReportError('');
          }}
        />
      )}

      {resolutionChartOpen && (
        <ResolutionEvolutionModal
          rows={data?.evolucaoResolucaoPorMesCompleta || data?.evolucaoResolucaoPorMes || []}
          isDark={isDark}
          onClose={() => setResolutionChartOpen(false)}
        />
      )}

      {metricEvolutionModal && (
        <MetricEvolutionModal
          {...metricEvolutionModal}
          isDark={isDark}
          onClose={() => setMetricEvolutionModal(null)}
        />
      )}

      {dailyEvolutionModal && (
        <DailyEvolutionModal
          month={dailyEvolutionModal.month}
          filters={dailyEvolutionModal.filters}
          isDark={isDark}
          onClose={() => setDailyEvolutionModal(null)}
        />
      )}

      {modelProblemsModal && (
        <ModelProblemsModal
          model={modelProblemsModal.model}
          filters={modelProblemsModal.filters}
          onClose={() => setModelProblemsModal(null)}
        />
      )}

      {modelEvolutionModal && (
        <ModelEvolutionModal
          model={modelEvolutionModal.model}
          filters={modelEvolutionModal.filters}
          isDark={isDark}
          onClose={() => setModelEvolutionModal(null)}
        />
      )}

      {motivoModelsModal && (
        <MotivoModelsModal
          motivo={motivoModelsModal.motivo}
          filters={motivoModelsModal.filters}
          onClose={() => setMotivoModelsModal(null)}
        />
      )}

      {discardMotivoEquipmentsModal && (
        <DiscardMotivoEquipmentsModal
          motivo={discardMotivoEquipmentsModal.motivo}
          filters={discardMotivoEquipmentsModal.filters}
          onClose={() => setDiscardMotivoEquipmentsModal(null)}
        />
      )}

      {cityProblemsModal && (
        <CityProblemsModal
          city={cityProblemsModal.city}
          filters={cityProblemsModal.filters}
          onClose={() => setCityProblemsModal(null)}
        />
      )}

      {teamEvolutionModal && (
        <TeamEvolutionModal
          team={teamEvolutionModal.team}
          filters={teamEvolutionModal.filters}
          isDark={isDark}
          onClose={() => setTeamEvolutionModal(null)}
        />
      )}

      {cityDiscardEvolutionModal && (
        <CityDiscardEvolutionModal
          city={cityDiscardEvolutionModal.city}
          filters={cityDiscardEvolutionModal.filters}
          isDark={isDark}
          onClose={() => setCityDiscardEvolutionModal(null)}
        />
      )}

      {recurringSerialOpen && (
        <RecurringSerialNumbersModal
          rows={recurringSerialRows}
          reusedRows={reusedSerialRows}
          filters={recurringSerialFilters}
          modelos={modelos}
          motivos={motivos}
          cidades={filterOptions.cidades || []}
          equipes={filterOptions.equipes || []}
          loading={recurringSerialLoading}
          error={recurringSerialError}
          reusedLoading={reusedSerialLoading}
          reusedError={reusedSerialError}
          onFilterChange={updateRecurringSerialFilter}
          onApply={() => loadRecurringSerialNumbers()}
          onApplyReused={() => loadReusedSerialNumbers()}
          onLoadReused={() => loadReusedSerialNumbers()}
          onClear={clearRecurringSerialFilters}
          onClose={() => setRecurringSerialOpen(false)}
        />
      )}

      {cablesOpen && (
        <NetworkCablesModal
          cables={networkCables}
          loading={cablesLoading}
          error={cablesError}
          canEdit={canEditCables}
          onQuantityChange={updateCableQuantity}
          onAddSize={addCableSize}
          onRemoveSize={removeCableSize}
          onReload={loadNetworkCables}
          onClose={() => setCablesOpen(false)}
        />
      )}

      {guideOpen && (
        <GuideModal
          canManage={canManageTeamCities}
          onClose={() => setGuideOpen(false)}
        />
      )}

      {modelAliasesOpen && (
        <ModelChartAliasModal
          rows={modelAliasRows}
          aliases={modelChartAliases}
          loading={modelAliasesLoading}
          saving={modelAliasesSaving}
          error={modelAliasesError}
          entityLabel="modelo"
          onSave={saveModelChartAliases}
          onClose={() => setModelAliasesOpen(false)}
        />
      )}

      {cityAliasesOpen && (
        <ModelChartAliasModal
          rows={cityAliasRows}
          aliases={cityChartAliases}
          loading={cityAliasesLoading}
          saving={cityAliasesSaving}
          error={cityAliasesError}
          entityLabel="cidade"
          onSave={saveCityChartAliases}
          onClose={() => setCityAliasesOpen(false)}
        />
      )}

      {motivosModal && (
        <MotivosListModal
          title={motivosModal.title}
          label={motivosModal.label || 'Motivo'}
          rows={motivosModal.rows}
          type={motivosModal.type}
          onClose={() => setMotivosModal(null)}
        />
      )}

      {teamCitiesOpen && (
        <TeamCitiesModal
          rows={teamCities}
          loading={teamCitiesLoading}
          saving={teamCitiesSaving}
          error={teamCitiesError}
          canManage={canManageTeamCities}
          form={teamCityForm}
          mode={teamCityMode}
          selected={selectedTeamCity}
          onCreate={openCreateTeamCity}
          onEdit={editTeamCity}
          onDelete={deleteTeamCity}
          onFieldChange={updateTeamCityField}
          onSave={saveTeamCity}
          onReload={loadTeamCities}
          onClose={() => setTeamCitiesOpen(false)}
        />
      )}

      {teamCityParaExcluir && (
        <ConfirmDeleteModal
          title="Excluir equipe/cidade"
          message="Tem certeza que deseja remover este cadastro?"
          itemName={`${teamCityParaExcluir.tipo === 'SUPORTE' ? 'Suporte' : 'Equipe'} ${teamCityParaExcluir.equipe} - ${teamCityParaExcluir.cidade}`}
          confirmLabel="Excluir"
          loading={teamCityDeletingId === teamCityParaExcluir.id}
          onCancel={() => setTeamCityParaExcluir(null)}
          onConfirm={confirmDeleteTeamCity}
        />
      )}
    </section>
  );
}

function MetricCard({ label, value, detail, buttonLabel, onClick }) {
  return (
    <div className="relative rounded-lg border border-line bg-white p-4 pr-12 text-left">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-ink">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
      {onClick ? (
        <button
          className="metric-chart-action absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-slate-50 transition hover:border-slate-400 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-400"
          type="button"
          onClick={onClick}
          title={buttonLabel || 'Ver desempenho mensal'}
          aria-label={buttonLabel || 'Ver desempenho mensal'}
        >
          <BarChart3 size={18} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

function ChartPanel({ title, action, heightClass = 'h-80', children }) {
  return (
    <section className="rounded-lg border border-line bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-sm font-bold">{title}</h3>
        {action}
      </div>
      <div className={`mt-3 ${heightClass}`}>{children}</div>
    </section>
  );
}

function ModelChartAliasModal({ rows, aliases, loading, saving, error, entityLabel = 'modelo', onSave, onClose }) {
  const [draftAliases, setDraftAliases] = useState(aliases || {});
  const isCidade = entityLabel === 'cidade';
  const emptyLabel = isCidade ? 'Nenhuma cidade encontrada no gráfico atual.' : 'Nenhum modelo encontrado no gráfico atual.';
  const description = isCidade
    ? 'Esses nomes aparecem apenas nos gráficos de cidades.'
    : 'Esses nomes aparecem apenas no gráfico de modelos mais recebidos.';

  function updateAlias(modelo, value) {
    const next = { ...draftAliases };
    const alias = value.trimStart();

    if (alias.trim()) {
      next[modelo] = alias;
    } else {
      delete next[modelo];
    }

    setDraftAliases(next);
  }

  function clearAliases() {
    setDraftAliases({});
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-3xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Editar nomes do gráfico</h3>
            <p className="text-sm text-slate-500">{description}</p>
          </div>
          <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <ErrorAlert message={error} />

          {loading ? (
            <div className="rounded-lg border border-line bg-panel p-4 text-sm font-semibold text-slate-500">
              Carregando nomes do gráfico...
            </div>
          ) : rows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-4 text-sm font-semibold text-slate-500">
              {emptyLabel}
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-line">
              <div className="max-h-[55vh] overflow-auto">
                <table className="min-w-full divide-y divide-line text-sm">
                  <thead className="sticky top-0 z-10 bg-panel shadow-sm">
                    <tr>
                      <th className="bg-panel px-3 py-3 text-left font-bold">Nome completo</th>
                      <th className="bg-panel px-3 py-3 text-left font-bold">Nome no gráfico</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => (
                      <tr key={row.label}>
                        <td className="px-3 py-3 align-top font-semibold text-slate-700">{row.label}</td>
                        <td className="px-3 py-3">
                          <input
                            className="field"
                            value={draftAliases[row.label] || ''}
                            placeholder="Digite o nome curto"
                            onChange={(event) => updateAlias(row.label, event.target.value)}
                            disabled={saving}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <button className="btn btn-secondary" type="button" onClick={clearAliases} disabled={saving || Object.keys(draftAliases).length === 0}>
              Limpar nomes
            </button>
            <button className="btn btn-primary" type="button" onClick={() => onSave(draftAliases)} disabled={saving}>
              {saving ? 'Salvando...' : 'Aplicar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function MotivosListModal({ title, label, rows, type, onClose }) {
  const [teamType, setTeamType] = useState('');
  const isTeamModal = type === 'equipes';
  const visibleRows = isTeamModal && teamType
    ? rows.filter((row) => getTeamChartType(row.label) === teamType)
    : rows;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-3xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">{title}</h3>
            <p className="text-sm text-slate-500">Lista completa ordenada pela maior quantidade.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isTeamModal && (
              <select
                className="field h-9 w-36 py-1 text-sm"
                value={teamType}
                onChange={(event) => setTeamType(event.target.value)}
                aria-label="Filtrar equipes ou suportes"
              >
                <option value="">Todos</option>
                <option value="EQUIPE">Equipe</option>
                <option value="SUPORTE">Suporte</option>
              </select>
            )}
            <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-4">
          <div className="overflow-hidden rounded-lg border border-line">
            <div className="max-h-[65vh] overflow-auto">
              <table className="min-w-full divide-y divide-line text-sm">
                <thead className="sticky top-0 z-10 bg-panel shadow-sm">
                  <tr>
                    <th className="bg-panel px-3 py-3 text-left font-bold">{label}</th>
                    <th className="bg-panel px-3 py-3 text-right font-bold">Quantidade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleRows.map((row) => (
                    <tr key={row.label}>
                      <td className="px-3 py-3 font-semibold text-slate-700">{row.label}</td>
                      <td className="px-3 py-3 text-right text-slate-600">{formatNumber(row.quantidade || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TeamCitiesModal({
  rows,
  loading,
  saving,
  error,
  canManage,
  form,
  mode,
  selected,
  onCreate,
  onEdit,
  onDelete,
  onFieldChange,
  onSave,
  onReload,
  onClose
}) {
  const isEdit = mode === 'edit';
  const [filters, setFilters] = useState({
    tipo: '',
    equipe: '',
    cidade: '',
    supervisor: ''
  });

  const filteredRows = useMemo(() => {
    const tipo = normalizeFilterText(filters.tipo);
    const equipe = normalizeFilterText(filters.equipe);
    const cidade = normalizeFilterText(filters.cidade);
    const supervisor = normalizeFilterText(filters.supervisor);

    return rows.filter((row) => {
      const rowTipo = normalizeFilterText(row.tipo);
      const rowEquipe = normalizeFilterText(row.equipe);
      const rowCidade = normalizeFilterText(row.cidade);
      const rowSupervisor = normalizeFilterText(row.supervisor);

      return (
        (!tipo || rowTipo === tipo) &&
        (!equipe || rowEquipe.includes(equipe)) &&
        (!cidade || rowCidade.includes(cidade)) &&
        (!supervisor || rowSupervisor.includes(supervisor))
      );
    });
  }, [rows, filters]);

  const updateFilter = (field, value) => {
    setFilters((current) => ({
      ...current,
      [field]: value
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="flex max-h-[calc(100vh-2rem)] w-full max-w-6xl flex-col overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Equipes/Cidades</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-secondary" type="button" onClick={onReload} disabled={loading}>
              <RefreshCw size={16} aria-hidden="true" />
              Atualizar
            </button>
            <button className="btn btn-secondary h-10 w-10 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 items-start gap-4 p-4 lg:grid-cols-[1fr_22rem]">
          <div className="flex min-h-0 flex-col gap-3">
            <div className="grid gap-3 rounded-lg border border-line bg-panel p-3 md:grid-cols-4">
              <SelectField
                label="Tipo"
                value={filters.tipo}
                options={[{ value: '', label: 'Todos' }, ...TEAM_CITY_TYPES]}
                onChange={(event) => updateFilter('tipo', event.target.value)}
              />
              <TextField
                label="Equipe"
                value={filters.equipe}
                onChange={(event) => updateFilter('equipe', event.target.value)}
                placeholder="Filtrar por equipe"
              />
              <TextField
                label="Cidade"
                value={filters.cidade}
                onChange={(event) => updateFilter('cidade', event.target.value)}
                placeholder="Filtrar por cidade"
              />
              <TextField
                label="Supervisor"
                value={filters.supervisor}
                onChange={(event) => updateFilter('supervisor', event.target.value)}
                placeholder="Filtrar por supervisor"
              />
            </div>

            <div className="min-h-0 overflow-hidden rounded-lg border border-line bg-white">
            <div className="max-h-[55vh] overflow-auto">
              <table className="min-w-full divide-y divide-line text-sm">
                <thead className="sticky top-0 z-10 bg-panel shadow-sm">
                  <tr>
                    <th className="bg-panel px-3 py-3 text-left font-bold">Tipo</th>
                    <th className="bg-panel px-3 py-3 text-left font-bold">Equipe</th>
                    <th className="bg-panel px-3 py-3 text-left font-bold">Cidade</th>
                    <th className="bg-panel px-3 py-3 text-left font-bold">Supervisor</th>
                    <th className="bg-panel px-3 py-3 text-right font-bold"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {loading && (
                    <tr>
                      <td className="px-3 py-6 text-center text-slate-500" colSpan="5">
                        Carregando equipes/cidades...
                      </td>
                    </tr>
                  )}

                  {!loading && rows.length === 0 && (
                    <tr>
                      <td className="px-3 py-6 text-center text-slate-500" colSpan="5">
                        Nenhuma equipe/cidade cadastrada.
                      </td>
                    </tr>
                  )}

                  {!loading && rows.length > 0 && filteredRows.length === 0 && (
                    <tr>
                      <td className="px-3 py-6 text-center text-slate-500" colSpan="5">
                        Nenhum registro encontrado para os filtros informados.
                      </td>
                    </tr>
                  )}

                  {!loading && filteredRows.map((row) => (
                    <tr key={row.id} className="hover:bg-panel/70">
                      <td className="px-3 py-3">{formatTeamCityType(row.tipo)}</td>
                      <td className="px-3 py-3 font-semibold">{row.equipe}</td>
                      <td className="px-3 py-3">{row.cidade}</td>
                      <td className="px-3 py-3">{row.supervisor}</td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            className="btn btn-secondary h-9 w-9 px-0"
                            type="button"
                            onClick={() => onEdit(row)}
                            disabled={!canManage}
                            title="Editar"
                            aria-label={`Editar ${row.equipe}`}
                          >
                            <Edit size={16} aria-hidden="true" />
                          </button>
                          <button
                            className="btn btn-danger h-9 w-9 px-0"
                            type="button"
                            onClick={() => onDelete(row)}
                            disabled={!canManage}
                            title="Excluir"
                            aria-label={`Excluir ${row.equipe}`}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </div>
          </div>

          <form className="self-start space-y-3 rounded-lg border border-line bg-panel p-3" onSubmit={onSave}>
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-bold">
                {isEdit ? 'Editar cadastro' : 'Novo cadastro'}
              </h4>
            </div>

            <SelectField
              label="Tipo"
              value={form.tipo}
              options={TEAM_CITY_TYPES}
              disabled={!canManage}
              onChange={(event) => onFieldChange('tipo', event.target.value)}
              required
            />
            <TextField
              label="Equipe"
              value={form.equipe}
              disabled={!canManage}
              placeholder="Digite a equipe"
              onChange={(event) => onFieldChange('equipe', event.target.value)}
              required
            />
            <TextField
              label="Cidade"
              value={form.cidade}
              disabled={!canManage}
              placeholder="Digite a cidade"
              onChange={(event) => onFieldChange('cidade', event.target.value)}
              required
            />
            <TextField
              label="Supervisor"
              value={form.supervisor}
              disabled={!canManage}
              placeholder="Digite o supervisor"
              onChange={(event) => onFieldChange('supervisor', event.target.value)}
              required
            />

            {selected && (
              <div className="rounded-md border border-line bg-white p-3 text-xs font-semibold text-slate-500">
                Atualizado em: {formatDateTime(selected.atualizadoEm)}
              </div>
            )}

            <ErrorAlert message={error} />

            {canManage ? (
              <button className="btn btn-primary w-full" type="submit" disabled={saving}>
                {saving ? 'Salvando...' : isEdit ? 'Salvar alterações' : 'Cadastrar'}
              </button>
            ) : (
              <div className="rounded-md border border-line bg-white p-3 text-xs font-semibold text-slate-500">
                Seu perfil permite visualizar os registros. Alterações são restritas a administradores.
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

function DailyReportModal({
  reportStartDate,
  reportEndDate,
  csvLoading,
  error,
  onStartDateChange,
  onEndDateChange,
  onDownloadCsv,
  onClose
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-4xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Gerar Relatório</h3>
            <p className="text-sm text-slate-500">Selecione o período, baixe o CSV e utilize o gerador externo para montar o relatório completo.</p>
          </div>
          <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="flex flex-col gap-3 rounded-lg border border-line bg-panel p-3 md:flex-row md:items-end">
            <TextField
              label="Data inicial"
              type="date"
              value={reportStartDate}
              onChange={(event) => onStartDateChange(event.target.value)}
              required
            />
            <TextField
              label="Data final"
              type="date"
              value={reportEndDate}
              onChange={(event) => onEndDateChange(event.target.value)}
              required
            />
            <button className="btn btn-secondary" type="button" onClick={onDownloadCsv} disabled={csvLoading}>
              <Download size={16} aria-hidden="true" />
              {csvLoading ? 'Gerando CSV...' : 'Baixar CSV'}
            </button>
            <a
              className="btn btn-primary"
              href="https://gerador-laboratorio.netlify.app"
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={16} aria-hidden="true" />
              Abrir gerador
            </a>
          </div>

          <ErrorAlert message={error} />

          <div className="rounded-lg border border-line bg-white p-6 text-sm text-slate-500">
            Baixe o CSV do período selecionado e envie o arquivo no gerador externo para criar o relatório detalhado.
          </div>
        </div>
      </div>
    </div>
  );
}

function TeamEvolutionModal({ team, filters, isDark, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedYear, setSelectedYear] = useState('');

  useEffect(() => {
    let active = true;

    async function loadTeamEvolution() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get('/dashboard/equipe-evolucao', {
          params: { ...filters, equipe: team }
        });

        if (active) setRows(response.data?.evolucao || []);
      } catch (requestError) {
        if (active) setError(getBackendMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTeamEvolution();

    return () => {
      active = false;
    };
  }, [team, filters]);

  const years = useMemo(() => getYearsFromMonthlyRows(rows), [rows]);
  const visibleRows = useMemo(() => filterMonthlyRowsByYear(rows, selectedYear), [rows, selectedYear]);
  const chartData = useMemo(
    () => makeMetricEvolutionChart(visibleRows, {
      metricLabel: 'Atendimentos',
      valueKey: 'registros',
      showPercent: false,
      isDark
    }),
    [visibleRows, isDark]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-5xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Evolução de atendimentos</h3>
            <p className="text-sm text-slate-500">{team}</p>
          </div>
          <div className="flex items-center gap-2">
            <YearSelect value={selectedYear} years={years} onChange={setSelectedYear} />
            <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-4">
          <ErrorAlert message={error} />
          {loading ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">Carregando evolução mensal...</div>
          ) : visibleRows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum atendimento encontrado para este período e filtros.
            </div>
          ) : (
            <div className="h-96 rounded-lg border border-line bg-panel p-4">
              <Line data={chartData} options={metricEvolutionLineOptions(isDark, 'Atendimentos', false)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CityDiscardEvolutionModal({ city, filters, isDark, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedYear, setSelectedYear] = useState('');

  useEffect(() => {
    let active = true;

    async function loadCityDiscardEvolution() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get('/dashboard/cidade-perda-evolucao', {
          params: { ...filters, cidade: city }
        });

        if (active) setRows(response.data?.evolucao || []);
      } catch (requestError) {
        if (active) setError(getBackendMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCityDiscardEvolution();

    return () => {
      active = false;
    };
  }, [city, filters]);

  const years = useMemo(() => getYearsFromMonthlyRows(rows), [rows]);
  const visibleRows = useMemo(() => filterMonthlyRowsByYear(rows, selectedYear), [rows, selectedYear]);
  const chartData = useMemo(
    () => makeMetricEvolutionChart(visibleRows, {
      metricLabel: 'Descartes',
      valueKey: 'quantidade',
      showPercent: false,
      isDark
    }),
    [visibleRows, isDark]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-5xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Evolução de descartes por cidade</h3>
            <p className="text-sm text-slate-500">{city}</p>
          </div>
          <div className="flex items-center gap-2">
            <YearSelect value={selectedYear} years={years} onChange={setSelectedYear} />
            <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-4">
          <ErrorAlert message={error} />
          {loading ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">Carregando evolução mensal...</div>
          ) : visibleRows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum descarte encontrado para esta cidade e período.
            </div>
          ) : (
            <div className="h-96 rounded-lg border border-line bg-panel p-4">
              <Line data={chartData} options={metricEvolutionLineOptions(isDark, 'Quantidade', false)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ModelProblemsModal({ model, filters, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadProblems() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get('/dashboard/modelo-problemas', {
          params: { ...filters, modelo: model }
        });

        if (active) setRows(response.data?.problemas || []);
      } catch (requestError) {
        if (active) setError(getBackendMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProblems();

    return () => {
      active = false;
    };
  }, [model, filters]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-3xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3">
          <div>
            <h3 className="text-lg font-bold text-ink">Problemas do modelo</h3>
            <p className="text-sm text-slate-500">{model}</p>
          </div>
          <button className="btn btn-secondary h-9 w-9 shrink-0 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <ErrorAlert message={error} />
          {loading ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">Carregando problemas...</div>
          ) : rows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum problema encontrado para este modelo nos filtros aplicados.
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-line">
              <div className="max-h-[65vh] overflow-auto">
                <table className="min-w-full divide-y divide-line text-sm">
                  <thead className="sticky top-0 z-10 bg-panel shadow-sm">
                    <tr>
                      <th className="bg-panel px-3 py-3 text-left font-bold">Problema</th>
                      <th className="bg-panel px-3 py-3 text-right font-bold">Quantidade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => (
                      <tr key={row.label}>
                        <td className="px-3 py-3 font-semibold text-slate-700">{row.label}</td>
                        <td className="px-3 py-3 text-right text-slate-600">{formatNumber(row.quantidade || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ModelEvolutionModal({ model, filters, isDark, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedYear, setSelectedYear] = useState('');

  useEffect(() => {
    let active = true;

    async function loadModelEvolution() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get('/dashboard/modelo-evolucao', {
          params: { ...filters, modelo: model }
        });

        if (active) setRows(response.data?.evolucao || []);
      } catch (requestError) {
        if (active) setError(getBackendMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadModelEvolution();

    return () => {
      active = false;
    };
  }, [model, filters]);

  const years = useMemo(() => getYearsFromMonthlyRows(rows), [rows]);
  const visibleRows = useMemo(() => filterMonthlyRowsByYear(rows, selectedYear), [rows, selectedYear]);
  const chartData = useMemo(
    () => makeMetricEvolutionChart(visibleRows, {
      metricLabel: 'Equipamentos recebidos',
      valueKey: 'quantidade',
      showPercent: false,
      isDark
    }),
    [visibleRows, isDark]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-5xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Evolução mensal do modelo</h3>
            <p className="text-sm text-slate-500">{model}</p>
          </div>
          <div className="flex items-center gap-2">
            <YearSelect value={selectedYear} years={years} onChange={setSelectedYear} />
            <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-4">
          <ErrorAlert message={error} />
          {loading ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">Carregando evolução mensal...</div>
          ) : visibleRows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum registro encontrado para este modelo e período.
            </div>
          ) : (
            <div className="h-96 rounded-lg border border-line bg-panel p-4">
              <Line data={chartData} options={metricEvolutionLineOptions(isDark, 'Quantidade', false)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MotivoModelsModal({ motivo, filters, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadModels() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get('/dashboard/motivo-modelos', {
          params: { ...filters, motivo }
        });

        if (active) setRows(response.data?.modelos || []);
      } catch (requestError) {
        if (active) setError(getBackendMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadModels();

    return () => {
      active = false;
    };
  }, [motivo, filters]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-3xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3">
          <div>
            <h3 className="text-lg font-bold text-ink">Modelos com este problema</h3>
            <p className="text-sm text-slate-500">{motivo}</p>
          </div>
          <button className="btn btn-secondary h-9 w-9 shrink-0 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <ErrorAlert message={error} />
          {loading ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">Carregando modelos...</div>
          ) : rows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum modelo encontrado para este problema nos filtros aplicados.
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-line">
              <div className="max-h-[65vh] overflow-auto">
                <table className="min-w-full divide-y divide-line text-sm">
                  <thead className="sticky top-0 z-10 bg-panel shadow-sm">
                    <tr>
                      <th className="bg-panel px-3 py-3 text-left font-bold">Modelo</th>
                      <th className="bg-panel px-3 py-3 text-right font-bold">Quantidade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => (
                      <tr key={row.label}>
                        <td className="px-3 py-3 font-semibold text-slate-700">{row.label}</td>
                        <td className="px-3 py-3 text-right text-slate-600">{formatNumber(row.quantidade || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DiscardMotivoEquipmentsModal({ motivo, filters, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadEquipments() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get('/dashboard/motivo-equipamentos', {
          params: { ...filters, motivo }
        });

        if (active) setRows(response.data?.equipamentos || []);
      } catch (requestError) {
        if (active) setError(getBackendMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadEquipments();

    return () => {
      active = false;
    };
  }, [motivo, filters]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-6xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3">
          <div>
            <h3 className="text-lg font-bold text-ink">Quantidade por modelo</h3>
            <p className="text-sm text-slate-500">{motivo}</p>
          </div>
          <button className="btn btn-secondary h-9 w-9 shrink-0 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <ErrorAlert message={error} />
          {loading ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">Carregando equipamentos...</div>
          ) : rows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum equipamento encontrado para este motivo nos filtros aplicados.
            </div>
          ) : (
            <>
              <div className="overflow-hidden rounded-lg border border-line">
                <table className="min-w-full divide-y divide-line text-sm">
                  <thead className="sticky top-0 z-10 bg-panel shadow-sm">
                    <tr>
                      <th className="bg-panel px-3 py-3 text-left font-bold">Modelo</th>
                      <th className="bg-panel px-3 py-3 text-right font-bold">Quantidade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => (
                      <tr key={row.label}>
                        <td className="px-3 py-3 font-semibold text-slate-700">{row.label || '-'}</td>
                        <td className="px-3 py-3 text-right text-slate-600">{formatNumber(row.quantidade || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function CityProblemsModal({ city, filters, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadProblems() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get('/dashboard/cidade-problemas', {
          params: { ...filters, cidade: city }
        });

        if (active) setRows(response.data?.problemas || []);
      } catch (requestError) {
        if (active) setError(getBackendMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProblems();

    return () => {
      active = false;
    };
  }, [city, filters]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-3xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3">
          <div>
            <h3 className="text-lg font-bold text-ink">Problemas da cidade</h3>
            <p className="text-sm text-slate-500">{city}</p>
          </div>
          <button className="btn btn-secondary h-9 w-9 shrink-0 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <ErrorAlert message={error} />
          {loading ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">Carregando problemas...</div>
          ) : rows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum problema encontrado para esta cidade nos filtros aplicados.
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-line">
              <div className="max-h-[65vh] overflow-auto">
                <table className="min-w-full divide-y divide-line text-sm">
                  <thead className="sticky top-0 z-10 bg-panel shadow-sm">
                    <tr>
                      <th className="bg-panel px-3 py-3 text-left font-bold">Problema</th>
                      <th className="bg-panel px-3 py-3 text-right font-bold">Quantidade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => (
                      <tr key={row.label}>
                        <td className="px-3 py-3 font-semibold text-slate-700">{row.label}</td>
                        <td className="px-3 py-3 text-right text-slate-600">{formatNumber(row.quantidade || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DailyEvolutionModal({ month, filters, isDark, onClose }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadDailyEvolution() {
      setLoading(true);
      setError('');

      try {
        const response = await api.get('/dashboard/evolucao-diaria', {
          params: { ...filters, mes: month }
        });

        if (active) setRows(response.data?.dias || []);
      } catch (requestError) {
        if (active) setError(getBackendMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDailyEvolution();

    return () => {
      active = false;
    };
  }, [month, filters]);

  const chartData = useMemo(() => makeDailyEvolutionChart(rows, isDark), [rows, isDark]);
  const totalMonth = useMemo(
    () => rows.reduce((total, row) => total + Number(row.quantidade || 0), 0),
    [rows]
  );
  const dailyAverage = rows.length > 0 ? totalMonth / rows.length : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-5xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Equipamentos por dia</h3>
            <p className="text-sm text-slate-500">Movimentações registradas em {formatMonthLabel(month)}.</p>
          </div>
          <div className="flex items-center justify-between gap-3 md:justify-end">
            <div className="rounded-lg border border-line bg-panel px-4 py-2 text-right">
              <p className="flex items-baseline justify-end gap-2 whitespace-nowrap">
                <span className="text-xs font-bold uppercase text-slate-500">Média diária</span>
                <strong className="text-xs font-bold text-ink">{dailyAverage.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</strong>
              </p>
              <p className="text-xs text-slate-500">{formatNumber(totalMonth)} no mês</p>
            </div>
            <button className="btn btn-secondary h-9 w-9 shrink-0 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-4">
          <ErrorAlert message={error} />
          {loading ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">Carregando dados diários...</div>
          ) : rows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum equipamento encontrado neste mês para os filtros aplicados.
            </div>
          ) : (
            <div className="h-96 rounded-lg border border-line bg-panel p-4">
              <Line data={chartData} options={dailyEvolutionLineOptions(isDark)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ResolutionEvolutionModal({ rows, isDark, onClose }) {
  const [selectedYear, setSelectedYear] = useState('');
  const years = useMemo(() => getYearsFromMonthlyRows(rows), [rows]);
  const visibleRows = useMemo(() => filterMonthlyRowsByYear(rows, selectedYear), [rows, selectedYear]);
  const chartData = useMemo(() => makeResolutionEvolutionChart(visibleRows, isDark), [visibleRows, isDark]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-5xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Desempenho da taxa de resolução</h3>
            <p className="text-sm text-slate-500">Evolução mensal dos casos elegíveis de Caixa de OS.</p>
          </div>
          <div className="flex items-center gap-2">
            <YearSelect value={selectedYear} years={years} onChange={setSelectedYear} />
            <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-4">
          {visibleRows.length > 0 ? (
            <div className="h-96 rounded-lg border border-line bg-panel p-4">
              <Line data={chartData} options={resolutionLineOptions(isDark)} />
            </div>
          ) : (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum mês possui dados elegíveis para calcular a taxa de resolução.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MetricEvolutionModal({ title, metricLabel, valueKey, rateKey, rows, showPercent, isDark, onClose }) {
  const [selectedYear, setSelectedYear] = useState('');
  const years = useMemo(() => getYearsFromMonthlyRows(rows), [rows]);
  const visibleRows = useMemo(() => filterMonthlyRowsByYear(rows, selectedYear), [rows, selectedYear]);
  const chartData = useMemo(
    () => makeMetricEvolutionChart(visibleRows, {
      metricLabel,
      valueKey,
      rateKey,
      showPercent,
      isDark
    }),
    [visibleRows, metricLabel, valueKey, rateKey, showPercent, isDark]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-5xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">{title}</h3>
            <p className="text-sm text-slate-500">Evolução mensal conforme os filtros aplicados no Dashboard.</p>
          </div>
          <div className="flex items-center gap-2">
            <YearSelect value={selectedYear} years={years} onChange={setSelectedYear} />
            <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-4">
          {visibleRows.length > 0 ? (
            <div className="h-96 rounded-lg border border-line bg-panel p-4">
              <Line data={chartData} options={metricEvolutionLineOptions(isDark, showPercent ? 'Percentual' : 'Quantidade', showPercent)} />
            </div>
          ) : (
            <div className="rounded-lg border border-line bg-panel p-6 text-sm text-slate-500">
              Nenhum mês possui dados para exibir este desempenho.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function YearSelect({ value, years, onChange }) {
  return (
    <label className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
      Ano
      <select
        className="field h-9 w-44"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label="Ano do gráfico"
      >
        <option value="">Últimos 12 meses</option>
        {years.map((year) => (
          <option key={year} value={year}>
            {year}
          </option>
        ))}
      </select>
    </label>
  );
}

function RecurringSerialNumbersModal({
  rows,
  reusedRows,
  filters,
  modelos,
  motivos,
  cidades,
  equipes,
  loading,
  error,
  reusedLoading,
  reusedError,
  onFilterChange,
  onApply,
  onApplyReused,
  onLoadReused,
  onClear,
  onClose
}) {
  const [expandedSerial, setExpandedSerial] = useState('');
  const [activeView, setActiveView] = useState('problemas');

  const isReusedView = activeView === 'reaproveitados';
  const visibleRows = isReusedView ? reusedRows : rows;
  const visibleLoading = isReusedView ? reusedLoading : loading;
  const visibleError = isReusedView ? reusedError : error;

  function toggle(serialNumber) {
    setExpandedSerial((current) => (current === serialNumber ? '' : serialNumber));
  }

  function changeView(view) {
    setActiveView(view);
    setExpandedSerial('');
    if (view === 'reaproveitados') onLoadReused();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-6xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">SN Recorrentes</h3>
            <p className="text-sm text-slate-500">
              {isReusedView
                ? 'SNs de equipamentos reaproveitados, ordenados pelas maiores passagens no laboratório.'
                : 'Equipamentos com mais de um registro ativo com motivo preenchido.'}
            </p>
          </div>
          <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="flex flex-wrap gap-2 border-b border-line pb-3">
            <button
              className={`btn ${!isReusedView ? 'btn-primary' : 'btn-secondary'}`}
              type="button"
              onClick={() => changeView('problemas')}
            >
              Com problemas
            </button>
            <button
              className={`btn ${isReusedView ? 'btn-primary' : 'btn-secondary'}`}
              type="button"
              onClick={() => changeView('reaproveitados')}
            >
              Reaproveitados
            </button>
          </div>

          <div className="rounded-lg border border-line bg-panel p-3">
            <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
              <TextField
                label="Data inicial"
                type="date"
                value={filters.dataInicial}
                onChange={(event) => onFilterChange('dataInicial', event.target.value)}
              />
              <TextField
                label="Data final"
                type="date"
                value={filters.dataFinal}
                onChange={(event) => onFilterChange('dataFinal', event.target.value)}
              />
              <TextField
                label="SN"
                value={filters.numeroSerie}
                placeholder="Buscar por SN"
                onChange={(event) => onFilterChange('numeroSerie', event.target.value)}
              />
              <SearchableMultiSelectField
                label="Modelo"
                value={filters.modelo}
                options={toSelectOptions(modelos)}
                placeholder="Filtrar por modelo"
                emptyText="Nenhum modelo encontrado."
                maxVisibleOptions={1000}
                onChange={(values) => onFilterChange('modelo', values)}
              />
              {!isReusedView && (
                <SearchableMultiSelectField
                  label="Motivo"
                  value={filters.motivo}
                  options={toSelectOptions(motivos)}
                  placeholder="Filtrar por motivo"
                  emptyText="Nenhum motivo encontrado."
                  maxVisibleOptions={1000}
                  onChange={(values) => onFilterChange('motivo', values)}
                />
              )}
              <SearchableMultiSelectField
                label="Cidade"
                value={filters.cidade}
                options={toSelectOptions(cidades)}
                placeholder="Filtrar por cidade"
                emptyText="Nenhuma cidade encontrada."
                allowCustom
                maxVisibleOptions={1000}
                onChange={(values) => onFilterChange('cidade', values)}
              />
              <SearchableMultiSelectField
                label="Equipe"
                value={filters.equipe}
                options={toSelectOptions(equipes)}
                placeholder="Filtrar por equipe"
                emptyText="Nenhuma equipe encontrada."
                allowCustom
                maxVisibleOptions={1000}
                onChange={(values) => onFilterChange('equipe', values)}
              />
              <SelectField
                label="Ordenar por"
                value={filters.ordenarPor}
                options={RECURRING_SERIAL_SORT_OPTIONS}
                placeholder="Ordenar por"
                onChange={(event) => onFilterChange('ordenarPor', event.target.value)}
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                className="btn btn-primary"
                type="button"
                onClick={isReusedView ? onApplyReused : onApply}
                disabled={visibleLoading}
              >
                <Search size={16} aria-hidden="true" />
                Buscar
              </button>
              <button className="btn btn-secondary" type="button" onClick={onClear} disabled={visibleLoading}>
                <X size={16} aria-hidden="true" />
                Limpar
              </button>
            </div>
          </div>

          <ErrorAlert message={visibleError} />

          {visibleLoading ? (
            <div className="rounded-lg border border-line bg-panel p-4 text-sm font-semibold text-slate-500">
              {isReusedView ? 'Carregando SNs reaproveitados...' : 'Carregando SN Recorrentes...'}
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="rounded-lg border border-line bg-panel p-4 text-sm font-semibold text-slate-500">
              {isReusedView ? 'Nenhum SN reaproveitado encontrado.' : 'Nenhum SN recorrente encontrado.'}
            </div>
          ) : (
            <div className="max-h-[58vh] space-y-3 overflow-auto pr-1">
              {visibleRows.map((row) => {
                const severity = getRecurringSerialSeverity(row.ocorrencias);
                const isExpanded = expandedSerial === row.numeroSerie;

                return (
                  <section key={row.numeroSerie} className="rounded-lg border border-line bg-white p-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="break-all text-base font-bold text-ink">{row.numeroSerie}</h4>
                          {severity.label && (
                            <span className={`rounded-full border px-2 py-0.5 text-xs font-bold ${severity.className}`}>
                              {severity.label}
                            </span>
                          )}
                          <span className="rounded-full border border-line bg-panel px-2 py-0.5 text-xs font-bold text-slate-600">
                            {formatNumber(row.ocorrencias)} ocorrências
                          </span>
                        </div>
                        <p className="text-sm text-slate-600">
                          Última ocorrência: {formatDateOnly(row.ultimaOcorrencia)}
                        </p>
                        <p className="text-sm text-slate-600">
                          <span className="font-bold text-ink">Modelo:</span> {joinLabels(row.modelos)}
                        </p>
                        {!isReusedView && (
                          <p className="text-sm text-slate-600">
                            <span className="font-bold text-ink">Motivos:</span> {joinLabels(row.motivos)}
                          </p>
                        )}
                      </div>

                      <button className="btn btn-secondary h-9" type="button" onClick={() => toggle(row.numeroSerie)}>
                        {isExpanded ? 'Ocultar registros' : `Ver registros (${row.registros.length})`}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 overflow-hidden rounded-lg border border-line">
                        <div className="max-h-80 overflow-auto">
                          <table className="min-w-full divide-y divide-line text-sm">
                            <thead className="sticky top-0 z-10 bg-panel text-left text-xs font-bold uppercase tracking-wide text-slate-500 shadow-sm">
                              <tr>
                                <th className="px-3 py-2">Data</th>
                                <th className="px-3 py-2">Modelo</th>
                                {!isReusedView && <th className="px-3 py-2">Motivo</th>}
                                <th className="px-3 py-2">Cidade</th>
                                <th className="px-3 py-2">Equipe</th>
                                <th className="px-3 py-2">Situação Final</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                              {row.registros.map((registro) => (
                                <tr key={registro.id}>
                                  <td className="px-3 py-2 text-slate-600">{formatDateOnly(registro.data)}</td>
                                  <td className="px-3 py-2 font-semibold text-ink">{registro.modelo || '-'}</td>
                                  {!isReusedView && <td className="px-3 py-2 text-slate-600">{registro.motivo || '-'}</td>}
                                  <td className="px-3 py-2 text-slate-600">{registro.cidade || '-'}</td>
                                  <td className="px-3 py-2 text-slate-600">{registro.equipe || '-'}</td>
                                  <td className="px-3 py-2 text-slate-600">{labelSituacaoFinal(registro.situacaoFinal)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function NetworkCablesModal({ cables, loading, error, canEdit, onQuantityChange, onAddSize, onRemoveSize, onReload, onClose }) {
  const [newSize, setNewSize] = useState('');
  const [localError, setLocalError] = useState('');
  const defaultSizes = new Set(DEFAULT_CABLE_SIZES);

  function handleAddSize(event) {
    event.preventDefault();
    const added = onAddSize(newSize);

    if (!added) {
      setLocalError('Informe uma metragem válida que ainda não esteja na tabela.');
      return;
    }

    setLocalError('');
    setNewSize('');
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-3xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-line bg-white px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-ink">Cabos de Rede</h3>
            <p className="text-sm text-slate-500">Controle a quantidade de cabos por metragem.</p>
          </div>
          <button className="btn btn-secondary h-9 w-9 px-0" type="button" onClick={onClose} title="Fechar" aria-label="Fechar">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          {canEdit && (
            <form className="flex flex-col gap-3 rounded-lg border border-line bg-panel p-3 md:flex-row md:items-end" onSubmit={handleAddSize}>
              <TextField
                label="Adicionar metragem"
                type="number"
                min="1"
                step="0.1"
                value={newSize}
                onChange={(event) => setNewSize(event.target.value)}
                placeholder="Ex.: 15"
              />
              <button className="btn btn-primary" type="submit">
                <Plus size={16} aria-hidden="true" />
                Adicionar
              </button>
            </form>
          )}

          <ErrorAlert message={localError || error} />

          {loading && (
            <div className="rounded-lg border border-line bg-white p-4 text-sm text-slate-500">
              Carregando cabos de rede...
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {cables.map((cable) => {
              const metragem = Number(cable.metragem || 0);
              const quantidade = Number(cable.quantidade || 0);

              return (
                <div key={metragem} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white p-3">
                  <div>
                    <p className="text-lg font-bold text-ink">{formatCableSize(metragem)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      className="btn btn-secondary h-9 w-9 px-0"
                      type="button"
                      onClick={() => onQuantityChange(cable, quantidade - 1)}
                      disabled={!canEdit || quantidade <= 0}
                      title="Diminuir quantidade"
                      aria-label="Diminuir quantidade"
                    >
                      -
                    </button>
                    <span className="flex h-9 min-w-12 items-center justify-center rounded-md border border-line bg-panel px-3 text-sm font-bold text-ink">
                      {formatNumber(quantidade)}
                    </span>
                    <button
                      className="btn btn-secondary h-9 w-9 px-0"
                      type="button"
                      onClick={() => onQuantityChange(cable, quantidade + 1)}
                      disabled={!canEdit}
                      title="Aumentar quantidade"
                      aria-label="Aumentar quantidade"
                    >
                      +
                    </button>
                    {canEdit && !defaultSizes.has(metragem) && metragem !== 7 && (
                      <button
                        className="btn btn-danger h-9 w-9 px-0"
                        type="button"
                        onClick={() => onRemoveSize(cable)}
                        title="Remover metragem"
                        aria-label="Remover metragem"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {!loading && cables.length === 0 && (
            <div className="rounded-lg border border-line bg-white p-4 text-sm text-slate-500">
              Nenhum cabo cadastrado.
              <button className="ml-2 font-bold text-slate-700 underline" type="button" onClick={onReload}>
                Recarregar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DailyReportPreview({ report }) {
  const resumo = report.resumo || {};
  const hasData = Number(resumo.totalEquipamentos || 0) > 0;
  const situacaoChart = makePieChart(report.situacoes || [], 'quantidade', false);
  const modeloChart = makeBarChart(report.modelos || [], 'quantidade', false);
  const motivoChart = makeBarChart(report.motivos || [], 'quantidade', false);
  const equipeChart = makeBarChart(report.equipes || [], 'registros', false);
  const cidadeChart = makePieChart(report.cidades || [], 'quantidade', false);
  const vendasChart = makeMoneyBarChart(report.vendasPorModelo || [], false);

  return (
    <article className="space-y-5 rounded-lg border border-line bg-white p-5 text-slate-900">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">RBT Lab</p>
        <h1 className="mt-1 text-2xl font-bold">Relatório do Laboratório</h1>
        <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
          <span>Período analisado: {formatDate(report.dataInicial)} a {formatDate(report.dataFinal)}</span>
          <span>Gerado em: {formatDateTime(report.geradoEm)}</span>
        </div>
      </header>

      {!hasData ? (
        <section className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
          Não houve processamento finalizado no período selecionado.
        </section>
      ) : (
        <>
          <section>
            <h2 className="text-lg font-bold">Resumo executivo</h2>
            <p className="mt-2 text-sm leading-6 text-slate-700">{report.insights?.executivo}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-500">
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1">
                Insights: {report.insights?.fonte || 'Regras automáticas'}
              </span>
              {report.insights?.aviso && (
                <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-amber-800">
                  {report.insights.aviso}
                </span>
              )}
            </div>
          </section>

          <section className="grid gap-3 md:grid-cols-3">
            <ReportMetric label="Total processado" value={formatNumber(resumo.totalEquipamentos)} detail={`${formatNumber(resumo.totalRegistros)} registro(s)`} />
            <ReportMetric label="Reaproveitados" value={formatNumber(resumo.totalReaproveitados)} detail={`${formatNumber(resumo.taxaReaproveitamento)}% do total`} />
            <ReportMetric label="Descartes" value={formatNumber(resumo.totalDescartes)} detail={`${formatNumber(resumo.taxaDescarte)}% do total`} />
            <ReportMetric label="RMA" value={formatNumber(resumo.totalRma)} detail={`${formatNumber(resumo.taxaRma)}% do total`} />
            <ReportMetric label="Vendas" value={formatNumber(resumo.totalVendas)} detail={formatCurrency(resumo.valorVendido)} />
            <ReportMetric label="Taxa de resolução" value={`${formatNumber(resumo.taxaResolucao)}%`} detail={`${formatNumber(resumo.caixaOsResolvidos)}/${formatNumber(resumo.totalCaixaOs)} elegíveis`} />
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <ReportChart title="Equipamentos por situação final">
              <Pie data={situacaoChart} options={pieOptions(false)} />
            </ReportChart>
            <ReportChart title="Modelos mais recebidos">
              <Bar data={modeloChart} options={barOptions('Quantidade', false)} />
            </ReportChart>
            <ReportChart title="Motivos mais recorrentes">
              <Bar data={motivoChart} options={barOptions('Quantidade', false)} />
            </ReportChart>
            <ReportChart title="Equipes com mais atendimentos">
              <Bar data={equipeChart} options={barOptions('Atendimentos', false)} />
            </ReportChart>
            <ReportChart title="Cidades com mais problemas">
              <Pie data={cidadeChart} options={pieOptions(false)} />
            </ReportChart>
            {(report.vendasPorModelo || []).length > 0 && (
              <ReportChart title="Vendas por modelo">
                <Bar data={vendasChart} options={barOptions('Valor vendido', false)} />
              </ReportChart>
            )}
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <ReportList title="Destaques" items={report.insights?.destaques || []} />
            <ReportList title="O que está bom" items={report.insights?.pontosPositivos || []} />
            <ReportList title="O que pode melhorar" items={report.insights?.oportunidades || []} />
          </section>
        </>
      )}
    </article>
  );
}

function ReportMetric({ label, value, detail }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-950">{value}</p>
      <p className="mt-1 text-xs text-slate-600">{detail}</p>
    </div>
  );
}

function ReportChart({ title, children }) {
  return (
    <section className="rounded-lg border border-slate-200 p-3">
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      <div className="mt-3 h-72">{children}</div>
    </section>
  );
}

function ReportList({ title, items }) {
  return (
    <section className="rounded-lg border border-slate-200 p-3">
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
      <ul className="mt-2 space-y-2 text-sm leading-5 text-slate-700">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}

function makeBarChart(rows, valueKey, isDark) {
  const palette = getChartPalette(isDark);

  return {
    labels: rows.map((item) => item.label),
    datasets: [
      {
        label: valueKey === 'registros' ? 'Registros' : 'Quantidade',
        data: rows.map((item) => item[valueKey] || 0),
        backgroundColor: rows.map((item, index) => palette[index % palette.length]),
        borderRadius: 4,
        maxBarThickness: 36
      }
    ]
  };
}

function applyModelChartAliases(rows, aliases) {
  return applyChartAliases(rows, aliases);
}

function applyChartAliases(rows, aliases) {
  return rows.map((row) => ({
    ...row,
    label: aliases[row.label]?.trim() || row.label,
    originalLabel: row.label
  }));
}

function mergeModelAliasRows(...groups) {
  const map = new Map();

  groups.flat().forEach((row) => {
    if (!row?.label || map.has(row.label)) return;
    map.set(row.label, row);
  });

  return [...map.values()];
}

function makeTeamBarChart(rows, valueKey, isDark, teamCityMap, cityColorMap) {
  const fallbackColors = getChartPalette(isDark);

  return {
    labels: rows.map((item) => item.label),
    datasets: [
      {
        label: valueKey === 'registros' ? 'Registros' : 'Quantidade',
        data: rows.map((item) => item[valueKey] || 0),
        backgroundColor: rows.map((item, index) => {
          const cidade = teamCityMap.get(normalizeChartKey(item.label));
          return cityColorMap.get(normalizeChartKey(cidade)) || fallbackColors[index % fallbackColors.length];
        }),
        borderRadius: 4,
        maxBarThickness: 36
      }
    ]
  };
}

function makePieChart(rows, valueKey, isDark, palette = getChartPalette(isDark)) {

  return {
    labels: rows.map((item) => item.label),
    datasets: [
      {
        label: 'Quantidade',
        data: rows.map((item) => item[valueKey] || 0),
        backgroundColor: rows.map((item, index) => getCityChartColor(item.label, index, isDark, palette)),
        borderColor: isDark ? '#121821' : '#ffffff',
        borderWidth: 2
      }
    ]
  };
}

function getChartPalette(isDark) {
  return isDark ? DARK_BAR_CHART_COLORS : BAR_CHART_COLORS;
}

function makeCityColorMap(cidades, isDark) {
  const palette = getCityTeamChartPalette(isDark);
  const map = new Map();

  cidades.forEach((cidade, index) => {
    map.set(normalizeChartKey(cidade.label), getCityChartColor(cidade.label, index, isDark, palette));
  });

  return map;
}

function getCityChartColor(city, index, isDark, palette = getChartPalette(isDark)) {
  return palette[index % palette.length];
}

function getCityTeamChartPalette(isDark) {
  return isDark ? DARK_CITY_TEAM_CHART_COLORS : CITY_TEAM_CHART_COLORS;
}

function getTeamChartType(value) {
  const normalized = normalizeChartKey(value);
  if (normalized.startsWith('suporte')) return 'SUPORTE';
  if (normalized.startsWith('equipe')) return 'EQUIPE';
  return null;
}

function makeTeamCityMap(rows) {
  const map = new Map();

  rows.forEach((row) => {
    const equipeKey = normalizeChartKey(row.equipe);
    const tipoKey = normalizeChartKey(formatTeamCityType(row.tipo));
    const digitsKey = onlyDigits(row.equipe);

    map.set(equipeKey, row.cidade);
    if (tipoKey && equipeKey) map.set(`${tipoKey} ${equipeKey}`, row.cidade);
    if (digitsKey && !map.has(digitsKey)) map.set(digitsKey, row.cidade);
  });

  return map;
}

function makeLineChart(rows, isDark) {
  return {
    labels: rows.map((item) => item.mes),
    datasets: [
      {
        label: 'Total',
        data: rows.map((item) => item.quantidade || 0),
        borderColor: isDark ? '#7eb6a1' : '#0f766e',
        backgroundColor: isDark ? '#7eb6a1' : '#0f766e',
        tension: 0.25
      },
      {
        label: 'Descarte',
        data: rows.map((item) => item.descartes || 0),
        borderColor: isDark ? '#c98989' : '#b91c1c',
        backgroundColor: isDark ? '#c98989' : '#b91c1c',
        tension: 0.25
      },
      {
        label: 'RMA',
        data: rows.map((item) => item.rma || 0),
        borderColor: isDark ? '#7aa2c7' : '#2563eb',
        backgroundColor: isDark ? '#7aa2c7' : '#2563eb',
        tension: 0.25
      },
      {
        label: 'Reaproveitado',
        data: rows.map((item) => item.reaproveitados || 0),
        borderColor: isDark ? '#c0a678' : '#d97706',
        backgroundColor: isDark ? '#c0a678' : '#d97706',
        tension: 0.25
      }
    ]
  };
}

function makeDailyEvolutionChart(rows, isDark) {
  const primaryColor = isDark ? '#8fb8dc' : '#1f4e79';

  return {
    labels: rows.map((item) => formatDayLabel(item.dia)),
    datasets: [
      {
        label: 'Equipamentos',
        data: rows.map((item) => item.quantidade || 0),
        borderColor: primaryColor,
        backgroundColor: primaryColor,
        tension: 0.25,
        pointRadius: 4,
        pointHoverRadius: 6
      }
    ]
  };
}

function formatMonthLabel(value) {
  const [year, month] = String(value || '').split('-').map(Number);
  if (!year || !month) return value;

  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));
}

function formatDayLabel(value) {
  const [year, month, day] = String(value || '').split('-').map(Number);
  if (!year || !month || !day) return value;

  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(new Date(year, month - 1, day));
}

function makeMetricEvolutionRows(rows) {
  return rows.map((row) => {
    const quantidade = Number(row.quantidade || 0);
    const reaproveitados = Number(row.reaproveitados || 0);
    const descartes = Number(row.descartes || 0);
    const rma = Number(row.rma || 0);

    return {
      ...row,
      quantidade,
      reaproveitados,
      descartes,
      rma,
      taxaReaproveitamento: quantidade > 0 ? Number(((reaproveitados * 100) / quantidade).toFixed(2)) : 0,
      taxaDescarte: quantidade > 0 ? Number(((descartes * 100) / quantidade).toFixed(2)) : 0,
      taxaRma: quantidade > 0 ? Number(((rma * 100) / quantidade).toFixed(2)) : 0
    };
  });
}

function filterMonthlyRowsByYear(rows, selectedYear) {
  const safeRows = Array.isArray(rows) ? rows : [];

  if (selectedYear) {
    return safeRows.filter((row) => String(row.mes || '').startsWith(`${selectedYear}-`));
  }

  return safeRows.slice(-12);
}

function getYearsFromMonthlyRows(rows) {
  return Array.from(
    new Set(
      (Array.isArray(rows) ? rows : [])
        .map((row) => String(row.mes || '').slice(0, 4))
        .filter((year) => /^\d{4}$/.test(year))
    )
  ).sort((a, b) => Number(b) - Number(a));
}

function makeMetricEvolutionChart(rows, config) {
  const { metricLabel, valueKey, rateKey, showPercent, isDark } = config;
  const primaryColor = isDark ? '#8fb8dc' : '#1f4e79';

  return {
    labels: rows.map((item) => item.mes),
    datasets: [
      {
        label: showPercent ? `${metricLabel} (%)` : metricLabel,
        data: rows.map((item) => showPercent ? item[rateKey] || 0 : item[valueKey] || 0),
        borderColor: primaryColor,
        backgroundColor: primaryColor,
        tension: 0.25,
        pointRadius: 4,
        pointHoverRadius: 6
      }
    ]
  };
}

function makeResolutionEvolutionChart(rows, isDark) {
  return {
    labels: rows.map((item) => item.mes),
    datasets: [
      {
        label: 'Taxa de resolução',
        data: rows.map((item) => item.taxaResolucao || 0),
        borderColor: isDark ? '#8fb8dc' : '#1f4e79',
        backgroundColor: isDark ? '#8fb8dc' : '#1f4e79',
        tension: 0.25,
        pointRadius: 4,
        pointHoverRadius: 6
      }
    ]
  };
}

function makeMoneyBarChart(rows, isDark) {
  const palette = getChartPalette(isDark);

  return {
    labels: rows.map((item) => item.label),
    datasets: [
      {
        label: 'Valor vendido',
        data: rows.map((item) => item.valorVendido || 0),
        backgroundColor: rows.map((item, index) => palette[index % palette.length]),
        borderRadius: 4,
        maxBarThickness: 36
      }
    ]
  };
}

function barOptions(label, isDark, onBarClick) {
  const textColor = isDark ? '#d6dee7' : '#1f2933';
  const gridColor = isDark ? '#253142' : '#e5e7eb';

  return {
    maintainAspectRatio: false,
    responsive: true,
    interaction: { mode: 'index', intersect: false },
    onClick(_event, elements) {
      const index = elements?.[0]?.index;
      if (Number.isInteger(index)) onBarClick?.(index);
    },
    onHover(event, elements) {
      if (event?.native?.target) {
        event.native.target.style.cursor = elements?.length && onBarClick ? 'pointer' : 'default';
      }
    },
    plugins: {
      legend: { display: false },
      tooltip: { mode: 'index', intersect: false }
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: { color: textColor, maxRotation: 35, minRotation: 0 }
      },
      y: {
        beginAtZero: true,
        grid: { color: gridColor },
        ticks: { color: textColor },
        title: { color: textColor, display: true, text: label }
      }
    }
  };
}

function lineOptions(isDark, onMonthClick) {
  const textColor = isDark ? '#d6dee7' : '#1f2933';
  const gridColor = isDark ? '#253142' : '#e5e7eb';

  return {
    maintainAspectRatio: false,
    responsive: true,
    interaction: { mode: 'index', intersect: false },
    onClick(_event, elements) {
      const index = elements?.[0]?.index;
      if (Number.isInteger(index)) onMonthClick?.(index);
    },
    onHover(event, elements) {
      if (event?.native?.target) {
        event.native.target.style.cursor = elements?.length ? 'pointer' : 'default';
      }
    },
    plugins: {
      legend: { labels: { color: textColor }, position: 'bottom' },
      tooltip: { mode: 'index', intersect: false }
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: { color: textColor }
      },
      y: {
        beginAtZero: true,
        grid: { color: gridColor },
        ticks: { color: textColor }
      }
    }
  };
}

function dailyEvolutionLineOptions(isDark) {
  const textColor = isDark ? '#d6dee7' : '#1f2933';
  const gridColor = isDark ? '#253142' : '#e5e7eb';

  return {
    maintainAspectRatio: false,
    responsive: true,
    plugins: {
      legend: { labels: { color: textColor }, position: 'bottom' },
      tooltip: {
        mode: 'index',
        intersect: false,
        callbacks: {
          label(context) {
            return `Equipamentos: ${formatNumber(context.parsed.y)}`;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: { color: textColor, maxRotation: 45, minRotation: 0 }
      },
      y: {
        beginAtZero: true,
        grid: { color: gridColor },
        ticks: { color: textColor },
        title: { color: textColor, display: true, text: 'Quantidade' }
      }
    }
  };
}

function resolutionLineOptions(isDark) {
  const textColor = isDark ? '#d6dee7' : '#1f2933';
  const gridColor = isDark ? '#253142' : '#e5e7eb';

  return {
    maintainAspectRatio: false,
    responsive: true,
    plugins: {
      legend: { labels: { color: textColor }, position: 'bottom' },
      tooltip: {
        callbacks: {
          label(context) {
            return `Taxa de resolução: ${formatNumber(context.parsed.y)}%`;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: { color: textColor }
      },
      y: {
        beginAtZero: true,
        max: 100,
        grid: { color: gridColor },
        ticks: {
          color: textColor,
          callback(value) {
            return `${value}%`;
          }
        }
      }
    }
  };
}

function metricEvolutionLineOptions(isDark, label, showPercent) {
  const textColor = isDark ? '#d6dee7' : '#1f2933';
  const gridColor = isDark ? '#253142' : '#e5e7eb';

  return {
    maintainAspectRatio: false,
    responsive: true,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { labels: { color: textColor }, position: 'bottom' },
      tooltip: {
        callbacks: {
          label(context) {
            const suffix = showPercent ? '%' : '';
            return `${context.dataset.label}: ${formatNumber(context.parsed.y)}${suffix}`;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: { color: textColor }
      },
      y: {
        beginAtZero: true,
        max: showPercent ? 100 : undefined,
        grid: { color: gridColor },
        ticks: {
          color: textColor,
          callback(value) {
            return showPercent ? `${value}%` : value;
          }
        },
        title: { color: textColor, display: true, text: label }
      }
    }
  };
}

function pieOptions(isDark, onSliceClick) {
  const textColor = isDark ? '#d6dee7' : '#1f2933';

  return {
    maintainAspectRatio: false,
    responsive: true,
    onClick(_event, elements) {
      const index = elements?.[0]?.index;
      if (Number.isInteger(index)) onSliceClick?.(index);
    },
    onHover(event, elements) {
      if (event?.native?.target) {
        event.native.target.style.cursor = elements?.length && onSliceClick ? 'pointer' : 'default';
      }
    },
    plugins: {
      legend: { labels: { color: textColor }, position: 'bottom' },
      tooltip: {
        callbacks: {
          label(context) {
            const label = context.label || '';
            const value = context.parsed || 0;
            return `${label}: ${formatNumber(value)}`;
          }
        }
      }
    }
  };
}

function compact(filters) {
  return Object.fromEntries(
    Object.entries(filters)
      .map(([key, value]) => [key, Array.isArray(value) ? value.join(',') : value])
      .filter(([, value]) => value !== '')
  );
}

function toSelectOptions(items) {
  return items.map((item) => ({
    value: typeof item === 'string' ? item : item.nome,
    label: typeof item === 'string' ? item : item.nome
  }));
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('pt-BR');
}

function formatCableSize(value) {
  return `${formatNumber(value)}M`;
}

function toTeamCityForm(row) {
  return {
    tipo: row?.tipo || 'EQUIPE',
    equipe: row?.equipe || '',
    cidade: row?.cidade || '',
    supervisor: row?.supervisor || ''
  };
}

function sortTeamCities(a, b) {
  return `${a.tipo} ${a.equipe} ${a.cidade}`.localeCompare(`${b.tipo} ${b.equipe} ${b.cidade}`, 'pt-BR');
}

function formatTeamCityType(value) {
  return value === 'SUPORTE' ? 'Suporte' : 'Equipe';
}

function getRecurringSerialSeverity(occurrences) {
  const total = Number(occurrences || 0);

  if (total >= 6) {
    return {
      label: 'Crítico',
      className: 'border-red-200 bg-red-50 text-red-800'
    };
  }

  if (total >= 4) {
    return {
      label: 'Recorrente',
      className: 'border-amber-200 bg-amber-50 text-amber-800'
    };
  }

  return {
    label: '',
    className: ''
  };
}

function joinLabels(values) {
  return Array.isArray(values) && values.length > 0 ? values.join(', ') : '-';
}

function labelSituacaoFinal(value) {
  return SITUACOES.find((item) => item.value === value)?.label || value || '-';
}

function formatCurrency(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function formatDate(value) {
  if (!value) return '-';
  return new Date(`${value}T12:00:00.000`).toLocaleDateString('pt-BR');
}

function formatDateOnly(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('pt-BR');
}

function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('pt-BR');
}

export default DashboardPage;
