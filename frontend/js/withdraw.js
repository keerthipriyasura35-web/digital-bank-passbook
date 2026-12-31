/* ============================================================================
   Digital Bank Passbook - Withdrawal Page Controller
   ============================================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  if (!App.requireAuth()) return;

  const balanceEl = document.getElementById('availableBalance');
  const acctEl = document.getElementById('withdrawAccountNo');
  const form = document.getElementById('withdrawForm');
  const amountInput = document.getElementById('withdrawAmount');
  const descInput = document.getElementById('withdrawDescription');
  const receiptCard = document.getElementById('receiptCard');

  let currentBalance = 0;

  async function refreshBalance() {
    try {
      const res = await App.request('/accounts/balance');
      currentBalance = Number(res.data.balance || 0);
      balanceEl.textContent = App.formatINR(currentBalance);
      acctEl.textContent = res.data.accountNumberMasked;
    } catch (err) {
      App.showAlert('withdrawAlert', err.message || 'Unable to fetch current balance.');
    }
  }

  document.querySelectorAll('[data-quick-amount]').forEach((btn) => {
    btn.addEventListener('click', () => {
      amountInput.value = btn.dataset.quickAmount;
      amountInput.focus();
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    App.hideAlert('withdrawAlert');

    const rawAmount = amountInput.value.trim();
    const description = descInput.value.trim();
    const submitBtn = document.getElementById('withdrawSubmitBtn');

    // Frontend validation (backend also validates atomically!)
    if (!/^\d+(\.\d{1,2})?$/.test(rawAmount) || Number(rawAmount) <= 0) {
      return App.showAlert(
        'withdrawAlert',
        'Please enter a valid positive withdrawal amount (up to 2 decimal places).'
      );
    }
    if (Number(rawAmount) > currentBalance) {
      return App.showAlert(
        'withdrawAlert',
        `Insufficient balance. Your available simulated balance is ${App.formatINR(currentBalance)}.`
      );
    }
    if (description.length < 3) {
      return App.showAlert('withdrawAlert', 'Please enter a short description (at least 3 characters).');
    }

    App.setButtonLoading(submitBtn, true, 'Processing withdrawal...');

    try {
      const res = await App.request('/transactions/withdraw', {
        method: 'POST',
        body: { amount: rawAmount, description },
      });

      const { transaction, newBalance } = res.data;
      currentBalance = Number(newBalance);
      balanceEl.textContent = App.formatINR(currentBalance);

      const cached = App.getAccount() || {};
      App.setSession({ account: { ...cached, balance: currentBalance } });

      App.showAlert('withdrawAlert', res.message, 'success');
      App.toast(`Withdrew ${App.formatINR(transaction.amount)}`, 'success');

      document.getElementById('rcptTxnId').textContent = transaction.transactionId;
      document.getElementById('rcptDate').textContent = App.formatDateTime(transaction.transactionDate);
      document.getElementById('rcptDesc').textContent = transaction.description;
      document.getElementById('rcptAmount').textContent = `-${App.formatINR(transaction.amount)}`;
      document.getElementById('rcptBalance').textContent = App.formatINR(transaction.balanceAfterTransaction);
      receiptCard.classList.remove('hidden');

      form.reset();
    } catch (err) {
      App.showAlert('withdrawAlert', err.message || 'Withdrawal failed. Please check your balance.');
      await refreshBalance();
    } finally {
      App.setButtonLoading(submitBtn, false);
    }
  });

  await refreshBalance();
});
