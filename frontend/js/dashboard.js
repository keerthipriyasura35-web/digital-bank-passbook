/* ============================================================================
   Digital Bank Passbook - Dashboard Page Controller
   ============================================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  if (!App.requireAuth()) return;

  const welcomeEl = document.getElementById('welcomeHeading');
  const holderEl = document.getElementById('holderName');
  const acctNumEl = document.getElementById('maskedAccountNo');
  const acctTypeEl = document.getElementById('accountTypeText');
  const balanceEl = document.getElementById('currentBalance');
  const balanceStatEl = document.getElementById('statBalance');
  const totalDepositsEl = document.getElementById('totalDeposits');
  const totalWithdrawalsEl = document.getElementById('totalWithdrawals');
  const totalTxnsEl = document.getElementById('totalTransactions');
  const recentTbody = document.getElementById('recentTransactionsBody');
  const activityList = document.getElementById('recentActivityList');

  async function loadDashboard() {
    App.hideAlert('dashboardAlert');
    try {
      const res = await App.request('/accounts/me');
      const { user, account, summary, recentTransactions, recentActivities } = res.data;

      App.setSession({ user, account });
      if (window.updateTopbarUser) window.updateTopbarUser(user, account);

      const firstName = (user.name || 'User').split(' ')[0];
      welcomeEl.textContent = `Welcome back, ${firstName}`;
      holderEl.textContent = user.name;
      acctNumEl.textContent = account.accountNumberMasked;
      acctTypeEl.textContent = account.accountType;

      const formattedBal = App.formatINR(account.balance);
      balanceEl.textContent = formattedBal;
      balanceStatEl.textContent = formattedBal;
      totalDepositsEl.textContent = App.formatINR(summary.totalDeposits);
      totalWithdrawalsEl.textContent = App.formatINR(summary.totalWithdrawals);
      totalTxnsEl.textContent = String(summary.totalTransactions);

      // Render recent transactions
      if (!recentTransactions || recentTransactions.length === 0) {
        recentTbody.innerHTML = `
          <tr>
            <td colspan="5">
              <div class="empty-state">
                <strong>No transactions recorded yet</strong>
                <p>Make your first simulated deposit to populate your digital passbook.</p>
                <a href="deposit.html" class="btn btn-success btn-sm">Make a Deposit</a>
              </div>
            </td>
          </tr>
        `;
      } else {
        recentTbody.innerHTML = recentTransactions
          .map((txn) => {
            const isDeposit = txn.transactionType === 'deposit';
            return `
              <tr>
                <td><span class="txn-id">${App.escapeHtml(txn.transactionId)}</span></td>
                <td>${App.formatDate(txn.transactionDate)}</td>
                <td>
                  <div class="fw-600">${App.escapeHtml(txn.description)}</div>
                </td>
                <td>
                  <span class="badge ${isDeposit ? 'badge-deposit' : 'badge-withdrawal'}">
                    ${isDeposit ? 'Deposit' : 'Withdrawal'}
                  </span>
                </td>
                <td class="text-right tabular fw-700 ${isDeposit ? 'text-green' : 'text-red'}">
                  ${isDeposit ? '+' : '-'}${App.formatINR(txn.amount)}
                </td>
              </tr>
            `;
          })
          .join('');
      }

      // Render SQLite activity log
      if (!activityList) return;
      if (!recentActivities || recentActivities.length === 0) {
        activityList.innerHTML = `
          <li class="text-muted" style="font-size:0.86rem;">
            No recent activity logs recorded yet (SQLite activity logging activates automatically on Node.js 22+/24).
          </li>
        `;
      } else {
        activityList.innerHTML = recentActivities
          .map(
            (act) => `
              <li class="activity-item">
                <span class="activity-dot"></span>
                <div>
                  <div class="activity-title">${App.escapeHtml(act.description)}</div>
                  <div class="activity-time">${App.escapeHtml(act.activityType)} &middot; ${App.formatDateTime(act.createdAt)}</div>
                </div>
              </li>
            `
          )
          .join('');
      }
    } catch (err) {
      App.showAlert('dashboardAlert', err.message || 'Unable to load dashboard details.');
    }
  }

  document.getElementById('refreshDashboardBtn')?.addEventListener('click', loadDashboard);
  await loadDashboard();
});
