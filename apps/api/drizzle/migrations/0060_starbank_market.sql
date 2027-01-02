CREATE TABLE rotom_starbank_market_receipts (
  operation_id CHAR(36) NOT NULL PRIMARY KEY,
  server CHAR(36) NOT NULL,
  offer_id CHAR(36) NOT NULL,
  purchase_source CHAR(36) NULL,
  UNIQUE KEY market_source (server,purchase_source),
  retired_vin CHAR(36) NULL,
  UNIQUE KEY market_retirement (server,retired_vin),
  terms VARCHAR(1024) NOT NULL,
  receipt VARCHAR(1024) NULL,
  UNIQUE KEY market_offer (server,offer_id)
) ENGINE=InnoDB;