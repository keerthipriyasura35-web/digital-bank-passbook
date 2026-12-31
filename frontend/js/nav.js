/* ============================================================================
   Digital Bank Passbook - Shared Sidebar Navigation & Topbar Shell
   ============================================================================ */

(function initShell() {
  const icons = {
    dashboard:
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    account:
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    transactions:
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
    deposit:
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><polyline points="8 12 12 16 16 12"/></svg>',
    withdraw:
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="8"/><polyline points="8 12 12 8 16 12"/></svg>',
    statements:
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    logout:
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    menu:
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    bank:
      '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M3 10h18"/><path d="M5 6l7-3 7 3"/><path d="M4 10v11"/><path d="M20 10v11"/><path d="M8 14v3"/><path d="M12 14v3"/><path d="M16 14v3"/></svg>',
  };

  function renderNav() {
    const mount = document.getElementById('sidebar-mount');
    const topbarMount = document.getElementById('topbar-mount');
    if (!mount) return;

    const currentPage = document.body.dataset.page || '';
    const pageTitle = document.body.dataset.title || 'Digital Bank Passbook';

    const links = [
      { id: 'dashboard', href: 'dashboard.html', label: 'Dashboard', icon: icons.dashboard },
      { id: 'account', href: 'account.html', label: 'Account Details', icon: icons.account },
      { id: 'transactions', href: 'transactions.html', label: 'Transactions', icon: icons.transactions },
      { id: 'deposit', href: 'deposit.html', label: 'Deposit', icon: icons.deposit },
      { id: 'withdraw', href: 'withdraw.html', label: 'Withdraw', icon: icons.withdraw },
      { id: 'statements', href: 'statements.html', label: 'Statements', icon: icons.statements },
    ];

    mount.innerHTML = `
      <div class="sidebar-backdrop" id="sidebarBackdrop"></div>
      <aside class="sidebar" id="sidebar">
        <div class="sidebar-brand">
          <a href="dashboard.html" class="brand">
            <span class="brand-mark">${icons.bank}</span>
            <span>
              Digital Passbook
              <span class="brand-sub">Simulated Portal</span>
            </span>
          </a>
        </div>
        <nav class="sidebar-nav" aria-label="Main navigation">
          <span class="nav-section-label">Menu</span>
          ${links
            .map(
              (link) => `
              <a href="${link.href}" class="nav-link ${currentPage === link.id ? 'active' : ''}">
                ${link.icon}
                <span>${link.label}</span>
              </a>`
            )
            .join('')}
        </nav>
        <div class="sidebar-footer">
          <button type="button" class="nav-link" id="sidebarLogoutBtn">
            ${icons.logout}
            <span>Logout</span>
          </button>
          <div class="sidebar-disclaimer">
            Educational banking simulation only. Fictional accounts &amp; records.
          </div>
        </div>
      </aside>
    `;

    if (topbarMount) {
      topbarMount.innerHTML = `
        <header class="topbar">
          <div class="topbar-left">
            <button type="button" class="menu-toggle" id="menuToggleBtn" aria-label="Open menu">
              ${icons.menu}
            </button>
            <h1 class="topbar-title">${App.escapeHtml(pageTitle)}</h1>
          </div>
          <div class="topbar-user">
            <a href="account.html" class="user-pill">
              <div class="avatar-circle" id="topbarAvatar">U</div>
              <div class="user-pill-info">
                <div class="user-pill-name" id="topbarUserName">Loading...</div>
                <div class="user-pill-acct tabular" id="topbarAcctMask">XXXX-XXXX-••••</div>
              </div>
            </a>
          </div>
        </header>
      `;
    }

    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const toggleBtn = document.getElementById('menuToggleBtn');
    const logoutBtn = document.getElementById('sidebarLogoutBtn');

    function closeSidebar() {
      sidebar?.classList.remove('open');
      backdrop?.classList.remove('show');
    }

    toggleBtn?.addEventListener('click', () => {
      sidebar?.classList.toggle('open');
      backdrop?.classList.toggle('show');
    });

    backdrop?.addEventListener('click', closeSidebar);
    logoutBtn?.addEventListener('click', () => App.logout());

    window.updateTopbarUser();
  }

  window.updateTopbarUser = function updateTopbarUser(userArg, accountArg) {
    const user = userArg || App.getUser();
    const account = accountArg || App.getAccount();

    const nameEl = document.getElementById('topbarUserName');
    const acctEl = document.getElementById('topbarAcctMask');
    const avatarEl = document.getElementById('topbarAvatar');

    if (nameEl && user?.name) nameEl.textContent = user.name;
    if (acctEl && (account?.accountNumberMasked || account?.accountNumber)) {
      acctEl.textContent = account.accountNumberMasked || account.accountNumber;
    }
    if (avatarEl && user) {
      if (user.avatarUrl) {
        avatarEl.innerHTML = `<img src="${App.escapeHtml(user.avatarUrl)}" alt="${App.escapeHtml(user.name)}" />`;
      } else {
        avatarEl.textContent = App.getInitials(user.name);
      }
    }
  };

  renderNav();
})();
