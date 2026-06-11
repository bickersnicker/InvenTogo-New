const products = [
  {
    id: crypto.randomUUID(),
    name: 'Flour',
    quantity: 12,
    unit: 'kg',
    threshold: 5,
    costPerUnit: 2.75,
    stockedIn: '2026-05-12',
    bestBefore: '2026-12-01',
    category: 'Baking'
  },
  {
    id: crypto.randomUUID(),
    name: 'Tomato sauce',
    quantity: 8,
    unit: 'L',
    threshold: 10,
    costPerUnit: 1.5,
    stockedIn: '2026-06-01',
    bestBefore: '2026-06-20',
    category: 'Sauces'
  },
  {
    id: crypto.randomUUID(),
    name: 'Cheddar cheese',
    quantity: 2,
    unit: 'kg',
    threshold: 3,
    costPerUnit: 8.25,
    stockedIn: '2026-05-25',
    bestBefore: '2026-06-09',
    category: 'Dairy'
  }
];

const adjustments = [];

const elements = {
  tableBody: document.querySelector('#productTable tbody'),
  logBody: document.querySelector('#adjustmentLogTable tbody'),
  categoryFilter: document.querySelector('#categoryFilter'),
  searchInput: document.querySelector('#searchInput'),
  budgetInput: document.querySelector('#budgetInput'),
  reorderTotal: document.querySelector('#reorderTotal'),
  budgetWarning: document.querySelector('#budgetWarning'),
  addItemForm: document.querySelector('#addItemForm'),
  stockModal: document.querySelector('#stockModal'),
  closeModal: document.querySelector('#closeModal'),
  adjustForm: document.querySelector('#adjustForm'),
  modalProductName: document.querySelector('#modalProductName'),
  modalCurrentQty: document.querySelector('#modalCurrentQty'),
  modalNewQty: document.querySelector('#modalNewQty'),
  modalReason: document.querySelector('#modalReason')
};

let currentSort = { key: 'name', direction: 'asc' };
let activeProductId = null;

function getStatus(product) {
  const today = new Date();
  const bestBefore = product.bestBefore ? new Date(product.bestBefore) : null;
  const qty = Number(product.quantity);
  const threshold = Number(product.threshold);

  if (bestBefore && today > bestBefore) {
    return { label: `Expired (${qty})`, type: 'expired' };
  }

  if (bestBefore) {
    const diffDays = Math.ceil((bestBefore - today) / (1000 * 60 * 60 * 24));
    if (diffDays <= 7) {
      return { label: `Expiring soon (${qty})`, type: 'soon' };
    }
  }

  if (qty <= threshold) {
    return { label: 'Low stock', type: 'low' };
  }

  return { label: 'OK', type: 'ok' };
}

function formatMoney(value) {
  return `$${Number(value).toFixed(2)}`;
}

function sortProducts(items) {
  const sorted = [...items];
  sorted.sort((a, b) => {
    const left = a[currentSort.key];
    const right = b[currentSort.key];

    if (currentSort.key === 'name' || currentSort.key === 'category' || currentSort.key === 'unit') {
      return currentSort.direction === 'asc'
        ? String(left).localeCompare(String(right))
        : String(right).localeCompare(String(left));
    }

    return currentSort.direction === 'asc' ? Number(left) - Number(right) : Number(right) - Number(left);
  });
  return sorted;
}

function getCategoryOptions() {
  const categories = Array.from(new Set(products.map((item) => item.category).filter(Boolean)));
  elements.categoryFilter.innerHTML = '<option value="">All categories</option>' + categories.map((cat) => `<option value="${cat}">${cat}</option>`).join('');
}

function getFilteredProducts() {
  const query = elements.searchInput.value.trim().toLowerCase();
  const selectedCategory = elements.categoryFilter.value;

  return products.filter((item) => {
    const searchMatches = [item.name, item.category, item.unit]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(query));
    const categoryMatches = selectedCategory ? item.category === selectedCategory : true;
    return searchMatches && categoryMatches;
  });
}

