(function () {
  'use strict';

  const CATEGORIES = {
    income: [
      { id: 'salary', name: 'Mzda' },
      { id: 'freelance', name: 'Podnikání' },
      { id: 'gift', name: 'Dárek' },
      { id: 'other_income', name: 'Ostatní příjmy' }
    ],
    expense: [
      { id: 'food', name: 'Jídlo' },
      { id: 'housing', name: 'Bydlení' },
      { id: 'transport', name: 'Doprava' },
      { id: 'entertainment', name: 'Zábava' },
      { id: 'other_expense', name: 'Ostatní výdaje' }
    ]
  };

  let transactions = [];
  let currentMonth = new Date().toISOString().slice(0, 7);
  let editingId = null;

  function $(sel) { return document.querySelector(sel); }

  function fmtCZK(n) {
    return new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK', maximumFractionDigits: 0 }).format(n);
  }

  function load() {
    try {
      const raw = localStorage.getItem('family_finance_transactions');
      transactions = raw ? JSON.parse(raw) : [];
    } catch (e) {
      transactions = [];
    }
  }

  function save() {
    try {
      localStorage.setItem('family_finance_transactions', JSON.stringify(transactions));
    } catch (e) {}
  }

  function getCategoryName(id) {
    const all = [...CATEGORIES.income, ...CATEGORIES.expense];
    const c = all.find(x => x.id === id);
    return c ? c.name : id;
  }

  function renderMonths() {
    const sel = $('#monthFilter');
    if (!sel) return;
    const months = [];
    const now = new Date();
    for (let i = 0; i < 24; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(d.toISOString().slice(0, 7));
    }
    sel.innerHTML = months.map(m => `<option value="${m}">${new Date(m + '-01').toLocaleDateString('cs-CZ', { month: 'long', year: 'numeric' })}</option>`).join('');
    if (!currentMonth) currentMonth = months[0];
    sel.value = currentMonth;
  }

  function renderCategoryFilter() {
    const sel = $('#categoryFilter');
    if (!sel) return;
    const used = [...new Set(transactions.map(t => t.category))];
    const all = [...CATEGORIES.income, ...CATEGORIES.expense];
    sel.innerHTML = '<option value="">Všechny kategorie</option>' +
      used.filter(c => all.some(a => a.id === c))
        .map(c => {
          const cat = all.find(a => a.id === c);
          return `<option value="${c}">${cat.name}</option>`;
        }).join('');
  }

  function renderCategoryGrid(type, selected = '') {
    const grid = $('#categoryGrid');
    if (!grid) return;
    const list = CATEGORIES[type] || [];
    grid.innerHTML = list.map(c => `
      <label class="category-option">
        <input type="radio" name="category" value="${c.id}" ${c.id === selected ? 'checked' : ''}>
        <span>${c.name}</span>
      </label>
    `).join('');
    grid.querySelectorAll('input[name="category"]').forEach(radio => {
      radio.addEventListener('change', function () {
        const hidden = $('#category');
        if (hidden) hidden.value = this.value;
      });
    });
    const hidden = $('#category');
    if (hidden && list.length) hidden.value = selected || list[0].id;
  }

  function openModal(edit) {
    editingId = edit ? edit.id : null;
    const title = $('#modalTitle');
    const submitBtn = $('#submitBtn');
    if (title) title.textContent = edit ? 'Upravit transakci' : 'Přidat transakci';
    if (submitBtn) submitBtn.textContent = edit ? 'Uložit změny' : 'Uložit';
    const idInput = $('#transactionId');
    if (idInput) idInput.value = edit ? edit.id : '';
    const typeInput = $('#type');
    if (typeInput) typeInput.value = edit ? edit.type : 'expense';
    const dateInput = $('#date');
    if (dateInput) dateInput.value = edit ? edit.date : new Date().toISOString().slice(0, 10);
    const descInput = $('#description');
    if (descInput) descInput.value = edit ? edit.description : '';
    const amountInput = $('#amount');
    if (amountInput) amountInput.value = edit ? edit.amount : '';
    const catInput = $('#category');
    if (catInput) catInput.value = edit ? edit.category : '';
    const overlay = $('#modalOverlay');
    if (overlay) overlay.classList.add('open');
    renderCategoryGrid(typeInput ? typeInput.value : 'expense', edit ? edit.category : '');
    if (dateInput) dateInput.focus();
  }

  function closeModal() {
    const overlay = $('#modalOverlay');
    if (overlay) overlay.classList.remove('open');
    const form = $('#transactionForm');
    if (form) form.reset();
    editingId = null;
  }

  function render() {
    const monthSel = $('#monthFilter');
    const catSel = $('#categoryFilter');
    if (monthSel) currentMonth = monthSel.value || currentMonth;

    const filtered = transactions.filter(t => {
      const m = t.date.slice(0, 7);
      const catOk = catSel ? (!catSel.value || t.category === catSel.value) : true;
      return m === currentMonth && catOk;
    });

    const tbody = $('#transactionsBody');
    if (tbody) {
      tbody.innerHTML = filtered.map(t => `
        <tr>
          <td>${t.date}</td>
          <td><span class="type ${t.type}">${t.type === 'income' ? 'Příjem' : 'Výdaj'}</span></td>
          <td>${getCategoryName(t.category)}</td>
          <td>${t.description || '–'}</td>
          <td class="amount ${t.type}">${fmtCZK(t.type === 'income' ? t.amount : -t.amount)}</td>
          <td>
            <button class="btn btn-small btn-edit" data-id="${t.id}">Upravit</button>
            <button class="btn btn-small btn-delete" data-id="${t.id}">Smazat</button>
          </td>
        </tr>
      `).join('');

      tbody.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', function () {
          const id = this.dataset.id;
          const tr = transactions.find(x => x.id === id);
          if (tr) openModal(tr);
        });
      });
      tbody.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', function () {
          const id = this.dataset.id;
          if (confirm('Opravdu smazat transakci?')) {
            transactions = transactions.filter(x => x.id !== id);
            save();
            render();
          }
        });
      });
    }

    const emptyState = $('#emptyState');
    if (emptyState) emptyState.style.display = filtered.length ? 'none' : 'block';

    const income = transactions.filter(t => t.type === 'income' && t.date.slice(0, 7) === currentMonth).reduce((s, t) => s + t.amount, 0);
    const expense = transactions.filter(t => t.type === 'expense' && t.date.slice(0, 7) === currentMonth).reduce((s, t) => s + t.amount, 0);
    const balance = income - expense;

    const incEl = $('#totalIncome');
    const expEl = $('#totalExpense');
    const balEl = $('#totalBalance');
    if (incEl) incEl.textContent = fmtCZK(income);
    if (expEl) expEl.textContent = fmtCZK(expense);
    if (balEl) balEl.textContent = fmtCZK(balance);
  }

  function init() {
    load();
    renderMonths();
    renderCategoryFilter();
    renderCategoryGrid('expense');

    const addBtn = $('#addBtn');
    if (addBtn) addBtn.addEventListener('click', () => openModal(null));

    const cancelBtn = $('#cancelBtn');
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    const typeSel = $('#type');
    if (typeSel) typeSel.addEventListener('change', function () {
      renderCategoryGrid(this.value);
      const catHidden = $('#category');
      if (catHidden) catHidden.value = '';
    });

    const monthSel = $('#monthFilter');
    if (monthSel) monthSel.addEventListener('change', render);
    const catSel = $('#categoryFilter');
    if (catSel) catSel.addEventListener('change', render);

    const form = $('#transactionForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const amountEl = $('#amount');
        const amount = parseFloat(amountEl.value);
        if (!amount || amount <= 0 || !isFinite(amount)) {
          alert('Zadejte platnou částku větší než 0.');
          return;
        }
        const cat = $('#category').value;
        if (!cat) {
          alert('Vyberte kategorii.');
          return;
        }
        const tx = {
          id: $('#transactionId').value || Date.now().toString(36) + Math.random().toString(36).slice(2),
          type: $('#type').value,
          date: $('#date').value,
          category: cat,
          description: $('#description').value.trim(),
          amount: amount
        };
        if (editingId) {
          transactions = transactions.map(t => (t.id === editingId ? tx : t));
          editingId = null;
        } else {
          transactions.push(tx);
        }
        save();
        closeModal();
        render();
      });
    }

    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();