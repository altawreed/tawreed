-- توريد — D1. كل جدول بيحمل workspace_id (جاهز لأكتر من مساحة بعدين)
-- و deleted (حذف ناعم) و updated_at (آخر كتابة من الجهاز) و srv_seq (ترتيب السحب).

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY, rev INTEGER NOT NULL DEFAULT 0,
  seq INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT, code TEXT, carton_price REAL, unit_price REAL, units_per_carton REAL, opening_quantity REAL, created_at TEXT,
  deleted INTEGER NOT NULL DEFAULT 0, updated_at TEXT, srv_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS parties (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL,
  name TEXT, party_type TEXT, phone TEXT, address TEXT, opening_balance REAL, balance_type TEXT, created_at TEXT,
  deleted INTEGER NOT NULL DEFAULT 0, updated_at TEXT, srv_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS invoices (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL,
  invoice_number TEXT, invoice_type TEXT, party_id TEXT, invoice_date TEXT,
  subtotal REAL, discount REAL, total REAL, paid REAL, notes TEXT, created_at TEXT,
  deleted INTEGER NOT NULL DEFAULT 0, updated_at TEXT, srv_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS invoice_items (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL,
  invoice_id TEXT, product_id TEXT, quantity REAL, unit_type TEXT,
  unit_price REAL, carton_equivalent REAL, total REAL, cost_price REAL,
  deleted INTEGER NOT NULL DEFAULT 0, updated_at TEXT, srv_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS payments (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL,
  party_id TEXT, payment_type TEXT, amount REAL, payment_method TEXT, payment_date TEXT, notes TEXT, created_at TEXT,
  deleted INTEGER NOT NULL DEFAULT 0, updated_at TEXT, srv_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS expenses (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL,
  expense_name TEXT, amount REAL, payment_method TEXT, expense_date TEXT, notes TEXT, created_at TEXT,
  deleted INTEGER NOT NULL DEFAULT 0, updated_at TEXT, srv_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS cash_transactions (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL,
  transaction_type TEXT, account_type TEXT, amount REAL, transaction_date TEXT,
  source_type TEXT, source_id TEXT, description TEXT, created_at TEXT,
  deleted INTEGER NOT NULL DEFAULT 0, updated_at TEXT, srv_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);

CREATE TABLE IF NOT EXISTS opening_balances (
  workspace_id TEXT NOT NULL, id TEXT NOT NULL,
  account_type TEXT, amount REAL, created_at TEXT,
  deleted INTEGER NOT NULL DEFAULT 0, updated_at TEXT, srv_seq INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);

CREATE INDEX IF NOT EXISTS idx_products_seq ON products (workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS idx_parties_seq ON parties (workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS idx_invoices_seq ON invoices (workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS idx_invoice_items_seq ON invoice_items (workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS idx_payments_seq ON payments (workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS idx_expenses_seq ON expenses (workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS idx_cash_transactions_seq ON cash_transactions (workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS idx_opening_balances_seq ON opening_balances (workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items (workspace_id, invoice_id);