function updateTable() {
  const visibleProducts = sortProducts(getFilteredProducts());
  elements.tableBody.innerHTML = visibleProducts
    .map((product) => {
      const status = getStatus(product);
      return `
        <tr>
          <td>${product.name}</td>
          <td><button class="qty-button" data-id="${product.id}">${product.quantity}</button></td>
          <td>${product.unit}</td>
          <td>${product.threshold}</td>
          <td>${formatMoney(product.costPerUnit)}</td>
          <td>${product.stockedIn}</td>
          <td>${product.bestBefore || '—'}</td>
          <td>${product.category}</td>
          <td><span class="status-badge status-${status.type}">${status.label}</span></td>
        </tr>
      `;
    })
    .join('');
}

function updateBudget() {
  const budget = Number(elements.budgetInput.value) || 0;
  const reorderTotal = products.reduce((sum, item) => {
    const missing = Math.max(0, Number(item.threshold) - Number(item.quantity));
    return sum + missing * Number(item.costPerUnit);
  }, 0);

  elements.reorderTotal.textContent = formatMoney(reorderTotal);
  if (budget > 0 && reorderTotal > budget) {
    elements.budgetWarning.classList.remove('hidden');
  } else {
    elements.budgetWarning.classList.add('hidden');
  }
}

function updateLog() {
  elements.logBody.innerHTML = adjustments
    .slice()
    .reverse()
    .map((entry) => {
      const change = Number(entry.after) - Number(entry.before);
      const sign = change >= 0 ? '+' : '';
      return `
        <tr>
          <td>${entry.date}</td>
          <td>${entry.name}</td>
          <td>${entry.before}</td>
          <td>${entry.after}</td>
          <td>${sign}${change}</td>
          <td>${entry.reason}</td>
        </tr>
      `;
    })
    .join('');
}

function refreshUI() {
  getCategoryOptions();
  updateTable();
  updateBudget();
  updateLog();
}

function openModal(productId) {
  const product = products.find((item) => item.id === productId);
  if (!product) return;

  activeProductId = productId;
  elements.modalProductName.value = product.name;
  elements.modalCurrentQty.value = product.quantity;
  elements.modalNewQty.value = product.quantity;
  elements.modalReason.value = 'stock count';
  elements.stockModal.classList.remove('hidden');
}

function closeModal() {
  activeProductId = null;
  elements.stockModal.classList.add('hidden');
}

document.querySelector('#productTable').addEventListener('click', (event) => {
  const button = event.target.closest('button.qty-button');
  if (!button) return;
  openModal(button.dataset.id);
});

elements.closeModal.addEventListener('click', closeModal);
elements.stockModal.addEventListener('click', (event) => {
  if (event.target === elements.stockModal) closeModal();
});

elements.adjustForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!activeProductId) return;

  const product = products.find((item) => item.id === activeProductId);
  if (!product) return;

  const before = Number(product.quantity);
  const after = Number(elements.modalNewQty.value);
  if (Number.isNaN(after) || after < 0) return;

  product.quantity = after;
  adjustments.push({
    date: new Date().toLocaleString(),
    name: product.name,
    before,
    after,
    reason: elements.modalReason.value
  });

  closeModal();
  refreshUI();
});

elements.addItemForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const formData = new FormData(elements.addItemForm);
  const item = {
    id: crypto.randomUUID(),
    name: formData.get('name').trim(),
    quantity: Number(formData.get('quantity')),
    unit: formData.get('unit'),
    threshold: Number(formData.get('threshold')),
    costPerUnit: Number(formData.get('costPerUnit')),
    stockedIn: formData.get('stockedIn'),
    bestBefore: formData.get('bestBefore') || '',
    category: formData.get('category').trim()
  };

  products.push(item);
  elements.addItemForm.reset();
  refreshUI();
});

elements.searchInput.addEventListener('input', refreshUI);
elements.categoryFilter.addEventListener('change', refreshUI);
elements.budgetInput.addEventListener('input', updateBudget);

document.querySelectorAll('#productTable th[data-key]').forEach((th) => {
  th.addEventListener('click', () => {
    const key = th.dataset.key;
    if (currentSort.key === key) {
      currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
    } else {
      currentSort = { key, direction: 'asc' };
    }
    refreshUI();
  });
});

refreshUI();
