-- MySQL Workbench Forward Engineering - An Moc Spa V3
-- MySQL 8.0.16+ (CHECK duoc thuc thi), InnoDB, UTF-8.
-- 14 bang. Import file nay de sinh EER Diagram; khong chua DROP TABLE.
-- Schema moi web_spa_v3: khong ghi de web_spa / web_spa_v2.
-- Dung tren schema moi; day khong phai migration.
-- Nghiep vu: 1 lan dang ky online = 1 muc; DB ho tro nhieu muc/don.
-- Thanh toan 100% tai quay, 1 giao dich thanh cong / don, khong gio hang.
-- Moi nhan vien phuc vu 1 khach/lan; du phong/thiet bi, moi STAFF co the lam moi dich vu.
-- DATETIME dung gio dia phuong Viet Nam; backend set time_zone = '+07:00'.
-- FK mac dinh RESTRICT/NO ACTION, bao toan lich su. Khong tat FK checks.
-- Cac rang buoc lien bang/nhieu dong can file 02 hoac transaction backend tuong duong.

SET @OLD_SQL_MODE=@@SQL_MODE;
SET SQL_MODE='ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION';
CREATE SCHEMA IF NOT EXISTS `web_spa_v3` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_520_ci;
USE `web_spa_v3`;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`user` - YC01
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `user` (
  `user_id` INT NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(254) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `ho_ten` VARCHAR(100) NOT NULL,
  `sdt` VARCHAR(20) NULL,
  `avatar` VARCHAR(500) NULL,
  `role` ENUM('CUSTOMER','STAFF','ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  `trang_thai` TINYINT NOT NULL DEFAULT 1,
  `reset_token_hash` VARCHAR(255) NULL,
  `reset_token_expires_at` DATETIME NULL,
  `ngay_tao` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ngay_cap_nhat` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uq_user_email` (`email`),
  UNIQUE KEY `uq_user_reset_token` (`reset_token_hash`),
  INDEX `ix_user_role_status` (`role`,`trang_thai`),
  CONSTRAINT `ck_user_status` CHECK (`trang_thai` IN (0,1)),
  CONSTRAINT `ck_user_reset_pair` CHECK ((`reset_token_hash` IS NULL AND `reset_token_expires_at` IS NULL) OR (`reset_token_hash` IS NOT NULL AND `reset_token_expires_at` IS NOT NULL))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`hoso` - YC01, moi user toi da 1 ho so
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `hoso` (
  `hoso_id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `ngay_sinh` DATE NULL,
  `gioi_tinh` ENUM('NAM','NU','KHAC','KHONG_TIET_LO') NULL,
  `dia_chi` VARCHAR(255) NULL,
  `loai_da` VARCHAR(50) NULL,
  `ghi_chu_suc_khoe` TEXT NULL,
  `ngay_cap_nhat` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`hoso_id`),
  UNIQUE KEY `uq_hoso_user` (`user_id`),
  CONSTRAINT `fk_hoso_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`)
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`danhmuc` - YC02
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `danhmuc` (
  `danhmuc_id` INT NOT NULL AUTO_INCREMENT,
  `ten_danh_muc` VARCHAR(100) NOT NULL,
  `mo_ta` TEXT NULL,
  `hinh_anh` VARCHAR(500) NULL,
  `trang_thai` TINYINT NOT NULL DEFAULT 1,
  `ngay_tao` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`danhmuc_id`),
  UNIQUE KEY `uq_danhmuc_ten` (`ten_danh_muc`),
  CONSTRAINT `ck_danhmuc_status` CHECK (`trang_thai` IN (0,1))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`dichvu` - YC02, YC06
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `dichvu` (
  `dichvu_id` INT NOT NULL AUTO_INCREMENT,
  `danhmuc_id` INT NOT NULL,
  `ten_dich_vu` VARCHAR(150) NOT NULL,
  `mo_ta_ngan` VARCHAR(500) NULL,
  `mo_ta_chi_tiet` TEXT NULL,
  `loi_ich` TEXT NULL,
  `quy_trinh` TEXT NULL,
  `luu_y` TEXT NULL,
  `don_gia` DECIMAL(15,2) NOT NULL,
  `thoi_luong` INT NOT NULL COMMENT 'Phut moi buoi',
  `hinh_anh` VARCHAR(500) NULL,
  `trang_thai` TINYINT NOT NULL DEFAULT 1,
  `ngay_tao` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ngay_cap_nhat` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`dichvu_id`),
  INDEX `ix_dichvu_dm_status` (`danhmuc_id`,`trang_thai`),
  CONSTRAINT `fk_dichvu_danhmuc` FOREIGN KEY (`danhmuc_id`) REFERENCES `danhmuc` (`danhmuc_id`),
  CONSTRAINT `ck_dichvu_price` CHECK (`don_gia` > 0),
  CONSTRAINT `ck_dichvu_duration` CHECK (`thoi_luong` BETWEEN 1 AND 1440),
  CONSTRAINT `ck_dichvu_status` CHECK (`trang_thai` IN (0,1))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`goilieutrinh` - Moi goi nhieu buoi cung mot dich vu
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `goilieutrinh` (
  `goi_id` INT NOT NULL AUTO_INCREMENT,
  `dichvu_id` INT NOT NULL,
  `ten_goi` VARCHAR(150) NOT NULL,
  `mo_ta` TEXT NULL,
  `so_buoi` INT NOT NULL,
  `don_gia` DECIMAL(15,2) NOT NULL COMMENT 'Gia toan goi',
  `thoi_han_ngay` INT NOT NULL,
  `chinh_sach` TEXT NULL,
  `hinh_anh` VARCHAR(500) NULL,
  `trang_thai` TINYINT NOT NULL DEFAULT 1,
  `ngay_tao` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ngay_cap_nhat` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`goi_id`),
  UNIQUE KEY `uq_goi_dichvu` (`goi_id`,`dichvu_id`),
  INDEX `ix_goi_dv_status` (`dichvu_id`,`trang_thai`),
  CONSTRAINT `fk_goi_dichvu` FOREIGN KEY (`dichvu_id`) REFERENCES `dichvu` (`dichvu_id`),
  CONSTRAINT `ck_goi_buoi` CHECK (`so_buoi` >= 2),
  CONSTRAINT `ck_goi_price` CHECK (`don_gia` > 0),
  CONSTRAINT `ck_goi_validity` CHECK (`thoi_han_ngay` > 0),
  CONSTRAINT `ck_goi_status` CHECK (`trang_thai` IN (0,1))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`lichlamviec` - YC03, YC06
-- Mot khoang ca lam viec, KHONG tao san slot 30 phut. Khong qua dem.
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `lichlamviec` (
  `lichlamviec_id` INT NOT NULL AUTO_INCREMENT,
  `nhanvien_id` INT NOT NULL,
  `ngay` DATE NOT NULL,
  `gio_bat_dau` TIME NOT NULL,
  `gio_ket_thuc` TIME NOT NULL,
  `trang_thai` TINYINT NOT NULL DEFAULT 1,
  `ghi_chu` VARCHAR(255) NULL,
  PRIMARY KEY (`lichlamviec_id`),
  UNIQUE KEY `uq_ca_nhanvien_start` (`nhanvien_id`,`ngay`,`gio_bat_dau`),
  INDEX `ix_ca_available` (`nhanvien_id`,`ngay`,`trang_thai`,`gio_ket_thuc`),
  CONSTRAINT `fk_ca_nhanvien` FOREIGN KEY (`nhanvien_id`) REFERENCES `user` (`user_id`),
  CONSTRAINT `ck_ca_time` CHECK (`gio_bat_dau` >= '00:00:00' AND `gio_ket_thuc` <= '23:59:59' AND `gio_bat_dau` < `gio_ket_thuc`),
  CONSTRAINT `ck_ca_status` CHECK (`trang_thai` IN (0,1))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`donhang` - YC03, YC05, YC10
-- CONFIRMED = da thu du tien; khong dung de bieu dien trang thai lich hen.
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `donhang` (
  `donhang_id` INT NOT NULL AUTO_INCREMENT,
  `ma_don_hang` VARCHAR(50) NOT NULL,
  `user_id` INT NOT NULL,
  `tong_tien` DECIMAL(15,2) NOT NULL,
  `trang_thai` ENUM('PENDING','CONFIRMED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `ngay_tao` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ngay_xac_nhan` DATETIME NULL,
  `ly_do_huy` TEXT NULL,
  `ghi_chu` TEXT NULL,
  PRIMARY KEY (`donhang_id`),
  UNIQUE KEY `uq_don_ma` (`ma_don_hang`),
  INDEX `ix_don_user_date` (`user_id`,`ngay_tao`),
  INDEX `ix_don_status_date` (`trang_thai`,`ngay_tao`),
  CONSTRAINT `fk_don_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`),
  CONSTRAINT `ck_don_total` CHECK (`tong_tien` > 0),
  CONSTRAINT `ck_don_confirm` CHECK ((`trang_thai`='CONFIRMED' AND `ngay_xac_nhan` IS NOT NULL) OR (`trang_thai`<>'CONFIRMED' AND `ngay_xac_nhan` IS NULL))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`ct_donhang` - YC02, YC05, YC09
-- Goi_id NULL = dich vu le; mot dong = mot dich vu / mot quyen su dung goi.
-- Luu snapshot gia, ten, so buoi, thoi luong, thoi han.
-- Khong luu so buoi con de tranh lech du lieu voi lichhen.
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `ct_donhang` (
  `ctdh_id` INT NOT NULL AUTO_INCREMENT,
  `donhang_id` INT NOT NULL,
  `dichvu_id` INT NOT NULL,
  `goi_id` INT NULL,
  `ten_hang_muc` VARCHAR(150) NOT NULL,
  `don_gia` DECIMAL(15,2) NOT NULL,
  `tong_so_buoi` INT NOT NULL,
  `thoi_luong` INT NOT NULL COMMENT 'Phut/buoi luc dang ky',
  `thoi_han_ngay` INT NULL,
  `ngay_kich_hoat` DATETIME NULL,
  `ngay_het_han` DATETIME NULL,
  PRIMARY KEY (`ctdh_id`),
  INDEX `ix_ctdh_don` (`donhang_id`),
  INDEX `ix_ctdh_dv` (`dichvu_id`),
  INDEX `ix_ctdh_goi_dv` (`goi_id`,`dichvu_id`),
  CONSTRAINT `fk_ctdh_don` FOREIGN KEY (`donhang_id`) REFERENCES `donhang` (`donhang_id`),
  CONSTRAINT `fk_ctdh_dv` FOREIGN KEY (`dichvu_id`) REFERENCES `dichvu` (`dichvu_id`),
  CONSTRAINT `fk_ctdh_goi_dv` FOREIGN KEY (`goi_id`,`dichvu_id`) REFERENCES `goilieutrinh` (`goi_id`,`dichvu_id`),
  CONSTRAINT `ck_ctdh_price` CHECK (`don_gia` > 0),
  CONSTRAINT `ck_ctdh_duration` CHECK (`thoi_luong` BETWEEN 1 AND 1440),
  CONSTRAINT `ck_ctdh_kind` CHECK ((`goi_id` IS NULL AND `tong_so_buoi`=1 AND `thoi_han_ngay` IS NULL AND `ngay_kich_hoat` IS NULL AND `ngay_het_han` IS NULL) OR (`goi_id` IS NOT NULL AND `tong_so_buoi`>=2 AND `thoi_han_ngay` IS NOT NULL AND `thoi_han_ngay`>0 AND ((`ngay_kich_hoat` IS NULL AND `ngay_het_han` IS NULL) OR (`ngay_kich_hoat` IS NOT NULL AND `ngay_het_han` IS NOT NULL AND `ngay_het_han`>`ngay_kich_hoat`))))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`thanhtoan` - YC05, YC07
-- Chi ghi nhan giao dich da thu du tien tai quay. 1 don toi da 1 thanh toan.
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `thanhtoan` (
  `thanhtoan_id` INT NOT NULL AUTO_INCREMENT,
  `donhang_id` INT NOT NULL,
  `ma_thanh_toan` VARCHAR(50) NOT NULL,
  `so_tien` DECIMAL(15,2) NOT NULL,
  `phuong_thuc` ENUM('CASH','TRANSFER') NOT NULL,
  `nhanvien_id` INT NOT NULL,
  `ngay_thanh_toan` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ghi_chu` TEXT NULL,
  PRIMARY KEY (`thanhtoan_id`),
  UNIQUE KEY `uq_tt_don` (`donhang_id`),
  UNIQUE KEY `uq_tt_ma` (`ma_thanh_toan`),
  INDEX `ix_tt_date` (`ngay_thanh_toan`),
  INDEX `ix_tt_nv` (`nhanvien_id`),
  CONSTRAINT `fk_tt_don` FOREIGN KEY (`donhang_id`) REFERENCES `donhang` (`donhang_id`),
  CONSTRAINT `fk_tt_nv` FOREIGN KEY (`nhanvien_id`) REFERENCES `user` (`user_id`),
  CONSTRAINT `ck_tt_amount` CHECK (`so_tien` > 0)
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`lichhen` - YC03, YC06, YC09, YC10
-- Khach va dich vu duoc truy xuat qua ct_donhang -> donhang / dichvu.
-- Lich bi huy/no-show khong tinh vao buoi da dung.
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `lichhen` (
  `lichhen_id` INT NOT NULL AUTO_INCREMENT,
  `ma_lich_hen` VARCHAR(50) NOT NULL,
  `ctdh_id` INT NOT NULL,
  `nhanvien_id` INT NOT NULL,
  `ngay_gio_bat_dau` DATETIME NOT NULL,
  `ngay_gio_ket_thuc` DATETIME NOT NULL,
  `trang_thai` ENUM('BOOKED','CHECKED_IN','IN_SERVICE','COMPLETED','CANCELLED','NO_SHOW') NOT NULL DEFAULT 'BOOKED',
  `ngay_tao` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ngay_tiep_nhan` DATETIME NULL,
  `ngay_bat_dau_thuc_te` DATETIME NULL,
  `ngay_hoan_thanh` DATETIME NULL,
  `nguoi_xac_nhan_id` INT NULL,
  `ngay_huy` DATETIME NULL,
  `ly_do_huy` TEXT NULL,
  `ghi_chu` TEXT NULL,
  PRIMARY KEY (`lichhen_id`),
  UNIQUE KEY `uq_lich_ma` (`ma_lich_hen`),
  INDEX `ix_lich_nv_time` (`nhanvien_id`,`ngay_gio_bat_dau`,`ngay_gio_ket_thuc`,`trang_thai`),
  INDEX `ix_lich_ct_status_time` (`ctdh_id`,`trang_thai`,`ngay_gio_bat_dau`),
  INDEX `ix_lich_date` (`ngay_gio_bat_dau`,`trang_thai`),
  INDEX `ix_lich_xacnhan` (`nguoi_xac_nhan_id`),
  CONSTRAINT `fk_lich_ctdh` FOREIGN KEY (`ctdh_id`) REFERENCES `ct_donhang` (`ctdh_id`),
  CONSTRAINT `fk_lich_nv` FOREIGN KEY (`nhanvien_id`) REFERENCES `user` (`user_id`),
  CONSTRAINT `fk_lich_xacnhan` FOREIGN KEY (`nguoi_xac_nhan_id`) REFERENCES `user` (`user_id`),
  CONSTRAINT `ck_lich_time` CHECK (`ngay_gio_ket_thuc` > `ngay_gio_bat_dau`),
  CONSTRAINT `ck_lich_checked_in` CHECK (`trang_thai` NOT IN ('CHECKED_IN','IN_SERVICE','COMPLETED') OR `ngay_tiep_nhan` IS NOT NULL),
  CONSTRAINT `ck_lich_started` CHECK ((`trang_thai` IN ('IN_SERVICE','COMPLETED') AND `ngay_bat_dau_thuc_te` IS NOT NULL AND `ngay_tiep_nhan` IS NOT NULL AND `ngay_bat_dau_thuc_te` >= `ngay_tiep_nhan`) OR (`trang_thai` NOT IN ('IN_SERVICE','COMPLETED') AND `ngay_bat_dau_thuc_te` IS NULL)),
  CONSTRAINT `ck_lich_completed` CHECK ((`trang_thai`='COMPLETED' AND `ngay_hoan_thanh` IS NOT NULL AND `nguoi_xac_nhan_id` IS NOT NULL AND `ngay_bat_dau_thuc_te` IS NOT NULL AND `ngay_hoan_thanh`>=`ngay_bat_dau_thuc_te`) OR (`trang_thai`<>'COMPLETED' AND `ngay_hoan_thanh` IS NULL AND `nguoi_xac_nhan_id` IS NULL)),
  CONSTRAINT `ck_lich_cancelled` CHECK ((`trang_thai`='CANCELLED' AND `ngay_huy` IS NOT NULL) OR (`trang_thai`<>'CANCELLED' AND `ngay_huy` IS NULL))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`nhaclich` - YC04
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `nhaclich` (
  `nhaclich_id` INT NOT NULL AUTO_INCREMENT,
  `lichhen_id` INT NOT NULL,
  `kenh_gui` ENUM('EMAIL','SMS') NOT NULL,
  `nguoi_nhan` VARCHAR(255) NOT NULL,
  `noi_dung` TEXT NOT NULL,
  `thoi_gian_du_kien` DATETIME NOT NULL,
  `thoi_gian_gui` DATETIME NULL,
  `trang_thai` ENUM('PENDING','SENT','FAILED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  `so_lan_thu` INT NOT NULL DEFAULT 0,
  `loi_gui` TEXT NULL,
  PRIMARY KEY (`nhaclich_id`),
  UNIQUE KEY `uq_nhac_slot` (`lichhen_id`,`kenh_gui`,`thoi_gian_du_kien`),
  INDEX `ix_nhac_queue` (`trang_thai`,`thoi_gian_du_kien`),
  CONSTRAINT `fk_nhac_lich` FOREIGN KEY (`lichhen_id`) REFERENCES `lichhen` (`lichhen_id`),
  CONSTRAINT `ck_nhac_attempt` CHECK (`so_lan_thu` >= 0),
  CONSTRAINT `ck_nhac_sent` CHECK ((`trang_thai`='SENT' AND `thoi_gian_gui` IS NOT NULL) OR (`trang_thai`<>'SENT' AND `thoi_gian_gui` IS NULL))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`phien_chat` - YC08
-- Khach vang lai: user_id NULL, backend bao ve phien bang token rieng.
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `phien_chat` (
  `phien_id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NULL,
  `guest_token_hash` VARCHAR(255) NULL,
  `tieu_de` VARCHAR(150) NULL,
  `trang_thai` ENUM('ACTIVE','CLOSED') NOT NULL DEFAULT 'ACTIVE',
  `ngay_tao` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ngay_cap_nhat` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`phien_id`),
  UNIQUE KEY `uq_chat_guest` (`guest_token_hash`),
  INDEX `ix_chat_user_date` (`user_id`,`ngay_tao`),
  CONSTRAINT `fk_chat_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`),
  CONSTRAINT `ck_chat_owner` CHECK ((`user_id` IS NOT NULL AND `guest_token_hash` IS NULL) OR (`user_id` IS NULL AND `guest_token_hash` IS NOT NULL))
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`tin_nhan` - YC08
-- FK goi/dich vu chi la goi y chinh (tuy chon), noi dung co the tu van nhieu muc.
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `tin_nhan` (
  `tinnhan_id` INT NOT NULL AUTO_INCREMENT,
  `phien_id` INT NOT NULL,
  `nguoi_gui` ENUM('USER','AI') NOT NULL,
  `noi_dung` TEXT NOT NULL,
  `dichvu_id` INT NULL,
  `goi_id` INT NULL,
  `ngoai_pham_vi` TINYINT NOT NULL DEFAULT 0,
  `thoi_gian_phan_hoi_ms` INT NULL,
  `trang_thai` ENUM('OK','ERROR') NOT NULL DEFAULT 'OK',
  `ma_loi` VARCHAR(100) NULL,
  `thoi_gian_gui` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`tinnhan_id`),
  INDEX `ix_tn_phien_time` (`phien_id`,`thoi_gian_gui`),
  INDEX `ix_tn_dv` (`dichvu_id`),
  INDEX `ix_tn_goi` (`goi_id`),
  CONSTRAINT `fk_tn_phien` FOREIGN KEY (`phien_id`) REFERENCES `phien_chat` (`phien_id`),
  CONSTRAINT `fk_tn_dv` FOREIGN KEY (`dichvu_id`) REFERENCES `dichvu` (`dichvu_id`),
  CONSTRAINT `fk_tn_goi` FOREIGN KEY (`goi_id`) REFERENCES `goilieutrinh` (`goi_id`),
  CONSTRAINT `ck_tn_scope` CHECK (`ngoai_pham_vi` IN (0,1)),
  CONSTRAINT `ck_tn_latency` CHECK (`thoi_gian_phan_hoi_ms` IS NULL OR `thoi_gian_phan_hoi_ms` >= 0)
) ENGINE=InnoDB;

-- -----------------------------------------------------
-- Table `web_spa_v3`.`faq` - YC08, co so tri thuc
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS `faq` (
  `faq_id` INT NOT NULL AUTO_INCREMENT,
  `cau_hoi` TEXT NOT NULL,
  `cau_tra_loi` TEXT NOT NULL,
  `chu_de` VARCHAR(100) NULL,
  `tu_khoa` TEXT NULL,
  `trang_thai` TINYINT NOT NULL DEFAULT 1,
  `nguoi_cap_nhat_id` INT NOT NULL,
  `ngay_tao` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ngay_cap_nhat` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`faq_id`),
  INDEX `ix_faq_status_topic` (`trang_thai`,`chu_de`),
  INDEX `ix_faq_editor` (`nguoi_cap_nhat_id`),
  CONSTRAINT `fk_faq_editor` FOREIGN KEY (`nguoi_cap_nhat_id`) REFERENCES `user` (`user_id`),
  CONSTRAINT `ck_faq_status` CHECK (`trang_thai` IN (0,1))
) ENGINE=InnoDB;

SET SQL_MODE=@OLD_SQL_MODE;
-- End schema. 14 tables. Run file 02 only when deploying to a server.
