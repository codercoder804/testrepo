-- Run this file ONCE to create all tables
-- Command: psql -U postgres -d inventory -f schema.sql

CREATE TABLE IF NOT EXISTS users (
    id          SERIAL PRIMARY KEY,
    fullname    VARCHAR(120) NOT NULL,
    email       VARCHAR(200) UNIQUE NOT NULL,
    password    TEXT NOT NULL,
    role        VARCHAR(30) NOT NULL DEFAULT 'employee',
    otp         VARCHAR(10),
    otp_expires TIMESTAMPTZ,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS warehouses (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(120) NOT NULL,
    address    TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS locations (
    id           SERIAL PRIMARY KEY,
    warehouse_id INT REFERENCES warehouses(id) ON DELETE CASCADE,
    name         VARCHAR(120) NOT NULL,
    created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
    id         SERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    sku             VARCHAR(100) UNIQUE NOT NULL,
    category_id     INT REFERENCES categories(id),
    unit_of_measure VARCHAR(30) DEFAULT 'pcs',
    reorder_level   INT DEFAULT 10,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stock (
    id          SERIAL PRIMARY KEY,
    product_id  INT REFERENCES products(id) ON DELETE CASCADE,
    location_id INT REFERENCES locations(id) ON DELETE CASCADE,
    quantity    NUMERIC(12,3) DEFAULT 0,
    updated_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(product_id, location_id)
);

CREATE TABLE IF NOT EXISTS receipts (
    id             SERIAL PRIMARY KEY,
    ref_number     VARCHAR(60) UNIQUE NOT NULL,
    supplier_name  VARCHAR(200),
    warehouse_id   INT REFERENCES warehouses(id),
    status         VARCHAR(30) DEFAULT 'draft',
    notes          TEXT,
    created_by     INT REFERENCES users(id),
    validated_by   INT REFERENCES users(id),
    validated_at   TIMESTAMPTZ,
    created_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS receipt_lines (
    id           SERIAL PRIMARY KEY,
    receipt_id   INT REFERENCES receipts(id) ON DELETE CASCADE,
    product_id   INT REFERENCES products(id),
    location_id  INT REFERENCES locations(id),
    qty_expected NUMERIC(12,3) DEFAULT 0,
    qty_received NUMERIC(12,3) DEFAULT 0,
    unit_price   NUMERIC(12,2) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS deliveries (
    id             SERIAL PRIMARY KEY,
    ref_number     VARCHAR(60) UNIQUE NOT NULL,
    customer_name  VARCHAR(200),
    warehouse_id   INT REFERENCES warehouses(id),
    status         VARCHAR(30) DEFAULT 'draft',
    notes          TEXT,
    created_by     INT REFERENCES users(id),
    validated_by   INT REFERENCES users(id),
    validated_at   TIMESTAMPTZ,
    created_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS delivery_lines (
    id          SERIAL PRIMARY KEY,
    delivery_id INT REFERENCES deliveries(id) ON DELETE CASCADE,
    product_id  INT REFERENCES products(id),
    location_id INT REFERENCES locations(id),
    qty_ordered NUMERIC(12,3) DEFAULT 0,
    qty_done    NUMERIC(12,3) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS transfers (
    id               SERIAL PRIMARY KEY,
    ref_number       VARCHAR(60) UNIQUE NOT NULL,
    from_location_id INT REFERENCES locations(id),
    to_location_id   INT REFERENCES locations(id),
    status           VARCHAR(30) DEFAULT 'draft',
    notes            TEXT,
    created_by       INT REFERENCES users(id),
    validated_by     INT REFERENCES users(id),
    validated_at     TIMESTAMPTZ,
    created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transfer_lines (
    id          SERIAL PRIMARY KEY,
    transfer_id INT REFERENCES transfers(id) ON DELETE CASCADE,
    product_id  INT REFERENCES products(id),
    qty         NUMERIC(12,3) DEFAULT 0,
    qty_done    NUMERIC(12,3) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS adjustments (
    id           SERIAL PRIMARY KEY,
    ref_number   VARCHAR(60) UNIQUE NOT NULL,
    location_id  INT REFERENCES locations(id),
    status       VARCHAR(30) DEFAULT 'draft',
    notes        TEXT,
    created_by   INT REFERENCES users(id),
    validated_by INT REFERENCES users(id),
    validated_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS adjustment_lines (
    id            SERIAL PRIMARY KEY,
    adjustment_id INT REFERENCES adjustments(id) ON DELETE CASCADE,
    product_id    INT REFERENCES products(id),
    qty_system    NUMERIC(12,3) DEFAULT 0,
    qty_counted   NUMERIC(12,3) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS stock_ledger (
    id          SERIAL PRIMARY KEY,
    product_id  INT REFERENCES products(id),
    location_id INT REFERENCES locations(id),
    ref_type    VARCHAR(30),
    ref_id      INT,
    ref_number  VARCHAR(60),
    qty_change  NUMERIC(12,3),
    qty_after   NUMERIC(12,3),
    note        TEXT,
    created_by  INT REFERENCES users(id),
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Seed default data
INSERT INTO warehouses (name, address) VALUES
    ('Main Warehouse', 'Building A, Zone 1'),
    ('Production Floor', 'Building B, Zone 2'),
    ('Warehouse 2', 'Building C, Zone 3')
ON CONFLICT DO NOTHING;

INSERT INTO locations (warehouse_id, name) VALUES
    (1, 'Rack A'), (1, 'Rack B'), (1, 'Rack C'),
    (2, 'Production Rack 1'), (2, 'Production Rack 2'),
    (3, 'Rack X'), (3, 'Rack Y')
ON CONFLICT DO NOTHING;

INSERT INTO categories (name) VALUES
    ('Raw Materials'), ('Finished Goods'), ('Packaging'), ('Spare Parts'), ('Consumables')
ON CONFLICT DO NOTHING;

SELECT 'Tables created successfully!' AS status;
