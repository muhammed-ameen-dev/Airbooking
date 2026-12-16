import { useCallback, useEffect, useState } from 'react';

import {
  approveUser,
  getAllUsers,
  getPendingUsers,
  rejectUser,
} from '../../api/adminApi';
import { extractErrorMessage } from '../../api/client';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatDateTime } from '../../components/formatters';

const FILTER_TABS = [
  { key: 'Pending', label: 'Pending' },
  { key: 'ALL', label: 'All Users' },
  { key: 'Approved', label: 'Approved' },
  { key: 'Rejected', label: 'Rejected' },
];

export default function AdminUsersPage() {
  const [activeTab, setActiveTab] = useState('Pending');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const loadUsers = useCallback(async (tabKey) => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data =
        tabKey === 'Pending'
          ? await getPendingUsers()
          : await getAllUsers(tabKey === 'ALL' ? '' : tabKey);
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Failed to load user registrations.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers(activeTab);
  }, [activeTab, loadUsers]);

  const handleApprove = async (targetUser) => {
    setErrorMessage('');
    setSuccessMessage('');
    setBusyUserId(targetUser.id);
    try {
      const response = await approveUser(targetUser.id);
      const notifyDetail = response?.notification?.detail
        ? ` (${response.notification.detail})`
        : '';
      setSuccessMessage(
        `${response?.message || `User ${targetUser.username} approved.`}${notifyDetail}`
      );
      await loadUsers(activeTab);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Unable to approve user.'));
    } finally {
      setBusyUserId(null);
    }
  };

  const handleReject = async (targetUser) => {
    setErrorMessage('');
    setSuccessMessage('');
    setBusyUserId(targetUser.id);
    try {
      const response = await rejectUser(targetUser.id);
      setSuccessMessage(response?.message || `User ${targetUser.username} rejected.`);
      await loadUsers(activeTab);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Unable to reject user.'));
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">User Registrations & Approvals</h1>
          <p className="page-subtitle">
            Review traveler registrations, approve accounts (dispatching activation emails), or
            reject unauthorized registrations.
          </p>
        </div>
      </div>

      <div className="tab-bar" role="tablist" aria-label="User status filter">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`tab-btn ${activeTab === tab.key ? 'tab-btn--active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AlertBanner type="error" message={errorMessage} />
      <AlertBanner type="success" message={successMessage} />

      <section className="card">
        {loading ? (
          <LoadingSpinner label="Loading user registrations..." />
        ) : users.length === 0 ? (
          <div className="empty-state">
            No user accounts found under the <strong>{activeTab}</strong> filter.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Email</th>
                  <th>Registration Date</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((entry) => {
                  const isBusy = busyUserId === entry.id;
                  return (
                    <tr key={entry.id}>
                      <td>
                        <strong>{entry.full_name}</strong>
                      </td>
                      <td>{entry.username}</td>
                      <td>{entry.email}</td>
                      <td>{formatDateTime(entry.date_joined)}</td>
                      <td>
                        <StatusBadge value={entry.approval_status} />
                      </td>
                      <td>
                        <div className="inline-actions">
                          {entry.approval_status !== 'Approved' && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isBusy}
                              onClick={() => handleApprove(entry)}
                            >
                              {isBusy ? 'Processing...' : 'Approve'}
                            </button>
                          )}
                          {entry.approval_status !== 'Rejected' && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={isBusy}
                              onClick={() => handleReject(entry)}
                            >
                              {isBusy ? 'Processing...' : 'Reject'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
