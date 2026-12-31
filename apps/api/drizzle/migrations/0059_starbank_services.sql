CREATE TABLE rotom_starbank_services (
  service_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  contract TEXT NOT NULL,
  receipts MEDIUMTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;
--> statement-breakpoint
CREATE TABLE rotom_starbank_service_proofs (
  proof VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  service_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  lot INT NOT NULL,
  UNIQUE KEY service_lot (service_id,lot),
  FOREIGN KEY (service_id) REFERENCES rotom_starbank_services(service_id)
) ENGINE=InnoDB;
