import { ArrowLeft, LoaderCircle, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';

import ConfirmDeleteModal from '../components/ConfirmDeleteModal.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';
import {
  CheckboxField,
  SelectField,
  TextAreaField,
  TextField
} from '../components/FormFields.jsx';
import api, { getBackendMessage } from '../lib/api';
import { labelFrom, ORIGENS, SITUACOES, STATUS } from '../lib/constants';

function getTodayInputValue() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

const initialForm = {
  dataFinalizacao: getTodayInputValue(),
  modelo: '',
  quantidade: 1,
  origem: 'RECOLHIMENTO',
  numeroSerie: '',
  equipe: '',
  protocolo: '',
  cidade: '',
  status: 'RESET_LIMPEZA',
  situacaoFinal: 'REAPROVEITADO',
  motivo: '',
  valorVenda: '',
  compradorVenda: '',
  documentoCompradorVenda: '',
  vendaConfirmada: true,
  resolvido: '',
  observacoes: ''
};

function EquipmentFormPage({ mode }) {
  const isEdit = mode === 'edit';
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [backendError, setBackendError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingRecord, setLoadingRecord] = useState(isEdit);
  const [modelos, setModelos] = useState([]);
  const [loadingModelos, setLoadingModelos] = useState(false);
  const [creatingModelo, setCreatingModelo] = useState(false);
  const [showModeloOptions, setShowModeloOptions] = useState(false);
  const [motivos, setMotivos] = useState([]);
  const [loadingMotivos, setLoadingMotivos] = useState(false);
  const [creatingMotivo, setCreatingMotivo] = useState(false);
  const [showMotivoOptions, setShowMotivoOptions] = useState(false);
  const [equipesCidades, setEquipesCidades] = useState([]);
  const [serialWarning, setSerialWarning] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const numeroSerieRef = useRef(null);
  const serialWarningResolveRef = useRef(null);

  const isRmaOrDescarte = useMemo(
    () => form.situacaoFinal === 'RMA' || form.situacaoFinal === 'DESCARTE',
    [form.situacaoFinal]
  );
  const isVenda = form.situacaoFinal === 'VENDA';
  const isFinalizedDiscard = form.status === 'FINALIZADO' && form.situacaoFinal === 'DESCARTE';
  const isDiscardWithoutCity = form.situacaoFinal === 'DESCARTE' && !form.cidade.trim();
  const shouldAskResolvido = form.origem === 'CAIXA_OS' && !isVenda && !isFinalizedDiscard;

  function navigateToEquipmentList() {
    const { equipmentList, pending } = location.state || {};
    const state = {
      ...(equipmentList ? { equipmentList } : {}),
      ...(pending ? { pending } : {})
    };
    navigate('/equipamentos', Object.keys(state).length > 0 ? { state } : undefined);
  }
  useEffect(() => {
    if (isEdit) loadEquipamento();
  }, [id, isEdit]);

  useEffect(() => {
    loadEquipesCidades();
  }, []);

  useEffect(() => {
    if (!isEdit) {
      numeroSerieRef.current?.focus();
    }
  }, [isEdit]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      loadModelos(form.modelo);
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [form.modelo]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      loadMotivos(form.motivo);
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [form.motivo]);

  const modeloJaCadastrado = useMemo(
    () => modelos.some((modelo) => normalizeModelName(modelo.nome) === normalizeModelName(form.modelo)),
    [modelos, form.modelo]
  );

  const motivoJaCadastrado = useMemo(
    () => !form.motivo.trim() || motivos.some((motivo) => normalizeSearchName(motivo.nome) === normalizeSearchName(form.motivo)),
    [motivos, form.motivo]
  );

  async function loadEquipamento() {
    setLoadingRecord(true);
    setBackendError('');

    try {
      const { data } = await api.get(`/equipamentos/${id}`);
      setForm(toFormState(data));
    } catch (error) {
      setBackendError(getBackendMessage(error));
    } finally {
      setLoadingRecord(false);
    }
  }

  async function loadModelos(query = '') {
    setLoadingModelos(true);

    try {
      const { data } = await api.get('/modelos-equipamento', {
        params: {
          q: query || undefined,
          limit: 20
        }
      });
      setModelos(data);
    } catch (error) {
      setBackendError(getBackendMessage(error));
    } finally {
      setLoadingModelos(false);
    }
  }

  async function loadMotivos(query = '') {
    setLoadingMotivos(true);

    try {
      const { data } = await api.get('/motivos-equipamento', {
        params: {
          q: query || undefined,
          limit: 20
        }
      });
      setMotivos(data);
    } catch (error) {
      setBackendError(getBackendMessage(error));
    } finally {
      setLoadingMotivos(false);
    }
  }

  async function loadEquipesCidades() {
    try {
      const { data } = await api.get('/equipes-cidades');
      setEquipesCidades(Array.isArray(data) ? data : []);
    } catch (error) {
      setEquipesCidades([]);
    }
  }

  function updateField(field, value) {
    setBackendError('');
    setErrors((current) => ({ ...current, [field]: '' }));

    setForm((current) => {
      const fieldValue = field === 'numeroSerie' ? normalizeSerialNumberInput(value) : value;
      const next = { ...current, [field]: fieldValue };

      if (field === 'numeroSerie' && (!isEdit || shouldGroupSerialNumbers(next.situacaoFinal))) {
        const totalSerialNumbers = parseSerialNumbers(fieldValue).length;
        next.quantidade = totalSerialNumbers > 0 ? totalSerialNumbers : 1;
      }

      if (field === 'equipe') {
        const cidade = findCidadeByEquipe(value, equipesCidades);
        if (String(value || '').trim() === '') {
          next.cidade = '';
        } else if (cidade) {
          next.cidade = cidade;
        }
      }

      if (field === 'situacaoFinal') {
        if (value === 'DESCARTE' || value === 'RMA') {
          const totalSerialNumbers = parseSerialNumbers(next.numeroSerie).length;
          next.quantidade = !isEdit && totalSerialNumbers > 0 ? totalSerialNumbers : 1;
        }

        if (value === 'DESCARTE') {
          next.status = 'FINALIZADO';
        }

        if (value === 'RMA') {
          next.status = 'EM_TESTE';
        }

        if (value === 'VENDA') {
          next.motivo = '';
          next.equipe = '';
          next.protocolo = '';
          next.cidade = '';
          next.resolvido = '';
          next.vendaConfirmada = true;
        }
      }

      if (field === 'origem' && value === 'CAIXA_OS') {
        next.status = 'EM_TESTE';
      }

      if (field === 'origem' && value !== 'CAIXA_OS') {
        next.resolvido = '';
      }

      if (field === 'status' && value === 'FINALIZADO') {
        next.situacaoFinal = 'DESCARTE';
      }

      if (field === 'status' && value !== 'EM_TESTE') {
        next.resolvido = '';
      }

      if (next.origem === 'CAIXA_OS' && next.status === 'FINALIZADO' && next.situacaoFinal === 'DESCARTE') {
        next.resolvido = '';
      }

      return next;
    });
  }

  function handleSerialNumberKeyDown(event) {
    if (event.key !== 'Enter') return;

    event.preventDefault();

    const input = event.currentTarget;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const nextValue = `${input.value.slice(0, start)}\n${input.value.slice(end)}`;

    updateField('numeroSerie', nextValue);

    window.requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + 1, start + 1);
    });
  }

  async function handleSave(event) {
    event.preventDefault();
    await submit('save');
  }

  async function handleDelete() {
    setDeleteConfirmOpen(true);
  }

  async function confirmDelete() {
    setLoading(true);
    setBackendError('');

    try {
      await api.delete(`/equipamentos/${id}`);
      navigateToEquipmentList();
    } catch (error) {
      setBackendError(getBackendMessage(error));
    } finally {
      setLoading(false);
      setDeleteConfirmOpen(false);
    }
  }

  async function handleCreateModelo() {
    const nome = form.modelo.trim();

    if (!nome) {
      setErrors((current) => ({ ...current, modelo: 'Informe o nome do modelo.' }));
      return;
    }

    setCreatingModelo(true);
    setBackendError('');
    setErrors((current) => ({ ...current, modelo: '' }));

    try {
      const { data } = await api.post('/modelos-equipamento', { nome });
      setModelos((current) => [data, ...current.filter((modelo) => modelo.id !== data.id)]);
      updateField('modelo', data.nome);
      setShowModeloOptions(false);
    } catch (error) {
      setBackendError(getBackendMessage(error));
    } finally {
      setCreatingModelo(false);
    }
  }

  async function handleCreateMotivo() {
    const nome = form.motivo.trim();

    if (!nome) {
      setErrors((current) => ({ ...current, motivo: 'Informe o nome do motivo.' }));
      return;
    }

    setCreatingMotivo(true);
    setBackendError('');
    setErrors((current) => ({ ...current, motivo: '' }));

    try {
      const { data } = await api.post('/motivos-equipamento', { nome });
      setMotivos((current) => [data, ...current.filter((motivo) => motivo.id !== data.id)]);
      updateField('motivo', data.nome);
      setShowMotivoOptions(false);
    } catch (error) {
      setBackendError(getBackendMessage(error));
    } finally {
      setCreatingMotivo(false);
    }
  }

  async function submit(action) {
    const validation = validateForm(form, modelos, motivos, { isEdit });

    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setLoading(true);
    setBackendError('');

    try {
      const payload = toPayload(form);

      if (isEdit) {
        await api.patch(`/equipamentos/${id}`, payload);
      } else {
        const serialNumbers = parseSerialNumbers(form.numeroSerie);
        const shouldKeepSerialNumbersTogether = shouldGroupSerialNumbers(form.situacaoFinal);
        const confirmed = await confirmRepeatedSerialNumberProblems(serialNumbers, form.motivo);

        if (!confirmed) return;

        if (serialNumbers.length > 1 && !shouldKeepSerialNumbersTogether) {
          await Promise.all(serialNumbers.map((serialNumber) => (
            api.post('/equipamentos', {
              ...payload,
              numeroSerie: serialNumber,
              quantidade: 1
            })
          )));
        } else {
          await api.post('/equipamentos', payload);
        }
      }

      navigateToEquipmentList();
    } catch (error) {
      setBackendError(getBackendMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function confirmRepeatedSerialNumberProblems(serialNumbers, currentMotivo) {
    if (!String(currentMotivo || '').trim()) return true;

    const uniqueSerialNumbers = [...new Set(serialNumbers.map(normalizeSerialNumberForCompare).filter(Boolean))];
    if (uniqueSerialNumbers.length === 0) return true;

    const warnings = [];

    for (const normalizedSerialNumber of uniqueSerialNumbers) {
      const { data } = await api.get('/equipamentos', {
        params: {
          numeroSerie: normalizedSerialNumber,
          incluirInativos: 'true',
          limit: 100
        }
      });
      const problemRecords = (data.items || [])
        .filter((item) => normalizeSerialNumberForCompare(item.numeroSerie) === normalizedSerialNumber)
        .filter((item) => String(item.motivo || '').trim());

      if (problemRecords.length >= 3) {
        warnings.push({
          numeroSerie: normalizedSerialNumber,
          registros: problemRecords
        });
      }
    }

    if (warnings.length === 0) return true;

    return openSerialWarningModal(warnings);
  }

  function openSerialWarningModal(warnings) {
    setSerialWarning(warnings);

    return new Promise((resolve) => {
      serialWarningResolveRef.current = resolve;
    });
  }

  function resolveSerialWarning(confirmed) {
    if (serialWarningResolveRef.current) {
      serialWarningResolveRef.current(confirmed);
      serialWarningResolveRef.current = null;
    }

    setSerialWarning(null);
  }

  if (loadingRecord) {
    return <div className="rounded-lg border border-line bg-white p-6 text-sm">Carregando...</div>;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold">
            {isEdit ? 'Editar equipamento' : 'Cadastrar equipamento'}
          </h2>
        </div>
        <Link
          className="btn btn-secondary"
          to="/equipamentos"
          state={location.state?.equipmentList || location.state?.pending ? {
            ...(location.state.equipmentList ? { equipmentList: location.state.equipmentList } : {}),
            ...(location.state.pending ? { pending: location.state.pending } : {})
          } : undefined}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar
        </Link>
      </div>

      <form className="rounded-lg border border-line bg-white p-4" onSubmit={handleSave}>
        <ErrorAlert message={backendError} />

        {isDiscardWithoutCity && (
          <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
            Informe a cidade do descarte para melhorar os indicadores do Dashboard.
          </div>
        )}

        <div className="mt-3 grid gap-4 md:grid-cols-4">
          <TextField
            label="Data"
            type="date"
            value={form.dataFinalizacao}
            error={errors.dataFinalizacao}
            onChange={(event) => updateField('dataFinalizacao', event.target.value)}
          />
          <ModeloField
            value={form.modelo}
            error={errors.modelo}
            modelos={modelos}
            loading={loadingModelos}
            creating={creatingModelo}
            showOptions={showModeloOptions}
            canCreate={Boolean(form.modelo.trim()) && !modeloJaCadastrado}
            onFocus={() => setShowModeloOptions(true)}
            onBlur={() => window.setTimeout(() => setShowModeloOptions(false), 150)}
            onChange={(value) => {
              updateField('modelo', value);
              setShowModeloOptions(true);
            }}
            onSelect={(value) => {
              updateField('modelo', value);
              setShowModeloOptions(false);
            }}
            onCreate={handleCreateModelo}
          />
          <TextField
            label="Quantidade"
            type="number"
            min="1"
            value={form.quantidade}
            error={errors.quantidade}
            disabled={isRmaOrDescarte}
            placeholder="Digite a quantidade"
            onChange={(event) => updateField('quantidade', event.target.value === '' ? '' : Number(event.target.value))}
          />
          <SelectField
            label="Origem"
            value={form.origem}
            error={errors.origem}
            options={ORIGENS}
            onChange={(event) => updateField('origem', event.target.value)}
          />
          <SelectField
            label="Status"
            value={form.status}
            error={errors.status}
            options={STATUS}
            onChange={(event) => updateField('status', event.target.value)}
          />
          <SelectField
            label="Situação final"
            value={form.situacaoFinal}
            error={errors.situacaoFinal}
            options={SITUACOES}
            onChange={(event) => updateField('situacaoFinal', event.target.value)}
          />
          <div>
            <TextAreaField
              label="Número de série"
              rows="3"
              inputRef={!isEdit ? numeroSerieRef : undefined}
              value={form.numeroSerie}
              error={errors.numeroSerie}
              placeholder="Bipe um SN por linha"
              onChange={(event) => updateField('numeroSerie', event.target.value)}
              onKeyDown={handleSerialNumberKeyDown}
            />
          </div>
          {!isVenda && (
            <>
              <TextField
                label="Equipe"
                value={form.equipe}
                error={errors.equipe}
                placeholder="Digite a equipe"
                onChange={(event) => updateField('equipe', event.target.value)}
              />
              <TextField
                label="Protocolo"
                value={form.protocolo}
                error={errors.protocolo}
                placeholder="Digite o protocolo"
                onChange={(event) => updateField('protocolo', event.target.value)}
              />
              <TextField
                label="Cidade"
                value={form.cidade}
                error={errors.cidade}
                placeholder="Digite a cidade"
                onChange={(event) => updateField('cidade', event.target.value)}
              />
              <SearchCreateField
                label="Motivo"
                value={form.motivo}
                error={errors.motivo}
                items={motivos}
                loading={loadingMotivos}
                creating={creatingMotivo}
                showOptions={showMotivoOptions}
                canCreate={Boolean(form.motivo.trim()) && !motivoJaCadastrado}
                createTitle="Cadastrar motivo"
                emptyText="Nenhum motivo encontrado."
                placeholder="Digite o motivo"
                onFocus={() => setShowMotivoOptions(true)}
                onBlur={() => window.setTimeout(() => setShowMotivoOptions(false), 150)}
                onChange={(value) => {
                  updateField('motivo', value);
                  setShowMotivoOptions(true);
                }}
                onSelect={(value) => {
                  updateField('motivo', value);
                  setShowMotivoOptions(false);
                }}
                onCreate={handleCreateMotivo}
              />
            </>
          )}
          {isVenda && (
            <>
              <TextField
                label="Valor unitário"
                type="number"
                min="0"
                step="0.01"
                value={form.valorVenda}
                error={errors.valorVenda}
                placeholder="Digite o valor unitário"
                onChange={(event) => updateField('valorVenda', event.target.value)}
              />
              <TextField
                label="Comprador"
                value={form.compradorVenda}
                error={errors.compradorVenda}
                placeholder="Digite o comprador"
                onChange={(event) => updateField('compradorVenda', event.target.value)}
              />
              <TextField
                label="CPF/CNPJ"
                value={form.documentoCompradorVenda}
                error={errors.documentoCompradorVenda}
                placeholder="Digite o CPF/CNPJ"
                onChange={(event) => updateField('documentoCompradorVenda', event.target.value)}
              />
              <div className="flex items-end pb-1">
                <CheckboxField
                  label="Venda confirmada"
                  checked={form.vendaConfirmada === true}
                  onChange={(checked) => updateField('vendaConfirmada', checked)}
                />
              </div>
            </>
          )}
          {shouldAskResolvido && (
            <div>
              <span className="label">Resolvido</span>
              <div className="grid grid-cols-2 gap-2">
                <CheckboxField
                  label="Sim"
                  checked={form.resolvido === true}
                  onChange={() => updateField('resolvido', true)}
                />
                <CheckboxField
                  label="Não"
                  checked={form.resolvido === false}
                  onChange={() => updateField('resolvido', false)}
                />
              </div>
              {errors.resolvido && (
                <span className="mt-1 block text-xs font-medium text-red-700">
                  {errors.resolvido}
                </span>
              )}
            </div>
          )}
          <div className="md:col-span-4">
            <TextAreaField
              label="OBSERVAÇÕES"
              value={form.observacoes}
              error={errors.observacoes}
              placeholder="Digite as observações"
              onChange={(event) => updateField('observacoes', event.target.value)}
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {isEdit && (
            <button
              className="btn btn-danger mr-auto"
              type="button"
              onClick={handleDelete}
              disabled={loading}
            >
              <Trash2 size={16} aria-hidden="true" />
              Excluir
            </button>
          )}

          <button className="btn btn-primary" type="submit" disabled={loading}>
            {loading ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
            Salvar
          </button>
        </div>
      </form>

      {serialWarning && (
        <SerialNumberWarningModal
          warnings={serialWarning}
          onCancel={() => resolveSerialWarning(false)}
          onConfirm={() => resolveSerialWarning(true)}
        />
      )}

      {deleteConfirmOpen && (
        <ConfirmDeleteModal
          title="Excluir equipamento"
          message="Tem certeza que deseja excluir este equipamento?"
          itemName={form.modelo}
          confirmLabel="Excluir equipamento"
          loading={loading}
          onCancel={() => setDeleteConfirmOpen(false)}
          onConfirm={confirmDelete}
        />
      )}
    </section>
  );
}

function ModeloField({
  value,
  error,
  modelos,
  loading,
  creating,
  showOptions,
  canCreate,
  onFocus,
  onBlur,
  onChange,
  onSelect,
  onCreate
}) {
  return (
    <SearchCreateField
      label="Modelo"
      value={value}
      error={error}
      items={modelos}
      loading={loading}
      creating={creating}
      showOptions={showOptions}
      canCreate={canCreate}
      createTitle="Cadastrar modelo"
      emptyText="Nenhum modelo encontrado."
      placeholder="Digite o modelo"
      onFocus={onFocus}
      onBlur={onBlur}
      onChange={onChange}
      onSelect={onSelect}
      onCreate={onCreate}
    />
  );
}

function SearchCreateField({
  label,
  value,
  error,
  items,
  loading,
  creating,
  showOptions,
  canCreate,
  createTitle,
  emptyText,
  placeholder = 'Digite para buscar',
  onFocus,
  onBlur,
  onChange,
  onSelect,
  onCreate
}) {
  return (
    <div className="relative md:col-span-1">
      <span className="label">{label}</span>
      <div className="flex gap-2">
        <input
          className={`field ${error ? 'border-red-400' : ''}`}
          value={value}
          autoComplete="off"
          onFocus={onFocus}
          onBlur={onBlur}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
        />
        <button
          className="btn btn-secondary h-10 w-10 px-0"
          type="button"
          disabled={!canCreate || creating}
          onMouseDown={(event) => event.preventDefault()}
          onClick={onCreate}
          title={createTitle}
          aria-label={createTitle}
        >
          {creating ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
        </button>
      </div>
      {error && <span className="mt-1 block text-xs font-medium text-red-700">{error}</span>}

      {showOptions && (
        <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-line bg-white py-1 shadow-lg">
          {loading && (
            <div className="px-3 py-2 text-sm text-slate-500">Buscando...</div>
          )}

          {!loading && items.length === 0 && (
            <div className="px-3 py-2 text-sm text-slate-500">{emptyText}</div>
          )}

          {!loading && items.map((item) => (
            <button
              key={item.id}
              className="block w-full px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-panel"
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onSelect(item.nome)}
            >
              {item.nome}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SerialNumberWarningModal({ warnings, onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-slate-950/60 p-4">
      <div className="w-full max-w-4xl overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="border-b border-line px-4 py-4">
          <h3 className="text-lg font-bold text-ink">SN com problemas recorrentes</h3>
          <p className="mt-1 text-sm text-slate-500">
            Este número de série já possui 3 ou mais registros com problema. Revise o histórico antes de cadastrar novamente.
          </p>
        </div>

        <div className="max-h-[65vh] space-y-4 overflow-auto p-4">
          {warnings.map((warning) => (
            <section key={warning.numeroSerie} className="rounded-lg border border-line bg-panel p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-ink">SN: {warning.numeroSerie}</h4>
                <span className="rounded-md bg-white px-2 py-1 text-xs font-bold text-slate-600">
                  {warning.registros.length} registros com problema
                </span>
              </div>

              <div className="mt-3 overflow-hidden rounded-lg border border-line bg-white">
                <div className="max-h-72 overflow-auto">
                  <table className="min-w-full divide-y divide-line text-sm">
                    <thead className="sticky top-0 z-10 bg-panel shadow-sm">
                      <tr>
                        <th className="bg-panel px-3 py-2 text-left font-bold">Data</th>
                        <th className="bg-panel px-3 py-2 text-left font-bold">Modelo</th>
                        <th className="bg-panel px-3 py-2 text-left font-bold">Situação</th>
                        <th className="bg-panel px-3 py-2 text-left font-bold">Motivo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {warning.registros.map((registro) => (
                        <tr key={registro.id}>
                          <td className="px-3 py-2 text-slate-600">{formatDateForWarning(registro.dataFinalizacao || registro.criadoEm)}</td>
                          <td className="px-3 py-2 font-semibold text-slate-700">{registro.modelo || 'Modelo não informado'}</td>
                          <td className="px-3 py-2 text-slate-600">{labelFrom(SITUACOES, registro.situacaoFinal)}</td>
                          <td className="px-3 py-2 text-slate-600">{registro.motivo || 'Motivo não informado'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3">
          <button className="btn btn-secondary" type="button" onClick={onCancel}>
            Cancelar cadastro
          </button>
          <button className="btn btn-primary" type="button" onClick={onConfirm}>
            Cadastrar mesmo assim
          </button>
        </div>
      </div>
    </div>
  );
}

function validateForm(form, modelos = [], motivos = [], options = {}) {
  const errors = {};
  const isEdit = Boolean(options.isEdit);
  const isRmaOrDescarte = form.situacaoFinal === 'RMA' || form.situacaoFinal === 'DESCARTE';
  const allowsGroupedSerialNumbers = shouldGroupSerialNumbers(form.situacaoFinal);
  const modeloCadastrado = modelos.some((modelo) => normalizeModelName(modelo.nome) === normalizeModelName(form.modelo));
  const motivoCadastrado = !form.motivo.trim() || motivos.some((motivo) => normalizeSearchName(motivo.nome) === normalizeSearchName(form.motivo));
  const serialNumbers = parseSerialNumbers(form.numeroSerie);

  if (!form.modelo.trim()) errors.modelo = 'Informe o modelo.';
  if (form.modelo.trim() && !modeloCadastrado) {
    errors.modelo = 'Selecione um modelo cadastrado ou cadastre este modelo antes de salvar.';
  }
  if (form.motivo.trim() && !motivoCadastrado) {
    errors.motivo = 'Selecione um motivo cadastrado ou cadastre este motivo antes de salvar.';
  }
  if (!Number.isInteger(Number(form.quantidade)) || Number(form.quantidade) <= 0) {
    errors.quantidade = 'Informe uma quantidade válida.';
  }
  if (!form.origem) errors.origem = 'Selecione a origem.';
  if (!form.status) errors.status = 'Selecione o status.';
  if (!form.situacaoFinal) errors.situacaoFinal = 'Selecione a situação final.';

  if (isEdit && !allowsGroupedSerialNumbers && serialNumbers.length > 1) {
    errors.numeroSerie = 'Na edição, informe apenas um SN. Para cadastrar vários SNs, use a tela de novo equipamento.';
  } else if (serialNumbers.some((serialNumber) => serialNumber.length > 120)) {
    errors.numeroSerie = 'Cada SN deve ter no máximo 120 caracteres.';
  } else if (isEdit && !allowsGroupedSerialNumbers && form.numeroSerie.trim().length > 120) {
    errors.numeroSerie = 'SN deve ter no máximo 120 caracteres.';
  }

  if (isRmaOrDescarte) {
    if (isEdit && Number(form.quantidade) !== 1) errors.quantidade = 'QTD deve ser 1.';
    if (!isEdit && serialNumbers.length <= 1 && Number(form.quantidade) !== 1) errors.quantidade = 'QTD deve ser 1.';
    if (!form.motivo.trim()) errors.motivo = 'Motivo obrigatório para RMA ou Descarte.';
  }

  if (form.valorVenda !== '' && (!Number.isFinite(Number(form.valorVenda)) || Number(form.valorVenda) < 0)) {
    errors.valorVenda = 'Informe um valor de venda válido.';
  }

  if (form.compradorVenda.trim().length > 160) {
    errors.compradorVenda = 'Comprador deve ter no máximo 160 caracteres.';
  }

  if (form.documentoCompradorVenda.trim()) {
    const digits = form.documentoCompradorVenda.replace(/\D/g, '');

    if (![11, 14].includes(digits.length)) {
      errors.documentoCompradorVenda = 'CPF/CNPJ deve ter 11 ou 14 dígitos.';
    }
  }

  return errors;
}

function toPayload(form) {
  const isVenda = form.situacaoFinal === 'VENDA';
  const shouldSendResolvido = form.origem === 'CAIXA_OS' && !isVenda && !(form.status === 'FINALIZADO' && form.situacaoFinal === 'DESCARTE');

  const payload = {
    modelo: form.modelo.trim(),
    dataFinalizacao: emptyToNull(form.dataFinalizacao),
    quantidade: Number(form.quantidade),
    origem: form.origem,
    numeroSerie: emptyToNull(form.numeroSerie),
    equipe: isVenda ? null : emptyToNull(form.equipe),
    protocolo: isVenda ? null : emptyToNull(form.protocolo),
    cidade: isVenda ? null : emptyToNull(form.cidade),
    status: form.status,
    situacaoFinal: form.situacaoFinal,
    motivo: isVenda ? null : emptyToNull(form.motivo),
    valorVenda: emptyToNull(form.valorVenda),
    compradorVenda: isVenda ? emptyToNull(form.compradorVenda) : null,
    documentoCompradorVenda: isVenda ? normalizeCpfCnpjOrNull(form.documentoCompradorVenda) : null,
    vendaConfirmada: isVenda ? Boolean(form.vendaConfirmada) : true,
    resolvido: shouldSendResolvido ? form.resolvido : null,
    observacoes: emptyToNull(form.observacoes)
  };

  return payload;
}

function toFormState(data) {
  return {
    ...initialForm,
    ...data,
    dataFinalizacao: toDateInputValue(data.dataFinalizacao),
    numeroSerie: data.numeroSerie || '',
    equipe: data.equipe || '',
    protocolo: data.protocolo || '',
    cidade: data.cidade || '',
    motivo: data.motivo || '',
    valorVenda: data.valorVenda || '',
    compradorVenda: data.compradorVenda || '',
    documentoCompradorVenda: data.documentoCompradorVenda || '',
    vendaConfirmada: data.vendaConfirmada ?? true,
    resolvido: data.resolvido ?? '',
    observacoes: data.observacoes || ''
  };
}

function emptyToNull(value) {
  const normalized = String(value || '').trim();
  return normalized ? normalized : null;
}

function parseSerialNumbers(value) {
  return String(value || '')
    .split(/[\r\n,;\t ]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function shouldGroupSerialNumbers(situacaoFinal) {
  return situacaoFinal === 'REAPROVEITADO' || situacaoFinal === 'VENDA';
}

function normalizeSerialNumberInput(value) {
  const raw = String(value || '');
  const serialNumbers = parseSerialNumbers(raw);
  const hasTrailingLineBreak = /[\r\n]$/.test(raw);

  if (serialNumbers.length <= 1) return raw;

  return `${serialNumbers.join('\n')}${hasTrailingLineBreak ? '\n' : ''}`;
}

function normalizeSerialNumberForCompare(value) {
  return String(value || '').trim().toUpperCase();
}

function formatDateForWarning(value) {
  if (!value) return 'Data não informada';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Data não informada';

  return date.toLocaleDateString('pt-BR');
}

function normalizeCpfCnpjOrNull(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits || null;
}

function toDateInputValue(value) {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

function normalizeModelName(value) {
  return normalizeSearchName(value);
}

function normalizeSearchName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function findCidadeByEquipe(value, rows) {
  const equipe = normalizeSearchName(value);
  const equipeDigits = onlyDigits(value);
  const requestedType = detectTeamCityType(value);

  if (!equipe && !equipeDigits) return '';

  const matches = rows.filter((row) => {
    const rowEquipe = normalizeSearchName(row.equipe);
    const rowDigits = onlyDigits(row.equipe);

    return rowEquipe === equipe || (equipeDigits && rowDigits === equipeDigits);
  });

  const match = requestedType
    ? matches.find((row) => row.tipo === requestedType)
    : matches.find((row) => row.tipo === 'EQUIPE') || matches[0];

  return match?.cidade || '';
}

function detectTeamCityType(value) {
  const normalized = normalizeSearchName(value);

  if (normalized.includes('suporte')) return 'SUPORTE';
  if (normalized.includes('equipe')) return 'EQUIPE';
  return '';
}

export default EquipmentFormPage;
