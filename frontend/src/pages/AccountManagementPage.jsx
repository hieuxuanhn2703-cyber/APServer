import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { WorkerFormShell, FormErrorSummary, FormSuccessCard } from '../components/worker';
import { getUsers, createUser, updateUser, deleteUser } from '../api/working';
import './AdminPages.css';

const ROLE_OPTIONS = [
  { value: 'BASIC', label: 'Sản xuất' },
  { value: 'HOAN_THIEN', label: 'Hoàn thiện' },
  { value: 'KCS', label: 'KCS' },
  { value: 'NHA_CAT', label: 'Nhà cắt' },
  { value: 'KHO', label: 'Kho' },
  { value: 'KE_TOAN', label: 'Kế toán' },
  { value: 'QUAN_LY', label: 'Quản lý' },
  { value: 'PREMIUM', label: 'Cao cấp (Admin)' },
];

export function AccountManagementPage() {
  const [users, setUsers] = useState([]);
  const [roleDrafts, setRoleDrafts] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const busyRef = useRef(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Create user modal
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    account: '',
    password: '',
    role: 'BASIC',
    is_approved: true,
  });
  const [createError, setCreateError] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const isCreatingRef = useRef(false);

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const isDeletingRef = useRef(false);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await getUsers();
      const safeList = Array.isArray(list) ? list : [];
      setUsers(safeList);
      const drafts = {};
      safeList.forEach((u) => {
        drafts[u.id] = u.role;
      });
      setRoleDrafts(drafts);
    } catch (err) {
      setError(err?.data?.error || err?.message || 'Không thể tải danh sách tài khoản.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (q) {
        const matchName = (u.name || '').toLowerCase().includes(q);
        const matchAccount = (u.account || '').toLowerCase().includes(q);
        if (!matchName && !matchAccount) return false;
      }
      return true;
    });
  }, [users, searchTerm, roleFilter]);

  const handleSaveRole = async (userRow) => {
    if (busyRef.current || busyId !== null) return;
    const nextRole = roleDrafts[userRow.id] || userRow.role;
    busyRef.current = true;
    setBusyId(userRow.id);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await updateUser(userRow.id, { role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === userRow.id ? { ...u, ...updated } : u)));
      setSuccessMsg(`Đã cập nhật quyền hạn cho ${userRow.name} (${userRow.account}).`);
    } catch (err) {
      setError(err?.data?.role?.[0] || err?.data?.error || err?.message || 'Không thể cập nhật quyền hạn.');
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  };

  const handleToggleApprove = async (userRow) => {
    if (busyRef.current || busyId !== null) return;
    const nextApproved = !userRow.is_approved;
    busyRef.current = true;
    setBusyId(userRow.id);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await updateUser(userRow.id, { is_approved: nextApproved });
      setUsers((prev) => prev.map((u) => (u.id === userRow.id ? { ...u, ...updated } : u)));
      setSuccessMsg(
        nextApproved
          ? `Đã phê duyệt tài khoản ${userRow.account}.`
          : `Đã khóa tài khoản ${userRow.account}.`
      );
    } catch (err) {
      setError(err?.data?.error || err?.message || 'Không thể cập nhật trạng thái tài khoản.');
    } finally {
      busyRef.current = false;
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeletingRef.current || isDeleting) return;
    isDeletingRef.current = true;
    setIsDeleting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await deleteUser(deleteTarget.id);
      setSuccessMsg(`Đã xóa tài khoản ${deleteTarget.account}.`);
      setDeleteTarget(null);
      await fetchUsers();
    } catch (err) {
      setError(err?.data?.error || err?.data?.detail || err?.message || 'Không thể xóa tài khoản.');
      setDeleteTarget(null);
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (isCreatingRef.current || isCreating) return;
    if (!createForm.name.trim() || !createForm.account.trim() || !createForm.password) {
      setCreateError('Vui lòng nhập đầy đủ Họ tên, Tài khoản và Mật khẩu.');
      return;
    }

    isCreatingRef.current = true;
    setIsCreating(true);
    setCreateError(null);
    setSuccessMsg(null);

    try {
      await createUser({
        name: createForm.name.trim(),
        account: createForm.account.trim(),
        password: createForm.password,
        role: createForm.role,
        is_approved: createForm.is_approved,
      });
      setShowCreate(false);
      setCreateForm({ name: '', account: '', password: '', role: 'BASIC', is_approved: true });
      setSuccessMsg(`Đã tạo tài khoản ${createForm.account.trim()} thành công.`);
      await fetchUsers();
    } catch (err) {
      const msg =
        err?.data?.account?.[0] ||
        err?.data?.password?.[0] ||
        err?.data?.error ||
        err?.message ||
        'Không thể tạo tài khoản mới.';
      setCreateError(msg);
    } finally {
      isCreatingRef.current = false;
      setIsCreating(false);
    }
  };

  return (
    <div className="adm-container">
      <WorkerFormShell
        title="Quản Lý Tài Khoản Hệ Thống"
        subtitle="Phân quyền, phê duyệt và quản trị tài khoản người dùng (Chỉ Quản trị viên)"
        icon={
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
            <circle cx="9" cy="7" r="4"></circle>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
          </svg>
        }
      >
        {successMsg && (
          <FormSuccessCard
            message={successMsg}
            onContinue={() => setSuccessMsg(null)}
            continueLabel="Đóng thông báo"
          />
        )}

        <FormErrorSummary error={error} fieldErrors={{}} onDismiss={() => setError(null)} />

        <div className="adm-toolbar">
          <div className="adm-toolbar-filters">
            <input
              type="text"
              className="adm-search-input"
              placeholder="Tìm theo họ tên hoặc tài khoản..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <select
              className="entry-select"
              style={{ width: '180px' }}
              aria-label="Lọc theo quyền hạn"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">-- Tất cả quyền --</option>
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="adm-btn-primary"
            onClick={() => {
              setShowCreate(true);
              setCreateError(null);
            }}
          >
            + Tạo Tài Khoản Mới
          </button>
        </div>

        {isLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>
            Đang tải danh sách tài khoản...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', background: '#f8fafc', borderRadius: '10px' }}>
            Không tìm thấy tài khoản nào phù hợp.
          </div>
        ) : (
          <>
            <div className="adm-desktop-table">
              <div className="adm-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Họ tên</th>
                      <th>Tài khoản</th>
                      <th>Quyền hạn</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => {
                      const isRowBusy = busyId === u.id;
                      return (
                        <tr key={u.id}>
                          <td style={{ color: '#64748b', fontWeight: 600 }}>{u.id}</td>
                          <td style={{ fontWeight: 600 }}>{u.name}</td>
                          <td style={{ color: '#475569' }}>{u.account}</td>
                          <td>
                            <div className="adm-role-group">
                              <select
                                className="adm-role-select"
                                aria-label={`Quyền của ${u.account}`}
                                value={roleDrafts[u.id] || u.role}
                                onChange={(e) =>
                                  setRoleDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                                }
                                disabled={isRowBusy}
                              >
                                {ROLE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className="adm-btn-sm"
                                onClick={() => handleSaveRole(u)}
                                disabled={isRowBusy}
                              >
                                Lưu
                              </button>
                            </div>
                          </td>
                          <td>
                            {u.is_approved ? (
                              <span className="adm-status-badge adm-status-approved">Đã duyệt</span>
                            ) : (
                              <span className="adm-status-badge adm-status-pending">Chờ duyệt</span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                type="button"
                                className={`adm-btn-sm ${u.is_approved ? 'danger' : 'success'}`}
                                onClick={() => handleToggleApprove(u)}
                                disabled={isRowBusy}
                              >
                                {u.is_approved ? 'Khóa TK' : 'Phê duyệt'}
                              </button>
                              <button
                                type="button"
                                className="adm-btn-sm danger"
                                onClick={() => setDeleteTarget(u)}
                                disabled={isRowBusy}
                              >
                                Xóa
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="adm-mobile-cards">
              {filteredUsers.map((u) => {
                const isRowBusy = busyId === u.id;
                return (
                  <div key={u.id} className="adm-mobile-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          {u.name} (#{u.id})
                        </div>
                        <div style={{ fontSize: '0.84rem', color: '#475569' }}>{u.account}</div>
                      </div>
                      {u.is_approved ? (
                        <span className="adm-status-badge adm-status-approved">Đã duyệt</span>
                      ) : (
                        <span className="adm-status-badge adm-status-pending">Chờ duyệt</span>
                      )}
                    </div>

                    <div className="adm-role-group" style={{ width: '100%' }}>
                      <select
                        className="adm-role-select"
                        style={{ flex: 1 }}
                        value={roleDrafts[u.id] || u.role}
                        onChange={(e) =>
                          setRoleDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                        }
                        disabled={isRowBusy}
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="adm-btn-sm"
                        onClick={() => handleSaveRole(u)}
                        disabled={isRowBusy}
                      >
                        Lưu
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className={`adm-btn-sm ${u.is_approved ? 'danger' : 'success'}`}
                        onClick={() => handleToggleApprove(u)}
                        disabled={isRowBusy}
                      >
                        {u.is_approved ? 'Khóa TK' : 'Phê duyệt'}
                      </button>
                      <button
                        type="button"
                        className="adm-btn-sm danger"
                        onClick={() => setDeleteTarget(u)}
                        disabled={isRowBusy}
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </WorkerFormShell>

      {showCreate && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isCreatingRef.current) setShowCreate(false);
          }}
        >
          <div className="adm-modal-card">
            <h3 style={{ margin: '0 0 12px 0', fontSize: '1.08rem', color: '#0f172a' }}>
              Tạo Tài Khoản Mới
            </h3>
            {createError && (
              <div className="entry-error-card" role="alert" style={{ marginBottom: '12px', padding: '10px 12px' }}>
                <span>{createError}</span>
              </div>
            )}
            <form onSubmit={handleCreateUser} noValidate>
              <div className="entry-form-group" style={{ marginBottom: '10px' }}>
                <label className="entry-label">Họ tên *</label>
                <input
                  type="text"
                  className="entry-input"
                  value={createForm.name}
                  onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
                  disabled={isCreating}
                />
              </div>
              <div className="entry-form-group" style={{ marginBottom: '10px' }}>
                <label className="entry-label">Tài khoản *</label>
                <input
                  type="text"
                  className="entry-input"
                  value={createForm.account}
                  onChange={(e) => setCreateForm((p) => ({ ...p, account: e.target.value }))}
                  disabled={isCreating}
                />
              </div>
              <div className="entry-form-group" style={{ marginBottom: '10px' }}>
                <label className="entry-label">Mật khẩu *</label>
                <input
                  type="password"
                  className="entry-input"
                  value={createForm.password}
                  onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                  disabled={isCreating}
                />
              </div>
              <div className="entry-form-group" style={{ marginBottom: '12px' }}>
                <label className="entry-label">Quyền hạn</label>
                <select
                  className="entry-select"
                  value={createForm.role}
                  onChange={(e) => setCreateForm((p) => ({ ...p, role: e.target.value }))}
                  disabled={isCreating}
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={createForm.is_approved}
                  onChange={(e) => setCreateForm((p) => ({ ...p, is_approved: e.target.checked }))}
                  disabled={isCreating}
                />
                <span>Phê duyệt ngay</span>
              </label>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="adm-btn-sm"
                  onClick={() => setShowCreate(false)}
                  disabled={isCreating}
                >
                  Hủy
                </button>
                <button type="submit" className="adm-btn-primary" disabled={isCreating}>
                  {isCreating ? 'Đang tạo...' : 'Tạo Tài Khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeletingRef.current) setDeleteTarget(null);
          }}
        >
          <div className="adm-modal-card">
            <h3 style={{ margin: '0 0 8px 0', fontSize: '1.08rem', color: '#0f172a' }}>
              Xác nhận xóa tài khoản
            </h3>
            <p style={{ fontSize: '0.9rem', color: '#475569', marginBottom: '16px' }}>
              Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản <strong>{deleteTarget.account}</strong> ({deleteTarget.name})?
            </p>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="adm-btn-sm"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="adm-btn-sm danger"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AccountManagementPage;
