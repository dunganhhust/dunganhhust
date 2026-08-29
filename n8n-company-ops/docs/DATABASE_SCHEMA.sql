-- ============================================================================
-- Payroll & Operating Expense Tool - Database Schema (PostgreSQL)
-- Backend data store shared by all n8n workflows in ../workflows/
-- ============================================================================

CREATE TABLE IF NOT EXISTS employees (
    id              SERIAL PRIMARY KEY,
    full_name       TEXT NOT NULL,
    email           TEXT UNIQUE NOT NULL,
    phone           TEXT,
    department      TEXT,
    position        TEXT,
    monthly_salary  NUMERIC(14,2) NOT NULL,
    start_date      DATE NOT NULL,
    status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','terminated')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Standard working days/hours for a given month (varies month to month), entered
-- once by HR alongside that month's attendance import.
CREATE TABLE IF NOT EXISTS payroll_periods (
    id                      SERIAL PRIMARY KEY,
    period_month            INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    period_year             INTEGER NOT NULL,
    standard_working_days   NUMERIC(5,2) NOT NULL,
    standard_working_hours  NUMERIC(6,2) NOT NULL,
    UNIQUE (period_month, period_year)
);

-- Actual days worked + overtime hours per employee per month, imported in bulk.
CREATE TABLE IF NOT EXISTS monthly_attendance (
    id                  SERIAL PRIMARY KEY,
    employee_id         INTEGER NOT NULL REFERENCES employees(id),
    period_month        INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    period_year         INTEGER NOT NULL,
    actual_working_days NUMERIC(5,2) NOT NULL,
    overtime_hours      NUMERIC(6,2) NOT NULL DEFAULT 0,
    submitted_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (employee_id, period_month, period_year)
);

CREATE TABLE IF NOT EXISTS payroll_runs (
    id              SERIAL PRIMARY KEY,
    period_month    INTEGER NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    period_year     INTEGER NOT NULL,
    run_date        TIMESTAMPTZ NOT NULL DEFAULT now(),
    status          TEXT NOT NULL DEFAULT 'completed',
    UNIQUE (period_month, period_year)
);

CREATE TABLE IF NOT EXISTS payroll_items (
    id                  SERIAL PRIMARY KEY,
    payroll_run_id      INTEGER NOT NULL REFERENCES payroll_runs(id),
    employee_id         INTEGER NOT NULL REFERENCES employees(id),
    actual_working_days NUMERIC(5,2) NOT NULL,
    overtime_hours      NUMERIC(6,2) NOT NULL DEFAULT 0,
    base_component      NUMERIC(14,2) NOT NULL,
    overtime_component  NUMERIC(14,2) NOT NULL,
    gross_salary        NUMERIC(14,2) NOT NULL,
    insurance_deduction NUMERIC(14,2) NOT NULL DEFAULT 0,
    tax_deduction       NUMERIC(14,2) NOT NULL DEFAULT 0,
    net_salary          NUMERIC(14,2) NOT NULL,
    UNIQUE (payroll_run_id, employee_id)
);

-- Operating income/expense of the clinic (rent, utilities, medical supplies,
-- marketing, off-payroll wages, etc).
CREATE TABLE IF NOT EXISTS accounting_transactions (
    id                  SERIAL PRIMARY KEY,
    type                TEXT NOT NULL CHECK (type IN ('income','expense')),
    category            TEXT NOT NULL,
    amount              NUMERIC(14,2) NOT NULL,
    currency            TEXT NOT NULL DEFAULT 'VND',
    description         TEXT,
    transaction_date    DATE NOT NULL,
    attachment_url      TEXT,
    created_by          TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS weekly_reports (
    id                  SERIAL PRIMARY KEY,
    week_start          DATE NOT NULL,
    week_end            DATE NOT NULL,
    total_expense       NUMERIC(14,2) NOT NULL,
    total_income        NUMERIC(14,2) NOT NULL,
    total_payroll_cost  NUMERIC(14,2) NOT NULL,
    generated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (week_start, week_end)
);

CREATE INDEX IF NOT EXISTS idx_monthly_attendance_period ON monthly_attendance(period_year, period_month);
CREATE INDEX IF NOT EXISTS idx_accounting_tx_date ON accounting_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_payroll_items_run ON payroll_items(payroll_run_id);
