import { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Save, Loader2, Search, Check, Minus, Shield, AlertTriangle, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { Permission, PermissionCategory } from '../api/client';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { UserExpirationField, datetimeLocalToIso, isoToDatetimeLocal } from '../components/UserExpirationField';
import { useToast } from '../contexts/ToastContext';

const GROUP_PERMISSION_TEMPLATES: Record<
  'student' | 'operator' | 'viewer',
  { label: string; description: string; permissions: Permission[] }
> = {
  student: {
    label: 'Student / Lab User',
    description: 'Upload files, create own projects, queue & print, view printers/camera, manage own archives',
    permissions: [
      'printers:read',
      'printers:control',
      'printers:files',
      'printers:ams_rfid',
      'printers:clear_plate',
      'archives:read_own',
      'archives:create',
      'archives:update_own',
      'archives:delete_own',
      'archives:reprint_own',
      'queue:read_own',
      'queue:create',
      'queue:update_own',
      'queue:delete_own',
      'queue:reorder',
      'library:read_own',
      'library:upload',
      'library:update_own',
      'library:delete_own',
      'makerworld:view',
      'makerworld:import',
      'orca_cloud:auth',
      'projects:read_own',
      'projects:create',
      'projects:update_own',
      'projects:delete_own',
      'filaments:read',
      'inventory:read',
      'inventory:view_assignments',
      'inventory:forecast_read',
      'camera:view',
      'maintenance:read',
      'kprofiles:read',
      'notifications:user_email',
      'ams_history:read',
      'printer_sensor_history:read',
      'stats:read',
      'cost_centers:read_own',
      'settings:read',
      'websocket:connect',
    ],
  },
  operator: {
    label: 'Operator (Full Lab Control)',
    description: 'Full printer, filament, inventory, smart plug, and pipeline control plus own jobs/files',
    permissions: [
      'printers:read',
      'printers:create',
      'printers:update',
      'printers:delete',
      'printers:control',
      'printers:files',
      'printers:ams_rfid',
      'printers:clear_plate',
      'archives:read_own',
      'archives:create',
      'archives:update_own',
      'archives:delete_own',
      'archives:reprint_own',
      'queue:read_own',
      'queue:create',
      'queue:update_own',
      'queue:delete_own',
      'queue:reorder',
      'library:read_own',
      'library:upload',
      'library:update_own',
      'library:delete_own',
      'makerworld:view',
      'makerworld:import',
      'orca_cloud:auth',
      'projects:read_own',
      'projects:create',
      'projects:update_own',
      'projects:delete_own',
      'filaments:read',
      'filaments:create',
      'filaments:update',
      'filaments:delete',
      'inventory:read',
      'inventory:create',
      'inventory:update',
      'inventory:delete',
      'inventory:view_assignments',
      'inventory:forecast_read',
      'inventory:forecast_write',
      'smart_plugs:read',
      'smart_plugs:create',
      'smart_plugs:update',
      'smart_plugs:delete',
      'smart_plugs:control',
      'camera:view',
      'maintenance:read',
      'maintenance:create',
      'maintenance:update',
      'maintenance:delete',
      'kprofiles:read',
      'kprofiles:create',
      'kprofiles:update',
      'kprofiles:delete',
      'notifications:read',
      'notifications:create',
      'notifications:update',
      'notifications:delete',
      'notifications:user_email',
      'notification_templates:read',
      'notification_templates:update',
      'external_links:read',
      'external_links:create',
      'external_links:update',
      'external_links:delete',
      'discovery:scan',
      'firmware:read',
      'ams_history:read',
      'printer_sensor_history:read',
      'stats:read',
      'system:read',
      'cost_centers:read_own',
      'settings:read',
      'pipelines:read',
      'pipelines:write',
      'pipelines:run',
      'websocket:connect',
    ],
  },
  viewer: {
    label: 'Viewer (Read-Only)',
    description: 'Read-only access to printers, own archives/queue/library/projects, filaments, and stats',
    permissions: [
      'printers:read',
      'archives:read_own',
      'queue:read_own',
      'library:read_own',
      'projects:read_own',
      'filaments:read',
      'inventory:read',
      'inventory:view_assignments',
      'inventory:forecast_read',
      'smart_plugs:read',
      'camera:view',
      'maintenance:read',
      'kprofiles:read',
      'notifications:read',
      'notification_templates:read',
      'external_links:read',
      'firmware:read',
      'ams_history:read',
      'printer_sensor_history:read',
      'stats:read',
      'system:read',
      'settings:read',
      'pipelines:read',
      'websocket:connect',
      'makerworld:view',
    ],
  },
};

export function GroupEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const { showToast } = useToast();
  const isEditing = Boolean(id);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [expiresAt, setExpiresAt] = useState('');
  const [maxDurationMin, setMaxDurationMin] = useState('');
  const [maxFilamentGrams, setMaxFilamentGrams] = useState('');
  const [maxActiveJobs, setMaxActiveJobs] = useState('');
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [requireProject, setRequireProject] = useState(!isEditing);
  const [allowedHoursStart, setAllowedHoursStart] = useState('');
  const [allowedHoursEnd, setAllowedHoursEnd] = useState('');
  const [search, setSearch] = useState('');
  const [initialized, setInitialized] = useState(false);

  const { data: groupData, isLoading: groupLoading } = useQuery({
    queryKey: ['group', id],
    queryFn: () => api.getGroup(Number(id)),
    enabled: isEditing,
  });

  const { data: permissionsData, isLoading: permissionsLoading } = useQuery({
    queryKey: ['permissions'],
    queryFn: () => api.getPermissions(),
  });

  const { data: existingGroups = [] } = useQuery({
    queryKey: ['groups'],
    queryFn: () => api.getGroups(),
  });

  // Pre-seed new groups with the Student / Lab User permission template so
  // admins don't have to manually check dozens of upload/queue/print boxes.
  useEffect(() => {
    if (!isEditing && permissionsData && !initialized) {
      const validSet = new Set(permissionsData.all_permissions);
      setPermissions(GROUP_PERMISSION_TEMPLATES.student.permissions.filter((p) => validSet.has(p)));
      setInitialized(true);
    }
  }, [isEditing, permissionsData, initialized]);

  const applyTemplate = (templateKey: keyof typeof GROUP_PERMISSION_TEMPLATES) => {
    if (!permissionsData) return;
    const validSet = new Set(permissionsData.all_permissions);
    const tpl = GROUP_PERMISSION_TEMPLATES[templateKey];
    setPermissions(tpl.permissions.filter((p) => validSet.has(p)));
    showToast(`Applied "${tpl.label}" permission template`, 'success');
  };

  const applyGroupClone = (sourceGroupId: number) => {
    const source = existingGroups.find((g) => g.id === sourceGroupId);
    if (!source) return;
    const validSet = new Set(permissionsData?.all_permissions ?? source.permissions);
    setPermissions(source.permissions.filter((p) => validSet.has(p)));
    showToast(`Copied permissions from "${source.name}"`, 'success');
  };

  // Initialize form from fetched group data (once)
  if (isEditing && groupData && !initialized) {
    setName(groupData.name);
    setDescription(groupData.description || '');
    setPermissions(groupData.permissions);
    setExpiresAt(isoToDatetimeLocal(groupData.expires_at));
    setMaxDurationMin(groupData.max_print_duration_minutes != null ? String(groupData.max_print_duration_minutes) : '');
    setMaxFilamentGrams(groupData.max_filament_grams_per_job != null ? String(groupData.max_filament_grams_per_job) : '');
    setMaxActiveJobs(groupData.max_active_queue_items != null ? String(groupData.max_active_queue_items) : '');
    setRequiresApproval(Boolean(groupData.requires_approval));
    setRequireProject(Boolean(groupData.require_project));
    setAllowedHoursStart(groupData.allowed_hours_start != null ? String(groupData.allowed_hours_start) : '');
    setAllowedHoursEnd(groupData.allowed_hours_end != null ? String(groupData.allowed_hours_end) : '');
    setInitialized(true);
  }

  const createMutation = useMutation({
    mutationFn: (data: { name: string; description?: string; permissions: Permission[]; expires_at?: string | null }) =>
      api.createGroup(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['group'] });
      showToast(t('groups.toast.created'));
      navigate('/settings?tab=users');
    },
    onError: (error: Error) => {
      showToast(error.message, 'error');
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: { name?: string; description?: string; permissions: Permission[]; expires_at?: string | null }) =>
      api.updateGroup(Number(id), data),
    onSuccess: (updatedGroup) => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      // Prime the single-group detail cache with the PATCH response body so
      // reopening the editor within the 60s default staleTime shows the
      // newly-saved permissions instead of the stale pre-update snapshot
      // (#1083). setQueryData alone is enough — we intentionally do NOT also
      // invalidate ['group', id] because that would trigger an immediate
      // background refetch that could race with / overwrite this primed value
      // in test environments where the GET handler is a static mock; in
      // production the server's GET would match this payload anyway.
      if (updatedGroup) {
        queryClient.setQueryData(['group', id], updatedGroup);
      }
      showToast(t('groups.toast.updated'));
      navigate('/settings?tab=users');
    },
    onError: (error: Error) => {
      showToast(error.message, 'error');
    },
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const handleSave = () => {
    if (!name.trim()) {
      showToast(t('groups.toast.enterGroupName'), 'error');
      return;
    }
    const quotaPayload = {
      max_print_duration_minutes: maxDurationMin.trim() ? Number(maxDurationMin) : null,
      max_filament_grams_per_job: maxFilamentGrams.trim() ? Number(maxFilamentGrams) : null,
      max_active_queue_items: maxActiveJobs.trim() ? Number(maxActiveJobs) : null,
      requires_approval: requiresApproval,
      require_project: requireProject,
      allowed_hours_start: allowedHoursStart.trim() ? Number(allowedHoursStart) : null,
      allowed_hours_end: allowedHoursEnd.trim() ? Number(allowedHoursEnd) : null,
    };
    if (isEditing) {
      updateMutation.mutate({
        name: name !== groupData?.name ? name : undefined,
        description,
        permissions: groupData?.is_system ? undefined as unknown as Permission[] : permissions,
        expires_at: groupData?.is_system ? undefined : datetimeLocalToIso(expiresAt),
        ...quotaPayload,
      });
    } else {
      createMutation.mutate({
        name,
        description: description || undefined,
        permissions,
        expires_at: datetimeLocalToIso(expiresAt) ?? undefined,
        ...quotaPayload,
      });
    }
  };

  const togglePermission = (perm: Permission) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const toggleCategoryPermissions = (category: PermissionCategory, checked: boolean) => {
    const categoryPerms = category.permissions.map((p) => p.value);
    setPermissions((prev) => {
      const otherPerms = prev.filter((p) => !categoryPerms.includes(p));
      return checked ? [...otherPerms, ...categoryPerms] : otherPerms;
    });
  };

  const isCategoryFullySelected = (category: PermissionCategory) =>
    category.permissions.every((p) => permissions.includes(p.value));

  const isCategoryPartiallySelected = (category: PermissionCategory) => {
    const count = category.permissions.filter((p) => permissions.includes(p.value)).length;
    return count > 0 && count < category.permissions.length;
  };

  const selectAll = () => {
    if (permissionsData) {
      setPermissions(permissionsData.all_permissions);
    }
  };

  const clearAll = () => {
    setPermissions([]);
  };

  const searchLower = search.toLowerCase();

  const filteredCategories = useMemo(() => {
    if (!permissionsData) return [];
    if (!searchLower) return permissionsData.categories;
    return permissionsData.categories
      .map((cat) => ({
        ...cat,
        permissions: cat.permissions.filter((p) =>
          p.label.toLowerCase().includes(searchLower)
        ),
      }))
      .filter((cat) => cat.permissions.length > 0);
  }, [permissionsData, searchLower]);

  const totalPermissions = permissionsData?.all_permissions.length ?? 0;

  if (groupLoading || permissionsLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-8 h-8 text-bambu-green animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/settings?tab=users')}
          className="p-2 rounded-lg hover:bg-bambu-dark-tertiary text-bambu-gray hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-xl font-bold text-white">
          {isEditing ? t('groups.editor.title') : t('groups.editor.createTitle')}
        </h1>
      </div>

      {/* System group warning */}
      {isEditing && groupData?.is_system && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-yellow-50 dark:bg-yellow-500/10 border border-yellow-300 dark:border-yellow-500/20 text-yellow-700 dark:text-yellow-400 text-sm">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {t('groups.form.systemGroupWarning')}
        </div>
      )}

      {/* Name + Description */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-white mb-2">{t('groups.form.groupName')}</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isEditing && groupData?.is_system}
            className="w-full px-4 py-3 bg-bambu-dark-secondary border border-bambu-dark-tertiary rounded-lg text-white placeholder-bambu-gray focus:outline-none focus:ring-2 focus:ring-bambu-green/50 focus:border-bambu-green transition-colors disabled:opacity-50"
            placeholder={t('groups.form.groupNamePlaceholder')}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-white mb-2">{t('groups.form.description')}</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-3 bg-bambu-dark-secondary border border-bambu-dark-tertiary rounded-lg text-white placeholder-bambu-gray focus:outline-none focus:ring-2 focus:ring-bambu-green/50 focus:border-bambu-green transition-colors"
            placeholder={t('groups.form.descriptionPlaceholder')}
          />
        </div>
      </div>

      {/* Cohort / Semester Group Expiration & Print Policies */}
      {!(isEditing && groupData?.name === 'Administrators') && (
        <Card className="p-4 space-y-4">
          {!(isEditing && groupData?.is_system) && (
            <UserExpirationField
              value={expiresAt}
              onChange={setExpiresAt}
            />
          )}
          <div className={!(isEditing && groupData?.is_system) ? "border-t border-bambu-dark-tertiary pt-4 space-y-3" : "space-y-3"}>
            <h3 className="text-sm font-medium text-white">
              Student Print Quotas, Project Requirement, Operating Hours & TA Review Gate
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-bambu-gray mb-1">
                  Max Print Duration (minutes)
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxDurationMin}
                  onChange={(e) => setMaxDurationMin(e.target.value)}
                  placeholder="Unlimited (e.g. 360 = 6h)"
                  className="w-full px-3 py-2 bg-bambu-dark-secondary border border-bambu-dark-tertiary rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-bambu-gray mb-1">
                  Max Filament per Job (grams)
                </label>
                <input
                  type="number"
                  min={1}
                  step="0.1"
                  value={maxFilamentGrams}
                  onChange={(e) => setMaxFilamentGrams(e.target.value)}
                  placeholder="Unlimited (e.g. 250)"
                  className="w-full px-3 py-2 bg-bambu-dark-secondary border border-bambu-dark-tertiary rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-bambu-gray mb-1">
                  Max Concurrent Active Queue Items
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxActiveJobs}
                  onChange={(e) => setMaxActiveJobs(e.target.value)}
                  placeholder="Unlimited (e.g. 2)"
                  className="w-full px-3 py-2 bg-bambu-dark-secondary border border-bambu-dark-tertiary rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-bambu-gray mb-1">
                  Allowed Window Start Hour (0–23 UTC)
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={allowedHoursStart}
                  onChange={(e) => setAllowedHoursStart(e.target.value)}
                  placeholder="Any (e.g. 8)"
                  className="w-full px-3 py-2 bg-bambu-dark-secondary border border-bambu-dark-tertiary rounded-lg text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-bambu-gray mb-1">
                  Allowed Window End Hour (0–23 UTC)
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={allowedHoursEnd}
                  onChange={(e) => setAllowedHoursEnd(e.target.value)}
                  placeholder="Any (e.g. 20)"
                  className="w-full px-3 py-2 bg-bambu-dark-secondary border border-bambu-dark-tertiary rounded-lg text-sm text-white"
                />
              </div>
              <div className="flex flex-col gap-2 pt-3">
                <label className="flex items-center gap-2 cursor-pointer text-sm text-white">
                  <input
                    type="checkbox"
                    checked={requireProject}
                    onChange={(e) => setRequireProject(e.target.checked)}
                    className="w-4 h-4 rounded border-bambu-gray text-bambu-green"
                  />
                  Require Project Association to Print
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm text-white">
                  <input
                    type="checkbox"
                    checked={requiresApproval}
                    onChange={(e) => setRequiresApproval(e.target.checked)}
                    className="w-4 h-4 rounded border-bambu-gray text-bambu-green"
                  />
                  Hold jobs for Lab TA Approval
                </label>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Permission Templates & Group Cloning */}
      {!groupData?.is_system && (
        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-bambu-green" />
              <span className="text-sm font-medium text-white">Permission Templates</span>
              <span className="text-xs text-bambu-gray">
                Seed permissions with one click, then customize individual checkboxes below
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {(Object.keys(GROUP_PERMISSION_TEMPLATES) as Array<keyof typeof GROUP_PERMISSION_TEMPLATES>).map((key) => {
              const tpl = GROUP_PERMISSION_TEMPLATES[key];
              return (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => applyTemplate(key)}
                  title={tpl.description}
                >
                  {tpl.label}
                </Button>
              );
            })}
            {existingGroups.length > 0 && (
              <select
                value=""
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val) applyGroupClone(val);
                }}
                aria-label="Copy permissions from existing group"
                className="bg-bambu-dark-secondary border border-bambu-dark-tertiary rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-bambu-green"
              >
                <option value="">Copy from existing group...</option>
                {existingGroups
                  .filter((g) => !isEditing || g.id !== Number(id))
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.permissions.length} perms)
                    </option>
                  ))}
              </select>
            )}
          </div>
        </Card>
      )}

      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <span className="text-sm text-bambu-gray">
            {t('groups.editor.permissionsSelected', { count: permissions.length })} / {totalPermissions}
          </span>
          <Button size="sm" variant="ghost" onClick={selectAll}>
            {t('groups.editor.selectAll')}
          </Button>
          <Button size="sm" variant="ghost" onClick={clearAll}>
            {t('groups.editor.clearAll')}
          </Button>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-bambu-gray" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('groups.editor.search')}
            className="pl-9 pr-4 py-2 text-sm bg-bambu-dark-secondary border border-bambu-dark-tertiary rounded-lg text-white placeholder-bambu-gray focus:outline-none focus:ring-2 focus:ring-bambu-green/50 focus:border-bambu-green transition-colors w-64"
          />
        </div>
      </div>

      {/* Permission grid */}
      {filteredCategories.length === 0 ? (
        <div className="text-center py-12 text-bambu-gray">
          {t('groups.editor.noResults')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCategories.map((category) => {
            // Use the full (unfiltered) category for selection logic
            const fullCategory = permissionsData!.categories.find((c) => c.name === category.name)!;
            const selectedCount = fullCategory.permissions.filter((p) => permissions.includes(p.value)).length;
            const totalCount = fullCategory.permissions.length;
            const fullySelected = isCategoryFullySelected(fullCategory);
            const partiallySelected = isCategoryPartiallySelected(fullCategory);

            return (
              <Card key={category.name}>
                <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-bambu-dark-secondary border-b border-bambu-dark-tertiary rounded-t-xl">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleCategoryPermissions(fullCategory, !fullySelected)}
                      className={`w-5 h-5 rounded border flex items-center justify-center transition-colors shrink-0 ${
                        fullySelected
                          ? 'bg-bambu-green border-bambu-green'
                          : partiallySelected
                          ? 'bg-bambu-green/50 border-bambu-green'
                          : 'border-bambu-gray hover:border-white'
                      }`}
                    >
                      {fullySelected && <Check className="w-3 h-3 text-white" />}
                      {partiallySelected && !fullySelected && <Minus className="w-3 h-3 text-white" />}
                    </button>
                    <Shield className="w-4 h-4 text-bambu-gray shrink-0" />
                    <span className="text-white font-medium text-sm">{category.name}</span>
                  </div>
                  <span className="text-xs text-bambu-gray tabular-nums">
                    {selectedCount}/{totalCount}
                  </span>
                </div>
                <div className="p-3 space-y-1">
                  {category.permissions.map((perm) => (
                    <label
                      key={perm.value}
                      className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-bambu-dark-secondary cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={permissions.includes(perm.value)}
                        onChange={() => togglePermission(perm.value)}
                        className="w-4 h-4 shrink-0 rounded border-bambu-gray text-bambu-green focus:ring-bambu-green focus:ring-offset-0 bg-bambu-dark-secondary"
                      />
                      <span className="flex flex-col">
                        <span className="text-sm text-bambu-gray">{perm.label}</span>
                        {perm.value === 'websocket:connect' && (
                          <span className="text-xs text-bambu-gray/60">
                            {t('groups.editor.websocketHint')}
                          </span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Spacer for fixed bottom bar */}
      <div className="h-16" />

      {/* Fixed bottom bar */}
      <div className="fixed bottom-0 left-0 right-0 z-20 px-6 py-3 bg-bambu-dark-secondary border-t border-bambu-dark-tertiary flex items-center justify-center gap-3">
        <Button variant="secondary" onClick={() => navigate('/settings?tab=users')}>
          {t('common.cancel')}
        </Button>
        <Button onClick={handleSave} disabled={isSaving || !name.trim()}>
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {t('common.saving')}
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              {t('common.save')}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
