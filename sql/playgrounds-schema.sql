-- Playgrounds feature database schema

CREATE TABLE IF NOT EXISTS networks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  `key` VARCHAR(64) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  chain_type VARCHAR(10) NOT NULL COMMENT 'EVM',
  symbol VARCHAR(16) NOT NULL,
  chain_id INT NOT NULL,
  rpc_url VARCHAR(255) NOT NULL,
  environment ENUM('TESTNET','MAINNET') NOT NULL,
  enabled TINYINT DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed networks
INSERT IGNORE INTO networks (`key`, name, chain_type, symbol, chain_id, rpc_url, environment, enabled) VALUES
('ethereum-sepolia', 'Ethereum Sepolia', 'EVM', 'ETH', 11155111, 'https://eth-sepolia.g.alchemy.com/v2/demo', 'TESTNET', 1),
('bnb-testnet', 'BNB Smart Chain Testnet', 'EVM', 'tBNB', 97, 'https://bsc-testnet-rpc.publicnode.com', 'TESTNET', 1);

CREATE TABLE IF NOT EXISTS playgrounds (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NULL COMMENT 'Link to loan app user if available',
  name VARCHAR(120) NOT NULL,
  mode ENUM('testnet','mainnet') NOT NULL DEFAULT 'testnet',
  description TEXT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wallets (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  playground_id BIGINT NOT NULL,
  `type` ENUM('CUSTODIAL','EXTERNAL') NOT NULL,
  address VARCHAR(66) NOT NULL,
  label VARCHAR(120) NULL,
  network_key VARCHAR(64) NOT NULL,
  chain_id INT NOT NULL,
  encrypted_private_key TEXT NULL COMMENT 'Only for CUSTODIAL',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (playground_id),
  FOREIGN KEY (playground_id) REFERENCES playgrounds(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tokens (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  playground_id BIGINT NOT NULL,
  name VARCHAR(120) NOT NULL,
  symbol VARCHAR(16) NOT NULL,
  decimals INT NOT NULL,
  initial_supply VARCHAR(120) NOT NULL COMMENT 'Store as string to avoid overflow',
  description TEXT NULL,
  `status` ENUM('DRAFT','DEPLOYING','DEPLOYED','FAILED') NOT NULL DEFAULT 'DRAFT',
  network_key VARCHAR(64) NOT NULL,
  chain_id INT NOT NULL,
  owner_wallet_id BIGINT NULL,
  contract_address VARCHAR(66) NULL,
  deployed_tx_hash VARCHAR(90) NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX (playground_id),
  INDEX (owner_wallet_id),
  INDEX (status),
  FOREIGN KEY (playground_id) REFERENCES playgrounds(id) ON DELETE CASCADE,
  FOREIGN KEY (owner_wallet_id) REFERENCES wallets(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
