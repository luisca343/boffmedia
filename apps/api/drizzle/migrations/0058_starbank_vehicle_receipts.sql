CREATE TABLE rotom_starbank_vehicle_receipts (
  operation_id CHAR(36) NOT NULL PRIMARY KEY,
  server CHAR(36) NOT NULL,
  charge_order_id CHAR(36) NULL,
  original_operation_id CHAR(36) NULL,
  fingerprint CHAR(64) NOT NULL,
  payload VARCHAR(1024) NOT NULL,
  player_account INT NULL,
  service_account INT NULL,
  decision ENUM('accepted','rejected','pending') NULL,
  transaction_id INT NULL,
  decided_at BIGINT NULL,
  UNIQUE KEY sb_vehicle_order (server, charge_order_id),
  UNIQUE KEY sb_vehicle_original (original_operation_id),
  UNIQUE KEY sb_vehicle_transfer (transaction_id),
  CONSTRAINT sb_vehicle_kind CHECK ((original_operation_id IS NULL) <> (charge_order_id IS NULL))
) ENGINE=InnoDB;
